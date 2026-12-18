@AGENTS.md

# 제때 (반복 작업 간격 알림 앱)

반복해서 하는 일을 "완료"로 기록하면, 그 시각 + 그 알림의 간격으로 다음 알림을 다시 잡아 주는 iOS 우선 앱.
무엇을 만들지(기능, 알림 동작)는 docs/기획서.md를, 화면(구성, 문구, 상태, 디자인)은 화면 UI/UX 기획 v1.0을 따른다. 둘 다 최신 원본은 docs/링크.md의 Claude Docs.

## 이름 규칙

앱 이름은 사용자에게 보이는 곳 어디서나 "제때"로 쓴다. 영문 이름을 따로 짓거나 번역하지 않는다.
코드·설정의 식별자는 한글을 쓸 수 없어서 로마자 `jettae`(dd 아님) 하나로 통일한다.

| 쓰는 곳 | 값 |
| --- | --- |
| 화면에 보이는 앱 이름 (app.json `name`) | 제때 |
| Expo slug, URL scheme, package.json `name` | jettae |
| iOS 번들 ID (출시 후 바꿀 수 없음) | com.wooaeng.jettae |
| 기기 저장 키 접두어 | jettae- |

사용자에게 보내는 답과 문서는 한국어로 쓴다.

## 기술 결정 (바꾸기 전에 먼저 물어볼 것)

- React Native + Expo(TypeScript), iOS 먼저, Android는 이후
- 서버·로그인 없음. 기록과 설정은 기기 안에만 저장(AsyncStorage)
- 알림은 기기 로컬 알림(expo-notifications)

## 명령어

```bash
npm install
npm test          # 알림 시각 계산 테스트 (TZ=Asia/Seoul 고정)
npm run typecheck # 타입 검사
npx expo start    # 개발 서버
```

## 폴더 구조

- src/app/: 화면(Expo Router). 파일 하나가 화면 하나이고, 화면이 아닌 코드는 두지 않는다.
- src/components/: 여러 화면이 함께 쓰는 부품. 파일당 컴포넌트 하나.
- src/state/: 화면이 함께 쓰는 알림 데이터와 동작. 저장한 뒤 바뀐 알림의 예약만 다시 건다.
- src/lib/schedule.ts: 다음 알림 시각과 화면 상태 계산. 화면·기기 기능에 의존하지 않는 순수 함수만 둔다.
- src/lib/data.ts: 저장 값의 모양과 보정, 알림·기록을 바꾸는 순수 함수. AsyncStorage 없이 테스트한다.
- src/lib/storage.ts: 저장과 불러오기. 깨진 값이 있어도 앱이 멈추지 않게 보정한다.
- src/lib/notifications.ts: 알림 권한, 예약, 취소, 알림 버튼 처리.
- 화면 컴포넌트에서 시간 계산을 직접 하지 않는다. 항상 schedule.ts를 거친다.

## 코드 작성 규칙

- TypeScript strict. `any`는 쓰지 않는다.
- 컴포넌트는 함수형, 파일당 하나.
- 주석은 "왜"를 쓸 때만 단다. 무엇을 하는지는 코드로 드러낸다.
- 새 패키지는 추가하기 전에 확인받고, 설치는 `npx expo install`을 쓴다.
- Expo/React Native API는 기억에 의존하지 말고 해당 SDK 버전의 공식 문서를 확인한다.
- 시간 계산 규칙을 바꾸면 schedule.test.ts를 먼저 고치고 통과시킨다. 테스트를 지우거나 약하게 바꿔서 통과시키지 않는다.
- 알림 예약을 바꿀 때는 그 알림의 예약만 취소하고 다시 건다. 전체 취소를 써서 다른 알림의 예약을 건드리지 않는다.

## 작업 방식

- 기획서의 "MVP 정의"에 있는 것만 만든다. "이후로 미루는 것"은 만들지 않는다.
- 화면(UI)은 화면 UI/UX 기획 v1.0을 따른다. 기획에 없는 화면이나 동작은 만들기 전에 먼저 묻는다.
- 코드를 바꾸기 전에 관련 파일을 먼저 읽는다.
- 한 번에 한 가지만 바꾼다. 요청하지 않은 리팩터링이나 파일 생성은 하지 않는다.
- 작업이 끝나면 `npm test`와 `npm run typecheck`를 돌리고 결과를 보고한다.
- 알림 동작은 시뮬레이터가 아니라 실제 아이폰에서 확인해야 한다. 확인하지 못한 것은 확인했다고 쓰지 않는다.

## Git 규칙

- `main`은 항상 동작하는 상태로 둔다. main에 직접 커밋하지 않는다.
- 작업은 GitHub 브랜치에서 한다. 이름은 `feat/기능명`, `fix/내용`, `docs/내용`, `chore/내용`.
- 커밋 메시지는 한국어로, `타입: 내용` 형식으로 쓴다. 타입은 feat, fix, docs, test, chore, refactor 중 하나.
  - 예: `feat: 완료 버튼으로 기록 추가`
  - 예: `fix: 취침 시각 이후 기록의 다음 알림이 기상 시각이 되도록 수정`
- 커밋 하나에는 변경 한 가지만 담는다.
- 푸시와 main 병합(PR)은 사람이 확인한 뒤에 한다.
- .env, 키 파일 등 비밀 값은 커밋하지 않는다.

### 작업 순서

새 작업은 항상 최신 main에서 브랜치를 따서 시작한다. 다른 작업 브랜치 위에서 새 브랜치를 따지 않는다.

1. 지금 브랜치의 작업이 끝났으면 먼저 main에 병합한다.
2. `git checkout main && git pull`로 main을 최신으로 맞춘다.
3. `git checkout -b feat/기능명`으로 main에서 새 브랜치를 만든다.
4. 변경 하나마다 커밋하고, `npm test`와 `npm run typecheck`를 통과시킨다.
5. 확인을 받은 뒤 `git push -u origin 브랜치명`으로 올리고 PR을 연다.
6. PR이 main에 병합되면 main을 다시 pull하고 다 쓴 브랜치는 지운다.
