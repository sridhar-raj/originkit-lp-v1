// OriginKit Builder's motion gate. app/layout.tsx loads it before any of the page's own code (next/script
// beforeInteractive), in the builder's preview and on the published site alike. The builder manages this file.
// docs/agents/preview.md "Preview heat" is the long form.
//
// What it does. Heavy sections (WebGL shaders, particles, canvas loops, Three.js) draw every frame, on screen or not,
// and that heats a laptop and stutters the scroll. So:
// - every requestAnimationFrame callback runs at most 60 times a second;
// - a loop (one callback, asked for again and again) is placed, from its second run to its sixth, in the one section
//   ([data-section-id]) and the one library piece ([data-originkit-live]) it draws in or changes;
// - ten times a second it looks at the sections: an out-of-view one (more than a sixth of the viewport past its top or
//   bottom) is held: its loops aren't called (nothing torn down), its endless CSS animations, muted videos and SVG
//   animations pause, and back in view they carry on where they were. A piece saying data-originkit-still is held the
//   same way. Never held: a section with a fixed or sticky element, the one holding the focus, a loop touching more
//   than one section or anything outside them; printing resumes everything;
// - GPU and memory: it counts the canvases and their backing stores, and short of memory or with more WebGL contexts
//   than CONTEXT_BUDGET (the browser drops its oldest past about sixteen, and that one goes blank), it lets go of the
//   WebGL context of a visual held out of view for a while whose code rebuilds after a lost context (it listens for
//   webglcontextrestored), redraws in a loop and doesn't watch the gate, and gives it back as it comes near the view;
// - devicePixelRatio reads at most 1.5; struggling (frames keep arriving late, the JS heap near its limit, or a
//   low-end device from the start) it reads 1 and one loop runs at half rate: the lowest priority, then the costliest.
//   Priority (data-originkit-motion-priority: low, normal, high) is read on the closest marked ancestor of what the
//   loop draws in, so a section's own code can mark its canvas; with no mark, the page's first section ranks high;
// - a section's code can ask instead of being guessed at: originkitMotion.watch(element, ({ active, quality, free }) =>
//   …) calls back at once and on every change (see the API below);
// - in the builder's preview, the builder's motion-pause stops the page's loops at once and freezes everything two
//   seconds later (no frames, performance.now() standing still, timeouts waiting), playing in place again after; a
//   Canvas frame (?originkit-motion=paused) starts paused, plays its intro, then freezes;
// - a selected Canvas frame's timeline (the builder's "timeline" messages, Canvas "Motion timeline") takes the page's
//   clock over: time moves only when the builder plays, steps or seeks it, on a 60fps grid counted from the sections'
//   mount; every animation and transition is held and set to that time, the page's frames and its own timers run as the
//   time reaches them, and going back mounts the sections again (app/_originkit/section.tsx's originkit-replay) and runs
//   them forward to the time, so a frame is the same however it's reached. Math.random is seeded per mount. It ends with
//   "end" (the frame let go), the page carrying on from where it stood. Record keeps the visitor's input by frame and
//   plays it again (section 9).
//
// What it patches (section 10, installed once, the originals kept in `native`):
// - window.requestAnimationFrame / cancelAnimationFrame: every page frame goes through the gate's queue (`tick`);
// - window.setTimeout / setInterval / clearTimeout / clearInterval, only inside a frame (the builder's preview), only
//   for timers the page's own code set (told from Next's by the caller's stack line): intervals skipped while paused,
//   timeouts held while frozen;
// - performance.now: the page's clock, standing still while frozen; while the Canvas timeline holds the clock, the
//   timeline's (redefined as it starts, deleted as it ends);
// - Math.random, seeded per mount, only while the Canvas timeline holds the clock;
// - Element.prototype.setPointerCapture / releasePointerCapture / hasPointerCapture, only while a recording plays again
//   (the browser has no such pointer, so the gate keeps the capture);
// - window.devicePixelRatio (getter; window.originkitRealDpr is the real one);
// - Element.prototype.animate, to pause an endless animation as it starts while paused;
// - HTMLCanvasElement.prototype.getContext / addEventListener / removeEventListener: the canvases with a context, and
//   whether a WebGL one's code rebuilds after a lost context (a webglcontextrestored listener), for the GPU's measure and
//   its management (section 6);
// - the draw calls of CanvasRenderingContext2D, WebGLRenderingContext and WebGL2RenderingContext: one flag check, and
//   while a loop is being placed, a note of the canvas it draws on.
//
// ponytail: Date.now(), document.timeline, events' timeStamp and workers' timers aren't frozen (GSAP times itself with
//   Date.now but skips a long gap, so it resumes in place); a placed loop timing itself with performance.now() jumps by
//   the two seconds one-off motion played after the pause; a page reading matchMedia's resolution sees the real density;
//   memory is read only where the browser says it (Chromium's performance.memory); GPU memory, which no browser says,
//   is estimated from the canvases' backing stores (4 bytes a pixel, twice for WebGL), a floor: textures and buffers
//   aren't seen, nor OffscreenCanvas. A 2D canvas is measured, never freed (its pixels are the page's own drawing).
(() => {
  if (window.originkitMotion) return;

  // ── 1. Settings ─────────────────────────────────────────────────────────────────────────────────────────────────

  const FRAME_MS = 1000 / 60;
  // A frame this close to due counts as due (small enough that a display over about 80Hz still skips every other one).
  const JITTER_MS = 4;
  // The gate's ids start above the browser's, so a cancel of a frame asked for before the gate still reaches it.
  const FIRST_ID = 1000000;
  // How often it looks at the sections, and how far past the viewport a section is out of view.
  const CHECK_MS = 100;
  const MARGIN = 1 / 6;
  // A callback is watched from its second run (one run alone isn't a loop) for five runs.
  const ATTRIBUTE_FROM = 2;
  const ATTRIBUTE_RUNS = 5;
  const DPR_CAP = 1.5;
  // A frame later than one and a half is late; a gap past a quarter second is a stall (a hidden tab), not a late frame.
  const LATE_MS = FRAME_MS * 1.5;
  const STALL_MS = 250;
  // The page's first two seconds (hydration, fonts) say nothing about how it runs after.
  const WARMUP_MS = 2000;
  // The share of recent frames arriving late at which it counts as struggling (about fourteen in a row, or most of them).
  const LATE_AT = 0.5;
  const LOW_CORES = 2;
  const LOW_MEMORY_GB = 2;
  // On browsers exposing heap stats: struggling before the tab runs out of memory.
  const HEAP_PRESSURE_AT = 0.85;
  // Past this many live WebGL contexts, held ones that can rebuild are let go of (under the browser's limit of about
  // sixteen, and Safari's lower one on phones), and only once held this long (scrolling past isn't leaving).
  const CONTEXT_BUDGET = 8;
  const LET_GO_AFTER_MS = 3000;
  // How long one-off motion plays on after a pause starts, or after the paused page comes into use.
  const BURST_MS = 2000;
  // A held pause (a Canvas frame's): a frame a second at most for this long, then frozen.
  const PAUSED_FRAME_MS = 1000;
  const HOLD_AFTER_MS = 2500;
  // A Canvas frame's first look: it plays in for this long after its page has loaded, then holds. At most
  // INTRO_LIMIT_MS from the start, for a page that never says it has loaded.
  const INTRO_MS = 2500;
  const INTRO_LIMIT_MS = 15000;

  const SECTION = "[data-section-id]";
  // A library piece's own wrapper (app/_originkit/live.tsx; its value the piece's name): a loop drawing only inside one
  // is held while it says data-originkit-still (out of view, or reduced motion's still frame), and measured as the piece.
  const LIVE = "[data-originkit-live]";
  const PRIORITY = "data-originkit-motion-priority";
  // The builder's own outlines and veils, never paused.
  const OVERLAY = "[data-originkit-overlay]";
  // The address that starts a page paused and holding (the builder's Canvas frames).
  const START_PAUSED = (() => {
    try {
      return new URLSearchParams(window.location?.search ?? "").get("originkit-motion") === "paused";
    } catch {
      return false;
    }
  })();

  // ── 2. Rules: pure, and handed to the tests as originkitMotion.pure ──────────────────────────────────────────────
  /* oxlint-disable unicorn/consistent-function-scoping */

  /** When a frame at `now` may run, the last having run at `last`: the time to count the next one from, or null. */
  const frameDue = (now, last, every) => {
    const since = now - last;
    if (since < every - JITTER_MS) return null;
    return since >= every * 2 ? now : Math.min(last + every, now);
  };
  /** A section whose box is more than a sixth of the viewport past its top or bottom. */
  const outOfView = (top, bottom, height) => bottom < -height * MARGIN || top > height * (1 + MARGIN);
  /** Whether an out-of-view section may be held: never with a fixed or sticky element in it, or the focus. */
  const holdable = ({ out, pinned, focused }) => out && !pinned && !focused;
  /** The one section a loop touched ("" is outside every section), else null: it's never held. */
  const loopSection = (sections) => (sections.size === 1 && !sections.has("") ? [...sections][0] : null);
  /** A priority mark's rank: low loops are slowed first, then normal, then high. */
  const priorityOf = (value) => (value === "high" ? 2 : value === "low" ? 0 : 1);
  /** The marks (closest data-originkit-motion-priority) of what a loop touched: its highest rank, or null for none. */
  const markOf = (values) => {
    const ranks = [...values].filter((value) => value != null).map(priorityOf);
    return ranks.length === 0 ? null : Math.max(...ranks);
  };
  /** A placed loop's rank: its mark, else high in the page's first section, else normal. */
  const loopPriority = (mark, inFirstSection) => mark ?? (inFirstSection ? 2 : 1);
  /** Between two loops, which to slow first: the lower priority, then the costlier. */
  const pickSlow = (a, b) => {
    if (a === null) return b;
    if (b.priority !== a.priority) return b.priority < a.priority ? b : a;
    return b.cost > a.cost ? b : a;
  };
  /** The time a loop has been held, all told, once it resumes. */
  const heldOffset = (offset, heldAt, resumedAt) => offset + Math.max(0, resumedAt - heldAt);
  const reportedDpr = (real, late) => (late ? 1 : Math.min(real, DPR_CAP));
  /** A device that starts as struggling: few cores, little memory, or Save-Data (0 is a browser that doesn't say). */
  // ponytail: a guess from what browsers report; the late-frame signal still catches the rest.
  const lowEnd = ({ hardwareConcurrency: cores = 0, deviceMemory: memory = 0, connection }) =>
    (cores > 0 && cores <= LOW_CORES) || (memory > 0 && memory <= LOW_MEMORY_GB) || connection?.saveData === true;
  /** How many of the recent frames came late, as a running share, after one more `interval`. */
  const lateScore = (score, interval) =>
    interval > STALL_MS ? score : score * 0.95 + (interval > LATE_MS ? 0.05 : 0);
  /** Whether the JS heap is near its limit (heap stats where the browser gives them, else never). */
  const heapPressure = (heap) =>
    heap?.jsHeapSizeLimit > 0 && heap?.usedJSHeapSize > 0 && heap.usedJSHeapSize / heap.jsHeapSizeLimit >= HEAP_PRESSURE_AT;
  /** A canvas's backing store, estimated: 4 bytes a pixel, twice for WebGL (the buffer drawn into and the one shown). */
  const canvasBytes = (width, height, webgl) => Math.max(0, width) * Math.max(0, height) * 4 * (webgl ? 2 : 1);
  /**
   * Whether to let go of a WebGL context: short of memory or contexts, held long enough, its code rebuilds after a lost
   * context and draws in a loop (so it draws again once back), and it doesn't watch the gate (a watcher is told `free`
   * and keeps its context).
   */
  const letGo = ({ short, heldMs, rebuilds, looped, watched }) => short && heldMs >= LET_GO_AFTER_MS && rebuilds && looped && !watched;
  /** An animation that goes on and on: endless, or more than a minute of it. */
  const endless = (timing) =>
    timing.iterations === Infinity || (typeof timing.duration === "number" && timing.duration * timing.iterations > 60_000);
  /** Whether a timer set from `caller` (a stack line) is the page's own: anything but Next, React and this gate. */
  const pageCaller = (caller) =>
    caller !== undefined && !/next[_/]dist|turbopack|react-dom|react-server-dom|scheduler|originkit-motion\.js/.test(caller);
  /** What a watcher is told: active unless held or paused, quality low once struggling, free when it may let go. */
  const toldOf = ({ printing, paused, held, struggling, memoryPressure }) => {
    const active = printing || (!paused && !held);
    return { active, quality: struggling ? "low" : "high", free: memoryPressure && !active && !paused };
  };
  /* oxlint-enable unicorn/consistent-function-scoping */

  // ── 3. State ────────────────────────────────────────────────────────────────────────────────────────────────────

  const native = {
    request: window.requestAnimationFrame.bind(window),
    cancel: window.cancelAnimationFrame.bind(window),
    now: performance.now.bind(performance),
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };
  const realNow = native.now;
  const started = realNow();

  // The frames asked for (id → callback), and those held (a held section's, a still piece's, the builder's pause).
  let callbacks = new Map();
  const held = new Map();
  // Each callback's loop (see loopOf).
  const loops = new WeakMap();
  let nextId = FIRST_ID;
  // The browser frame asked for (0: none), when the last frame was due, when one last ran, and frames run so far.
  let frame = 0;
  let last = -Infinity;
  let lastRun = -Infinity;
  let ticks = 0;

  // The sections out of view and unfocused now (id → element: held unless pinned, see sectionHeld), the page's first
  // section (id), and the loop at half rate.
  let outSections = new Map();
  let firstSection = null;
  let slow = null;
  let printing = false;
  let late = 0;
  let struggling = typeof navigator === "undefined" ? false : lowEnd(navigator);
  let memoryPressure = false;
  // Frames the gate ran in the last second (counted at the look), for the site's measure.
  let fps = 0;
  let fpsTicks = 0;
  let fpsAt = 0;

  // The builder's pause. Frozen: paused, and no one-off motion playing (until playUntil, in real time).
  let paused = START_PAUSED;
  // Holding (a Canvas frame's pause): its one-off motion runs a frame a second at most, for HOLD_AFTER_MS.
  let hold = START_PAUSED;
  let frozen = false;
  let playUntil = START_PAUSED ? started + HOLD_AFTER_MS : -Infinity;
  // Until when a Canvas frame plays in (Infinity: until its page has loaded, then INTRO_MS more).
  let introUntil = START_PAUSED ? Infinity : -Infinity;
  let burstEnd;
  // The page's clock: the real one less the time it has been frozen.
  let frozenAt;
  let frozenFor = 0;
  // The Canvas timeline's state while it holds the clock (see enterTimeline), else null.
  let tl = null;
  const pageNow = () => (tl !== null ? tl.now : (frozenAt ?? realNow()) - frozenFor);
  const introducing = () => realNow() < introUntil;
  // The builder pausing (printing always plays).
  const holding = () => paused && !printing && !introducing();

  // ── 4. Loops: placing, running, measuring ───────────────────────────────────────────────────────────────────────

  /**
   * A callback's loop: `runs`, `cost` (a running average, ms), `heldAt` / `offset` (its held time, taken out of what it's
   * told), and once placed `section` (an id, or null: never held), `live` (the one piece wrapper it drew in, or null),
   * `mark` (its priority mark's rank, or null) and `priority` (its rank now, set at each look).
   */
  const loopOf = (fn) => {
    let loop = loops.get(fn);
    if (loop === undefined) {
      loop = { runs: 0, cost: 0, heldAt: undefined, offset: 0, section: undefined, live: null, mark: null, priority: 1, seen: null };
      loops.set(fn, loop);
    }
    return loop;
  };
  /** A loop drawing only inside a piece wrapper that's still. */
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const still = (loop) => loop?.live != null && loop.live.isConnected && loop.live.hasAttribute("data-originkit-still");
  /** An element inside a piece wrapper that's still. */
  const inStillPiece = (element) => element?.closest?.(LIVE)?.hasAttribute?.("data-originkit-still") === true;
  // A section's fixed or sticky element stays on screen when the section doesn't. Read once per section element, and
  // only when something asks about that section: reading it is a style pass over the section.
  const pinnedSections = new WeakMap();
  const isPinned = (section) => {
    let pinned = pinnedSections.get(section);
    if (pinned === undefined) {
      pinned = [section, ...section.querySelectorAll("*")].some((element) => /^(fixed|sticky)$/.test(getComputedStyle(element).position));
      pinnedSections.set(section, pinned);
    }
    return pinned;
  };
  const sectionHeld = (id) => {
    const section = outSections.get(id);
    return section !== undefined && !isPinned(section);
  };
  const inHeldSection = (element) => {
    if (outSections.size === 0) return false;
    const section = element?.closest?.(SECTION);
    return section != null && sectionHeld(section.getAttribute("data-section-id"));
  };

  // What the loop being placed touches: its sections, piece wrappers and priority marks.
  let placing = null;
  const note = (node) => {
    const element = node instanceof Element ? node : (node?.parentElement ?? null);
    if (element === null || !element.isConnected) return;
    placing.sections.add(element.closest(SECTION)?.getAttribute("data-section-id") ?? "");
    placing.lives.add(element.closest(LIVE));
    placing.marks.add(element.closest(`[${PRIORITY}]`)?.getAttribute(PRIORITY) ?? null);
  };
  // The elements a loop changes, read back right after its run.
  const changes = typeof MutationObserver === "undefined" ? null : new MutationObserver(() => {});

  // Per section and per piece, for this page run (originkitMotion.metrics).
  const sectionMetrics = new Map();
  const pieceMetrics = new Map();
  let pieceCount = 0;
  const metricOf = (section) => {
    let metric = sectionMetrics.get(section);
    if (metric === undefined) {
      metric = { runs: 0, held: 0, dropped: 0, avgCost: 0 };
      sectionMetrics.set(section, metric);
    }
    return metric;
  };
  const pieceMetricOf = (live) => {
    let metric = pieceMetrics.get(live);
    if (metric === undefined) {
      pieceCount += 1;
      metric = { piece: live.getAttribute("data-originkit-live") || `piece ${pieceCount}`, runs: 0, held: 0, avgCost: 0 };
      pieceMetrics.set(live, metric);
    }
    return metric;
  };
  /** Each placed loop's measure, for its section and its piece. */
  const measure = (loop, key) => {
    for (const metric of [loop.section == null ? null : metricOf(loop.section), loop.live == null ? null : pieceMetricOf(loop.live)]) {
      if (metric === null) continue;
      if (key === "runs") metric.avgCost = metric.avgCost * 0.9 + loop.cost * 0.1;
      if (key in metric) metric[key] += 1;
    }
  };

  const run = (fn, now) => {
    const loop = loopOf(fn);
    loop.runs += 1;
    const placingThis = loop.section === undefined && loop.runs >= ATTRIBUTE_FROM;
    if (placingThis) {
      loop.seen ??= { sections: new Set(), lives: new Set(), marks: new Set(), canvases: new Set() };
      placing = loop.seen;
      changes?.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    }
    const start = realNow();
    try {
      fn(now - loop.offset);
    } catch (error) {
      reportError(error);
    }
    loop.cost = loop.cost * 0.9 + (realNow() - start) * 0.1;
    if (placingThis) {
      for (const record of changes?.takeRecords() ?? []) note(record.target);
      changes?.disconnect();
      placing = null;
      if (loop.runs >= ATTRIBUTE_FROM + ATTRIBUTE_RUNS - 1) {
        const { sections, lives, marks } = loop.seen;
        loop.section = loopSection(sections);
        // The one piece wrapper it drew in, else none (it touched more, or something outside every wrapper).
        loop.live = lives.size === 1 && !lives.has(null) ? [...lives][0] : null;
        loop.mark = markOf(marks);
        // The canvases it draws on redraw each run: one let go of (section 6) is drawn again once it runs.
        for (const canvas of loop.seen.canvases) looped.add(canvas);
        loop.seen = null;
      }
    }
    measure(loop, "runs");
  };

  // ── 5. The frame ────────────────────────────────────────────────────────────────────────────────────────────────

  const schedule = () => {
    if (tl !== null || frame !== 0 || frozen || callbacks.size === 0) return;
    frame = native.request(tick);
  };
  const tick = (now) => {
    frame = 0;
    // Frozen, nothing runs and no frame is asked for: the page draws nothing until it thaws. The timeline runs its own.
    if (frozen || tl !== null) return;
    const due = frameDue(now, last, paused && hold && !introducing() ? PAUSED_FRAME_MS : FRAME_MS);
    if (due === null) {
      schedule();
      return;
    }
    if (!paused && now - started > WARMUP_MS && now - lastRun < STALL_MS) {
      late = lateScore(late, now - lastRun);
      if (late > LATE_AT) struggling = true;
    }
    lastRun = now;
    last = due;
    ticks += 1;
    const queued = callbacks;
    callbacks = new Map();
    // What the page is told: its own clock, which stood still while it was frozen.
    const at = now - frozenFor;
    for (const [id, fn] of queued) {
      const loop = loops.get(fn);
      if ((loop?.section && (holding() || sectionHeld(loop.section))) || still(loop)) {
        held.set(id, fn);
        loop.heldAt ??= at;
      } else if (loop !== undefined && loop === slow && ticks % 2 === 1) callbacks.set(id, fn);
      else run(fn, at);
    }
    schedule();
  };

  // ── 6. The look, ten times a second ─────────────────────────────────────────────────────────────────────────────

  /** A loop whose section has left the page: dropped from the queues, never called again. */
  const stale = (loop, sectionIds) => loop?.section != null && !sectionIds.has(loop.section) && !still(loop);

  // Sections' code watching the gate (watch below): each asked at every look, told only when its own answer changed;
  // and the elements they watch (a canvas inside one keeps its context).
  const watchers = new Set();
  const watched = new Map();

  // Canvases with a context (getContext, section 10): weakly, so a page's throwaway canvases still go. `surfaces` has
  // each one's context, and for WebGL when it was first seen held and the extension it was let go of with.
  const canvases = new Set();
  const surfaces = new WeakMap();
  const rebuilds = new WeakSet();
  const looped = new WeakSet();
  const letGoOf = new Set();
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const isWebgl = (surface) => typeof surface.context.getExtension === "function";
  const liveCanvases = () => {
    const live = [];
    for (const ref of canvases) {
      const canvas = ref.deref();
      if (canvas === undefined) canvases.delete(ref);
      else live.push(canvas);
    }
    return live;
  };
  const isWatched = (canvas) => {
    for (const element of watched.keys()) if (element === canvas || element.contains?.(canvas)) return true;
    return false;
  };
  const giveBack = (canvas) => {
    const surface = surfaces.get(canvas);
    letGoOf.delete(canvas);
    try {
      surface?.lost?.restoreContext();
    } catch {
      // Not ours to give back any more (the page lost it itself): left as the page has it.
    }
    if (surface) surface.lost = null;
  };
  /**
   * Short of memory or of WebGL contexts, the held ones that can rebuild let go of theirs; back near the view (or the
   * page printing, or the Canvas timeline holding the clock), given back. The page's own code rebuilds on
   * webglcontextrestored and its loop draws the next frame.
   */
  const manageContexts = () => {
    if (letGoOf.size === 0 && !memoryPressure && canvases.size <= CONTEXT_BUDGET) return;
    const now = realNow();
    const gl = [];
    for (const canvas of liveCanvases()) {
      const surface = surfaces.get(canvas);
      if (surface !== undefined && isWebgl(surface) && !surface.context.isContextLost()) gl.push([canvas, surface]);
    }
    for (const canvas of letGoOf) {
      if (!canvas.isConnected) letGoOf.delete(canvas);
      else if (printing || tl !== null || !(inHeldSection(canvas) || inStillPiece(canvas))) giveBack(canvas);
    }
    if (printing || tl !== null) return;
    // `gl` is the contexts alive now: each one let go of below is one fewer.
    let alive = gl.length;
    for (const [canvas, surface] of gl) {
      const short = memoryPressure || alive > CONTEXT_BUDGET;
      const heldNow = canvas.isConnected && (inHeldSection(canvas) || inStillPiece(canvas));
      if (!heldNow) {
        surface.heldSince = undefined;
        continue;
      }
      surface.heldSince ??= now;
      const facts = { short, heldMs: now - surface.heldSince, rebuilds: rebuilds.has(canvas), looped: looped.has(canvas), watched: isWatched(canvas) };
      if (!letGo(facts)) continue;
      const lose = surface.context.getExtension("WEBGL_lose_context");
      if (lose === null) continue;
      // Ours to restore: the loss is told the browser may give it back (the page's own handler may say so too).
      listen.call(canvas, "webglcontextlost", (event) => event.preventDefault(), { once: true });
      surface.lost = lose;
      letGoOf.add(canvas);
      lose.loseContext();
      alive -= 1;
    }
  };
  /** The page's measure as a whole: frames, script per frame, loops, canvases and their memory, the heap. */
  const siteMeasure = () => {
    let frameCost = 0;
    for (const fn of new Set(callbacks.values())) frameCost += loops.get(fn)?.cost ?? 0;
    let bytes = 0;
    let webgl = 0;
    let lost = 0;
    const all = liveCanvases();
    for (const canvas of all) {
      const surface = surfaces.get(canvas);
      const gl = surface !== undefined && isWebgl(surface);
      if (gl) webgl += 1;
      if (gl && surface.context.isContextLost() && !letGoOf.has(canvas)) lost += 1;
      bytes += canvasBytes(canvas.width ?? 0, canvas.height ?? 0, gl);
    }
    const heap = performance?.memory;
    return {
      fps,
      late: Number(late.toFixed(2)),
      quality: struggling ? "low" : "high",
      frameCost: Number(frameCost.toFixed(2)),
      loops: callbacks.size + held.size,
      held: held.size,
      sectionsHeld: [...outSections.keys()].filter(sectionHeld).length,
      canvases: all.length,
      webgl,
      canvasMB: Math.round(bytes / 1e6),
      contextsLetGo: letGoOf.size,
      contextsLost: lost,
      heapMB: heap?.usedJSHeapSize > 0 ? Math.round(heap.usedJSHeapSize / 1e6) : null,
      heapLimitMB: heap?.jsHeapSizeLimit > 0 ? Math.round(heap.jsHeapSizeLimit / 1e6) : null,
    };
  };

  const check = () => {
    if (document.hidden) return;
    memoryPressure = heapPressure(performance?.memory);
    struggling = struggling || memoryPressure;
    const height = window.innerHeight;
    const sectionIds = new Set();
    const next = new Map();
    firstSection = null;
    for (const section of document.querySelectorAll(SECTION)) {
      // Every section on the page, printing or not: a loop whose section isn't here is dropped below.
      const id = section.getAttribute("data-section-id");
      firstSection ??= id;
      sectionIds.add(id);
      if (printing) continue;
      const { top, bottom } = section.getBoundingClientRect();
      const out = outOfView(top, bottom, height);
      // Pinned is read later, by sectionHeld, only for a section something asks about.
      if (holdable({ out, pinned: false, focused: out && section.contains(document.activeElement) })) next.set(id, section);
    }
    outSections = next;
    // Back in view (and the builder playing): they run on the next frame, the time held taken out of what they're told.
    const now = pageNow();
    for (const [id, fn] of held) {
      const loop = loops.get(fn);
      if (stale(loop, sectionIds)) {
        held.delete(id);
        measure(loop, "dropped");
        continue;
      }
      if (holding() || sectionHeld(loop.section) || still(loop)) continue;
      held.delete(id);
      measure(loop, "held");
      if (loop.heldAt !== undefined) loop.offset = heldOffset(loop.offset, loop.heldAt, now);
      loop.heldAt = undefined;
      callbacks.set(id, fn);
    }
    for (const [id, fn] of callbacks) {
      const loop = loops.get(fn);
      if (!stale(loop, sectionIds)) continue;
      callbacks.delete(id);
      measure(loop, "dropped");
    }
    schedule();
    reconcile();
    manageContexts();
    for (const watcher of watchers) watcher();
    if (realNow() - fpsAt >= 1000) {
      fps = Math.round(((ticks - fpsTicks) * 1000) / (realNow() - fpsAt));
      fpsTicks = ticks;
      fpsAt = realNow();
    }
    // Struggling: one loop at half rate, the lowest priority, then the costliest.
    slow = null;
    if (struggling) {
      for (const fn of callbacks.values()) {
        const loop = loops.get(fn);
        if (!loop?.section) continue;
        loop.priority = loopPriority(loop.mark, loop.section === firstSection);
        slow = pickSlow(slow, loop);
      }
    }
  };

  // ── 7. Endless animations, videos and SVG animations ────────────────────────────────────────────────────────────

  // Paused while held (videos only muted ones) or while the builder pauses; every animation and transition too while
  // frozen; and played again after (only those paused here: what the page paused itself stays so).
  const stopped = new WeakSet();
  const reconcile = () => {
    if (tl !== null) return;
    const all = holding();
    for (const animation of document.getAnimations()) {
      const target = animation.effect?.target ?? null;
      if (target?.closest?.(OVERLAY)) continue;
      const heldHere = all || inHeldSection(target);
      // Neither frozen nor held, and not paused here: nothing to do, whatever its timing (getTiming isn't free).
      if (!frozen && !heldHere && !stopped.has(animation)) continue;
      const timing = animation.effect?.getTiming();
      const stop = frozen || (heldHere && timing !== undefined && endless(timing));
      if (stop && animation.playState === "running") {
        animation.pause();
        stopped.add(animation);
      } else if (!stop && stopped.has(animation)) {
        stopped.delete(animation);
        if (animation.playState === "paused") animation.play();
      }
    }
    for (const video of document.querySelectorAll("video")) {
      const stop = all || (video.muted && inHeldSection(video));
      if (stop && !video.paused) {
        video.pause();
        stopped.add(video);
      } else if (!stop && stopped.has(video)) {
        stopped.delete(video);
        void video.play().catch(() => undefined);
      }
    }
    // SVG's own animations (<animate>, <animateMotion>…), which getAnimations doesn't list: one timeline per outermost
    // <svg>, held like an endless animation.
    const drawings = new Set();
    for (const element of document.querySelectorAll("animate, animateMotion, animateTransform, set")) {
      let svg = element.ownerSVGElement;
      while (svg?.ownerSVGElement) svg = svg.ownerSVGElement;
      if (svg) drawings.add(svg);
    }
    for (const svg of drawings) {
      const stop = all || inHeldSection(svg);
      if (stop && !svg.animationsPaused()) {
        svg.pauseAnimations();
        stopped.add(svg);
      } else if (!stop && stopped.has(svg)) {
        stopped.delete(svg);
        svg.unpauseAnimations();
      }
    }
  };
  // While paused, an endless animation or a video starting is paused as it starts, not at the next look: once, after
  // whatever started it, before the frame is drawn.
  let reconciling = false;
  const reconcileSoon = () => {
    if (!paused || reconciling) return;
    reconciling = true;
    queueMicrotask(() => {
      reconciling = false;
      reconcile();
    });
  };

  // ── 8. The builder's pause ──────────────────────────────────────────────────────────────────────────────────────

  // The page's own timers (in a frame only): setTimeout callbacks that came due while frozen, run as it thaws.
  const waiting = new Map();
  /** Frozen or not, from the pause and the time one-off motion may still play; on thawing, the waiting timers run. */
  const settle = () => {
    if (tl !== null) return;
    native.clearTimeout(burstEnd);
    const left = playUntil - realNow();
    if (holding() && left > 0) burstEnd = native.setTimeout(settle, left);
    const next = holding() && left <= 0;
    if (next === frozen) return;
    frozen = next;
    if (frozen) frozenAt = realNow();
    else {
      frozenFor += realNow() - frozenAt;
      frozenAt = undefined;
      const due = [...waiting.values()];
      waiting.clear();
      for (const call of due) call();
    }
    reconcile();
    schedule();
  };
  /** One-off motion plays on for a moment: as a pause starts, and as the paused page comes into use. */
  const playOn = () => {
    if (!holding()) return;
    playUntil = realNow() + (hold ? HOLD_AFTER_MS : BURST_MS);
    settle();
  };
  // A section's elements changing while frozen (an edit, a section arriving) play it in; changes while it plays don't
  // keep it playing.
  const hasSection = (node) => node.closest?.(SECTION) != null || node.querySelector?.(SECTION) != null;
  const arrivals =
    typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver((records) => {
          if (frozen && records.some((record) => record.target.closest?.(SECTION) != null || [...record.addedNodes].some(hasSection))) {
            playOn();
          }
        });
  const setPaused = (next, canvasHold = false) => {
    if (next === paused) return;
    paused = next;
    hold = paused && canvasHold;
    if (paused) {
      arrivals?.observe(document, { childList: true, subtree: true });
      playUntil = realNow() + (hold ? HOLD_AFTER_MS : BURST_MS);
    } else {
      arrivals?.disconnect();
      playUntil = -Infinity;
    }
    settle();
    check();
  };
  // A Canvas frame's intro ends INTRO_MS after its page has loaded (or at INTRO_LIMIT_MS): then it holds and freezes.
  const startIntro = () => {
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      introUntil = -Infinity;
      playUntil = -Infinity;
      settle();
      check();
    };
    const loaded = () => {
      introUntil = Math.min(realNow() + INTRO_MS, started + INTRO_LIMIT_MS);
      native.setTimeout(end, Math.max(0, introUntil - realNow()));
    };
    native.setTimeout(end, INTRO_LIMIT_MS);
    if (document.readyState === "complete") loaded();
    else window.addEventListener("load", loaded, { once: true });
  };

  // ── 9. The Canvas timeline ──────────────────────────────────────────────────────────────────────────────────────

  // The Canvas timeline: a selected frame's scrubber (the builder's "timeline" messages). The page's time is `tl.now`,
  // moved only from here, a frame (FRAME_MS) at a time from `tl.origin`, the sections' last mount.
  const PREROLL_MS = 6000;
  const LONGEST_MS = 10_000;
  // A recording (the builder's Record: what the visitor does in the frame, kept to play again) stops by itself at this.
  const RECORD_MAX_MS = 15_000;
  const RECORD_MAX_INPUTS = 20_000;
  // What a recording keeps of the visitor (`hover` CSS can't be played again: only what scripts hear), and what an
  // event's default would have done that a played-again event doesn't: the focus, a field's value, a scroll. Those are
  // kept by their element's place in the page (`placeOf`), the same after every remount.
  const STATES = ["focusin", "focusout", "input", "change", "scroll"];
  const INPUTS = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerover", "pointerout", "mousedown", "mousemove", "mouseup", "mouseover", "mouseout", "click", "dblclick", "contextmenu", "wheel", "keydown", "keyup"];
  // An element's inline style as numbers (a transform's, its opacity…), sampled each frame a script changes it, so the
  // builder can measure the curve a script drew (it has no easing of its own to read).
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const numbersOf = (element) => (element.getAttribute("style") ?? "").match(/-?\d*\.?\d+(?:e-?\d+)?/g)?.slice(0, 24).map(Number) ?? [];
  const SAMPLES_KEPT = 900;
  const nativeRandom = Math.random;
  // A real task: React renders and runs effects on its own (MessageChannel) tasks, so a stepped frame waits for them.
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const task = () =>
    new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.addEventListener("message", () => resolve(), { once: true });
      channel.port1.start();
      channel.port2.postMessage(0);
    });
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const say = (message) => window.parent?.postMessage({ source: "originkit-site", type: "timeline", ...message }, "*");
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const words = (element) => {
    if (!(element instanceof Element)) return "the page";
    const tag = element.tagName.toLowerCase();
    const own = element.getAttribute("aria-label") ?? element.getAttribute("alt");
    // Each piece of text apart, so a row of labels reads "Very low Low Medium", not "Very lowLowMedium".
    const pieces = [];
    if (own === null && tag !== "canvas") {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null && pieces.length < 12; node = walker.nextNode()) if (node.data.trim() !== "") pieces.push(node.data.trim());
    }
    const text = (own ?? pieces.join(" ")).trim().replace(/\s+/g, " ");
    const kind =
      tag === "img" || tag === "picture" ? "image" : tag === "canvas" ? "canvas" : tag === "svg" ? "graphic" : tag === "video" ? "video"
        : /^h[1-6]$/.test(tag) ? "heading" : tag === "a" || tag === "button" ? "button" : tag === "p" ? "text" : "block";
    // No words: its id when it's a written one (not React's `:r1:`), so blocks read apart.
    const id = /^[a-z][\w-]{0,30}$/i.test(element.id) ? element.id : "";
    if (text === "") return id === "" ? kind : `${kind} #${id}`;
    return `${kind} “${text.length > 30 ? `${text.slice(0, 29)}…` : text}”`;
  };
  // The element's place in the page as one string ("" off it), the same after every remount: tracks are told apart by it.
  const elOf = (element) => (element instanceof Element ? (placeOf(element) ?? []).join(".") : "");
  const whereOf = (element) => {
    const section = element?.closest?.(SECTION);
    return { section: section?.getAttribute("data-section-id") ?? null, slug: section?.getAttribute("data-section-slug") ?? null };
  };
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const kindOf = (animation) =>
    typeof animation.animationName === "string"
      ? { kind: "css", name: animation.animationName }
      : typeof animation.transitionProperty === "string"
        ? { kind: "transition", name: animation.transitionProperty }
        : { kind: "animate", name: animation.id || "" };
  const notice = (key, track) => {
    if (tl.quiet) return;
    if (track.key === undefined) track = { ...track, key, tag: "", classes: [] };
    const had = tl.catalog.get(key);
    if (had === undefined || track.kind === "script") tl.catalog.set(key, had === undefined ? track : { ...track, at: Math.min(had.at, track.at), duration: Math.max(had.at + had.duration, track.at + track.duration) - Math.min(had.at, track.at) });
  };
  // Every animation and transition held, at the time it's been running on the timeline's clock.
  const drive = () => {
    for (const animation of document.getAnimations()) {
      const target = animation.effect?.target ?? null;
      if (target?.closest?.("[data-originkit-overlay]") || animation.playState === "idle") continue;
      let from = tl.started.get(animation);
      if (from === undefined) {
        from = tl.now - (tl.entering ? Math.max(0, Number(animation.currentTime) || 0) : 0);
        tl.started.set(animation, from);
        animation.pause();
        const timing = animation.effect.getComputedTiming();
        const { kind, name } = kindOf(animation);
        const label = words(target);
        const easing = kind === "css" ? (animation.effect.getKeyframes?.()[0]?.easing ?? animation.effect.getTiming().easing) : animation.effect.getTiming().easing;
        // Keyed by the element's place, not its words: two unnamed blocks moving the same way are two tracks.
        const el = elOf(target);
        const key = `${kind}|${name}|${whereOf(target).section}|${el}`;
        tl.keys.set(animation, key);
        // The element, so the builder can find this motion in the section's code (motion.read's `element`).
        const classes = typeof target?.className === "string" ? target.className.split(/\s+/).filter(Boolean).slice(0, 40) : [];
        notice(key, {
          key, kind, name, label, el, ...whereOf(target), tag: target?.tagName?.toLowerCase() ?? "", classes, at: from - tl.origin, delay: timing.delay,
          duration: typeof timing.duration === "number" ? timing.duration : 0, iterations: timing.iterations, endless: endless(animation.effect.getTiming()), easing,
        });
        const tried = tl.easings.get(key);
        if (tried !== undefined) ease(animation, kind, tried);
      }
      const local = (tl.now - from) * (animation.playbackRate || 1);
      const end = animation.effect.getComputedTiming().endTime;
      if (Number.isFinite(end) && local >= end) {
        if (animation.playState !== "finished") animation.finish();
      } else animation.currentTime = Math.max(0, local);
    }
  };
  // A curve the builder is trying (its easing editor): set on the animation (a CSS animation's on each keyframe, as
  // animation-timing-function is; any other's on its timing), the code's own put back when it's cleared (`null`).
  const ease = (animation, kind, easing) => {
    const effect = animation.effect;
    if (effect === null) return;
    try {
      if (kind === "css") {
        if (!tl.own.has(animation)) tl.own.set(animation, effect.getKeyframes());
        const own = tl.own.get(animation);
        effect.setKeyframes(easing === null ? own : own.map((keyframe) => ({ ...keyframe, easing })));
      } else {
        if (!tl.own.has(animation)) tl.own.set(animation, effect.getTiming().easing);
        effect.updateTiming({ easing: easing === null ? tl.own.get(animation) : easing });
      }
    } catch {
      // A curve the browser won't take: the motion stays as it was.
    }
  };
  // Motion a script drives (motion's x / y and springs, a loop setting styles) is seen only as an element's style changing.
  const noteMoves = (records) => {
    if (tl === null || tl.quiet) return;
    for (const record of records) {
      const target = record.target;
      if (!(target instanceof Element) || target.closest("[data-originkit-overlay]") || target.closest(SECTION) === null) continue;
      const at = tl.now - tl.origin;
      const span = tl.moved.get(target);
      const sample = { t: Math.round(at * 100) / 100, v: numbersOf(target) };
      if (span === undefined) tl.moved.set(target, { first: at, last: at, count: 1, samples: [sample] });
      else {
        Object.assign(span, { last: at, count: span.count + 1 });
        // One sample a frame: its last style.
        if (span.samples.at(-1)?.t === sample.t) span.samples[span.samples.length - 1] = sample;
        else if (span.samples.length < SAMPLES_KEPT) span.samples.push(sample);
      }
    }
  };
  const noteScripted = () => {
    if (tl.quiet) return;
    for (const [element, span] of tl.moved) {
      // Moving is changing over time: styles a script sets several times in one moment (a slider placing its steps as
      // it mounts) aren't motion, and would be a row of slivers at 0s.
      if (span.count < 4 || span.last - span.first < FRAME_MS * 3) continue;
      const label = words(element);
      notice(`script||${whereOf(element).section}|${elOf(element)}`, { kind: "script", name: "", label, el: elOf(element), ...whereOf(element), at: span.first, delay: 0, duration: Math.max(FRAME_MS, span.last - span.first), iterations: 1, endless: false, easing: "", samples: span.samples });
    }
    for (const [canvas, at] of tl.draws) {
      const label = words(canvas);
      notice(`loop||${whereOf(canvas).section}|${label}`, { kind: "loop", name: "", label, ...whereOf(canvas), at, delay: 0, duration: 0, iterations: Infinity, endless: true, easing: "" });
    }
  };
  // One frame on: the page's timers as their time comes, then its frames, then everything held set to the new time.
  const stepTo = async (to) => {
    for (;;) {
      let next;
      for (const [id, timer] of tl.timers) if (timer.due <= to && (next === undefined || timer.due < next[1].due)) next = [id, timer];
      if (next === undefined) break;
      const [id, timer] = next;
      tl.now = Math.max(tl.now, timer.due);
      if (timer.every > 0) timer.due += timer.every;
      else tl.timers.delete(id);
      timer.call();
      await task();
    }
    tl.now = to;
    const queued = new Map([...callbacks, ...held]);
    callbacks = new Map();
    held.clear();
    for (const fn of queued.values()) run(fn, tl.now);
    await task();
    drive();
    noteMoves(tl.observer.takeRecords());
  };
  // A recording's input, sent again as the frame it came after is reached (the visitor's own, while recording, isn't).
  const replaying = () => tl !== null && tl.recording !== null && !tl.recording.live;
  const replayState = (input) => {
    if (!Array.isArray(input.p) && input.p !== null) return;
    const target = atPlace(input.p);
    if (target == null) return;
    if (input.type === "focusin") target.focus?.({ preventScroll: true });
    else if (input.type === "focusout") {
      if (document.activeElement === target) target.blur?.();
    } else if (input.type === "scroll") {
      if (input.p === null) window.scrollTo({ left: input.sx ?? 0, top: input.sy ?? 0, behavior: "instant" });
      else target.scrollTo?.({ left: input.sx ?? 0, top: input.sy ?? 0, behavior: "instant" });
    } else if ("value" in target && typeof input.v === "string") {
      // React reads the value through its own setter: set it by the element's, then say so.
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), "value")?.set;
      if (setter) setter.call(target, input.v);
      else target.value = input.v;
      target.dispatchEvent(new Event(input.type, { bubbles: true }));
    }
  };
  const replayInput = (input) => {
    if (STATES.includes(input.type)) return replayState(input);
    const mods = { shiftKey: (input.m & 1) !== 0, ctrlKey: (input.m & 2) !== 0, altKey: (input.m & 4) !== 0, metaKey: (input.m & 8) !== 0 };
    if (input.type === "keydown" || input.type === "keyup") {
      (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(input.type, { bubbles: true, cancelable: true, composed: true, key: input.key ?? "", code: input.code ?? "", ...mods }));
      return;
    }
    const pointer = input.type.startsWith("pointer");
    const target = (pointer ? tl.captured.get(input.id) : undefined) ?? document.elementFromPoint(input.x, input.y) ?? document.body;
    const init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: input.x, clientY: input.y, button: input.b ?? 0, buttons: input.bs ?? 0, ...mods };
    const event = pointer
      ? new PointerEvent(input.type, { ...init, pointerId: input.id ?? 1, pointerType: input.pt ?? "mouse", isPrimary: true })
      : input.type === "wheel"
        ? new WheelEvent(input.type, { ...init, deltaX: input.dx ?? 0, deltaY: input.dy ?? 0, deltaMode: 0 })
        : new MouseEvent(input.type, init);
    target.dispatchEvent(event);
    if (input.type === "pointerup" || input.type === "pointercancel") tl.captured.delete(input.id);
  };
  const nextFrame = () => {
    if (replaying() && !tl.quiet) for (const input of tl.recording.byFrame.get(tl.k) ?? []) replayInput(input);
    return stepTo(tl.origin + ++tl.k * FRAME_MS);
  };
  const forwardTo = async (ms) => {
    const k = Math.max(0, Math.round(ms / FRAME_MS));
    // oxlint-disable-next-line eslint/no-unmodified-loop-condition -- an end lets `tl` go while a step awaits
    while (tl !== null && tl.k < k) await nextFrame();
    if (tl !== null) noteScripted();
  };
  // The sections mounted again from their first frame (their entrances play from a fresh mount), timed from now.
  const remount = async () => {
    tl.origin = tl.now + FRAME_MS;
    tl.now = tl.origin;
    tl.k = 0;
    tl.seed = 1;
    tl.entering = false;
    tl.moved.clear();
    tl.draws = new Map();
    for (const section of document.querySelectorAll(SECTION)) {
      window.dispatchEvent(new CustomEvent("originkit-replay", { detail: section.getAttribute("data-section-id") }));
    }
    for (let i = 0; i < 3; i += 1) await task();
    // Two real frames: entrances that wait to be seen (an IntersectionObserver, motion's whileInView) hear it only when
    // the browser draws, and the clock stands still meanwhile, so they start at the first frame as they would live.
    for (let i = 0; i < 2; i += 1) await new Promise((resolve) => native.request(resolve));
    for (let i = 0; i < 2; i += 1) await task();
    drive();
  };
  // Back to the first frame: the sections mounted again, and for a recording the page run on, unseen, to where it stood
  // when Record was pressed (its load played: `base`), which is the recording's first frame.
  const rewind = async () => {
    await remount();
    const recording = tl?.recording;
    if (recording == null) return;
    tl.quiet = true;
    await forwardTo(recording.base);
    if (tl === null) return;
    tl.quiet = false;
    tl.origin = tl.now;
    tl.k = 0;
    tl.moved.clear();
    tl.draws = new Map();
    tl.captured = new Map();
  };
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const framesOf = (inputs) => {
    const byFrame = new Map();
    for (const input of inputs) byFrame.set(input.k, [...(byFrame.get(input.k) ?? []), input]);
    return byFrame;
  };
  const timeNow = () => (tl === null ? 0 : tl.k * FRAME_MS);
  const runningAt = (ms) =>
    [...tl.catalog.values()].flatMap((track) => {
      const start = track.at + track.delay;
      const end = start + track.duration * (track.iterations === Infinity ? 1 : track.iterations || 1);
      if (track.endless ? ms + 0.5 < track.at : ms + 0.5 < start || ms - 0.5 > end) return [];
      return [{ ...track, progress: track.endless || track.duration === 0 ? null : Math.min(1, Math.max(0, (ms - start) / (end - start))) }];
    });
  const state = () => say({ event: "state", time: timeNow(), playing: tl?.playing === true, duration: tl?.duration ?? 0, rate: tl?.rate ?? 1 });
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const wire = (track) => ({ ...track, iterations: track.iterations === Infinity ? null : track.iterations });
  let busy = Promise.resolve();
  const serial = (job) => (busy = busy.then(job, job));
  const enterTimeline = () => {
    native.cancel(frame);
    frame = 0;
    const now = pageNow();
    tl = {
      now, origin: now, k: 0, timers: new Map(), started: new Map(), catalog: new Map(), moved: new Map(), draws: new Map(),
      keys: new WeakMap(), own: new WeakMap(), easings: new Map(), recording: null, quiet: false, captured: new Map(), loadDuration: 0,
      playing: false, rate: 1, range: null, carry: 0, lastReal: realNow(), duration: 0, seed: 1, entering: true, videos: new Set(),
      observer: new MutationObserver((records) => noteMoves(records)),
    };
    tl.observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["style"] });
    // The page's own clock is the timeline's while it's open: a script timing its motion with performance.now() (motion's
    // JS animations, a loop's dt) moves as the frames do, and the same on every pass.
    try {
      Object.defineProperty(performance, "now", { value: () => (tl === null ? realNow() : tl.now), configurable: true, writable: true });
    } catch {
      // A browser that won't let it be redefined keeps its own.
    }
    for (const [id, fn] of held) callbacks.set(id, fn);
    held.clear();
    for (const [id, call] of waiting) tl.timers.set(id, { due: now, call, every: 0 });
    waiting.clear();
    for (const video of document.querySelectorAll("video")) {
      if (!video.paused) {
        video.pause();
        tl.videos.add(video);
      }
    }
    Math.random = () => {
      tl.seed = (tl.seed * 16807) % 2147483647;
      return (tl.seed - 1) / 2147483646;
    };
    drive();
  };
  const exitTimeline = () => {
    const now = tl.now;
    for (const animation of tl.started.keys()) if (animation.playState === "paused") animation.play();
    for (const video of tl.videos) void video.play().catch(() => undefined);
    for (const [id, timer] of tl.timers) {
      rehomed.set(id, timer.every > 0 ? native.setInterval(timer.call, timer.every) : native.setTimeout(timer.call, Math.max(0, timer.due - now)));
    }
    tl.observer.disconnect();
    if (tl.recording?.live === true) hearInputs(false);
    try {
      delete performance.now;
    } catch {
      // As it was.
    }
    Math.random = nativeRandom;
    frozenFor = realNow() - now;
    if (frozen) frozenAt = realNow();
    tl = null;
    settle();
    check();
    schedule();
  };
  const playTick = () => {
    if (tl === null || !tl.playing) {
      if (tl !== null) tl.ticking = false;
      return;
    }
    const now = realNow();
    tl.carry += Math.min(now - tl.lastReal, 64) * tl.rate;
    tl.lastReal = now;
    void serial(async () => {
      if (tl === null || !tl.playing) return;
      // oxlint-disable-next-line eslint/no-unmodified-loop-condition -- an end lets `tl` go while a step awaits
      while (tl !== null && tl.playing && tl.carry >= FRAME_MS) {
        tl.carry -= FRAME_MS;
        // Recording: on until Stop, or the longest a recording keeps.
        if (tl.recording?.live === true) {
          if ((tl.k + 1) * FRAME_MS > RECORD_MAX_MS) {
            tl.playing = false;
            void finishRecording();
            break;
          }
          await nextFrame();
          continue;
        }
        if ((tl.k + 1) * FRAME_MS > (tl.range?.to ?? tl.duration)) {
          if (tl.range === null) {
            tl.playing = false;
            break;
          }
          // A loop range: back to its start (a replay, as any seek back), and on.
          await rewind();
          await forwardTo(tl.range.from);
          continue;
        }
        await nextFrame();
      }
      if (tl !== null) {
        noteScripted();
        state();
      }
    });
    native.request(playTick);
  };
  // Stop: the recording's tracks (what moved while it ran), its length, then its first frame, played again from there.
  const finishRecording = () =>
    serial(async () => {
      const recording = tl?.recording;
      if (recording == null || !recording.live) return;
      hearInputs(false);
      tl.playing = false;
      recording.live = false;
      noteScripted();
      recording.byFrame = framesOf(recording.inputs);
      tl.duration = Math.min(RECORD_MAX_MS, Math.max(500, Math.ceil((tl.k * FRAME_MS + 200) / 100) * 100));
      const tracks = [...tl.catalog.values()].map(wire);
      await rewind();
      await forwardTo(0);
      if (tl === null) return;
      say({ event: "ready", duration: tl.duration, tracks, recorded: { base: recording.base, inputs: recording.inputs } });
      state();
    });
  const timelineDo = async (data) => {
    const action = data.action;
    if (action === "end") {
      if (tl !== null) {
        tl.playing = false;
        await serial(async () => tl !== null && exitTimeline());
      }
      say({ event: "ended" });
      return;
    }
    if (action === "start") {
      await serial(async () => {
        if (tl === null) enterTimeline();
        tl.playing = false;
        tl.range = null;
        tl.recording = null;
        tl.catalog.clear();
        // One pass from the first frame to learn what moves and for how long, then back to the first frame.
        await remount();
        await forwardTo(PREROLL_MS);
        const finite = [...tl.catalog.values()].filter((track) => !track.endless).map((track) => track.at + track.delay + track.duration * (track.iterations || 1));
        tl.duration = Math.min(LONGEST_MS, Math.max(1000, Math.ceil((Math.max(0, ...finite) + 400) / 100) * 100));
        tl.loadDuration = tl.duration;
        await remount();
        await forwardTo(0);
      });
      say({ event: "ready", duration: tl.duration, tracks: [...tl.catalog.values()].map(wire) });
      state();
      return;
    }
    if (tl === null) return;
    // Record: the page from where its load ends, on the real clock, the visitor's input kept by the frame it came in.
    if (action === "record") {
      await serial(async () => {
        if (tl === null) return;
        tl.playing = false;
        tl.range = null;
        tl.recording = { live: true, inputs: [], base: tl.loadDuration || tl.duration, byFrame: new Map() };
        await rewind();
        if (tl === null) return;
        tl.catalog.clear();
        tl.duration = RECORD_MAX_MS;
        tl.playing = true;
        tl.carry = 0;
        tl.lastReal = realNow();
      });
      if (tl?.ticking !== true && tl !== null) {
        tl.ticking = true;
        native.request(playTick);
      }
      hearInputs(true);
      say({ event: "recording" });
      return;
    }
    if (action === "record-stop") {
      await finishRecording();
      return;
    }
    // A recording made elsewhere (the builder's filmstrip window plays the frame's again): its input, from its base.
    if (action === "replay" && Array.isArray(data.inputs)) {
      const inputs = data.inputs.slice(0, RECORD_MAX_INPUTS).filter((input) => typeof input === "object" && input !== null && (INPUTS.includes(input.type) || STATES.includes(input.type)) && Number.isInteger(input.k));
      await serial(async () => {
        if (tl === null) return;
        tl.playing = false;
        tl.range = null;
        tl.recording = { live: false, inputs, base: Math.min(LONGEST_MS, Math.max(0, Number(data.base) || 0)), byFrame: framesOf(inputs) };
        tl.duration = Math.min(RECORD_MAX_MS, Math.max(500, Number(data.duration) || 500));
        await rewind();
        await forwardTo(0);
      });
      say({ event: "ready", duration: tl.duration, tracks: [...tl.catalog.values()].map(wire) });
      state();
      return;
    }
    if (action === "play") {
      const from = tl.range?.from ?? 0;
      const to = tl.range?.to ?? tl.duration;
      if ((tl.k + 1) * FRAME_MS > to || tl.k * FRAME_MS < from - FRAME_MS / 2) await serial(async () => (await rewind(), await forwardTo(from)));
      tl.playing = true;
      tl.carry = 0;
      tl.lastReal = realNow();
      if (tl.ticking !== true) {
        tl.ticking = true;
        native.request(playTick);
      }
    } else if (action === "pause") tl.playing = false;
    else if (action === "rate" && typeof data.rate === "number") tl.rate = data.rate;
    // The part play loops: `{ from, to }` in ms, or none (play stops at the end).
    else if (action === "range") {
      const from = Math.max(0, Number(data.from) || 0);
      const to = Math.min(tl.duration, Number(data.to) || 0);
      tl.range = data.from === undefined || to - from < FRAME_MS * 2 || (from === 0 && to >= tl.duration) ? null : { from, to };
    }
    // The builder's easing editor trying a curve on one track (`key`), or putting the code's back (`easing: null`): set
    // on what runs now and on what starts later (`drive`), then drawn again at the same moment.
    else if (action === "easing" && typeof data.key === "string") {
      const easing = typeof data.easing === "string" && data.easing.length < 400 ? data.easing : null;
      if (easing === null) tl.easings.delete(data.key);
      else tl.easings.set(data.key, easing);
      await serial(async () => {
        if (tl === null) return;
        for (const animation of document.getAnimations()) {
          if (tl.keys.get(animation) === data.key) ease(animation, kindOf(animation).kind, easing);
        }
        drive();
      });
    }
    else if (action === "seek" || action === "step") {
      tl.playing = false;
      const to = action === "seek" ? Number(data.time) || 0 : timeNow() + (Number(data.frames) || 0) * FRAME_MS;
      const k = Math.round(Math.min(Math.max(0, to), tl.duration) / FRAME_MS);
      const asked = realNow();
      const back = k < tl.k;
      await serial(async () => {
        if (tl === null) return;
        if (k < tl.k) await rewind();
        await forwardTo(k * FRAME_MS);
        // Asked to be drawn first (the builder's filmstrip captures the frame next): two real frames, so this one's painted.
        if (data.paint === true) for (let i = 0; i < 2; i += 1) await new Promise((resolve) => native.request(resolve));
      });
      say({ event: "seeked", ms: Math.round(realNow() - asked), back });
    } else if (action === "note") {
      const element = document.elementFromPoint(Number(data.x) || 0, Number(data.y) || 0);
      say({ event: "note", id: data.id, on: words(element), ...whereOf(element), time: timeNow(), running: runningAt(timeNow()).map(wire) });
      return;
    }
    state();
  };
  // The visitor's input while recording, by the frame it came after.
  // An element's place: its child indexes from the body (the document itself: null). Undefined off the page.
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const placeOf = (element) => {
    if (element === document || element === document.documentElement || element === document.scrollingElement) return null;
    const place = [];
    for (let at = element; at !== document.body; at = at.parentElement) {
      if (at?.parentElement == null) return undefined;
      place.unshift(Array.prototype.indexOf.call(at.parentElement.children, at));
    }
    return place;
  };
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const atPlace = (place) => (place === null ? document : place.reduce((at, index) => at?.children[index], document.body));
  const keepState = (event, recording) => {
    const target = event.target;
    const p = placeOf(target);
    if (p === undefined) return;
    const input = { k: tl.k, type: event.type, p };
    // The window losing the focus (the builder's Stop pressed, another app) isn't the visitor's doing: once the event is
    // over the page has no focus at all then (a real blur leaves it with the focus), so that focusout is dropped.
    if (event.type === "focusout")
      native.setTimeout(() => {
        if (document.hasFocus()) return;
        const at = recording.inputs.indexOf(input);
        if (at !== -1) recording.inputs.splice(at, 1);
      }, 0);
    if (event.type === "input" || event.type === "change") {
      // A checkbox or radio is its click's; a password is never kept.
      if (!("value" in target) || target.type === "checkbox" || target.type === "radio" || target.type === "password" || target.type === "file") return;
      input.v = String(target.value).slice(0, 2000);
    } else if (event.type === "scroll") {
      const box = p === null ? document.scrollingElement ?? document.documentElement : target;
      Object.assign(input, { sx: Math.round(box.scrollLeft), sy: Math.round(box.scrollTop) });
      // One a frame for each scroller: where it stood last.
      const kept = recording.inputs.findLast((each) => each.type === "scroll" && each.k === input.k && String(each.p) === String(p));
      if (kept !== undefined) return void Object.assign(kept, { sx: input.sx, sy: input.sy });
    }
    recording.inputs.push(input);
  };
  const keepInput = (event) => {
    const recording = tl?.recording;
    if (recording == null || !recording.live || !event.isTrusted || recording.inputs.length >= RECORD_MAX_INPUTS) return;
    if (STATES.includes(event.type)) return keepState(event, recording);
    const input = { k: tl.k, type: event.type, x: Math.round(event.clientX ?? 0), y: Math.round(event.clientY ?? 0) };
    const m = (event.shiftKey ? 1 : 0) | (event.ctrlKey ? 2 : 0) | (event.altKey ? 4 : 0) | (event.metaKey ? 8 : 0);
    if (m !== 0) input.m = m;
    if (typeof event.button === "number" && event.button !== 0) input.b = event.button;
    if (typeof event.buttons === "number" && event.buttons !== 0) input.bs = event.buttons;
    if (typeof event.pointerId === "number") Object.assign(input, { id: event.pointerId, pt: event.pointerType });
    if (event.type === "wheel") Object.assign(input, { dx: event.deltaX, dy: event.deltaY });
    if (event.type === "keydown" || event.type === "keyup") Object.assign(input, { key: event.key, code: event.code });
    recording.inputs.push(input);
  };
  // Heard only while recording.
  const hearInputs = (on) => {
    for (const type of [...INPUTS, ...STATES]) {
      if (on) window.addEventListener(type, keepInput, { capture: true, passive: true });
      else window.removeEventListener(type, keepInput, { capture: true });
    }
  };

  // ── 10. Patches: every global the gate replaces, in one place ───────────────────────────────────────────────────

  // Frames: every page frame through the gate's queue.
  window.requestAnimationFrame = (fn) => {
    const id = nextId++;
    callbacks.set(id, fn);
    schedule();
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (!callbacks.delete(id) && !held.delete(id)) native.cancel(id);
  };

  // Timers, only in a frame (the builder's preview), only the page's own (anything a page timer's callback sets is the
  // page's too): intervals skipped while the builder pauses, timeouts waiting while frozen.
  let inPage = 0;
  // The timeline's own timer ids, above the browser's; and those it handed back to the browser as it ended.
  let nextTimer = 1_000_000_000;
  const rehomed = new Map();
  const pageTimer = (set, interval) =>
    function (fn, ms, ...rest) {
      if (typeof fn !== "function" || (inPage === 0 && !pageCaller(new Error().stack?.split("\n")[2]))) return set(fn, ms, ...rest);
      const call = () => {
        inPage += 1;
        try {
          fn(...rest);
        } catch (error) {
          reportError(error);
        } finally {
          inPage -= 1;
        }
      };
      // The timeline's clock: due when its time reaches them, never by the browser's.
      if (tl !== null) {
        const id = nextTimer++;
        const every = interval ? Math.max(4, Number(ms) || 0) : 0;
        tl.timers.set(id, { due: tl.now + (interval ? every : Math.max(0, Number(ms) || 0)), call, every });
        return id;
      }
      const id = set(() => {
        if (tl !== null) {
          if (!interval) tl.timers.set(id, { due: tl.now, call, every: 0 });
          return;
        }
        if (interval ? !holding() : !frozen) call();
        else if (!interval) waiting.set(id, call);
      }, ms);
      return id;
    };
  const clearPageTimer = (clear) => (id) => {
    waiting.delete(id);
    tl?.timers.delete(id);
    clear(rehomed.get(id) ?? id);
    rehomed.delete(id);
  };
  if (window.top != null && window.top !== window) {
    window.setTimeout = pageTimer(native.setTimeout, false);
    window.setInterval = pageTimer(native.setInterval, true);
    window.clearTimeout = clearPageTimer(native.clearTimeout);
    window.clearInterval = clearPageTimer(native.clearInterval);
  }

  // The page's clock, standing still while frozen.
  try {
    Object.defineProperty(performance, "now", { value: pageNow, configurable: true, writable: true });
  } catch {
    // A browser that won't let it be redefined keeps its own clock: a frozen page's loops then jump as they resume.
  }

  // devicePixelRatio: at most 1.5, and 1 while struggling.
  const dpr =
    Object.getOwnPropertyDescriptor(window, "devicePixelRatio") ??
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window), "devicePixelRatio");
  const realDpr = () => (dpr?.get ? dpr.get.call(window) : (dpr?.value ?? 1));
  try {
    Object.defineProperty(window, "originkitRealDpr", { get: realDpr, configurable: true });
    Object.defineProperty(window, "devicePixelRatio", { get: () => reportedDpr(realDpr(), struggling), set() {}, configurable: true });
  } catch {
    // A browser that won't let it be redefined keeps its own.
  }

  // Element.animate: an endless animation a script starts while paused is paused as it starts.
  const nativeAnimate = window.Element?.prototype?.animate;
  if (typeof nativeAnimate === "function") {
    window.Element.prototype.animate = function () {
      const animation = nativeAnimate.apply(this, arguments);
      reconcileSoon();
      return animation;
    };
  }

  // Canvas draw calls: while a loop is being placed, the canvas it draws on (one check otherwise).
  const watchDraws = (proto, names) => {
    if (proto === undefined) return;
    for (const name of names) {
      const draw = proto[name];
      if (typeof draw !== "function") continue;
      proto[name] = function () {
        if (placing !== null) {
          note(this.canvas);
          if (this.canvas) placing.canvases.add(this.canvas);
        }
        if (tl !== null && this.canvas && !tl.draws.has(this.canvas)) tl.draws.set(this.canvas, tl.now - tl.origin);
        return draw.apply(this, arguments);
      };
    }
  };
  watchDraws(window.CanvasRenderingContext2D?.prototype, [
    "clearRect", "fillRect", "strokeRect", "fill", "stroke", "drawImage", "putImageData", "fillText", "strokeText",
  ]);
  for (const gl of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    watchDraws(gl?.prototype, ["clear", "drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]);
  }

  // Canvases: each one given a context is measured; a WebGL one listening for webglcontextrestored can rebuild.
  const canvasProto = window.HTMLCanvasElement?.prototype;
  const listen = window.EventTarget?.prototype?.addEventListener ?? (() => undefined);
  if (typeof canvasProto?.getContext === "function" && typeof WeakRef === "function") {
    const getContext = canvasProto.getContext;
    canvasProto.getContext = function () {
      const context = getContext.apply(this, arguments);
      if (context != null && !surfaces.has(this)) {
        surfaces.set(this, { context, heldSince: undefined, lost: null });
        canvases.add(new WeakRef(this));
      }
      return context;
    };
    const unlisten = window.EventTarget.prototype.removeEventListener;
    canvasProto.addEventListener = function (type) {
      if (type === "webglcontextrestored") rebuilds.add(this);
      return listen.apply(this, arguments);
    };
    canvasProto.removeEventListener = function (type) {
      if (type === "webglcontextrestored") rebuilds.delete(this);
      return unlisten.apply(this, arguments);
    };
  }

  // Played again, a pointer's capture is the gate's (the browser has no such pointer): later input of it goes there.
  const pointerProto = window.Element?.prototype;
  if (typeof pointerProto?.setPointerCapture === "function") {
    const setCapture = pointerProto.setPointerCapture;
    const releaseCapture = pointerProto.releasePointerCapture;
    const hasCapture = pointerProto.hasPointerCapture;
    pointerProto.setPointerCapture = function (id) {
      if (!replaying()) return setCapture.call(this, id);
      tl.captured.set(id, this);
    };
    pointerProto.releasePointerCapture = function (id) {
      if (!replaying()) return releaseCapture.call(this, id);
      if (tl.captured.get(id) === this) tl.captured.delete(id);
    };
    pointerProto.hasPointerCapture = function (id) {
      return replaying() ? tl.captured.get(id) === this : hasCapture.call(this, id);
    };
  }

  // Listeners: the builder's timeline messages; printing plays everything; while paused, a start is paused at once and the page coming into use plays
  // one-off motion again.
  document.addEventListener?.("animationstart", reconcileSoon, true);
  document.addEventListener?.("play", reconcileSoon, true);
  document.addEventListener?.("DOMContentLoaded", reconcileSoon);
  for (const [type, value] of [["beforeprint", true], ["afterprint", false]]) {
    window.addEventListener(type, () => {
      printing = value;
      settle();
      check();
    });
  }
  for (const type of ["pointerdown", "pointerover", "wheel", "keydown", "touchstart", "scroll"]) {
    window.addEventListener(type, playOn, { capture: true, passive: true });
  }
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    const data = event.data;
    if (typeof data !== "object" || data === null || data.source !== "originkit-builder") return;
    // The builder's ⋯ menu's Performance: the site's measure, answered at once.
    if (data.type === "motion-metrics") {
      window.parent?.postMessage({ source: "originkit-site", type: "motion-metrics", site: siteMeasure() }, "*");
      return;
    }
    if (data.type !== "timeline") return;
    void timelineDo(data);
  });

  // ── 11. Start, and the API ──────────────────────────────────────────────────────────────────────────────────────

  native.setInterval(check, CHECK_MS);
  // A Canvas frame starts paused: its first seconds timed from now, its sections' changes watched as a pause's are.
  if (START_PAUSED) {
    startIntro();
    arrivals?.observe(document, { childList: true, subtree: true });
    settle();
  }

  window.originkitMotion = {
    /**
     * The builder's motion-pause: the page's loops held at once, everything frozen once one-off motion has played.
     * `canvasHold` (a Canvas frame's): that one-off motion runs a frame a second at most, for its first seconds.
     */
    setPaused,
    /** Whether the page's address asked for it to start paused (a Canvas frame): what the bridge goes back to. */
    startPaused: START_PAUSED,
    /** The browser's own frames and timers, for the builder's drawing and messages, which never wait on the gate. */
    native,
    /**
     * For a visual's own code: `fn({ active, quality, free })` now and on each change, until the returned function is
     * called. active: its section isn't held, its piece isn't still and the builder isn't pausing (start a WebGL context
     * or a loop only once true; pause while false, staying mounted). quality: "low" once the page struggles (draw
     * less). free: the page is short of memory and this visual is out of view: let go of what it can rebuild (buffers,
     * textures, caches), keeping its element and context.
     */
    watch: (element, fn) => {
      let said = "";
      const watcher = () => {
        const told = toldOf({ printing, paused, held: inHeldSection(element) || inStillPiece(element), struggling, memoryPressure });
        const key = `${told.active}|${told.quality}|${told.free}`;
        if (key === said) return;
        said = key;
        try {
          fn(told);
        } catch (error) {
          reportError(error);
        }
      };
      watchers.add(watcher);
      watched.set(element, (watched.get(element) ?? 0) + 1);
      // A piece that asks is a motion piece, even if its loop never changes the page while it's being placed.
      pieceMetricOf(element.closest?.(LIVE) ?? element);
      // Looked at now, so a visual mounting out of view is never told it's active first.
      check();
      watcher();
      let done = false;
      return () => {
        if (done) return;
        done = true;
        watchers.delete(watcher);
        const count = (watched.get(element) ?? 1) - 1;
        if (count > 0) watched.set(element, count);
        else watched.delete(element);
      };
    },
    /**
     * This page run's measure. sections: per section, its placed loops' runs, resumes after a hold, drops (its section
     * left the page) and average callback cost (ms). pieces: the same per library piece ([data-originkit-live], by its
     * name; a watched element counts, by its piece or itself), with its section. site: the page as a whole: fps (frames run in the last second), late (the share of recent
     * frames arriving late), quality, frameCost (ms of script a frame, its running loops' average costs added up),
     * loops and held now, sectionsHeld, canvases and webgl (with a context), canvasMB (their backing stores, estimated),
     * contextsLetGo (WebGL contexts the gate let go of, out of view), contextsLost (lost otherwise: the browser's limit, a
     * GPU reset), and heapMB / heapLimitMB where the browser says them (null elsewhere).
     */
    metrics: () => ({
      site: siteMeasure(),
      sections: [...sectionMetrics].map(([section, metric]) => ({ section, ...metric, avgCost: Number(metric.avgCost.toFixed(3)) })),
      pieces: [...pieceMetrics].map(([live, metric]) => ({
        piece: metric.piece,
        section: live.closest?.(SECTION)?.getAttribute("data-section-id") ?? null,
        runs: metric.runs,
        held: metric.held,
        avgCost: Number(metric.avgCost.toFixed(3)),
      })),
    }),
    /** For the tests: the rules, and the gate's state. */
    pure: { canvasBytes, letGo, CONTEXT_BUDGET, lowEnd, frameDue, outOfView, holdable, loopSection, priorityOf, markOf, loopPriority, pickSlow, heldOffset, reportedDpr, lateScore, heapPressure, pageCaller, endless, toldOf, LATE_AT, FRAME_MS, BURST_MS, PAUSED_FRAME_MS, HOLD_AFTER_MS, INTRO_MS },
    state: () => ({
      struggling,
      paused,
      frozen,
      held: held.size,
      heldSections: [...outSections.keys()].filter(sectionHeld),
      slow: slow !== null,
      slowSection: slow?.section ?? null,
      memoryPressure,
    }),
  };
})();
