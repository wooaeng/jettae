---
name: open-pr
description: 작업 브랜치를 마무리하고 GitHub에 푸시한 뒤 PR을 여는 절차. "PR 올려줘", "푸시해줘", "작업 끝났어", "마무리해줘"처럼 작업을 정리해 올리려 할 때 사용한다.
---

# 작업 마무리와 PR 올리기

브랜치 푸시와 PR 생성은 Claude가 해도 된다. main 병합은 사람이 GitHub에서 직접 한다.

## 1. 상태 확인

- `git branch --show-current`가 main이면 멈추고 알린다. main에서는 푸시하지 않는다.
- `git status`로 커밋하지 않은 변경을 확인한다. 이번 작업과 관계없는 변경이 섞여 있으면 커밋하기 전에 물어본다.
- `git log origin/main..HEAD --oneline`로 이번 브랜치의 커밋을 본다. 커밋 메시지가 `타입: 내용`(한국어) 형식이 아니면 알린다. 아직 푸시하지 않은 커밋만 고칠 수 있고, 이미 푸시한 커밋은 고치지 않는다.

## 2. 검사

- 화면이나 동작을 바꾼 작업이면 먼저 verify-in-simulator 스킬로 시뮬레이터에서 직접 확인한다. 확인 없이 PR을 올리지 않는다.
- `npm test`와 `npm run typecheck`를 돌린다. 하나라도 실패하면 푸시하지 않고 결과를 보고한다.

## 3. main 최신 내용 반영

- `git fetch origin` 후 `git log HEAD..origin/main --oneline`로 main에 새 커밋이 있는지 본다.
- 있으면, 아직 푸시하지 않은 브랜치는 `git rebase origin/main`, 이미 푸시한 브랜치는 `git merge origin/main`으로 반영한 뒤 2를 다시 돌린다.
- 충돌이 나면 직접 풀지 말고 충돌한 파일과 양쪽 내용을 보여 주고 묻는다.

## 4. 푸시

- `git push -u origin <브랜치>`. `--force`는 쓰지 않는다.
- 인증 문제로 실패하면 우회하지 말고, 사용자가 터미널에서 칠 명령을 알려 준다.

## 5. PR 만들기

제목은 대표 커밋과 같은 `타입: 내용` 형식으로 쓴다. 본문은 아래 틀을 채운다.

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
- `gh`가 없으면 본문을 그대로 보여 주고 이 링크를 준다: `https://github.com/wooaeng/jettae/compare/main...<브랜치>?expand=1`

## 6. 보고

PR 링크(또는 위 링크), 테스트 결과, 아이폰에서 확인할 것을 짧게 알린다. PR은 병합하지 않는다.

병합됐다고 들으면 `git checkout main && git pull` 후 `git branch -d <브랜치>`로 로컬 브랜치를 정리한다. 원격 브랜치 삭제는 물어보고 한다.
