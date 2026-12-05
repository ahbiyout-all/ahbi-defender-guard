!include "LogicLib.nsh"

!macro NSIS_HOOK_PREINSTALL
  ${Unless} ${Silent}
    ${If} ${FileExists} "$INSTDIR\uninstall.exe"
    ${OrIf} ${FileExists} "$INSTDIR\AhBi-Defender-Guard.exe"
      MessageBox MB_YESNOCANCEL|MB_ICONQUESTION "AhBi Defender Guard이(가) 이미 설치되어 있습니다.$\r$\n$\r$\n[예] 기존 앱 제거 후 새로 설치$\r$\n[아니오] 기존 설치 위에 덮어쓰기$\r$\n[취소] 설치 중단" IDYES _TauriUninstallExisting IDNO _TauriOverwriteExisting
      Abort

      _TauriUninstallExisting:
        ${If} ${FileExists} "$INSTDIR\uninstall.exe"
          ExecWait '"$INSTDIR\uninstall.exe" /S _?=$INSTDIR'
          Sleep 500
        ${EndIf}
        Goto _TauriContinueInstall

      _TauriOverwriteExisting:
        ; Proceed with overwrite install
    ${EndIf}
  ${EndUnless}

  _TauriContinueInstall:
!macroend

!macro NSIS_HOOK_POSTINSTALL
  nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -Command "Remove-NetFirewallRule -DisplayName $\'AhBi Defender Guard*$\' -ErrorAction SilentlyContinue"'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard v${VERSION}"'
  Pop $0
  Pop $1

  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard" dir=in action=allow program="$INSTDIR\${MAINBINARYNAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard" dir=out action=allow program="$INSTDIR\${MAINBINARYNAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1

  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=in action=allow program="$INSTDIR\${MAINBINARYNAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=out action=allow program="$INSTDIR\${MAINBINARYNAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1
!macroend

!macro NSIS_HOOK_PREUNINSTALL
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -Command "Remove-NetFirewallRule -DisplayName $\'AhBi Defender Guard*$\' -ErrorAction SilentlyContinue"'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard v${VERSION}"'
  Pop $0
  Pop $1
!macroend
