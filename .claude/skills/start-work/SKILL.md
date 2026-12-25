---
name: start-work
description: 제때 저장소에서 새 작업(기능·버그·문서·정리)을 시작하고 커밋할 때 쓰는 절차. 최신 main에서 브랜치 만들기, 커밋 메시지 규칙, 한 커밋 한 가지, 맥에 git 이름이 없을 때의 처리를 담는다. "~~ 만들어줘", "고쳐줘", "수정해줘", "추가해줘"처럼 코드나 문서를 바꾸기 전, 그리고 "커밋해줘"라고 할 때 사용한다.
---

# 작업 시작과 커밋

코드나 문서를 바꾸는 작업은 파일을 고치기 **전에** 이 절차로 브랜치부터 만든다. 끝난 뒤 푸시와 PR은 open-pr 스킬이 맡는다.

## 1. 브랜치 만들기

1. `git status`로 커밋하지 않은 변경이 있는지 본다. 있으면 이번 작업과 관계있는지 사용자에게 묻고, 임의로 버리거나 섞지 않는다.
2. 항상 최신 main에서 시작한다. 지금 다른 작업 브랜치에 있어도 그 브랜치에서 가지를 치지 않는다. 어느 브랜치에서 딸지 사용자에게 묻지 않는다.

```bash
git checkout main && git pull && git checkout -b <이름>
```

3. 이름은 `feat/기능명`, `fix/내용`, `docs/내용`, `chore/내용`. 영문 소문자와 하이픈으로 짧게 쓴다.
4. 이전 브랜치가 아직 병합되지 않았다면, 그 사실을 알리고 이전 PR이 병합된 뒤에 새 작업을 시작할지 묻는다.

## 2. 작업 전에

- 코드를 바꾸는 작업이면 develop 스킬을, 알림·저장 값이면 notification-change도 함께 부른다.
- 바꿀 파일을 먼저 읽는다. 한 번에 한 가지만 바꾼다.
- 기획서 "MVP 정의" 밖이거나 새 패키지가 필요하면 만들기 전에 사용자에게 묻는다.
- 기획이 바뀌는 작업이면 CLAUDE.md의 "기획 변경" 규칙을 같이 본다.

## 3. 커밋

- 메시지는 한국어, `타입: 내용`. 타입은 feat, fix, docs, test, chore, refactor 중 하나.
  - 예: `feat: 완료 버튼으로 기록 추가`
- 커밋 하나에는 변경 한 가지만 담는다. 섞였으면 `git add -p`나 파일 단위로 나눈다.
- 커밋 전에 `npm test`와 `npm run typecheck`를 돌린다.
- .env, 키 파일은 커밋하지 않는다. main에는 직접 커밋하지 않는다.

## 맥에 git 이름이 없을 때

`Author identity unknown` 오류가 나면 설정을 바꾸지 말고, 기존 커밋에서 이름과 이메일을 가져와 이번 명령에만 환경변수로 준다.

```bash
N=$(git log -1 --format='%an'); E=$(git log -1 --format='%ae')
GIT_AUTHOR_NAME="$N" GIT_AUTHOR_EMAIL="$E" GIT_COMMITTER_NAME="$N" GIT_COMMITTER_EMAIL="$E" git commit -m "타입: 내용"
```

## 4. 끝나면

open-pr 스킬로 넘어간다. 화면이나 동작을 바꿨다면 PR 전에 verify-in-simulator 스킬을 먼저 거친다.
