"use client";

// OriginKit Builder's link to this page while it runs in the builder's preview (`next dev` only; layout.tsx leaves it
// out of production builds). The builder asks for a lasting outline on the section it has selected, turns on a pick
// mode (its Select and Edit tools) in which any element inside a section is picked, Shift-click adding or taking off
// more, and in Edit a picked text typed over in place, asks about areas of the page, and moves between the site's
// pages. The builder manages this file.
//
// Builder → page: { source: "originkit-builder", type: "highlight", instanceId|null, also?, picks? } (also: more sections
//                   outlined with it; picks: [{ instanceId, layer }], the elements a running chat send is about, outlined
//                   once their picks are let go, and where Claude's cursor waits)
//                 | { …, type: "navigate", path } (a page's path: "/", "/about")
//                 | { …, type: "edit-mode", on, blocked, kind?, adding?, reviewMark? } (blocked: { [instanceId]: why it can't be edited now };
//                   kind "select" picks only, "edit" (the default) also types text over on a double-click or Enter;
//                   adding: listening clicks add picks; reviewMark: pen (a drag draws, Shift-drag an arrow) or select (a
//                   press picks as Select's does; "arrow", an older builder's, draws arrows))
//                   A drawing posts review-start { id }, then review-shot { id, data, ink } with a WebP and any marked element.
//                 | { …, type: "text-revert" } (puts back the text of the last edit the builder couldn't keep)
//                 | { …, type: "edit-picked" } (the Select bar's Edit text: the picked element's text becomes typeable)
//                 | { …, type: "deselect" } (lets go of the picked elements)
//                 | { …, type: "unpick", index } (lets go of one pick, by its place in the order picked, from 0)
//                 | { …, type: "pick-parent" } (the inspector's Select parent: the picked element's parent, inside its section)
//                 | { …, type: "style-preview", property, value } (the inspector's live preview of a change on the picked
//                   element: an inline style, value null to take one off; all of them go once its classes change, when the
//                   edit lands by HMR, or on "style-preview-clear")
//                 | { …, type: "style-preview-clear" }
//                 | { …, type: "area-query", id, rect } (an area dragged over the page, in its viewport px: which sections
//                   it overlaps, and how far the page is scrolled)
//                 | { …, type: "scroll-by", dx, dy } (the wheel over the builder's area layer, which covers this page)
//                 | { …, type: "area-mode", on } (Ask about an area on: the capture's library and fonts load ahead)
//                 | { …, type: "capture-area", id, rect, scale } (a PNG of the area drawn from the DOM, when the builder
//                   can't capture its window: app/_originkit/capture.ts, a stub without modern-screenshot)
//                 | { …, type: "working", sections, live? } (sections: { [instanceId]: what it says }: the sections a
//                   theme match is restyling, veiled so a half-restyled one isn't taken for the result; those in live,
//                   the ones Claude is writing, show as they're written with a ring and a corner tag instead)
//                 | { …, type: "scroll-to", y } (after the builder reloaded the frame: where the page was)
//                 | { …, type: "arrived", instanceIds, follow } (sections just put on the page: each is uncovered with a
//                   short reveal once it renders; follow: Claude is building, so the page scrolls to it unless the visitor
//                   scrolled in the last 4s; while a build's blueprint is drawn, its section takes the blueprint's place)
//                 | { …, type: "build-status", says, slug, done, scale, reviewing? } (a first build's copy: what Claude is doing now,
//                   the section it's writing, whether the build ended, the frame's scale; the first one starts the
//                   blueprint of app/_originkit/build.ts over the page, which takes the arrivals from then on)
//                 | { …, type: "claude-status", says, slug, about, done, scale, reviewing? } (a chat send changing the project's page:
//                   what Claude is doing, the section it's writing now, else the one it's about or last wrote; Claude's cursor of app/_originkit/build.ts shows each
//                   part of the "working" live sections that changes, changing; done: the send ended; reviewing, on
//                   either: the design jury is reviewing the page, and generative.ts walks its sections with a scan)
//                 | { …, type: "scroll-to-section", instanceId, bring?, follow? } (the builder's page plan and Layers: bring
//                   that section into view; "show" only if it's out of it; follow: Claude is at work on it, so to the
//                   middle of the screen when it's out of sight, unless the visitor scrolled in the last 4s)
//                 | { …, type: "motion-replay", instanceId, remount } (the Motion panel's Replay: the section's entrance
//                   again; remount when its motion is React's (motion's props), done by app/_originkit/section.tsx)
//                 | { …, type: "slow-motion", on } (the Motion panel's 0.25×: the page's animations at a quarter speed)
//                 | { …, type: "layers-watch", on } (the builder's Layers: while on, "layers" now and as the page changes)
//                 | { …, type: "layer-show", layers, bring } (the layers picked there, [{ instanceId, id }]: outlined, and
//                   the last brought into view: "show" only if it's out of it, "centre" to the middle, "stay" not)
//                 | { …, type: "layer-hover", instanceId|null, id? } (a row pointed at there: outlined, thin)
//                 | { …, type: "layer-marks", hidden, locked } (its eye and lock, [{ instanceId, id? }], no id the whole
//                   section: hidden isn't shown in this frame, locked can't be picked in it; the code is never changed)
//                 | { …, type: "pick-layers", layers, bring } (layers picked there while a tool picks: they're its picks)
//                 | { …, type: "draw", on, fresh?, now?, plot? } (a Canvas design being built: each save's new parts appear one
//                   after another, answered by "drawing"; fresh: its frame is still empty, so the next change draws all;
//                   now: all of them at once; plot: the builder plots them on its sheet first, so the first waits for it)
//                 | { …, type: "motion-pause", paused, hold? } (no one is watching the preview: the page's frames, endless
//                   animations and videos hold until it's false; public/originkit-motion.js, the page's motion gate,
//                   which layout.tsx loads before the page's own code; hold, a Canvas frame's: its first seconds run a
//                   frame a second at most before it freezes)
//                 | { …, type: "screen", height } (how tall a screen the page takes its vh from, null the frame's own:
//                   app/_originkit/screen.ts listens, not this file)
//                 | { …, type: "clear-selection" } (the builder used the selected text: the page's selection goes)
//                 | { …, type: "replace-copy", text } (a rewrite tried on the selected words: written over them at once,
//                   in place of the one tried before, only the text nodes' data changed, so React keeps its nodes;
//                   "text-selected" says the rewrite's new rect, and again as the page scrolls; a press in the page puts
//                   the words back, as clear-selection does)
//                 | { …, type: "copy-untry" } (the builder let the popup go: the tried words put back)
//                 | { …, type: "copy-keep" } (the tried rewrite is being written into the code: it stays on the page)
//                 | { …, type: "copy-revert" } (the code couldn't take it: the words put back)
//                 | { …, type: "copy-settle" } (the code took it: the nodes the section's re-render leaves alone
//                   are put back, see watchCopy)
//                 | { …, type: "comment-pins", pins, mode, open, draft } (the page's comments: pins [{ id, section|null,
//                   fx, fy, label, mark, tone, area?, picks?, own? }], drawn by app/_originkit/comments.ts, what an open one is
//                   about outlined; mode: a click comments on an element, a drag on what it touches;
//                   open: the pin whose card is open; draft: the new comment's pin while it's written)
// Page → builder: { source: "originkit-site", type: "ready", path, design } (path: the page's path, on every load;
//                   design: the Canvas design the page draws (/originkit-canvas/<id>), null on any other page, Next's 404
//                   for a design the route doesn't know yet included)
//                 | { …, type: "navigated", path } (a client navigation to another path: a link, or "navigate")
//                 | { …, type: "drawing", design, marks } (the parts being drawn: { x, y, width, height, delay, picture?,
//                   kind, ink? }, kind as the sheet labels it, ink the box its words' letters take)
//                 | { …, type: "design-size", design, width, height, drawn? } (a Canvas design's page: how big what it
//                   draws is, its scroll size in CSS px, and `drawn` the height of the design's own content, on load and
//                   whenever it changes, settled for 400ms: the Canvas grows the design's frame to show all of it, and
//                   fits a copy of a page's section to its own height)
//                 | { …, type: "board-zoom", x, y, deltaY, deltaMode, pinch } (posted by app/_originkit/board-zoom.ts,
//                   not this file, which starts before the app: a Canvas frame's page, its address's flag, or one a
//                   design is tried on, only: a pinch or ⌘-scroll over it, which zooms the board around that point, in
//                   the page's viewport px, never this page; a plain scroll still scrolls the page)
//                 | { …, type: "scrolled", y } (where the page is scrolled, after it settles; kept for a reload)
//                 | { …, type: "active" } (a pointer move, pointer down, key, wheel or touch in the page, at most every 2s:
//                   the builder's idle hold counts it as the person's input)
//                 | { …, type: "cursor-done" } (after a claude-status with done: Claude's cursor has said Done and gone,
//                   or there was none; the builder's settled reload waits for it)
//                 | { …, type: "in-view", instanceId } (the section under the line a third of the way down the
//                   viewport, or the nearest one; null with none; sent on load and whenever it changes as the page
//                   scrolls, resizes or its sections change: the builder's Outline marks it)
//                 | { …, type: "element-selected", instanceId, slug, tag, classes, text, src?, editable, rect, style }
//                   (edit mode's pick, again whenever its box, classes or text change; rect in the page's viewport px,
//                   style the computed { fontSize, fontWeight, textAlign }; computed the inspector's computed values by
//                   CSS property; parentable whether Select parent has a parent to go to; src the image's own, not
//                   next/image's URL; motion its computed transition-* and animation-* values; others the other picks
//                   of a Shift-click, in the order picked, each { instanceId, slug, tag, classes, text, src?, rect }; layer each one's place under its section, as
//                   "layers" has it)
//                 | { …, type: "element-deselected" }
//                 | { …, type: "picked-again" } (a plain click on what's picked already: the bar's field takes the keyboard)
//                 | { …, type: "element-hovered", instanceId|null, layer? } (what the pointer is over while a tool picks)
//                 | { …, type: "text-edit", instanceId, slug, tag, before, after, index, count } (a typed-over text, committed with
//                   Enter or by leaving it, whitespace-normalised; Escape puts the old text back and sends nothing)
//                 | { …, type: "edit-cancelled" } (Escape in edit mode, nothing being typed)
//                 | { …, type: "typing-started" } (a picked text is being typed over: the keyboard is the page's)
//                 | { …, type: "shift-down" } / { …, type: "shift-up" } (Shift pressed / let go in pick mode: the
//                   builder's Select bar lets a Shift-click through to the page while Shift is held)
//                 | { …, type: "area-info", id, instanceIds, scrollX, scrollY } (the answer to "area-query": the distinct
//                   data-section-ids whose boxes the area overlaps, top first)
//                 | { …, type: "area-shot", id, data } (the answer to "capture-area": a PNG data URL, or null)
//                 | { …, type: "shortcut", name } (pressed in the page, not in a field, the builder's keys: "ask-area" for A, an
//                   area; "palette" for ⌘K, its command menu; "toggle-sidebar" for ⌘B, its Files sidebar; "toggle-chat" for ⌥⌘B, its Claude panel; "database" for ⌘⇧B, its Database view; "select" for S, its
//                   Select tool; "edit" for T, its Edit tool; "comment" for C, its comment mode; "comment-pins" for ⇧C,
//                   its pins shown or hidden; "full-preview" for
//                   ⌘\, its full preview; "preview" for ⌘P, its full preview too (a Canvas Preview's close); "undo" for ⌘Z, which puts the copy popup's last change back, else the project's Undo; "redo" for ⌘⇧Z, the project's Redo; "escape" for
//                   Escape outside the Select tool, which leaves the full preview)
//                 | { …, type: "arrow", key: "left" | "right" } (← or → with no modifier, outside a field and the Select
//                   tool, that the page didn't take itself: a Canvas Preview's previous and next design)
//                 | { …, type: "layers", sections } (while watched: [{ instanceId, layers }], what each section is made of,
//                   each layer { id: its place under the section, "0.2.1"; kind: "frame" | "stack" | "text" | "link" |
//                   "image" | "component"; name; children? })
//                 | { …, type: "pick-drag", on } (a drag in Select or Edit began or ended: the box that picks)
//                 | { …, type: "text-selected", instanceId, slug, tag, text, before, prefix, suffix, index, count, rect,
//                   locked? } (locked: in a section or layer locked in the Layers, so no rewrite is offered)
//                   (text selected in a section outside the Select tool, once the pointer or key lets go, and again as the
//                   page scrolls: text the selection, whitespace-normalised; before the text it sits in (its one text node,
//                   else the element holding it all), prefix and suffix that text's raw parts around the selection, index
//                   of count which of the section's texts reading `before` it is; rect in the page's viewport px)
//                 | { …, type: "text-deselected" } (that selection is gone)
//                 | { …, type: "comment-place", section|null, fx, fy, fw?, fh?, picks?, x, y } (a click or a drag in comment
//                   mode: on a section, at fractions of its box, else the page's; picks: the elements it's about
//                   [{ section, path, tag, text }]; x, y in the viewport px)
//                 | { …, type: "comment-open", id, x, y } (a comment's pin pressed)
//                 | { …, type: "comment-spot", id, spot|null } (where the open comment's pin is now, as the page moves)
//                 (and { …, type: "issues", count, broken, message? } from instrumentation-client.ts, which runs even when
//                 the page fails to load and this never mounts, and hides Next's dev overlay in the frame)
// A reload (the builder reloads once Claude's work has ended) keeps the scroll position: the page says where it is
// scrolled, and the builder sends that back once the reloaded page is ready.
// Escape inside the page lets go of the picked elements, then ends the pick mode here.
//
// ponytail: the builder's Select and Annotate modes are gone; app/_originkit/annotate.tsx (Agentation) is still generated
// and Agentation still installed, but nothing here mounts it. Delete both server-side once Annotate is surely not back.

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { type TextNode, shownText, wordsUpTo } from "./build";
import { type GenerativePlayer, makeGenerativeEditPlayer } from "./generative";
import { makeSheetBuildPlayer, plotLead, type SheetBuildPlayer } from "./sheet";
import { captureArea, prepareCapture } from "./capture";
import { type PagePin, type Picking, type PinDraft, startComments } from "./comments";

const SECTION = "[data-section-id]";

// The page's motion gate (public/originkit-motion.js, loaded by layout.tsx before anything else): the builder's
// motion-pause goes to it, and the bridge's own drawing and timers use the browser's frames and timers, which never wait
// on it (paused, the gate freezes the page's frames and timers). A layout from before the gate has none: frames and
// timers are the browser's and the pause does nothing.
type MotionGate = {
  readonly setPaused: (paused: boolean, hold?: boolean) => void;
  /** The page's address asked for it to start paused (a Canvas frame's): what it goes back to when the bridge goes. */
  readonly startPaused?: boolean;
  readonly native: {
    readonly request: (callback: FrameRequestCallback) => number;
    readonly cancel: (id: number) => void;
    readonly setTimeout?: (callback: () => void, ms?: number) => number;
    readonly clearTimeout?: (id: number) => void;
  };
};
const motionGate = () => (window as { originkitMotion?: MotionGate }).originkitMotion;
const nativeFrames = () =>
  motionGate()?.native ?? { request: (callback: FrameRequestCallback) => requestAnimationFrame(callback), cancel: (id: number) => cancelAnimationFrame(id) };
const later = (callback: () => void, ms?: number) => (motionGate()?.native.setTimeout ?? window.setTimeout)(callback, ms);
const cancelLater = (id: number) => (motionGate()?.native.clearTimeout ?? window.clearTimeout)(id);
/** The timers and frames Claude's cursor (app/_originkit/build.ts) runs on: the browser's, never the gate's. */
const playerClock = {
  later,
  cancelLater,
  frame: (callback: FrameRequestCallback) => nativeFrames().request(callback),
  cancelFrame: (id: number) => nativeFrames().cancel(id),
};
// A page's path: one as site.json has them, or an imported codebase's ("/docs/intro"); anything else from the builder is ignored.
const PAGE_PATH = /^\/(?:[\w.~%@-]+(?:\/[\w.~%@-]+)*)?$/;
// Drawn over the founder's own colours, so it brings its own: an indigo line with a white-on-indigo tag.
const LINE = "#6366f1";
const BLOCKED_LINE = "#71717a";

type Box = { readonly frame: HTMLDivElement; readonly tag: HTMLDivElement };

const makeBox = (): Box => {
  const frame = document.createElement("div");
  frame.setAttribute("data-originkit-overlay", "");
  Object.assign(frame.style, {
    position: "fixed",
    zIndex: "2147483646",
    pointerEvents: "none",
    boxSizing: "border-box",
    border: `2px solid ${LINE}`,
    display: "none",
  });
  const tag = document.createElement("div");
  Object.assign(tag.style, {
    position: "absolute",
    left: "-2px",
    top: "-2px",
    padding: "2px 6px",
    background: LINE,
    color: "#ffffff",
    font: "500 11px/14px ui-sans-serif, system-ui, sans-serif",
    letterSpacing: "0",
    borderRadius: "0 0 4px 0",
    whiteSpace: "nowrap",
  });
  frame.append(tag);
  document.body.append(frame);
  return { frame, tag };
};

const SVG_NS = "http://www.w3.org/2000/svg";

/** A padlock at the tag's 11px, in its white: a locked section's or layer's tag says so before its words. */
const lockGlyph = () => {
  const svg = document.createElementNS(SVG_NS, "svg");
  for (const [name, value] of Object.entries({ viewBox: "0 0 24 24", width: "10", height: "10", fill: "none", stroke: "currentColor", "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) {
    svg.setAttribute(name, value);
  }
  Object.assign(svg.style, { display: "inline-block", verticalAlign: "-1px", marginRight: "4px" });
  const body = document.createElementNS(SVG_NS, "rect");
  for (const [name, value] of Object.entries({ x: "4", y: "11", width: "16", height: "10", rx: "2" })) body.setAttribute(name, value);
  const shackle = document.createElementNS(SVG_NS, "path");
  shackle.setAttribute("d", "M8 11V7a4 4 0 0 1 8 0v4");
  svg.append(body, shackle);
  return svg;
};

/** A box's tag says `label`, after a padlock when it's `locked`; written only when that changes (it's placed each frame). */
const sayOnTag = (box: Box, label: string, locked: boolean) => {
  const said = `${locked ? "locked:" : ""}${label}`;
  if (box.tag.dataset.said === said) return;
  box.tag.dataset.said = said;
  box.tag.replaceChildren(...(locked ? [lockGlyph()] : []), label);
};

const place = (box: Box, element: Element | null, label: string, line: string = LINE, locked = false) => {
  const rect = element?.isConnected === true ? element.getBoundingClientRect() : undefined;
  // Nothing to outline: no element, or one that takes no room (hidden).
  if (element === null || rect === undefined || (rect.width === 0 && rect.height === 0)) {
    box.frame.style.display = "none";
    return;
  }
  Object.assign(box.frame.style, {
    display: "block",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    borderColor: line,
  });
  sayOnTag(box, label, locked && label !== "");
  box.tag.style.display = label === "" ? "none" : "block";
  box.tag.style.background = line;
};

// What Select and Edit have under the pointer: washed in the line's own colour, stronger at its left.
const wash = (line: string) => `linear-gradient(100deg, ${line}5c, ${line}1a)`;
/** The line's width: it's drawn outside the element, so it never lies on its words. */
const LINE_PX = 2;
/** How far a pick's number hangs out of its corner: half of its 18. */
const BADGE_OUT = 9;
/** Its tag's height and the space to it. */
const TAG_ROOM = 22;

/** An element's own corners, for a line round it: a button's or a picture's are followed, a square one's barely rounded. */
const cornersOf = (element: Element) => {
  const { borderTopLeftRadius, borderTopRightRadius, borderBottomRightRadius, borderBottomLeftRadius } = getComputedStyle(element);
  return [borderTopLeftRadius, borderTopRightRadius, borderBottomRightRadius, borderBottomLeftRadius]
    .map((corner) => (corner === "" || corner === "0px" ? "3px" : `calc(${corner.split(" ")[0]} + ${LINE_PX}px)`))
    .join(" ");
};

/** Places the outline of a picked element round it, following its corners; at the page's edges it stays in view. */
const placePick = (box: Box, element: Element | null, label: string, line: string, locked = false) => {
  place(box, element, label, line, locked);
  if (element === null || !element.isConnected) return;
  const { left, top, right, bottom } = element.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const x = Math.max(left - LINE_PX, Math.min(left, 0));
  const y = Math.max(top - LINE_PX, Math.min(top, 0));
  Object.assign(box.frame.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${Math.min(right + LINE_PX, Math.max(right, clientWidth)) - x}px`,
    height: `${Math.min(bottom + LINE_PX, Math.max(bottom, clientHeight)) - y}px`,
    borderRadius: cornersOf(element),
  });
  // A number is a round badge on the corner, clear of the words; at the page's edge, inside it.
  Object.assign(box.tag.style, {
    left: x >= BADGE_OUT ? `${-BADGE_OUT - LINE_PX}px` : "2px",
    top: y >= BADGE_OUT ? `${-BADGE_OUT - LINE_PX}px` : "2px",
    boxSizing: "border-box",
    minWidth: "18px",
    textAlign: "center",
    borderRadius: "9px",
  });
};

/**
 * Places the highlight of the element under the pointer: a dotted edge round a wash, and its words, when it has any,
 * outside it: over its right end, where a line above seldom reaches (its left when it's the narrower), else under it.
 */
const placeHover = (box: Box, element: Element | null, label: string, line: string, locked = false) => {
  placePick(box, element, label, line, locked);
  if (element === null || !element.isConnected) return;
  box.frame.style.backgroundImage = wash(line);
  if (label === "") return;
  const { top, bottom, width } = element.getBoundingClientRect();
  const over = top >= TAG_ROOM + LINE_PX;
  const under = !over && bottom + TAG_ROOM + LINE_PX <= window.innerHeight;
  const end = width > box.tag.offsetWidth;
  Object.assign(box.tag.style, {
    left: end ? "auto" : `${-LINE_PX}px`,
    right: end ? (over || under ? `${-LINE_PX}px` : "4px") : "auto",
    top: over ? `${-TAG_ROOM - LINE_PX}px` : under ? `calc(100% + ${LINE_PX + 4}px)` : "4px",
    borderRadius: "4px",
  });
};

type Veil = { readonly frame: HTMLDivElement; readonly sweep: HTMLDivElement; readonly pill: HTMLDivElement };

const VEIL_STYLE_ID = "originkit-veil-style";
// A press that moves this far is a drag (an area in the Select tool), not a click.
const DRAG_PX = 6;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A neutral wash over a section with a light band sweeping across it (still under reduced motion) and a pill saying
 * what's happening to it; it follows the section like the outlines. Neutral greys and white, so it reads on any theme.
 */
const makeVeil = (): Veil => {
  if (document.getElementById(VEIL_STYLE_ID) === null) {
    const style = document.createElement("style");
    style.id = VEIL_STYLE_ID;
    style.textContent =
      "@keyframes originkit-veil-dot{0%,100%{opacity:.35}50%{opacity:1}}" +
      "@keyframes originkit-veil-sweep{0%{background-position:130% 0}100%{background-position:-30% 0}}" +
      "@media (prefers-reduced-motion:reduce){[data-originkit-veil-dot],[data-originkit-veil-sweep]{animation:none!important}}";
    document.head.append(style);
  }
  const frame = document.createElement("div");
  frame.setAttribute("data-originkit-overlay", "");
  frame.setAttribute("data-originkit-veil", "");
  Object.assign(frame.style, {
    position: "fixed",
    zIndex: "2147483645",
    pointerEvents: "none",
    overflow: "hidden",
    background: "rgba(128, 128, 128, 0.16)",
    backdropFilter: "blur(2px) saturate(0.6)",
    display: "none",
  });
  const sweep = document.createElement("div");
  sweep.setAttribute("data-originkit-veil-sweep", "");
  Object.assign(sweep.style, {
    position: "absolute",
    inset: "0",
    background: "linear-gradient(105deg, transparent 35%, rgba(255, 255, 255, 0.3) 50%, transparent 65%)",
    backgroundSize: "250% 100%",
    animation: "originkit-veil-sweep 1.6s cubic-bezier(0.22, 1, 0.36, 1) infinite",
  });
  const pill = document.createElement("div");
  Object.assign(pill.style, {
    position: "absolute",
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    // Big for a page: the builder draws the frame scaled down (58% for a laptop page in a small window).
    padding: "10px 20px",
    background: "rgba(24, 24, 27, 0.88)",
    color: "#fafafa",
    border: "1px solid rgba(255, 255, 255, 0.12)",
    font: "500 20px/24px ui-sans-serif, system-ui, sans-serif",
    letterSpacing: "0",
    borderRadius: "999px",
    whiteSpace: "nowrap",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.28)",
  });
  const dot = document.createElement("span");
  dot.setAttribute("data-originkit-veil-dot", "");
  Object.assign(dot.style, {
    width: "10px",
    height: "10px",
    borderRadius: "999px",
    background: "#fafafa",
    animation: "originkit-veil-dot 1.2s ease-in-out infinite",
  });
  const text = document.createElement("span");
  pill.append(dot, text);
  frame.append(sweep, pill);
  document.body.append(frame);
  return { frame, sweep, pill };
};

/**
 * A veil's two looks: over a section being restyled, the wash, sweep and a big pill in its middle; round one Claude is
 * writing (live), only a ring (dark and light, so it reads on any page) and the pill small in its top left corner, so
 * the section is seen as it's built.
 */
const lookVeil = (veil: Veil, live: boolean) => {
  if (veil.frame.hasAttribute("data-originkit-live") === live) return;
  veil.frame.toggleAttribute("data-originkit-live", live);
  Object.assign(veil.frame.style, {
    background: live ? "transparent" : "rgba(128, 128, 128, 0.16)",
    backdropFilter: live ? "none" : "blur(2px) saturate(0.6)",
    boxShadow: live ? "inset 0 0 0 2px rgba(24, 24, 27, 0.7), inset 0 0 0 4px rgba(255, 255, 255, 0.7)" : "none",
  });
  veil.sweep.style.display = live ? "none" : "block";
  Object.assign(veil.pill.style, live ? { left: "16px", transform: "none", padding: "6px 14px", font: "500 16px/20px ui-sans-serif, system-ui, sans-serif" } : { left: "50%", transform: "translateX(-50%)", padding: "10px 20px", font: "500 20px/24px ui-sans-serif, system-ui, sans-serif" });
};

const placeVeil = (veil: Veil, element: Element | null, label: string, live: boolean) => {
  if (element === null || !element.isConnected) {
    veil.frame.style.display = "none";
    return;
  }
  // Coming into sight (after its section's reveal, or once the section renders), it fades in.
  if (veil.frame.style.display === "none" && !reducedMotion()) veil.frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  lookVeil(veil, live);
  const rect = element.getBoundingClientRect();
  Object.assign(veil.frame.style, {
    display: "block",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  });
  // The pill stays in sight while the section scrolls past, within the section.
  const inset = live ? 16 : 24;
  const top = Math.min(Math.max(inset, inset - rect.top), Math.max(inset, rect.height - (live ? 52 : 68)));
  veil.pill.style.top = `${top}px`;
  const text = veil.pill.lastChild;
  if (text !== null && text.textContent !== label) text.textContent = label;
};

// A section's reveal: how long the wipe takes, and how long it waits for a followed section's scroll to land.
const REVEAL_MS = 520;
const FOLLOW_SETTLE_MS = 360;
// How long a section the builder said arrived is waited for (HMR brings it a moment after site.json changes).
const ARRIVAL_WAIT_MS = 10_000;
// A visitor who scrolled this recently isn't scrolled to a new section.
const OWN_SCROLL_MS = 4000;
// A reloaded page's place (`holdScroll`): held until nothing pulls it away for this long, and never longer than the max.
const HOLD_QUIET_MS = 1500;
const HOLD_MAX_MS = 8000;

/** A section that just arrived, waiting to render, covered, or being uncovered. */
type Arrival = { follow: boolean; until: number; cover?: HTMLDivElement; startAt?: number; started?: boolean };

/** The page's own background, for a cover that reads as the section not drawn yet. */
const pageBackground = () => {
  for (const element of [document.body, document.documentElement]) {
    const colour = window.getComputedStyle(element).backgroundColor;
    if (colour !== "" && colour !== "transparent" && colour !== "rgba(0, 0, 0, 0)") return colour;
  }
  return "#ffffff";
};

/** A cover in the page's background over a section, with a soft grey edge along its top that the wipe carries down. */
const makeCover = (): HTMLDivElement => {
  const cover = document.createElement("div");
  cover.setAttribute("data-originkit-overlay", "");
  cover.setAttribute("data-originkit-reveal", "");
  Object.assign(cover.style, {
    position: "fixed",
    zIndex: "2147483644",
    pointerEvents: "none",
    overflow: "hidden",
    background: pageBackground(),
  });
  const edge = document.createElement("div");
  Object.assign(edge.style, {
    position: "absolute",
    left: "0",
    right: "0",
    top: "0",
    height: "56px",
    borderTop: "1px solid rgba(128, 128, 128, 0.45)",
    background: "linear-gradient(to bottom, rgba(128, 128, 128, 0.2), rgba(128, 128, 128, 0))",
  });
  cover.append(edge);
  document.body.append(cover);
  return cover;
};

/** Uncovers the section top to bottom: the cover's top inset runs to 100% and its edge rides down with it. */
const wipe = (cover: HTMLDivElement, done: () => void) => {
  const height = cover.getBoundingClientRect().height;
  const timing = { duration: REVEAL_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" as const };
  cover.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(100% 0 0 0)" }], timing).finished.then(done, done);
  cover.firstElementChild?.animate([{ transform: "translateY(0)" }, { transform: `translateY(${height}px)` }], timing);
};

const post = (message: Record<string, unknown>) =>
  // The builder's own origin is file:// (opaque) in the app, so no target origin can name it; nothing here is secret.
  window.parent.postMessage({ source: "originkit-site", ...message }, "*");

type InkPoint = { readonly x: number; readonly y: number };

/** A closed loop can locate one element. Open strokes and overlapping candidates still go as a picture. */
const circledElement = (points: ReadonlyArray<InkPoint>, pick: (target: Element | null) => Pickable | null): Pickable | null => {
  const first = points[0];
  const last = points.at(-1);
  if (points.length < 8 || first === undefined || last === undefined) return null;
  const left = Math.min(...points.map(({ x }) => x));
  const right = Math.max(...points.map(({ x }) => x));
  const top = Math.min(...points.map(({ y }) => y));
  const bottom = Math.max(...points.map(({ y }) => y));
  const width = right - left;
  const height = bottom - top;
  const span = Math.min(width, height);
  if (span < 18 || Math.hypot(first.x - last.x, first.y - last.y) > Math.max(12, Math.min(48, span * 0.38))) return null;
  const edges = points.map((point, index) => [point, points[(index + 1) % points.length]!] as const);
  const area = Math.abs(edges.reduce((sum, [a, b]) => sum + a.x * b.y - a.y * b.x, 0)) / 2;
  if (area < width * height * 0.25) return null;
  const inside = (x: number, y: number) =>
    edges.reduce((inLoop, [a, b]) => ((a.y > y) !== (b.y > y) && x < a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y) ? !inLoop : inLoop), false);

  const candidates = new Set<Pickable>();
  for (const fy of [0.25, 0.5, 0.75]) {
    for (const fx of [0.25, 0.5, 0.75]) {
      const x = left + width * fx;
      const y = top + height * fy;
      if (!inside(x, y)) continue;
      for (let found = pick(document.elementFromPoint(x, y)); found !== null; found = pick(found.parentElement)) candidates.add(found);
    }
  }
  const ranked = [...candidates].flatMap((element) => {
    const box = element.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0 || box.left < left - width * 0.08 || box.right > right + width * 0.08 ||
        box.top < top - height * 0.08 || box.bottom > bottom + height * 0.08) return [];
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    if (!inside(x, y)) return [];
    const offset = Math.hypot((x - left) / width - 0.5, (y - top) / height - 0.5);
    return [{ element, score: (box.width * box.height) / (1 + offset * 4) }];
  }).toSorted((a, b) => b.score - a.score);
  const best = ranked[0];
  if (best === undefined || best.score < area * 0.08) return null;
  const ambiguous = ranked.slice(1).some(({ element, score }) =>
    score >= best.score * 0.65 && !best.element.contains(element) && !element.contains(best.element));
  return ambiguous ? null : best.element;
};

// Review ink lives in the preview's viewport coordinates, including when the builder scales the frame.
// The trail is never part of a picture. Only a deliberate drag gets a clean DOM capture, plus its own ink.
const reviewInk = (pick: (target: Element | null) => Pickable | null) => {
  const layer = document.createElement("canvas");
  layer.setAttribute("data-originkit-overlay", "");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "2147483647" });
  const ctx = layer.getContext("2d")!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let animation = 0;
  let trail: Array<{ x: number; y: number; time: number }> = [];
  let start: { x: number; y: number } | null = null;
  let tip: { x: number; y: number } | undefined;
  let points: InkPoint[] = [];
  let arrow = false;
  const clear = () => {
    cancelAnimationFrame(animation);
    animation = 0;
    trail = [];
    start = null;
    tip = undefined;
    points = [];
    ctx.clearRect(0, 0, layer.width, layer.height);
    layer.remove();
  };
  const mount = () => {
    if (!layer.isConnected) document.body.append(layer);
    if (layer.width !== innerWidth || layer.height !== innerHeight) {
      layer.width = innerWidth;
      layer.height = innerHeight;
    }
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 4;
  };
  const fade = () => {
    const now = performance.now();
    trail = trail.filter((point) => now - point.time < 240);
    ctx.clearRect(0, 0, layer.width, layer.height);
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1]!;
      const b = trail[i]!;
      ctx.globalAlpha = 1 - (now - a.time) / 240;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    animation = trail.length > 0 ? requestAnimationFrame(fade) : 0;
  };
  return {
    clear,
    get drawing() {
      return start !== null;
    },
    hover(event: PointerEvent) {
      if (reduced.matches || event.buttons !== 0) return;
      mount();
      trail.push({ x: event.clientX, y: event.clientY, time: performance.now() });
      if (!animation) animation = requestAnimationFrame(fade);
    },
    draw(from: { x: number; y: number }, event: PointerEvent, useArrow: boolean) {
      if (start === null) {
        clear();
        mount();
        ctx.clearRect(0, 0, layer.width, layer.height);
        start = from;
        arrow = useArrow || event.shiftKey;
        if (!arrow) points.push(from);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
      }
      const x = event.clientX;
      const y = event.clientY;
      if (arrow) {
        tip = { x, y };
        ctx.clearRect(0, 0, layer.width, layer.height);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(x, y);
        const angle = Math.atan2(y - from.y, x - from.x);
        const head = Math.min(16, Math.hypot(y - from.y, x - from.x) * 0.6);
        for (const side of [-1, 1]) {
          ctx.moveTo(x, y);
          ctx.lineTo(x - Math.cos(angle + side * 0.49) * head, y - Math.sin(angle + side * 0.49) * head);
        }
      } else {
        // Bound the stored stroke while keeping its latest point for the closure check.
        points[Math.min(points.length, 1023)] = { x, y };
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (!arrow) {
        ctx.beginPath();
        ctx.moveTo(x, y);
      }
    },
    async finish(released: InkPoint) {
      const id = crypto.randomUUID();
      const aim = tip ?? released;
      const target = arrow
        ? pick(document.elementFromPoint(aim.x, aim.y))
        : circledElement([...points, released], pick);
      const ink = { kind: arrow ? "arrow" : "pen", ...(target === null ? {} : { target: briefOf(target) }) };
      post({ type: "review-start", id });
      const { width, height } = layer;
      const scale = Math.min(1, 1600 / Math.max(width, height));
      const picture = document.createElement("canvas");
      picture.width = Math.round(width * scale);
      picture.height = Math.round(height * scale);
      const output = picture.getContext("2d")!;
      output.drawImage(layer, 0, 0, picture.width, picture.height);
      clear();
      try {
        const url = await captureArea?.({ x: 0, y: 0, width, height }, scale);
        if (!url) throw new Error("No preview capture");
        const page = new Image();
        page.src = url;
        await page.decode();
        output.globalCompositeOperation = "destination-over";
        output.drawImage(page, 0, 0, picture.width, picture.height);
        post({ type: "review-shot", id, data: picture.toDataURL("image/webp", 0.92), ink });
      } catch {
        post({ type: "review-shot", id, data: null });
      }
    },
  };
};

// A canvas design Claude is building ("draw"): as its file is saved, the parts that are new appear one after another and
// the builder is told where, so it can outline them. Only animations: the page's markup and styles are never touched.
const DRAWN_WHOLE = "img,svg,video,canvas,button,input,textarea,select,iframe";
// Pictures: the builder fills their place while they wait (a hatch and a picture's glyph), not an empty outline.
const DRAWN_PICTURES = "img,picture,video,canvas";
const MAX_PARTS = 40;
// Each part waits while the builder's outline draws round it (the builder's PART_DRAW).
const DRAW_LEAD_MS = 240;

type Part = { readonly element: Element; readonly key: string };

/** A design's visible parts, top down: pictures, controls and words whole; painted boxes, then what's inside them. */
const partsOf = (design: Element): ReadonlyArray<Part> => {
  const all = design.getBoundingClientRect();
  const found: Array<Part> = [];
  const walk = (element: Element) => {
    if (found.length >= MAX_PARTS || element.tagName === "STYLE" || element.tagName === "SCRIPT") return;
    const words = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "");
    const whole = words || element.matches(DRAWN_WHOLE);
    const style = whole ? null : window.getComputedStyle(element);
    const painted =
      style !== null && (style.backgroundImage !== "none" || style.backgroundColor !== "rgba(0, 0, 0, 0)" || Number.parseFloat(style.borderTopWidth) > 0);
    const box = element.getBoundingClientRect();
    // A box the design's own size is its ground: it shows with the frame.
    if ((whole || (painted && box.width * box.height < all.width * all.height * 0.9)) && box.width > 1 && box.height > 1) {
      const text = whole ? normalize(element.textContent ?? "") : "";
      found.push({ element, key: [element.tagName, element.getAttribute("class"), element.getAttribute("src"), text].join("\n") });
    }
    if (!whole) for (const child of element.children) walk(child);
  };
  for (const child of design.children) walk(child);
  return found;
};

const designRoot = () => document.querySelector("[data-canvas-design]");

/** The parts that weren't there before, by how many of each there were; and what there is now. */
const newParts = (parts: ReadonlyArray<Part>, seen: ReadonlyMap<string, number>) => {
  const counted = new Map<string, number>();
  const fresh = parts.filter((part) => {
    const nth = (counted.get(part.key) ?? 0) + 1;
    counted.set(part.key, nth);
    return nth > (seen.get(part.key) ?? 0);
  });
  return { fresh, counted };
};

/** All of an element's words' ink: each line as the band of its letters (the builder hatches it on its sheet). */
const inkOf = (element: Element) => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let ink: { left: number; top: number; right: number; bottom: number } | null = null;
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if ((node.textContent ?? "").trim() === "") continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.width < 1 || rect.height < 1) continue;
      const top = rect.top + rect.height * 0.22;
      const bottom = rect.bottom - rect.height * 0.22;
      ink = ink === null ? { left: rect.left, top, right: rect.right, bottom } : { left: Math.min(ink.left, rect.left), top: Math.min(ink.top, top), right: Math.max(ink.right, rect.right), bottom: Math.max(ink.bottom, bottom) };
    }
  }
  return ink === null ? undefined : { x: ink.left, y: ink.top, width: ink.right - ink.left, height: ink.bottom - ink.top };
};

/** What a part is, as the builder's sheet labels it ("copy 02", "picture"): its marks are drawn by it. */
const kindOf = (element: Element, width: number, height: number) => {
  const style = window.getComputedStyle(element);
  if (element.matches(DRAWN_PICTURES) || style.backgroundImage.includes("url(")) return width < 40 || height < 24 ? "icon" : "picture";
  if (element.matches("svg")) return "icon";
  if (element.matches("a, button") && element.closest("nav, header") !== null) return "nav";
  if (element.matches("button, [role=button]") || (element.matches("a") && style.backgroundColor !== "rgba(0, 0, 0, 0)")) return "button";
  if (element.matches("a")) return "link";
  if (element.matches("h1")) return "title";
  if (element.matches("h2, h3, h4, h5, h6")) return "heading";
  const words = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "");
  if (words) return element.matches("figcaption, small") || Number.parseFloat(style.fontSize) < 13 ? "note" : "copy";
  return "box";
};

/**
 * Uncovers the parts one after another, and tells the builder where each is and when. `plot`: the builder plots them on
 * its sheet first, so the first waits until that's done (app/_originkit/sheet.ts' `plotLead`).
 */
const drawParts = (parts: ReadonlyArray<Part>, design: string, plot: boolean): ReadonlyArray<Animation> => {
  if (parts.length === 0) return [];
  const animations: Array<Animation> = [];
  const step = Math.min(240, Math.max(70, 3200 / parts.length));
  const lead = plot ? plotLead(parts.length) : 0;
  const marks = parts.map((part, index) => {
    const delay = Math.round(lead + index * step);
    const { x, y, width, height } = part.element.getBoundingClientRect();
    if (!reducedMotion()) {
      animations.push(
        part.element.animate([{ opacity: 0, translate: "0 10px", filter: "blur(4px)", offset: 0 }], {
          duration: 420,
          delay: delay + DRAW_LEAD_MS,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "backwards",
        }),
      );
    }
    const kind = kindOf(part.element, width, height);
    const picture = kind === "picture" || kind === "icon";
    const ink = picture || kind === "box" ? undefined : inkOf(part.element);
    return { x, y, width, height, delay, ...(picture ? { picture } : {}), kind, ...(ink === undefined ? {} : { ink }) };
  });
  post({ type: "drawing", design, marks });
  return animations;
};

/** Watches the design while it's built; `stop` ends it. */
const watchDrawing = (plot: () => boolean) => {
  const first = designRoot();
  let seen: ReadonlyMap<string, number> = newParts(first === null ? [] : partsOf(first), new Map()).counted;
  let covered = false;
  let timer = 0;
  let playing: ReadonlyArray<Animation> = [];
  const look = (everything: boolean) => {
    const root = designRoot();
    const id = root?.getAttribute("data-canvas-design");
    if (root === null || root === undefined || id === null || id === undefined) return;
    const parts = partsOf(root);
    const { fresh, counted } = newParts(parts, seen);
    seen = counted;
    if (!everything && fresh.length === 0) return;
    // The builder's frame was empty until now: all of it is new to whoever's watching.
    playing = [...playing.filter((animation) => animation.playState !== "finished"), ...drawParts(everything || covered ? parts : fresh, id, plot())];
    covered = false;
  };
  const watch = new MutationObserver(() => {
    cancelLater(timer);
    timer = later(() => look(false), 150);
  });
  watch.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "src"] });
  return {
    /** The builder's frame is still empty: the next change draws every part. */
    cover: () => {
      covered = true;
    },
    drawAll: () => look(true),
    /** Everything shown at once (a paused frame's animations would otherwise keep parts hidden). */
    stop: () => {
      watch.disconnect();
      cancelLater(timer);
      for (const animation of playing) animation.finish();
    },
  };
};

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

// A section's name from its slug, as the builder says it: "hero-05" → "Hero 05", "faq-01" → "FAQ 01".
const nameOf = (slug: string) =>
  slug
    .split("-")
    .map((word) => (/^(faq|cta|ui|api|seo)$/.test(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");

const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

/** Text whose words are all its own (no child elements), so it can be typed over as plain text. */
const isTextLeaf = (element: Element) => element.children.length === 0 && normalize(element.textContent ?? "") !== "";

// The builder's Layers ("layers-watch"): what each section is made of, read from the page as a design tool names it.
const MAX_LAYERS = 500;
const MAX_LAYER_DEPTH = 8;
const LAYER_NAME = 60;
// A page that keeps changing (a ticker, a counter) is read this often at most.
const LAYERS_EVERY_MS = 600;

type LayerKind = "frame" | "stack" | "text" | "link" | "image" | "component";
type Layer = { readonly id: string; readonly kind: LayerKind; readonly name: string; readonly children?: ReadonlyArray<Layer> };

const PICTURES = "img,svg,video,canvas,picture,iframe";
const INLINE_TEXT = "span,em,strong,b,i,u,br,wbr,mark,small,sup,sub,abbr,code";
const UNLISTED = "script,style,template,noscript,source,track,br,[data-originkit-overlay],[data-originkit-kept]";
const TAG_NAMES: Readonly<Record<string, string>> = {
  header: "Header",
  nav: "Navigation",
  main: "Main",
  aside: "Aside",
  footer: "Footer",
  section: "Section",
  article: "Article",
  form: "Form",
  ul: "List",
  ol: "List",
  li: "Item",
  figure: "Figure",
  button: "Button",
  table: "Table",
  input: "Field",
  textarea: "Field",
  select: "Field",
};
// Names React gives what a framework or an animation library puts round an element: not the site's own components.
const NOT_COMPONENTS = /^(Motion|Link|Image|Anonymous|ForwardRef|Fragment|Suspense|KeepSection|Slot|Primitive|Presence|AnimatePresence)|(Provider|Consumer|Context|Router|Boundary)$/;

type Fiber = { readonly type?: unknown; readonly return?: Fiber | null };
type ComponentType = { readonly displayName?: unknown; readonly name?: unknown; readonly render?: { readonly name?: unknown } } | null | undefined;

/**
 * The component of the site's that draws `element` as its own root, as React's development build knows it ("ProgressBar"
 * → "Progress Bar"); none for a plain element, or one a server component drew (the browser never hears of those).
 */
const componentOf = (element: Element): string | undefined => {
  const key = Object.keys(element).find((each) => each.startsWith("__reactFiber$"));
  if (key === undefined) return undefined;
  const host = (element as unknown as Record<string, Fiber | undefined>)[key];
  for (let fiber = host?.return; fiber !== null && fiber !== undefined && typeof fiber.type !== "string"; fiber = fiber.return) {
    const type = fiber.type as ComponentType;
    const name = [type?.displayName, type?.name, type?.render?.name].find((each): each is string => typeof each === "string" && each !== "");
    if (name !== undefined && /^[A-Z][A-Za-z0-9]*$/.test(name) && !NOT_COMPONENTS.test(name)) return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  }
  return undefined;
};

const isShown = (element: Element) => {
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return false;
  if (style.display === "contents") return true;
  const box = element.getBoundingClientRect();
  return box.width > 0 || box.height > 0;
};

const layerWords = (element: Element) => normalize(element.textContent ?? "").slice(0, LAYER_NAME);
const hasOwnText = (element: Element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && normalize(node.textContent ?? "") !== "");

/** An element that's its words: text, with nothing inside but what text is made of (a row of separate spans isn't). */
const isWords = (element: Element) =>
  !element.matches(PICTURES) &&
  layerWords(element) !== "" &&
  [...element.children].every((child) => child.matches(INLINE_TEXT)) &&
  (hasOwnText(element) || element.children.length <= 1 || !/flex|grid/.test(window.getComputedStyle(element).display));

const pictureName = (element: Element) => {
  const said = element.getAttribute("alt") || element.getAttribute("aria-label") || element.querySelector(":scope > title")?.textContent;
  if (said) return normalize(said).slice(0, LAYER_NAME);
  if (element.matches("video")) return "Video";
  if (element.matches("iframe")) return "Embed";
  return element.matches("svg") && element.getBoundingClientRect().width <= 48 ? "Icon" : "Image";
};

/** The layers an element makes: itself, or, for a box that only wraps one thing, what's inside it. */
const layersOf = (element: Element, id: string, depth: number, left: { count: number }): ReadonlyArray<Layer> => {
  if (left.count <= 0 || element.matches(UNLISTED) || !isShown(element)) return [];
  const listed = (kind: LayerKind, name: string, children: ReadonlyArray<Layer> = []): ReadonlyArray<Layer> => {
    left.count -= 1;
    return [{ id, kind, name, ...(children.length === 0 ? {} : { children }) }];
  };
  if (element.matches(PICTURES)) return listed("image", pictureName(element));
  const component = componentOf(element);
  const words = isWords(element);
  const children = () => (words || depth >= MAX_LAYER_DEPTH ? [] : childLayers(element, id, depth + 1, left));
  const label = element.getAttribute("aria-label") ?? undefined;
  const tag = element.tagName.toLowerCase();
  if (component !== undefined) return listed("component", component, children());
  if (tag === "a") return listed("link", (words ? layerWords(element) : label) ?? "Link", children());
  if (words) return listed("text", layerWords(element));
  const inside = children();
  const named = label ?? TAG_NAMES[tag];
  if (named === undefined && !hasOwnText(element) && inside.length <= 1) return inside;
  const stack = /flex|grid/.test(window.getComputedStyle(element).display);
  return listed(stack ? "stack" : "frame", named ?? (stack ? "Stack" : "Frame"), inside);
};

const childLayers = (parent: Element, path: string, depth: number, left: { count: number }): ReadonlyArray<Layer> =>
  [...parent.children].flatMap((child, index) => layersOf(child, path === "" ? String(index) : `${path}.${index}`, depth, left));

/** What a section holds: inside the boxes that only wrap it all (the section's own root, a container). */
const sectionLayers = (section: Element, left: { count: number }): ReadonlyArray<Layer> => {
  let root = section;
  let path = "";
  for (;;) {
    const shown = [...root.children].filter((child) => !child.matches(UNLISTED) && isShown(child));
    const only = shown.length === 1 ? shown[0] : undefined;
    if (only === undefined || only.matches(PICTURES) || only.matches("a") || isWords(only)) return childLayers(root, path, 1, left);
    const index = [...root.children].indexOf(only);
    path = path === "" ? String(index) : `${path}.${index}`;
    root = only;
  }
};

/** An element's place under its section, as a layer's id says it; none for the section itself. */
const layerIdOf = (element: Element): string | undefined => {
  const path: Array<number> = [];
  for (let at: Element | null = element; at !== null && !at.matches(SECTION); at = at.parentElement) {
    if (at.parentElement === null) return undefined;
    path.unshift([...at.parentElement.children].indexOf(at));
  }
  return path.length === 0 || path.length > 64 ? undefined : path.join(".");
};

type Bring = "show" | "centre" | "stay";
const bringOf = (value: unknown): Bring => (value === "show" || value === "stay" ? value : "centre");

/** Whether enough of an element shows to find it: all of it, or a third of the view. */
const inSight = (element: Element) => {
  const { top, bottom, height } = element.getBoundingClientRect();
  return Math.min(bottom, window.innerHeight) - Math.max(top, 0) >= Math.min(height, window.innerHeight / 3) - 1;
};

const bringIntoView = (element: Element | null | undefined, bring: Bring, block: "start" | "center") => {
  if (element === null || element === undefined || bring === "stay" || (bring === "show" && inSight(element))) return;
  element.scrollIntoView({ behavior: reducedMotion() ? "instant" : "smooth", block });
};

/** The layers a message names, as they come. */
const layersIn = (value: unknown): ReadonlyArray<{ readonly instanceId: string; readonly id: string }> =>
  (Array.isArray(value) ? value : []).slice(0, 200).flatMap((each: unknown) => {
    const { instanceId, id } = asRecord(each);
    return typeof instanceId === "string" && typeof id === "string" ? [{ instanceId, id }] : [];
  });

type Mark = { readonly instanceId: string; readonly id: string | undefined };

/** The sections and layers the Layers' eye or lock names, as they come. */
const marksIn = (value: unknown): ReadonlyArray<Mark> =>
  (Array.isArray(value) ? value : []).slice(0, 500).flatMap((each: unknown) => {
    const { instanceId, id } = asRecord(each);
    if (typeof instanceId !== "string") return [];
    return [{ instanceId, id: typeof id === "string" && /^\d+(\.\d+)*$/.test(id) ? id : undefined }];
  });

/** A mark's element by its place alone, so a page drawing itself again keeps it hidden. */
const markSelector = ({ instanceId, id }: Mark) =>
  [`[data-section-id="${CSS.escape(instanceId)}"]`, ...(id === undefined ? [] : id.split(".").map((index) => `:nth-child(${Number(index) + 1})`))].join(" > ");

/** The element a layer's id names, walked down from its section. */
const layerElement = (instanceId: string, id: string): Element | null =>
  id.split(".").reduce<Element | null>(
    (element, index) => element?.children[Number(index)] ?? null,
    document.querySelector(`[data-section-id="${CSS.escape(instanceId)}"]`),
  );

type Pickable = HTMLElement | SVGElement;

/**
 * The element pick mode takes at a point, as Agentation does: the innermost one under the pointer inside a section,
 * never the section's own wrapper. A drawing's parts (path, g…) are its <svg> as a whole.
 */
const elementAt = (target: EventTarget | null): Pickable | null => {
  if (!(target instanceof Element)) return null;
  const element = target instanceof SVGElement ? (target.closest("svg") ?? target) : target;
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return null;
  if (element.matches(SECTION) || element.closest(SECTION) === null) return null;
  return element;
};

// What a drag in Select or Edit takes: each thing the sections show that the box touches (words, pictures, buttons and
// fields), whole, never the boxes that only hold them. Words count where they are, not across their block's width.
const DRAG_WHOLE = "a,button,input,textarea,select,label";
const MAX_DRAG_PICKS = 30;
type Area = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

const touches = (area: Area, box: DOMRect) =>
  box.width > 0 && box.height > 0 && box.left < area.right && box.right > area.left && box.top < area.bottom && box.bottom > area.top;

const elementsIn = (area: Area): ReadonlyArray<Pickable> => {
  const found: Array<Pickable> = [];
  const walk = (element: Element) => {
    if (found.length >= MAX_DRAG_PICKS || element.matches(UNLISTED) || !isShown(element)) return;
    const whole = element.matches(PICTURES) || element.matches(DRAG_WHOLE);
    if (!whole && !isWords(element)) {
      for (const child of element.children) walk(child);
      return;
    }
    let boxes: ReadonlyArray<DOMRect> = [element.getBoundingClientRect()];
    if (!whole) {
      const range = document.createRange();
      range.selectNodeContents(element);
      boxes = [...range.getClientRects()];
    }
    const pickable = elementAt(element);
    if (pickable !== null && boxes.some((box) => touches(area, box))) found.push(pickable);
  };
  for (const section of document.querySelectorAll(SECTION)) {
    if (touches(area, section.getBoundingClientRect())) for (const child of section.children) walk(child);
  }
  return found;
};

/** An image's src as the section's code has it: next/image serves `/_next/image?url=<src>&w=…`. */
const sourceSrc = (image: HTMLImageElement) => {
  const raw = image.getAttribute("src") ?? "";
  try {
    const url = new URL(raw, window.location.href);
    if (url.pathname === "/_next/image") return url.searchParams.get("url") ?? raw;
  } catch {
    // Not a URL the page can read; the attribute as it is.
  }
  return raw;
};

/**
 * Which of the section's texts reading the same as `element` it is, counted from the top (1-based), and how many there
 * are: Claude needs it to change the right one when the code can't say.
 */
const occurrenceOf = (element: Element, text: string) => {
  const same = [...(element.closest(SECTION)?.querySelectorAll("*") ?? [])].filter(
    (candidate) => isTextLeaf(candidate) && normalize(candidate.textContent ?? "") === text,
  );
  return { index: Math.max(1, same.indexOf(element) + 1), count: Math.max(1, same.length) };
};

/** Which of the section's text nodes reading the same as `node` it is, from the top (1-based), and how many there are. */
const textOccurrence = (node: Node, text: string) => {
  const walker = document.createTreeWalker(node.parentElement?.closest(SECTION) ?? document.body, NodeFilter.SHOW_TEXT);
  const same: Array<Node> = [];
  for (let each = walker.nextNode(); each !== null; each = walker.nextNode()) if (normalize(each.textContent ?? "") === text) same.push(each);
  return { index: Math.max(1, same.indexOf(node) + 1), count: Math.max(1, same.length) };
};

const edgesOf = (text: string) => ({ lead: /^\s*/.exec(text)?.[0] ?? "", trail: /\s*$/.exec(text)?.[0] ?? "" });

/** The text nodes `range` covers, each with the part of it the range holds, in the page's order. */
const coveredTexts = (range: Range) => {
  const root = range.commonAncestorContainer;
  const nodes: Array<Text> = [];
  if (root instanceof Text) nodes.push(root);
  else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) if (node instanceof Text && range.intersectsNode(node)) nodes.push(node);
  }
  return nodes.map((node) => ({
    node,
    start: node === range.startContainer ? range.startOffset : 0,
    end: node === range.endContainer ? range.endOffset : node.data.length,
  }));
};

/** Those of them whose part shows something (not the whitespace between elements). */
const shownTexts = (range: Range) => coveredTexts(range).filter(({ node, start, end }) => node.data.slice(start, end).trim() !== "");

/**
 * The range cut down to the text it shows: a triple-click's end lands in the next block (and a drag's past a line's
 * end may), which would make the text it sits in the whole section's.
 */
const trimmedRange = (range: Range) => {
  const shown = shownTexts(range);
  const first = shown[0];
  const last = shown.at(-1);
  if (first === undefined || last === undefined) return null;
  const cut = document.createRange();
  cut.setStart(first.node, first.start);
  cut.setEnd(last.node, last.end);
  return cut;
};

const LETTER = /[\p{L}\p{N}\p{M}]/u;

/** Whether `data[at]` is part of a word: a letter, a digit, or an apostrophe between two letters ("don't"). */
const inWord = (data: string, at: number) =>
  LETTER.test(data.charAt(at)) || (/['’]/.test(data.charAt(at)) && LETTER.test(data.charAt(at - 1)) && LETTER.test(data.charAt(at + 1)));

/**
 * The range grown to whole words: an edge inside a word ("revi|ewer") moves to the word's own edge, so a rewrite never
 * leaves half of one behind ("reviewer" + "ewer"). Within the edge's text node; null when it already holds whole words.
 */
const wholeWords = (range: Range) => {
  const { startContainer: head, endContainer: tail } = range;
  let start = range.startOffset;
  let end = range.endOffset;
  if (head instanceof Text) while (start > 0 && inWord(head.data, start - 1) && inWord(head.data, start)) start -= 1;
  if (tail instanceof Text) while (end < tail.data.length && inWord(tail.data, end - 1) && inWord(tail.data, end)) end += 1;
  if (start === range.startOffset && end === range.endOffset) return null;
  const grown = range.cloneRange();
  grown.setStart(head, start);
  grown.setEnd(tail, end);
  return grown;
};

/**
 * Writes `text` over what `range` holds by changing its text nodes' data only (the first takes the text, the rest lose
 * their part), so the page's structure and React's own nodes stay; answers what it changed, to put back.
 */
const writeOver = (range: Range, text: string) => {
  const { lead, trail } = edgesOf(range.toString());
  return coveredTexts(range).map(({ node, start, end }, at) => {
    const before = node.data;
    const after = before.slice(0, start) + (at === 0 ? `${lead}${text}${trail}` : "") + before.slice(end);
    node.data = after;
    // `from`–`to`: where the new words are in it.
    return { node, before, after, from: start, to: after.length - (before.length - end) };
  });
};

/**
 * A rewrite written over the page's words (`writeOver`), watched from then on. `revert`: the code couldn't take it, the
 * words go back. `settle`: the code has it; the section's re-render (Fast Refresh, usually done before the edit's answer
 * arrives) sets every text node whose value in the code changed and leaves alone one whose value didn't (a word's
 * trailing space where a component splits a prop's string into a span a word), which `writeOver` may have emptied: that
 * one is put back. React's write queues a mutation record even when the value is the same, so a node it wrote is never
 * taken for one it left. With no re-render ten seconds on (nothing changed in the code), the rest is put back.
 */
const watchCopy = (written: ReadonlyArray<{ readonly node: Text; readonly before: string; readonly after: string }>) => {
  const section = written[0]?.node.parentElement?.closest(SECTION) ?? null;
  const touched = new Set<Node>();
  let rendered = false;
  let saved = false;
  let timer = 0;
  const putBack = (all: boolean) => {
    observer.disconnect();
    cancelLater(timer);
    for (const { node, before, after } of written) if (node.isConnected && (all || !touched.has(node)) && node.data === after) node.data = before;
  };
  const observer = new MutationObserver((records) => {
    for (const record of records) touched.add(record.target);
    // A render that reached the written words (rewrote or removed one of them), or anything else in the section's tree.
    rendered ||= records.some((record) => record.type === "childList" || written.some(({ node }) => node === record.target));
    if (rendered && saved) putBack(false);
  });
  if (section !== null) observer.observe(section, { subtree: true, characterData: true, childList: true });
  return {
    revert: () => putBack(true),
    settle: () => {
      if (saved) return;
      saved = true;
      if (rendered) putBack(false);
      else timer = later(() => putBack(false), 10_000);
    },
  };
};

/**
 * The page's text selection as the builder takes it (`text-selected`) and the range it was read from (trimmed to its
 * text), or null: none, or not in one section's copy.
 */
const selectedCopy = () => {
  const selection = window.getSelection();
  if (selection === null || selection.isCollapsed || selection.rangeCount === 0) return null;
  const trimmed = trimmedRange(selection.getRangeAt(0));
  if (trimmed === null) return null;
  // Half a word selected is the whole word.
  const grown = wholeWords(trimmed);
  const range = grown ?? trimmed;
  const text = normalize(range.toString());
  const common = range.commonAncestorContainer;
  const element = common instanceof Element ? common : common.parentElement;
  if (text === "" || text.length > 2000 || element === null || element.closest(SECTION) === null) return null;
  if (element.closest("input, textarea, select, [contenteditable]") !== null) return null;
  // What it sits in: its one text node (so the code's own string is found), else the element holding all of it.
  const unit: Node = common.nodeType === Node.TEXT_NODE ? common : element;
  const before = normalize(unit.textContent ?? "");
  if (before.length > 4000) return null;
  const head = document.createRange();
  head.selectNodeContents(unit);
  head.setEnd(range.startContainer, range.startOffset);
  const tail = document.createRange();
  tail.selectNodeContents(unit);
  tail.setStart(range.endContainer, range.endOffset);
  const box = range.getBoundingClientRect();
  // Spaces at the selection's edges (a double-click's trailing one) stay around whatever replaces it.
  const { lead, trail } = edgesOf(range.toString());
  // Across text nodes (a headline's accent word in its own <span>), each is its own place in the code: its text, the
  // parts of it around the selection (the first holding the edges' spaces, where the new words go), and which of the
  // section's texts reading it it is.
  const shown = shownTexts(range);
  const pieces =
    shown.length < 2
      ? undefined
      : shown.map(({ node, start, end }, at) => {
          const own = normalize(node.data);
          return {
            before: own,
            head: node.data.slice(0, start) + (at === 0 ? lead : ""),
            tail: (at === 0 ? trail : "") + node.data.slice(end),
            ...textOccurrence(node, own),
          };
        });
  return {
    range,
    grown: grown !== null,
    message: {
      type: "text-selected",
      ...sectionOf(element),
      ...sourceOf(element),
      tag: element.tagName.toLowerCase(),
      text,
      before,
      prefix: head.toString() + lead,
      suffix: trail + tail.toString(),
      ...(unit === element ? occurrenceOf(element, before) : textOccurrence(unit, before)),
      ...(pieces === undefined ? {} : { pieces }),
      rect: { x: box.x, y: box.y, width: box.width, height: box.height },
    },
  };
};

/**
 * Where the code has an element, in a page of an imported codebase: apps/server/bridge/source.ts puts this here. A site of
 * the app's has sections to say it.
 */
const sourceOf = (element: Element): { readonly from?: unknown } => {
  const found = (window as { originkitSource?: (element: Element) => unknown }).originkitSource?.(element);
  return found === undefined ? {} : { from: found };
};

const sectionOf = (element: Element) => {
  const section = element.closest(SECTION);
  return {
    instanceId: section?.getAttribute("data-section-id") ?? "",
    slug: section?.getAttribute("data-section-slug") ?? "",
  };
};

// The computed values the builder's inspector shows for the picked element.
const INSPECTED = [
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "row-gap",
  "width",
  "max-width",
  "height",
  "display",
  "flex-direction",
  "align-items",
  "justify-content",
  "flex-wrap",
  "grid-template-columns",
  "border-top-left-radius",
  "border-top-width",
  "border-top-color",
  "background-color",
  "opacity",
  "box-shadow",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "color",
  "text-align",
  "text-transform",
];

/** The element's parent the inspector's Select parent goes to: inside its section, never the section's own wrapper. */
const parentOf = (element: Pickable) => {
  const parent = element.parentElement;
  return parent !== null && !parent.matches(SECTION) && parent.closest(SECTION) !== null ? parent : null;
};

/** An element's computed `display`, for `shownText`. */
const displayOf = (node: TextNode) => window.getComputedStyle(node as unknown as Element).display;

/** What the builder is told of each pick: its section, what it is, its words or picture, its box. */
const briefOf = (element: Pickable) => {
  const rect = element.getBoundingClientRect();
  return {
    ...sectionOf(element),
    ...sourceOf(element),
    tag: element.tagName.toLowerCase(),
    classes: [...element.classList],
    // Its words as the page shows them: a space between blocks and for a <br>, never "BristolBaked" (textContent's).
    text: wordsUpTo(shownText(element as unknown as TextNode, displayOf, 600), 500),
    ...(element instanceof HTMLImageElement ? { src: sourceSrc(element) } : {}),
    ...(layerIdOf(element) === undefined ? {} : { layer: layerIdOf(element) }),
    rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
  };
};

/** Each picked element's number, the same for as long as the element lives: the builder tells a new pick from the same one re-sent. */
const pickIds = new WeakMap<Element, number>();
let nextPickId = 1;
const pickIdOf = (element: Element) => {
  const known = pickIds.get(element);
  if (known !== undefined) return known;
  pickIds.set(element, nextPickId);
  return nextPickId++;
};

/** The last pick in full (the Select bar sits by it, the inspector reads it), with the others in brief. */
const describe = (element: Pickable, others: ReadonlyArray<Pickable>) => {
  const style = window.getComputedStyle(element);
  return {
    type: "element-selected",
    ...briefOf(element),
    pickId: pickIdOf(element),
    editable: element instanceof HTMLElement && isTextLeaf(element),
    style: {
      fontSize: Number.parseFloat(style.fontSize) || 16,
      fontWeight: Number(style.fontWeight) || 400,
      textAlign: style.textAlign,
    },
    motion: {
      transitionProperty: style.transitionProperty,
      transitionDuration: style.transitionDuration,
      transitionDelay: style.transitionDelay,
      transitionTimingFunction: style.transitionTimingFunction,
      animationName: style.animationName,
      animationDuration: style.animationDuration,
      animationDelay: style.animationDelay,
      animationTimingFunction: style.animationTimingFunction,
      animationIterationCount: style.animationIterationCount,
    },
    computed: Object.fromEntries(INSPECTED.map((property) => [property, style.getPropertyValue(property)])),
    parentable: parentOf(element) !== null,
    ...(others.length === 0 ? {} : { others: others.map(briefOf) }),
  };
};

/** What comment mode takes: as Select does, with the element's place for the builder to keep (none too deep to name). */
const COMMENT_PICKING: Picking = {
  at: elementAt,
  within: elementsIn,
  brief: (element) => {
    if (!(element instanceof HTMLElement || element instanceof SVGElement)) return undefined;
    const section = element.closest<HTMLElement>(SECTION)?.dataset.sectionId;
    const path = layerIdOf(element);
    if (section === undefined || path === undefined || path.length > 256) return undefined;
    return { section, path, tag: element.tagName.toLowerCase().slice(0, 32), text: briefOf(element).text.trim().slice(0, 200) };
  },
};

// Classes scripts add as an element scrolls into view; the Motion panel's Replay takes them off and puts them back.
const REVEAL_CLASS = /^(?:in-?view|is-in-?view|is-visible|visible|revealed|is-revealed|is-shown|aos-animate|animated)$/;

/**
 * Plays a section's entrance again (the Motion panel's Replay). Motion that React drives (motion's initial / animate /
 * whileInView) only plays again from a fresh mount, which app/_originkit/section.tsx does on `originkit-replay`. The
 * rest restarts in place: CSS animations by taking their name off and back (finished ones too), Web Animations by
 * cancel and play, and classes a script added on scroll (`in-view`…) off without a transition and back, so the
 * transition they start runs again. A remount isn't used for those: it would drop the classes a page script added.
 */
const replaySection = (instanceId: string, remount: boolean) => {
  const section = document.querySelector(`[data-section-id="${CSS.escape(instanceId)}"]`);
  if (!(section instanceof HTMLElement)) return;
  section.scrollIntoView({ block: "nearest", behavior: "instant" });
  if (remount) {
    window.dispatchEvent(new CustomEvent("originkit-replay", { detail: instanceId }));
    return;
  }
  const elements = [section, ...section.querySelectorAll<HTMLElement>("*")];
  const animated = elements.filter((element) => window.getComputedStyle(element).animationName !== "none").map((element) => ({ element, name: element.style.animationName }));
  const revealed = elements.flatMap((element) => {
    const names = [...element.classList].filter((name) => REVEAL_CLASS.test(name));
    return names.length === 0 ? [] : [{ element, names, transition: element.style.transition }];
  });
  for (const { element } of animated) element.style.animationName = "none";
  for (const { element, names } of revealed) {
    element.style.transition = "none";
    element.classList.remove(...names);
  }
  void section.offsetHeight;
  for (const { element, name } of animated) element.style.animationName = name;
  for (const { element, names, transition } of revealed) {
    element.style.transition = transition;
    element.classList.add(...names);
  }
  for (const animation of section.getAnimations({ subtree: true })) {
    if (animation instanceof CSSAnimation || animation instanceof CSSTransition) continue;
    animation.cancel();
    animation.play();
  }
};

/**
 * The Motion panel's slow motion: every animation `document.getAnimations()` lists runs at a quarter of its rate (CSS
 * animations and transitions, Web Animations, and those of motion's animations it runs on Web Animations: opacity,
 * filter, clip-path and some transforms), each new one as it starts, until it's off. What it can't slow: animation
 * stepped from script each frame, which is most of motion's (its springs, and x / y / scale, run on its own frame loop),
 * GSAP, requestAnimationFrame loops, canvas and WebGL, video, smooth scrolling and changes timed with setTimeout.
 */
const SLOW_RATE = 0.25;
const slowRates = new Map<Animation, number>();
let slowFrame = 0;
const slowDown = () => {
  for (const animation of document.getAnimations()) {
    if (slowRates.has(animation)) continue;
    slowRates.set(animation, animation.playbackRate);
    animation.playbackRate *= SLOW_RATE;
  }
  for (const animation of slowRates.keys()) if (animation.playState === "finished" || animation.playState === "idle") slowRates.delete(animation);
  slowFrame = nativeFrames().request(slowDown);
};
const setSlowMotion = (on: boolean) => {
  nativeFrames().cancel(slowFrame);
  if (on) {
    slowDown();
    return;
  }
  for (const [animation, rate] of slowRates) animation.playbackRate = rate;
  slowRates.clear();
};

/** How soon after typing began a lost keyboard is taken back from the builder (ms). */
const KEYBOARD_BACK_MS = 600;

/**
 * A text being typed over: its element, its text when it started, and React's own text nodes with their values, which
 * go back in place when it ends (the browser may swap them for new ones while typing; React keeps updating its own).
 */
type Typing = {
  readonly occurrence: { readonly index: number; readonly count: number };
  readonly element: HTMLElement;
  readonly before: string;
  readonly nodes: ReadonlyArray<ChildNode>;
  readonly values: ReadonlyArray<string | null>;
  /** When the typing began, by the page's clock. */
  readonly began: number;
};

const putBack = (typing: Typing, text: string | undefined) => {
  typing.nodes.forEach((node, index) => {
    node.nodeValue = text === undefined ? (typing.values[index] ?? null) : index === 0 ? text : "";
  });
  typing.element.replaceChildren(...typing.nodes);
};

// layout.tsx still passes the site's name, which only Agentation used.
export function OriginkitBridge(_props: { readonly appName: string }) {
  const router = useRouter();
  // The listener below is set up once; it reaches the router through this.
  const navigate = useRef<(path: string) => void>(() => {});
  useEffect(() => {
    navigate.current = (path) => router.push(path);
  }, [router]);
  const pathname = usePathname();
  // The path "ready" said; a later one is a client navigation.
  const announced = useRef<string | null>(null);

  useEffect(() => {
    if (window.parent === window || announced.current === null || announced.current === pathname) return;
    announced.current = pathname;
    post({ type: "navigated", path: pathname });
  }, [pathname]);

  useEffect(() => {
    if (window.parent === window) return;
    // React has the page: screen.ts may hold its inline styles.
    window.dispatchEvent(new Event("originkit-hydrated"));

    const selected = makeBox();
    const editHover = makeBox();
    const editSelected = makeBox();
    // The hovered element is dotted and washed, the picked one a solid line alone: a wash would tint what's being edited.
    editHover.frame.style.borderStyle = "dotted";
    // The other picks' outlines, numbered as the builder's ask numbers them; made as more are picked.
    const otherBoxes: Array<Box> = [];
    let highlightId: string | null = null;
    // More sections outlined with it, each with its own box.
    const alsoBoxes = new Map<string, Box>();
    // The elements a running chat send is about (the Select bar's send), by section and layer, each with its outline.
    let asked: ReadonlyArray<{ readonly instanceId: string; readonly id: string }> = [];
    const askedBoxes: Array<Box> = [];
    let editing = false;
    // Edit (the default) types text over; Select only picks.
    let typable = true;
    // The builder's Select bar listening (edit-mode's `adding`): a plain click adds to the picks.
    let adding = false;
    let ink: ReturnType<typeof reviewInk> | undefined;
    let reviewArrow = false;
    let blocked: Readonly<Record<string, string>> = {};
    let editHovered: Pickable | null = null;
    // The last element picked, and with Shift-click the others, in the order they were picked.
    let picked: Pickable | null = null;
    let others: Array<Pickable> = [];
    let lastPicked = "";
    let typing: Typing | null = null;
    // The inspector's live previews on the picked element: each property's own inline value before, and the classes
    // they were made over (once those change, the edit has landed and the previews go).
    const previews = new Map<string, { readonly value: string; readonly priority: string }>();
    let previewedClasses = "";
    // The last text sent to the builder, which puts it back when the change can't be kept.
    let committed: Typing | null = null;
    let working: Readonly<Record<string, string>> = {};
    let live = new Set<string>();
    // Claude's cursor while a chat send changes the page (app/_originkit/build.ts's edit player), from "claude-status".
    let claudeCursor: GenerativePlayer | null = null;
    let scrollTimer = 0;
    // The section the builder was last told is in view, and the frame that checks it again.
    let inView: string | null | undefined = undefined;
    let inViewFrame = 0;
    const reportInView = () => {
      const line = window.innerHeight / 3;
      let found: string | null = null;
      let nearest = Number.POSITIVE_INFINITY;
      for (const section of document.querySelectorAll<HTMLElement>(SECTION)) {
        const box = section.getBoundingClientRect();
        if (box.height === 0) continue;
        const distance = box.top > line ? box.top - line : box.bottom < line ? line - box.bottom : 0;
        if (distance < nearest) {
          nearest = distance;
          found = section.dataset.sectionId ?? null;
        }
        if (distance === 0) break;
      }
      if (found === inView) return;
      inView = found;
      post({ type: "in-view", instanceId: found });
    };
    const checkInView = () => {
      if (inViewFrame !== 0) return;
      inViewFrame = nativeFrames().request(() => {
        inViewFrame = 0;
        reportInView();
      });
    };
    let holdTimer = 0;
    // The page's own scroll-behavior while `holdScroll` has it off (null: not holding).
    let heldBehaviour: string | null = null;
    // The builder's Layers: watching the page for it while they're open, and the layer picked there, outlined.
    let layersWatch: MutationObserver | null = null;
    let layersTimer = 0;
    let layersSent = "";
    let shownLayers: ReadonlyArray<{ readonly instanceId: string; readonly id: string }> = [];
    const layerBoxes: Array<Box> = [];
    // Its eye and lock: what's hidden by a style of the builder's own, and what a tool can't pick.
    let hiddenStyle: HTMLStyleElement | null = null;
    let locked: ReadonlyArray<Mark> = [];
    const isLocked = (element: Element) => {
      const instanceId = element.closest<HTMLElement>(SECTION)?.dataset.sectionId;
      const id = layerIdOf(element);
      return locked.some((mark) => mark.instanceId === instanceId && (mark.id === undefined || mark.id === id || id?.startsWith(`${mark.id}.`) === true));
    };
    // What a tool takes at a point or in a box: never what's locked.
    const pickableAt = (target: EventTarget | null) => {
      const element = elementAt(target);
      return element === null || isLocked(element) ? null : element;
    };
    const pickablesIn = (area: Area) => elementsIn(area).filter((element) => !isLocked(element));
    /** Whether a selection's words reach into anything locked: its ends' elements, or what holds both. */
    const copyLocked = (range: Range) =>
      [range.startContainer, range.endContainer, range.commonAncestorContainer].some((node) => {
        const element = node instanceof Element ? node : node.parentElement;
        return element !== null && isLocked(element);
      });
    /**
     * What's locked under a tool's pointer, whole (the section, or the locked layer holding the element), outlined in
     * grey and tagged Locked, so a press that picks nothing says why (3 Dec 2026: a lock showed no sign of itself).
     */
    const lockedAt = (target: EventTarget | null): Element | null => {
      const element = elementAt(target);
      const section = element?.closest<HTMLElement>(SECTION) ?? null;
      if (element === null || section === null) return null;
      const instanceId = section.dataset.sectionId;
      const id = layerIdOf(element);
      const mark = locked.find((each) => each.instanceId === instanceId && (each.id === undefined || each.id === id || id?.startsWith(`${each.id}.`) === true));
      if (mark === undefined) return null;
      return mark.id === undefined ? section : layerElement(mark.instanceId, mark.id);
    };
    let lockedHovered: Element | null = null;
    // The row pointed at there: a layer, or (no id) a section.
    let hoveredLayer: { readonly instanceId: string; readonly id: string | undefined } | null = null;
    let hoverBox: Box | null = null;
    // What the pointer is over while a tool picks, as last told to the builder.
    let toldHover = "";
    const tellHover = () => {
      const section = editHovered === null ? null : editHovered.closest<HTMLElement>(SECTION);
      const layer = editHovered === null ? undefined : layerIdOf(editHovered);
      const key = section === null ? "" : `${section.dataset.sectionId ?? ""}/${layer ?? ""}`;
      if (key === toldHover) return;
      toldHover = key;
      post({ type: "element-hovered", instanceId: section?.dataset.sectionId ?? null, ...(layer === undefined ? {} : { layer }) });
    };
    const reportLayers = () => {
      layersTimer = 0;
      const left = { count: MAX_LAYERS };
      // Read as the site draws it: what the eye hides stays listed. Off and on again before the page paints.
      if (hiddenStyle !== null) hiddenStyle.disabled = true;
      const sections = [...document.querySelectorAll<HTMLElement>(SECTION)].map((section) => ({
        instanceId: section.dataset.sectionId ?? "",
        layers: sectionLayers(section, left),
      }));
      if (hiddenStyle !== null) hiddenStyle.disabled = false;
      const key = JSON.stringify(sections);
      if (key === layersSent) return;
      layersSent = key;
      post({ type: "layers", sections });
    };
    const checkLayers = () => {
      if (layersTimer === 0) layersTimer = later(reportLayers, LAYERS_EVERY_MS);
    };
    const watchLayers = (on: boolean) => {
      if (on === (layersWatch !== null)) return;
      layersWatch?.disconnect();
      layersWatch = null;
      cancelLater(layersTimer);
      layersTimer = 0;
      layersSent = "";
      window.removeEventListener("resize", checkLayers);
      if (!on) return;
      layersWatch = new MutationObserver(checkLayers);
      layersWatch.observe(document.body, { childList: true, subtree: true, characterData: true });
      window.addEventListener("resize", checkLayers);
      reportLayers();
    };
    const veils = new Map<string, Veil>();
    const arrivals = new Map<string, Arrival>();
    let ownScrollAt = 0;
    let frame = 0;
    // A press in the Select tool, and whether it became a drag.
    let press: { readonly x: number; readonly y: number } | null = null;
    let dragging = false;
    // The box being dragged, and the outlines of what it would take.
    let dragArea: Area | null = null;
    const dragBoxes: Array<Box> = [];
    let skipClick = false;
    // Copy selected outside the Select tool, told to the builder (which offers rewrites of it) until it goes.
    let copyShown = false;
    let copyFrame = 0;
    // The selection last told (its ends kept apart from any Range, which a write to its text would collapse), the
    // rewrite being tried on it, and the one kept, being written into the code.
    let copyTold: { readonly ends: readonly [Text, number, Text, number]; readonly message: { readonly rect: { readonly x: number }; readonly locked?: boolean } } | null = null;
    let copyTrial: { readonly watch: ReturnType<typeof watchCopy>; readonly shown: ReturnType<typeof writeOver>[number] } | null = null;
    let copyWatch: ReturnType<typeof watchCopy> | null = null;
    const dropTrial = () => {
      copyTrial?.watch.revert();
      copyTrial = null;
    };
    /**
     * The popup goes by the tried words, which may take more or fewer lines than the ones they replaced; its left stays
     * the selection's, so it doesn't slide under the pointer as one rewrite is tried after another.
     */
    const reportTrial = () => {
      if (copyTrial === null || copyTold === null) return;
      const { node, from, to } = copyTrial.shown;
      if (!node.isConnected) {
        dropTrial();
        copyShown = false;
        post({ type: "text-deselected" });
        return;
      }
      const range = document.createRange();
      range.setStart(node, Math.min(from, node.length));
      range.setEnd(node, Math.min(to, node.length));
      const box = range.getBoundingClientRect();
      post({ ...copyTold.message, rect: { x: copyTold.message.rect.x, y: box.y, width: box.width, height: box.height } });
    };
    const tryCopy = (text: string) => {
      dropTrial();
      if (copyTold === null) return;
      const [head, start, tail, end] = copyTold.ends;
      if (!head.isConnected || !tail.isConnected || start > head.length || end > tail.length) return;
      const range = document.createRange();
      range.setStart(head, start);
      range.setEnd(tail, end);
      const written = writeOver(range, text);
      const shown = written[0];
      if (shown === undefined) return;
      copyTrial = { watch: watchCopy(written), shown };
      window.getSelection()?.removeAllRanges();
      reportTrial();
    };
    // `snap`: a pointer's selection grown to whole words shows grown (a key's doesn't, so Shift + Left still shrinks it).
    const reportCopy = (snap = false) => {
      if (editing) return;
      if (copyTrial !== null) {
        // With nothing selected the tried words stand; new words selected put them back first.
        if (window.getSelection()?.isCollapsed ?? true) return;
        dropTrial();
      }
      const found = selectedCopy();
      // Words in a section or layer locked in the Layers are said as locked: the popup offers asking about them and
      // Explain, never a rewrite (the app review, 9 Dec 2026: a locked hero's headline still offered its rewrites).
      const copy = found !== null && copyLocked(found.range) ? { ...found, message: { ...found.message, locked: true } } : found;
      if (copy === null) {
        if (copyShown) post({ type: "text-deselected" });
        copyShown = false;
        return;
      }
      if (snap && copy.grown) {
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(copy.range.cloneRange());
      }
      copyShown = true;
      const { startContainer, startOffset, endContainer, endOffset } = copy.range;
      // A trimmed range's ends are in its text nodes.
      copyTold = { ends: [startContainer as Text, startOffset, endContainer as Text, endOffset], message: copy.message };
      post(copy.message);
    };
    // A selection that collapsed (a click elsewhere, its text replaced) is gone at once; a new one waits for the
    // pointer or key to let go, so a drag isn't told at every step.
    const onSelectionChange = () => {
      if (copyShown && (window.getSelection()?.isCollapsed ?? true)) reportCopy();
    };
    const onCopyEnd = (event: Event) => {
      if (!editing) later(() => reportCopy(event.type === "pointerup"), 0);
    };
    // A press in the page leaves a tried rewrite: the words go back before a new selection starts.
    const onCopyPress = () => {
      if (copyTrial === null) return;
      dropTrial();
      copyShown = false;
      post({ type: "text-deselected" });
    };
    const dragBox = makeBox();
    Object.assign(dragBox.frame.style, { border: `1px solid ${LINE}`, background: `${LINE}14` });
    dragBox.tag.style.display = "none";

    const highlighted = () =>
      highlightId === null ? null : document.querySelector(`[data-section-id="${CSS.escape(highlightId)}"]`);
    // Only Edit changes a section by hand: Select's asks go to Claude, which waits its turn.
    const blockedReason = (element: Element) => (typable ? blocked[sectionOf(element).instanceId] : undefined);

    const hoverLabel = (element: Pickable) => {
      const reason = blockedReason(element);
      if (reason !== undefined) return reason;
      return typable && element instanceof HTMLElement && isTextLeaf(element) ? "Double-click to edit" : "";
    };
    const isPicked = (element: Pickable | null) => element !== null && (element === picked || others.includes(element));

    /** Tells the builder about the picks whenever what it shows of them changes; or that they're gone. */
    const reportPicked = () => {
      if (picked === null) return;
      others = others.filter((element) => element.isConnected);
      if (!picked.isConnected) picked = others.pop() ?? null;
      if (picked === null) {
        lastPicked = "";
        post({ type: "element-deselected" });
        return;
      }
      const message = describe(picked, others);
      const key = JSON.stringify(message);
      if (key === lastPicked) return;
      lastPicked = key;
      post(message);
    };

    // Sections move with scrolling, resizing and HMR, so the outlines follow every frame while one shows.
    const tick = () => {
      // While Claude's cursor works on the page, its own boxes are the only outlines: the section's and the picks'
      // highlight outlines (and the hover's, with the pointer hidden) wait until it's done, then come back as they were.
      const busy = claudeCursor !== null && claudeCursor.finished() === false;
      // A locked section (itself, or with its page) says so on its tag, a padlock before its name.
      const section = busy ? null : highlighted();
      place(selected, section, nameOf(section?.getAttribute("data-section-slug") ?? ""), LINE, section !== null && isLocked(section));
      for (const [id, box] of alsoBoxes) {
        const element = busy ? null : document.querySelector(`[data-section-id="${CSS.escape(id)}"]`);
        place(box, element, nameOf(element?.getAttribute("data-section-slug") ?? ""), LINE, element !== null && isLocked(element));
      }
      const outlined = editing && !busy;
      const target = outlined && !isPicked(editHovered) ? editHovered : null;
      const lockedTarget = outlined && target === null && lockedHovered?.isConnected === true ? lockedHovered : null;
      if (lockedTarget !== null) placeHover(editHover, lockedTarget, "Locked", BLOCKED_LINE, true);
      else placeHover(editHover, target, target === null ? "" : hoverLabel(target), target !== null && blockedReason(target) !== undefined ? BLOCKED_LINE : LINE);
      const lineOf = (element: Pickable | null) => (element !== null && blockedReason(element) !== undefined ? BLOCKED_LINE : LINE);
      // Several picks are numbered in the order picked, the last one last.
      placePick(editSelected, outlined ? picked : null, others.length === 0 ? "" : String(others.length + 1), lineOf(picked));
      others.forEach((element, index) => {
        const box = otherBoxes[index] ?? makeBox();
        otherBoxes[index] = box;
        placePick(box, outlined ? element : null, String(index + 1), lineOf(element));
      });
      for (const box of otherBoxes.slice(others.length)) box.frame.style.display = "none";
      // What a running send is about stays outlined after its picks are let go (not while picked again, nor under the
      // cursor's own boxes).
      asked.forEach(({ instanceId, id }, index) => {
        const box = askedBoxes[index] ?? makeBox();
        askedBoxes[index] = box;
        const element = busy ? null : layerElement(instanceId, id);
        placePick(box, element !== null && isPicked(element as Pickable) ? null : element, asked.length === 1 ? "" : String(index + 1), LINE);
      });
      for (const box of askedBoxes.slice(asked.length)) box.frame.style.display = "none";
      const caught = dragArea === null ? [] : pickablesIn(dragArea);
      caught.forEach((element, index) => {
        const box = dragBoxes[index] ?? makeBox();
        dragBoxes[index] = box;
        box.frame.style.borderStyle = "dotted";
        placeHover(box, element, "", blockedReason(element) !== undefined ? BLOCKED_LINE : LINE);
      });
      for (const box of dragBoxes.slice(caught.length)) box.frame.style.display = "none";
      shownLayers.forEach(({ instanceId, id }, index) => {
        const box = layerBoxes[index] ?? makeBox();
        layerBoxes[index] = box;
        place(box, layerElement(instanceId, id), "");
      });
      for (const box of layerBoxes.slice(shownLayers.length)) box.frame.style.display = "none";
      if (hoverBox !== null) {
        const over = hoveredLayer === null ? null : hoveredLayer.id === undefined ? document.querySelector(`[data-section-id="${CSS.escape(hoveredLayer.instanceId)}"]`) : layerElement(hoveredLayer.instanceId, hoveredLayer.id);
        place(hoverBox, over, "");
      }
      // An edit landed (its classes changed by HMR): the previews made over the old classes go.
      if (previews.size > 0 && picked !== null && (picked.getAttribute("class") ?? "") !== previewedClasses) clearPreviews();
      if (editing) reportPicked();
      for (const [id, veil] of veils) {
        const label = working[id];
        if (label === undefined) {
          veil.frame.remove();
          veils.delete(id);
          continue;
        }
        // Claude's cursor says what it's doing there and shows what changes: a live section's ring and its corner tag
        // go while it's there (a first build's checks ringed every section on the page).
        const cursorOn = claudeCursor !== null && claudeCursor.finished() === false && live.has(id);
        // A section being revealed shows plainly first: its veil waits until the reveal is done.
        placeVeil(veil, arrivals.has(id) || cursorOn ? null : document.querySelector(`[data-section-id="${CSS.escape(id)}"]`), label, live.has(id));
      }
      for (const [id, arrival] of arrivals) {
        const element = document.querySelector(`[data-section-id="${CSS.escape(id)}"]`);
        if (element === null) {
          if (Date.now() > arrival.until) {
            arrival.cover?.remove();
            arrivals.delete(id);
          }
          continue;
        }
        if (arrival.cover === undefined) {
          // Covered as soon as it renders, so it never flashes before its reveal.
          arrival.cover = makeCover();
          const follow = arrival.follow && Date.now() - ownScrollAt > OWN_SCROLL_MS;
          if (follow) element.scrollIntoView({ behavior: "smooth", block: "start" });
          arrival.startAt = Date.now() + (follow ? FOLLOW_SETTLE_MS : 60);
        }
        const rect = element.getBoundingClientRect();
        Object.assign(arrival.cover.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
        if (arrival.started !== true && Date.now() >= (arrival.startAt ?? 0)) {
          arrival.started = true;
          const cover = arrival.cover;
          wipe(cover, () => {
            cover.remove();
            arrivals.delete(id);
          });
        }
      }
      frame =
        editing || highlightId !== null || asked.length > 0 || shownLayers.length > 0 || hoveredLayer !== null || alsoBoxes.size > 0 || veils.size > 0 || arrivals.size > 0
          ? nativeFrames().request(tick)
          : 0;
    };
    const redraw = () => {
      if (frame === 0) frame = nativeFrames().request(tick);
    };

    const clearPreviews = () => {
      if (picked !== null) {
        for (const [property, before] of previews) picked.style.setProperty(property, before.value, before.priority);
        if (picked.getAttribute("style") === "") picked.removeAttribute("style");
      }
      previews.clear();
    };

    const preview = (property: string, value: string | null) => {
      if (picked === null) return;
      if (previews.size === 0) previewedClasses = picked.getAttribute("class") ?? "";
      if (!previews.has(property)) {
        previews.set(property, { value: picked.style.getPropertyValue(property), priority: picked.style.getPropertyPriority(property) });
      }
      if (value === null) {
        const before = previews.get(property);
        picked.style.setProperty(property, before?.value ?? "", before?.priority ?? "");
        previews.delete(property);
      } else {
        picked.style.setProperty(property, value, "important");
      }
      reportPicked();
    };

    /** A plain click: this element alone is picked (null: none is). */
    const pick = (element: Pickable | null) => {
      // The same one again: nothing about it changed, but the builder's bar takes the keyboard back.
      if (element === picked && others.length === 0) {
        if (element !== null) post({ type: "picked-again" });
        return;
      }
      clearPreviews();
      picked = element;
      others = [];
      lastPicked = "";
      if (element === null) post({ type: "element-deselected" });
      else reportPicked();
      redraw();
    };
    /** A Shift-click: the element joins the picks, or leaves them when it's one already. */
    const togglePick = (element: Pickable) => {
      clearPreviews();
      if (element === picked) picked = others.pop() ?? null;
      else if (others.includes(element)) others = others.filter((other) => other !== element);
      else {
        if (picked !== null) others.push(picked);
        picked = element;
      }
      lastPicked = "";
      if (picked === null) post({ type: "element-deselected" });
      else reportPicked();
      redraw();
    };

    /** A drag's catch, in the page's order, the last one last; nothing caught lets the picks go. */
    const pickAll = (elements: ReadonlyArray<Pickable>) => {
      clearPreviews();
      picked = elements.at(-1) ?? null;
      others = elements.slice(0, -1);
      lastPicked = "";
      if (picked === null) post({ type: "element-deselected" });
      else reportPicked();
      redraw();
    };

    /** One pick let go (its tag taken off the Select bar), by its place in the order picked: the rest stay, renumbered. */
    const unpick = (index: number) => {
      const all = picked === null ? others : [...others, picked];
      const gone = all[index];
      if (gone === undefined) return;
      togglePick(gone);
    };

    // A double-click's first click opens the builder's bar, whose field takes the keyboard. Landing just after the
    // typing began, that isn't the founder leaving: the page takes the keyboard back.
    const onTypingBlur = () => {
      const current = typing;
      if (current === null || performance.now() - current.began >= KEYBOARD_BACK_MS) return endTyping(true);
      // A tick later: the element loses focus before the page knows the keyboard has left it.
      window.setTimeout(() => {
        if (typing !== current) return;
        if (document.hasFocus()) endTyping(true);
        else current.element.focus();
      }, 0);
    };

    /** Ends typing: Enter or leaving keeps the text and sends it; Escape (`keep` false) puts the old text back. */
    const endTyping = (keep: boolean) => {
      const current = typing;
      if (current === null) return;
      typing = null;
      current.element.removeEventListener("blur", onTypingBlur);
      current.element.removeAttribute("contenteditable");
      const after = normalize(current.element.textContent ?? "");
      if (!keep || after === "" || after === current.before) {
        putBack(current, undefined);
        return;
      }
      putBack(current, after);
      committed = current;
      post({
        type: "text-edit",
        ...sectionOf(current.element),
        ...sourceOf(current.element),
        tag: current.element.tagName.toLowerCase(),
        before: current.before,
        after,
        ...current.occurrence,
      });
    };

    const startTyping = (element: Pickable) => {
      if (!typable || !(element instanceof HTMLElement) || !isTextLeaf(element) || blockedReason(element) !== undefined) return;
      endTyping(true);
      pick(element);
      const nodes = [...element.childNodes];
      const before = normalize(element.textContent ?? "");
      typing = { element, before, occurrence: occurrenceOf(element, before), nodes, values: nodes.map((node) => node.nodeValue), began: performance.now() };
      element.contentEditable = "plaintext-only";
      element.spellcheck = false;
      element.addEventListener("blur", onTypingBlur);
      // The builder leaves the keyboard here.
      post({ type: "typing-started" });
      element.focus();
      const range = document.createRange();
      range.selectNodeContents(element);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    };

    const setEditing = (on: boolean) => {
      // The Select tool picks elements: a selection made before it goes.
      if (on && copyShown) {
        dropTrial();
        copyShown = false;
        window.getSelection()?.removeAllRanges();
        post({ type: "text-deselected" });
      }
      if (!on) {
        ink?.clear();
        ink = undefined;
        endTyping(false);
        editHovered = null;
        lockedHovered = null;
        tellHover();
        press = null;
        dragging = false;
        dragArea = null;
        for (const box of [dragBox, ...dragBoxes]) box.frame.style.display = "none";
        pick(null);
      }
      editing = on;
      redraw();
    };

    // A design being built on the Canvas (`watchDrawing`); `plotting`: the builder plots each save's parts first.
    let drawing: ReturnType<typeof watchDrawing> | null = null;
    let plotting = false;
    // A first build's drawing sheet (app/_originkit/sheet.ts), from the builder's first build-status; never with reduced motion.
    let building: SheetBuildPlayer | null = null;
    // Comments' pins (app/_originkit/comments.ts), started by the first "comment-pins".
    let comments: ReturnType<typeof startComments> | null = null;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const data: unknown = event.data;
      if (typeof data !== "object" || data === null || !("source" in data) || data.source !== "originkit-builder") return;
      if (!("type" in data)) return;
      if (data.type === "edit-mode" && "on" in data && typeof data.on === "boolean") {
        const reasons = "blocked" in data ? asRecord(data.blocked) : {};
        blocked = Object.fromEntries(Object.entries(reasons).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
        typable = !("kind" in data && data.kind === "select");
        const listening = data.on && "adding" in data && data.adding === true;
        const mark = "reviewMark" in data ? data.reviewMark : undefined;
        reviewArrow = mark === "arrow";
        // Review's Select draws nothing: a press picks and a drag boxes, listening or not.
        if (data.on && mark !== "select" && (listening || mark === "pen" || reviewArrow)) {
          ink ??= reviewInk(pickableAt);
        } else if (ink) {
          if (ink.drawing) {
            skipClick = true;
            stopDrag();
          }
          ink.clear();
          ink = undefined;
        }
        adding = listening;
        if (!typable) endTyping(true);
        if (data.on !== editing) setEditing(data.on);
        // A section that just became blocked can't be typed in any more.
        if (typing !== null && blockedReason(typing.element) !== undefined) endTyping(false);
      }
      if (data.type === "draw" && "on" in data && typeof data.on === "boolean") {
        if (!data.on) {
          drawing?.stop();
          drawing = null;
        } else {
          plotting = "plot" in data && data.plot === true;
          drawing ??= watchDrawing(() => plotting);
          if ("fresh" in data && data.fresh === true) drawing.cover();
          if ("now" in data && data.now === true) drawing.drawAll();
        }
      }
      if (data.type === "edit-picked" && editing && picked !== null && others.length === 0) startTyping(picked);
      if (data.type === "deselect") pick(null);
      if (data.type === "unpick" && "index" in data && typeof data.index === "number") unpick(data.index);
      if (data.type === "clear-selection") {
        if (copyTrial !== null) copyShown = false;
        dropTrial();
        window.getSelection()?.removeAllRanges();
      }
      // Never over locked words (`copyLocked`): the popup offers no rewrite there, and this keeps it so.
      if (data.type === "replace-copy" && "text" in data && typeof data.text === "string" && copyTold?.message.locked !== true) tryCopy(data.text.slice(0, 2000));
      if (data.type === "copy-untry") dropTrial();
      if (data.type === "copy-keep" && copyTrial !== null) {
        copyWatch?.settle();
        copyWatch = copyTrial.watch;
        copyTrial = null;
        copyTold = null;
        copyShown = false;
      }
      if (data.type === "copy-revert") {
        copyWatch?.revert();
        copyWatch = null;
      }
      if (data.type === "copy-settle") {
        copyWatch?.settle();
        copyWatch = null;
      }
      if (data.type === "pick-parent" && editing && picked !== null) {
        const parent = parentOf(picked);
        if (parent !== null) pick(parent);
      }
      if (
        data.type === "style-preview" &&
        "property" in data &&
        typeof data.property === "string" &&
        /^[a-z][a-z-]*$/.test(data.property) &&
        "value" in data &&
        (data.value === null || (typeof data.value === "string" && data.value.length <= 200))
      ) {
        preview(data.property, data.value);
      }
      if (data.type === "style-preview-clear") {
        clearPreviews();
        reportPicked();
      }
      if (data.type === "text-revert" && committed !== null) {
        putBack(committed, undefined);
        committed = null;
      }
      if (data.type === "navigate" && "path" in data && typeof data.path === "string" && PAGE_PATH.test(data.path)) {
        if (data.path !== window.location.pathname) navigate.current(data.path);
      }
      if (data.type === "area-query" && "rect" in data) {
        const rect = asRecord(data.rect);
        const [x, y, width, height] = [rect.x, rect.y, rect.width, rect.height];
        if (![x, y, width, height].every((value) => typeof value === "number" && Number.isFinite(value))) return;
        const [left, top, w, h] = [x, y, width, height] as [number, number, number, number];
        const instanceIds: Array<string> = [];
        for (const section of document.querySelectorAll(SECTION)) {
          const box = section.getBoundingClientRect();
          const id = section.getAttribute("data-section-id");
          const overlaps = box.right > left && box.left < left + w && box.bottom > top && box.top < top + h;
          if (overlaps && id !== null && !instanceIds.includes(id)) instanceIds.push(id);
        }
        post({ type: "area-info", id: "id" in data ? data.id : null, instanceIds, scrollX: window.scrollX, scrollY: window.scrollY });
      }
      if (data.type === "area-mode" && "on" in data && data.on === true) prepareCapture?.();
      if (data.type === "capture-area" && "rect" in data) {
        const id = "id" in data ? data.id : null;
        const rect = asRecord(data.rect);
        const scale = "scale" in data && typeof data.scale === "number" && data.scale > 0 && data.scale <= 4 ? data.scale : 1;
        const [x, y, width, height] = [rect.x, rect.y, rect.width, rect.height];
        if (captureArea === undefined || ![x, y, width, height].every((value) => typeof value === "number" && Number.isFinite(value))) {
          post({ type: "area-shot", id, data: null });
          return;
        }
        captureArea({ x: x as number, y: y as number, width: width as number, height: height as number }, scale).then(
          (url) => post({ type: "area-shot", id, data: url }),
          () => post({ type: "area-shot", id, data: null }),
        );
      }
      if (data.type === "scroll-by" && "dx" in data && "dy" in data && typeof data.dx === "number" && typeof data.dy === "number") {
        window.scrollBy({ left: data.dx, top: data.dy, behavior: "instant" });
      }
      if (data.type === "highlight" && "instanceId" in data) {
        highlightId = typeof data.instanceId === "string" ? data.instanceId : null;
        const also = new Set("also" in data && Array.isArray(data.also) ? data.also.filter((id): id is string => typeof id === "string" && id !== highlightId) : []);
        for (const [id, box] of alsoBoxes) {
          if (also.has(id)) continue;
          box.frame.remove();
          alsoBoxes.delete(id);
        }
        for (const id of also) if (!alsoBoxes.has(id)) alsoBoxes.set(id, makeBox());
        asked =
          "picks" in data && Array.isArray(data.picks)
            ? data.picks.flatMap((each: unknown) => {
                const where = asRecord(each);
                return typeof where.instanceId === "string" && typeof where.layer === "string" ? [{ instanceId: where.instanceId, id: where.layer }] : [];
              })
            : [];
        redraw();
      }
      if (data.type === "scroll-to" && "y" in data && typeof data.y === "number" && data.y > 0) holdScroll(data.y);
      if (data.type === "working" && "sections" in data) {
        working = Object.fromEntries(
          Object.entries(asRecord(data.sections)).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
        );
        live = new Set("live" in data && Array.isArray(data.live) ? data.live.filter((id): id is string => typeof id === "string") : []);
        for (const id of Object.keys(working)) if (!veils.has(id)) veils.set(id, makeVeil());
        redraw();
      }
      if (
        data.type === "build-status" &&
        "says" in data &&
        typeof data.says === "string" &&
        "done" in data &&
        typeof data.done === "boolean" &&
        !reducedMotion()
      ) {
        const status = {
          says: data.says,
          slug: "slug" in data && typeof data.slug === "string" ? data.slug : null,
          done: data.done,
          scale: "scale" in data && typeof data.scale === "number" && data.scale > 0 ? data.scale : 1,
          reviewing: "reviewing" in data && data.reviewing === true,
        };
        // A build that ended before the page was there has nothing left to draw.
        if (building === null && !status.done) building = makeSheetBuildPlayer(playerClock);
        building?.status(status);
      }
      if (
        data.type === "claude-status" &&
        "says" in data &&
        typeof data.says === "string" &&
        "done" in data &&
        typeof data.done === "boolean" &&
        !reducedMotion()
      ) {
        const status = {
          says: data.says,
          slug: "slug" in data && typeof data.slug === "string" ? data.slug : null,
          done: data.done,
          scale: "scale" in data && typeof data.scale === "number" && data.scale > 0 ? data.scale : 1,
          live: [...live],
          about: "about" in data && typeof data.about === "string" ? data.about : null,
          reviewing: "reviewing" in data && data.reviewing === true,
        };
        // A send after one whose Done has gone gets a cursor of its own.
        if (claudeCursor?.finished() === true && !status.done) {
          claudeCursor.stop();
          claudeCursor = null;
        }
        // It waits by what the founder picked: an element, else the section they selected.
        if (claudeCursor === null && !status.done) {
          claudeCursor = makeGenerativeEditPlayer(playerClock);
        }
        claudeCursor?.status(status);
        redraw();
      }
      // The send ended: once Claude's cursor has said Done and gone (or there was none), the builder may reload the
      // frame (its settled reload), which would otherwise cut the cursor's last gestures short.
      if (data.type === "claude-status" && "done" in data && data.done === true) {
        const cursor = claudeCursor;
        const told = () => {
          if (cursor !== claudeCursor) return;
          if (cursor === null || cursor.finished()) post({ type: "cursor-done" });
          else playerClock.later(told, 100);
        };
        told();
      }
      if (data.type === "arrived" && "instanceIds" in data && Array.isArray(data.instanceIds) && building !== null) {
        building.arrived(data.instanceIds.filter((id): id is string => typeof id === "string"));
      } else if (data.type === "arrived" && "instanceIds" in data && Array.isArray(data.instanceIds)) {
        const follow = "follow" in data && data.follow === true;
        for (const id of data.instanceIds) {
          if (typeof id !== "string" || arrivals.has(id)) continue;
          // Reduced motion: no reveal, only the scroll to it, at once.
          if (reducedMotion()) {
            if (follow && Date.now() - ownScrollAt > OWN_SCROLL_MS) {
              later(() => document.querySelector(`[data-section-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "start" }), 300);
            }
            continue;
          }
          arrivals.set(id, { follow, until: Date.now() + ARRIVAL_WAIT_MS });
        }
        redraw();
      }
      if (data.type === "motion-replay" && "instanceId" in data && typeof data.instanceId === "string") {
        replaySection(data.instanceId, "remount" in data && data.remount === true);
      }
      if (data.type === "slow-motion" && "on" in data && typeof data.on === "boolean") setSlowMotion(data.on);
      if (data.type === "comment-pins" && "pins" in data && Array.isArray(data.pins)) {
        const pins = data.pins.filter(
          (pin: unknown): pin is PagePin =>
            typeof pin === "object" && pin !== null && "id" in pin && typeof pin.id === "string" && "fx" in pin && typeof pin.fx === "number" && "fy" in pin && typeof pin.fy === "number",
        );
        const draft = "draft" in data && typeof data.draft === "object" && data.draft !== null ? (data.draft as PinDraft) : null;
        comments ??= startComments(post, layerElement, COMMENT_PICKING);
        comments.set({ pins, mode: "mode" in data && data.mode === true, open: "open" in data && typeof data.open === "string" ? data.open : null, draft });
      }
      if (data.type === "motion-pause" && "paused" in data && typeof data.paused === "boolean") {
        motionGate()?.setPaused(data.paused, "hold" in data && data.hold === true);
      }
      if (data.type === "layers-watch" && "on" in data && typeof data.on === "boolean") watchLayers(data.on);
      if (data.type === "layer-show" && "layers" in data) {
        shownLayers = layersIn(data.layers);
        const last = shownLayers.at(-1);
        if (last !== undefined) bringIntoView(layerElement(last.instanceId, last.id), bringOf("bring" in data ? data.bring : undefined), "center");
        redraw();
      }
      if (data.type === "layer-marks" && "hidden" in data && "locked" in data) {
        const hidden = marksIn(data.hidden);
        locked = marksIn(data.locked);
        if (hidden.length === 0) {
          hiddenStyle?.remove();
          hiddenStyle = null;
        } else {
          if (hiddenStyle === null) {
            hiddenStyle = document.createElement("style");
            hiddenStyle.dataset.originkitHidden = "";
            document.head.append(hiddenStyle);
          }
          // A rule each, so one a browser can't read doesn't drop the others.
          hiddenStyle.textContent = hidden.map((mark) => `${markSelector(mark)}{display:none!important}`).join("\n");
        }
        editHovered = null;
        lockedHovered = null;
        // A pick that's hidden now is let go: there's nothing left to act on.
        if (picked !== null && [picked, ...others].some((element) => element.getClientRects().length === 0)) {
          endTyping(false);
          pick(null);
        }
        redraw();
      }
      if (data.type === "layer-hover" && "instanceId" in data) {
        hoveredLayer = typeof data.instanceId === "string" ? { instanceId: data.instanceId, id: "id" in data && typeof data.id === "string" ? data.id : undefined } : null;
        if (hoveredLayer !== null && hoverBox === null) {
          hoverBox = makeBox();
          hoverBox.frame.style.borderWidth = "1px";
        }
        redraw();
      }
      if (data.type === "pick-layers" && "layers" in data && editing) {
        const elements = layersIn(data.layers).flatMap(({ instanceId, id }) => {
          const element = layerElement(instanceId, id);
          return (element instanceof HTMLElement || element instanceof SVGElement) && element.getClientRects().length > 0 ? [element] : [];
        });
        endTyping(true);
        const last = elements.at(-1) ?? null;
        pick(last);
        if (last !== null && elements.length > 1) {
          others = elements.slice(0, -1);
          lastPicked = "";
          reportPicked();
        }
        bringIntoView(last, bringOf("bring" in data ? data.bring : undefined), "center");
        redraw();
      }
      if (data.type === "scroll-to-section" && "instanceId" in data && typeof data.instanceId === "string") {
        const element = document.querySelector(`[data-section-id="${CSS.escape(data.instanceId)}"]`);
        if ("follow" in data && data.follow === true) {
          // Claude at work on it: to the middle of the screen (its top, when it's taller than one), only when it's out
          // of sight and the visitor hasn't scrolled a moment ago.
          if (element !== null && Date.now() - ownScrollAt > OWN_SCROLL_MS) {
            bringIntoView(element, "show", element.getBoundingClientRect().height < window.innerHeight ? "center" : "start");
          }
        } else bringIntoView(element, bringOf("bring" in data ? data.bring : undefined), "start");
      }
    };
    // The visitor's own scrolling, so a section arriving doesn't pull the page away from where they are reading.
    const onOwnScroll = () => {
      ownScrollAt = Date.now();
    };

    // Where the page is, once scrolling stops, for the builder to bring back after a reload.
    const onScroll = () => {
      if (ink?.drawing) {
        skipClick = true;
        stopDrag();
      }
      // A selection the builder shows a popup by moves with the page.
      if (copyShown && copyFrame === 0) {
        copyFrame = nativeFrames().request(() => {
          copyFrame = 0;
          if (copyTrial === null) reportCopy();
          else reportTrial();
        });
      }
      checkInView();
      cancelLater(scrollTimer);
      scrollTimer = later(() => post({ type: "scrolled", y: Math.round(window.scrollY) }), 150);
    };
    // Sections and images still lay out, and Next scrolls a fresh page to its top as it hydrates (in dev that can be
    // seconds after load): the place is held until nothing has pulled it away for HOLD_QUIET_MS (at most HOLD_MAX_MS),
    // or the visitor scrolls themselves. Meanwhile the page's own `scroll-behavior: smooth` is off, so a pull is undone
    // at once: smooth, Next's scroll to the top ran the whole page past in view after a settled reload (3 Dec 2026).
    const holdScroll = (y: number) => {
      const from = Date.now();
      let pulledAt = from;
      let held = true;
      const root = document.documentElement;
      cancelLater(holdTimer);
      heldBehaviour ??= root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      const letGo = () => {
        held = false;
      };
      for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.addEventListener(type, letGo, { passive: true, once: true });
      const hold = () => {
        const now = Date.now();
        if (!held || now - pulledAt > HOLD_QUIET_MS || now - from > HOLD_MAX_MS) {
          root.style.scrollBehavior = heldBehaviour ?? "";
          heldBehaviour = null;
          return;
        }
        // Off the place (pulled, or the page not yet tall enough while sections load): put back, and held on.
        if (Math.abs(window.scrollY - y) > 2) {
          window.scrollTo({ top: y, behavior: "instant" });
          pulledAt = now;
        }
        holdTimer = later(hold, 50);
      };
      hold();
    };

    const inTyping = (target: EventTarget | null) => typing !== null && target instanceof Node && typing.element.contains(target);

    const onPointerMove = (event: PointerEvent) => {
      if (editing && adding && press === null) ink?.hover(event);
      if (editing && press !== null && !dragging && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_PX) {
        dragging = true;
        editHovered = null;
        lockedHovered = null;
        tellHover();
        // The builder's bar lets the pointer through while the box is out, or the drag would stop at its edge.
        post({ type: "pick-drag", on: true });
        // The drag stays the page's while the pointer is over the builder's bar or off the frame, release included.
        try {
          document.documentElement.setPointerCapture(event.pointerId);
        } catch {
          // A pointer already gone: the move below finds the button up.
        }
      }
      // Let go somewhere the page never heard of: the drag ends where it was.
      if (dragging && (event.buttons & 1) === 0) return finishDrag(event);
      if (dragging && press !== null) {
        if (ink) return ink.draw(press, event, reviewArrow);
        const x = Math.max(0, Math.min(event.clientX, window.innerWidth));
        const y = Math.max(0, Math.min(event.clientY, window.innerHeight));
        dragArea = { left: Math.min(press.x, x), top: Math.min(press.y, y), right: Math.max(press.x, x), bottom: Math.max(press.y, y) };
        Object.assign(dragBox.frame.style, {
          display: "block",
          left: `${dragArea.left}px`,
          top: `${dragArea.top}px`,
          width: `${dragArea.right - dragArea.left}px`,
          height: `${dragArea.bottom - dragArea.top}px`,
        });
        redraw();
        return;
      }
      if (editing) {
        editHovered = inTyping(event.target) ? null : pickableAt(event.target);
        lockedHovered = editHovered === null && !inTyping(event.target) ? lockedAt(event.target) : null;
        tellHover();
        redraw();
      }
    };
    // The pointer gone off the page (onto the builder's bar or its menus over the frame, or out of the frame): nothing
    // here is under it, so the hover outline goes rather than staying on the last element it crossed.
    const onPointerOut = (event: PointerEvent) => {
      if (!editing || dragging || event.relatedTarget !== null || (editHovered === null && lockedHovered === null)) return;
      editHovered = null;
      lockedHovered = null;
      tellHover();
      redraw();
    };
    // A drag in Select or Edit ends: what the box touches is picked (Shift adds it to the picks), and the click the drag
    // makes doesn't pick. The pointer taken away (pointercancel) picks nothing.
    const endDrag = (event: PointerEvent) => {
      if (event.type === "pointerup") return finishDrag(event);
      if (event.type === "pointercancel") stopDrag();
    };
    const finishDrag = (event: PointerEvent) => {
      if (ink?.drawing) {
        skipClick = true;
        void ink.finish({ x: event.clientX, y: event.clientY });
      } else if (dragging && dragArea !== null) {
        const had = event.shiftKey ? [...others, ...(picked === null ? [] : [picked])] : [];
        endTyping(true);
        pickAll([...had, ...pickablesIn(dragArea).filter((element) => !had.includes(element))].slice(0, MAX_DRAG_PICKS));
        skipClick = true;
      }
      stopDrag();
    };
    const stopDrag = () => {
      if (ink?.drawing) ink.clear();
      if (dragging) post({ type: "pick-drag", on: false });
      dragBox.frame.style.display = "none";
      dragArea = null;
      dragging = false;
      press = null;
      redraw();
    };

    // Capture on window runs before the page's own handlers, so a link or button inside a section doesn't act.
    // Comments' own layer (comments.ts: its pins) takes its presses itself, picking or not.
    const onComments = (target: EventTarget | null) => target instanceof Element && target.closest("[data-originkit-comments]") !== null;
    const swallow = (event: Event) => {
      if (!editing || inTyping(event.target) || onComments(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type === "pointerdown" && event instanceof PointerEvent && event.button === 0) {
        press = { x: event.clientX, y: event.clientY };
        // A drag whose click never came doesn't take the next one.
        skipClick = false;
      }
      if (event instanceof PointerEvent) endDrag(event);
    };
    const onClick = (event: MouseEvent) => {
      if (!editing || inTyping(event.target) || onComments(event.target)) return;
      swallow(event);
      if (skipClick) {
        skipClick = false;
        return;
      }
      endTyping(true);
      const element = pickableAt(event.target);
      // Shift-click adds to the picks or takes one off; a plain click (or one on nothing) starts over. While the
      // builder listens (talk and point), every click adds as Shift-click does, and one on nothing lets nothing go.
      if ((event.shiftKey || adding) && element !== null) togglePick(element);
      else if (!adding) pick(element);
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (!editing || inTyping(event.target) || onComments(event.target)) return;
      swallow(event);
      const element = pickableAt(event.target);
      if (element !== null && !event.shiftKey) startTyping(element);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        if (editing && !event.repeat) post({ type: "shift-down" });
        return;
      }
      // ⌘K (Ctrl+K off a Mac): the builder's command menu; ⌘B its Files sidebar; ⌘⇧B its Database. The app can't hear them while this
      // page has the keyboard. Not while typing in a field.
      const target = event.target instanceof HTMLElement ? event.target : null;
      const typingIn = target !== null && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      const command = (event.metaKey || event.ctrlKey) && !event.altKey && !typingIn;
      if ((event.metaKey || event.ctrlKey) && event.altKey && !event.shiftKey && !typingIn && event.code === "KeyB") {
        event.preventDefault();
        post({ type: "shortcut", name: "toggle-chat" });
        return;
      }
      if (command && event.code === "KeyK" && !event.shiftKey) {
        event.preventDefault();
        post({ type: "shortcut", name: "palette" });
        return;
      }
      if (command && event.code === "KeyB" && !event.shiftKey) {
        event.preventDefault();
        post({ type: "shortcut", name: "toggle-sidebar" });
        return;
      }
      if (command && event.code === "KeyB" && event.shiftKey) {
        event.preventDefault();
        post({ type: "shortcut", name: "database" });
        return;
      }
      // ⌘\ (Figma's Show / Hide UI): the builder's full preview.
      if (command && event.code === "Backslash" && !event.shiftKey) {
        event.preventDefault();
        post({ type: "shortcut", name: "full-preview" });
        return;
      }
      // ⌘P by the letter: the builder's preview key (the full preview; a Canvas Preview closes), never the page's print.
      if (command && event.key.toLowerCase() === "p" && !event.shiftKey) {
        event.preventDefault();
        post({ type: "shortcut", name: "preview" });
        return;
      }
      // ⌘Z / ⌘⇧Z by the letter, as the system's undo is: the builder's Undo (the copy popup's last change first) and
      // Redo. Never in a field of the page or text being typed over, whose own undo it is.
      if (command && event.key.toLowerCase() === "z" && !event.altKey && !typingIn && typing === null) {
        event.preventDefault();
        post({ type: "shortcut", name: event.shiftKey ? "redo" : "undo" });
        return;
      }
      // The preview and the builder's prompt field use the same platform shortcut.
      const talk = event.code === "Space" && !event.metaKey && (navigator.platform.startsWith("Win")
        ? event.ctrlKey && event.shiftKey && !event.altKey
        : event.altKey && !event.ctrlKey && !event.shiftKey);
      if (ink !== undefined && talk && !event.repeat && !typingIn && typing === null) {
        event.preventDefault();
        post({ type: "shortcut", name: "talk" });
        return;
      }
      if (event.code === "KeyS" && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && !typingIn && typing === null) {
        event.preventDefault();
        post({ type: "shortcut", name: "select" });
        return;
      }
      // R: the builder's Review (talk and point).
      if (event.code === "KeyR" && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && !typingIn && typing === null) {
        event.preventDefault();
        post({ type: "shortcut", name: "review" });
        return;
      }
      if (event.code === "KeyT" && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && !typingIn && typing === null) {
        event.preventDefault();
        post({ type: "shortcut", name: "edit" });
        return;
      }
      // C: the builder's comment mode; ⇧C shows or hides the comments' pins.
      if (event.code === "KeyC" && !event.metaKey && !event.ctrlKey && !event.altKey && !typingIn && typing === null) {
        event.preventDefault();
        post({ type: "shortcut", name: event.shiftKey ? "comment-pins" : "comment" });
        return;
      }
      // A: the builder's Ask about an area (beside S, Select, and T, Edit; ⌘K is its command menu).
      if (event.code === "KeyA" && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && !typingIn && typing === null) {
        event.preventDefault();
        post({ type: "shortcut", name: "ask-area" });
        return;
      }
      if (editing && typing !== null) {
        if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          endTyping(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          endTyping(false);
        }
        return;
      }
      if (editing && event.key === "Enter" && picked !== null && others.length === 0) {
        event.preventDefault();
        startTyping(picked);
        return;
      }
      if (event.key !== "Escape") return;
      // Outside the Select tool Escape is the builder's: it leaves the full preview.
      if (!editing) {
        if (!typingIn) post({ type: "shortcut", name: "escape" });
        return;
      }
      event.preventDefault();
      if (ink?.drawing) {
        skipClick = true;
        stopDrag();
        return;
      }
      // First the picked elements (the builder's bar closes with them), then the tool.
      if (picked !== null) {
        pick(null);
        return;
      }
      setEditing(false);
      post({ type: "edit-cancelled" });
    };

    const onShiftUp = (event: KeyboardEvent) => {
      if (editing && event.key === "Shift") post({ type: "shift-up" });
    };

    // ← → with no modifier, outside a field and the Select tool: the builder's to step with (a Canvas Preview's previous
    // and next design). Heard last, as it bubbles, so a key the page took for itself (a carousel's) isn't passed on, and
    // never held back: the page does with it what it would.
    const onArrow = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || editing || typing !== null) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target !== null && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      post({ type: "arrow", key: event.key === "ArrowLeft" ? "left" : "right" });
    };

    // Someone at work in the page, which the builder's window never hears (a frame's input stays in the frame): said at
    // most every 2s, so the builder's idle hold (its previewMotion.ts, `usePersonIdle`) never stills a page being used.
    let activeAt = 0;
    const onActive = () => {
      const now = Date.now();
      if (now - activeAt < 2000) return;
      activeAt = now;
      post({ type: "active" });
    };
    const activity = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"];
    for (const type of activity) window.addEventListener(type, onActive, { capture: true, passive: true });

    window.addEventListener("message", onMessage);
    window.addEventListener("pointermove", onPointerMove, true);
    window.addEventListener("pointerout", onPointerOut, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("dblclick", onDoubleClick, true);
    for (const type of ["pointerdown", "mousedown", "pointerup", "pointercancel", "mouseup", "submit"]) {
      window.addEventListener(type, swallow, true);
    }
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keydown", onArrow);
    window.addEventListener("keyup", onShiftUp, true);
    window.addEventListener("pointerdown", onCopyPress, true);
    window.addEventListener("pointerup", onCopyEnd);
    window.addEventListener("keyup", onCopyEnd);
    document.addEventListener("selectionchange", onSelectionChange);
    window.addEventListener("scroll", onScroll, { passive: true });
    for (const type of ["wheel", "touchmove"]) window.addEventListener(type, onOwnScroll, { passive: true });
    // On the Canvas a pinch or ⌘-scroll is the board's zoom: app/_originkit/board-zoom.ts passes it on, started before
    // the app's code (instrumentation-client.ts), so a page still loading or broken passes it on too.
    announced.current = window.location.pathname;
    const designShown = designRoot()?.getAttribute("data-canvas-design") ?? null;
    post({ type: "ready", path: window.location.pathname, design: designShown });
    // A Canvas design's page says how big what it draws is, as it changes (a save, a picture loading), once settled.
    // `drawn` is the height of what the design itself draws, from the page's top: the page's scroll height is the window's
    // at least (the route holds a one-element design to 100dvb on a <main> of min-h-screen), so a section shorter than
    // its frame read as the frame's height and its frame kept a band of the page's background under it.
    const drawnHeight = (): number | undefined => {
      const root = designRoot();
      if (root === null || root.firstElementChild === null) return undefined;
      const range = document.createRange();
      range.selectNodeContents(root);
      const box = range.getBoundingClientRect();
      return box.height > 0 ? Math.ceil(box.bottom + window.scrollY) : undefined;
    };
    let sizeTimer = 0;
    let sizeSaid = "";
    let sizeRead = "";
    // How many times in a row the styles were still loading: a stylesheet that failed (a font host offline) never
    // loads, so past 10 (4s) the page is measured as it is.
    let stylesWaited = 0;
    // A size is said only with every stylesheet applied, and only when two readings 400ms apart agree: the builder grows
    // the frame to it and never shrinks it back, and a page measured without its CSS (a stylesheet still loading, or
    // swapped while next dev reloads the route) draws everything in one tall column (14 Dec 2026: a design that fills its
    // window measured 1480 once mid-reload and kept a 1480 frame over its 800 of drawing).
    const stylesPending = () =>
      Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).some((link) => !link.disabled && link.sheet === null);
    const saySize = () => {
      cancelLater(sizeTimer);
      sizeTimer = later(() => {
        if (stylesPending() && stylesWaited < 10) {
          stylesWaited += 1;
          sizeRead = "";
          saySize();
          return;
        }
        stylesWaited = 0;
        const page = document.documentElement;
        const size = { width: Math.ceil(page.scrollWidth), height: Math.ceil(page.scrollHeight), drawn: drawnHeight() };
        const key = `${size.width}x${size.height}x${size.drawn ?? ""}`;
        if (designShown === null || key === sizeSaid) return;
        if (key !== sizeRead) {
          sizeRead = key;
          saySize();
          return;
        }
        sizeSaid = key;
        post({ type: "design-size", design: designShown, ...size });
      }, 400);
    };
    const sizeWatch = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(saySize);
    const drawnWatch = new MutationObserver(saySize);
    const root = designRoot();
    if (designShown !== null && root !== null) {
      sizeWatch?.observe(root);
      sizeWatch?.observe(document.body);
      drawnWatch.observe(root, { childList: true, subtree: true, attributes: true });
      window.addEventListener("load", saySize, true);
      saySize();
    }
    // Which section is in view: now, and again as the page resizes or its sections change (arrive, move, go).
    reportInView();
    window.addEventListener("resize", checkInView);
    const sectionsWatch = new MutationObserver(checkInView);
    sectionsWatch.observe(document.body, { childList: true, subtree: true });

    return () => {
      watchLayers(false);
      for (const box of layerBoxes) box.frame.remove();
      ink?.clear();
      hoverBox?.frame.remove();
      hiddenStyle?.remove();
      drawing?.stop();
      building?.stop();
      claudeCursor?.stop();
      window.removeEventListener("resize", checkInView);
      sectionsWatch.disconnect();
      sizeWatch?.disconnect();
      drawnWatch.disconnect();
      window.removeEventListener("load", saySize, true);
      cancelLater(sizeTimer);
      if (inViewFrame !== 0) nativeFrames().cancel(inViewFrame);
      window.removeEventListener("message", onMessage);
      comments?.stop();
      for (const type of activity) window.removeEventListener(type, onActive, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerout", onPointerOut, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("dblclick", onDoubleClick, true);
      for (const type of ["pointerdown", "mousedown", "pointerup", "pointercancel", "mouseup", "submit"]) {
        window.removeEventListener(type, swallow, true);
      }
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keydown", onArrow);
      window.removeEventListener("keyup", onShiftUp, true);
      window.removeEventListener("pointerdown", onCopyPress, true);
      window.removeEventListener("pointerup", onCopyEnd);
      window.removeEventListener("keyup", onCopyEnd);
      document.removeEventListener("selectionchange", onSelectionChange);
      nativeFrames().cancel(copyFrame);
      window.removeEventListener("scroll", onScroll);
      for (const type of ["wheel", "touchmove"]) window.removeEventListener(type, onOwnScroll);
      cancelLater(scrollTimer);
      cancelLater(holdTimer);
      if (heldBehaviour !== null) document.documentElement.style.scrollBehavior = heldBehaviour;
      endTyping(false);
      setSlowMotion(false);
      nativeFrames().cancel(frame);
      // As the page started: a Canvas frame's stays paused (React's dev remount runs this and mounts again at once).
      motionGate()?.setPaused(motionGate()?.startPaused === true, motionGate()?.startPaused === true);
      for (const box of [selected, editHover, editSelected, dragBox, ...dragBoxes, ...otherBoxes, ...alsoBoxes.values()]) box.frame.remove();
      for (const veil of veils.values()) veil.frame.remove();
      for (const arrival of arrivals.values()) arrival.cover?.remove();
    };
  }, []);
  return null;
}
