Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "LogicLib.nsh"
Name "文栖"
OutFile "Wenqi-Setup-1.4.1-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Wenqi"
RequestExecutionLevel user
SetCompressor zlib
ShowInstDetails nevershow
BrandingText "共路Party  ·  Dawn Wang"
VIProductVersion "1.4.1.0"
VIAddVersionKey "ProductName" "文栖"
VIAddVersionKey "CompanyName" "共路Party"
VIAddVersionKey "FileDescription" "文栖 · 本地文献助手"
VIAddVersionKey "FileVersion" "1.4.1"
VIAddVersionKey "LegalCopyright" "Dawn Wang · 共路Party"
!define MUI_ICON "wenqi.ico"
!define MUI_UNICON "wenqi.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "欢迎安装文栖"
!define MUI_WELCOMEPAGE_TEXT "文栖 · 本地文献助手  1.4.1$\r$\n$\r$\n安装程序已包含运行环境、向量检索和重排序模型。安装后即可离线查找文献。$\r$\n$\r$\n请先退出正在运行的文栖。程序将安装到当前 Windows 账户，并创建桌面与开始菜单快捷方式。$\r$\n$\r$\n若缺少微软运行库，安装时可能会请求管理员许可。"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Wenqi.exe"
!define MUI_FINISHPAGE_RUN_TEXT "启动文栖"
!define MUI_FINISHPAGE_TEXT "现在可以从桌面或开始菜单打开文栖。$\r$\n$\r$\n点击「知识库」新建文件夹并上传文献，再回到对话框勾选知识库。只查资料时，保留「无模型」即可。"
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "请先退出文栖。卸载会移除桌面客户端和内置模型。个人知识库、聊天记录与设置将保留在当前账户的应用数据目录中。"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
!define ARP "Software\Microsoft\Windows\CurrentVersion\Uninstall\WenqiDesktop"
Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "请在 Windows 10 或 11 x64 电脑上安装文栖。"
    Abort
  ${EndIf}
FunctionEnd
Section "文栖"
  SetRegView 64
  SetShellVarContext current
  IfFileExists "$INSTDIR\Wenqi.exe" 0 checkVC
    ClearErrors
    FileOpen $0 "$INSTDIR\Wenqi.exe" a
    IfErrors busy
    FileClose $0
  checkVC:
  ReadRegStr $2 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp $2 "" 0 webviewReady
  ReadRegStr $2 HKCU "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp $2 "" 0 webviewReady
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  SetCompress off
  File "MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
  SetCompress auto
  DetailPrint "正在安装 Microsoft Edge WebView2 运行库…"
  ClearErrors
  ExecWait '"$PLUGINSDIR\MicrosoftEdgeWebView2RuntimeInstallerX64.exe" /silent /install' $1
  IfErrors runtimeError
  StrCmp $1 0 webviewReady runtimeError
  webviewReady:
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Minor"
  ${If} $0 < 38
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    File "VC_redist.x64.exe"
    DetailPrint "正在安装 Microsoft Visual C++ 运行库…"
    ClearErrors
    ExecWait '"$PLUGINSDIR\VC_redist.x64.exe" /install /passive /norestart' $1
    IfErrors runtimeError
    ${If} $1 == 3010
      SetRebootFlag true
    ${ElseIf} $1 != 0
    ${AndIf} $1 != 1638
      Goto runtimeError
    ${EndIf}
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "app\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$DESKTOP\文栖.lnk" "$INSTDIR\Wenqi.exe"
  CreateShortCut "$SMPROGRAMS\文栖.lnk" "$INSTDIR\Wenqi.exe"
  WriteRegStr HKCU "${ARP}" "DisplayName" "文栖"
  WriteRegStr HKCU "${ARP}" "DisplayVersion" "1.4.1"
  WriteRegStr HKCU "${ARP}" "Publisher" "Dawn Wang · 共路Party"
  WriteRegStr HKCU "${ARP}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${ARP}" "DisplayIcon" "$INSTDIR\Wenqi.exe"
  WriteRegStr HKCU "${ARP}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${ARP}" "NoModify" 1
  WriteRegDWORD HKCU "${ARP}" "NoRepair" 1
  Goto finish
  busy:
    MessageBox MB_OK|MB_ICONSTOP "请退出文栖，再重新安装。" /SD IDOK
    Abort
  runtimeError:
    MessageBox MB_OK|MB_ICONSTOP "微软运行库安装未完成，请允许安装后重试。" /SD IDOK
    Abort
  finish:
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  SetRegView 64
  ClearErrors
  Delete "$INSTDIR\Wenqi.exe"
  IfErrors 0 +3
    MessageBox MB_OK|MB_ICONSTOP "请先退出文栖，再重试卸载。" /SD IDOK
    Abort
  Delete "$DESKTOP\文栖.lnk"
  Delete "$SMPROGRAMS\文栖.lnk"
  DeleteRegKey HKCU "${ARP}"
  !include "remove-installed.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
