"""Local server for Cinnabar (Hanzi Forge) that tells the browser never to cache game files,
so updates to CSS/JS always show up on a normal refresh.

Usage: python tools/serve.py [port]   (default 8765, serves the project folder)
"""
import functools
import http.server
import os
import socket
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # stroke data never changes, so it can stay cached; everything else is always fresh
        if "/data/strokes/" not in self.path:
            self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def log_message(self, *args):
        pass  # keep the console quiet


class DualStackServer(http.server.ThreadingHTTPServer):
    """Listen on IPv6 and IPv4 at once, so "localhost" works whichever one the browser picks."""
    address_family = socket.AF_INET6

    def server_bind(self):
        try:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        except (AttributeError, OSError):
            pass
        super().server_bind()


if __name__ == "__main__":
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with DualStackServer(("::", PORT), handler) as httpd:
        print(f"Cinnabar running at http://localhost:{PORT}/  (Ctrl+C to stop)")
        httpd.serve_forever()
