---
name: iphone-build
description: 제때 앱을 실제 아이폰에 빌드해 설치(배포)하는 절차. 지금은 무료 Apple ID 개발 빌드로 본인 아이폰에 설치하고, App Store·TestFlight 출시는 아직 하지 않는다. "아이폰에 설치해줘", "빌드해줘", "배포해줘"라고 할 때 사용한다.
disable-model-invocation: true
---

# 아이폰에 빌드·설치하기

이 스킬은 사용자가 `/iphone-build`로 직접 부를 때만 쓴다. 빌드와 설치는 시간이 걸리고 기기에 영향을 주기 때문이다.

Expo·EAS 명령은 기억에 의존하지 말고, 실행 전에 package.json의 Expo SDK 버전에 맞는 공식 문서를 확인한다(AGENTS.md 참고).

## 현재 방식: 무료 Apple ID 개발 빌드

app.json에 `ios.appleTeamId`와 번들 ID `com.wooaeng.jettae`가 설정되어 있고, 원격 푸시는 꺼져 있다(로컬 알림만 쓰므로 괜찮다).

### 준비 (처음 한 번)

- 맥 Xcode에 Apple ID로 로그인되어 있어야 한다(Xcode → Settings → Accounts).
- 아이폰을 USB로 맥에 연결하고, 아이폰에서 개발자 모드를 켠다(설정 → 개인정보 보호 및 보안 → 개발자 모드).
- 이 단계는 사용자가 직접 해야 한다. Claude는 안내만 한다.

### 빌드 전 확인

1. 어떤 코드를 설치할지 확인한다. 보통 최신 main(`git checkout main && git pull`)이고, PR을 미리 보려면 그 브랜치다.
2. `npm install`, `npm test`, `npm run typecheck`, `npx expo-doctor`를 돌린다. 실패하면 빌드하지 않고 보고한다.
3. app.json의 플러그인이나 네이티브 설정이 바뀌었으면 ios/ 폴더를 다시 만들어야 할 수 있다. ios/는 자동 생성 폴더라 직접 고치지 않는다. 다시 만들기(`npx expo prebuild --clean --platform ios`)는 폴더를 지우므로 하기 전에 묻는다.

### 설치

- 개발 중 확인용(맥의 개발 서버에 연결): `npx expo run:ios --device`
- 맥 없이 며칠 써 보기용(개발 서버 없이 동작): `npx expo run:ios --device --configuration Release`
- 기기를 고르는 목록이 나오면 사용자에게 어느 기기인지 묻는다.
- 처음 설치한 앱이 "신뢰하지 않는 개발자"로 막히면, 아이폰 설정 → 일반 → VPN 및 기기 관리에서 개발자를 신뢰하도록 안내한다.

### 무료 Apple ID의 제한 (사용자에게 알려 줄 것)

- 설치한 앱은 약 7일 뒤 열리지 않는다. 그때 같은 방법으로 다시 설치하면 된다. 저장된 기록은 앱을 지우지 않는 한 남는다.
- 다른 사람의 아이폰에 나눠 줄 수 없다. 그러려면 유료 Apple Developer Program이 필요하다.

## 설치 뒤

- `docs/아이폰-알림-테스트.md`에서 이번 변경과 관련된 항목을 골라 사용자에게 알려 준다.
- 알림이 실제로 울리는지는 Claude가 확인할 수 없다. 사용자가 확인한 결과만 "확인함"으로 쓴다.

## 아직 하지 않는 것: App Store·TestFlight 출시

출시하자고 하면 아래를 먼저 설명하고, 진행할지 확인받는다. 비용이 들고 되돌리기 어려운 단계가 있기 때문이다.

- 유료 Apple Developer Program 가입이 필요하다(사용자가 직접 가입).
- EAS로 빌드·제출한다: eas.json이 아직 없으므로 `npx eas-cli@latest build:configure`로 만들고, `npx eas-cli@latest build --platform ios --profile production`, `npx eas-cli@latest submit --platform ios` 순서다.
- 제출 전에 app.json `version`을 올리고, App Store Connect의 앱 정보와 개인정보 항목(기록이 기기 안에만 저장됨)을 사용자와 함께 채운다.
- Apple 계정 로그인, 결제, 제출 버튼은 사용자가 직접 한다.
