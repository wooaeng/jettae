#!/bin/bash
# 파일을 고친 뒤 타입 검사를 돌려, 오류가 있으면 Claude에게 전달한다 (exit 2).
input=$(cat)
file=$(echo "$input" | /usr/bin/python3 -c 'import sys,json; print(json.load(sys.stdin).get("tool_input",{}).get("file_path",""))' 2>/dev/null)
case "$file" in
  *.ts|*.tsx) ;;
  *) exit 0 ;;
esac
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -d node_modules ] || exit 0
out=$(npm run typecheck 2>&1)
if [ $? -ne 0 ]; then
  echo "타입 검사 오류:" >&2
  echo "$out" | tail -30 >&2
  exit 2
fi
exit 0
