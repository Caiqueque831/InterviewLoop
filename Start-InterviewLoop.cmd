@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  set "PATH=%TEMP%\interviewloop-runtime\node-v24.22.3-win-x64;%PATH%"
)
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
if exist ".env.local" if exist ".local-ai\runtime\llama-server.exe" if exist ".local-ai\qwen3-4b-instruct.gguf" (
  node.exe -e "try{const config=require('node:util').parseEnv(require('node:fs').readFileSync('.env.local','utf8'));process.exitCode=config.INTERVIEWLOOP_AI_PROVIDER==='llamacpp'?0:1}catch{process.exitCode=1}" >nul 2>&1
  if not errorlevel 1 (
    node.exe -e "const s=require('node:net').connect(11435,'127.0.0.1');s.setTimeout(1000);s.on('connect',()=>s.end());s.on('error',()=>{process.exitCode=1});s.on('timeout',()=>{process.exitCode=1;s.destroy()})" >nul 2>&1
    if errorlevel 1 powershell.exe -NoProfile -Command "Start-Process -FilePath '.\.local-ai\runtime\llama-server.exe' -ArgumentList '-m','.local-ai/qwen3-4b-instruct.gguf','-c','12288','-np','1','--host','127.0.0.1','--port','11435','--offline','--no-webui','--log-disable' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden"
  )
)
if exist "dist\index.html" (
  node.exe scripts\start-web.mjs --open
  if errorlevel 1 pause
  exit /b
)
node.exe -e "fetch('http://localhost:5173/',{signal:AbortSignal.timeout(1500)}).then(r=>r.text()).then(t=>{process.exitCode=t.includes('<title>InterviewLoop')?0:1}).catch(()=>{process.exitCode=1})" >nul 2>&1
if not errorlevel 1 (
  echo InterviewLoop is already running. Stop the previous terminal with Ctrl+C, then launch this copy again.
  pause
  exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
  call npm.cmd ci
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
call npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort --open
if errorlevel 1 pause
