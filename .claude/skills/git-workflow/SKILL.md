---
name: git-workflow
description: 제때 저장소의 git 작업 전체 흐름. 새 작업 시작(최신 main에서 브랜치, 커밋 규칙)부터 마무리(검사, 푸시, PR 올리기, 병합 후 정리)까지. "고쳐줘", "만들어줘", "추가해줘"처럼 코드·문서를 바꾸기 전, "커밋해줘", "PR 올려줘", "푸시해줘", "작업 끝났어", "마무리해줘", "병합했어"라고 할 때 사용한다.
---

# git 작업 흐름: 시작 → 커밋 → PR

브랜치 푸시와 PR 생성은 Claude가 해도 된다. main 병합은 사람이 GitHub에서 직접 한다. 사용자가 병합까지 맡기지 않는 한 PR은 병합하지 않는다.

## A. 작업 시작 (파일을 고치기 전에)

1. `git status`로 커밋하지 않은 변경을 본다. 이번 작업과 관계없는 변경이 있으면 사용자에게 묻고, 임의로 버리거나 섞지 않는다.
2. 항상 최신 main에서 시작한다. 지금 다른 작업 브랜치에 있어도 그 브랜치에서 가지를 치지 않는다. 어느 브랜치에서 딸지 묻지 않는다.

```bash
git checkout main && git pull && git checkout -b <이름>
```

3. 이름은 `feat/기능명`, `fix/내용`, `docs/내용`, `chore/내용`. 영문 소문자와 하이픈으로 짧게 쓴다.
4. 이전 브랜치의 PR이 아직 병합되지 않았다면 그 사실을 알리고, 이전 PR이 병합된 뒤에 시작할지 묻는다.
5. 코드를 바꾸는 작업이면 develop 스킬을, 알림·저장 값이면 notification-change도 함께 부른다. 기획이 바뀌는 작업이면 CLAUDE.md의 "기획 변경" 규칙을 같이 본다.

## B. 커밋

- 메시지는 한국어, `타입: 내용`. 타입은 feat, fix, docs, test, chore, refactor 중 하나. 예: `feat: 완료 버튼으로 기록 추가`
- 커밋 하나에는 변경 한 가지만 담는다. 섞였으면 파일 단위나 `git add -p`로 나눈다.
- .env, 키 파일은 커밋하지 않는다. main에는 직접 커밋하지 않는다.

맥에서 `Author identity unknown` 오류가 나면 설정을 바꾸지 말고, 기존 커밋에서 이름과 이메일을 가져와 그 명령에만 환경변수로 준다.

```bash
N=$(git log -1 --format='%an'); E=$(git log -1 --format='%ae')
GIT_AUTHOR_NAME="$N" GIT_AUTHOR_EMAIL="$E" GIT_COMMITTER_NAME="$N" GIT_COMMITTER_EMAIL="$E" git commit -m "타입: 내용"
```

## C. 마무리와 PR

### 1. 상태 확인

- `git branch --show-current`가 main이면 멈추고 알린다. main에서는 푸시하지 않는다.
- `git log origin/main..HEAD --oneline`로 이번 브랜치의 커밋을 본다. 형식이 `타입: 내용`(한국어)이 아니면 알린다. 아직 푸시하지 않은 커밋만 고칠 수 있고, 이미 푸시한 커밋은 고치지 않는다.

### 2. 검사

- 화면이나 동작을 바꾼 작업이면 먼저 ios-test 스킬의 "변경 확인 모드"로 시뮬레이터에서 직접 확인한다. 확인 없이 PR을 올리지 않는다.
- `npm test`와 `npm run typecheck`를 돌린다. 하나라도 실패하면 푸시하지 않고 결과를 보고한다.
- 완료·통과 보고는 이번 메시지에서 직접 돌려 본 결과만 근거로 한다. 이전에 돌린 결과나 추측으로 "됐다"고 쓰지 않고, 못 돌린 것은 못 돌렸다고 쓴다.

### 3. main 최신 내용 반영

- `git fetch origin` 후 `git log HEAD..origin/main --oneline`로 main에 새 커밋이 있는지 본다.
- 있으면, 아직 푸시하지 않은 브랜치는 `git rebase origin/main`, 이미 푸시한 브랜치는 `git merge origin/main`으로 반영한 뒤 2를 다시 돌린다.
- 충돌이 나면 직접 풀지 말고 충돌한 파일과 양쪽 내용을 보여 주고 묻는다.

### 4. 푸시

- `git push -u origin <브랜치>`. `--force`는 쓰지 않는다.
- 인증 문제로 실패하면 우회하지 말고, 사용자가 터미널에서 칠 명령을 알려 준다.

### 5. PR 만들기

제목은 대표 커밋과 같은 `타입: 내용` 형식. 본문은 아래 틀을 채운다.

```markdown
## 무엇을 바꿨나
- (한두 줄)

## 왜
- (기획서·이슈·버그 증상 등 근거)

## 테스트
- npm test: N개 통과
- npm run typecheck: 통과

## 시뮬레이터 확인
- 확인함: (본 화면·동작, 기종/iOS. 화면·동작 변경이 없으면 "해당 없음")
- 확인 못 함: (이유. 없으면 "없음")

## 아이폰에서 확인할 것
- (docs/아이폰-알림-테스트.md의 해당 항목 번호와 내용. 알림·화면 변경이 없으면 "없음")

## 확인하지 못한 것
- (실기기에서 보지 못한 동작 등. 없으면 "없음")
```

- `gh`가 있고 로그인되어 있으면(`gh auth status`) `gh pr create --base main --title "..." --body "..."`로 만든다.
- 없으면 본문을 그대로 보여 주고 `git remote get-url origin`으로 저장소 주소를 확인해 `<저장소 주소>/compare/main...<브랜치>?expand=1` 링크를 준다.

### 6. 보고

PR 링크(또는 위 링크), 테스트 결과, 아이폰에서 확인할 것을 짧게 알린다.

### 병합된 뒤

병합됐다고 들으면 `git checkout main && git pull` 후 `git branch -d <브랜치>`로 로컬 브랜치를 정리한다. 원격 브랜치 삭제는 물어보고 한다.
