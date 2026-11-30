@echo off
rem Ajan 37 — Sanal ofisi başlatır (kapalıysa) ve tarayıcıda açar.
cd /d "%~dp0.."
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4777/api/saglik -TimeoutSec 2 | Out-Null } catch { Start-Process -WindowStyle Hidden -FilePath node -ArgumentList 'ofis\sunucu.mjs' -WorkingDirectory (Get-Location).Path; Start-Sleep -Seconds 1 }"
start "" http://127.0.0.1:4777
