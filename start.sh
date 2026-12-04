#!/usr/bin/env sh
# Cinnabar launcher for macOS and Linux: serves the folder on http://localhost:8765 and opens the browser.
# A local server is needed so the page can load stroke data and talk to Ollama.
cd "$(dirname "$0")" || exit 1
PY=python3; command -v python3 >/dev/null 2>&1 || PY=python
( sleep 1; (command -v open >/dev/null 2>&1 && open http://localhost:8765/) || (command -v xdg-open >/dev/null 2>&1 && xdg-open http://localhost:8765/) || true ) &
exec "$PY" tools/serve.py 8765
