#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGY_SKILL_DIR="$HOME/.gemini/config/skills/design-spec-guard"
CODEX_SKILL_DIR="$HOME/.codex/skills/design-spec-guard"

link_skill() {
  local target="$1"
  mkdir -p "$(dirname "$target")"
  if [ "$target" = "$REPO_DIR" ]; then
    return 0
  fi
  if [ -L "$target" ]; then
    local current
    current="$(readlink "$target")"
    if [ "$current" = "$REPO_DIR" ]; then
      echo "✅ 已软链: $target -> $REPO_DIR"
      return 0
    fi
    rm -f "$target"
  elif [ -e "$target" ]; then
    rm -rf "$target"
  fi
  ln -s "$REPO_DIR" "$target"
  echo "✅ 创建软链: $target -> $REPO_DIR"
}

link_skill "$AGY_SKILL_DIR"
link_skill "$CODEX_SKILL_DIR"

# 安装 post-commit 自动推送钩子（仅当配置了 origin 时触发，离线不阻塞提交）
if [ -d "$REPO_DIR/.git/hooks" ]; then
  HOOK="$REPO_DIR/.git/hooks/post-commit"
  cat <<'EOF' > "$HOOK"
#!/usr/bin/env bash
if git remote get-url origin >/dev/null 2>&1; then
  branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo main)"
  git push origin "$branch" >/dev/null 2>&1 &
fi
EOF
  chmod +x "$HOOK"
  echo "✅ 已启用 post-commit 自动同步推送钩子"
fi

echo "✅ design-spec-guard 安装完成（Antigravity & Codex 共享单一真相源：${REPO_DIR}）"
