; AhBi Defender Guard - Tauri v2 NSIS Installer Hooks
; UTF-8 with BOM required for Korean strings in NSIS 3.x

!macro NSIS_HOOK_PREINSTALL
  SetRegView 64
  ReadRegStr $R0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCTNAME}" "UninstallString"
  StrCmp $R0 "" 0 _ahbi_t_found
  ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCTNAME}" "UninstallString"
  StrCmp $R0 "" _ahbi_t_done

_ahbi_t_found:
  IfSilent _ahbi_t_done

  MessageBox MB_YESNOCANCEL|MB_ICONQUESTION "이미 설치된 AhBi Defender Guard가 감지되었습니다.$\r$\n$\r$\n[예] 기존 버전 제거 후 새로 설치$\r$\n[아니오] 기존 설치 위에 덮어쓰기$\r$\n[취소] 설치 중단" IDYES _ahbi_t_uninstall IDNO _ahbi_t_done
  Abort

_ahbi_t_uninstall:
  IfFileExists "$INSTDIR\uninstall.exe" 0 _ahbi_t_reg
  ExecWait '"$INSTDIR\uninstall.exe" /S _?=$INSTDIR'
  Goto _ahbi_t_wait

_ahbi_t_reg:
  ExecWait '$R0 /S'

_ahbi_t_wait:
  Sleep 800
  CreateDirectory "$INSTDIR"
  SetOutPath "$INSTDIR"

_ahbi_t_done:
!macroend

!macro NSIS_HOOK_POSTINSTALL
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

!macro NSIS_HOOK_PREUNINSTALL
  ; Reserved for future pre-uninstall cleanup
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  nsExec::Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Remove-NetFirewallRule -DisplayName ''AhBi Defender Guard*'' -ErrorAction SilentlyContinue"'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0
  nsExec::Exec '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard v${VERSION}"'
  Pop $0
!macroend
