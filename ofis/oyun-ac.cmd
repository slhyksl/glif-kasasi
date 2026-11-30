@echo off
rem Oyunun son derlenmiş hâlini bilgisayarda açar (http://localhost:4173).
cd /d "%~dp0.."
if not exist dist\index.html call npm run build
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4173 -TimeoutSec 2 | Out-Null } catch { Start-Process -WindowStyle Hidden -FilePath cmd.exe -ArgumentList '/c','npx vite preview --host 127.0.0.1 --port 4173 --strictPort' -WorkingDirectory (Get-Location).Path; Start-Sleep -Seconds 3 }"
start "" http://127.0.0.1:4173
