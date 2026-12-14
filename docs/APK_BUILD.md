# Android APK 빌드 가이드 (Bubblewrap / TWA)

이 앱은 웹(GitHub Pages)을 Android 앱으로 감싸는 **TWA(Trusted Web Activity)** 방식으로 APK를 만듭니다.
- 웹 코드(HTML/JS/CSS)를 고치면 **APK는 다시 빌드할 필요가 없습니다** (GitHub push로 자동 반영).
- 앱 아이콘, 앱 이름, 패키지 이름, 버전을 바꿀 때만 APK를 새로 빌드합니다.

> 웹 주소: https://yesman4382-coder.github.io/sportscommunity/
> 매니페스트: https://yesman4382-coder.github.io/sportscommunity/manifest.json

---

## 0. 준비물

| 항목 | 설명 |
|------|------|
| Node.js 18 이상 | https://nodejs.org (이미 설치되어 있음) |
| JDK 17 | Bubblewrap이 설치를 도와줍니다. 직접 설치할 경우 Temurin 17 권장 |
| Android SDK | `bubblewrap init` 중 자동 설치를 선택할 수 있습니다 |
| 서명 키(keystore) | 아래 2단계에서 만듭니다. **분실하면 같은 앱으로 업데이트할 수 없습니다.** |

---

## 1. 빌드 폴더는 저장소 밖에 만들기

APK 프로젝트 파일은 저장소에 넣지 않습니다. 키와 빌드 결과물이 Git에 올라가는 사고를 막기 위해서입니다.

```powershell
New-Item -ItemType Directory -Force "C:\Users\yesma\apk-build" | Out-Null
New-Item -ItemType Directory -Force "C:\Users\yesma\apk-keys" | Out-Null
cd "C:\Users\yesma\apk-build"
```

---

## 2. 서명 키 만들기 (최초 1회)

```powershell
keytool -genkeypair -v -keystore "C:\Users\yesma\apk-keys\lions-fan.keystore" -alias lions-fan -keyalg RSA -keysize 2048 -validity 10000
```

- 비밀번호를 입력하고 나머지 항목은 적당히 입력합니다.
- **keystore 파일과 비밀번호를 안전한 곳(비밀번호 관리자, 클라우드 드라이브의 개인 폴더 등)에 백업하세요.**
- 이 파일은 절대 `sportscommunity` 저장소에 복사하지 마세요.

SHA-256 지문을 확인합니다 (3단계의 `assetlinks.json`에 필요합니다).

```powershell
keytool -list -v -keystore "C:\Users\yesma\apk-keys\lions-fan.keystore" -alias lions-fan
```

출력에서 `SHA256:` 뒤의 값을 복사해 둡니다.

---

## 3. Digital Asset Links 설정 (주소창 제거용)

이 파일이 있어야 앱에서 주소창 없이 전체 화면으로 열립니다. 없어도 앱은 동작하지만 상단에 주소창이 보입니다.

1. `docs/assetlinks.example.json`을 복사해 `.well-known/assetlinks.json`으로 만듭니다.
2. `REPLACE_WITH_SHA256_FINGERPRINT`를 2단계에서 복사한 SHA-256 값으로 바꿉니다.
3. `package_name`을 실제로 사용할 패키지 이름으로 맞춥니다 (기본값 `com.yesman.lionsfan`).
4. 저장소 루트에 `.well-known/assetlinks.json`으로 커밋하고 push합니다. (GitHub Pages가 배포합니다)
5. 확인: https://yesman4382-coder.github.io/sportscommunity/.well-known/assetlinks.json 이 열리는지 봅니다.

> 주의: 지문이 들어가는 파일이라 공개 저장소에 올라가도 괜찮은 값입니다(인증서의 공개 지문). 개인키·비밀번호는 절대 커밋하지 마세요.

---

## 4. Bubblewrap 설치 및 프로젝트 생성

```powershell
npm install -g @bubblewrap/cli
cd "C:\Users\yesma\apk-build"
bubblewrap init --manifest https://yesman4382-coder.github.io/sportscommunity/manifest.json
```

`init` 중 질문 예시 (권장값):

| 질문 | 입력 예시 |
|------|-----------|
| Application ID (패키지 이름) | `com.yesman.lionsfan` (Play 스토어에 한 번 올리면 바꿀 수 없음) |
| Display name | 라이온즈 팬 커뮤니티 |
| Signing key | 2단계에서 만든 `C:\Users\yesma\apk-keys\lions-fan.keystore` 선택 |
| Key alias | `lions-fan` |
| Android SDK / JDK 설치 | 없으면 `Y` (자동 설치) |

> 매니페스트에 PNG 아이콘(`icon-512.png`)이 있어야 `init`이 정상 동작합니다. 이 저장소에 이미 포함되어 있습니다.

---

## 5. 빌드

```powershell
cd "C:\Users\yesma\apk-build"
bubblewrap build
```

결과물:
- `app-release-signed.apk` : 기기에 직접 설치하는 APK
- `app-release-bundle.aab` : Play 스토어 업로드용

APK를 휴대폰에 설치하는 방법: 파일을 휴대폰으로 옮긴 뒤 "출처를 알 수 없는 앱 설치"를 허용하고 설치합니다.

---

## 6. 버전 올리기

- 웹 코드만 바뀐 경우: **아무것도 하지 않아도 됩니다.** 웹 push만 하면 됩니다.
- 앱 이름, 아이콘, 패키지 이름을 바꾼 경우:
  1. `manifest.json`을 수정하고 push합니다.
  2. `cd C:\Users\yesma\apk-build` 후 `bubblewrap update`를 실행합니다.
  3. `twa-manifest.json`의 `appVersionCode`(정수)를 1 올리고 `appVersionName`을 바꿉니다.
  4. `bubblewrap build`를 다시 실행합니다.

---

## 7. Play 스토어 업로드 (선택)

1. Google Play Console에서 개발자 계정을 만듭니다 (1회 등록비 있음, 사용자께서 직접 진행).
2. 새 앱을 만들고 `app-release-bundle.aab`를 업로드합니다.
3. 앱 설명, 개인정보처리방침, 스크린샷 등 심사 항목을 채웁니다.

> 계정 생성과 결제는 사용자께서 직접 하셔야 합니다.

---

## 자주 겪는 문제

| 증상 | 원인 / 해결 |
|------|-------------|
| 앱 상단에 주소창이 보임 | `.well-known/assetlinks.json`이 없거나 지문·패키지 이름이 틀림. 3단계 확인 |
| `init`에서 manifest를 못 읽음 | 배포 주소 확인. 브라우저에서 manifest.json이 열려야 함 |
| 로그인 후 화면이 빈 화면 | Supabase 설정(`config.js`)과 웹 자체 동작을 브라우저에서 먼저 확인 |
| 업데이트 설치 실패 (서명 불일치) | 예전과 다른 keystore로 빌드함. 원래 keystore를 사용해야 함 |
| 캐시 때문에 예전 화면이 보임 | `sw.js`의 캐시 이름(`lions-v3`)을 올리면 강제 갱신됨 |
