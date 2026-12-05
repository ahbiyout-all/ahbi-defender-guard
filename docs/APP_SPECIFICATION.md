# AhBi Defender Guard 시스템 명세서 (Application Specification)

**버전**: v1.6.2  
**저장소**: `AhBiYout-all/ahbi-defender-guard`  
**개발자 / 소속**: AhBiYout · (주)청운정보시스템 ([https://www.cisnet.co.kr](https://www.cisnet.co.kr))

---

## 1. 제품 개요 및 플랫폼 범위

**AhBi Defender Guard**는 Microsoft Defender 바이러스 백신의 검사 예외(`ExclusionPath`, `ExclusionExtension`, `ExclusionProcess`)를 정밀 관리하는 **Windows PC 전용** 데스크톱 및 웹 미리보기 애플리케이션입니다.

- **지원 런타임**: Windows 10 / Windows 11 (Electron, Tauri) 및 브라우저 미리보기(Web `localStorage` 영구 저장 폴백)
- **미지원 플랫폼**: Microsoft Defender (`MpPreference`) 정책이 존재하지 않는 Android(APK) 및 iOS 환경은 지원 대상에서 제외됩니다.

---

## 2. 아키텍처 구성

| 계층 | 주요 모듈 | 역할 |
| :--- | :--- | :--- |
| **UI / 상태 관리** | `src/App.tsx`, `src/store/useAppStore.ts`, `src/components/*` | 5개 작업 뷰(`예외 관리`, `보안 제어`, `추천 프리셋`, `스크립트 / 백업`, `작업 기록`), 실행 프로세스 피커 모달(`ProcessPickerModal.tsx`), 디펜더 중지/시작 모달(`DefenderControlModal.tsx`), 모달 열림 인식 및 쿨다운 기반 창 포커스 자동 새로고침, 키 기반(`clearActiveOperation`) 글로벌 작업 진행 바·상태 배너(`activeOperation`), 버튼/행 `Loader2` 동작 모션, 다국어(KO/EN), 라이트/다크 테마 |
| **분류 및 보안 유틸리티** | `src/utils/exclusionClassifier.ts`, `src/utils/security.ts` | 경로·확장자(`*.ext` 포함)·프로세스 자동 분류, 대소문자 무시 중복 제거, 제어문자/스마트 따옴표/PowerShell 특수문자 이스케이프, IP/CIDR 검증(`isValidIpOrCidr`) |
| **PowerShell 명령 생성** | `shared/powerShellActions.mjs`, `src/services/powerShellCommands.ts` | `Get-MpPreference`, `Get-MpComputerStatus`, `$null` 가드 기반 조건부 조기 종료 폴링(`BehaviorMonitor`/`IOAV`/클라우드/보안 스위치 150ms 폴링·실시간 보호 최대 6초 폴링 및 8회차 자동 재시도), 예외 변경 후 단일 세션 스냅샷 반환(`DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT`), 개별 `try/catch` 기반 Windows 기본값 일괄 복원(`defender-reset-security-defaults`, 3대 엔진 검증), `Start-MpScan`/`Start-MpWDOScan`, `Update-MpSignature`, `Get-MpThreatDetection`, `Add/Remove-MpPreference`, `Get-Process` 조회·제어 및 `try/catch -ErrorAction Stop` 오류 전파 (Electron 메인 프로세스·Tauri 공통 단일 소스) |
| **런타임 브릿지** | `src/services/systemApi.ts`, `main.js`, `preload.js`, `src-tauri/src/*` | Electron IPC(`execute-system-action` 구조화 페이로드 전용 + 메인 프로세스 명령 생성), Tauri v2 Command(`run_powershell`, `save_file`, `open_external`, `get_app_version`, `check_is_admin`), 네이티브 Save Dialog(`saveTextFile`), JSON 출력 추출·폴백 스냅샷 보완, 브라우저 폴백 통합 제어 |
| **Tauri 권한 및 매니페스트** | `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src-tauri/build.rs`, `src-tauri/admin.manifest` | Tauri v2 엄격한 CSP(`script-src 'self'`), 코어/다이얼로그 권한 부여, Windows `Common-Controls` v6(`TaskDialogIndirect` 지원) 및 `requireAdministrator` 매니페스트 내장 |
| **실시간 자동 업데이터** | `src/services/updaterService.ts`, `src/components/UpdateModal.tsx` | GitHub Releases API 최신 버전 SemVer 비교, 런타임(Electron/Tauri · Setup/Portable)별 설치 에셋 매칭, 새 버전 알림 팝업 자동 실행 |

---

## 3. 보안 및 입력 검증 규칙

1. **PowerShell 이스케이프 · `$null` 가드 및 실행 경로 고정**: `sanitizeForPowerShell()`은 제어문자와 스마트 따옴표를 정제·이스케이프하며 단일 예외 추가·삭제 입력의 양끝 따옴표를 정규화하고, `Get-MpThreatDetection` 결과 조회(`if ($detections)`) 및 조기 종료 폴링 속성 검사(`$null -ne ...`)에서 `$null` 형변환 오판을 차단합니다. 또한 `FullScan` 백그라운드 실행은 `"$PSHOME\powershell.exe"`를 사용하고, Electron `main.js` 및 Tauri `src-tauri/src/lib.rs`는 `C:\Windows\System32` 절대 경로 실행 파일을 우선 호출합니다.
2. **외부 URL 화이트리스트 및 런타임 실행**: `updaterService.ts`, Electron `main.js`(`open-external`), Tauri `src-tauri/src/lib.rs`(`open_external` · GUI 메인 스레드 Win32 `ShellExecuteW` + `explorer.exe`/`rundll32.exe` 폴백) 모두 `https:` 프로토콜과 허용된 공식 도메인(`github.com`, `objects.githubusercontent.com`, `github-releases.githubusercontent.com`, `ahbiyoutvibe.blogspot.com`, `cisnet.co.kr`)만 허용하며 사용자 인증정보(`@`), 비표준 포트, 백슬래시(`\`), 제어·공백 문자를 차단합니다.
3. **IPC 신뢰 경계, 창 격리 & 파일 저장 보안**: Electron `execute-system-action`은 19종의 허용 액션별 입력 페이로드(허용 키, 열거형, CPU 비율 `0` 또는 `5..100`, IPv4/IPv6/CIDR, 스캔 대상)와 `win.webContents`/`mainFrame` 송신자 일치 여부를 검증한 뒤 메인 프로세스(`shared/powerShellActions.mjs`)에서 직접 PowerShell 명령을 조립하며, raw `run-powershell` 채널은 노출하지 않습니다. 또한 `BrowserWindow` 팝업 차단·`will-navigate` 경로 제한, `get-path` 허용 목록, Tauri WebView2 CSP(`script-src 'self'`), 그리고 `.`/`..`·예약 문자 차단(`save-file`/`save_file`)을 적용합니다.
4. **개인정보 및 종속성 보호**: 코드베이스 및 버전 관리 내역에 개인 이메일 및 비밀키가 포함되지 않도록 `.gitignore`와 로컬 푸시 검증 스크립트로 차단하며, 미사용 패키지를 제거해 런타임 취약점을 없앱니다.

---

## 4. 배포, 포터블 및 인스톨러 규격 (`package.json` / `src-tauri/tauri.conf.json` / `build/*.nsh`)

- **Electron Unpacked Multi-File 설치**: `asar: false` 설정으로 설치 경로에 개별 파일 구조로 배포되며, 인스톨러 번들 내 불필요 파일(`src/`, `docs/`, `node_modules/`, `*.md`, `*.txt`)과 타겟 간 중복 포터블 파일 혼입을 차단합니다.
- **Windows 포터블(Portable) 단일 실행 파일**: 별도 설치 없이 실행 가능한 `AhBi-Defender-Guard-Portable-<VERSION>.exe`(Electron, UAC 관리자 권한 요청)와 `AhBi-Defender-Guard-Tauri-Portable-<VERSION>.exe`(Tauri v2 독립 실행 바이너리)를 함께 생성합니다.
- **Tauri 네이티브 데스크톱 앱**: `AhBi-Defender-Guard.exe` 단일 네이티브 바이너리 + WebView2 기반으로 동작하며 `build/tauri-installer-hooks.nsh`를 통해 동일한 NSIS 설치·방화벽 정책을 적용합니다.
- **기존 설치 처리**: 대화형 설치 시 기존 설치가 감지되면 `[제거 후 설치 / 덮어쓰기 / 취소]`를 확인하고, 무인 설치(`/S`) 시 중단 없이 진행합니다.
- **방화벽 규칙 자동 등록 및 업그레이드 정리**: 설치 및 제거 시 기존 구버전 규칙(`AhBi Defender Guard*`)을 일괄 정리한 뒤 기본 앱 이름(`AhBi Defender Guard`)과 현재 버전 포함 이름(`AhBi Defender Guard v<VERSION>`)의 인바운드/아웃바운드 허용 규칙을 Windows 방화벽에 조용히 등록·정리합니다.
