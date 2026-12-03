// JNI wrapper around llama.cpp for the Hanzi Forge "On this device" AI provider.
// One model and one context at a time. Output is forced to be a valid JSON object by a grammar sampler
// (llama.cpp's generic grammars/json.gbnf, copied below), so the game's Guardrail always gets parseable text.
//
// Written against llama.cpp tag b12800 (see mobile/fetch-llama.cjs). The C API changes often: if you bump the tag,
// expect to touch this file. llama_batch_get_one()/llama_decode() are marked deprecated upstream but still work
// at this tag; the build silences that warning.

#include <jni.h>
#include <android/log.h>

#include <atomic>
#include <chrono>
#include <cmath>
#include <cstring>
#include <exception>
#include <string>
#include <vector>

#include "llama.h"

#define TAG "LocalLlm"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)
#define LOGW(...) __android_log_print(ANDROID_LOG_WARN, TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, TAG, __VA_ARGS__)

namespace {

// grammars/json.gbnf from llama.cpp (MIT licence), unchanged
const char * JSON_GBNF = R"GBNF(
root   ::= object
value  ::= object | array | string | number | ("true" | "false" | "null") ws

object ::=
  "{" ws (
            string ":" ws value
    ("," ws string ":" ws value)*
  )? "}" ws

array  ::=
  "[" ws (
            value
    ("," ws value)*
  )? "]" ws

string ::=
  "\"" (
    [^"\\\x7F\x00-\x1F] |
    "\\" (["\\bfnrt] | "u" [0-9a-fA-F]{4}) # escapes
  )* "\"" ws

number ::= ("-"? ([0-9] | [1-9] [0-9]{0,15})) ("." [0-9]+)? ([eE] [-+]? [0-9] [1-9]{0,15})? ws

# Optional space: by convention, applied in this grammar after literal chars when allowed
ws ::= | " " | "\n" [ \t]{0,20}
)GBNF";

llama_model *   g_model = nullptr;
llama_context * g_ctx = nullptr;
bool            g_backend = false;
std::atomic<bool> g_cancel{false};
std::string     g_loaded_info;

struct Stats { int64_t promptTokens = 0, genTokens = 0, promptMs = 0, genMs = 0; } g_stats;

void logCb(ggml_log_level level, const char * text, void *) {
    if (level >= GGML_LOG_LEVEL_WARN) __android_log_print(level >= GGML_LOG_LEVEL_ERROR ? ANDROID_LOG_ERROR : ANDROID_LOG_WARN, TAG, "%s", text);
}

bool abortCb(void *) { return g_cancel.load(); }

void freeAll() {
    if (g_ctx) { llama_free(g_ctx); g_ctx = nullptr; }
    if (g_model) { llama_model_free(g_model); g_model = nullptr; }
    g_loaded_info.clear();
}

std::string jstr(JNIEnv * env, jstring s) {
    if (!s) return "";
    const char * c = env->GetStringUTFChars(s, nullptr);
    std::string out = c ? c : "";
    if (c) env->ReleaseStringUTFChars(s, c);
    return out;
}

void throwJava(JNIEnv * env, const char * cls, const std::string & msg) {
    jclass c = env->FindClass(cls);
    if (c) env->ThrowNew(c, msg.c_str());
}

int64_t nowMs() {
    return std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now().time_since_epoch()).count();
}

// Decode tokens in chunks of at most n_batch. Returns 0 on success, 2 when cancelled, else an error code.
int decodeTokens(std::vector<llama_token> & toks) {
    const int nBatch = (int) llama_n_batch(g_ctx);
    for (size_t i = 0; i < toks.size(); i += nBatch) {
        int n = (int) std::min<size_t>(nBatch, toks.size() - i);
        llama_batch b = llama_batch_get_one(toks.data() + i, n);
        int r = llama_decode(g_ctx, b);
        if (g_cancel.load()) return 2;
        if (r != 0) return r;
    }
    return 0;
}

void freeSamplers(llama_sampler *& smpl, llama_sampler *& gram) {
    if (smpl) { llama_sampler_free(smpl); smpl = nullptr; }
    if (gram) { llama_sampler_free(gram); gram = nullptr; }
}

// Sample one token that the JSON grammar accepts (see the comment where the samplers are built).
llama_token sampleJson(llama_sampler * chain, llama_sampler * gram, const llama_vocab * vocab) {
    llama_token id = llama_sampler_sample(chain, g_ctx, -1);
    llama_token_data single = { id, 1.0f, 0.0f };
    llama_token_data_array one = { &single, 1, -1, false };
    llama_sampler_apply(gram, &one);
    if (single.logit == -INFINITY) {
        // rejected: constrain the whole vocabulary, then choose again
        const int nVocab = llama_vocab_n_tokens(vocab);
        const float * logits = llama_get_logits_ith(g_ctx, -1);
        std::vector<llama_token_data> cand(nVocab);
        for (int t = 0; t < nVocab; t++) cand[t] = { t, logits[t], 0.0f };
        llama_token_data_array all = { cand.data(), (size_t) nVocab, -1, false };
        llama_sampler_apply(gram, &all);
        llama_sampler_apply(chain, &all);
        id = all.data[all.selected].id;
    }
    llama_sampler_accept(gram, id);
    return id;
}

}  // namespace

extern "C" {

// Returns "" on success, otherwise a human-readable error. Never throws.
JNIEXPORT jstring JNICALL
Java_app_hanziforge_localllm_LlamaBridge_nativeLoad(JNIEnv * env, jclass, jstring path, jint nCtx, jint nThreads) {
    try {
        freeAll();
        if (!g_backend) { llama_log_set(logCb, nullptr); llama_backend_init(); g_backend = true; }
        std::string p = jstr(env, path);

        llama_model_params mp = llama_model_default_params();
        mp.n_gpu_layers = 0;
        mp.load_mode = LLAMA_LOAD_MODE_MMAP;   // map the file instead of copying it into RAM
        g_model = llama_model_load_from_file(p.c_str(), mp);
        if (!g_model) return env->NewStringUTF("llama.cpp could not read this file as a model. It may be damaged, an unsupported architecture, or too big for this phone's memory.");

        llama_context_params cp = llama_context_default_params();
        cp.n_ctx = (uint32_t) nCtx;
        cp.n_batch = 512;
        cp.n_ubatch = 512;
        cp.n_threads = nThreads;
        cp.n_threads_batch = nThreads;
        cp.no_perf = true;
        cp.abort_callback = abortCb;
        g_ctx = llama_init_from_model(g_model, cp);
        if (!g_ctx) { freeAll(); return env->NewStringUTF("Not enough memory to start this model (the working memory could not be allocated). Try a smaller model."); }
        char desc[256] = {0};
        llama_model_desc(g_model, desc, sizeof(desc));
        g_loaded_info = std::string(desc) + " | ctx " + std::to_string(llama_n_ctx(g_ctx)) + " | threads " + std::to_string(nThreads);
        LOGI("loaded %s", g_loaded_info.c_str());
        return env->NewStringUTF("");
    } catch (const std::bad_alloc &) {
        freeAll();
        return env->NewStringUTF("Out of memory while loading the model. Try a smaller model or close other apps.");
    } catch (const std::exception & e) {
        freeAll();
        std::string m = std::string("Couldn't load the model: ") + e.what();
        return env->NewStringUTF(m.c_str());
    } catch (...) {
        freeAll();
        return env->NewStringUTF("Couldn't load the model (unknown error).");
    }
}

JNIEXPORT void JNICALL
Java_app_hanziforge_localllm_LlamaBridge_nativeUnload(JNIEnv *, jclass) { freeAll(); }

JNIEXPORT jboolean JNICALL
Java_app_hanziforge_localllm_LlamaBridge_nativeIsLoaded(JNIEnv *, jclass) { return g_ctx != nullptr; }

JNIEXPORT jstring JNICALL
Java_app_hanziforge_localllm_LlamaBridge_nativeInfo(JNIEnv * env, jclass) { return env->NewStringUTF(g_loaded_info.c_str()); }

JNIEXPORT void JNICALL
Java_app_hanziforge_localllm_LlamaBridge_nativeCancel(JNIEnv *, jclass) { g_cancel.store(true); }

// {promptTokens, genTokens, promptMs, genMs} of the last generation
JNIEXPORT jlongArray JNICALL
Java_app_hanziforge_localllm_LlamaBridge_nativeStats(JNIEnv * env, jclass) {
    jlong v[4] = { g_stats.promptTokens, g_stats.genTokens, g_stats.promptMs, g_stats.genMs };
    jlongArray a = env->NewLongArray(4);
    env->SetLongArrayRegion(a, 0, 4, v);
    return a;
}

// Returns the generated text as UTF-8 bytes (so partial multi-byte characters can't confuse JNI).
// Throws java.lang.IllegalStateException / RuntimeException with a readable message on failure,
// java.util.concurrent.CancellationException when cancelled.
JNIEXPORT jbyteArray JNICALL
Java_app_hanziforge_localllm_LlamaBridge_nativeGenerate(JNIEnv * env, jclass, jobjectArray roles, jobjectArray contents,
                                                         jint maxTokens, jfloat temperature, jint seed) {
    if (!g_ctx || !g_model) { throwJava(env, "java/lang/IllegalStateException", "No model is loaded."); return nullptr; }
    llama_sampler * smpl = nullptr;
    llama_sampler * gram = nullptr;
    try {
        g_cancel.store(false);
        g_stats = Stats();
        const llama_vocab * vocab = llama_model_get_vocab(g_model);

        // ---- chat template: the model's own, else ChatML ----
        const jsize n = env->GetArrayLength(roles);
        std::vector<std::string> rs(n), cs(n);
        for (jsize i = 0; i < n; i++) {
            rs[i] = jstr(env, (jstring) env->GetObjectArrayElement(roles, i));
            cs[i] = jstr(env, (jstring) env->GetObjectArrayElement(contents, i));
        }
        std::vector<llama_chat_message> msgs(n);
        size_t chars = 0;
        for (jsize i = 0; i < n; i++) { msgs[i] = { rs[i].c_str(), cs[i].c_str() }; chars += cs[i].size(); }
        const char * tmpl = llama_model_chat_template(g_model, nullptr);
        std::vector<char> buf(chars * 2 + 1024);
        int len = llama_chat_apply_template(tmpl, msgs.data(), msgs.size(), true, buf.data(), (int) buf.size());
        if (len > (int) buf.size()) { buf.resize(len + 1); len = llama_chat_apply_template(tmpl, msgs.data(), msgs.size(), true, buf.data(), (int) buf.size()); }
        if (len < 0) {
            LOGW("model template not supported by llama_chat_apply_template, using chatml");
            len = llama_chat_apply_template("chatml", msgs.data(), msgs.size(), true, buf.data(), (int) buf.size());
            if (len > (int) buf.size()) { buf.resize(len + 1); len = llama_chat_apply_template("chatml", msgs.data(), msgs.size(), true, buf.data(), (int) buf.size()); }
        }
        if (len < 0) { throwJava(env, "java/lang/RuntimeException", "This model's chat template isn't supported."); return nullptr; }
        std::string prompt(buf.data(), len);

        // the template may already contain the BOS token text: don't add it twice
        bool addSpecial = true;
        llama_token bos = llama_vocab_bos(vocab);
        if (bos != LLAMA_TOKEN_NULL) {
            char piece[64];
            int pl = llama_token_to_piece(vocab, bos, piece, sizeof(piece), 0, true);
            if (pl > 0 && prompt.compare(0, pl, piece, pl) == 0) addSpecial = false;
        }
        int nTok = -llama_tokenize(vocab, prompt.c_str(), (int) prompt.size(), nullptr, 0, addSpecial, true);
        if (nTok <= 0) { throwJava(env, "java/lang/RuntimeException", "Couldn't tokenize the prompt."); return nullptr; }
        std::vector<llama_token> toks(nTok);
        if (llama_tokenize(vocab, prompt.c_str(), (int) prompt.size(), toks.data(), nTok, addSpecial, true) < 0) {
            throwJava(env, "java/lang/RuntimeException", "Couldn't tokenize the prompt."); return nullptr;
        }
        const int nCtx = (int) llama_n_ctx(g_ctx);
        if (nTok + 16 > nCtx) {
            throwJava(env, "java/lang/RuntimeException", "The prompt (" + std::to_string(nTok) + " tokens) doesn't fit the model's " + std::to_string(nCtx) + "-token memory.");
            return nullptr;
        }
        int budget = std::min<int>(maxTokens > 0 ? maxTokens : 256, nCtx - nTok);

        // ---- sampler chain: grammar (valid JSON) -> top-k -> top-p -> temperature -> pick ----
        llama_sampler_chain_params sp = llama_sampler_chain_default_params();
        sp.no_perf = true;
        smpl = llama_sampler_chain_init(sp);
        // The grammar is kept OUT of the chain on purpose: applied first it scans the whole vocabulary (150k tokens
        // for Qwen) on every step, which made generation ~100x slower. Like llama.cpp's own sampler we pick a token
        // first and only run the grammar over the full vocabulary if that token turns out to be invalid.
        gram = llama_sampler_init_grammar(vocab, JSON_GBNF, "root");
        if (!gram) { freeSamplers(smpl, gram); throwJava(env, "java/lang/RuntimeException", "Internal error: the JSON grammar was rejected."); return nullptr; }
        if (temperature <= 0.0f) {
            llama_sampler_chain_add(smpl, llama_sampler_init_greedy());
        } else {
            llama_sampler_chain_add(smpl, llama_sampler_init_top_k(40));
            llama_sampler_chain_add(smpl, llama_sampler_init_top_p(0.95f, 1));
            llama_sampler_chain_add(smpl, llama_sampler_init_temp(temperature));
            llama_sampler_chain_add(smpl, llama_sampler_init_dist(seed < 0 ? LLAMA_DEFAULT_SEED : (uint32_t) seed));
        }

        // ---- prompt ----
        llama_memory_clear(llama_get_memory(g_ctx), true);
        int64_t t0 = nowMs();
        int r = decodeTokens(toks);
        g_stats.promptTokens = nTok; g_stats.promptMs = nowMs() - t0;
        if (r == 2) { freeSamplers(smpl, gram); throwJava(env, "java/util/concurrent/CancellationException", "Cancelled."); return nullptr; }
        if (r != 0) { freeSamplers(smpl, gram); throwJava(env, "java/lang/RuntimeException", "The model failed while reading the prompt (code " + std::to_string(r) + ")."); return nullptr; }

        // ---- generate ----
        std::string out;
        int64_t t1 = nowMs();
        for (int i = 0; i < budget; i++) {
            if (g_cancel.load()) { freeSamplers(smpl, gram); throwJava(env, "java/util/concurrent/CancellationException", "Cancelled."); return nullptr; }
            llama_token tok = sampleJson(smpl, gram, vocab);
            if (llama_vocab_is_eog(vocab, tok)) break;
            char piece[256];
            int pl = llama_token_to_piece(vocab, tok, piece, sizeof(piece), 0, false);
            if (pl > 0) out.append(piece, pl);
            g_stats.genTokens++;
            llama_token one = tok;
            llama_batch b = llama_batch_get_one(&one, 1);
            int dr = llama_decode(g_ctx, b);
            if (g_cancel.load()) { freeSamplers(smpl, gram); throwJava(env, "java/util/concurrent/CancellationException", "Cancelled."); return nullptr; }
            if (dr != 0) { LOGW("decode returned %d", dr); break; }
        }
        g_stats.genMs = nowMs() - t1;
        freeSamplers(smpl, gram);

        jbyteArray arr = env->NewByteArray((jsize) out.size());
        env->SetByteArrayRegion(arr, 0, (jsize) out.size(), (const jbyte *) out.data());
        return arr;
    } catch (const std::bad_alloc &) {
        freeSamplers(smpl, gram);
        throwJava(env, "java/lang/OutOfMemoryError", "Out of memory while generating. Try a smaller model.");
    } catch (const std::exception & e) {
        freeSamplers(smpl, gram);
        throwJava(env, "java/lang/RuntimeException", std::string("The model stopped: ") + e.what());
    } catch (...) {
        freeSamplers(smpl, gram);
        throwJava(env, "java/lang/RuntimeException", "The model stopped (unknown error).");
    }
    return nullptr;
}

}  // extern "C"
