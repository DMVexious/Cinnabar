package app.hanziforge.localllm;

/** Thin JNI layer over llama.cpp (see src/main/cpp/llm_jni.cpp). Only one model is loaded at a time. */
final class LlamaBridge {
    private static boolean loaded = false;
    private static String loadError = null;

    static synchronized boolean available() {
        if (!loaded && loadError == null) {
            try {
                System.loadLibrary("localllm");
                loaded = true;
            } catch (Throwable t) {
                loadError = String.valueOf(t.getMessage());
            }
        }
        return loaded;
    }

    static String unavailableReason() { return loadError; }

    /** @return "" on success, otherwise an error message */
    static native String nativeLoad(String path, int nCtx, int nThreads);
    static native void nativeUnload();
    static native boolean nativeIsLoaded();
    static native String nativeInfo();
    static native void nativeCancel();
    /** {promptTokens, genTokens, promptMs, genMs} of the last generation */
    static native long[] nativeStats();
    /** UTF-8 bytes of the generated JSON text. Throws on failure; CancellationException when cancelled. */
    static native byte[] nativeGenerate(String[] roles, String[] contents, int maxTokens, float temperature, int seed);
}
