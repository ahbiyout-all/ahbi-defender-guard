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
