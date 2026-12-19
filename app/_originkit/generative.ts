// The builder's "Claude is building" motion, drawn with transitions.dev's generative effect (public/originkit-generative/,
// its runtime as shipped: ui-generation.js and text-image-generation.js). App-owned, never exported.
//
// A first build ("build"): each section, as it renders, is held out of sight and, in turn, scrolled to and generated: a
// dotted wireframe drawn from the section's own layout, then the real section revealed behind a scan line. A chat send's
// edits ("edit"): the section being written is scanned (a band of dots sweeping over it) until the send moves on; when
// it ends, the sections it wrote and that are in sight regenerate in the finer "generation" variant. A small monochrome
// line says what Claude does now, and Ready at the end. While the design is reviewed (the builder's design jury, either
// mode), a scan walks the page's sections in turn, top to bottom and round again, so the page reads as being looked over.

import type { BuildClock, BuildStatus } from "./build";

type Run = { readonly finished: Promise<unknown>; readonly cancel: () => void };
type Runtime = {
  readonly generate: (element: Element, options?: Record<string, unknown>) => Run;
  readonly scan: (element: Element, options?: Record<string, unknown>) => Run;
};

declare global {
  interface Window {
    UIGeneration?: Runtime;
    /** A codebase's page: the runtime came in the builder's script (apps/server/scripts/bridge.mjs), its styles here. */
    originkitGenerativeCss?: string;
  }
}

const BASE = "/originkit-generative";
const ARRIVAL_WAIT_MS = 12_000;
const OWN_SCROLL_MS = 4000;
// A save Claude makes lands as a burst of DOM changes (HMR): the section redraws once it has settled.
const SAVE_SETTLE_MS = 450;
// A section that just redrew doesn't again sooner: a send saving a file over and over would keep it covered.
const REDRAW_GAP_MS = 2600;
// How long the review's scan stays on each section before it moves to the next.
const REVIEW_SCAN_MS = 2200;

let loading: Promise<Runtime> | null = null;
/** The runtime's styles, once: inline on a codebase's page, else the site's own files. */
const addStyles = () => {
  if (document.querySelector("[data-originkit-generative]") !== null) return;
  if (window.originkitGenerativeCss !== undefined) {
    const style = document.createElement("style");
    style.setAttribute("data-originkit-generative", "");
    style.textContent = window.originkitGenerativeCss;
    document.head.append(style);
    return;
  }
  for (const name of ["ui-generation.css", "text-image-generation.css"]) {
    const link = document.createElement("link");
    link.setAttribute("data-originkit-generative", "");
    link.rel = "stylesheet";
    link.href = `${BASE}/${name}`;
    document.head.append(link);
  }
};

/** The runtime and its styles, loaded once per page (a codebase's page has the runtime already). */
const runtime = (): Promise<Runtime> => {
  addStyles();
  if (window.UIGeneration !== undefined) return Promise.resolve(window.UIGeneration);
  loading ??= new Promise<Runtime>((resolve, reject) => {
    const script = document.createElement("script");
    script.type = "module";
    script.src = `${BASE}/ui-generation.js`;
    script.addEventListener("load", () => (window.UIGeneration === undefined ? reject(new Error("no UIGeneration")) : resolve(window.UIGeneration)));
    script.addEventListener("error", () => reject(new Error("the generative runtime didn't load")));
    document.head.append(script);
  });
  return loading;
};

/** The opacity the runtime restores once a reveal ends (its own field on the element): ours is a stylesheet's hold. */
const restoreOpacity = (element: HTMLElement, opacity: string) => Reflect.set(element, "__tGenOpacity", opacity);

/** Its layers go on <body>: marked as the builder's overlay, the motion gate never pauses them. */
const markLayers = (element: Element) => {
  const layer: unknown = Reflect.get(element, "__tGenLayer");
  if (layer instanceof Element) layer.setAttribute("data-originkit-overlay", "");
};

/** One of the runtime's own nodes (its layers on <body>, `t-gen…` / `t-sc…` / `t-fx…`) or the builder's overlay. */
const isOurs = (node: Node | null): boolean => {
  const element = node instanceof Element ? node : (node?.parentElement ?? null);
  return element !== null && element.closest('[data-originkit-overlay], [class*="t-gen"], [class*="t-sc"], [class*="t-fx"], [id^="t-gen"]') !== null;
};

const sectionById = (id: string) => document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`);
const inSight = (element: Element) => {
  const r = element.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight;
};

/** A codebase's page, whatever its framework: one section, <body> (apps/server/bridge/page.ts), with no sections of its own. */
const PAGE = "page";
const onePage = () => document.body.dataset.sectionId === PAGE;
/**
 * The blocks of a one-section page in sight (its <main>'s, else <body>'s, past wrappers of one child such as #root or
 * #app): what's drawn, since the whole page as one would be a layer many screens tall.
 */
const pageBlocks = (): ReadonlyArray<HTMLElement> => {
  let root: Element = document.querySelector("main") ?? document.body;
  while (root.children.length === 1 && root.firstElementChild !== null) root = root.firstElementChild;
  return Array.from(root.children)
    .filter((child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute("data-originkit-overlay") && child.getBoundingClientRect().height > 40 && inSight(child))
    .slice(0, 4);
};

// The sections (a codebase's page: its blocks in sight) a change on the page touched: the one it's in, or, when a hot
// reload swapped a whole part of the page (Svelte's and Vue's do), the blocks now under where it happened.
const changedIn = (node: Node): ReadonlyArray<HTMLElement> => {
  const element = node instanceof Element ? node : node.parentElement;
  if (element === null) return [];
  if (onePage()) {
    const blocks = pageBlocks();
    const holding = blocks.find((block) => block.contains(element));
    return holding === undefined ? blocks.filter((block) => element.contains(block)) : [holding];
  }
  const section = element.closest<HTMLElement>("[data-section-id]");
  if (section !== null && section !== document.body) return [section];
  return Array.from(element.querySelectorAll<HTMLElement>("[data-section-id]")).filter(inSight);
};

const makePlayer = (clock: BuildClock, mode: "build" | "edit") => {
  let stopped = false;
  let finished = false;
  let ended = false;
  let ownScrollAt = 0;
  const noteScroll = () => (ownScrollAt = Date.now());
  window.addEventListener("wheel", noteScroll, { passive: true });
  window.addEventListener("touchmove", noteScroll, { passive: true });
  window.addEventListener("keydown", noteScroll);

  // Everything of ours under one overlay element: the motion gate leaves it running, and the template's own
  // `[data-originkit-build=build]` rule hides the empty page's "Add a section to start" while a build shows.
  const root = document.createElement("div");
  root.setAttribute("data-originkit-overlay", "");
  root.setAttribute("data-originkit-build", mode);
  const holds = document.createElement("style");
  const line = document.createElement("div");
  Object.assign(line.style, {
    position: "fixed",
    left: "50%",
    bottom: "20px",
    transform: "translateX(-50%)",
    zIndex: "2147483001",
    pointerEvents: "none",
    font: '500 11px/16px "Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    letterSpacing: "0.02em",
    padding: "6px 10px",
    borderRadius: "999px",
    color: "var(--gen-text, #0d0d0d)",
    background: "color-mix(in srgb, var(--gen-surface, #fff) 86%, transparent)",
    boxShadow: "0 0 0 1px color-mix(in srgb, var(--gen-line, #9a9a9a) 45%, transparent)",
    backdropFilter: "blur(8px)",
    transition: "opacity 200ms ease-out",
    whiteSpace: "nowrap",
  });
  const dot = document.createElement("span");
  Object.assign(dot.style, { display: "inline-block", width: "6px", height: "6px", borderRadius: "50%", marginRight: "8px", background: "var(--gen-strong, #6c6c6c)", verticalAlign: "1px" });
  const words = document.createElement("span");
  line.append(dot, words);
  root.append(holds, line);
  document.body.append(root);
  const blink = dot.animate([{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }], { duration: 1200, iterations: Number.POSITIVE_INFINITY });
  const say = (text: string) => {
    words.textContent = text;
  };

  // ---- build: hold each new section, then generate it in turn ----
  const known = new Set(Array.from(document.querySelectorAll("[data-section-id]"), (element) => element.getAttribute("data-section-id") ?? ""));
  const held = new Set<string>();
  const queue: string[] = [];
  const shown = new Set<string>();
  let current: Run | null = null;
  let busy = false;
  const writeHolds = () => {
    holds.textContent = [":root:has([data-originkit-build=build]) [data-originkit-empty]{visibility:hidden}", ...[...held].map((id) => `[data-section-id="${CSS.escape(id)}"]{opacity:0!important}`)].join("\n");
  };
  writeHolds();
  const hold = (id: string) => {
    if (id === "" || shown.has(id) || held.has(id)) return;
    held.add(id);
    queue.push(id);
    writeHolds();
    void pump();
  };
  const observer =
    mode === "build"
      ? new MutationObserver(() => {
          for (const element of document.querySelectorAll("[data-section-id]")) {
            const id = element.getAttribute("data-section-id") ?? "";
            if (!known.has(id)) hold(id);
          }
        })
      : null;
  observer?.observe(document.body, { childList: true, subtree: true });

  const settled = async (id: string) => {
    const deadline = Date.now() + ARRIVAL_WAIT_MS;
    for (;;) {
      const element = sectionById(id);
      if (element !== null && element.getBoundingClientRect().height > 40) return element;
      if (Date.now() > deadline || stopped) return element;
      await new Promise<void>((resolve) => clock.later(resolve, 120));
    }
  };

  const pump = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      const generation = await runtime();
      while (queue.length > 0) {
        if (stopped) break;
        const id = queue.shift()!;
        const element = await settled(id);
        if (stopped) break;
        shown.add(id);
        if (element === null) {
          held.delete(id);
          writeHolds();
          continue;
        }
        await document.fonts.ready;
        await Promise.all(Array.from(element.querySelectorAll("img"), (image) => image.decode().catch(() => undefined)));
        if (Date.now() - ownScrollAt > OWN_SCROLL_MS) {
          element.scrollIntoView({ block: "start", behavior: "smooth" });
          await new Promise<void>((resolve) => clock.later(resolve, 450));
        }
        // The runtime keeps the element's own inline opacity to restore: ours is the stylesheet's hold, not inline.
        restoreOpacity(element, "");
        const run = generation.generate(element, { variant: "ui", mode: "skeleton", duration: 2400, maxParts: 60, keys: 4 });
        held.delete(id);
        writeHolds();
        markLayers(element);
        current = run;
        await run.finished;
        current = null;
      }
    } catch {
      // No runtime: show what's held as it is.
      held.clear();
      writeHolds();
    } finally {
      busy = false;
    }
    maybeEnd();
  };

  // ---- edit: scan the section being written, and redraw a section as each save lands in it ----
  const scans = new Map<Element, Run>();
  let scanning: string | null = null;
  const scanSlug = async (slug: string | null, again = false) => {
    if (slug === scanning && !again) return;
    scanning = slug;
    for (const run of scans.values()) run.cancel();
    scans.clear();
    if (slug === null) return;
    const generation = await runtime().catch(() => null);
    if (generation === null || stopped || scanning !== slug) return;
    const targets = slug === PAGE ? pageBlocks() : document.querySelectorAll(`[data-section-slug="${CSS.escape(slug)}"]`);
    for (const element of targets) {
      if (!inSight(element)) continue;
      if (redrawing.has(element)) continue;
      const run = generation.scan(element, {});
      markLayers(element);
      scans.set(element, run);
    }
  };
  let live: ReadonlyArray<string> = [];

  const redrawing = new Set<Element>();
  // Whether a save already redrew something as it landed: then the send's end has nothing more to show.
  let redrewLive = false;
  const redrawnAt = new WeakMap<Element, number>();
  const dirty = new Set<HTMLElement>();
  let settleTimer: number | null = null;
  const redrawDirty = async () => {
    settleTimer = null;
    const generation = await runtime().catch(() => null);
    if (generation === null || stopped) return;
    const now = Date.now();
    const due = [...dirty].filter((element) => element.isConnected && inSight(element) && !redrawing.has(element) && now - (redrawnAt.get(element) ?? 0) > REDRAW_GAP_MS);
    dirty.clear();
    await Promise.all(
      due.map(async (element) => {
        redrawing.add(element);
        redrawnAt.set(element, now);
        redrewLive = true;
        scans.get(element)?.cancel();
        scans.delete(element);
        restoreOpacity(element, element.style.opacity);
        const run = generation.generate(element, { variant: "generation", duration: 1400 });
        markLayers(element);
        await run.finished.catch(() => undefined);
        redrawing.delete(element);
      }),
    );
    // Back to the sweep over what's being written, unless the send has ended.
    if (!ended && !stopped && scanning !== null) void scanSlug(scanning, true);
  };
  const watcher =
    mode === "edit"
      ? new MutationObserver((records) => {
          if (stopped || ended) return;
          // Only the page's own changes count: the runtime's (its labels count every frame) would hold the redraw off.
          let fresh = false;
          for (const record of records) {
            if (isOurs(record.target) || [...record.addedNodes, ...record.removedNodes].some((node) => isOurs(node))) continue;
            if (record.type === "attributes" && /t-gen|t-sc|t-fx/.test(`${record.oldValue ?? ""} ${(record.target as Element).getAttribute(record.attributeName ?? "") ?? ""}`)) continue;
            for (const section of changedIn(record.target)) {
              dirty.add(section);
              fresh = true;
            }
          }
          if (fresh) {
            if (settleTimer !== null) clock.cancelLater(settleTimer);
            settleTimer = clock.later(() => void redrawDirty(), SAVE_SETTLE_MS);
          }
        })
      : null;
  watcher?.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "src", "href"], attributeOldValue: true });

  // ---- review: while the design is reviewed, a scan walks the sections one at a time, top to bottom and round again;
  // the page follows it unless the visitor scrolled a moment ago, when it keeps to the sections they're looking at ----
  let reviewing = false;
  let reviewRun: Run | null = null;
  const reviewSections = (): ReadonlyArray<HTMLElement> =>
    onePage()
      ? pageBlocks()
      : Array.from(document.querySelectorAll<HTMLElement>("[data-section-id]")).filter(
          (element) => element !== document.body && !held.has(element.getAttribute("data-section-id") ?? "") && element.getBoundingClientRect().height > 40,
        );
  const pause = (ms: number) => new Promise<void>((resolve) => clock.later(resolve, ms));
  // Read through a call: other code turns these off while the loop awaits.
  const stillReviewing = () => reviewing && !stopped;
  const review = async () => {
    const generation = await runtime().catch(() => null);
    if (generation === null) return;
    let last: HTMLElement | null = null;
    while (stillReviewing()) {
      const sections = reviewSections();
      let next: HTMLElement | undefined = sections[(last === null ? -1 : sections.indexOf(last)) + 1] ?? sections[0];
      if (next !== undefined && !inSight(next)) {
        if (Date.now() - ownScrollAt > OWN_SCROLL_MS) {
          next.scrollIntoView({ block: "start", behavior: "smooth" });
          await pause(450);
        } else next = sections.find(inSight) ?? next;
      }
      if (!stillReviewing()) break;
      if (next !== undefined && !redrawing.has(next) && !scans.has(next)) {
        reviewRun = generation.scan(next, {});
        markLayers(next);
      }
      last = next ?? null;
      // Every step waits, so a page with nothing to scan never spins.
      await pause(REVIEW_SCAN_MS);
      reviewRun?.cancel();
      reviewRun = null;
    }
  };
  const setReviewing = (on: boolean) => {
    if (on === reviewing) return;
    reviewing = on;
    if (on) {
      void scanSlug(null);
      void review();
    } else {
      reviewRun?.cancel();
      reviewRun = null;
    }
  };

  const finish = () => {
    say("Ready");
    blink.cancel();
    dot.style.background = "#22a06b";
    clock.later(() => {
      line.style.opacity = "0";
      clock.later(() => {
        finished = true;
        if (mode === "build") root.removeAttribute("data-originkit-build");
      }, 220);
    }, 900);
  };

  const maybeEnd = () => {
    if (!ended || finished || stopped) return;
    if (mode === "build" && (busy || queue.length > 0)) return;
    finish();
  };

  const regenerateWritten = async () => {
    void scanSlug(null);
    const generation = await runtime().catch(() => null);
    if (generation !== null && !stopped && !redrewLive) {
      const runs: Run[] = [];
      // A codebase's page has no sections of its own: what's in sight of it is what's redrawn.
      const written = onePage() ? pageBlocks() : live.flatMap((id) => sectionById(id) ?? []);
      const now = Date.now();
      for (const element of written) {
        // Redrawn as its save landed: not again at the end.
        if (!inSight(element) || redrawing.has(element) || now - (redrawnAt.get(element) ?? 0) < REDRAW_GAP_MS * 2) continue;
        restoreOpacity(element, element.style.opacity);
        const run = generation.generate(element, { variant: "generation", duration: 2000, delay: runs.length * 260 });
        markLayers(element);
        runs.push(run);
      }
      await Promise.all(runs.map((run) => run.finished));
    }
    finish();
  };

  return {
    status: (next: BuildStatus) => {
      if (stopped) return;
      say(next.done ? "Finishing" : next.says);
      setReviewing(next.reviewing === true && !next.done);
      if (mode === "edit") {
        live = next.live ?? live;
        if (!next.done && !reviewing) void scanSlug(onePage() ? PAGE : (next.slug ?? next.about ?? null));
        else if (!ended) {
          ended = true;
          void regenerateWritten();
        }
        return;
      }
      if (next.done && !ended) {
        ended = true;
        maybeEnd();
      }
    },
    /** Sections just put on the page: each is held and generated in turn (the observer usually sees them first). */
    arrived: (instanceIds: ReadonlyArray<string>) => {
      if (mode === "build") for (const id of instanceIds) if (!known.has(id)) hold(id);
    },
    /** Whether Ready has shown and gone: a new send needs a new player. */
    finished: () => finished,
    stop: () => {
      stopped = true;
      observer?.disconnect();
      watcher?.disconnect();
      if (settleTimer !== null) clock.cancelLater(settleTimer);
      current?.cancel();
      reviewing = false;
      reviewRun?.cancel();
      for (const run of scans.values()) run.cancel();
      blink.cancel();
      window.removeEventListener("wheel", noteScroll);
      window.removeEventListener("touchmove", noteScroll);
      window.removeEventListener("keydown", noteScroll);
      root.remove();
    },
  };
};

/** A first build: each section generated as it arrives. */
export const makeGenerativeBuildPlayer = (clock: BuildClock) => makePlayer(clock, "build");
/** A chat send's edits on the project's own page: the section being written scanned, what it wrote regenerated. */
export const makeGenerativeEditPlayer = (clock: BuildClock) => makePlayer(clock, "edit");

export type GenerativePlayer = ReturnType<typeof makePlayer>;
