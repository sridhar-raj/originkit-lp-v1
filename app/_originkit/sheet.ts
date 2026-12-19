// OriginKit Builder's drawing of a first build's page while Claude writes it (docs/agents/builds.md "The page as it's
// written"), in the build's copy: the Canvas's drawing sheet (apps/web/src/canvas/Sheet.tsx draws the same over a design
// being made; the owner's pick of 11 Dec 2026, the playground's "Plotted + Canvas"). App-owned, never exported.
//
// The page starts under a dark drawing sheet, a grid on it and the plotter's head idling while Claude plans and writes.
// Each section, as it renders, is held out of sight and, in turn, plotted on the sheet (words as hatched bars, pictures
// as crossed plates, boxes dashed, each with its kind's label); then each part is measured as the Canvas measures one
// (guides to the page's edges, its outline drawn in, square handles, its size) and the sheet rolls back behind its line
// to just past it, the part rising onto the page it leaves. A picture still loading keeps a plate until it has. When the
// build ends the sheet rolls off the rest of the page. While the design is reviewed, the measure walks the sections in
// turn. A small line says what Claude does now, then Ready. Nothing of the page's own code or markup is changed: its parts
// are held with animations and a stylesheet.
//
// Everything drawn is under one element marked data-originkit-overlay, which the motion gate leaves running. Sizes said
// "on screen" are divided by the frame's scale (`u`), so lines and labels keep their size however small the frame is.

import type { BuildClock, BuildStatus } from "./build";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const SVG = "http://www.w3.org/2000/svg";
/** The sheet's edge moves to a part over this; its last move, off the page, over the longer one. */
const MOVE_MS = 420;
const LAST_MOVE_MS = 600;
/** A mark's outline drawing in; the beat between plotting a section and measuring it. */
const PLOT_MS = 340;
const BEAT_MS = 150;
/** From a part's measure until it's all there: its lead while the outline draws, then its own rise. */
const LEAD_MS = 240;
const PART_MS = 420;
const SETTLE_MS = 700;
/** Room the edge leaves under a part (page px), so the part rising 10px into place never shows under the sheet. */
const CLEAR = 14;
const MAX_PARTS = 40;
const ARRIVAL_WAIT_MS = 12_000;
/** A founder who scrolled this recently isn't scrolled to the drawing. */
const OWN_SCROLL_MS = 4000;
/** How long the review's measure stays on each section. */
const REVIEW_MS = 2200;
const GRID = 32;
const DRAWN_WHOLE = "img,svg,video,canvas,button,input,textarea,select,iframe";
const PICTURES = "img,picture,video,canvas";

/** Plotting n parts: one every this many ms, all of them in under a second. Shared with the bridge's Canvas drawing. */
export const plotEvery = (count: number) => Math.min(40, 900 / Math.max(1, count));
/** How long the plotting of n parts takes before the measuring starts. */
export const plotLead = (count: number) => Math.round(plotEvery(count) * Math.max(0, count - 1) + PLOT_MS + BEAT_MS);

// The app's greys (packages/ui theme.css `home-0`, `home-line-2`, the Tooltip's `home-2` / `home-fg-1` / `home-line-3`): the
// sheet is the builder's, drawn over the founder's colours, so it brings its own.
const STYLE = `
[data-originkit-build]{all:initial;position:absolute;left:0;top:0;width:100%;height:0;z-index:2147483640;pointer-events:none;display:block}
[data-originkit-build] *{box-sizing:border-box}
:root:has([data-originkit-build=build]) [data-originkit-empty]{visibility:hidden}
[data-originkit-build] svg{position:absolute;left:0;top:0;width:100%;overflow:visible;display:block}
[data-originkit-build] .os-sheet{transition:clip-path ${MOVE_MS}ms ${EASE}}
[data-originkit-build] .os-ground{fill:#131314}
[data-originkit-build] .os-grid{fill:none;stroke:#303032}
[data-originkit-build] .os-hatch{stroke:rgb(255 255 255/.16)}
[data-originkit-build] .os-line{fill:none;stroke:rgb(255 255 255/.42)}
[data-originkit-build] .os-ahead{fill:none;stroke:rgb(255 255 255/.16)}
[data-originkit-build] .os-cross{fill:none;stroke:rgb(255 255 255/.2)}
[data-originkit-build] .os-label{fill:rgb(255 255 255/.5);font-family:"JetBrains Mono","SF Mono",Menlo,ui-monospace,monospace;letter-spacing:.08em}
[data-originkit-build] .os-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:os-draw ${PLOT_MS}ms ${EASE} var(--at,0ms) forwards}
[data-originkit-build] .os-fill{animation:os-in 240ms ease-out var(--at,0ms) both}
[data-originkit-build] .os-guide{fill:none;stroke:rgb(255 255 255/.22)}
[data-originkit-build] .os-handle{fill:#131314;stroke:rgb(255 255 255/.6)}
[data-originkit-build] .os-head{transition:opacity 200ms ease-out}
[data-originkit-build] .os-measure-guide{fill:none;stroke:rgb(138 140 144/.55)}
[data-originkit-build] .os-measure-line{fill:none;stroke:#ebebeb;stroke-dasharray:1;stroke-dashoffset:1;animation:os-draw 240ms ${EASE} forwards}
[data-originkit-build] .os-measure-handle{fill:#131314;stroke:#ebebeb}
[data-originkit-build] .os-chip{fill:#242426}
[data-originkit-build] .os-size{fill:#ebebeb;font-family:"JetBrains Mono","SF Mono",Menlo,ui-monospace,monospace}
[data-originkit-build] .os-edge{position:absolute;left:0;width:100%;top:0;background:rgb(255 255 255/.7);box-shadow:0 0 10px 1px rgb(255 255 255/.25);opacity:0;transition:transform ${MOVE_MS}ms ${EASE},opacity 200ms ease-out}
[data-originkit-build] .os-plate{position:absolute;overflow:hidden;border:1px solid rgb(138 140 144/.6);background:linear-gradient(to top right,transparent calc(50% - .5px),rgb(138 140 144/.45) calc(50% - .5px) calc(50% + .5px),transparent calc(50% + .5px)),linear-gradient(to top left,transparent calc(50% - .5px),rgb(138 140 144/.45) calc(50% - .5px) calc(50% + .5px),transparent calc(50% + .5px)),rgb(138 140 144/.07);transition:opacity 240ms ease-out}
[data-originkit-build] .os-plate::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,rgb(138 140 144/.22) 50%,transparent 65%) 0 0/220% 100% no-repeat;animation:os-sweep 1.4s linear infinite}
[data-originkit-build] .os-says{position:fixed;left:50%;display:flex;align-items:center;white-space:nowrap;background:#242426;color:#ebebeb;font-family:InterVariable,Inter,-apple-system,system-ui,sans-serif;font-weight:500;letter-spacing:-.15px;transition:opacity 200ms ease-out}
[data-originkit-build] .os-dot{flex:none;border-radius:50%;background:#ffad2f}
[data-originkit-build] .os-done .os-dot{background:#5cc98a}
@keyframes os-draw{to{stroke-dashoffset:0}}
@keyframes os-in{from{opacity:0}}
@keyframes os-sweep{from{background-position:120% 0}to{background-position:-120% 0}}
`;

type Box = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
type Kind = "title" | "heading" | "copy" | "note" | "nav" | "button" | "link" | "picture" | "icon" | "box";
type Part = { readonly element: Element; readonly kind: Kind; readonly label: string | undefined; readonly box: Box; readonly ink: Box | undefined };

const styleOf = (element: Element) => window.getComputedStyle(element);
const hasWords = (element: Element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "");
const isWords = (kind: Kind) => kind === "title" || kind === "heading" || kind === "copy" || kind === "note" || kind === "nav" || kind === "link";
/** A rect in the page's own px, from its top left. */
const onPage = (rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number }): Box => ({
  x: rect.left + window.scrollX,
  y: rect.top + window.scrollY,
  w: rect.width,
  h: rect.height,
});
const union = (boxes: ReadonlyArray<Box>): Box | undefined => {
  if (boxes.length === 0) return undefined;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return { x, y, w: Math.max(...boxes.map((box) => box.x + box.w)) - x, h: Math.max(...boxes.map((box) => box.y + box.h)) - y };
};

/** All of an element's words' ink: each line as the band of its letters (a skeleton's bar, not the line box). */
const inkOf = (element: Element): Box | undefined => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const rows: Array<{ x: number; y: number; right: number; h: number }> = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if ((node.textContent ?? "").trim() === "") continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.width < 1 || rect.height < 1) continue;
      const row = rows.find((each) => Math.abs(each.y - rect.top) < rect.height / 2);
      if (row === undefined) rows.push({ x: rect.left, y: rect.top, right: rect.right, h: rect.height });
      else {
        row.x = Math.min(row.x, rect.left);
        row.right = Math.max(row.right, rect.right);
      }
    }
  }
  return union(rows.map((row) => onPage({ left: row.x, top: row.y + row.h * 0.22, width: row.right - row.x, height: row.h * 0.56 })));
};

const kindOf = (element: Element, box: Box): Kind => {
  const style = styleOf(element);
  if (element.matches(PICTURES) || style.backgroundImage.includes("url(")) return box.w < 40 || box.h < 24 ? "icon" : "picture";
  if (element.matches("svg")) return "icon";
  if (element.matches("a, button") && element.closest("nav, header") !== null) return "nav";
  if (element.matches("button, [role=button]") || (element.matches("a") && style.backgroundColor !== "rgba(0, 0, 0, 0)")) return "button";
  if (element.matches("a")) return "link";
  if (element.matches("h1")) return "title";
  if (element.matches("h2, h3, h4, h5, h6")) return "heading";
  if (hasWords(element)) return element.matches("figcaption, small") || Number.parseFloat(style.fontSize) < 13 ? "note" : "copy";
  return "box";
};

/** A section's visible parts, top down: pictures, controls and words whole; painted boxes, then what's inside them. */
const partsOf = (section: Element): ReadonlyArray<Part> => {
  const all = section.getBoundingClientRect();
  const found: Array<Omit<Part, "label">> = [];
  const walk = (element: Element) => {
    if (found.length >= MAX_PARTS || element.tagName === "STYLE" || element.tagName === "SCRIPT" || element.closest("[data-originkit-overlay]") !== null) return;
    const style = styleOf(element);
    if (style.display === "none" || style.visibility === "hidden") return;
    const whole = hasWords(element) || element.matches(DRAWN_WHOLE);
    const painted = style.backgroundImage !== "none" || style.backgroundColor !== "rgba(0, 0, 0, 0)" || Number.parseFloat(style.borderTopWidth) > 0;
    const rect = element.getBoundingClientRect();
    // A box the section's own size is its ground: it shows with the section.
    if ((whole || (painted && rect.width * rect.height < all.width * all.height * 0.9)) && rect.width > 2 && rect.height > 2) {
      const box = onPage(rect);
      const kind = kindOf(element, box);
      found.push({ element, kind, box, ink: isWords(kind) ? inkOf(element) : undefined });
    }
    if (!whole) for (const child of element.children) walk(child);
  };
  for (const child of section.children) walk(child);
  // Labels as the Canvas's: the kind, numbered where there's more than one.
  const counts = new Map<Kind, number>();
  for (const part of found) counts.set(part.kind, (counts.get(part.kind) ?? 0) + 1);
  const seen = new Map<Kind, number>();
  return found.map((part) => {
    if (part.kind === "box") return { ...part, label: undefined };
    const nth = (seen.get(part.kind) ?? 0) + 1;
    seen.set(part.kind, nth);
    return { ...part, label: ((counts.get(part.kind) ?? 0) > 1 ? `${part.kind} ${String(nth).padStart(2, "0")}` : part.kind).toUpperCase() };
  });
};

const node = <K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>, className?: string) => {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (className !== undefined) element.setAttribute("class", className);
  return element;
};
const outline = (box: Box) => `M ${box.x} ${box.y} H ${box.x + box.w} V ${box.y + box.h} H ${box.x} Z`;

const sectionById = (id: string) => document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`);
const inSight = (element: Element) => {
  const r = element.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight;
};

/** A first build: the page drawn on the sheet, section by section as each arrives. */
export const makeSheetBuildPlayer = (clock: BuildClock) => {
  let stopped = false;
  let ended = false;
  let finished = false;
  let reviewing = false;
  /** The frame's scale, and one px on screen in the page's px. */
  let scale = 1;
  let u = 1;
  let ownScrollAt = 0;
  const noteScroll = () => (ownScrollAt = Date.now());
  window.addEventListener("wheel", noteScroll, { passive: true });
  window.addEventListener("touchmove", noteScroll, { passive: true });
  window.addEventListener("keydown", noteScroll);
  const wait = (ms: number) => new Promise<void>((resolve) => clock.later(resolve, ms));
  const following = () => Date.now() - ownScrollAt > OWN_SCROLL_MS;
  const isStopped = () => stopped;

  const root = document.createElement("div");
  root.setAttribute("data-originkit-overlay", "");
  root.setAttribute("data-originkit-build", "build");
  root.setAttribute("aria-hidden", "true");
  const style = document.createElement("style");
  style.textContent = STYLE;
  // Sections waiting their turn, out of sight whole.
  const holds = document.createElement("style");
  const sheet = node("svg", {}, "os-sheet");
  const defs = node("defs", {});
  const ground = node("rect", { width: "100%", height: "100%" }, "os-ground");
  const grid = node("rect", { width: "100%", height: "100%", fill: "url(#os-grid)" });
  const marks = node("g", {});
  const head = node("g", {}, "os-head");
  const headX = node("line", { x1: 0, y1: 0, x2: 0, y2: 0 }, "os-guide");
  const headY = node("line", { x1: 0, y1: 0, x2: 0, y2: 0 }, "os-guide");
  const handle = node("rect", {}, "os-handle");
  head.append(headX, headY, handle);
  sheet.append(defs, ground, grid, marks, head);
  const measure = node("svg", {});
  const plates = document.createElement("div");
  const edgeLine = document.createElement("div");
  edgeLine.className = "os-edge";
  const says = document.createElement("div");
  says.className = "os-says";
  const dot = document.createElement("span");
  dot.className = "os-dot";
  const words = document.createElement("span");
  says.append(dot, words);
  root.append(style, holds, sheet, plates, measure, edgeLine, says);
  document.body.append(root);
  const blink = dot.animate([{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }], { duration: 1200, iterations: Number.POSITIVE_INFINITY });

  /** Sizes on screen, in the page's px (the frame is drawn scaled). */
  const sized = () => {
    defs.innerHTML = "";
    const cell = node("pattern", { id: "os-grid", width: GRID, height: GRID, patternUnits: "userSpaceOnUse" });
    cell.append(node("path", { d: `M ${GRID} 0 H 0 V ${GRID}`, "stroke-width": u }, "os-grid"));
    const hatch = node("pattern", { id: "os-hatch", width: 5 * u, height: 5 * u, patternUnits: "userSpaceOnUse", patternTransform: "rotate(-45)" });
    hatch.append(node("line", { x1: 0, y1: 0, x2: 0, y2: 5 * u, "stroke-width": u }, "os-hatch"));
    defs.append(cell, hatch);
    for (const line of [headX, headY]) {
      line.setAttribute("stroke-width", String(u));
      line.setAttribute("stroke-dasharray", `${3 * u} ${3 * u}`);
    }
    handle.setAttribute("width", String(7 * u));
    handle.setAttribute("height", String(7 * u));
    handle.setAttribute("stroke-width", String(u));
    edgeLine.style.height = `${u}px`;
    Object.assign(says.style, {
      bottom: `${20 * u}px`,
      transform: `translateX(-50%)`,
      gap: `${6 * u}px`,
      height: `${26 * u}px`,
      padding: `0 ${10 * u}px`,
      borderRadius: `${10 * u}px`,
      fontSize: `${12 * u}px`,
      lineHeight: `${16 * u}px`,
      boxShadow: `inset 0 0 0 ${u}px #404041, 0 ${8 * u}px ${20 * u}px rgb(0 0 0/.4)`,
    });
    dot.style.width = dot.style.height = `${6 * u}px`;
  };
  sized();
  const say = (text: string) => {
    words.textContent = text;
  };

  // ---- the sheet's size and edge, kept each frame: the page's sections grow as their pictures and fonts come ----
  /** The edge: page px from the top, as an offset from a section's top (it moves with the section), or the page's. */
  let edge: { readonly section: Element | null; readonly dy: number } = { section: null, dy: 0 };
  let height = 0;
  let edgeY = 0;
  let shownClip = "";
  const pageHeight = () => {
    let low = window.innerHeight;
    for (const child of document.body.children) {
      if (child === root) continue;
      low = Math.max(low, child.getBoundingClientRect().bottom + window.scrollY);
    }
    return Math.ceil(low);
  };
  const edgeNow = () => (edge.section === null || !edge.section.isConnected ? edge.dy : edge.section.getBoundingClientRect().top + window.scrollY + edge.dy);
  let frameId = 0;
  const started = performance.now();
  let idle = true;
  const tick = (now: number) => {
    if (stopped) return;
    frameId = clock.frame(tick);
    const tall = pageHeight();
    if (tall !== height) {
      height = tall;
      sheet.style.height = measure.style.height = `${tall}px`;
    }
    edgeY = Math.min(height, Math.max(0, edgeNow()));
    const clip = `inset(${edgeY}px 0 0 0)`;
    if (clip !== shownClip) {
      shownClip = clip;
      sheet.style.clipPath = clip;
      edgeLine.style.transform = `translateY(${edgeY}px)`;
    }
    // The plotter's head, idling over the sheet in sight while there's nothing to plot.
    const top = Math.max(edgeY, window.scrollY) + 40 * u;
    const bottom = window.scrollY + window.innerHeight - 80 * u;
    const width = document.documentElement.clientWidth;
    const show = idle && !ended && bottom - top > 60 * u;
    head.style.opacity = show ? "1" : "0";
    if (!show) return;
    const t = (now - started) / 1000;
    const wave = (period: number) => Math.abs(((t / period) % 2) - 1);
    const x = width * (0.14 + 0.72 * wave(7));
    const y = top + (bottom - top) * wave(4.6);
    headX.setAttribute("x1", "0");
    headX.setAttribute("x2", String(width));
    headX.setAttribute("y1", String(y));
    headX.setAttribute("y2", String(y));
    headY.setAttribute("x1", String(x));
    headY.setAttribute("x2", String(x));
    headY.setAttribute("y1", String(Math.max(edgeY, window.scrollY)));
    headY.setAttribute("y2", String(window.scrollY + window.innerHeight));
    handle.setAttribute("x", String(x - 3.5 * u));
    handle.setAttribute("y", String(y - 3.5 * u));
  };
  frameId = clock.frame(tick);

  let lineTimer = 0;
  /** The edge to a new place (it only goes down while a section is drawn), its line showing while it moves. */
  const moveEdge = (to: { readonly section: Element | null; readonly dy: number }, ms = MOVE_MS) => {
    sheet.style.transitionDuration = `${ms}ms`;
    edgeLine.style.transitionDuration = `${ms}ms, 200ms`;
    edge = to;
    edgeLine.style.opacity = "1";
    clock.cancelLater(lineTimer);
    lineTimer = clock.later(() => (edgeLine.style.opacity = "0"), ms + 400);
  };
  /** The edge just past `y` (page px) in `section`, never higher than it is. */
  const edgeTo = (section: Element, y: number) => {
    const top = section.getBoundingClientRect().top + window.scrollY;
    if (y <= edgeNow() + 1) return;
    moveEdge({ section, dy: y - top });
  };

  // ---- the measure: the Canvas's outline of one part, guides to the page's edges, handles and its size ----
  const measureOf = (box: Box, within: Box) => {
    measure.innerHTML = "";
    const width = document.documentElement.clientWidth;
    const lines = `M 0 ${box.y} H ${width} M 0 ${box.y + box.h} H ${width} M ${box.x} ${within.y} V ${within.y + within.h} M ${box.x + box.w} ${within.y} V ${within.y + within.h}`;
    measure.append(node("path", { d: lines, "stroke-width": u, "stroke-dasharray": `${2 * u} ${3 * u}` }, "os-measure-guide"));
    measure.append(node("path", { d: outline(box), pathLength: 1, "stroke-width": u }, "os-measure-line"));
    for (const [x, y] of [
      [box.x, box.y],
      [box.x + box.w, box.y],
      [box.x, box.y + box.h],
      [box.x + box.w, box.y + box.h],
    ] as const) {
      measure.append(node("rect", { x: x - 3.5 * u, y: y - 3.5 * u, width: 7 * u, height: 7 * u, "stroke-width": u }, "os-measure-handle"));
    }
    const size = `${Math.round(box.w)} × ${Math.round(box.h)}`;
    const chipW = (size.length * 6.2 + 8) * u;
    const chipX = Math.min(Math.max(box.x + box.w - chipW, 0), Math.max(0, width - chipW));
    const chipY = box.y + box.h + 4 * u;
    measure.append(node("rect", { x: chipX, y: chipY, width: chipW, height: 14 * u, rx: 3 * u }, "os-chip"));
    const text = node("text", { x: chipX + 4 * u, y: chipY + 10.5 * u, "font-size": 10 * u }, "os-size");
    text.textContent = size;
    measure.append(text);
  };

  // ---- the parts on the page: held until the measure reaches them, then risen into place ----
  const heldParts = new Map<Element, Animation>();
  const holdPart = (element: Element) => {
    if (!heldParts.has(element)) heldParts.set(element, element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" }));
  };
  const reveal = (part: Part) => {
    heldParts.get(part.element)?.cancel();
    heldParts.delete(part.element);
    const picture = part.element instanceof HTMLImageElement ? part.element : null;
    if (picture !== null && !(picture.complete && picture.naturalWidth > 0)) {
      // Still loading: a plate stands in until it has, then it fades in.
      const plate = document.createElement("div");
      plate.className = "os-plate";
      Object.assign(plate.style, { left: `${part.box.x}px`, top: `${part.box.y}px`, width: `${part.box.w}px`, height: `${part.box.h}px` });
      plates.append(plate);
      const hidden = picture.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" });
      const loaded = () => {
        hidden.cancel();
        picture.animate([{ opacity: 0 }, { opacity: 1 }], { duration: PART_MS, easing: EASE });
        plate.style.opacity = "0";
        clock.later(() => plate.remove(), 300);
      };
      picture.addEventListener("load", loaded, { once: true });
      picture.addEventListener("error", loaded, { once: true });
      return;
    }
    const frames: Keyframe[] = part.kind === "picture" ? [{ opacity: 0, offset: 0 }] : [{ opacity: 0, translate: "0 10px", filter: "blur(4px)", offset: 0 }];
    part.element.animate(frames, { duration: PART_MS, delay: LEAD_MS, easing: EASE, fill: "backwards" });
  };

  // ---- plotting a section's parts on the sheet ----
  const plot = (parts: ReadonlyArray<Part>) => {
    const every = plotEvery(parts.length);
    const group = node("g", {});
    // Each mark from its moment (`--at`): its outline first, then its hatch or cross, then its label.
    const timed = <E extends SVGElement>(element: E, ms: number) => {
      element.setAttribute("style", `--at:${Math.round(ms)}ms`);
      group.append(element);
    };
    parts.forEach((part, index) => {
      const at = index * every;
      const { x, y, w, h } = isWords(part.kind) && part.ink !== undefined ? part.ink : part.box;
      if (part.kind === "picture") timed(node("path", { d: `M ${x} ${y} L ${x + w} ${y + h} M ${x + w} ${y} L ${x} ${y + h}`, pathLength: 1, "stroke-width": u }, "os-cross os-draw"), at + 120);
      else if (part.kind !== "box") timed(node("rect", { x, y, width: w, height: h, fill: "url(#os-hatch)" }, "os-fill"), at + 120);
      const box = { x: x + u / 2, y: y + u / 2, w: Math.max(0, w - u), h: Math.max(0, h - u) };
      if (part.kind === "box") timed(node("path", { d: outline(box), "stroke-width": u, "stroke-dasharray": `${3 * u} ${3 * u}` }, "os-ahead os-fill"), at);
      else timed(node("path", { d: outline(box), pathLength: 1, "stroke-width": u }, "os-line os-draw"), at);
      const label = part.label;
      if (label !== undefined && h >= 22 * u && w >= (label.length * 5.4 + 10) * u) {
        const text = node("text", { x: x + 6 * u, y: y + 13 * u, "font-size": 8.5 * u }, "os-label os-fill");
        text.textContent = label;
        timed(text, at + 160);
      }
    });
    marks.append(group);
    return group;
  };

  // ---- sections, in turn as they arrive ----
  const known = new Set(Array.from(document.querySelectorAll("[data-section-id]"), (element) => element.getAttribute("data-section-id") ?? ""));
  // A page loaded again part way: what's there is shown, the sheet starts under it.
  const lastKnown = [...document.querySelectorAll("[data-section-id]")].at(-1);
  if (lastKnown !== undefined) edge = { section: lastKnown, dy: lastKnown.getBoundingClientRect().height };
  const held = new Set<string>();
  const queue: Array<string> = [];
  let busy = false;
  const writeHolds = () => {
    holds.textContent = [...held].map((id) => `[data-section-id="${CSS.escape(id)}"]{opacity:0!important}`).join("\n");
  };
  const hold = (id: string) => {
    if (id === "" || known.has(id) || held.has(id)) return;
    known.add(id);
    held.add(id);
    queue.push(id);
    writeHolds();
    void pump();
  };
  const observer = new MutationObserver(() => {
    for (const element of document.querySelectorAll("[data-section-id]")) hold(element.getAttribute("data-section-id") ?? "");
  });
  observer.observe(document.body, { childList: true, subtree: true });

  const settled = async (id: string) => {
    const deadline = Date.now() + ARRIVAL_WAIT_MS;
    for (;;) {
      const element = sectionById(id);
      if ((element !== null && element.getBoundingClientRect().height > 40) || Date.now() > deadline || stopped) return element;
      await wait(120);
    }
  };

  const drawSection = async (section: HTMLElement) => {
    await Promise.race([document.fonts.ready, wait(1500)]);
    const parts = partsOf(section);
    for (const part of parts) holdPart(part.element);
    // From here its ground is drawn (under the sheet) and each part shows as the measure reaches it.
    held.delete(section.getAttribute("data-section-id") ?? "");
    writeHolds();
    if (!inSight(section) && following()) {
      section.scrollIntoView({ block: "start", behavior: "smooth" });
      await wait(450);
    }
    const plotted = plot(parts);
    await wait(plotLead(parts.length));
    // With more sections waiting, each part takes less time: the page catches up.
    const step = Math.min(240, Math.max(70, (queue.length > 0 ? 1600 : 3200) / Math.max(1, parts.length)));
    const within = onPage(section.getBoundingClientRect());
    for (const part of parts) {
      if (stopped) return;
      measureOf(part.box, within);
      edgeTo(section, part.box.y + part.box.h + CLEAR);
      reveal(part);
      const foot = part.box.y + part.box.h - window.scrollY;
      if (foot > window.innerHeight - 60 * u && following()) window.scrollTo({ top: part.box.y - window.innerHeight / 3, behavior: "smooth" });
      await wait(step);
    }
    await wait(SETTLE_MS - step);
    measure.innerHTML = "";
    // The whole section, its foot included, is on the page now.
    moveEdge({ section, dy: section.getBoundingClientRect().height });
    await wait(MOVE_MS);
    plotted.remove();
  };

  const pump = async () => {
    if (busy || stopped) return;
    busy = true;
    idle = false;
    // Read through a call: stop() sets it while the loop awaits.
    while (queue.length > 0 && !isStopped()) {
      const id = queue.shift() ?? "";
      const section = await settled(id);
      if (stopped) break;
      if (section === null) {
        held.delete(id);
        writeHolds();
        continue;
      }
      await drawSection(section);
    }
    busy = false;
    idle = true;
    maybeEnd();
  };

  // ---- review: while the design is reviewed, the measure walks the sections one at a time, round and round ----
  let reviewToken = 0;
  const review = async () => {
    const token = ++reviewToken;
    let last: Element | null = null;
    const still = () => reviewing && !stopped && token === reviewToken;
    while (still()) {
      const sections = [...document.querySelectorAll<HTMLElement>("[data-section-id]")].filter((section) => !held.has(section.getAttribute("data-section-id") ?? "") && section.getBoundingClientRect().height > 40);
      let next: HTMLElement | undefined = sections[(last === null ? -1 : sections.indexOf(last as HTMLElement)) + 1] ?? sections[0];
      if (next !== undefined && !inSight(next)) {
        if (following()) {
          next.scrollIntoView({ block: "start", behavior: "smooth" });
          await wait(450);
        } else next = sections.find(inSight) ?? next;
      }
      if (!still()) break;
      if (next !== undefined && !busy) {
        const box = onPage(next.getBoundingClientRect());
        measureOf(box, box);
      }
      last = next ?? null;
      // Every step waits, so a page with nothing to measure never spins.
      await wait(REVIEW_MS);
    }
    if (token === reviewToken && !busy) measure.innerHTML = "";
  };

  // ---- the end: the sheet rolls off the rest of the page, the line says Ready ----
  const maybeEnd = () => {
    if (!ended || finished || stopped || busy || queue.length > 0) return;
    measure.innerHTML = "";
    moveEdge({ section: null, dy: height }, LAST_MOVE_MS);
    say("Ready");
    blink.cancel();
    says.classList.add("os-done");
    clock.later(() => {
      says.style.opacity = "0";
      clock.later(() => {
        finished = true;
        // Nothing is left to draw: the frame loop, the watch and the overlay all go.
        stop();
      }, 240);
    }, Math.max(900, LAST_MOVE_MS + 200));
  };

  const stop = () => {
    stopped = true;
    reviewToken += 1;
    observer.disconnect();
    clock.cancelFrame(frameId);
    clock.cancelLater(lineTimer);
    blink.cancel();
    for (const animation of heldParts.values()) animation.cancel();
    heldParts.clear();
    window.removeEventListener("wheel", noteScroll);
    window.removeEventListener("touchmove", noteScroll);
    window.removeEventListener("keydown", noteScroll);
    root.remove();
  };

  return {
    /** What Claude is doing now (the builder's `build-status`). */
    status: (next: BuildStatus) => {
      if (stopped) return;
      if (next.scale !== scale) {
        scale = next.scale;
        u = 1 / Math.max(0.2, scale);
        sized();
      }
      say(next.done ? "Finishing" : next.reviewing === true ? "Reviewing the design" : next.says);
      const reviewNow = next.reviewing === true && !next.done;
      if (reviewNow !== reviewing) {
        reviewing = reviewNow;
        if (reviewing) void review();
        else reviewToken += 1;
      }
      if (next.done && !ended) {
        ended = true;
        maybeEnd();
      }
    },
    /** Sections just put on the page: each is held and drawn in turn (the observer usually sees them first). */
    arrived: (instanceIds: ReadonlyArray<string>) => {
      for (const id of instanceIds) hold(id);
    },
    /** Whether Ready has shown and gone: a new send needs a new player. */
    finished: () => finished,
    stop,
  };
};

export type SheetBuildPlayer = ReturnType<typeof makeSheetBuildPlayer>;
