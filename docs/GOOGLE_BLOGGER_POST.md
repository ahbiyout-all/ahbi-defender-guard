# 구글 블로거(Google Blogger) 게시용 문서 — AhBi Defender Guard

이 문서는 구글 블로거(https://ahbiyoutvibe.blogspot.com/) 게시 시 **[작성 모드 (서식 있는 텍스트)]** 또는 **[HTML 편집 모드]**에 그대로 복사해 붙여넣을 수 있도록 작성되었습니다.

---

## [작성 모드 (서식 있는 텍스트)]

### 1. 제목
[Windows PC 유틸리티] AhBi Defender Guard v1.6.2 - 윈도우 디펜더 예외 통합 · 보안 제어 · 동기화 안정화 (설치형/포터블)

### 2. 본문
**AhBi Defender Guard**는 Windows 10 및 Windows 11 환경에서 Microsoft Defender 바이러스 백신의 **경로(Path)**, **확장자(Extension)**, **프로세스(Process)** 검사 예외 규칙과 **바이러스 및 위협 방지 보안 설정 전체**를 빠르고 정확하게 관리·백업할 수 있는 **Windows PC 전용** 데스크톱 유틸리티입니다.

개발 도구, 빌드 캐시, 가상 머신(WSL2/Docker), 대용량 프로젝트 폴더 등을 매번 Windows 보안 설정 화면에서 하나씩 추가하는 번거로움을 줄이고, 여러 줄 입력 자동 분류와 추천 프리셋, PowerShell 복원 스크립트(.ps1), 그리고 실시간/클라우드/랜섬웨어/검사 제어 기능을 하나의 화면에서 제공합니다.

- **자동 분류 일괄 등록 & 실행 프로세스 불러오기**: 경로(`C:\...`, `%USERPROFILE%\...`), 확장자(`.pdb`, `*.log`), 프로세스(`node.exe`)를 자동 판별해 등록하며, 현재 실행 중인 Windows 프로세스 목록을 조회·검색·다중 선택해 바로 추가할 수 있습니다. (`Ctrl+Enter` / `Cmd+Enter` 단축키 지원)
- **Defender 보안 제어 탭 & 중지/시작 모달**: 실시간 보호·동작 모니터링·IOAV·클라우드(MAPS)·자동 샘플 전송·첫 발견 차단·제어된 폴더 액세스(랜섬웨어 보호 폴더/허용 앱)·PUA/네트워크 보호·빠른/전체/지정/오프라인 검사·정의 업데이트·CPU 제한 및 IP 예외까지 통합 관리합니다.
- **개발 워크로드 원클릭 프리셋**: Node.js/Web, Visual Studio/.NET/C++, VS Code & JetBrains, Python/ML, Rust/Go, WSL2/Docker/VMs 프리셋 지원
- **검색·필터링·일괄 관리**: 키워드 실시간 검색, 유형별 탭 필터, 다중 선택 삭제 및 안전 확인 후 전체 초기화 제공
- **가져오기 / 내보내기 & PowerShell 복원 스크립트**: `.txt`, `.json` 파일 백업·복원 및 `Add-MpPreference` 복구 스크립트 생성
- **설치형(NSIS) 및 무설치 포터블(Portable) 동시 지원**: Electron(언팩 설치형 + 포터블)과 Tauri v2(초경량 설치형 + 포터블)를 선택해 사용할 수 있으며 `/S` 무인 설치 및 Windows 방화벽 규칙 자동 등록을 지원

### 3. 업데이트
- **v1.6.2 Tauri 초경량(Lite) 버전 외부 사이트 링크 실행 오류 수정**:
  - 초경량(Tauri) 버전에서 하단 공식 사이트·GitHub·블로그 링크 클릭 시 숨김 PowerShell 실행 한계로 브라우저가 열리지 않던 문제를 해결하고, Tauri GUI 메인 스레드 `ShellExecuteW` 직접 호출 및 `explorer.exe`/`rundll32.exe` 폴백 실행으로 수정했습니다.
- **v1.6.1 심층 점검 · PowerShell `$null` 판별·동시성 동기화·안정성 수정**:
  - Windows 10 하위 호환 누락 속성이나 `0%` CPU 제한 확인 시 PowerShell `$null` 형변환으로 조기 종료가 오판되던 문제를 `$null` 명시 가드로 해결하고, 단일 예외 입력 따옴표 정규화 및 보안 제어 스냅샷 폴백을 보강했습니다.
  - 작업 키 기반 배너 해제(`clearActiveOperation`)와 상태 색상 동기화, 모달 열림 중 중복 포커스 동기화 중지, 작업 중 중복 버튼 클릭 차단, Tauri 외부 URL 백슬래시 차단을 적용했습니다.
- **v1.6.0 동기화 최적화 · 조건부 조기 종료 폴링 · 작업 중 동작 모션 추가**:
  - 모든 보안 제어 변경 및 기본값 복원에 조건부 조기 종료 검증 폴링을 적용하고, 예외 추가/삭제 후 단일 PowerShell 세션에서 즉시 스냅샷을 반환해 대기 시간과 프로세스 부하를 크게 줄였습니다.
  - 창 포커스 복귀(특히 **Windows 보안 열기** 후 복귀) 시 자동 상태 재동기화를 수행하며, 상단 진행 바·실시간 상태 배너·버튼 스피너·삭제 행 강조 모션으로 작업 진행 상태를 명확히 표시합니다.
- **v1.5.2 심층 보안 경계 강화·창 격리·상태 동기화 수정**:
  - Electron `preload.js`에서 미사용 raw PowerShell 채널을 제거하고 `main.js`가 공용 모듈(`shared/powerShellActions.mjs`)로 직접 명령을 조립하도록 재설계해 IPC 신뢰 경계를 강화했습니다.
  - `BrowserWindow` 팝업·외부 탐색 차단, Tauri WebView2 CSP(`script-src 'self'`) 적용 및 동일 초(1초 단위) 연속 전환 시 **보안 제어** 탭 상태 동기화가 누락되던 버그를 해결했습니다.
  - 파일 가져오기(`reader.onerror`) 읽기 오류 알림·로그 및 웹 미리보기 입력 트림·유형 검증을 보완했습니다.
- **v1.5.1 심층 보안·안정성·동기화 개선**:
  - 위협 탐지 기록이 없는 PC에서 빈 가짜 위협 항목(`Threat #`)이 1건 표시되던 PowerShell `$null` 배열 오류를 수정하고 기본값 복원 검증 폴링(6초) · `0%` CPU 제한 · IPC/경로 보안을 강화했습니다.

### 4. 앱 그림
> ※ 블로거 작성 화면에서 실행 화면 캡처 이미지를 아래 위치에 삽입해 주세요.  
> **[이미지 삽입 위치: AhBi Defender Guard 메인 워크스페이스 실행 화면]**  
> - 다크/라이트 테마 및 한국어/영어 전환 지원 화면  
> - 예외 자동 분류 입력창, 등록된 예외 목록, 추천 프리셋, PowerShell 백업 화면

### 5. 다운로드
- **공식 GitHub 릴리스 다운로드**: https://github.com/AhBiYout-all/ahbi-defender-guard/releases/latest
  - `AhBi-Defender-Guard-Setup-1.6.2.exe` (Electron · 폴더 풀림 Unpacked NSIS 설치 파일)
  - `AhBi-Defender-Guard-Portable-1.6.2.exe` (Electron · 무설치 포터블 단일 실행 파일)
  - `AhBi-Defender-Guard-Tauri-Setup-1.6.2.exe` (Tauri v2 · 초경량 네이티브 NSIS 설치 파일)
  - `AhBi-Defender-Guard-Tauri-Portable-1.6.2.exe` (Tauri v2 · 초경량 무설치 포터블 실행 파일)
- **무인 설치(Silent Install) 옵션**: `AhBi-Defender-Guard-Setup-1.6.2.exe /S` (설치 경로 지정 시 `/D=C:\CustomPath`)

### 6. 버전정보
- **현재 버전**: v1.6.2 (SemVer 2.0.0 패치 릴리스)
- **배포일**: 2026년 12월 5일
- **버전 관리 체계**: `MAJOR.MINOR.PATCH` 3단계 유의적 버전 관리

### 7. 시스템 요구 사항
- **운영체제**: Windows 10 / Windows 11 (64-bit, Microsoft Defender 탑재 PC 전용)
- **권한**: Windows Defender 예외(`Add-MpPreference` / `Remove-MpPreference`) 제어를 위한 **관리자 권한**
- **런타임**: Electron 독립 실행 번들/포터블 또는 Microsoft Edge WebView2 (Windows 10/11 기본 내장, Tauri 버전)
- **지원 제외**: Android(APK) 및 iOS 환경은 Microsoft Defender 정책이 없으므로 지원하지 않습니다.

### 8. 제작자 및 공식 채널 안내
- **개발자**: AhBiYout (`AhBiYout-all`)
- **저작권**: Copyright © 2026 AhBiYout. All rights reserved.
- **소속**: (주)청운정보시스템 ([https://www.cisnet.co.kr](https://www.cisnet.co.kr))
- **GitHub 저장소**: [https://github.com/AhBiYout-all/ahbi-defender-guard](https://github.com/AhBiYout-all/ahbi-defender-guard)
- **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)

### 9. 전체 업데이트
- **v1.6.2**
  - Tauri 초경량(Lite) 버전 외부 사이트 링크 실행을 Win32 `ShellExecuteW`(GUI 메인 스레드) 및 `explorer.exe`/`rundll32.exe` 폴백으로 전환해 하단 사이트·업데이트 링크 미동작 오류 수정
- **v1.6.1**
  - PowerShell 조기 종료 폴링 `$null` 형변환 오판 차단, 단일 예외 입력 따옴표 정규화, 보안 제어 5종 액션 스냅샷 폴백 보완 및 Tauri 외부 URL 백슬래시 차단
  - 작업 키 기반 배너 해제·톤 색상 일치, 모달 열림 중 중복 포커스 동기화 중지, 작업 중 헤더/가져오기 버튼 중복 실행 잠금 및 타이머 정리 적용
- **v1.6.0**
  - 조건부 조기 종료 폴링(`BehaviorMonitor`/`IOAV`/클라우드/랜섬웨어/CPU 제한/기본값 복원 3대 엔진 검증), 예외 변경 직후 단일 세션 JSON 스냅샷 반환 및 창 포커스 자동 재동기화 적용
  - 상단 불확정 진행 바·실시간 작업 상태 배너·모든 액션 버튼/행 `Loader2` 동작 모션 추가
- **v1.5.2**
  - Electron `preload.js`에서 미사용 raw PowerShell 채널을 제거하고 `main.js`가 공용 모듈(`shared/powerShellActions.mjs`)로 직접 명령을 조립·실행하며, `BrowserWindow` 팝업·외부 탐색 차단 및 Tauri WebView2 CSP(`script-src 'self'`) 적용
  - 동일 초(1초 단위) 보호 상태 전환 시 **보안 제어** 탭 동기화가 건너뛰어지던 참조 버그 해결, 파일 가져오기 `reader.onerror` 오류 안내, 웹 미리보기 공백 트림·유형 검증 보완
- **v1.5.1**
  - 깨끗한 PC에서 `Get-MpThreatDetection` 결과가 없을 때 빈 가짜 위협 항목(`Threat #`)이 표시되던 PowerShell `$null` 배열 오류 수정 및 위협 목록 키 충돌 해결
  - 헤더/모달과 **보안 제어** 탭 간 실시간 보호 상태 동기화, 기본값 복원 6초 재시도 폴링 통일, `0%`(무제한) CPU 제한·정책 잠금 검증 및 다국어 안내 보완
  - Electron/Tauri IPC 페이로드·파일명·외부 URL 검증 강화, System32 절대 경로 우선 실행 및 미사용 런타임 종속성 제거
- **v1.5.0**
  - **보안 제어 탭 `기본값 복원` 기능 추가**: 등록된 예외·보호 폴더·허용 앱·IP 예외 목록은 유지한 채 실시간/클라우드/PUA/네트워크/CPU 제한/검사 엔진 설정을 Windows 기본 환경 값으로 일괄 복원 (변조 방지 잠금 항목 격리 및 안내 포함)
- **v1.4.0**
  - **Defender 보안 제어 탭(`보안 제어`)** 신설: 실시간·클라우드(MAPS)·자동 샘플 전송·첫 발견 차단·알림 억제 정책, 제어된 폴더 액세스(보호 폴더/허용 앱), PUA/네트워크 보호, 빠른/전체/지정/오프라인 검사, 정의 업데이트, 위협 기록, 검사 CPU 제한 및 IP 예외 통합 관리
- **v1.3.1**
  - 디펜더 중지/시작 실행 후 `RealTimeProtectionEnabled` 전환 반영을 최대 6초간 폴링·자동 재시도하도록 수정해 조기 실패 오판 해결
  - `Get-MpPreference.DisableRealtimeMonitoring` 교차 검증으로 반영 대기·정책 잠금 분리 안내, Windows 보안 바로가기 노출 개선 및 모달 푸터 단일 행 정렬
- **v1.3.0**
  - 상단 툴바 **디펜더 중지/시작**(`DefenderControlModal`) 제어 모달 신설 (실시간 보호·동작 모니터링·IOAV·변조 방지 상태 조회, 보호 일시 중지/재개, Windows 보안 설정 바로가기 및 작업 기록 연동)
- **v1.2.1**
  - 데스크톱(Electron/Tauri) 네이티브 저장 다이얼로그 연동, `.json` 내보내기 BOM 제거, Electron `::ERROR::` 오류 전파 및 `save-file` 경로 보안 강화
  - 포터블 런타임(`*Portable*.exe`) 자동 업데이트 우선 매칭, 인스톨러 덮어쓰기 시 구버전(`v1.x.x`) 방화벽 규칙 정리 및 실행 프로세스 조회 `.exe` 정규화·접근성 개선
- **v1.2.0**
  - 예외 항목 등록(`자동` / `프로세스` 모드)에 현재 실행 중인 Windows 프로세스(`.exe`) 목록 조회·검색·정렬(이름순/메모리순)·미등록 필터링·다중 선택 모달(`ProcessPickerModal`) 추가
- **v1.1.2**
  - Tauri Windows 관리자 매니페스트(`admin.manifest`)에 `Microsoft.Windows.Common-Controls` v6 종속성을 추가해 실행 시 `TaskDialogIndirect` 프로시저 시작 지점 오류 수정
- **v1.1.1**
  - `tsconfig.json`에 빌드 출력 및 `src-tauri/target` 제외 규칙을 추가해 CI 캐시 복원 시 발생하던 `tsc --noEmit`(`TS1490`) 검증 오류 수정
- **v1.1.0**
  - Electron(`AhBi-Defender-Guard-Portable-*.exe`) 및 Tauri v2(`AhBi-Defender-Guard-Tauri-Portable-*.exe`) 무설치 포터블 단일 실행 파일 빌드·배포 기능 추가
  - GitHub Actions 릴리스 파이프라인에서 Electron Setup/Portable 및 Tauri Setup/Portable 4종 `.exe` 자산을 자동 빌드·검증해 첨부하도록 확장
  - 자동 업데이터가 런타임(Electron/Tauri)에 맞는 설치 에셋(`*Setup*.exe`)을 우선 선택하도록 에셋 매칭 로직 개선
- **v1.0.2**
  - GitHub Releases 기반 실시간 자동 업데이트(실행 시 및 주기적 확인, 버전 비교, 릴리스 경로, 업데이트 버튼 알림 팝업) 기능 복원 및 안정화
  - GitHub Actions 기반 Windows(Electron / Tauri) NSIS 인스톨러 자동 빌드 및 릴리스 자산 첨부 개선
  - NSIS 설치 스크립트 UTF-8 BOM 및 Tauri Windows 아이콘 구성 보완
- **v1.0.0**
  - **AhBi Defender Guard** 단일 워크스페이스 아키텍처 구축 (예외 관리, 추천 프리셋, PowerShell 백업/복원, 작업 기록)
  - `*.ext` 와일드카드 확장자 자동 정규화, 대소문자 무시 중복 제거, `path=C:\...` 형식 TXT 파싱 지원
  - PowerShell 제어문자/스마트 따옴표 정제 및 `-ErrorAction Stop` 기반 정확한 오류 전파·알림 배너 도입
  - Electron Unpacked(`asar: false`) & Tauri v2 Windows NSIS 인스톨러 구축(기존 설치 삭제/덮어쓰기 확인, `/S` 무인 설치, 기본 이름 및 버전 포함 방화벽 규칙 자동 등록)

### 10. 추천 태그
`AhBi Defender Guard,Windows Defender,디펜더 예외,윈도우 디펜더,백신 예외,Windows11,Windows10,AhBiYout,청운정보시스템,보안유틸리티,Defender Exclusion,PowerShell,Tauri,Electron,포터블,Portable`

---

## [HTML 편집 모드]

```html
<!-- 1. 제목 (블로거 제목란에 입력) -->
<!-- [Windows PC 유틸리티] AhBi Defender Guard v1.6.2 - 윈도우 디펜더 예외 통합 · 보안 제어 · 동기화 안정화 (설치형/포터블) -->

<div style="font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; line-height: 1.75; color: #1e293b; max-width: 820px; margin: 0 auto;">
  <h1 style="font-size: 24px; font-weight: 700; color: #0f172a; border-bottom: 2px solid #059669; padding-bottom: 10px;">
    [Windows PC 유틸리티] AhBi Defender Guard v1.6.2 - 윈도우 디펜더 예외 통합 · 보안 제어 · 동기화 안정화 (설치형/포터블)
  </h1>

  <!-- 2. 본문 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">📌 프로그램 소개</h2>
  <p>
    <strong>AhBi Defender Guard</strong>는 Windows 10 및 Windows 11 환경에서 Microsoft Defender 바이러스 백신의
    <strong>경로(Path)</strong>, <strong>확장자(Extension)</strong>, <strong>프로세스(Process)</strong> 검사 예외 규칙과
    <strong>바이러스 및 위협 방지 보안 설정 전반</strong>을 빠르고 안전하게 관리할 수 있는 <strong>Windows PC 전용</strong> 데스크톱 유틸리티입니다.
  </p>
  <ul style="padding-left: 20px;">
    <li><strong>자동 분류 등록 &amp; 실행 프로세스 조회</strong>: 경로, 확장자(<code>.pdb</code>, <code>*.log</code>), 프로세스(<code>node.exe</code>) 자동 판별 등록 및 현재 실행 중인 프로세스 목록 검색·다중 선택 추가 지원 (<code>Ctrl+Enter</code>)</li>
    <li><strong>Defender 보안 제어 탭 &amp; 중지/시작 모달</strong>: 실시간 보호·클라우드(MAPS)·자동 샘플 전송·제어된 폴더 액세스(랜섬웨어 방지)·PUA/네트워크 보호·즉시 검사/정의 업데이트·CPU 제한 및 IP 예외까지 통합 관리</li>
    <li><strong>개발 워크로드 원클릭 프리셋</strong>: Node.js/Web, Visual Studio/.NET/C++, VS Code &amp; JetBrains, Python/ML, Rust/Go, WSL2/Docker/VMs 프리셋 제공</li>
    <li><strong>검색·필터링·일괄 관리</strong>: 키워드 검색, 유형별 필터링, 다중 선택 삭제 및 안전 확인 후 전체 초기화 지원</li>
    <li><strong>백업 및 PowerShell 복원 스크립트</strong>: <code>.txt</code> / <code>.json</code> 내보내기·가져오기 및 <code>Add-MpPreference</code> <code>.ps1</code> 스크립트 생성</li>
    <li><strong>설치형(NSIS) &amp; 포터블(Portable) 동시 지원</strong>: Electron 및 Tauri v2 설치형(폴더 풀림, <code>/S</code> 무인 설치, 방화벽 자동 등록)과 무설치 단일 포터블 버전 제공</li>
  </ul>

  <!-- 3. 업데이트 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">🚀 이번 업데이트 핵심 (v1.6.2)</h2>
  <ul style="padding-left: 20px;">
    <li><strong>초경량(Tauri) 버전 외부 사이트 링크 실행 수정</strong>: 하단 사이트·GitHub·블로그·업데이트 링크 클릭 시 숨김 PowerShell 대신 Tauri GUI 메인 스레드 Win32 <code>ShellExecuteW</code> 및 <code>explorer.exe</code>/<code>rundll32.exe</code> 폴백을 사용해 기본 브라우저가 즉시 열리도록 개선했습니다.</li>
    <li><strong>데스크톱 외부 링크 검증 정합성 개선</strong>: <code>isSafeExternalUrl</code>를 정적 임포트로 전환하고 데스크톱 런타임의 실제 실행 결과만 반환하도록 정리했습니다.</li>
  </ul>

  <!-- 4. 앱 그림 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">🖼️ 앱 실행 화면</h2>
  <div style="border: 1px dashed #94a3b8; border-radius: 8px; padding: 24px; text-align: center; background-color: #f8fafc; color: #475569; margin: 12px 0;">
    <p style="margin: 0; font-weight: 600;">[여기에 AhBi Defender Guard 실행 스크린샷 이미지를 삽입하세요]</p>
    <p style="margin: 6px 0 0; font-size: 13px;">다크/라이트 테마 · 한/영 전환 · 디펜더 중지/시작 제어 · 예외 자동 분류 · 프리셋 화면</p>
  </div>

  <!-- 5. 다운로드 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">⬇️ 다운로드</h2>
  <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 16px;">
    <p style="margin: 0 0 8px;"><strong>공식 GitHub Releases 다운로드 페이지</strong></p>
    <p style="margin: 0 0 10px;">
      <a href="https://github.com/AhBiYout-all/ahbi-defender-guard/releases/latest" target="_blank" rel="noopener noreferrer" style="color: #047857; font-weight: 700;">
        https://github.com/AhBiYout-all/ahbi-defender-guard/releases/latest
      </a>
    </p>
    <ul style="margin: 0; padding-left: 20px; font-size: 14px;">
      <li><code>AhBi-Defender-Guard-Setup-1.6.2.exe</code> (Electron · 폴더 풀림 Unpacked NSIS 설치 파일)</li>
      <li><code>AhBi-Defender-Guard-Portable-1.6.2.exe</code> (Electron · 무설치 포터블 단일 실행 파일)</li>
      <li><code>AhBi-Defender-Guard-Tauri-Setup-1.6.2.exe</code> (Tauri v2 · 초경량 네이티브 NSIS 설치 파일)</li>
      <li><code>AhBi-Defender-Guard-Tauri-Portable-1.6.2.exe</code> (Tauri v2 · 초경량 무설치 포터블 실행 파일)</li>
      <li>무인 설치 명령: <code>AhBi-Defender-Guard-Setup-1.6.2.exe /S</code> (경로 지정: <code>/D=C:\CustomPath</code>)</li>
    </ul>
  </div>

  <!-- 6. 버전정보 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">🏷️ 버전 정보</h2>
  <ul style="padding-left: 20px;">
    <li><strong>최신 버전</strong>: v1.6.2 (SemVer 2.0.0 · PATCH)</li>
    <li><strong>배포일</strong>: 2026년 12월 5일</li>
    <li><strong>버전 체계</strong>: MAJOR.MINOR.PATCH 3단계 유의적 버전 관리 적용</li>
  </ul>

  <!-- 7. 시스템 요구 사항 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">💻 시스템 요구 사항</h2>
  <ul style="padding-left: 20px;">
    <li><strong>운영체제</strong>: Windows 10 / Windows 11 (64-bit, Windows PC 전용)</li>
    <li><strong>필수 권한</strong>: Microsoft Defender 정책 변경을 위한 관리자 권한(UAC)</li>
    <li><strong>런타임</strong>: Electron 독립 실행 번들/포터블 또는 Edge WebView2 (Windows 10/11 기본 포함, Tauri 버전)</li>
    <li><strong>안내</strong>: Android(APK) 및 iOS 환경은 Windows Defender 기능이 없으므로 지원하지 않습니다.</li>
  </ul>

  <!-- 8. 제작자 및 공식 채널 안내 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">👤 제작자 및 공식 채널 안내</h2>
  <ul style="padding-left: 20px;">
    <li><strong>개발자</strong>: AhBiYout (<code>AhBiYout-all</code>)</li>
    <li><strong>저작권</strong>: Copyright © 2026 AhBiYout. All rights reserved.</li>
    <li><strong>소속</strong>: (주)청운정보시스템 (<a href="https://www.cisnet.co.kr" target="_blank" rel="noopener noreferrer">https://www.cisnet.co.kr</a>)</li>
    <li><strong>GitHub 저장소</strong>: <a href="https://github.com/AhBiYout-all/ahbi-defender-guard" target="_blank" rel="noopener noreferrer">https://github.com/AhBiYout-all/ahbi-defender-guard</a></li>
    <li><strong>공식 구글 블로그</strong>: <a href="https://ahbiyoutvibe.blogspot.com/" target="_blank" rel="noopener noreferrer">https://ahbiyoutvibe.blogspot.com/</a></li>
  </ul>

  <!-- 9. 전체 업데이트 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">📝 전체 업데이트 내역 (기능 개선)</h2>
  <div style="border-left: 3px solid #cbd5e1; padding-left: 14px;">
    <p style="margin: 8px 0 4px;"><strong>v1.6.2</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>Tauri 초경량(Lite) 버전 외부 링크 실행을 Win32 <code>ShellExecuteW</code>(GUI 메인 스레드) 및 <code>explorer.exe</code>/<code>rundll32.exe</code> 폴백으로 전환해 하단 사이트 링크 미동작 오류 수정</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.6.1</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>PowerShell 조기 종료 폴링 <code>$null</code> 형변환 오판 차단, 단일 예외 입력 따옴표 정규화, 보안 제어 5종 액션 스냅샷 폴백 및 Tauri 외부 URL 백슬래시 차단</li>
      <li>작업 키 기반 배너 해제·톤 색상 동기화, 모달 열림 중 중복 포커스 동기화 중지 및 작업 중 버튼 중복 실행 잠금 적용</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.6.0</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>조건부 조기 종료 폴링(<code>BehaviorMonitor</code>/<code>IOAV</code>·클라우드·기본값 복원 3대 엔진 검증), 예외 변경 직후 단일 세션 스냅샷 반환 및 창 포커스 자동 재동기화 적용</li>
      <li>상단 진행 바·실시간 작업 상태 배너·모든 액션 버튼/행 <code>Loader2</code> 동작 모션 추가</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.5.2</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>Electron 미사용 raw PowerShell 채널 제거·메인 프로세스 직접 명령 조립(<code>shared/powerShellActions.mjs</code>), 창 팝업/탐색 차단 및 Tauri WebView2 CSP(<code>script-src 'self'</code>) 적용</li>
      <li>동일 초(1초 이내) 전환 시 <strong>보안 제어</strong> 탭 동기화가 누락되던 참조 비교 오류 수정, 파일 가져오기 <code>reader.onerror</code> 안내 및 웹 미리보기 입력 트림 보완</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.5.1</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>깨끗한 PC에서 <code>Get-MpThreatDetection</code> 결과가 없을 때 빈 가짜 위협 항목이 생성되던 PowerShell <code>$null</code> 배열 오류 수정 및 위협 목록 키 중복 방지</li>
      <li>헤더/모달과 <strong>보안 제어</strong> 탭 실시간 상태 동기화, 기본값 복원 6초 재시도 폴링, <code>0%</code>(무제한) CPU 제한·정책 잠금 검증 및 다국어 잠금 안내 보완</li>
      <li>Electron/Tauri IPC 페이로드·파일명·외부 URL 검증 강화, <code>System32</code> 절대 경로 실행 및 미사용 런타임 종속성 정리</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.5.0</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li><strong>보안 제어 탭 <code>기본값 복원</code> 기능 신설</strong>: 기존 예외·보호 폴더·허용 앱·IP 예외 목록은 유지한 채 실시간/클라우드/PUA/네트워크/CPU 제한/검사 엔진 설정을 Windows 기본 환경 값으로 일괄 복원 (변조 방지 잠금 격리 및 안내 지원)</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.4.0</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li><strong>Defender 보안 제어 탭</strong>(<code>보안 제어</code>) 신설: 실시간·클라우드(MAPS)·자동 샘플 전송·첫 발견 차단·알림 억제 정책, 제어된 폴더 액세스(보호 폴더/허용 앱), PUA/네트워크 보호, 빠른·전체·지정·오프라인 검사, 정의 업데이트, 위협 기록, CPU 제한 및 IP 예외 통합 관리</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.3.1</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>디펜더 중지/시작 실행 후 <code>RealTimeProtectionEnabled</code> 전환을 최대 6초간 폴링·자동 재시도하도록 수정해 조기 실패 오판 해결</li>
      <li><code>Get-MpPreference.DisableRealtimeMonitoring</code> 교차 검증으로 반영 대기·정책 잠금 구분 안내, Windows 보안 바로가기 및 모달 푸터 단일 행 정렬 개선</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.3.0</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>상단 툴바 <code>디펜더 중지/시작</code> 제어 모달(<code>DefenderControlModal</code>) 추가 (실시간 보호·동작 모니터링·IOAV·변조 방지 상태 조회, 보호 일시 중지/재개 및 Windows 보안 설정 바로가기)</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.2.1</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>데스크톱 네이티브 저장 다이얼로그 연동, <code>.json</code> 백업 BOM 제거, Electron <code>::ERROR::</code> 오류 전파 및 파일 경로 이탈 방어 강화</li>
      <li>포터블 런타임 <code>*Portable*.exe</code> 업데이트 우선 매칭, 덮어쓰기 설치 시 구버전 방화벽 규칙 정리 및 실행 프로세스 조회 안정화</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.2.0</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>예외 항목 등록(<code>자동</code> · <code>프로세스</code> 모드)에 현재 실행 중인 Windows 프로세스(<code>.exe</code>) 조회·검색·정렬·다중 선택 모달 추가</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.1.2</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>Tauri Windows 관리자 매니페스트(<code>admin.manifest</code>)에 <code>Microsoft.Windows.Common-Controls</code> v6 종속성을 추가해 <code>TaskDialogIndirect</code> 실행 오류 수정</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.1.1</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li><code>tsconfig.json</code> 빌드 산출물 및 <code>src-tauri/target</code> 제외 설정으로 CI 캐시 복원 시 <code>tsc --noEmit</code>(<code>TS1490</code>) 오류 해결</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.1.0</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>Electron(<code>AhBi-Defender-Guard-Portable-*.exe</code>) 및 Tauri v2(<code>AhBi-Defender-Guard-Tauri-Portable-*.exe</code>) 무설치 포터블 단일 실행 파일 배포 추가</li>
      <li>GitHub Actions에서 Electron Setup/Portable 및 Tauri Setup/Portable 4종 실행 파일을 자동 빌드·검증해 릴리스 자산으로 첨부하도록 확장</li>
      <li>자동 업데이터가 런타임(Electron·Tauri)에 맞는 설치 파일(<code>*Setup*.exe</code>)을 우선 매칭하도록 개선</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.0.2</strong></p>
    <ul style="margin: 0 0 12px; padding-left: 18px;">
      <li>GitHub Releases 실시간 자동 업데이트(시작 시·주기적 확인, 버전 비교, 릴리스 경로, 업데이트 버튼 알림 팝업) 복원 및 강화</li>
      <li>GitHub Actions 기반 Windows(Electron·Tauri) NSIS 설치 파일 자동 빌드 및 릴리스 자산 발행 파이프라인 보완</li>
      <li>NSIS 설치 스크립트 UTF-8 BOM 및 Tauri Windows 아이콘 리소스 보강</li>
    </ul>

    <p style="margin: 8px 0 4px;"><strong>v1.0.0</strong></p>
    <ul style="margin: 0; padding-left: 18px;">
      <li>AhBi Defender Guard 단일 워크스페이스 구축(예외 관리, 개발·가상화 프리셋, PowerShell 백업/복원, 작업 기록)</li>
      <li><code>*.ext</code> 와일드카드 확장자 자동 정규화, 대소문자 무시 중복 제거, <code>path=C:\...</code> 형식 TXT 가져오기 지원</li>
      <li>PowerShell 제어문자·스마트 따옴표 정제 및 <code>-ErrorAction Stop</code> 기반 오류 전파·알림 배너 도입</li>
      <li>Electron Unpacked(<code>asar: false</code>) 및 Tauri v2 Windows NSIS 인스톨러 구축(기존 설치 제거/덮어쓰기 선택, <code>/S</code> 무인 설치, 기본·버전 포함 방화벽 규칙 자동 등록)</li>
    </ul>
  </div>

  <!-- 10. 추천 태그 -->
  <h2 style="font-size: 19px; color: #065f46; margin-top: 24px;">🔖 추천 태그</h2>
  <p style="font-size: 13px; color: #475569; background-color: #f1f5f9; padding: 10px 12px; border-radius: 6px;">
    AhBi Defender Guard,Windows Defender,디펜더 예외,윈도우 디펜더,백신 예외,Windows11,Windows10,AhBiYout,청운정보시스템,보안유틸리티,Defender Exclusion,PowerShell,Tauri,Electron,포터블,Portable
  </p>
</div>
```
