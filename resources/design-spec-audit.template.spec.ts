import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

type ViewportSpec = { name: string; width: number; height: number };
type DesignTokens = {
  minFontSizePx?: number;
  minHitTargetPx?: number;
  forbiddenChars?: Array<string | { char: string; reason?: string }>;
  forbiddenCopy?: Array<string | { text: string; reason?: string }>;
  auditBaseUrl?: string;
  auditRoutes?: string[];
  auditHeadingSelectors?: string[];
  auditViewports?: ViewportSpec[];
};

const tokensPath = path.resolve(process.cwd(), "design-tokens.json");
const tokens: DesignTokens = JSON.parse(fs.readFileSync(tokensPath, "utf8"));

const baseUrl = process.env.DESIGN_AUDIT_URL || tokens.auditBaseUrl || "http://127.0.0.1:4173";
const routes = tokens.auditRoutes?.length ? tokens.auditRoutes : ["/"];
const viewports = tokens.auditViewports?.length
  ? tokens.auditViewports
  : [
      { name: "default", width: 393, height: 852 },
      { name: "narrow", width: 320, height: 700 },
    ];
const minFontSizePx = tokens.minFontSizePx ?? 12;
const minHitTargetPx = tokens.minHitTargetPx ?? 44;
const headingSelectors = tokens.auditHeadingSelectors ?? [];

test.describe("Design Spec Runtime Pixel Audit", () => {
  for (const route of routes) {
    for (const vp of viewports) {
      test(`${route} @ ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });

        const report = await page.evaluate(
          ({ minFont, minHit, headings, forbiddenChars, forbiddenCopy }) => {
            const overflowPx = Math.round(
              document.documentElement.scrollWidth - document.documentElement.clientWidth
            );

            const smallTexts: Array<{ text: string; fontSize: number }> = [];
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              const text = (node.textContent || "").trim();
              if (!text) continue;
              const el = node.parentElement;
              if (!el || el.closest("svg, [aria-hidden='true'], .sr-only")) continue;
              const style = getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
                continue;
              }
              const rect = el.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) continue;
              const fontSize = parseFloat(style.fontSize);
              if (fontSize < minFont - 0.1) {
                smallTexts.push({ text: text.slice(0, 24), fontSize });
              }
            }

            const smallTargets: Array<{ label: string; width: number; height: number }> = [];
            const interactives = document.querySelectorAll<HTMLElement>(
              "button, a[href], [role='button'], input:not([type='hidden']), select"
            );
            interactives.forEach((el) => {
              if (el.closest("[aria-hidden='true']")) return;
              const style = getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") {
                return;
              }
              const rect = el.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) return;
              if (rect.width < minHit - 0.5 || rect.height < minHit - 0.5) {
                const label = (el.getAttribute("aria-label") || el.innerText || el.tagName).trim().slice(0, 24);
                smallTargets.push({
                  label,
                  width: Math.round(rect.width),
                  height: Math.round(rect.height),
                });
              }
            });

            const headingOffsets: Array<{ selector: string; paddingTop: string; paddingBottom: string }> = [];
            for (const selector of headings) {
              document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
                const style = getComputedStyle(el);
                if (style.paddingTop !== style.paddingBottom) {
                  headingOffsets.push({
                    selector,
                    paddingTop: style.paddingTop,
                    paddingBottom: style.paddingBottom,
                  });
                }
              });
            }

            const bodyText = document.body.innerText || "";
            const foundForbidden: string[] = [];
            for (const item of forbiddenChars) {
              const ch = typeof item === "string" ? item : item.char;
              if (ch && bodyText.includes(ch)) foundForbidden.push(`char:${ch}`);
            }
            for (const item of forbiddenCopy) {
              const phrase = typeof item === "string" ? item : item.text;
              if (phrase && bodyText.includes(phrase)) foundForbidden.push(`copy:${phrase}`);
            }

            return { overflowPx, smallTexts, smallTargets, headingOffsets, foundForbidden };
          },
          {
            minFont: minFontSizePx,
            minHit: minHitTargetPx,
            headings: headingSelectors,
            forbiddenChars: tokens.forbiddenChars ?? [],
            forbiddenCopy: tokens.forbiddenCopy ?? [],
          }
        );

        expect(report.overflowPx, `Horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(1);
        expect(report.smallTexts, `Visible text smaller than ${minFontSizePx}px`).toEqual([]);
        expect(report.smallTargets, `Interactive targets smaller than ${minHitTargetPx}px`).toEqual([]);
        expect(report.headingOffsets, "Asymmetric padding on section headings").toEqual([]);
        expect(report.foundForbidden, "Forbidden characters or copy rendered on screen").toEqual([]);
      });
    }
  }
});
