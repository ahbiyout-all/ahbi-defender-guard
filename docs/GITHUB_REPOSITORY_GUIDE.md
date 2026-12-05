# 깃허브(GitHub) 저장소 및 릴리스용 문서 — AhBi Defender Guard

이 문서는 GitHub 저장소(`https://github.com/AhBiYout-all/ahbi-defender-guard`) README, 릴리스 노트, 위키 등에 바로 사용할 수 있도록 **[작성 모드 (서식 있는 텍스트)]** 및 **[HTML 편집 모드]** 두 가지 형식으로 제공됩니다.

---

## [작성 모드 (서식 있는 텍스트)]

# 🛡️ AhBi Defender Guard (v1.6.1)

**AhBi Defender Guard**는 Windows 10/11 환경에서 Microsoft Defender 바이러스 백신의 **경로(Path)**, **확장자(Extension)**, **프로세스(Process)** 검사 예외 규칙과 실시간 보호·클라우드·랜섬웨어·검사 설정을 안전하고 일관되게 관리하기 위한 **Windows PC 전용** 데스크톱 유틸리티입니다.

> **플랫폼 안내**: Microsoft Defender(`MpPreference`)는 Windows 전용 정책이므로 Android(APK) 및 iOS 환경은 지원하지 않습니다.

## ✨ 주요 기능
- **자동 분류 일괄 등록**: 경로, 확장자(`.ext` / `*.ext`), 프로세스(`*.exe`)를 자동 판별하고 대소문자 구분 없이 중복을 제거해 등록합니다. (`Ctrl+Enter` / `Cmd+Enter`)
- **Defender 보안 제어 탭 · 기본값 복원 & 중지/시작 모달**: 실시간 보호·동작 모니터링·IOAV·클라우드(MAPS)·자동 샘플 전송·첫 발견 차단·제어된 폴더 액세스(보호 폴더/허용 앱)·PUA/네트워크 보호·즉시 검사/정의 업데이트·CPU 제한 및 IP 예외 통합 관리와 등록된 예외/목록을 유지한 **Windows 기본 환경 값 복원**, 조건부 조기 종료 폴링·포커스 자동 재동기화·작업 진행 모션을 지원합니다.
- **환경 변수 삽입 & 실행 프로세스 불러오기**: `%USERPROFILE%\`, `%LOCALAPPDATA%\`, `%ProgramFiles%\` 프리픽스, 폴더·파일·실행 파일 탐색 및 **현재 실행 중인 Windows 프로세스 조회·다중 선택**을 지원합니다.
- **개발 및 가상화 프리셋**: Node.js/Web, Visual Studio/.NET/C++, VS Code/JetBrains, Python/ML, Rust/Go, WSL2/Docker/VMs 프리셋 원클릭 적용
- **백업 및 PowerShell 복구**: `.txt`, `.json` 예외 목록 내보내기/가져오기 및 `Add-MpPreference` 기반 `.ps1` 복구 스크립트 생성
- **실시간 자동 업데이트 알림**: `AhBiYout-all/ahbi-defender-guard` GitHub Releases 최신 버전을 확인하여 새 버전 감지 시 업데이트 팝업(현재/최신 버전, 릴리스 경로, 업데이트 버튼)을 자동 표시합니다.

## 📦 설치, 포터블 및 방화벽 규격 (Electron & Tauri)
- **설치형 (Unpacked Multi-File NSIS)**: Electron 설치 파일(`AhBi-Defender-Guard-Setup-<version>.exe`)은 `asar: false` 구조로 설치되며 인스톨러 내부에 불필요한 문서를 포함하지 않습니다.
- **포터블 단일 실행 파일 (Portable)**: 설치 과정 없이 실행 가능한 `AhBi-Defender-Guard-Portable-<version>.exe`(Electron) 및 `AhBi-Defender-Guard-Tauri-Portable-<version>.exe`(Tauri)를 함께 배포합니다.
- **기존 설치 처리**: 대화형 설치 시 기존 버전이 있으면 `[기존 앱 제거 후 새로 설치 / 덮어쓰기 / 설치 중단]`을 묻고 진행합니다.
- **무인 설치(Silent Install)**: `AhBi-Defender-Guard-Setup-<version>.exe /S` (경로 지정: `/D=C:\Path`)
- **방화벽 자동 등록 및 정리**: 설치·제거 시 구버전(`AhBi Defender Guard*`) 규칙을 정리한 뒤 기본 앱 이름(`AhBi Defender Guard`)과 버전 포함 이름(`AhBi Defender Guard v<version>`) 규칙을 Windows 방화벽에 조용히 등록합니다.

## 🏷️ 버전 관리 원칙 (SemVer 2.0.0)
- **MAJOR (`X.0.0`)**: 아키텍처 대개편 및 파괴적 변경
- **MINOR (`X.Y.0`)**: 하위 호환 신규 기능·모듈 추가
- **PATCH (`X.Y.Z`)**: 버그 수정, CI/빌드 개선, 문서 업데이트
- **버전 동기화**: `npm run sync:version` 실행 시 `package.json` 기준으로 설정, Tauri 매니페스트, 문서 버전이 일괄 동기화되며 변경 이력은 `docs/PATCH_NOTES.md`에 누적 기록됩니다.

## ⚙️ GitHub Actions & 보안 관리
- `main`/`master` 브랜치 푸시, `v*` 태그 푸시 또는 `workflow_dispatch` 실행 시 Electron 및 Tauri 설치 파일과 포터블 실행 파일 4종(`.exe`)만 빌드·검증해 GitHub Release 자산으로 첨부합니다.
- `.gitignore`를 통해 빌드 필수 파일만 추적하고 로컬 푸시 스크립트(`github_push.bat`), 플랫폼 메타파일(`metadata.json`), 환경 비밀 파일(`.env`), 개인 이메일 노출을 차단합니다.

## 👤 제작자 및 공식 채널
- **개발자**: AhBiYout (`AhBiYout-all`)
- **저작권**: Copyright © 2026 AhBiYout. All rights reserved.
- **소속**: (주)청운정보시스템 (https://www.cisnet.co.kr)
- **GitHub 저장소**: https://github.com/AhBiYout-all/ahbi-defender-guard
- **공식 구글 블로그**: https://ahbiyoutvibe.blogspot.com/

---

## [HTML 편집 모드]

```html
<section>
  <h1>🛡️ AhBi Defender Guard (v1.6.1)</h1>
  <p>
    <strong>AhBi Defender Guard</strong>는 Windows 10/11 환경에서 Microsoft Defender 바이러스 백신의
    <strong>경로(Path)</strong>, <strong>확장자(Extension)</strong>, <strong>프로세스(Process)</strong> 검사 예외 규칙과
    실시간 보호·클라우드·랜섬웨어·검사 설정을 안전하게 관리하는 <strong>Windows PC 전용</strong> 데스크톱 애플리케이션입니다.
  </p>
  <blockquote>
    <p><strong>지원 플랫폼 안내:</strong> Microsoft Defender(<code>MpPreference</code>) 정책은 Windows 전용이므로 Android(APK) 및 iOS 환경은 지원하지 않습니다.</p>
  </blockquote>

  <h2>✨ 주요 기능</h2>
  <ul>
    <li><strong>통합 자동 분류 등록</strong>: 여러 줄 입력 시 경로·확장자·프로세스를 자동 판별하고 중복 없이 등록합니다. (<code>Ctrl+Enter</code>)</li>
    <li><strong>Defender 보안 제어 탭 · 기본값 복원 &amp; 중지/시작 모달</strong>: 실시간 보호·클라우드(MAPS)·자동 샘플 전송·제어된 폴더 액세스(보호 폴더/허용 앱)·PUA/네트워크 보호·즉시 검사·정의 업데이트·CPU 제한 및 IP 예외 통합 제어와 기존 예외를 유지한 <strong>Windows 기본 환경 값 복원</strong> 지원</li>
    <li><strong>환경 변수, 파일 탐색 &amp; 실행 프로세스 조회</strong>: <code>%USERPROFILE%\</code>, <code>%LOCALAPPDATA%\</code>, <code>%ProgramFiles%\</code> 프리픽스, 파일·폴더 선택 및 현재 실행 중인 프로세스 목록 조회·다중 선택 지원</li>
    <li><strong>원클릭 개발/가상화 프리셋</strong>: Node.js, .NET/C++, IDE, Python/ML, Rust/Go, WSL2/Docker/VMs 프리셋 적용</li>
    <li><strong>백업 및 PowerShell 복원</strong>: <code>.txt</code> / <code>.json</code> 내보내기·가져오기 및 <code>Add-MpPreference</code> <code>.ps1</code> 스크립트 생성</li>
    <li><strong>실시간 자동 업데이트</strong>: GitHub Releases API로 최신 버전을 확인하여 새 버전 발견 시 업데이트 버튼·버전 정보·릴리스 경로가 포함된 팝업을 자동 표시합니다.</li>
  </ul>

  <h2>📦 Windows NSIS 인스톨러 &amp; 포터블 배포 규격</h2>
  <ul>
    <li><strong>설치형(Unpacked Multi-File)</strong>: <code>asar: false</code> 구조로 설치되며 인스톨러 내부에 불필요 문서를 제외</li>
    <li><strong>포터블 단일 실행 파일(Portable)</strong>: 무설치 실행용 <code>AhBi-Defender-Guard-Portable-&lt;version&gt;.exe</code> 및 <code>AhBi-Defender-Guard-Tauri-Portable-&lt;version&gt;.exe</code> 제공</li>
    <li><strong>기존 설치 감지</strong>: 제거 후 재설치 / 덮어쓰기 / 설치 중단 선택 지원</li>
    <li><strong>무인 설치</strong>: <code>AhBi-Defender-Guard-Setup-&lt;version&gt;.exe /S</code></li>
    <li><strong>방화벽 사전 등록 및 정리</strong>: 이전 버전 규칙을 정리하고 기본 이름(<code>AhBi Defender Guard</code>)과 버전 포함 이름(<code>AhBi Defender Guard v&lt;version&gt;</code>) 규칙 자동 등록 및 제거 시 정리</li>
  </ul>

  <h2>🏷️ 버전 관리 (SemVer 2.0.0) &amp; 저장소 보안</h2>
  <ul>
    <li><strong>3단계 버전 체계</strong>: <code>MAJOR.MINOR.PATCH</code> 기준 버전 관리 및 <code>docs/PATCH_NOTES.md</code> 자동 누적 기록</li>
    <li><strong>자동 릴리스</strong>: <code>.github/workflows/release.yml</code>에서 Electron/Tauri 설치 파일 및 포터블 실행 파일 4종을 빌드해 GitHub Release에 첨부</li>
    <li><strong>개인정보 및 핵심 파일 선별</strong>: <code>.gitignore</code>와 로컬 푸시 검증 스크립트로 빌드 필수 파일만 업로드하고 개인 이메일·비밀파일·로컬 스크립트 유출을 차단</li>
  </ul>

  <h2>👤 제작자 및 공식 채널</h2>
  <ul>
    <li><strong>개발자</strong>: AhBiYout (<code>AhBiYout-all</code>)</li>
    <li><strong>저작권</strong>: Copyright © 2026 AhBiYout. All rights reserved.</li>
    <li><strong>소속</strong>: (주)청운정보시스템 (<a href="https://www.cisnet.co.kr">https://www.cisnet.co.kr</a>)</li>
    <li><strong>GitHub 저장소</strong>: <a href="https://github.com/AhBiYout-all/ahbi-defender-guard">https://github.com/AhBiYout-all/ahbi-defender-guard</a></li>
    <li><strong>공식 구글 블로그</strong>: <a href="https://ahbiyoutvibe.blogspot.com/">https://ahbiyoutvibe.blogspot.com/</a></li>
  </ul>
</section>
```
