#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CODEX_SKILL_DIR="$HOME/.codex/skills/design-spec-guard"
COMMIT_MSG="${1:-chore(skill): sync design-spec-guard $(date '+%Y-%m-%d %H:%M')}"

cd "$REPO_DIR"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "❌ 当前目录尚未初始化 Git 仓库: $REPO_DIR"
  exit 1
fi

# 1. 确保 Codex 软链指向同一仓库目录
if [ ! -L "$CODEX_SKILL_DIR" ] || [ "$(readlink "$CODEX_SKILL_DIR")" != "$REPO_DIR" ]; then
  "$REPO_DIR/scripts/install.sh"
fi

# 2. 若有本地修改则自动提交
if [ -n "$(git status --porcelain)" ]; then
  git add -A
  git commit --no-verify -m "$COMMIT_MSG"
  echo "✅ 已提交本地改动: $COMMIT_MSG"
else
  echo "ℹ️ 本地无未提交改动"
fi

# 3. 与远端同步（pull --rebase + push）
if ! git remote get-url origin >/dev/null 2>&1; then
  echo "⚠️ 尚未绑定 GitHub 远端 origin，请先运行: git remote add origin <你的仓库URL>"
  exit 1
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
  git pull --rebase origin "$BRANCH"
fi
git push -u origin "$BRANCH"

echo "✅ 已同步至 GitHub 远端 ($(git remote get-url origin) @ $BRANCH)"
