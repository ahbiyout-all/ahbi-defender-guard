; AhBi Defender Guard - Electron NSIS Installer Hooks
; UTF-8 with BOM required for Korean strings in NSIS 3.x

!macro customInit
  SetRegView 64
  ReadRegStr $R0 SHCTX "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
  StrCmp $R0 "" 0 _ahbi_e_found
  ReadRegStr $R0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
  StrCmp $R0 "" _ahbi_e_done

_ahbi_e_found:
  IfSilent _ahbi_e_done

  MessageBox MB_YESNOCANCEL|MB_ICONQUESTION "이미 설치된 AhBi Defender Guard가 감지되었습니다.$\r$\n$\r$\n[예] 기존 버전 제거 후 새로 설치$\r$\n[아니오] 기존 설치 위에 덮어쓰기$\r$\n[취소] 설치 중단" IDYES _ahbi_e_uninstall IDNO _ahbi_e_done
  Abort

_ahbi_e_uninstall:
  ReadRegStr $R1 SHCTX "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
  StrCmp $R1 "" 0 +2
  ReadRegStr $R1 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"

  StrCmp $R1 "" _ahbi_e_quiet
  IfFileExists "$R1\Uninstall ${PRODUCT_NAME}.exe" 0 _ahbi_e_quiet
  ExecWait '"$R1\Uninstall ${PRODUCT_NAME}.exe" /S _?=$R1'
  Goto _ahbi_e_wait

_ahbi_e_quiet:
  ReadRegStr $R2 SHCTX "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "QuietUninstallString"
  StrCmp $R2 "" 0 +2
  ReadRegStr $R2 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "QuietUninstallString"
  StrCmp $R2 "" +3
  ExecWait '$R2'
  Goto _ahbi_e_wait
  ExecWait '$R0 /S'

_ahbi_e_wait:
  Sleep 800

_ahbi_e_done:
!macroend

!macro customInstall
  ; Clean up previous version firewall rules before registering current rules
  nsExec::Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Remove-NetFirewallRule -DisplayName ''AhBi Defender Guard*'' -ErrorAction SilentlyContinue"'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0

  ; Register inbound/outbound rules for base app name and versioned name
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard" dir=in action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard" dir=out action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=in action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=out action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
!macroend

!macro customUnInstall
  nsExec::Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Remove-NetFirewallRule -DisplayName ''AhBi Defender Guard*'' -ErrorAction SilentlyContinue"'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard v${VERSION}"'
  Pop $0
!macroend
