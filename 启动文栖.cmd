@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0client" || goto fail
if exist "..\runtime\" if not exist "..\runtime\node.exe" (
  echo 找不到内置运行环境，请重新完整解压免安装包。
  goto fail
)
if exist "..\runtime\node.exe" (
  "..\runtime\node.exe" local\download-models.mjs --verify-only
  if errorlevel 1 echo 模型不完整，请重新解压分享包。仍可尝试 BM25 检索。
  "..\runtime\node.exe" local\control.mjs || goto fail
  goto ready
)
node -e "if(Number(process.versions.node.split('.')[0])<24 || process.arch!=='x64') process.exit(1)" 2>nul
if errorlevel 1 (
  echo 请先安装 Node.js 24 x64，安装完成后重新双击本文件。
  echo https://nodejs.org/zh-cn/download
  goto fail
)
node local\setup.mjs || goto fail
node local\control.mjs || goto fail
:ready
if not defined WENQI_NO_BROWSER start "" "http://127.0.0.1:17321/"
exit /b 0
:fail
pause
exit /b 1
