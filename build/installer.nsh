!include "LogicLib.nsh"

!macro customInit
  ${Unless} ${Silent}
    ReadRegStr $R0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
    ${If} $R0 == ""
      ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
    ${EndIf}
    ${If} $R0 == ""
      ReadRegStr $R0 HKLM "Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
    ${EndIf}

    ${If} $R0 != ""
      ReadRegStr $R1 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
      ${If} $R1 == ""
        ReadRegStr $R1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
      ${EndIf}
      ${If} $R1 == ""
        StrCpy $R1 "$INSTDIR"
      ${EndIf}

      MessageBox MB_YESNOCANCEL|MB_ICONQUESTION "AhBi Defender Guard이(가) 이미 설치되어 있습니다.$\r$\n$\r$\n[예] 기존 앱 제거 후 새로 설치$\r$\n[아니오] 기존 설치 위에 덮어쓰기$\r$\n[취소] 설치 중단" IDYES _UninstallExisting IDNO _OverwriteExisting
      Abort

      _UninstallExisting:
        DetailPrint "Removing existing AhBi Defender Guard installation..."
        ExecWait '"$R0" /S _?=$R1'
        Goto _ContinueInstall

      _OverwriteExisting:
        DetailPrint "Overwriting existing AhBi Defender Guard installation..."
    ${EndIf}
  ${EndUnless}

  _ContinueInstall:
!macroend

!macro customInstall
  DetailPrint "Registering Windows Firewall rules silently..."
  ; Remove previous rules matching base name or current versioned name before registering
  nsExec::ExecToStack 'netsh advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0
  Pop $1
  nsExec::ExecToStack 'netsh advfirewall firewall delete rule name="AhBi Defender Guard v${VERSION}"'
  Pop $0
  Pop $1

  ; 1) Base app name firewall rules (Inbound / Outbound)
  nsExec::ExecToStack 'netsh advfirewall firewall add rule name="AhBi Defender Guard" dir=in action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
  Pop $1
  nsExec::ExecToStack 'netsh advfirewall firewall add rule name="AhBi Defender Guard" dir=out action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
  Pop $1

  ; 2) Versioned app name firewall rules (Inbound / Outbound)
  nsExec::ExecToStack 'netsh advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=in action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
  Pop $1
  nsExec::ExecToStack 'netsh advfirewall firewall add rule name="AhBi Defender Guard v${VERSION}" dir=out action=allow program="$INSTDIR\AhBi-Defender-Guard.exe" enable=yes profile=any'
  Pop $0
  Pop $1
!macroend

!macro customUnInstall
  DetailPrint "Cleaning up Windows Firewall rules..."
  nsExec::ExecToStack 'netsh advfirewall firewall delete rule name="AhBi Defender Guard"'
  Pop $0
  Pop $1
  nsExec::ExecToStack 'netsh advfirewall firewall delete rule name="AhBi Defender Guard v${VERSION}"'
  Pop $0
  Pop $1
!macroend
