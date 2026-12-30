@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -m uvicorn api.main:app --host 127.0.0.1 --port 8021 --no-access-log
) else if exist "..\..\work\sitecustomize.py" (
  set "PYTHONPATH=%cd%\..\..\work"
  "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" -m uvicorn api.main:app --host 127.0.0.1 --port 8021 --no-access-log
) else (
  echo Follow README.md to install Python dependencies first.
)
pause
