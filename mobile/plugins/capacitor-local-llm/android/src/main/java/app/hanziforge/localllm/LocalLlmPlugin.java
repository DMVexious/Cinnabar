package app.hanziforge.localllm;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Comparator;
import java.util.concurrent.CancellationException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

/**
 * "On this device" AI for Hanzi Forge: downloads a GGUF model into the app's private storage and runs it with
 * llama.cpp. No server, no key. Heavy work runs on background threads, never on the UI thread.
 */
@CapacitorPlugin(name = "LocalLlm")
public class LocalLlmPlugin extends Plugin {
    private static final int N_CTX = 2048;
    private static final Pattern SAFE_NAME = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\\.gguf$");

    private final ExecutorService engine = Executors.newSingleThreadExecutor(r -> new Thread(r, "localllm-engine"));
    private final ExecutorService downloads = Executors.newSingleThreadExecutor(r -> new Thread(r, "localllm-download"));
    private final AtomicReference<ModelDownloader> activeDownload = new AtomicReference<>();
    private volatile String loadedFile = null;

    private File modelsDir() {
        File d = new File(getContext().getFilesDir(), "models");
        if (!d.isDirectory()) d.mkdirs();
        return d;
    }

    private static String cleanName(String raw) {
        if (raw == null) return null;
        String n = raw.substring(raw.lastIndexOf('/') + 1).replaceAll("[^A-Za-z0-9._-]", "_");
        return SAFE_NAME.matcher(n).matches() ? n : null;
    }

    private JSObject modelInfo(File f, boolean partial) {
        JSObject o = new JSObject();
        o.put("file", partial ? f.getName().replaceAll("\\.part$", "") : f.getName());
        o.put("bytes", f.length());
        o.put("partial", partial);
        return o;
    }

    private JSArray listFiles() {
        JSArray arr = new JSArray();
        File[] files = modelsDir().listFiles();
        if (files == null) return arr;
        Arrays.sort(files, Comparator.comparing(File::getName));
        for (File f : files) {
            String n = f.getName();
            if (n.endsWith(".gguf")) arr.put(modelInfo(f, false));
            else if (n.endsWith(".gguf.part")) arr.put(modelInfo(f, true));
        }
        return arr;
    }

    private long totalRam() {
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        am.getMemoryInfo(mi);
        return mi.totalMem;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = new JSObject();
        boolean ok = LlamaBridge.available();
        o.put("available", ok);
        if (!ok) o.put("error", "The on-device engine could not start: " + LlamaBridge.unavailableReason());
        o.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "?");
        o.put("models", listFiles());
        o.put("loaded", loadedFile == null ? JSONObject.NULL : loadedFile);
        o.put("downloading", activeDownload.get() != null);
        o.put("freeBytes", modelsDir().getUsableSpace());
        o.put("totalRamBytes", totalRam());
        call.resolve(o);
    }

    @PluginMethod
    public void listModels(PluginCall call) {
        JSObject o = new JSObject();
        o.put("models", listFiles());
        o.put("loaded", loadedFile == null ? JSONObject.NULL : loadedFile);
        o.put("freeBytes", modelsDir().getUsableSpace());
        call.resolve(o);
    }

    @PluginMethod
    public void download(PluginCall call) {
        final String url = call.getString("url");
        final String name = cleanName(call.getString("filename"));
        final String sha = call.getString("sha256");
        if (url == null || name == null) { call.reject("A download address and a .gguf file name are required.", "bad_request"); return; }
        if (activeDownload.get() != null) { call.reject("A download is already running.", "busy"); return; }
        final ModelDownloader dl = new ModelDownloader();
        activeDownload.set(dl);
        downloads.execute(() -> {
            try {
                File f = dl.run(modelsDir(), url, name, sha, (received, total, rate) -> {
                    JSObject p = new JSObject();
                    p.put("file", name);
                    p.put("received", received);
                    p.put("total", total);
                    p.put("bytesPerSec", rate);
                    notifyListeners("downloadProgress", p);
                });
                JSObject r = new JSObject();
                r.put("file", f.getName());
                r.put("bytes", f.length());
                call.resolve(r);
            } catch (ModelDownloader.Failure e) {
                call.reject(e.getMessage(), e.code);
            } catch (Throwable t) {
                call.reject("Download failed: " + t.getMessage(), "error");
            } finally {
                activeDownload.set(null);
            }
        });
    }

    /** Stops the running download. The partial file is kept so it can be resumed. */
    @PluginMethod
    public void cancelDownload(PluginCall call) {
        ModelDownloader d = activeDownload.get();
        if (d != null) d.cancel();
        call.resolve();
    }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        final String name = cleanName(call.getString("file"));
        if (name == null) { call.reject("Unknown file.", "bad_request"); return; }
        engine.execute(() -> {
            if (name.equals(loadedFile)) { LlamaBridge.nativeUnload(); loadedFile = null; }
            File dir = modelsDir();
            boolean a = new File(dir, name).delete(), b = new File(dir, name + ".part").delete();
            JSObject o = new JSObject();
            o.put("deleted", a || b);
            o.put("freeBytes", dir.getUsableSpace());
            call.resolve(o);
        });
    }

    @PluginMethod
    public void load(PluginCall call) {
        final String name = cleanName(call.getString("file"));
        if (name == null) { call.reject("Unknown file.", "bad_request"); return; }
        engine.execute(() -> {
            if (!LlamaBridge.available()) { call.reject("The on-device engine could not start: " + LlamaBridge.unavailableReason(), "engine"); return; }
            File f = new File(modelsDir(), name);
            if (!f.isFile()) { call.reject("That model is not downloaded.", "missing"); return; }
            if (name.equals(loadedFile) && LlamaBridge.nativeIsLoaded()) { call.resolve(loadedObj(0)); return; }
            if (!hasGgufMagic(f)) { call.reject("This file is not a GGUF model (it may be damaged). Delete it and download it again.", "bad_file"); return; }
            if (f.length() > totalRam() * 0.8) {
                call.reject(String.format(java.util.Locale.US, "This model (%.1f GB) is too big for this phone's memory (%.1f GB).", f.length() / 1e9, totalRam() / 1e9), "too_big");
                return;
            }
            long t0 = System.currentTimeMillis();
            LlamaBridge.nativeUnload(); loadedFile = null;
            int threads = Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors()));
            String err;
            try { err = LlamaBridge.nativeLoad(f.getAbsolutePath(), N_CTX, threads); }
            catch (Throwable t) { err = "Could not load the model: " + t.getMessage(); }
            if (!err.isEmpty()) { call.reject(err, "load_failed"); return; }
            loadedFile = name;
            call.resolve(loadedObj(System.currentTimeMillis() - t0));
        });
    }

    private JSObject loadedObj(long ms) {
        JSObject o = new JSObject();
        o.put("file", loadedFile);
        o.put("ms", ms);
        o.put("info", LlamaBridge.nativeInfo());
        return o;
    }

    private static boolean hasGgufMagic(File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] m = new byte[4];
            return in.read(m) == 4 && m[0] == 'G' && m[1] == 'G' && m[2] == 'U' && m[3] == 'F';
        } catch (IOException e) { return false; }
    }

    @PluginMethod
    public void unload(PluginCall call) {
        engine.execute(() -> {
            LlamaBridge.nativeUnload(); loadedFile = null;
            call.resolve();
        });
    }

    @PluginMethod
    public void cancelGenerate(PluginCall call) {
        if (LlamaBridge.available()) LlamaBridge.nativeCancel();
        call.resolve();
    }

    @PluginMethod
    public void generate(PluginCall call) {
        final JSArray msgs = call.getArray("messages");
        if (msgs == null || msgs.length() == 0) { call.reject("No messages to answer.", "bad_request"); return; }
        final int maxTokens = Math.max(1, Math.min(1024, call.getInt("maxTokens", 300)));
        final float temp = (float) Math.max(0.0, Math.min(2.0, call.getDouble("temperature", 0.3)));
        final int seed = call.getInt("seed", -1);
        final int n = msgs.length();
        final String[] roles = new String[n], contents = new String[n];
        try {
            for (int i = 0; i < n; i++) {
                JSONObject m = msgs.getJSONObject(i);
                String r = m.optString("role", "user");
                roles[i] = r.equals("system") || r.equals("assistant") ? r : "user";
                contents[i] = m.optString("content", "");
            }
        } catch (Exception e) { call.reject("Bad messages.", "bad_request"); return; }
        engine.execute(() -> {
            if (loadedFile == null || !LlamaBridge.nativeIsLoaded()) { call.reject("No model is loaded. Choose a downloaded model first.", "not_loaded"); return; }
            long t0 = System.currentTimeMillis();
            try {
                byte[] out = LlamaBridge.nativeGenerate(roles, contents, maxTokens, temp, seed);
                long[] st = LlamaBridge.nativeStats();
                JSObject o = new JSObject();
                o.put("text", new String(out, StandardCharsets.UTF_8));
                o.put("tokens", st[1]);
                o.put("ms", System.currentTimeMillis() - t0);
                o.put("promptTokens", st[0]);
                o.put("promptMs", st[2]);
                o.put("genMs", st[3]);
                o.put("tokensPerSec", st[3] > 0 ? st[1] * 1000.0 / st[3] : 0);
                android.util.Log.i("LocalLlm", String.format(java.util.Locale.US, "generate: prompt %d tokens in %d ms, %d tokens in %d ms = %.2f tok/s",
                        st[0], st[2], st[1], st[3], st[3] > 0 ? st[1] * 1000.0 / st[3] : 0));
                call.resolve(o);
            } catch (CancellationException e) {
                call.reject("Cancelled.", "cancelled");
            } catch (OutOfMemoryError e) {
                call.reject("Out of memory while generating. Try a smaller model.", "oom");
            } catch (Throwable t) {
                call.reject(t.getMessage() == null ? "The model stopped unexpectedly." : t.getMessage(), "generate_failed");
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        ModelDownloader d = activeDownload.get();
        if (d != null) d.cancel();
        if (LlamaBridge.available()) { LlamaBridge.nativeCancel(); }
        engine.execute(() -> { LlamaBridge.nativeUnload(); loadedFile = null; });
    }
}
