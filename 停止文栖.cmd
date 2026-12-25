@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0client" || exit /b 1
if exist "..\runtime\node.exe" (
  "..\runtime\node.exe" local\control.mjs stop || pause
) else (
  node local\control.mjs stop || pause
)
