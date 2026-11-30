# design-spec-guard

一个适用于 **Antigravity** 与 **Codex** 的跨项目全局 Agent Skill。

## 简介

写完设计规范文档后，人工评审和口头约束往往挡不住后续迭代里的样式漂移——例如顺手补的 `padding-top: 2px`、`margin` 与 `gap` 叠加导致间距翻倍、圆角写成非规范值、漏网禁用标点、窄屏横向溢出、外层浅色主题渗入内层暗色画布等。

`design-spec-guard` 的作用，就是把你项目里的设计规范文档转化为**可自动执行的工程门禁**（机读 Token 契约 + 静态代码扫描 + 构建阻断 + Playwright 实屏像素审计 + 项目级 `AGENTS.md`），让违反规范的改动在构建和测试阶段直接被拦截，实现同类视觉 Bug 永久防复发。

---

## 什么时候可以使用这个 Skill

以下场景都可以直接调用 `design-spec-guard`：

1. **新项目刚定完设计规范时（最推荐）**：在写第一行业务 UI 代码之前安装门禁，从第一天起杜绝规范漂移。
2. **老项目反复出现样式回归时**：遇到间距错位、不对称 `padding`、圆角不统一、字号过小、热区不够、深浅主题串色等问题，希望一次性立住规矩不再复发。
3. **设计规范发生版本升级时**：规范调整了网格步进、圆角体系、禁用文案或适配断点，需要同步刷新代码门禁与像素测试。
4. **Antigravity / Codex 或多人协作同一项目时**：需要把项目唯一权威规范路径、白名单写法和交付前必跑命令固化到 `AGENTS.md`，避免不同会话/不同工具各写一套。
5. **每修复一类新视觉 Bug 后**：把这次踩过的坑追加进校验规则或像素断言，确保以后不再重踩。

---

## 当前都有什么功能

### 1. 机读设计规范契约（`design-tokens.json`）
- 从项目真实的设计规范文档中提取并固化核心约束，避免规范与代码脱节：
  - 间距网格步进（如 `4px` / `8px`）与允许值列表
  - 圆角白名单（如 `0 / 4 / 8 / 12 / 16 / 20 / 24 / 999px`）
  - 最小可见字号下限（如 `12px`）与最小触控热区下限（如 `44px`）
  - 禁用字符（如中点符 `U+00B7`）与禁用占位文案清单
  - 多主题作用域强隔离锁配置（防止外层浅/深壳样式渗入内层暗色画布/设备原型）
  - 运行时审计的页面路由与多档视口（默认覆盖 `393px / 375px / 320px`）

### 2. 零依赖静态代码门禁（`npm run lint:design`）
- 纯 Node.js（ESM）脚本，不依赖第三方 lint 包，接入即可直接运行：
  - 扫描 CSS / SCSS（支持单行与多行声明）中的 `padding*`、`margin*`、`gap` 是否符合步进网格；
  - 扫描 `border-radius` 是否落在白名单内；
  - 扫描前端源码与样式中的禁用字符和禁用文案；
  - 可选校验多主题隔离 CSS 关键声明是否完整；
  - 支持显式光学例外白名单注释（见下方写法），精确放行规范批准的特例，杜绝“一刀切”误伤。

### 3. 构建硬阻断（Build Gate）
- 自动将 `npm run lint:design` 串联进 `package.json` 的 `build` / `build:web` 等生产构建命令（并可接入 Git `pre-commit`），任何设计规范违规都会直接阻断打包。

### 4. Playwright 运行时像素审计（`npm run test:spec`）
- 在真实浏览器中按 `路由 × 多档视口` 自动检测最终渲染像素：
  - 横向溢出检查（`scrollWidth - clientWidth <= 1px`）；
  - 全页可见正文实际渲染字号检查（`>= minFontSizePx`）；
  - 可交互控件有效点击热区检查（`>= minHitTargetPx`）；
  - 指定标题/标签容器不对称 `padding` 检测（精准拦截类似“上 2px 下 0px”的盒模型偏移）；
  - 真实渲染文本中零禁用字符与禁用文案检查；
  - 支持继续扩展项目专属几何断言（如卡片间距、左边缘对齐偏差 `<= 1px`、浅色外壳下深色画布对比度隔离等）。

### 5. 跨工具项目红线生成（`AGENTS.md`）
- 一键生成或追加项目级 `AGENTS.md`，明确唯一权威规范文档路径、布局归父/外观归子铁律、白名单标注语法以及交付前必跑验证命令，Antigravity 与 Codex 均自动读取遵守。

### 6. 三方持续同步（Antigravity + Codex + GitHub）
- 通过软链接让 Antigravity（`~/.gemini/config/skills/design-spec-guard`）与 Codex（`~/.codex/skills/design-spec-guard`）共享同一份仓库目录，零副本漂移；
- 内置 `scripts/install.sh` 一键部署脚本、`post-commit` 自动推送钩子与 `scripts/sync.sh` 一键双向同步脚本。

---

## 使用说明

### 一、安装（新电脑 / 首次部署）

```bash
git clone https://github.com/shengbosun9-rgb/design-spec-guard.git ~/.gemini/config/skills/design-spec-guard
cd ~/.gemini/config/skills/design-spec-guard
./scripts/install.sh
```

执行完成后：
- Antigravity 自动发现 `~/.gemini/config/skills/design-spec-guard`；
- Codex 通过软链接 `~/.codex/skills/design-spec-guard` 自动共享同一目录；
- 本仓库自动启用 `post-commit` 钩子，本地提交后自动推送到 GitHub。

### 二、在具体项目中使用

打开你的目标前端项目后，直接用自然语言召唤本 Skill 即可（Antigravity 与 Codex 写法完全一致）：

- **首次安装防线**：
  > 「用 `design-spec-guard` 给当前项目装上设计规范门禁」
- **按指定规范文档生成门禁**：
  > 「读取 `docs/design-spec.md`，按 `design-spec-guard` 生成本项目的 `design-tokens.json`、静态门禁、像素审计和 `AGENTS.md`」
- **修复视觉 Bug 后追加防复发规则**：
  > 「把刚才修的标题 2px 偏移问题，按 `design-spec-guard` 补进静态门禁和像素审计测试」

### 三、日常验收命令

在已接入防线的项目目录下运行：

```bash
npm run lint:design   # 运行静态规范门禁（秒级反馈）
npm run build         # 触发「静态门禁 + 编译打包」全链路校验
npm run test:spec     # 运行 Playwright 多视口实屏像素审计
```

### 四、合法光学例外的白名单写法

确属设计规范明确批准的光学微调或历史数据兼容代码，必须在**同一行**添加显式标注（否则会被门禁拦截）：

```css
/* CSS / SCSS */
padding: 15px 15px 13px; /* spec-whitelist: §9.2 2x2 小卡紧凑内距 */
```

```ts
// JS / TS
const parts = raw.split(/\s*[\u00B7，,]\s*/); // spec-whitelist: 兼容历史存储格式
```

### 五、更新并同步本 Skill

后续对本 Skill 的规则、说明或模板做了改进后，运行以下命令即可自动提交并与 GitHub 双向同步：

```bash
~/.gemini/config/skills/design-spec-guard/scripts/sync.sh "更新说明（可选）"
```

---

## 仓库目录结构

```text
design-spec-guard/
├── README.md                                   # 简介、适用场景、功能说明与使用手册
├── SKILL.md                                    # Agent Skill 执行流程与维护协议
├── resources/
│   ├── design-tokens.template.json             # 机读规范契约模板
│   ├── lint-design.template.mjs                # 零依赖 Node.js 静态规范门禁模板
│   ├── design-spec-audit.template.spec.ts      # Playwright 运行时像素审计模板
│   └── AGENTS.ui-section.template.md           # 项目级 AGENTS.md 红线模板
└── scripts/
    ├── install.sh                              # 一键安装并软链至 Antigravity + Codex
    └── sync.sh                                 # 一键双向同步至 GitHub 远端
```
