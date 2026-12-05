# AhBi Defender Guard 개발 및 빌드 가이드

**버전**: v1.6.2  
**저장소**: `https://github.com/AhBiYout-all/ahbi-defender-guard`

---

## 1. 사전 요구 사항

- **Node.js**: `>= 22.12.0`
- **패키지 빌드 (Windows)**: Windows 10/11 (NSIS 설치 파일 및 포터블 실행 파일 빌드 환경)
- **Tauri 빌드 (선택)**: Rust 1.77.2+ 및 MSVC Build Tools

---

## 2. 로컬 개발 명령

```bash
# 의존성 설치
npm install

# 웹 개발 서버 실행 (포트 3000)
npm run dev

# Electron 데스크톱 개발 모드 실행 (npm run dev 병행)
npm run electron:dev

# TypeScript 정적 타입 검증
npm run lint

# 프로덕션 프론트엔드 빌드 (dist/)
npm run build
```

---

## 3. 유의적 버전 관리 (SemVer 2.0.0) 및 자동 동기화

모든 변경은 변경 규모에 따라 3단계(`MAJOR.MINOR.PATCH`)로 구분하고 `docs/PATCH_NOTES.md` 최상단에 변경 내역을 기록합니다.

| 단계 | 형식 | 적용 기준 |
| :--- | :--- | :--- |
| **MAJOR** | `v(X+1).0.0` | 핵심 아키텍처 대개편, 호환 불가 변경, 플랫폼 재설계 (`Y=0, Z=0`) |
| **MINOR** | `vX.(Y+1).0` | 하위 호환 신규 기능·모듈 추가, UI/UX 주요 확장 (`Z=0`) |
| **PATCH** | `vX.Y.(Z+1)` | 하위 호환 버그 수정, 빌드/CI 오류 수정, 문서·스타일·성능 보완 |

`package.json`의 `"version"` 값을 단일 기준(SSoT)으로 하여 아래 명령으로 전체 매니페스트 및 문서를 일괄 동기화합니다.

```bash
npm run sync:version
```

동기화 대상:
- `public/config.json`
- `src-tauri/tauri.conf.json`
- `src-tauri/Cargo.toml`
- `README.md`
- `docs/APP_SPECIFICATION.md`
- `docs/USER_GUIDE.md`
- `docs/DEVELOPMENT_AND_BUILD_GUIDE.md`
- `docs/GOOGLE_BLOGGER_POST.md`
- `docs/GITHUB_REPOSITORY_GUIDE.md`

빌드 시 `vite.config.ts`가 `package.json`의 버전을 `__APP_VERSION__` 및 `__APP_REPO__`로 직접 주입하므로 UI 표시 버전과 GitHub Releases 자동 업데이터 기준 버전이 항상 일치합니다.

---

## 4. Windows 인스톨러 & 포터블 빌드 (Electron & Tauri)

### Electron Unpacked NSIS 인스톨러 및 포터블 단일 실행 파일
```bash
# NSIS 설치 파일 + Portable 단일 실행 파일 동시 빌드
npm run electron:build

# Portable 단일 실행 파일만 빌드
npm run electron:build:portable
```

- `scripts/sync_version.js` 실행 → `vite build` → `electron-builder --win nsis portable` 순서로 실행됩니다.
- NSIS 설치 파일은 `asar: false` 설정으로 설치 시 개별 파일 풀림(Unpacked Multi-File) 구조(`dist/`, `main.js`, `preload.js`, `shared/powerShellActions.mjs` 등 필수 런타임 포함)로 설치되며 인스톨러 내부에는 불필요한 문서나 타겟 파일이 포함되지 않습니다.
- 포터블 타겟(`AhBi-Defender-Guard-Portable-<version>.exe`)은 관리자 권한(`admin`)으로 실행되는 독립 실행 파일로 `release/` 폴더에 별도 생성됩니다.
- `build/installer.nsh`가 NSIS 설치 시 기존 설치 확인(삭제/덮어쓰기), `/S` 무인 설치 분기, 방화벽 규칙(`AhBi Defender Guard` 및 `AhBi Defender Guard v<version>`) 등록·정리를 처리합니다.

### Tauri 초경량 Windows 데스크톱 앱 (NSIS + Portable)
```bash
# 개발 모드 실행 (Vite 포트 3000 자동 연동)
npm run tauri:dev

# 프로덕션 Tauri NSIS 인스톨러 및 독립 포터블 바이너리 빌드
npm run tauri:build
```

- `src-tauri/build.rs`가 `admin.manifest`(UAC 관리자 권한 및 `Microsoft.Windows.Common-Controls` v6 종속성)를 바이너리에 내장해 `TaskDialogIndirect` 호환성을 보장하며, `src-tauri/capabilities/default.json`으로 Tauri v2 코어 및 파일 다이얼로그 권한을 부여합니다.
- NSIS 설치 파일(`src-tauri/target/release/bundle/nsis/*-setup.exe`)과 함께 단일 독립 실행 바이너리(`src-tauri/target/release/AhBi-Defender-Guard.exe`)가 생성되며, 릴리스 파이프라인에서 `AhBi-Defender-Guard-Tauri-Portable-<version>.exe`로 패키징됩니다.
- `build/tauri-installer-hooks.nsh`가 Tauri NSIS 설치 시 기존 설치 삭제/덮어쓰기 확인, `/S` 무인 설치 및 구버전 규칙 정리 후 기본/버전 포함 방화벽 규칙 등록을 동일하게 처리합니다.

---

## 5. GitHub Actions CI/CD 및 로컬 푸시 규칙

- **릴리스 자동화 (`.github/workflows/release.yml`)**: `main`/`master` 브랜치 푸시, `v*` 태그 푸시 또는 수동 실행(`workflow_dispatch`) 시 `windows-latest` 러너에서 `tsconfig.json`(`src-tauri/target` 제외) 기반 `npm run lint` 검증 후 Electron 및 Tauri 설치 파일·포터블 실행 파일 4종(`AhBi-Defender-Guard-Setup-*.exe`, `AhBi-Defender-Guard-Portable-*.exe`, `AhBi-Defender-Guard-Tauri-Setup-*.exe`, `AhBi-Defender-Guard-Tauri-Portable-*.exe`)을 빌드·검증하여 GitHub Release 자산으로 첨부합니다.
- **`.gitignore` 및 로컬 푸시 스크립트**: 로컬 전용 자동 푸시 스크립트(`github_push.bat`)와 플랫폼 메타파일(`metadata.json`)은 `.gitignore`로 저장소 업로드 대상에서 제외되며, 푸시 전 버전 범프·동기화·빌드 검증 및 개인 이메일·비밀파일 포함 여부를 자동 점검합니다.
