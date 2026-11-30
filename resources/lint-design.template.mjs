import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const tokensPath = path.join(root, "design-tokens.json");

if (!fs.existsSync(tokensPath)) {
  console.error("❌ 缺少 design-tokens.json，请先依据设计规范生成项目契约文件。");
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(tokensPath, "utf8"));
const whitelistTag = config.whitelistTag || "spec-whitelist";
const spacingGridPx = Number(config.spacingGridPx ?? 4);
const allowedSpacing = new Set((config.allowedSpacingPx ?? []).map(Number));
const allowedRadius = new Set((config.allowedRadiusPx ?? []).map(Number));
const ignoreFiles = new Set((config.ignoreFiles ?? []).map((p) => path.normalize(p)));

const SOURCE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".vue", ".svelte", ".css", ".scss", ".html"]);
const CSS_EXTS = new Set([".css", ".scss"]);
const SKIP_DIRS = new Set(["node_modules", "dist", "build", ".next", ".nuxt", ".git", "coverage"]);

const violations = [];

function walk(entryPath, extSet) {
  const full = path.resolve(root, entryPath);
  if (!fs.existsSync(full)) return [];
  const stat = fs.statSync(full);
  if (stat.isFile()) {
    const rel = path.normalize(path.relative(root, full));
    return !ignoreFiles.has(rel) && extSet.has(path.extname(full)) ? [full] : [];
  }
  const files = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const child = path.join(full, entry.name);
    const rel = path.normalize(path.relative(root, child));
    if (ignoreFiles.has(rel)) continue;
    if (entry.isDirectory()) {
      files.push(...walk(child, extSet));
    } else if (extSet.has(path.extname(entry.name))) {
      files.push(child);
    }
  }
  return files;
}

function addViolation(file, line, rule, detail) {
  violations.push({
    file: path.relative(root, file),
    line,
    rule,
    detail,
  });
}

function isAllowedSpacingPx(px) {
  const abs = Math.abs(px);
  if (allowedSpacing.size > 0 && allowedSpacing.has(abs)) return true;
  if (spacingGridPx > 0 && abs % spacingGridPx === 0) return true;
  return false;
}

// 1. 扫描禁用字符与禁用文案
const sourceFiles = new Set();
for (const p of config.sourcePaths ?? ["src"]) {
  for (const f of walk(p, SOURCE_EXTS)) sourceFiles.add(f);
}

const forbiddenChars = config.forbiddenChars ?? [];
const forbiddenCopy = config.forbiddenCopy ?? [];

for (const file of sourceFiles) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((lineText, idx) => {
    if (lineText.includes(whitelistTag)) return;
    for (const item of forbiddenChars) {
      const ch = typeof item === "string" ? item : item.char;
      const reason = typeof item === "string" ? `禁用字符 "${ch}"` : item.reason;
      if (ch && lineText.includes(ch)) {
        addViolation(file, idx + 1, "forbidden-char", `${reason} -> ${lineText.trim()}`);
      }
    }
    for (const item of forbiddenCopy) {
      const phrase = typeof item === "string" ? item : item.text;
      const reason = typeof item === "string" ? `禁用文案 "${phrase}"` : item.reason;
      if (phrase && lineText.includes(phrase)) {
        addViolation(file, idx + 1, "forbidden-copy", `${reason} -> ${lineText.trim()}`);
      }
    }
  });
}

// 2. 扫描 CSS 间距步进与圆角白名单
const cssFiles = new Set();
for (const p of config.cssPaths ?? ["src"]) {
  for (const f of walk(p, CSS_EXTS)) cssFiles.add(f);
}

const spacingPropRe = /(?:^|[;{\s])(padding(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|margin(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|(?:row-|column-)?gap)\s*:\s*([^;{}]+)/g;
const radiusPropRe = /(?:^|[;{\s])border(?:-(?:top|bottom)-(?:left|right))?-radius\s*:\s*([^;{}]+)/g;
const pxValueRe = /(-?\d+(?:\.\d+)?)px\b/g;

for (const file of cssFiles) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((lineText, idx) => {
    if (lineText.includes(whitelistTag)) return;
    const cleaned = lineText.replace(/\/\*.*?\*\//g, "");

    for (const spacingMatch of cleaned.matchAll(spacingPropRe)) {
      const [, prop, rawVal] = spacingMatch;
      const valWithoutCalc = rawVal.replace(/calc\([^)]*\)/g, "").replace(/var\([^)]*\)/g, "");
      for (const m of valWithoutCalc.matchAll(pxValueRe)) {
        const px = Number(m[1]);
        if (!isAllowedSpacingPx(px)) {
          addViolation(
            file,
            idx + 1,
            "spacing-grid",
            `${prop}: ${px}px 不符合 ${spacingGridPx}px 步进网格（如需光学例外请同行标注 /* ${whitelistTag}: 原因 */）`
          );
        }
      }
    }

    if (allowedRadius.size > 0) {
      for (const radiusMatch of cleaned.matchAll(radiusPropRe)) {
        const [, rawVal] = radiusMatch;
        const valWithoutVar = rawVal.replace(/var\([^)]*\)/g, "");
        for (const m of valWithoutVar.matchAll(pxValueRe)) {
          const px = Number(m[1]);
          if (!allowedRadius.has(px)) {
            addViolation(
              file,
              idx + 1,
              "border-radius",
              `border-radius: ${px}px 不在白名单 [${[...allowedRadius].join(", ")}] 内（如需例外请同行标注 /* ${whitelistTag}: 原因 */）`
            );
          }
        }
      }
    }
  });
}

// 3. 可选：多主题作用域强隔离锁检查
if (config.isolatedThemeScope?.enabled && config.isolatedThemeScope.cssFile) {
  const targetCss = path.resolve(root, config.isolatedThemeScope.cssFile);
  if (!fs.existsSync(targetCss)) {
    addViolation(targetCss, 1, "theme-isolation", "缺少配置的主题隔离 CSS 文件");
  } else {
    const cssText = fs.readFileSync(targetCss, "utf8");
    for (const snippet of config.isolatedThemeScope.requiredSnippets ?? []) {
      if (!cssText.includes(snippet)) {
        addViolation(targetCss, 1, "theme-isolation", `缺少必需的主题隔离声明: ${snippet}`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`\n❌ 设计规范静态门禁拦截到 ${violations.length} 处违规：\n`);
  for (const v of violations) {
    console.error(`  - [${v.rule}] ${v.file}:${v.line}\n    ${v.detail}`);
  }
  console.error("\n请修复上述违规，或对设计规范明确批准的光学例外添加显式白名单注释。\n");
  process.exit(1);
}

console.log(
  `✅ 设计规范静态门禁通过（0 违规 | 扫描源文件 ${sourceFiles.size} 个 / 样式文件 ${cssFiles.size} 个）`
);
