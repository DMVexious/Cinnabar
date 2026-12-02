@echo off
REM Hanzi Forge launcher: serves the folder on http://localhost:8765 and opens the browser.
REM (A local server is needed so the page can load stroke data and talk to Ollama.
REM  tools\serve.py also disables browser caching so updates always show up.)
cd /d "%~dp0"
start "" http://localhost:8765/
python tools\serve.py 8765 || py tools\serve.py 8765
