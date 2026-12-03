package app.hanziforge.localllm;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Resumable download into the app's own storage: writes NAME.gguf.part, resumes with an HTTP Range request,
 * checks free space first, verifies SHA-256 when one is given, then renames to NAME.gguf.
 * Runs on the caller's (background) thread.
 */
final class ModelDownloader {
    interface Progress { void update(long received, long total, double bytesPerSec); }

    static final class Failure extends Exception {
        final String code;
        Failure(String code, String message) { super(message); this.code = code; }
    }

    private static final long SPACE_MARGIN = 300L * 1024 * 1024;   // keep some room for the system
    private final AtomicBoolean cancel = new AtomicBoolean(false);

    void cancel() { cancel.set(true); }

    static boolean hostAllowed(String host) {
        host = host == null ? "" : host.toLowerCase(Locale.ROOT);
        return host.equals("huggingface.co") || host.equals("hf.co");
    }

    /** @return the final file */
    File run(File dir, String url, String filename, String sha256, Progress progress) throws Failure {
        cancel.set(false);
        URL u;
        try { u = new URL(url); } catch (IOException e) { throw new Failure("bad_url", "That is not a valid download address."); }
        if (!"https".equals(u.getProtocol()) || !hostAllowed(u.getHost()))
            throw new Failure("bad_url", "Only https downloads from huggingface.co are allowed.");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new Failure("storage", "Could not create the models folder.");
        File part = new File(dir, filename + ".part"), done = new File(dir, filename);
        if (done.exists()) return done;

        long have = part.exists() ? part.length() : 0;
        HttpURLConnection c = null;
        try {
            c = open(u, have);
            int code = c.getResponseCode();
            if (code == 416) {   // the .part is already complete or stale: start again
                c.disconnect(); have = 0; part.delete(); c = open(u, 0); code = c.getResponseCode();
            }
            if (code == 401 || code == 403) throw new Failure("http", "Hugging Face would not give this file out (HTTP " + code + "). It may need a login.");
            if (code != 200 && code != 206) throw new Failure("http", "The server answered HTTP " + code + ".");
            long total;
            if (code == 206) {
                total = totalFromRange(c.getHeaderField("Content-Range"));
                if (total <= 0) total = have + c.getContentLengthLong();
            } else {
                have = 0;   // the server ignored Range: start from zero
                total = c.getContentLengthLong();
            }
            long need = total > 0 ? total - have : 0;
            long free = dir.getUsableSpace();
            if (total > 0 && free < need + SPACE_MARGIN)
                throw new Failure("space", String.format(Locale.US, "Not enough free space: this file needs about %.2f GB more and this phone has %.2f GB free.", (need + SPACE_MARGIN) / 1e9, free / 1e9));

            try (InputStream in = c.getInputStream(); RandomAccessFile out = new RandomAccessFile(part, "rw")) {
                if (have == 0) out.setLength(0);
                out.seek(have);
                byte[] buf = new byte[256 * 1024];
                long received = have, lastTick = System.nanoTime(), lastBytes = have;
                double rate = 0;
                int n;
                progress.update(received, total, 0);
                while ((n = in.read(buf)) > 0) {
                    if (cancel.get()) throw new Failure("cancelled", "Download cancelled.");
                    out.write(buf, 0, n);
                    received += n;
                    long now = System.nanoTime();
                    if (now - lastTick >= 250_000_000L) {
                        double inst = (received - lastBytes) / ((now - lastTick) / 1e9);
                        rate = rate == 0 ? inst : rate * 0.7 + inst * 0.3;
                        progress.update(received, total, rate);
                        lastTick = now; lastBytes = received;
                    }
                }
                if (cancel.get()) throw new Failure("cancelled", "Download cancelled.");
                if (total > 0 && received != total) throw new Failure("incomplete", "The connection dropped before the file was complete. Start the download again to resume.");
                progress.update(received, total > 0 ? total : received, 0);
            }
            if (sha256 != null && !sha256.isEmpty()) {
                String got = sha256Of(part);
                if (!got.equalsIgnoreCase(sha256.trim())) {
                    part.delete();
                    throw new Failure("checksum", "The downloaded file is damaged (its checksum does not match). It was removed; please download it again.");
                }
            }
            if (!part.renameTo(done)) throw new Failure("storage", "Could not finish saving the file.");
            return done;
        } catch (Failure f) {
            throw f;
        } catch (IOException e) {
            throw new Failure("network", "The download was interrupted (" + (e.getMessage() == null ? "network error" : e.getMessage()) + "). Start it again to resume where it stopped.");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static HttpURLConnection open(URL u, long from) throws IOException {
        HttpURLConnection c = (HttpURLConnection) u.openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", "HanziForge/1.0 (Android)");
        c.setRequestProperty("Accept-Encoding", "identity");   // we need real byte counts
        if (from > 0) c.setRequestProperty("Range", "bytes=" + from + "-");
        return c;
    }

    static long totalFromRange(String cr) {   // "bytes 100-999/1000"
        if (cr == null) return -1;
        int i = cr.lastIndexOf('/');
        if (i < 0) return -1;
        try { return Long.parseLong(cr.substring(i + 1).trim()); } catch (NumberFormatException e) { return -1; }
    }

    static String sha256Of(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[1 << 20];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder sb = new StringBuilder();
            for (byte b : md.digest()) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
    }
}
