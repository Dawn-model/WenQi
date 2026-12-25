@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0client" || exit /b 1
if exist "..\runtime\node.exe" set "PATH=%~dp0runtime;%PATH%"
node local\control.mjs stop || pause
