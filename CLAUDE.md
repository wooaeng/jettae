@AGENTS.md

# 제때 (반복 작업 간격 알림 앱)

반복해서 하는 일을 "완료"로 기록하면, 그 시각 + 그 알림의 간격으로 다음 알림을 다시 잡아 주는 iOS 우선 앱.
무엇을 만들지(기능, 알림 동작)는 docs/기획서.md를, 화면(구성, 문구, 상태, 디자인)은 화면 UI/UX 기획 v1.0을 따른다. 둘 다 최신 원본은 docs/링크.md의 Claude Docs.

이 파일에는 모든 작업에 항상 적용되는 규칙만 둔다. PR 올리기, PR 리뷰, 아이폰 설치처럼 특정 작업의 절차는 `.claude/skills/`에 있다.

## 답변 언어

사용자에게 보내는 답과 문서는 한국어로 쓴다.

## 스킬 호출 규칙

아래 상황이면 일을 시작하기 전에 해당 스킬을 Skill 도구로 먼저 불러서 그 절차를 따른다. 기억으로 대신하지 않는다. 사용자가 "스킬 써"라고 말하지 않아도 부른다.

| 상황 | 스킬 |
| --- | --- |
| 코드·문서를 바꾸는 새 작업을 시작할 때, 커밋할 때 | start-work |
| 버그 고치기, 새 화면·기능 만들기, 테스트 쓰기, 새 패키지 추가 | develop |
| 알림 예약·시각 계산·저장 값·알림 버튼을 바꿀 때 | notification-change |
| 화면·동작을 고친 뒤 PR을 올리기 전 | verify-in-simulator |
| 작업을 마무리하고 푸시·PR을 올릴 때 | open-pr |
| 다른 PR이나 브랜치를 검토할 때 | pr-review |
| 시뮬레이터로 기능 테스트를 돌리고 결과를 정리할 때 | ios-test |
| 사용자에게 실제 아이폰에서 앱을 열어 달라고 부탁할 때 (연결 안내 포함) | connect-iphone |
| 아이폰에 앱을 빌드·설치할 때 (사용자가 `/iphone-build`로 직접 부름) | iphone-build |

한 작업이 여러 상황에 걸치면 순서대로 모두 부른다. 예: 화면 수정 = start-work → develop → verify-in-simulator → open-pr. 알림 동작 수정은 develop 자리에 notification-change를 함께 넣는다.

## 기획 변경

기획이 바뀌면 코드보다 먼저 문서를 맞춘다. 아래 세 곳을 같은 작업에서 함께 고치고, 하나라도 못 고쳤으면 그 사실을 보고한다.

- docs/기획서.md (기능, 알림 동작)
- 화면 UI/UX 기획 (구성, 문구, 상태)
- 위 둘의 최신 원본인 Claude Docs (주소는 docs/링크.md)

## 이름 규칙

앱 이름은 사용자에게 보이는 곳 어디서나 "제때"로 쓴다. 영문 이름을 따로 짓거나 번역하지 않는다.
코드·설정의 식별자는 한글을 쓸 수 없어서 로마자 `jettae`(dd 아님) 하나로 통일한다.

| 쓰는 곳 | 값 |
| --- | --- |
| 화면에 보이는 앱 이름 (app.json `name`) | 제때 |
| Expo slug, URL scheme, package.json `name` | jettae |
| iOS 번들 ID (출시 후 바꿀 수 없음) | com.wooaeng.jettae |
| 기기 저장 키 접두어 | jettae- |

## 기술 결정 (바꾸기 전에 먼저 물어볼 것)

- React Native + Expo(TypeScript), iOS 먼저, Android는 이후
- 서버·로그인 없음. 기록과 설정은 기기 안에만 저장(AsyncStorage)
- 알림은 기기 로컬 알림(expo-notifications)

## 명령어

```bash
npm install
npm test          # 계산·저장 로직 테스트 (TZ=Asia/Seoul 고정)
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

## 코드 규칙

- TypeScript strict. `any`는 쓰지 않는다.
- 컴포넌트는 함수형, 파일당 하나.
- 주석은 "왜"를 쓸 때만 단다.
- 화면 컴포넌트에서 시간 계산을 직접 하지 않는다. 항상 schedule.ts를 거친다.
- 시간 계산 규칙을 바꾸면 schedule.test.ts를 먼저 고치고 통과시킨다. 테스트를 지우거나 약하게 바꿔서 통과시키지 않는다.
- 알림 예약을 바꿀 때는 그 알림의 예약만 취소하고 다시 건다. 전체 취소로 다른 알림의 예약을 건드리지 않는다.
- 새 패키지는 추가하기 전에 확인받고, 설치는 `npx expo install`을 쓴다.

## 작업 방식

- 기획서의 "MVP 정의"에 있는 것만 만든다. "이후로 미루는 것"은 만들지 않는다.
- 기획에 없는 화면이나 동작은 만들기 전에 먼저 묻는다.
- 코드를 바꾸기 전에 관련 파일을 먼저 읽는다.
- 한 번에 한 가지만 바꾼다. 요청하지 않은 리팩터링이나 파일 생성은 하지 않는다.
- 작업이 끝나면 `npm test`와 `npm run typecheck`를 돌리고 결과를 보고한다.
- 알림 동작은 실제 아이폰에서만 확인할 수 있다. 확인하지 못한 것은 확인했다고 쓰지 않는다.

## Git 기본 규칙

- main에 직접 커밋하거나 푸시하지 않는다. main 병합은 사람이 한다.
- 새 작업은 항상 최신 main에서 브랜치를 따서 시작한다: `git checkout main && git pull && git checkout -b feat/기능명`. 이름은 `feat/`, `fix/`, `docs/`, `chore/`로 시작한다.
- 커밋 메시지는 한국어로, `타입: 내용` 형식으로 쓴다. 타입은 feat, fix, docs, test, chore, refactor 중 하나. 예: `fix: 취침 시각 이후 기록의 다음 알림이 기상 시각이 되도록 수정`
- 커밋 하나에는 변경 한 가지만 담는다.
- .env, 키 파일 등 비밀 값은 커밋하지 않는다.
- 작업 브랜치 푸시와 PR 생성은 Claude가 해도 된다. 절차는 open-pr 스킬을 따른다.
