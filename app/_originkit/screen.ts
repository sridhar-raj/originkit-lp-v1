// The preview's screen height (`next dev` in the builder's frame only; instrumentation-client.ts starts it). The builder
// manages this file.
//
// A narrow preview column draws the desktop page scaled down, which makes its frame far taller than any laptop's screen: a
// section as tall as the screen (100svh) stretched, with empty bands. The builder says how tall a screen the page should
// take it for (the frame's name as it loads, { type: "screen", height } after), and the page's vh, svh, lvh, dvh, vmin and
// vmax are worked out from that: in its stylesheets' rules (never their files) as they load and again after every save,
// and in inline styles once React has taken the page over (a style changed before that reads as a mismatch). No height:
// everything as the code has it. window.innerHeight stays the frame's own, and so do (min-height) media queries.

// Strings and url()s are matched first, so a unit inside one is left alone.
const UNIT = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^)]*\)|(?<![\w.#-])([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([sld])?(vh|vmin|vmax)\b/gi;
const MAY_HAVE = /v(?:h|min|max)\b/i;

/** CSS with its screen units worked out for a screen `height` px tall. */
export const heldCss = (css: string, height: number): string =>
  css.replace(UNIT, (found, count: string | undefined, kind: string | undefined, unit: string | undefined) => {
    if (count === undefined || unit === undefined) return found;
    const amount = Number(count);
    const px = `${Number(((amount * height) / 100).toFixed(4))}px`;
    if (unit.toLowerCase() === "vh") return px;
    // Of a negative amount the smaller side is the larger number.
    const smaller = (unit.toLowerCase() === "vmin") === amount >= 0;
    return `${smaller ? "min" : "max"}(${count}${kind ?? ""}vw, ${px})`;
  });

/** What of a declaration block a page's own root (html, body) has: it fills the frame as it is, its custom properties are held. */
const ROOT = /^(?:html|body|:root|:host|:is\(html|:where\(html)(?:\s*,\s*(?:html|body|:root|:host))*\)?$/i;

type Style = Pick<CSSStyleDeclaration, "cssText" | "setProperty" | "getPropertyValue" | "getPropertyPriority" | "length" | "item">;

/** Holds one block of declarations; whether it changed. */
export const holdStyle = (style: Style, height: number, selector = ""): boolean => {
  const before = style.cssText;
  if (!MAY_HAVE.test(before)) return false;
  // What covers the frame (a menu, a dialog) covers all of it.
  if (/(?:^|[;\s])position:\s*fixed/i.test(before)) return false;
  if (ROOT.test(selector.trim())) {
    let changed = false;
    for (let index = 0; index < style.length; index += 1) {
      const name = style.item(index);
      if (!name.startsWith("--")) continue;
      const value = style.getPropertyValue(name);
      const held = heldCss(value, height);
      if (held === value) continue;
      style.setProperty(name, held, style.getPropertyPriority(name));
      changed = true;
    }
    return changed;
  }
  const held = heldCss(before, height);
  if (held === before) return false;
  style.cssText = held;
  return true;
};

const INLINE = '[style*="vh"],[style*="vmin"],[style*="vmax"]';
const NAME = /^originkit-screen=(\d{2,5})$/;
// Inline styles wait this long after the page's React is there: sections hydrate a moment after the bridge.
const HYDRATE_MS = 300;

/** Starts it. `native`: the browser's own timers (the page's motion gate holds the page's). */
export const startScreen = (native: { readonly setInterval: typeof setInterval; readonly setTimeout: typeof setTimeout }) => {
  let height = Number(NAME.exec(window.name)?.[1] ?? 0);
  let hydrated = false;
  // What each block said before, to put back.
  const was = new Map<CSSStyleDeclaration, string>();
  const read = new WeakMap<CSSStyleSheet, number>();

  const hold = (style: CSSStyleDeclaration, selector?: string) => {
    const before = style.cssText;
    if (holdStyle(style, height, selector) && !was.has(style)) was.set(style, before);
  };
  const walk = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if ("style" in rule && rule.style instanceof CSSStyleDeclaration) hold(rule.style, rule instanceof CSSStyleRule ? rule.selectorText : undefined);
      if (rule instanceof CSSImportRule && rule.styleSheet !== null) sheet(rule.styleSheet);
      else if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) walk(rule.cssRules);
    }
  };
  const sheet = (each: CSSStyleSheet) => {
    try {
      const { cssRules } = each;
      // Read already, with nothing added since.
      if (read.get(each) === cssRules.length) return;
      walk(cssRules);
      read.set(each, cssRules.length);
    } catch {
      // Another site's stylesheet (a font's): it can't be read, and has none of the page's own layout.
    }
  };
  const sheets = () => {
    if (height === 0) return;
    for (const each of document.styleSheets) sheet(each);
  };
  const inline = () => {
    if (height === 0 || !hydrated) return;
    for (const element of document.querySelectorAll<HTMLElement>(INLINE)) hold(element.style);
  };
  const release = () => {
    for (const [style, before] of was) if (style.cssText !== before) style.cssText = before;
    was.clear();
  };

  const set = (next: number) => {
    if (next === height) return;
    release();
    height = next;
    // Every sheet is read again, at the new height.
    for (const each of document.styleSheets) read.delete(each);
    sheets();
    inline();
  };

  window.addEventListener("message", (event) => {
    const data: unknown = event.data;
    if (event.source !== window.parent || typeof data !== "object" || data === null) return;
    if (!("source" in data) || data.source !== "originkit-builder" || !("type" in data) || data.type !== "screen") return;
    const asked = "height" in data ? data.height : null;
    set(typeof asked === "number" && asked >= 10 && asked < 100_000 ? Math.round(asked) : 0);
  });
  window.addEventListener("originkit-hydrated", () =>
    native.setTimeout(() => {
      hydrated = true;
      inline();
    }, HYDRATE_MS),
  );
  // A stylesheet that came or was swapped (a save): a <style> is there at once, a <link> once it has loaded.
  new MutationObserver(sheets).observe(document.head, { childList: true, subtree: true, characterData: true });
  document.addEventListener("load", (event) => event.target instanceof HTMLLinkElement && sheets(), true);
  // Rules added in place, and inline styles written since.
  native.setInterval(() => {
    if (document.hidden) return;
    sheets();
    inline();
    // Elements that left the page: nothing of theirs to put back.
    for (const style of was.keys()) if (style.parentRule === null && was.size > 500) was.delete(style);
  }, 1000);
  sheets();
};
