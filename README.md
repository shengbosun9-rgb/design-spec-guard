# design-spec-guard

一个适用于 **Antigravity** 与 **Codex** 的跨项目全局 Skill：将任意前端/原型项目的设计规范文档转化为**可自动执行的工程门禁**，永久防复发间距漂移（如 `padding-top: 2px`、`margin + gap` 叠加）、非法圆角、禁用标点/文案、小字号/小热区、窄屏横向溢出与深浅双主题渗漏。

## 包含内容

```text
design-spec-guard/
├── SKILL.md                                    # Agent Skill 核心工作流说明
├── resources/
│   ├── design-tokens.template.json             # 机读设计规范契约模板
│   ├── lint-design.template.mjs                # 零依赖 Node.js 静态规范门禁模板
│   ├── design-spec-audit.template.spec.ts      # Playwright 运行时 DOM 像素审计模板
│   └── AGENTS.ui-section.template.md           # 项目级 AGENTS.md UI 红线模板
└── scripts/
    ├── install.sh                              # 一键安装并软链至 Antigravity + Codex
    └── sync.sh                                 # 一键双向同步（本地修改 -> commit -> pull --rebase -> push）
```

## 快速安装（新设备复用）

```bash
git clone https://github.com/shengbosun9-rgb/design-spec-guard.git ~/.gemini/config/skills/design-spec-guard
cd ~/.gemini/config/skills/design-spec-guard
./scripts/install.sh
```

执行后：
- Antigravity 自动识别 `~/.gemini/config/skills/design-spec-guard`
- Codex 通过软链接 `~/.codex/skills/design-spec-guard` 共享同一份仓库目录（零副本漂移）
- 自动启用 `post-commit` 钩子：本地每次提交会自动推送至 GitHub 远端

## 使用方式

在任意新建或已有前端项目中定完设计规范后，直接对 Antigravity 或 Codex 说：

> **「用 `design-spec-guard` 给当前项目装上设计规范门禁」**

## 同步更新

更新本 Skill 的规则或模板后，运行：

```bash
~/.gemini/config/skills/design-spec-guard/scripts/sync.sh "更新说明（可选）"
```
