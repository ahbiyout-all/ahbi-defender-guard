# 🛠 AhBi Defender Guard v1.6.2 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.6.2 (Tauri 초경량(Lite) 버전 외부 사이트 링크 실행 오류 수정)
- **배포일**: 2026년 12월 5일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. Tauri 초경량(Lite) 버전 외부 URL 실행 방식 재설계 (`src-tauri/src/lib.rs`, `src/services/systemApi.ts`)
- **원인**: Tauri 백엔드 `open_external` 명령이 숨김 PowerShell(`CREATE_NO_WINDOW`, `-NonInteractive`)로 `Start-Process`를 비동기 `.spawn()`만 수행하고 즉시 `success: true`를 반환해, Windows UAC/COM 환경에서 하단 푸터 사이트 링크(`(주)청운정보시스템`, `GitHub`, `공식 블로그`)와 업데이트 링크가 실행되지 않는 문제가 있었습니다.
- **Win32 `ShellExecuteW` 메인 스레드 실행 및 다중 폴백 적용**: `open_external`이 허용 URL 정규화(`normalize_allowed_external_url`) 후 Tauri GUI 메인 스레드(`app.run_on_main_thread`)에서 Windows `ShellExecuteW`를 직접 호출하고 반환 코드(`> 32`)를 검증하며, 실패 시 `C:\Windows\explorer.exe` 및 `C:\Windows\System32\rundll32.exe` 폴백을 순차 시도하도록 개선했습니다.
- **클라이언트 외부 URL 호출 정합성 개선 (`systemApi.ts`)**: `isSafeExternalUrl`를 정적 임포트로 전환해 동적 임포트 지연을 제거하고, 데스크톱(Tauri/Electron) 런타임에서는 WebView 내부 `<a target="_blank">` 우회 없이 실제 네이티브 실행 성공 여부를 반환하도록 정리했습니다.

---

# 🛠 AhBi Defender Guard v1.6.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.6.1 (심층 점검 — PowerShell `$null` 판별·동시성 레이스 컨디션·스냅샷 폴백·입력/URL 검증 수정)
- **배포일**: 2026년 12월 5일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. PowerShell 상태 폴링 정합성 & 스냅샷 폴백 보완
- **PowerShell `$null` 속성 형변환 오판 차단 (`shared/powerShellActions.mjs`)**: `defender-set-preference` 조기 종료 폴링에서 Windows 10 하위 호환 누락 속성이나 `ScanAvgCPULoadFactor = 0`(무제한) 비교 시 `$null`이 `[bool]`(`$false`) 또는 `[int]`(`0`)로 자동 변환되어 미반영 상태를 조기 완료로 오판하던 문제를 `$null -ne $pChk.<Prop>` 명시 가드로 해결했습니다.
- **단일 예외 추가/삭제 양끝 따옴표 정규화 및 페이로드 검증 일치 (`shared/powerShellActions.mjs`, `main.js`)**: `defender-add-exclusion` / `defender-remove-exclusion` 실행 및 Electron `validateActionPayload` 단계에서 양끝 따옴표를 먼저 제거해 빈 따옴표(`""`)가 우회 통과하지 않고 정확히 거부되도록 통일했습니다.
- **보안 제어 5종 액션의 스냅샷 폴백 보강 (`src/services/systemApi.ts`)**: `setDefenderNotificationPolicy`, `manageDefenderList`, `runDefenderScan`, `updateDefenderSignatures`, `clearDefenderThreatHistory`가 스크립트 직렬 스냅샷을 수신하지 못한 예외 상황에서도 `getDefenderSecurityConfig()` 폴백 조회를 수행하도록 통일했습니다.

### 2. 비동기 동시성 · 포커스 재동기화 · UI/IPC 안정성 개선
- **작업 키 기반 상태 배너 해제 및 톤 색상 동기화 (`useAppStore.ts`, `App.tsx`)**: 비동기 `finally` 정리가 무조건 `activeOperation`을 지우던 방식을 `clearActiveOperation(key)`로 교체해 중첩 작업 중 다른 작업 배너가 조기 소멸되는 현상을 방지하고, 배너 테두리 및 `Loader2` 스피너 색상이 `activeOperation.tone`(`rose`/`amber`/`sky`/`emerald`)과 일치하도록 수정했습니다.
- **중복 포커스 동기화·버튼 동시 실행 차단 및 타이머 정리 (`App.tsx`, `DefenderControlModal.tsx`, `DefenderControlWorkspace.tsx`, `ExclusionsWorkspace.tsx`, `PresetsWorkspace.tsx`, `PowerShellWorkspace.tsx`)**: 모달이 열린 동안 워크스페이스 포커스 자동 갱신을 일시 중지하고, 전역 `lastStatusSyncAt` 공유 쿨다운과 `Windows 보안 열기` 후 `800ms` 경과 가드, 헤더 동기화·가져오기 및 일괄 가져오기 버튼의 작업 중 잠금을 적용했으며, 복사 피드백 타이머(`copiedTimerRef`)의 언마운트 클린업을 추가했습니다.
- **Tauri 외부 URL 백슬래시 차단 (`src-tauri/src/lib.rs`)**: `is_allowed_external_url`에서 백슬래시(`\`) 포함 URL을 명시적으로 거부하도록 보강했습니다.

---

# 🛠 AhBi Defender Guard v1.6.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.6.0 (조건부 조기 종료 폴링·단일 세션 스냅샷 동기화·포커스 자동 새로고침·작업 중 동작 모션 적용)
- **배포일**: 2026년 12월 5일
- **구분**: 마이너(MINOR)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. PowerShell 상태 검증 대기 시간 최적화 & 단일 세션 스냅샷 엔진
- **조건부 조기 종료(Early-Exit) 검증 폴링 적용**: `shared/powerShellActions.mjs`의 `defender-set-preference`가 `BehaviorMonitor`/`IOAVProtection`(150ms×16회, 최대 2.4s), 클라우드·랜섬웨어·PUA·네트워크 보호(150ms×8회, 최대 1.2s), 검사 CPU 제한(150ms×6회, 최대 900ms)을 실제 엔진·정책 반영 즉시 종료하도록 개선했습니다. 변조 방지(`IsTamperProtected`)가 켜진 PC에서 민감 항목 변경 시 150ms 추가 안정화 대기를 적용해 오판을 줄입니다.
- **실시간 보호 + 부가 보호 3종 동기화 & 기본값 복원 검증 강화**: `defender-stop-protection` / `defender-start-protection`에서 `includeExtra` 활성 시 실시간 보호 전환 후 최대 1.0초간 동작 모니터링·IOAV 반영을 추가 확인하고, `defender-reset-security-defaults`는 3대 엔진(`RealTimeProtectionEnabled`, `BehaviorMonitorEnabled`, `IoavProtectionEnabled`)을 모두 검증하며 8회차에 미전환 코어 항목을 자동 재시도합니다.
- **단일 세션 예외 스냅샷 반환(`DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT`)**: 예외 추가·삭제·일괄 추가·일괄 삭제·전체 초기화 완료 직후 100ms 안정화 후 `exclusions`와 `status` JSON을 한 번의 PowerShell 세션에서 즉시 반환해(`systemApi.extractExclusionsSnapshot`) 중복 프로세스 기동을 제거하고 반영 지연·속도를 동시에 개선했습니다.
- **작업별 최소 정밀 대기 및 창 포커스 자동 동기화**: `Start-MpScan` 빠른/지정 검사 완료 타임스탬프 반영(150ms), 알림 억제 정책(100ms), 보호 폴더·허용 앱·IP 예외(120ms) 대기를 최적화했으며, 창 포커스·가시성 복귀 시 쿨다운 기반 자동 동기화를 수행합니다(특히 **Windows 보안 열기** 클릭 후 복귀 시 1~1.5초 빠른 재동기화).

### 2. 작업 중(Working) 동작 모션 & 실시간 진행 상태 피드백 강화
- **상단 글로벌 진행 바 & 실시간 작업 상태 배너 (`App.tsx`, `useAppStore.ts`, `index.css`)**: GPU 합성(`transform`/`opacity`) 기반 불확정 상단 진행 막대(`animate-indeterminate-bar`, `prefers-reduced-motion` 준수)와 진행 중인 작업 내용(`activeOperation`)을 표시하는 실시간 상태 배너(`role="status"`)를 추가했습니다.
- **작업 공간 전반 스피너·행 하이라이트 적용**: `ExclusionsWorkspace`, `PresetsWorkspace`, `DefenderControlModal`, `DefenderControlWorkspace`의 모든 추가/삭제/일괄 작업/스캔/정의 업데이트/토글/프리셋/기본값 복원 버튼에 `Loader2` 회전 아이콘과 동적 진행 문구를 적용하고, 삭제 중 행 하이라이트와 전환 중 상태 행 `확인 중...` 표시를 추가했습니다.

---

# 🛠 AhBi Defender Guard v1.5.2 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.5.2 (Electron IPC 실행 경계 재설계·WebView2 CSP 적용·동일 초 동기화 버그 수정)
- **배포일**: 2026년 12월 5일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. Electron IPC 신뢰 경계 재설계 & 브라우저 창·Tauri WebView2 보안 강화
- **메인 프로세스 단일 PowerShell 명령 생성 (`shared/powerShellActions.mjs`)**: 렌더러가 보낸 PowerShell 문자열(`payload.cmd`)을 실행하던 구조를 제거하고, 공용 모듈(`shared/powerShellActions.mjs`)을 통해 Electron `main.js`가 허용 액션·페이로드 검증 직후 직접 스크립트를 생성하도록 전환했습니다.
- **미사용 raw PowerShell IPC 채널 제거 및 송신자·경로 제한**: `preload.js`와 `main.js`에서 미사용 `run-powershell` 채널을 제거하고, 모든 주요 IPC 핸들러에서 `win.webContents` 및 `mainFrame` 송신자 일치 여부와 `get-path` 디렉터리 허용 목록을 검증합니다.
- **창 탐색·팝업 차단 및 Tauri v2 CSP 적용**: `main.js` `BrowserWindow`에 `setWindowOpenHandler(() => ({ action: 'deny' }))`와 로컬 개발 서버·패키징 번들 외 이동 차단(`will-navigate`) 가드를 추가했으며, `src-tauri/tauri.conf.json`에 WebView2 콘텐츠 보안 정책(`csp`)을 적용해 인라인 스크립트 주입을 차단했습니다.

### 2. 상태 동기화 · 파일 가져오기 · 웹 미리보기 입력 정합성 보완
- **동일 초(1초 단위) 보호 상태 동기화 누락 버그 해결**: `DefenderControlWorkspace.tsx`가 `lastSynced`(`HH:MM:SS`) 문자열로 동기화 여부를 건너뛰던 로직을 객체 참조 비교(`lastPushedStatusRef`)로 교체해, **디펜더 중지/시작** 모달에서 1초 이내에 연속 전환해도 **보안 제어** 탭 상태가 즉시 반영되도록 수정했습니다.
- **파일 읽기 실패 처리·입력 공백 정제·React 목록 키 접두사 보완**: `.txt`/`.json` 가져오기(`App.tsx`)에 `reader.onerror` 오류 배너·작업 기록 처리를 추가했고, `systemApi.ts` 웹 미리보기 모드에서 예외 카테고리 유효성 검사와 일괄 추가·삭제 항목 공백 트림(`trim()`)을 적용했으며, `PresetsWorkspace.tsx` 목록 키에 카테고리 접두사(`path:`, `ext:`, `proc:`)를 부여했습니다.

---

# 🛠 AhBi Defender Guard v1.5.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.5.1 (심층 점검·보안 강화·상태 동기화·오류 일괄 수정)
- **배포일**: 2026년 12월 4일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. 보안 제어 스냅샷 · PowerShell 실행 안전성 · UI 상태 동기화 오류 수정
- **빈 PC 가짜 위협 항목(`Threat #`) 표시 버그 해결**: `powerShellCommands.ts`의 `Get-MpThreatDetection` 결과가 `$null`일 때 PowerShell 5.1 `@($null)` 배열 래핑으로 인해 존재하지 않는 빈 위협 행 1건이 생성되던 문제를 `if ($detections)` 가드로 차단하고, React 목록 키(`threat.id` + 인덱스) 충돌을 방지했습니다.
- **실시간 보호 상태 외부 동기화 및 기본값 복원 대기 시간 통일**: 상단 헤더 `디펜더 동기화`나 **디펜더 중지/시작** 모달에서 실시간 보호·동작 모니터링·IOAV 상태를 변경했을 때 **보안 제어** 탭 상태와 즉시 동기화되도록 개선했으며, `기본값 복원` 후 `RealTimeProtectionEnabled` 확인 폴링도 6초(24×250ms) 및 8회차 재시도로 통일했습니다.
- **`ScanAvgCPULoadFactor = 0`(무제한) 및 정책 잠금 검증 보완**: Windows Defender의 `0`(CPU 무제한) 값이 JavaScript falsy 처리로 인해 `50%`로 덮어써지던 문제를 `normalizeCpuFactor()`로 해결하고, 그룹 정책 잠금 여부 검증(`setDefenderPreference`) 항목에 `ScanAvgCPULoadFactor`를 추가했습니다.
- **다국어 잠금 항목 안내, 따옴표 자동 제거 및 웹 기본값 일치**: `기본값 복원` 시 부분 잠금된 항목 목록(`unappliedItems`)이 영문 모드에서도 한국어로 고정 표시되던 문제를 해결해 KO/EN 언어에 맞춰 출력하며, 보호 폴더·허용 앱·사용자 지정 검사 경로 입력 시 탐색기 `"경로로 복사"` 따옴표를 자동 제거하고 브라우저 미리보기 초기값(`EnableNetworkProtection: Disabled`, `DisableRemovableDriveScanning: $true`, `DisableEmailScanning: $true`)을 실제 Windows 기본값과 일치시켰습니다.

### 2. Electron / Tauri IPC 검증 · 바이너리 경로 보안 및 종속성 취약점 제거
- **Electron IPC 페이로드 검증 & Tauri/NSIS 절대 경로 실행 고정**: `main.js` `execute-system-action`에서 PowerShell 실행 전 액션별 허용 키·열거형·IP/CIDR·경로 파라미터를 검증하고, 관리자 권한 판별도 셸 호출 대신 `C:\Windows\System32\net.exe` `execFileSync`로 전환했습니다. `src-tauri/src/lib.rs`, `powerShellCommands.ts` 전체 검사(`"$PSHOME\powershell.exe"`), Electron/Tauri NSIS 설치 스크립트(`$SYSDIR\netsh.exe`, `$SYSDIR\WindowsPowerShell\v1.0\powershell.exe`) 모두 시스템 절대 경로를 우선 참조하도록 강화했습니다.
- **파일명·외부 URL·가져오기·날짜 파싱 검증 강화 및 DOM 스코프 격리**: Electron `save-file` 및 Tauri `save_file`에서 `.`/`..` 및 Windows 예약 문자를 차단하고, 외부 URL 검증(`main.js`, `lib.rs`, `updaterService.ts`)에서 사용자 인증정보(`@`), 비표준 포트, 제어/공백 문자를 차단했습니다. `.txt`/`.json` 파일 가져오기 시 선행 UTF-8 BOM을 안전 제거하고 웹 미리보기 삭제 비교를 대소문자 무시로 통일했으며, `UpdateModal.tsx` 날짜 파싱 가드와 `winpeDialog.ts` 루트 스코프 쿼리를 적용했습니다.
- **미사용 런타임 패키지 정리**: 코드베이스에서 사용되지 않는 `@google/genai`, `qrcode.react`를 `package.json`에서 제거해 프로덕션 종속성 트리 내 보안 권고 9건(`npm audit --omit=dev`)을 모두 해소했습니다.

---

# 🛠 AhBi Defender Guard v1.5.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.5.0 (보안 제어 탭 — Windows 기본 환경 값 일괄 복원 기능 추가)
- **배포일**: 2026년 12월 4일
- **구분**: 마이너(MINOR)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. 보안 제어 탭 — Windows 기본 환경 값 복원(`기본값 복원`) 기능 신설
- **상단 워크스페이스 `기본값 복원` 버튼 및 안전 확인 모달 추가**: `보안 제어`(`DefenderControlWorkspace.tsx`) 상단에 **기본값 복원**(`Reset Defaults`) 버튼을 추가하고, 복원 전후 범위와 사용자 데이터 보존 내역을 명확히 확인하는 모달(`ConfirmModal`)을 제공합니다.
- **표준 Windows 10/11 Defender 기본값 일괄 복원**: 실시간 보호·동작 모니터링·IOAV 검사 켜짐, 클라우드 전송 보호(`MAPSReporting = Advanced`), 안전한 샘플 자동 전송(`SendSafeSamples`), 첫 발견 시 차단 켜짐, 클라우드 차단 수준(`Default`), 알림 억제 정책 해제(`Notification_Suppress` 제거), 제어된 폴더 액세스(`Disabled`), PUA 차단(`Enabled`), 네트워크 보호(`Disabled`), 검사 CPU 제한(`50%`), 압축·스크립트 검사 켜짐 및 이동식 드라이브·네트워크 드라이브·이메일 기본 검사 옵션을 Windows 초기 상태로 되돌립니다.
- **사용자 예외 및 사용자 지정 목록 안전 보존**: 기본값 복원 실행 시 기존에 등록한 **예외 항목(경로·확장자·프로세스)**, **보호된 폴더**, **허용된 앱**, **IP 예외 목록**, **위협 기록**은 삭제하거나 변경하지 않고 그대로 유지합니다.
- **변조 방지(Tamper Protection) 격리 처리 및 부분 적용 진단**: `powerShellCommands.ts`의 `defender-reset-security-defaults`가 각 설정 항목을 개별 `try/catch` 블록으로 적용해 변조 방지가 켜져 있거나 그룹 정책이 걸린 항목이 있더라도 나머지 설정은 중단 없이 복원하며, `systemApi.resetDefenderSecurityDefaults()`가 실제 스냅샷을 대조해 미적용된 잠금 항목을 경고 배너와 `Windows 보안 설정` 바로가기로 안내합니다.

---

# 🛠 AhBi Defender Guard v1.4.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.4.0 (Windows Defender 보안 제어 탭 신설 — 바이러스·위협 방지 통합 제어)
- **배포일**: 2026년 12월 4일
- **구분**: 마이너(MINOR)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. Defender 보안 제어 탭 (`DefenderControlWorkspace.tsx`) 신설
- 상단 메인 내비게이션에 **보안 제어**(`Security`) 탭을 신설하여 Microsoft Defender의 핵심 보안 설정과 검사·방어 기능을 한 화면에서 체계적으로 조회·제어할 수 있도록 확장했습니다.
- **핵심 보호 · 클라우드 설정**: 실시간 보호, 동작 모니터링, 다운로드·첨부 검사(IOAV), 클라우드 전송 보호(`MAPSReporting`: 꺼짐/기본/고급), 자동 샘플 전송(`SubmitSamplesConsent`), 첫 발견 시 차단(`DisableBlockAtFirstSeen`), 클라우드 차단 수준(`CloudBlockLevel`), 보안 알림 억제 정책(`Notification_Suppress`) 전환을 지원하며 변조 방지(Tamper Protection) 및 정책 잠금 여부를 정확히 교차 검증·안내합니다.
- **랜섬웨어 방지 · 앱 · 네트워크 보호**: 제어된 폴더 액세스(`EnableControlledFolderAccess` 꺼짐/켜짐/감사 모드), 보호된 폴더(`ControlledFolderAccessProtectedFolders`) 및 허용 앱(`ControlledFolderAccessAllowedApplications`) 탐색기 선택 등록·삭제, PUA 차단(`PUAProtection`), 네트워크 보호(`EnableNetworkProtection`)를 제공합니다.
- **즉시 검사 · 정의 업데이트 · 위협 기록**: 빠른 검사, 백그라운드 전체 검사, 사용자 지정 폴더 검사(`Start-MpScan`), 확인 모달 기반 오프라인 검사 예약(`Start-MpWDOScan`), 보안 인텔리전스 업데이트(`Update-MpSignature`), 최근 위협 탐지 기록 조회(`Get-MpThreatDetection`) 및 캐시 정리(`Remove-MpThreat`)를 지원합니다.
- **세부 검사 성능 및 IP 예외**: 검사 시 최대 CPU 점유율 제한(`ScanAvgCPULoadFactor` 5%~100%), 압축 파일·스크립트·이동식 드라이브·네트워크 드라이브·이메일 검사 토글 및 IPv4/IPv6/CIDR 검증 기반 **IP 주소 예외(`ExclusionIpAddress`)** 관리 기능을 추가했습니다.

### 2. IPC 허용 목록, PowerShell 스냅샷 엔진 및 웹 미리보기 통합
- `main.js` `execute-system-action` 허용 목록과 `powerShellCommands.ts` · `systemApi.ts`에 7종의 보안 제어 커맨드(`defender-get-security-config`, `defender-set-preference`, `defender-set-notification-policy`, `defender-manage-cfa-list`, `defender-run-scan`, `defender-update-signatures`, `defender-clear-threat-history`)를 엄격한 화이트리스트 및 입력 검증(`isValidIpOrCidr`)과 함께 추가하고 브라우저 미리보기 시뮬레이션을 연동했습니다.

---

# 🛠 AhBi Defender Guard v1.3.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.3.1 (디펜더 실시간 보호 중지/시작 상태 검증 대기·재시도 및 정책 진단 개선)
- **배포일**: 2026년 12월 4일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. 디펜더 실시간 감시 중지/시작 판정 타이밍 오류 수정 (6초 폴링 및 재시도)
- **증상 원인**: `Set-MpPreference -DisableRealtimeMonitoring $true` 실행 시 동작 모니터링(`BehaviorMonitor`)과 다운로드 검사(`IOAV`)는 즉시 전환되지만 실시간 보호 엔진(`MsMpEng.exe`)의 `RealTimeProtectionEnabled` 상태 반영에는 수 초가 소요되어, 기존 고정 350ms 대기 방식에서 성급하게 실패(`중지 실패`)로 오판하던 문제를 수정했습니다.
- **최대 6초 상태 전환 폴링 및 자동 재시도**: `powerShellCommands.ts`의 `defender-stop-protection` / `defender-start-protection`이 250ms 간격으로 최대 24회(6초) 동안 `Get-MpComputerStatus`를 확인해 목표 상태에 도달하는 즉시 완료 처리하며, 약 2.25초 시점에도 미전환 시 `Set-MpPreference` 명령을 1회 자동 재시도합니다.
- **부가 옵션 격리 실행**: `-DisableBehaviorMonitoring` / `-DisableIOAVProtection` 설정이 별도 정책 제한을 받더라도 `try/catch`로 분리해 핵심 실시간 보호 전환이 중단되지 않도록 개선했습니다.

### 2. `Get-MpPreference` 교차 검증 및 모달 UX 개선
- **반영 지연 vs 정책 잠금 분리 진단**: `DisableRealtimeMonitoring` 정책 값(`Get-MpPreference`)과 실제 컴퓨터 상태(`Get-MpComputerStatus`)를 함께 조회(`systemApi.ts`)하여, 설정은 적용됐으나 OS 반영이 지연 중인 경우 경고(`반영 대기`)로 안내하고 정책/그룹 정책으로 되돌려진 경우 정확한 원인 안내와 **Windows 보안 설정 열기** 버튼을 제공합니다.
- **모달 푸터 단일 행 정렬**: `DefenderControlModal.tsx` 하단 푸터의 확인 시각 문구와 `닫기` 버튼이 두 줄로 꺾이지 않고 한 줄에 안정적으로 배치되도록 레이아웃(`min-w-0` / `shrink-0`)을 정리했습니다.

---

# 🛠 AhBi Defender Guard v1.3.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.3.0 (Windows Defender 실시간 보호 중지 및 시작 제어 모달 추가)
- **배포일**: 2026년 12월 4일
- **구분**: 마이너(MINOR)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. Windows Defender 중지 및 시작 제어 모달 (`DefenderControlModal.tsx`) 신설
- 상단 워크스페이스 툴바에 **디펜더 중지/시작**(`Defender Control`) 버튼을 추가하여 별도 제어 모달에서 Microsoft Defender 상태를 확인하고 즉시 중지하거나 다시 시작할 수 있습니다.
- **실시간 상태 및 변조 방지(Tamper Protection) 진단**: `Get-MpComputerStatus` 및 `WinDefend` 서비스를 조회해 실시간 보호(`RealTimeProtection`), 동작 모니터링(`BehaviorMonitor`), 다운로드·파일 검사(`IOAVProtection`), 변조 방지(`TamperProtection`) 상태를 한눈에 표시합니다.
- **중지/시작 후 실제 반영 검증 & Windows 보안 연동**: `Set-MpPreference` 실행 직후 실제 보호 상태 전환 여부를 재검증해 변조 방지(Tamper Protection)에 의한 차단을 정확히 감지·안내하며, **Windows 보안 설정 열기**(`windowsdefender://threatsettings`) 버튼으로 변조 방지 설정 화면으로 즉시 이동할 수 있습니다.
- **작업 기록(Activity History) 및 브라우저 미리보기 연동**: 디펜더 중지(`defender_stop`)·시작(`defender_start`) 이력을 타임라인에 기록하며 웹 미리보기 모드에서도 보호 상태 전환 시뮬레이션을 지원합니다.

---

# 🛠 AhBi Defender Guard v1.2.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.2.1 (코드 심층 점검 기반 보안·안정성·파일 저장 및 인스톨러 개선)
- **배포일**: 2026년 12월 4일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. 데스크톱 파일 내보내기(Save Dialog) 통합 및 JSON 인코딩 오류 수정
- `systemApi.saveTextFile()`을 신설하고 상단 **내보내기(.txt)** 및 **스크립트/백업(.ps1, .txt, .json)** 워크스페이스와 연동해 Electron/Tauri 환경에서 OS 기본 저장 위치 선택 다이얼로그와 디스크 저장을 사용하도록 개선했습니다. (저장 취소 시 불필요한 작업 기록 생략 및 저장 실패 시 오류 로그·알림 표시)
- Electron `main.js` 및 Tauri `src-tauri/src/lib.rs`의 `save-file`/`save_file` 핸들러가 `.json` 백업 파일에는 UTF-8 BOM(`\uFEFF`)을 추가하지 않도록 수정해 외부 JSON 파서 호환성을 확보했으며, `.ps1`/`.txt`는 기존처럼 BOM 중복 없이 UTF-8 BOM으로 저장됩니다.

### 2. Electron IPC 오류 전달·경로 보안 및 PowerShell 파싱 안정화
- `main.js` `executePowerShell`에서 `chcp 65001 >$null;`로 코드페이지를 고정하고 `::ERROR::` 마커의 실제 오류 원문을 `error` 필드로 추출·전달하도록 수정해, Electron 환경에서 디펜더 등록/가져오기 실패 원인이 누락되던 문제를 해결했습니다.
- `main.js` `save-file`에 `path.basename()` 경로 이탈 방어 로직을 추가하고, `restart-as-admin` 및 자동 권한 상승 루틴이 `getPowerShellPath()` 절대 경로 및 `--elevated` 플래그를 일관되게 사용하도록 보완했습니다.
- `systemApi.extractJsonFromOutput()`을 도입해 PowerShell 표준 출력 앞뒤에 경고나 공백이 섞여도 예외 목록 및 디펜더 상태 JSON을 안정적으로 파싱하며, `system-get-processes`에서 `.exe` 중복 접미사(`foo.exe.exe`)가 붙지 않도록 가드를 추가했습니다.

### 3. 포터블(Portable) 자동 업데이트 매칭, UI 접근성 및 인스톨러 방화벽 정리
- Electron 포터블 런타임(`PORTABLE_EXECUTABLE_FILE`) 감지(`systemApi.isPortableRuntime()`)를 연동해 포터블 버전으로 실행 중일 때는 GitHub Releases에서 `*Portable*.exe` 업데이트 자산을 우선 안내하도록 개선했습니다.
- `ExclusionsWorkspace` 목록 동기화 후 존재하지 않는 `selectedIds` 선택 상태를 자동 정리하고, `ProcessPickerModal` 행을 시맨틱 `<label>` 구조로 개선해 키보드·스크린 리더 접근성을 높였습니다.
- Electron(`build/installer.nsh`) 및 Tauri(`build/tauri-installer-hooks.nsh`) NSIS 설치·제거 훅에 `Remove-NetFirewallRule -DisplayName 'AhBi Defender Guard*'` 와일드카드 정리를 추가해 덮어쓰기 업그레이드 시 구버전(`v1.x.x`) 방화벽 규칙이 잔류하지 않도록 수정했습니다.

---

# 🛠 AhBi Defender Guard v1.2.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.2.0 (실행 중인 Windows 프로세스 목록 조회 및 다중 선택 기능 추가)
- **배포일**: 2026년 12월 4일
- **구분**: 마이너(MINOR)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. 예외 항목 등록 — 현재 실행 중인 프로세스 불러오기 기능 신설
- **실행 프로세스 피커 모달(`ProcessPickerModal.tsx`) 추가**: 예외 항목 등록 영역의 `자동` 및 `프로세스` 모드에서 **현재 프로세스 불러오기** 버튼으로 실행 중인 프로세스(`.exe`) 목록을 실시간 조회해 선택할 수 있습니다.
- **프로세스 조회 백엔드 브릿지 연동**: `powerShellCommands.ts`에 `system-get-processes`(`Get-Process` 기반 이름별 그룹화, 실행 인스턴스 수, 실행 경로, 메모리 사용량 집계) 커맨드를 추가하고, `main.js` IPC 허용 목록과 `systemApi.getRunningProcesses()`를 확장했습니다.
- **검색·정렬·중복 필터링 지원**: 이름순/메모리순 정렬, 프로세스명·경로 실시간 검색, 이미 디펜더에 등록된 프로세스 숨기기/표시 및 표시 항목 전체 선택 기능을 제공합니다.

---

# 🛠 AhBi Defender Guard v1.1.2 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.1.2 (Tauri Windows `TaskDialogIndirect` 프로시저 시작 지점 오류 수정)
- **배포일**: 2026년 12월 4일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. Windows Common Controls v6 매니페스트 종속성 누락 수정
- `src-tauri/build.rs`에서 커스텀 UAC 관리자 매니페스트(`src-tauri/admin.manifest`)를 적용할 때 Tauri 기본 매니페스트의 `Microsoft.Windows.Common-Controls` (`6.0.0.0`) 종속성이 누락되어, 실행 시 `comctl32.dll` v5가 로드되면서 `TaskDialogIndirect` 시작 지점을 찾지 못하던 오류를 해결했습니다.
- `src-tauri/admin.manifest`에 `Microsoft.Windows.Common-Controls` v6 종속성 블록을 추가하고 `src-tauri/build.rs` 및 CI 캐시 키가 매니페스트 변경을 즉시 추적하도록 보완했습니다.

---

# 🛠 AhBi Defender Guard v1.1.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.1.1 (TypeScript 정적 검증 `src-tauri/target` 캐시 충돌 해결)
- **배포일**: 2026년 12월 4일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. CI 환경 `tsc --noEmit` 바이너리 에셋 스캔 오류(`TS1490`) 수정
- GitHub Actions에서 `actions/cache@v4`가 `src-tauri/target/` 빌드 캐시를 복원한 뒤 `npm run lint`(`tsc --noEmit`)를 실행할 때, `tsconfig.json`의 `allowJs: true` 설정으로 인해 `tauri-codegen-assets/*.js` 압축/바이너리 에셋까지 타입 검사 대상에 포함되던 문제를 해결했습니다.
- `tsconfig.json`에 `"include"`(`src`, `vite.config.ts`, `main.js`, `preload.js`) 및 `"exclude"`(`node_modules`, `dist`, `release`, `src-tauri`, `build`)를 명시하여 빌드 산출물과 Tauri 타겟 폴더가 타입 검증에 혼입되지 않도록 차단했습니다.

---

# 🛠 AhBi Defender Guard v1.1.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.1.0 (Windows Electron · Tauri 포터블 실행 파일 추가)
- **배포일**: 2026년 12월 3일
- **구분**: 마이너(MINOR)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. Windows 포터블(Portable) 단일 실행 파일 배포 추가
- `package.json`의 Electron 빌드 타겟에 `portable`(`AhBi-Defender-Guard-Portable-<version>.exe`, 관리자 권한 실행)을 추가하고 `electron:build:portable` 스크립트를 신설했습니다.
- Tauri 빌드 결과물인 단일 독립 실행 바이너리(`AhBi-Defender-Guard-Tauri-Portable-<version>.exe`)를 함께 패키징하여 설치 없이 USB/네트워크 공유 폴더에서도 즉시 실행할 수 있습니다.
- GitHub Actions(`.github/workflows/release.yml`)가 Electron Setup/Portable 및 Tauri Setup/Portable 4종의 `.exe` 자산을 모두 검증하고 릴리스에 첨부하도록 확장했습니다.

### 2. 자동 업데이터 에셋 매칭 정교화
- GitHub Releases에 Setup과 Portable `.exe` 파일이 함께 올라갈 때 자동 업데이터(`updaterService.ts`)가 실행 런타임(Electron/Tauri)에 맞는 설치 파일(`*Setup*.exe`)을 우선 선택하도록 개선했습니다.

---

# 🛠 AhBi Defender Guard v1.0.2 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.2 (GitHub Actions/Releases 복구 및 배포·문서 체계 정비)
- **배포일**: 2026년 12월 3일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. GitHub Actions CI/CD 및 GitHub Releases 자동 배포 복구
- `.gitignore`에서 `.github/` 제외를 해제해 `.github/workflows/release.yml` 워크플로가 저장소에 정상 반영되도록 수정했습니다.
- `main`/`master` 브랜치 푸시, `v*` 태그 푸시 및 수동 실행(`workflow_dispatch`) 모두에서 자동 빌드·릴리스가 실행되도록 트리거와 단일 동시성 그룹(`windows-release`)을 구성했습니다.
- CI 환경에서 `electron-builder --publish never` 지정, `Cargo.toml` 기반 `actions/cache@v4` 적용, `package-lock.json` 동기화, Windows 아이콘 세트(`src-tauri/icons/`) 생성 및 `.nsh` UTF-8 BOM 적용으로 Electron/Tauri NSIS 인스톨러 빌드 실패 요인을 해소했습니다.

### 2. GitHub Releases 실시간 자동 업데이트 복원 및 강화
- 앱 시작 시 및 30분 주기 백그라운드 체크를 통해 `AhBiYout-all/ahbi-defender-guard` 최신 릴리스를 감지하고, 새 버전이 있을 경우 업데이트 알림 팝업(`UpdateModal.tsx`)을 자동 표시합니다.
- 팝업에서 현재/최신 버전, GitHub 저장소 및 릴리스 경로, 업데이트 버튼과 건너뛰기 기능을 제공합니다.

### 3. SemVer 버전 관리 및 배포용 문서(구글 블로거 · 깃허브) 신설
- `MAJOR.MINOR.PATCH` 유의적 버전 관리 기준에 맞춰 버전 동기화(`scripts/sync_version.js`)를 확장했습니다.
- `docs/GOOGLE_BLOGGER_POST.md` 및 `docs/GITHUB_REPOSITORY_GUIDE.md`에 `[작성 모드 (서식 있는 텍스트)]`와 `[HTML 편집 모드]` 문서를 추가했습니다.

---

# 🛠 AhBi Defender Guard v1.0.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.1 (GitHub Actions 및 Releases 임시 제거)
- **배포일**: 2026년 12월 3일
- **구분**: 패치(PATCH)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. GitHub Actions 및 GitHub Releases 구성 임시 제거
- `.github/workflows/release.yml` 및 GitHub Releases 자동 업데이트 구성을 일시 제거하고 로컬 푸시 전용으로 전환했던 이력입니다. (v1.0.2에서 CI/릴리스 결함 수정 후 정상 복구됨)

---

# 🛠 AhBi Defender Guard v1.0.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.0 (AhBi Defender Guard Standalone Release & Deep Audit)
- **구분**: 메이저(MAJOR)
- **개발자 / 저장소**: AhBiYout · `AhBiYout-all/ahbi-defender-guard`

## 🔍 핵심 변경 사항 (Key Changes)
### 1. AhBi Defender Guard 단독 아키텍처 재구축 및 브랜딩 개편
- 기존 다중 유틸리티 탭, 모달, C++ 네이티브 사이드카 및 레거시 모듈을 제거하고 **AhBi Defender Guard** 단일 워크스페이스로 새롭게 구축했습니다.
- Windows 전용 기능 범위에 맞춰 미지원 플랫폼(APK/iOS) 빌드 타겟 및 모바일 진입점을 제거했습니다.

### 2. GitHub Releases 실시간 자동 업데이트 및 버전 동기화
- `package.json` 버전을 단일 기준으로 하여 빌드 타임(`__APP_VERSION__`), 설정 파일, 문서 및 인스톨러 버전이 일괄 연동됩니다.
- 실행 시 `AhBiYout-all/ahbi-defender-guard` 최신 릴리스를 실시간 확인하여 새 버전이 있을 경우 업데이트 알림 팝업(현재/최신 버전 비교, 릴리스 경로, 업데이트 버튼)을 자동 표시합니다.

### 3. Windows 언팩(Unpacked) NSIS 인스톨러 & 방화벽 자동 등록
- `asar: false` 기반 폴더 풀림 개별 파일 설치를 구성하고 포터블·불필요 문서 번들링을 차단했습니다.
- 기존 설치 감지 시 제거 후 재설치·덮어쓰기·취소 선택 및 `/S` 무인 설치 옵션을 지원합니다.
- 설치 과정에서 `AhBi Defender Guard`와 `AhBi Defender Guard v<version>` 방화벽 허용 규칙을 조용히 등록하고 제거 시 정리합니다.

### 4. 심층 코드 점검(Deep Audit) 및 안정성·보안 결함 수정
- **PowerShell 오류 전파 개선**: 일괄 추가/삭제 및 전체 초기화에서 `-ErrorAction SilentlyContinue`로 인해 실패가 성공으로 오인되던 문제를 `try/catch` + `-ErrorAction Stop` 구조로 수정하고 목록/프리셋 화면에 오류 알림 배너를 추가했습니다.
- **분류기 및 TXT 파서 수정**: `*.pdb` 등 와일드카드 확장자 입력 시 `.*.pdb`로 오분류되던 버그, 대소문자 차이로 인한 중복 카운트 불일치, `path=C:\...` 형식 TXT 가져오기 누락을 수정했습니다.
- **초기화 루프 및 다크/라이트 테마 일관성 보완**: 언어(KO/EN) 전환 시 불필요하게 디펜더 동기화와 GitHub API 업데이트 확인이 재호출되던 `useEffect` 의존성 문제를 해결하고, 브라우저 파일 탐색기의 라이트 테마 및 전역 `Escape` 닫기 동작을 수정했습니다.
- **입력 정제 및 인스톨러 보강**: PowerShell 제어문자/스마트 따옴표 정제, NSIS 언인스톨러 실행 경로 따옴표 오류 및 파일 잠금 대기 보완, 푸시 스크립트의 `findstr /R` 정규식 플래그를 수정했습니다.

### 5. Tauri v2 초경량 Windows 데스크톱 앱 통합
- `src-tauri/capabilities/default.json` 권한 구성, `admin.manifest` UAC 매니페스트 내장, `open_external`·`get_app_version` Rust 커맨드 및 경로 검증을 구현했습니다.
- `build/tauri-installer-hooks.nsh`를 통해 Tauri NSIS 인스톨러에서도 기존 설치 확인, `/S` 무인 설치 및 기본/버전 포함 방화벽 규칙 자동 등록이 동작하며 GitHub Actions에서 Electron/Tauri 설치 파일을 모두 빌드·첨부합니다.
