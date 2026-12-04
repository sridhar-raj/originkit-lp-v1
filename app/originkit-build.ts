// OriginKit Builder's live blueprint of a first build's page (docs/agents/builds.md "The page as it's written"), drawn by
// app/originkit-bridge.tsx in the build's copy while Claude writes it. The builder manages this file.
//
// The page starts as a generic blueprint (a navbar, a hero, cards, a band) with Claude's cursor over it saying what it's
// doing ("Thinking how to put these together", "Writing the hero"). The section Claude is writing pulses. When a section
// lands on the page, its parts are held out of sight and the blueprint's boxes move, one gesture at a time at a steady
// pace, to where its real parts are: the cursor drags each box by its corner, a size chip counting along, its
// placeholder words scramble, and the real part fades in where the box was. With more sections waiting, parts of a kind
// move together rather than faster (the pace never changes). Boxes the section has no part for shrink away; parts with no
// box are dragged out fresh. Nothing of the page's own code or markup is changed: its parts are held with animations.
//
// The same cursor shows a chat send's edits on the project's own page (`makeEditPlayer`): it waits by what the founder
// picked, else over the section Claude is changing; as each save lands, the parts it changed get a box where they were,
// held out of sight, and are shown changing one gesture at a time (docs/agents/claude.md "Work in progress shows").
//
// Everything drawn is under one element marked data-originkit-overlay, which the motion gate leaves running.

type Rect = { x: number; y: number; w: number; h: number };
type Role = "link" | "button" | "heading" | "text" | "picture" | "card";
type Kind = "nav" | "hero" | "cards" | "steps" | "list" | "footer" | "band";

/** What the builder says (its `build-status`): the cursor's words, the section being written, the end, the frame's scale. */
export type BuildStatus = {
  readonly says: string;
  readonly slug: string | null;
  readonly done: boolean;
  readonly scale: number;
  /** An edit's: the sections Claude has written in this send (instance ids), watched with the one of `slug`. */
  readonly live?: ReadonlyArray<string>;
  /** An edit's: the section the send is about or last wrote, while `slug` (the one being written now) is null. */
  readonly about?: string | null;
};

/** The page's own timers and frames, which never wait on the motion gate (the bridge's). */
export type BuildClock = {
  readonly later: (callback: () => void, ms?: number) => number;
  readonly cancelLater: (id: number) => void;
  readonly frame: (callback: FrameRequestCallback) => number;
  readonly cancelFrame: (id: number) => void;
};

// ---- the generic blueprint of each kind of section, 1280 wide, relative to the section's top ----------------------------

const B = (role: Role, x: number, y: number, w: number, h: number) => ({ role, x, y, w, h });
const GENERIC: Readonly<Record<Kind, { readonly h: number; readonly boxes: ReadonlyArray<ReturnType<typeof B>> }>> = {
  nav: { h: 88, boxes: [B("link", 64, 28, 170, 30), B("link", 760, 34, 70, 20), B("link", 856, 34, 70, 20), B("link", 952, 34, 70, 20), B("button", 1074, 22, 142, 44)] },
  hero: {
    h: 620,
    boxes: [
      B("text", 64, 110, 230, 16),
      B("heading", 64, 150, 560, 66),
      B("heading", 64, 226, 470, 66),
      B("text", 64, 322, 520, 18),
      B("text", 64, 350, 430, 18),
      B("button", 64, 410, 196, 50),
      B("button", 274, 410, 196, 50),
      B("picture", 712, 96, 504, 440),
    ],
  },
  cards: { h: 600, boxes: [B("text", 64, 84, 190, 16), B("heading", 64, 114, 430, 50), B("card", 64, 206, 368, 330), B("card", 456, 206, 368, 330), B("card", 848, 206, 368, 330)] },
  steps: { h: 470, boxes: [B("heading", 64, 92, 430, 50), B("card", 64, 190, 368, 220), B("card", 456, 190, 368, 220), B("card", 848, 190, 368, 220)] },
  list: { h: 520, boxes: [B("heading", 64, 88, 430, 50), B("card", 64, 176, 1152, 64), B("card", 64, 256, 1152, 64), B("card", 64, 336, 1152, 64), B("card", 64, 416, 1152, 64)] },
  footer: { h: 200, boxes: [B("link", 64, 56, 160, 28), B("text", 64, 98, 340, 18), B("link", 920, 62, 80, 18), B("link", 1020, 62, 80, 18), B("link", 1120, 62, 80, 18)] },
  band: { h: 440, boxes: [B("heading", 64, 88, 430, 48), B("text", 64, 158, 560, 18), B("text", 64, 186, 470, 18), B("picture", 64, 236, 1152, 150)] },
};
/** The page drawn before Claude has written anything. */
const FIRST_GUESS: ReadonlyArray<Kind> = ["nav", "hero", "cards", "band"];
const KIND_WORDS: ReadonlyArray<readonly [Kind, RegExp]> = [
  ["nav", /\b(nav|navbar|header|menu|topbar)\b/],
  ["hero", /\b(hero|intro|landing|splash)\b/],
  ["footer", /\b(footer|foot|bottom)\b/],
  ["list", /\b(faq|faqs|questions|accordion|list|changelog)\b/],
  ["steps", /\b(steps|how|process|timeline|workflow|journey)\b/],
  ["cards", /\b(features|feature|pricing|plans|cards|grid|services|work|gallery|team|testimonials|reviews|products|projects|menu|classes|benefits|stats)\b/],
];
const kindOf = (slug: string): Kind => KIND_WORDS.find(([, words]) => words.test(slug.replace(/-/g, " ")))?.[0] ?? "band";

const SAID_AS: Readonly<Record<string, string>> = { faq: "FAQ", faqs: "FAQ", cta: "call to action", nav: "navbar", ui: "UI", ai: "AI" };
const sectionSaid = (slug: string) => {
  const words = slug
    .split("-")
    .filter((word) => !/^\d+$/.test(word))
    .map((word) => SAID_AS[word] ?? word);
  return `the ${words.length === 0 ? "section" : words.join(" ")}`;
};

/** A box that can stand in for a part of another role, nearest first, when none of its own is left. */
const AKIN: Readonly<Record<Role, ReadonlyArray<Role>>> = {
  link: ["button", "text"],
  button: ["link", "text"],
  heading: ["text"],
  text: ["heading", "link"],
  picture: ["card"],
  card: ["picture"],
};
const TEXTY: ReadonlySet<Role> = new Set(["link", "button", "heading", "text"]);
const RADIUS: Readonly<Record<Role, number>> = { link: 999, button: 999, picture: 14, card: 14, heading: 6, text: 4 };

// ---- pace -------------------------------------------------------------------------------------------------------------

/** One cursor gesture: travel to a box, then drag it to its part. Never shorter, however far behind the page is. */
const PACE_MS = 560;
const TRAVEL_SHARE = 0.42;
/** A section is laid out in this many gestures at most: past it, parts of a kind move together. */
const MAX_GESTURES = 12;
/** An edit is played in this many gestures at most: it's a change to a page that's there, not the page itself. */
const MAX_EDIT_GESTURES = 8;
/** A part that changed again this soon after it last did is the page's own doing (a counter, a typewriter), not Claude's. */
const CHURN_MS = 1500;
/** A part held out of sight longer than this shows anyway. */
const HOLD_LIMIT_MS = 12_000;
/** A section's parts, at most (as the Canvas's drawing reads a design's). */
const MAX_PARTS = 40;
const DRAWN_WHOLE = "img,svg,video,canvas,button,input,textarea,select,iframe,picture";
/** How long a section the builder said arrived is waited for. */
const ARRIVAL_WAIT_MS = 10_000;
/** A founder who scrolled this recently isn't scrolled to the cursor. */
const OWN_SCROLL_MS = 4000;
const EASE = "cubic-bezier(.2,.8,.2,1)";
const DRAW_EASE = "cubic-bezier(.22,1,.36,1)";

// ---- its look (the builder's: DESIGN.md "Building moment"; drawn over the founder's colours, so it brings its own) -------

// The blueprint is iris violet (`highlight`); the cursor's label is the app's Tooltip (`home-2`, `home-fg-1`, a `home-line-3`
// hairline, 12/16 medium, radius 10) with a dot-matrix mark: `agent` amber while Claude works, `home-success` at the end.
const STYLE = `
[data-originkit-build]{all:initial;position:absolute;left:0;top:0;width:100%;height:0;z-index:2147483640;pointer-events:none;display:block}
[data-originkit-build] *{box-sizing:border-box}
:root:has([data-originkit-build=build]) [data-originkit-empty]{visibility:hidden}
:root:has([data-originkit-build=build]) body{transition:background-color 700ms cubic-bezier(.22,1,.36,1),color 700ms cubic-bezier(.22,1,.36,1)}
@media (prefers-reduced-motion:reduce){:root:has([data-originkit-build=build]) body{transition:none}}
[data-originkit-build] .ob-slot{position:absolute;left:0;width:100%;height:0}
[data-originkit-build] .ob-bp{position:absolute}
[data-originkit-build] .ob-fill{position:absolute;inset:0;border-radius:inherit;background:radial-gradient(rgba(99,102,241,.30) .9px,transparent 1.3px) 0 0/5px 5px,rgba(99,102,241,.04)}
[data-originkit-build] .ob-bp svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
[data-originkit-build] .ob-bp rect{fill:none;stroke:#6366f1;stroke-width:1.5;stroke-dasharray:1;stroke-dashoffset:0}
[data-originkit-build] .ob-bp.ob-grab rect{stroke-width:2}
[data-originkit-build] .ob-ph{position:absolute;left:10px;right:8px;top:50%;transform:translateY(-50%);font-family:"SF Mono",Menlo,ui-monospace,monospace;color:#4b4fb8;white-space:nowrap;overflow:hidden;line-height:1.2;letter-spacing:0}
[data-originkit-build] .ob-round .ob-ph{left:0;right:0;text-align:center}
[data-originkit-build] .ob-ip{position:absolute;left:4%;right:4%;top:4%;height:50%;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(99,102,241,.55)}
[data-originkit-build] .ob-il{position:absolute;left:6%;height:7%;max-height:16px;border-radius:4px;box-shadow:inset 0 0 0 1px rgba(99,102,241,.55)}
[data-originkit-build] .ob-h{position:absolute;width:8px;height:8px;background:#fff;box-shadow:inset 0 0 0 1.5px #6366f1;border-radius:2px;opacity:0;transition:opacity 120ms}
[data-originkit-build] .ob-tl{left:-4px;top:-4px}[data-originkit-build] .ob-tr{right:-4px;top:-4px}
[data-originkit-build] .ob-bl{left:-4px;bottom:-4px}[data-originkit-build] .ob-br{right:-4px;bottom:-4px}
[data-originkit-build] .ob-chip{position:absolute;left:50%;top:calc(100% + 8px);transform:translateX(-50%);background:#6366f1;color:#fff;font:600 12px/1 "SF Mono",Menlo,ui-monospace,monospace;padding:5px 8px;border-radius:6px;white-space:nowrap;opacity:0;transition:opacity 120ms}
[data-originkit-build] .ob-grab .ob-h,[data-originkit-build] .ob-grab .ob-chip{opacity:1}
[data-originkit-build] .ob-cursor{position:absolute;left:0;top:0;width:0;height:0;z-index:2;opacity:0;transition:opacity 200ms;will-change:transform}
[data-originkit-build] .ob-g{position:absolute;display:none;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.35))}
[data-originkit-build] .ob-g svg{display:block;overflow:visible}
[data-originkit-build] .ob-g-pointer{left:-4px;top:-3.5px}
[data-originkit-build] .ob-g-resize,[data-originkit-build] .ob-g-move{left:-12px;top:-12px}
[data-originkit-build] .ob-cursor[data-glyph=pointer] .ob-g-pointer{display:block}
[data-originkit-build] .ob-cursor[data-glyph=ns] .ob-g-resize,[data-originkit-build] .ob-cursor[data-glyph=ew] .ob-g-resize,[data-originkit-build] .ob-cursor[data-glyph=nwse] .ob-g-resize,[data-originkit-build] .ob-cursor[data-glyph=nesw] .ob-g-resize{display:block}
[data-originkit-build] .ob-cursor[data-glyph=ew] .ob-g-resize svg{transform:rotate(90deg)}
[data-originkit-build] .ob-cursor[data-glyph=nwse] .ob-g-resize svg{transform:rotate(-45deg)}
[data-originkit-build] .ob-cursor[data-glyph=nesw] .ob-g-resize svg{transform:rotate(45deg)}
[data-originkit-build] .ob-cursor[data-glyph=move] .ob-g-move{display:block}
[data-originkit-build] .ob-pill{position:absolute;left:18px;top:22px;display:flex;align-items:center;gap:6px;height:26px;padding:0 8px;border-radius:10px;background:#242426;color:#ebebeb;font:500 12px/16px InterVariable,Inter,-apple-system,system-ui,sans-serif;letter-spacing:0;white-space:nowrap;box-shadow:inset 0 0 0 1px #404041,0 8px 20px rgb(0 0 0/.4);transition:top 180ms cubic-bezier(.22,1,.36,1)}
[data-originkit-build] .ob-cursor.ob-flip .ob-pill{left:auto;right:8px}
[data-originkit-build] .ob-cursor.ob-up .ob-pill,[data-originkit-build] .ob-cursor.ob-up[data-glyph] .ob-pill{top:-46px}
html.ob-no-cursor,html.ob-no-cursor *{cursor:none!important}
[data-originkit-build] .ob-cursor[data-glyph=ns] .ob-pill,[data-originkit-build] .ob-cursor[data-glyph=ew] .ob-pill,[data-originkit-build] .ob-cursor[data-glyph=nwse] .ob-pill,[data-originkit-build] .ob-cursor[data-glyph=nesw] .ob-pill,[data-originkit-build] .ob-cursor[data-glyph=move] .ob-pill{top:40px}
[data-originkit-build] .ob-mark{flex:none;width:12px;height:12px;overflow:hidden;color:#ffad2f}
[data-originkit-build] .ob-mark svg{display:block;fill:currentColor}
[data-originkit-build] .ob-mark rect{opacity:.12}
[data-originkit-build] .ob-strip rect[data-ring]{opacity:var(--cell)}
[data-originkit-build] .ob-check{display:none}
[data-originkit-build] .ob-check rect[data-lit]{opacity:1}
[data-originkit-build] .ob-done .ob-mark{color:#5cc98a}
[data-originkit-build] .ob-done .ob-strip{display:none}
[data-originkit-build] .ob-done .ob-check{display:block}
`;

const ARROW =
  '<path d="M4.6 3.3C4 2.9 3.3 3.4 3.5 4.1L8.8 19.7C9 20.4 10 20.4 10.3 19.8L12.7 14.2C12.8 13.9 13 13.7 13.3 13.6L19 11.4C19.6 11.1 19.6 10.2 19 9.9Z" fill="#111" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" paint-order="stroke"/>';
const DOUBLE = '<path d="M12 2.6L16.9 7.8H13.4V16.2H16.9L12 21.4L7.1 16.2H10.6V7.8H7.1Z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round" paint-order="stroke"/>';

const cell = (x: number, y: number, extra = "") => `<rect x="${x}" y="${y}" width="3" height="3" rx="1.125"${extra}/>`;
/** After Hoplite Studio's thread status: a 4×4 matrix without corners, its ring's lit cell turning (8 frames side by side). */
const matrix = () => {
  // The outer cells clockwise from the top left, then the four inside.
  const cells: ReadonlyArray<readonly [number, number, number | null]> = [
    [4, 0, 0], [8, 0, 1], [12, 4, 2], [12, 8, 3], [8, 12, 4], [4, 12, 5], [0, 8, 6], [0, 4, 7], [4, 4, null], [8, 4, null], [4, 8, null], [8, 8, null],
  ];
  const strip = Array.from({ length: 8 }, (_, frame) =>
    cells.map(([x, y, ring]) => (ring === null ? cell(x + 15 * frame, y) : cell(x + 15 * frame, y, ` data-ring style="--cell:${(1 - 0.11 * ((frame - ring + 8) % 8)).toFixed(2)}"`))).join(""),
  ).join("");
  const lit = new Set(["12,0", "0,4", "8,4", "4,8"]);
  const check = [[4, 0], [8, 0], [12, 0], [0, 4], [4, 4], [8, 4], [12, 4], [0, 8], [4, 8], [8, 8], [12, 8], [4, 12], [8, 12]]
    .map(([x, y]) => cell(x ?? 0, y ?? 0, lit.has(`${x},${y}`) ? " data-lit" : ""))
    .join("");
  return `<span class="ob-mark"><svg class="ob-strip" viewBox="0 0 120 15" width="96" height="12">${strip}</svg><svg class="ob-check" viewBox="0 0 15 15" width="12" height="12">${check}</svg></span>`;
};

// ---- the page's parts -------------------------------------------------------------------------------------------------

type Part = { readonly element: Element; readonly role: Role; readonly path: string; readonly words: boolean };

const painted = (style: CSSStyleDeclaration) =>
  style.backgroundImage !== "none" || style.backgroundColor !== "rgba(0, 0, 0, 0)" || Number.parseFloat(style.borderTopWidth) > 0 || style.boxShadow !== "none";

const roleOf = (element: Element, isPainted: boolean, words: boolean): Role => {
  const tag = element.tagName.toUpperCase();
  if (["IMG", "PICTURE", "VIDEO", "CANVAS", "IFRAME", "SVG"].includes(tag)) return "picture";
  if (["BUTTON", "INPUT", "TEXTAREA", "SELECT"].includes(tag)) return "button";
  if (tag === "A") return isPainted ? "button" : "link";
  if (/^H[1-6]$/.test(tag)) return "heading";
  if (isPainted && !words) return "card";
  return "text";
};

/** A section's visible parts, top down: pictures, controls and words whole; painted boxes, then what's inside them. */
const partsOf = (section: Element): ReadonlyArray<Part> => {
  const all = section.getBoundingClientRect();
  const found: Array<Part> = [];
  const walk = (element: Element, path: string) => {
    if (found.length >= MAX_PARTS || element.tagName === "STYLE" || element.tagName === "SCRIPT" || element.closest("[data-originkit-overlay]") !== null) return;
    const words = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "");
    const whole = words || element.matches(DRAWN_WHOLE);
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return;
    const isPainted = painted(style);
    const box = element.getBoundingClientRect();
    // A box the section's own size is its ground: it shows with the section.
    if ((whole || (isPainted && box.width * box.height < all.width * all.height * 0.9)) && box.width > 2 && box.height > 2) {
      found.push({ element, role: roleOf(element, isPainted, words), path, words });
    }
    if (!whole) [...element.children].forEach((child, index) => walk(child, `${path}.${index}`));
  };
  [...section.children].forEach((child, index) => walk(child, `${index}`));
  return found;
};

// ---- what an edit changed -------------------------------------------------------------------------------------------

/** A part as it was read: what it says (or shows), its classes, where it's drawn and where its layout puts it. */
export type Snap = Part & { readonly tag: string; readonly text: string; readonly classes: string; readonly r: Rect; readonly at: Rect };
/** A section as it was read: its parts, and every element in it then (a part past MAX_PARTS isn't new when it shows). */
export type SectionSnap = { readonly parts: ReadonlyArray<Snap>; readonly known: { readonly has: (element: Element) => boolean } };
/** A part an edit changed: `before` null for one it added. */
export type Change = { readonly before: Snap | null; readonly now: Snap };

const resized = (a: Rect, b: Rect) => Math.abs(a.w - b.w) > 2 || Math.abs(a.h - b.h) > 2;

/**
 * The parts an edit changed, from a section read before and after it: each part paired with its earlier self (the same
 * element, else the same tag saying the same, else the same tag in the same place), changed when it's new, resized, says
 * something else or has other classes. A part that only moved (something above it grew) isn't a change. `gone`: the
 * earlier parts no longer on the page.
 */
export const changesOf = (before: SectionSnap, after: SectionSnap): { readonly changes: ReadonlyArray<Change>; readonly gone: ReadonlyArray<Snap> } => {
  const left = new Set(before.parts);
  const take = (test: (old: Snap) => boolean): Snap | null => {
    for (const old of left) {
      if (!test(old)) continue;
      left.delete(old);
      return old;
    }
    return null;
  };
  const pairs: Array<Change> = [];
  const loose: Array<Snap> = [];
  for (const now of after.parts) {
    const old = take((each) => each.element === now.element);
    if (old === null) loose.push(now);
    else pairs.push({ before: old, now });
  }
  for (const now of loose) {
    const old = take((each) => each.tag === now.tag && now.text !== "" && each.text === now.text) ?? take((each) => each.tag === now.tag && each.path === now.path);
    // There before, only not read (past MAX_PARTS): not new.
    if (old === null && before.known.has(now.element)) continue;
    pairs.push({ before: old, now });
  }
  return {
    changes: pairs.filter(({ before: old, now }) => old === null || resized(old.at, now.at) || old.text !== now.text || old.classes !== now.classes),
    gone: [...left].filter((old) => !old.element.isConnected),
  };
};

const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
/** What a part says (a part with words) or shows (a picture's address); nothing for a box. */
const textOf = (part: Part) => (part.words ? normalize(part.element.textContent ?? "").slice(0, 200) : part.role === "picture" ? (part.element.getAttribute("src") ?? "") : "");
/** Where the page's layout puts an element, its transforms left out (an animation moving it isn't an edit). */
const layoutRect = (element: Element): Rect => {
  if (!(element instanceof HTMLElement)) {
    const box = element.getBoundingClientRect();
    return { x: box.left + window.scrollX, y: box.top + window.scrollY, w: box.width, h: box.height };
  }
  let x = 0;
  let y = 0;
  for (let at: HTMLElement | null = element; at !== null; at = at.offsetParent as HTMLElement | null) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return { x, y, w: element.offsetWidth, h: element.offsetHeight };
};

// ---- the player ---------------------------------------------------------------------------------------------------------

type Box = { readonly role: Role; r: Rect; readonly node: HTMLDivElement; text: string };
type Slot = {
  kind: Kind;
  /** The section Claude said it's writing for it; null for a guess. */
  owner: string | null;
  /** The section on the page, once it arrived. */
  element: HTMLElement | null;
  state: "guess" | "writing" | "arrived" | "building" | "built" | "gone";
  readonly node: HTMLDivElement;
  boxes: Array<Box>;
  h: number;
  y: number;
};
type Job =
  | { readonly type: "build"; readonly slot: Slot }
  | { readonly type: "change"; readonly items: ReadonlyArray<Item>; readonly gone: ReadonlyArray<Snap> }
  | { readonly type: "done" };
/** One part to lay out: the box it takes over (or none: one drawn at `from`, else dragged out from its corner). */
type Item = { readonly part: Part; readonly r: Rect; box: Box | null; readonly from?: Rect };

const wait = (clock: BuildClock, ms: number) => new Promise<void>((resolve) => clock.later(resolve, ms));

// -- blueprint boxes --
const place = (node: HTMLElement, r: Rect) => Object.assign(node.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
const fillText = (box: Box) => {
  const placeholder = box.node.querySelector<HTMLElement>(".ob-ph");
  if (placeholder === null) return;
  const size = Math.max(9, Math.min(15, box.r.h * 0.5));
  const count = Math.max(2, Math.floor((box.r.w - 18) / (size * 0.62)));
  let text = "";
  while (text.length < count) text += `${text === "" ? "" : " "}${"x".repeat(2 + Math.floor(Math.random() * 6))}`;
  box.text = text.slice(0, count).trimEnd();
  placeholder.style.fontSize = `${size}px`;
  placeholder.textContent = box.text;
};
const shrink = (box: Box) => {
  box.node
    .animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.7)" }], { duration: 320, easing: EASE, fill: "forwards" })
    .finished.then(() => box.node.remove(), () => box.node.remove());
};
const glyphFor = (from: Rect, to: Rect) => {
  const dw = Math.abs(to.w - from.w);
  const dh = Math.abs(to.h - from.h);
  if (dw < 4 && dh < 4) return "move" as const;
  if (dw > dh * 3) return "ew" as const;
  if (dh > dw * 3) return "ns" as const;
  return (to.w - from.w) * (to.h - from.h) >= 0 ? ("nwse" as const) : ("nesw" as const);
};
const makeBox = (container: HTMLElement, role: Role, r: Rect, delay = 0, drawn = false): Box => {
  const node = document.createElement("div");
  const radius = Math.min(RADIUS[role], r.h / 2);
  node.className = `ob-bp${RADIUS[role] === 999 ? " ob-round" : ""}`;
  node.style.borderRadius = `${radius}px`;
  node.innerHTML =
    '<div class="ob-fill"></div>' +
    (role === "card" ? '<div class="ob-ip"></div><div class="ob-il" style="top:62%;width:56%"></div><div class="ob-il" style="top:74%;width:76%"></div>' : "") +
    `<svg><rect width="100%" height="100%" rx="${radius}" pathLength="1"/></svg>` +
    (TEXTY.has(role) ? '<span class="ob-ph"></span>' : "") +
    '<i class="ob-h ob-tl"></i><i class="ob-h ob-tr"></i><i class="ob-h ob-bl"></i><i class="ob-h ob-br"></i><span class="ob-chip"></span>';
  place(node, r);
  container.append(node);
  const box: Box = { role, r: { ...r }, node, text: "" };
  fillText(box);
  if (!drawn) {
    node.querySelector("rect")?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 550, delay, easing: DRAW_EASE, fill: "backwards" });
    node.querySelector(".ob-fill")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: delay + 250, fill: "backwards" });
    node.querySelector(".ob-ph")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: delay + 350, fill: "backwards" });
  }
  return box;
};
const sectionOf = (id: string) => document.querySelector(`[data-section-id="${CSS.escape(id)}"]`);
/** The page's sections made from one OriginKit slug, in page order. */
const sectionsOf = (slug: string) => [...document.querySelectorAll(`[data-section-slug="${CSS.escape(slug)}"]`)];

/**
 * Claude's cursor over the page: a first build's blueprint ("build"), or ("edit") its changes to the sections already on
 * the page, each part that changed shown changing; `near` is what the founder picked, which the cursor waits by.
 */
const makePlayer = (clock: BuildClock, mode: "build" | "edit", near: () => Element | null) => {
  const { cancelLater } = clock;
  const root = document.createElement("div");
  root.setAttribute("data-originkit-overlay", "");
  root.setAttribute("data-originkit-build", mode);
  root.setAttribute("aria-hidden", "true");
  const style = document.createElement("style");
  style.textContent = STYLE;
  root.append(style);
  const cursor = document.createElement("div");
  cursor.className = "ob-cursor";
  cursor.dataset.glyph = "pointer";
  cursor.innerHTML =
    `<span class="ob-g ob-g-pointer"><svg width="24" height="24" viewBox="0 0 24 24">${ARROW}</svg></span>` +
    `<span class="ob-g ob-g-resize"><svg width="24" height="24" viewBox="0 0 24 24">${DOUBLE}</svg></span>` +
    `<span class="ob-g ob-g-move"><svg width="24" height="24" viewBox="0 0 24 24">${DOUBLE}<g transform="rotate(90 12 12)">${DOUBLE}</g></svg></span>` +
    `<span class="ob-pill">${matrix()}<span class="ob-says"></span></span>`;
  root.append(cursor);
  document.body.append(root);
  // One cursor over the page while Claude works: the founder's own pointer isn't drawn in it (it still scrolls).
  document.documentElement.classList.add("ob-no-cursor");
  const says = cursor.querySelector(".ob-says") as HTMLSpanElement;
  const looping = [
    cursor.querySelector(".ob-strip")?.animate([{ transform: "translateX(0)" }, { transform: "translateX(-96px)" }], { duration: 1200, easing: "steps(8, end)", iterations: Infinity }),
  ];

  let status: BuildStatus = { says: "Planning the page", slug: null, done: false, scale: 1 };
  const slots: Array<Slot> = [];
  const queue: Array<Job> = [];
  let busy = false;
  let ended = false;
  let stopped = false;
  /** The end's Done has shown and faded. */
  let finished = false;
  /** The real parts held out of sight until their box hands over. */
  const held = new Map<Element, Animation>();

  // -- geometry: everything in the overlay's own coordinates (the page's, from its top left) --
  const origin = () => root.getBoundingClientRect();
  const width = () => Math.max(320, root.getBoundingClientRect().width || document.documentElement.clientWidth);
  const across = () => width() / 1280;
  const rectIn = (element: Element, slot: { readonly y: number }): Rect => {
    const box = element.getBoundingClientRect();
    const at = origin();
    return { x: Math.round(box.left - at.left), y: Math.round(box.top - at.top - slot.y), w: Math.round(box.width), h: Math.round(box.height) };
  };
  const PAGE = { y: 0 };

  /** Sections on the page follow their element; the rest stack under the page's last section, in order. */
  const layout = () => {
    const at = origin();
    const sections = [...document.querySelectorAll("[data-section-id]")];
    const main = document.querySelector("main");
    let next = sections.reduce((low, section) => Math.max(low, section.getBoundingClientRect().bottom - at.top), main === null ? 0 : main.getBoundingClientRect().top - at.top);
    for (const slot of slots) {
      if (slot.state === "gone") continue;
      if (slot.element !== null && slot.element.isConnected) {
        const box = slot.element.getBoundingClientRect();
        slot.y = box.top - at.top;
      } else {
        slot.y = next;
        next += slot.h;
      }
      slot.node.style.top = `${slot.y}px`;
    }
    root.style.height = `${Math.max(0, next)}px`;
  };
  let layoutFrame = 0;
  const keepLaidOut = () => {
    if (stopped) return;
    layout();
    layoutFrame = clock.frame(keepLaidOut);
  };

  const drawKind = (slot: Slot, kind: Kind, delay: number) => {
    const scale = across();
    slot.kind = kind;
    slot.h = GENERIC[kind].h;
    slot.boxes = GENERIC[kind].boxes.map((b, index) =>
      makeBox(slot.node, b.role, { x: Math.round(b.x * scale), y: b.y, w: Math.round(b.w * scale), h: b.h }, delay + index * 45),
    );
  };
  const newSlot = (kind: Kind, owner: string | null, delay = 0): Slot => {
    const node = document.createElement("div");
    node.className = "ob-slot";
    root.insertBefore(node, cursor);
    const slot: Slot = { kind, owner, element: null, state: owner === null ? "guess" : "writing", node, boxes: [], h: GENERIC[kind].h, y: 0 };
    slots.push(slot);
    drawKind(slot, kind, delay);
    return slot;
  };
  /** A guess redrawn as the kind it turned out to be. */
  const rekind = (slot: Slot, kind: Kind) => {
    if (slot.kind === kind) return;
    slot.boxes.forEach(shrink);
    drawKind(slot, kind, 120);
  };
  const pulse = (slot: Slot, on: boolean) => {
    for (const box of slot.boxes) {
      const rect = box.node.querySelector("rect");
      if (rect === null) continue;
      for (const animation of rect.getAnimations()) if (animation.id === "ob-pulse") animation.cancel();
      if (on) {
        const animation = rect.animate([{ opacity: 0.95 }, { opacity: 0.45 }, { opacity: 0.95 }], { duration: 2600, iterations: Infinity, easing: "ease-in-out" });
        animation.id = "ob-pulse";
      }
    }
  };
  /** The slot for a section Claude names: its own, else the first guess, else a new one at the end. */
  const slotFor = (slug: string): Slot => {
    const own = slots.find((slot) => slot.owner === slug && slot.state !== "gone");
    if (own !== undefined) return own;
    const guess = slots.find((slot) => slot.state === "guess");
    if (guess !== undefined) {
      guess.owner = slug;
      guess.state = "writing";
      rekind(guess, kindOf(slug));
      return guess;
    }
    return newSlot(kindOf(slug), slug);
  };

  // -- the real parts, held out of sight until their box hands over --
  const hold = (element: Element) => {
    if (held.has(element)) return;
    const holding = element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" });
    held.set(element, holding);
    clock.later(() => {
      if (held.get(element) === holding) show(element, true);
    }, HOLD_LIMIT_MS);
  };
  const show = (element: Element, fade: boolean) => {
    held.get(element)?.cancel();
    held.delete(element);
    if (fade) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
  };

  // -- Claude's cursor --
  let at = { x: width() * 0.55, y: 240 };
  let moving: Animation | null = null;
  let ownScrollAt = 0;
  const noteScroll = () => {
    ownScrollAt = Date.now();
  };
  window.addEventListener("wheel", noteScroll, { passive: true });
  window.addEventListener("touchmove", noteScroll, { passive: true });
  window.addEventListener("keydown", noteScroll);
  const pill = cursor.querySelector(".ob-pill") as HTMLSpanElement;
  /**
   * The label beside the cursor where it fits: to its left when its width (at the cursor's size, whatever the frame's
   * scale) would cross the page's right edge, above it when it would go under the bottom of the screen.
   */
  const fitPill = (x: number, y: number) => {
    const scale = Math.max(0.2, status.scale);
    cursor.classList.toggle("ob-flip", x + (18 + pill.offsetWidth + 12) / scale > width());
    cursor.classList.toggle("ob-up", y + (40 + 26 + 12) / scale > -origin().top + window.innerHeight);
  };
  const say = (text: string) => {
    if (says.textContent === text) return;
    says.textContent = text;
    fitPill(at.x, at.y);
  };
  const glyph = (kind: "pointer" | "ns" | "ew" | "nwse" | "nesw" | "move") => {
    cursor.dataset.glyph = kind;
  };
  /** Brings the cursor into view, unless the founder scrolled a moment ago. */
  const follow = (y: number) => {
    if (Date.now() - ownScrollAt < OWN_SCROLL_MS) return;
    const top = y + origin().top + window.scrollY;
    if (top < window.scrollY + 48 || top > window.scrollY + window.innerHeight - 96) {
      window.scrollTo({ top: Math.max(0, top - window.innerHeight * 0.35), behavior: "smooth" });
    }
  };
  const transformAt = (x: number, y: number) => `translate(${x}px, ${y}px) scale(${1 / Math.max(0.2, status.scale)})`;
  const cursorTo = (x: number, y: number, ms: number, chase = true): Promise<void> => {
    if (moving !== null) {
      moving.commitStyles();
      moving.cancel();
      const shown = new DOMMatrix(window.getComputedStyle(cursor).transform);
      at = { x: shown.e, y: shown.f };
    }
    fitPill(x, y);
    const from = transformAt(at.x, at.y);
    const to = transformAt(x, y);
    at = { x, y };
    if (chase) follow(y);
    if (ms <= 0) {
      cursor.style.transform = to;
      return Promise.resolve();
    }
    const animation = cursor.animate([{ transform: from }, { transform: to }], { duration: ms, easing: EASE, fill: "forwards" });
    moving = animation;
    return animation.finished.then(
      () => {
        if (moving !== animation) return;
        animation.commitStyles();
        animation.cancel();
        moving = null;
      },
      () => undefined,
    );
  };

  /** A box moved and resized to a part's place, its size chip counting along. */
  const moveBox = (box: Box, to: Rect, ms: number) => {
    const from = box.r;
    box.r = { ...to };
    const frame = (r: Rect) => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    const animation = box.node.animate([frame(from), frame(to)], { duration: ms, easing: EASE });
    place(box.node, to);
    const chip = box.node.querySelector<HTMLElement>(".ob-chip");
    let live = true;
    const tick = () => {
      if (!live || chip === null) return;
      chip.textContent = `${box.node.offsetWidth} × ${box.node.offsetHeight}`;
      clock.frame(tick);
    };
    tick();
    const done = () => {
      live = false;
      if (chip !== null) chip.textContent = `${to.w} × ${to.h}`;
      fillText(box);
    };
    return animation.finished.then(done, done);
  };
  /** The placeholder scrambles, then the real part fades in where the box is. */
  const settle = async (box: Box, element: Element) => {
    const placeholder = box.node.querySelector<HTMLElement>(".ob-ph");
    if (placeholder !== null) {
      const end = Date.now() + 360;
      // oxlint-disable-next-line no-unmodified-loop-condition -- stop() sets it while the loop awaits
      while (Date.now() < end && !stopped) {
        placeholder.textContent = box.text.replace(/x/g, (letter) => (Math.random() < 0.35 ? "*" : letter));
        await wait(clock, 45);
      }
    }
    show(element, true);
    box.node
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" })
      .finished.then(() => box.node.remove(), () => box.node.remove());
  };

  /**
   * Parts laid out a gesture at a time: the cursor goes to a box's corner and drags it to its part's place (or, a box
   * already there, it's drawn on where it is), then the part shows. Grouped by role past `max` gestures, or when `together`.
   */
  const play = async (container: HTMLElement, y: number, items: ReadonlyArray<Item>, together: boolean, max: number) => {
    const gestures: Array<Array<Item>> = [];
    for (const item of items) {
      const last = gestures.at(-1);
      if ((together || items.length > max) && last !== undefined && last[0]?.part.role === item.part.role) last.push(item);
      else gestures.push([item]);
    }
    while (gestures.length > max) {
      const index = gestures.findIndex((gesture, position) => position > 0 && (gestures[position - 1]?.length ?? 0) + gesture.length <= Math.ceil(items.length / max) * 2);
      const merge = index === -1 ? gestures.length - 1 : index;
      gestures.splice(merge - 1, 2, [...(gestures[merge - 1] ?? []), ...(gestures[merge] ?? [])]);
    }
    const travel = Math.round(PACE_MS * TRAVEL_SHARE);
    const drag = PACE_MS - travel;
    for (const gesture of gestures) {
      if (stopped) return;
      // A part with no box: one drawn where it was (an edit's), else dragged out from its top left corner.
      const boxes = gesture.map((item) => item.box ?? makeBox(container, item.part.role, item.from ?? { x: item.r.x, y: item.r.y, w: 1, h: 1 }, 0, item.from === undefined));
      const lead = gesture.length - 1;
      const leadBox = boxes[lead];
      const leadItem = gesture[lead];
      if (leadBox === undefined || leadItem === undefined) continue;
      const to = leadItem.r;
      const moves = resized(leadBox.r, to) || Math.abs(leadBox.r.x - to.x) > 2 || Math.abs(leadBox.r.y - to.y) > 2;
      glyph("pointer");
      await cursorTo(leadBox.r.x + leadBox.r.w, y + leadBox.r.y + leadBox.r.h, travel);
      for (const box of boxes) box.node.classList.add("ob-grab");
      if (moves) glyph(glyphFor(leadBox.r, to));
      await Promise.all([
        ...gesture.map((item, index) => {
          const box = boxes[index];
          return box === undefined ? Promise.resolve() : moveBox(box, item.r, drag);
        }),
        moves ? cursorTo(to.x + to.w, y + to.y + to.h, drag) : wait(clock, drag),
      ]);
      gesture.forEach((item, index) => {
        const box = boxes[index];
        if (box === undefined) return;
        box.node.classList.remove("ob-grab");
        void settle(box, item.part.element);
      });
    }
    glyph("pointer");
  };

  // -- the jobs, one at a time --
  const buildSection = async (slot: Slot) => {
    const element = slot.element;
    if (element === null || !element.isConnected) {
      slot.boxes.forEach(shrink);
      slot.boxes = [];
      slot.state = "gone";
      return;
    }
    slot.state = "building";
    pulse(slot, false);
    const slug = element.getAttribute("data-section-slug") ?? slot.owner ?? "";
    say(`Laying out ${sectionSaid(slug)}`);
    layout();
    const parts = partsOf(element);
    for (const part of parts) hold(part.element);
    // Held whole until now (its parts weren't all drawn yet): from here each part shows as its box hands over.
    show(element, false);
    const real = parts.map((part) => ({ part, r: rectIn(part.element, slot) }));
    const pool = new Map<Role, Array<Box>>();
    for (const box of slot.boxes) pool.set(box.role, [...(pool.get(box.role) ?? []), box]);
    const take = (role: Role) => pool.get(role)?.shift();
    const items: Array<Item> = real.map((each) => ({ ...each, box: take(each.part.role) ?? null }));
    // Parts with no box of their own take a box of a role like theirs (a painted picture is a card) before new ones.
    for (const item of items) {
      if (item.box !== null) continue;
      for (const role of AKIN[item.part.role]) {
        const box = take(role);
        if (box === undefined) continue;
        item.box = { ...box, role: item.part.role };
        break;
      }
    }
    for (const left of pool.values()) left.forEach(shrink);
    slot.boxes = [];
    // With more sections waiting, parts of a kind move together: the pace stays the same.
    await play(slot.node, slot.y, items, queue.some((job) => job.type === "build"), MAX_GESTURES);
    glyph("pointer");
    slot.state = "built";
  };

  // -- an edit's changes to the sections already on the page ("edit") --
  const editLayer = document.createElement("div");
  editLayer.className = "ob-slot";
  editLayer.style.top = "0";
  root.insertBefore(editLayer, cursor);
  /** The sections Claude is at work on (instance ids), each as it was last read. */
  let watched = new Set<string>();
  const snaps = new Map<string, SectionSnap>();
  /** When each part last changed, to tell the page's own changes (a counter ticking) from Claude's. */
  const changedAt = new WeakMap<Element, number>();
  const snapOf = (section: Element): SectionSnap => ({
    parts: partsOf(section).map((part) => ({
      ...part,
      tag: part.element.tagName,
      text: textOf(part),
      classes: part.element.getAttribute("class") ?? "",
      r: rectIn(part.element, PAGE),
      at: layoutRect(part.element),
    })),
    known: new WeakSet(section.querySelectorAll("*")),
  });
  const watch = (ids: ReadonlySet<string>) => {
    watched = new Set(ids);
    for (const id of watched) {
      const section = sectionOf(id);
      if (section !== null && !snaps.has(id)) snaps.set(id, snapOf(section));
    }
    for (const id of Array.from(snaps.keys())) if (!watched.has(id)) snaps.delete(id);
  };
  /**
   * A watched section's DOM changed (HMR brought Claude's save): read it again at once, before the page paints, hold the
   * parts that changed out of sight and queue them to be shown changing.
   */
  const onMutations = (records: ReadonlyArray<MutationRecord>) => {
    if (stopped || ended) return;
    const touched = new Set<string>();
    for (const record of records) {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      if (target === null || target.closest("[data-originkit-overlay]") !== null) continue;
      const id = target.closest("[data-section-id]")?.getAttribute("data-section-id");
      if (id !== null && id !== undefined && watched.has(id)) touched.add(id);
    }
    for (const id of touched) {
      const section = sectionOf(id);
      if (section === null) continue;
      const before = snaps.get(id);
      const after = snapOf(section);
      snaps.set(id, after);
      if (before === undefined) continue;
      const { changes, gone } = changesOf(before, after);
      const now = Date.now();
      const claude = changes.filter(({ now: part }) => {
        const was = changedAt.get(part.element);
        changedAt.set(part.element, now);
        return was === undefined || now - was > CHURN_MS;
      });
      if (claude.length === 0 && gone.length === 0) continue;
      // Each changed part's box shows at once where the part was (a new one's at its corner), so nothing is just gone.
      const items = claude.map(({ before: was, now: part }): Item => {
        hold(part.element);
        const from = was?.r ?? { x: part.r.x, y: part.r.y, w: 1, h: 1 };
        return { part, r: part.r, box: makeBox(editLayer, part.role, from, 0, was === null) };
      });
      const end = queue.findIndex((job) => job.type === "done");
      queue.splice(end === -1 ? queue.length : end, 0, { type: "change", items, gone });
      void pump();
    }
  };
  const observer = mode === "edit" ? new MutationObserver(onMutations) : null;
  observer?.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "src"] });

  const changeParts = async (job: Extract<Job, { readonly type: "change" }>) => {
    // Parts the edit took away: a box where each was, gone.
    for (const old of job.gone.slice(0, MAX_PARTS)) {
      const box = makeBox(editLayer, old.role, old.r, 0, true);
      clock.later(() => shrink(box), 200);
    }
    const items: Array<Item> = job.items.flatMap((item) => {
      // Where it is now: the page may have moved on since.
      if (!item.part.element.isConnected) {
        if (item.box !== null) shrink(item.box);
        show(item.part.element, false);
        return [];
      }
      return [{ ...item, r: rectIn(item.part.element, PAGE) }];
    });
    await play(editLayer, 0, items, queue.some((each) => each.type === "change"), MAX_EDIT_GESTURES);
  };

  const finish = async () => {
    // A section still on its way gets its turn first.
    // oxlint-disable-next-line no-unmodified-loop-condition -- stop() sets it while the loop awaits
    while (waiting.size > 0 && !stopped) await wait(clock, 150);
    if (queue.some((job) => job.type === "build")) {
      queue.push({ type: "done" });
      return;
    }
    ended = true;
    for (const slot of slots) {
      if (slot.state !== "guess" && slot.state !== "writing") continue;
      slot.boxes.forEach(shrink);
      slot.boxes = [];
      slot.h = 0;
      slot.state = "gone";
    }
    // Anything still held (a section that changed under its layout) is shown.
    for (const element of Array.from(held.keys())) show(element, true);
    // An edit about an element the founder picked says Done by it, wherever its last gesture was.
    const pick = mode === "edit" && shown() ? near() : null;
    if (pick !== null && pick.isConnected && !pick.matches("[data-section-id]")) {
      const r = rectIn(pick, PAGE);
      const by = { x: r.x + r.w * 0.5, y: r.y + Math.min(r.h * 0.5, 140) };
      if (Math.hypot(at.x - by.x, at.y - by.y) > 24) await cursorTo(by.x, by.y, 600, false);
    }
    glyph("pointer");
    cursor.classList.add("ob-done");
    say("Done");
    document.documentElement.classList.remove("ob-no-cursor");
    await wait(clock, 1400);
    cursor.style.opacity = "0";
    observer?.disconnect();
    finished = true;
  };

  const pump = async () => {
    if (busy) return;
    busy = true;
    // oxlint-disable-next-line no-unmodified-loop-condition -- stop() sets it while a job awaits
    while (queue.length > 0 && !stopped) {
      const job = queue.shift();
      if (job === undefined) break;
      if (job.type === "build") await buildSection(job.slot);
      else if (job.type === "change") await changeParts(job);
      else await finish();
    }
    busy = false;
    idle();
  };

  /** Waiting on Claude: the cursor says what it's doing (its label's mark turning), drifting over the section being written. */
  const idle = () => {
    if (busy || ended || stopped) return;
    glyph("pointer");
    say(status.says);
  };
  /**
   * Where an edit's cursor is: by the section Claude is writing now (by what the founder picked in it, when they did);
   * else by what they picked (an element, or a section selected); else the section the send is about or last wrote.
   */
  const waitBy = (): Element | null => {
    const picked = near();
    const pick = picked !== null && picked.isConnected ? picked : null;
    if (status.slug !== null) {
      const writing = sectionsOf(status.slug);
      if (pick !== null && writing.some((section) => section.contains(pick))) return pick;
      if (writing[0] !== undefined) return writing[0];
    }
    if (pick !== null) return pick;
    const about = status.about === undefined || status.about === null ? undefined : sectionsOf(status.about)[0];
    if (about !== undefined) return about;
    for (const id of watched) {
      const section = sectionOf(id);
      if (section !== null) return section;
    }
    return null;
  };
  /** A point over the part of `element` in sight (its top when none is): an edit's cursor never scrolls the page. */
  const pointOver = (element: Element) => {
    const r = rectIn(element, PAGE);
    const top = -origin().top;
    const low = Math.max(r.y, top + 80);
    const high = Math.min(r.y + r.h, top + window.innerHeight - 120);
    const y = low < high ? low + (high - low) * Math.random() : r.y + Math.min(r.h * 0.4, 120);
    return { x: r.x + r.w * (0.2 + Math.random() * 0.6), y };
  };
  const shown = () => cursor.style.opacity === "1";
  let waitingBy: Element | null = null;
  const driftEdit = () => {
    const target = waitBy();
    if (target === null) {
      cursor.style.opacity = "0";
      return;
    }
    // A new place to be (Claude began writing another section): the cursor goes there and the page brings it into view,
    // unless the founder scrolled a moment ago; then it wanders over what's in sight of it.
    const moved = target !== waitingBy;
    waitingBy = target;
    const r = rectIn(target, PAGE);
    const point = moved ? { x: r.x + r.w * 0.5, y: r.y + Math.min(r.h * 0.35, 140) } : pointOver(target);
    if (!shown()) {
      void cursorTo(point.x, point.y, 0, moved);
      cursor.style.opacity = "1";
      return;
    }
    void cursorTo(point.x, point.y, moved ? 900 : 1600, moved);
  };
  const drift = () => {
    if (stopped) return;
    clock.later(drift, 2600);
    if (busy || ended) return;
    idle();
    if (mode === "edit") {
      driftEdit();
      return;
    }
    // Over the section being written; while Claude plans and thinks (none yet), over any part of the page's blueprint in
    // sight, so it roams the whole page rather than the first section's corner.
    const writing = slots.find((slot) => slot.state === "writing");
    const top = -origin().top;
    const bottom = top + window.innerHeight;
    const parts = (writing === undefined ? slots.filter((slot) => slot.state === "guess") : [writing]).flatMap((slot) => slot.boxes.map((box) => ({ slot, box })));
    const inSight = parts.filter(({ slot, box }) => slot.y + box.r.y + box.r.h > top + 60 && slot.y + box.r.y < bottom - 100);
    const from = writing === undefined && inSight.length > 0 ? inSight : parts;
    const pick = from[Math.floor(Math.random() * from.length)];
    if (pick === undefined) {
      // No blueprint left to work over (the page loaded again part way, with sections already on it: it has no guesses,
      // and those come only for a page that starts empty): over a section in sight, never scrolling the page, so the
      // cursor stays in view and at work rather than parked where the page used to be (3 Dec 2026: 90s of nothing).
      const sights = Array.from(document.querySelectorAll("[data-section-id]")).filter((section) => {
        const r = rectIn(section, PAGE);
        return r.y + r.h > top + 60 && r.y < bottom - 100;
      });
      const section = sights[Math.floor(Math.random() * sights.length)];
      if (section === undefined) return;
      const point = pointOver(section);
      const away = at.y < top || at.y > bottom;
      void cursorTo(point.x, point.y, away ? 0 : 1600, false);
      return;
    }
    const { slot, box } = pick;
    void cursorTo(box.r.x + box.r.w * (0.2 + Math.random() * 0.6), slot.y + box.r.y + box.r.h * (0.3 + Math.random() * 0.5), 1600);
  };

  /** Sections the builder said arrived, by id, until when each is waited for (HMR brings it a moment after site.json). */
  const waiting = new Map<string, number>();
  let watching = 0;
  /** Each arrived section, once it renders, held out of sight whole and queued to take its blueprint's place. */
  const takeArrivals = () => {
    cancelLater(watching);
    for (const [id, until] of waiting) {
      const element = document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`);
      if (element === null || element.getBoundingClientRect().height < 8) {
        if (Date.now() > until) waiting.delete(id);
        continue;
      }
      waiting.delete(id);
      const slug = element.getAttribute("data-section-slug") ?? id;
      const slot = slotFor(slug);
      // The section's own slot follows its element from now on.
      slot.element = element;
      slot.state = "arrived";
      pulse(slot, false);
      hold(element);
      const end = queue.findIndex((job) => job.type === "done");
      queue.splice(end === -1 ? queue.length : end, 0, { type: "build", slot });
    }
    layout();
    void pump();
    if (waiting.size > 0 && !stopped) watching = clock.later(takeArrivals, 150);
  };

  // The page plan: a guess of the page while Claude hasn't written anything yet.
  if (mode === "build" && document.querySelector("[data-section-id]") === null) FIRST_GUESS.forEach((kind, index) => newSlot(kind, null, index * 260));
  layout();
  if (mode === "build") {
    // In sight from the start, wherever the page is scrolled (one loaded again part way keeps its place).
    at = { x: at.x, y: -origin().top + 240 };
    void cursorTo(at.x, at.y, 0);
    cursor.style.opacity = "1";
  }
  // An edit draws over sections where they are: nothing to stack.
  if (mode === "build") keepLaidOut();
  clock.later(drift, mode === "build" ? 900 : 2600);
  idle();

  return {
    /** What Claude is doing now (the builder's `build-status`). */
    status: (next: BuildStatus) => {
      const scaleChanged = next.scale !== status.scale;
      status = next;
      if (scaleChanged && moving === null) cursor.style.transform = transformAt(at.x, at.y);
      if (mode === "edit") {
        // The sections Claude has written, and every instance of the one it's writing now and the one it's about.
        const ids = new Set(next.live ?? []);
        for (const slug of [next.slug, next.about ?? null]) {
          if (slug === null) continue;
          for (const section of sectionsOf(slug)) {
            const id = section.getAttribute("data-section-id");
            if (id !== null) ids.add(id);
          }
        }
        watch(ids);
        // An edit's label says what Claude does now, gestures or not.
        if (!ended) say(next.says);
        if (!next.done && !busy && (!shown() || waitBy() !== waitingBy)) driftEdit();
      } else if (next.slug !== null) {
        const slot = slotFor(next.slug);
        if (slot.state === "writing") {
          for (const other of slots) if (other !== slot && other.state === "writing") pulse(other, false);
          pulse(slot, true);
        }
      }
      if (next.done && !ended && !queue.some((job) => job.type === "done")) {
        queue.push({ type: "done" });
        void pump();
      }
      idle();
    },
    /** Sections just put on the page: each, once it renders, takes its blueprint's place, in turn. */
    arrived: (instanceIds: ReadonlyArray<string>) => {
      for (const id of instanceIds) if (!waiting.has(id)) waiting.set(id, Date.now() + ARRIVAL_WAIT_MS);
      takeArrivals();
    },
    /** Whether the end's Done has shown and gone: a new send needs a new cursor. */
    finished: () => finished,
    stop: () => {
      stopped = true;
      document.documentElement.classList.remove("ob-no-cursor");
      observer?.disconnect();
      clock.cancelFrame(layoutFrame);
      cancelLater(watching);
      for (const animation of looping) animation?.cancel();
      for (const element of Array.from(held.keys())) show(element, false);
      window.removeEventListener("wheel", noteScroll);
      window.removeEventListener("touchmove", noteScroll);
      window.removeEventListener("keydown", noteScroll);
      root.remove();
    },
  };
};

/** A first build's blueprint, in the build's copy of the page. */
export const makeBuildPlayer = (clock: BuildClock) => makePlayer(clock, "build", () => null);
/** Claude's cursor over the project's own page while a chat send changes it: each part it changed shown changing. */
export const makeEditPlayer = (clock: BuildClock, near: () => Element | null) => makePlayer(clock, "edit", near);

export type BuildPlayer = ReturnType<typeof makePlayer>;

// ---- a pick's words, as the page shows them ---------------------------------------------------------------------------

/** What `shownText` reads of a node: a DOM node has all of it (a test's stand-in only what it needs). */
export type TextNode = {
  readonly nodeType: number;
  readonly nodeValue: string | null;
  readonly tagName?: string;
  readonly childNodes: ArrayLike<TextNode>;
};

// Tags whose words the page never shows as text.
const UNSHOWN = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT", "TITLE", "HEAD"]);
// Where `display` can't be read: the tags a browser draws as blocks.
const BLOCK_TAGS = new Set(
  "ADDRESS ARTICLE ASIDE BLOCKQUOTE DD DIV DL DT FIELDSET FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION TABLE TD TH TR UL".split(" "),
);

/**
 * An element's words as the page shows them (innerText's way, but read from the markup and each element's `display`,
 * so it works on an element that's hidden or off screen too): a space between blocks (anything not drawn inline: a
 * flex or grid item is a block too) and for a <br>, inline elements joined as they're drawn, whitespace collapsed; what
 * `display: none` hides inside it isn't read. `textContent` ran blocks' words together ("BristolBaked while").
 * `displayOf` answers an element's computed `display` ("" when unknown: then its tag decides). Reading stops once about
 * `limit` characters are read (a pick's words are cut short anyway).
 */
export const shownText = (root: TextNode, displayOf: (element: TextNode) => string, limit = Number.POSITIVE_INFINITY): string => {
  const out: Array<string> = [];
  let read = 0;
  const walk = (node: TextNode, top: boolean) => {
    if (read > limit) return;
    if (node.nodeType === 3) {
      out.push(node.nodeValue ?? "");
      read += (node.nodeValue ?? "").length;
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = (node.tagName ?? "").toUpperCase();
    if (UNSHOWN.has(tag)) return;
    if (tag === "BR") {
      out.push(" ");
      return;
    }
    const display = top ? "" : displayOf(node);
    if (display === "none") return;
    const block = display === "" ? BLOCK_TAGS.has(tag) : !display.startsWith("inline") && display !== "contents";
    if (block) out.push(" ");
    for (let index = 0; index < node.childNodes.length; index += 1) {
      const child = node.childNodes[index];
      if (child !== undefined) walk(child, false);
    }
    if (block) out.push(" ");
  };
  walk(root, true);
  return out.join("").replace(/\s+/g, " ").trim();
};

/** `text` at most `max` characters, cut at a word's end with "…" (mid-word only when one word is longer than half). */
export const wordsUpTo = (text: string, max: number): string => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const kept = space > max / 2 ? cut.slice(0, space) : cut;
  return `${kept.replace(/[\s,;:–—-]+$/, "")}…`;
};
