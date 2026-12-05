!include "LogicLib.nsh"

!macro customInit
  ${Unless} ${Silent}
    StrCpy $R1 ""
    ReadRegStr $R1 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
    ${If} $R1 == ""
      ReadRegStr $R1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
    ${EndIf}
    ${If} $R1 == ""
      ReadRegStr $R1 HKLM "Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
    ${EndIf}

    ReadRegStr $R0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
    ${If} $R0 == ""
      ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
    ${EndIf}
    ${If} $R0 == ""
      ReadRegStr $R0 HKLM "Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
    ${EndIf}

    ${If} $R0 != ""
    ${OrIf} ${FileExists} "$INSTDIR\${PRODUCT_FILENAME}.exe"
      ${If} $R1 == ""
        StrCpy $R1 "$INSTDIR"
      ${EndIf}

      MessageBox MB_YESNOCANCEL|MB_ICONQUESTION "AhBi Defender Guard이(가) 이미 설치되어 있습니다.$\r$\n$\r$\n[예] 기존 앱 제거 후 새로 설치$\r$\n[아니오] 기존 설치 위에 덮어쓰기$\r$\n[취소] 설치 중단" IDYES _UninstallExisting IDNO _OverwriteExisting
      Abort

      _UninstallExisting:
        ${If} ${FileExists} "$R1\Uninstall ${PRODUCT_FILENAME}.exe"
          ExecWait '"$R1\Uninstall ${PRODUCT_FILENAME}.exe" /S _?=$R1'
        ${ElseIf} ${FileExists} "$INSTDIR\uninstall.exe"
          ExecWait '"$INSTDIR\uninstall.exe" /S _?=$INSTDIR'
        ${ElseIf} $R0 != ""
          ExecWait '$R0 /S _?=$R1'
        ${EndIf}
        Sleep 500
        Goto _ContinueInstall

      _OverwriteExisting:
        ; Proceed with overwrite install
    ${EndIf}
  ${EndUnless}

  _ContinueInstall:
!macroend

!macro customInstall
  DetailPrint "Registering Windows Firewall rules silently..."
  ; Clean all prior/current base or versioned rules so overwrite upgrades do not leave orphaned version rules
  nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -Command "Remove-NetFirewallRule -DisplayName $\'AhBi Defender Guard*$\' -ErrorAction SilentlyContinue"'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="AhBi Defender Guard v${VERSION}"'
  Pop $0
  Pop $1

  ; 1) Base app name firewall rules (Inbound / Outbound)
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard" dir=in action=allow program="$INSTDIR\${PRODUCT_FILENAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard" dir=out action=allow program="$INSTDIR\${PRODUCT_FILENAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1

  ; 2) Versioned app name firewall rules (Inbound / Outbound)
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=in action=allow program="$INSTDIR\${PRODUCT_FILENAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1
  nsExec::ExecToStack '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=out action=allow program="$INSTDIR\${PRODUCT_FILENAME}.exe" enable=yes profile=any'
  Pop $0
  Pop $1
!macroend

!macro customUnInstall
  DetailPrint "Cleaning up Windows Firewall rules..."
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
