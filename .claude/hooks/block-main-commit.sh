#!/bin/bash
# main 브랜치에서 git commit을 막는다 (exit 2).
input=$(cat)
cmd=$(echo "$input" | /usr/bin/python3 -c 'import sys,json; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)
echo "$cmd" | grep -Eq '(^|[;&|[:space:]])git[[:space:]]+commit' || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
branch=$(git branch --show-current 2>/dev/null)
if [ "$branch" = "main" ]; then
  echo "main 브랜치에서는 커밋할 수 없어요. 새 브랜치를 만들어 작업하세요 (git checkout -b feat/기능명)." >&2
  exit 2
fi
exit 0
