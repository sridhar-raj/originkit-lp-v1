// OriginKit Builder's motion gate. app/layout.tsx loads it before any of the page's own code (next/script
// beforeInteractive), in the builder's preview and on the published site alike. The builder manages this file.
//
// Heavy sections (WebGL shaders, particles, canvas loops, Three.js) draw every frame, on screen or not, and that heats a
// laptop and stutters the scroll. So here:
// - every requestAnimationFrame callback runs at most 60 times a second (a 120Hz screen would run a loop twice as often
//   for nothing);
// - a loop is told apart by its callback, and from its second run to its sixth the gate notes which canvas it draws on
//   and which elements it changes, and so which section ([data-section-id]) it belongs to;
// - ten times a second it looks at which sections are in view (out of view: more than a sixth of the viewport past its
//   top or bottom); an out-of-view section's loops are held (not called, nothing torn down) and resume as it comes back,
//   the time they were held taken out of the timestamp they're given, so they carry on where they were;
// - its endless CSS animations and playing muted videos pause with it;
// - a library piece's wrapper (app/originkit-live.tsx, [data-originkit-live]) narrows it to the piece: a loop drawing only
//   inside one is held while it says data-originkit-still (out of view, or reduced motion's still frame);
// - never held: a section with a fixed or sticky element, the section holding the focus, a loop touching more than one
//   section or anything outside them, a loop it couldn't place; printing resumes everything;
// - devicePixelRatio reads at most 1.5 (window.originkitRealDpr is the real one); once frames keep arriving late it
//   reads 1, and the costliest loop it placed runs at half rate (30fps); a device with two cores or fewer, 2GB or less,
//   or Save-Data on starts that way;
// - a section's own code can ask instead of being guessed at: originkitMotion.watch(element, ({ active, quality }) => …)
//   calls back at once and on each change: active false while its section is held or the builder pauses (stop timers,
//   workers, loops across sections; create a WebGL context only once it's first true), quality "low" once struggling
//   (draw less);
// - in the builder's preview, the builder's "motion-pause" (Pause animations, or no one watching) wins: the page's loops
//   stop at once (the loops it placed, endless animations, playing videos, the page's setInterval timers), and two seconds
//   later everything else freezes too: no frames at all, performance.now() and every frame's timestamp stand still, every
//   animation and transition pauses and the page's setTimeout callbacks wait. Play takes up exactly where it stopped (only
//   what was paused here plays again; what the page had paused itself stays so). While paused, the page coming into
//   use (a scroll, a press, a key, the pointer over something new, a section's elements changing: Claude's edits, a
//   section arriving) lets one-off motion play for two seconds again (entrances, hovers, smooth scrolling), never the
//   loops. The page's timers are told apart from Next's by who set them (the call's stack), and only in a frame;
// - a frame on the builder's Canvas (its address has ?originkit-motion=paused) starts paused before any of the page's
//   code runs, and holds: first it plays in, everything at full speed (its entrances, its loops: a particle sphere
//   drawn, a headline's letters landed) until INTRO_MS after the page has loaded, so an unselected frame rests on how
//   it looks, not on its first frame; then it freezes as a pause does, until the builder lets it play. A pause that
//   starts later (a frame let go) runs a frame a second at most for its first seconds, then freezes; an endless
//   animation or a video starting while frozen is paused as it starts, so nothing on an unselected frame moves.
// ponytail: Date.now(), document.timeline, events' timeStamp and workers' timers aren't frozen (GSAP times itself with
//   Date.now but skips a long gap, so it resumes in place); a placed loop timing itself with performance.now() jumps by
//   the two seconds one-off motion played after the pause; a page reading matchMedia's resolution sees the real density.
(() => {
  if (window.originkitMotion) return;

  const FRAME_MS = 1000 / 60;
  // How long one-off motion plays on after a pause starts, or after the paused page comes into use.
  const BURST_MS = 2000;
  // A held pause (a Canvas frame's): a frame a second at most for this long, then frozen.
  const PAUSED_FRAME_MS = 1000;
  const HOLD_AFTER_MS = 2500;
  // A Canvas frame's first look: it plays in for this long after its page has loaded, then holds. At most
  // INTRO_LIMIT_MS from the start, for a page that never says it has loaded.
  const INTRO_MS = 2500;
  const INTRO_LIMIT_MS = 15000;
  // The address that starts a page paused and holding (the builder's Canvas frames).
  const START_PAUSED = (() => {
    try {
      return new URLSearchParams(window.location?.search ?? "").get("originkit-motion") === "paused";
    } catch {
      return false;
    }
  })();
  // A frame this close to due counts as due (small enough that a display over about 80Hz still skips every other one).
  const JITTER_MS = 4;
  // The gate's ids start above the browser's, so a cancel of a frame asked for before the gate still reaches it.
  const FIRST_ID = 1000000;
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
  const SECTION = "[data-section-id]";
  // A library piece's own wrapper (app/originkit-live.tsx): a loop drawing only inside one is held while it says
  // data-originkit-still (out of view, or reduced motion's still frame), whatever its section does.
  const LIVE = "[data-originkit-live]";
  const LOW_CORES = 2;
  const LOW_MEMORY_GB = 2;

  /** When a frame at `now` may run, the last having run at `last`: the time to count the next one from, or null. */
  const frameDue = (now, last, every) => {
    const since = now - last;
    if (since < every - JITTER_MS) return null;
    return since >= every * 2 ? now : Math.min(last + every, now);
  };
  /** A section whose box is more than a sixth of the viewport past its top or bottom. */
  const outOfView = (top, bottom, height) => bottom < -height * MARGIN || top > height * (1 + MARGIN);
  /** Whether an out-of-view section may be held: never with a fixed or sticky element in it, or the focus. */
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const holdable = ({ out, pinned, focused }) => out && !pinned && !focused;
  /** The one section a loop touched ("" is outside every section), else null: it's never held. */
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const loopSection = (sections) => (sections.size === 1 && !sections.has("") ? [...sections][0] : null);
  /** The time a loop has been held, all told, once it resumes. */
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const heldOffset = (offset, heldAt, resumedAt) => offset + Math.max(0, resumedAt - heldAt);
  const reportedDpr = (real, late) => (late ? 1 : Math.min(real, DPR_CAP));
  /** A device that starts as struggling: few cores, little memory, or Save-Data (0 is a browser that doesn't say). */
  // ponytail: a guess from what browsers report; the late-frame signal still catches the rest.
  const lowEnd = ({ hardwareConcurrency: cores = 0, deviceMemory: memory = 0, connection }) =>
    (cores > 0 && cores <= LOW_CORES) || (memory > 0 && memory <= LOW_MEMORY_GB) || connection?.saveData === true;
  /** How many of the recent frames came late, as a running share, after one more `interval`. */
  const lateScore = (score, interval) =>
    interval > STALL_MS ? score : score * 0.95 + (interval > LATE_MS ? 0.05 : 0);
  /** An animation that goes on and on: endless, or more than a minute of it. */
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const endless = (timing) =>
    timing.iterations === Infinity || (typeof timing.duration === "number" && timing.duration * timing.iterations > 60_000);

  /** Whether a timer set from `caller` (a stack line) is the page's own: anything but Next, React and this gate. */
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const pageCaller = (caller) =>
    caller !== undefined && !/next[_/]dist|turbopack|react-dom|react-server-dom|scheduler|originkit-motion\.js/.test(caller);

  const nativeRequest = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const nativeTimers = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };
  const realNow = performance.now.bind(performance);
  const started = realNow();
  let callbacks = new Map();
  // The piece wrappers the loop being placed touches (with `touched`).
  let touchedLives = null;
  /** A loop drawing only inside a piece wrapper that's still. */
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const still = (loop) => loop?.live != null && loop.live.isConnected && loop.live.hasAttribute("data-originkit-still");
  // Callbacks of loops whose section is out of view, by id.
  const held = new Map();
  // Each callback's loop: { runs, sections (while placing it), section (undefined until placed), cost, heldAt, offset }.
  const loops = new WeakMap();
  let nextId = FIRST_ID;
  let last = -Infinity;
  let lastRun = -Infinity;
  let frame = 0;
  let ticks = 0;
  // The builder's pause; frozen: paused, and no one-off motion playing (until playUntil, in real time).
  let paused = START_PAUSED;
  // Holding (a Canvas frame's pause): its one-off motion runs a frame a second at most, for HOLD_AFTER_MS.
  let hold = START_PAUSED;
  let frozen = false;
  let playUntil = START_PAUSED ? started + HOLD_AFTER_MS : -Infinity;
  // Until when a Canvas frame plays in (Infinity: until its page has loaded, then INTRO_MS more).
  let introUntil = START_PAUSED ? Infinity : -Infinity;
  const introducing = () => realNow() < introUntil;
  let burstEnd;
  // The page's clock: the real one less the time it has been frozen.
  let frozenAt;
  let frozenFor = 0;
  const pageNow = () => (frozenAt ?? realNow()) - frozenFor;
  let printing = false;
  let late = 0;
  let struggling = typeof navigator === "undefined" ? false : lowEnd(navigator);
  let slow = null;
  let heldSections = new Set();
  // While a callback is being placed: the sections of what it draws on or changes.
  let touched = null;

  const loopOf = (fn) => {
    let loop = loops.get(fn);
    if (loop === undefined) {
      loop = { runs: 0, sections: new Set(), section: undefined, lives: new Set(), live: null, cost: 0, heldAt: undefined, offset: 0 };
      loops.set(fn, loop);
    }
    return loop;
  };
  const note = (node) => {
    const element = node instanceof Element ? node : (node?.parentElement ?? null);
    if (element === null || !element.isConnected) return;
    touched.add(element.closest(SECTION)?.getAttribute("data-section-id") ?? "");
    touchedLives?.add(element.closest(LIVE));
  };
  // A canvas a loop draws on: each draw call says so while a loop is being placed (one check otherwise).
  const watchDraws = (proto, names) => {
    if (proto === undefined) return;
    for (const name of names) {
      const draw = proto[name];
      if (typeof draw !== "function") continue;
      proto[name] = function () {
        if (touched !== null) note(this.canvas);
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
  // The elements a loop changes, read back right after its run.
  const changes = typeof MutationObserver === "undefined" ? null : new MutationObserver(() => {});

  const run = (fn, now) => {
    const loop = loopOf(fn);
    loop.runs += 1;
    const placing = loop.section === undefined && loop.runs >= ATTRIBUTE_FROM;
    if (placing) {
      touched = loop.sections;
      touchedLives = loop.lives;
      changes?.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    }
    const start = realNow();
    try {
      fn(now - loop.offset);
    } catch (error) {
      reportError(error);
    }
    loop.cost = loop.cost * 0.9 + (realNow() - start) * 0.1;
    if (placing) {
      for (const record of changes?.takeRecords() ?? []) note(record.target);
      changes?.disconnect();
      touched = null;
      touchedLives = null;
      if (loop.runs >= ATTRIBUTE_FROM + ATTRIBUTE_RUNS - 1) {
        loop.section = loopSection(loop.sections);
        loop.sections = null;
        // The one piece wrapper it drew in, else none (it touched more, or something outside every wrapper).
        loop.live = loop.lives.size === 1 && !loop.lives.has(null) ? [...loop.lives][0] : null;
        loop.lives = null;
      }
    }
  };

  const schedule = () => {
    if (frame !== 0 || frozen || callbacks.size === 0) return;
    frame = nativeRequest(tick);
  };
  const tick = (now) => {
    frame = 0;
    // Frozen, nothing runs and no frame is asked for: the page draws nothing until it thaws.
    if (frozen) return;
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
      if ((loop?.section && (holding() || heldSections.has(loop.section))) || still(loop)) {
        held.set(id, fn);
        loop.heldAt ??= at;
      } else if (loop !== undefined && loop === slow && ticks % 2 === 1) callbacks.set(id, fn);
      else run(fn, at);
    }
    schedule();
  };

  // A section's fixed or sticky element stays on screen when the section doesn't: read once per section element.
  const pinnedSections = new WeakMap();
  const isPinned = (section) => {
    let pinned = pinnedSections.get(section);
    if (pinned === undefined) {
      pinned = [section, ...section.querySelectorAll("*")].some((element) =>
        /^(fixed|sticky)$/.test(getComputedStyle(element).position),
      );
      pinnedSections.set(section, pinned);
    }
    return pinned;
  };
  // The builder pausing (printing always plays).
  const holding = () => paused && !printing && !introducing();
  const inHeldSection = (element) => {
    const section = element?.closest?.(SECTION);
    return section != null && heldSections.has(section.getAttribute("data-section-id"));
  };
  // Endless animations and playing videos: paused while held (videos only muted ones) or while the builder pauses; every
  // animation and transition too while frozen; and played again after (only those paused here).
  const stopped = new WeakSet();
  const reconcile = () => {
    const all = holding();
    for (const animation of document.getAnimations()) {
      const target = animation.effect?.target ?? null;
      if (target?.closest?.("[data-originkit-overlay]")) continue;
      const timing = animation.effect?.getTiming();
      const goesOn = timing !== undefined && endless(timing);
      const stop = frozen || (goesOn && (all || inHeldSection(target)));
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
  // Sections' code watching the gate (watch below): each told on a change, and only when its own answer changed.
  const watchers = new Set();
  let told = "";
  const tell = () => {
    const key = `${paused}|${printing}|${struggling}|${[...heldSections].join(",")}`;
    if (key === told) return;
    told = key;
    for (const watcher of watchers) watcher();
  };
  const check = () => {
    if (document.hidden) return;
    const height = window.innerHeight;
    const next = new Set();
    if (!printing) {
      for (const section of document.querySelectorAll(SECTION)) {
        const { top, bottom } = section.getBoundingClientRect();
        const out = outOfView(top, bottom, height);
        if (holdable({ out, pinned: out && isPinned(section), focused: out && section.contains(document.activeElement) })) {
          next.add(section.getAttribute("data-section-id"));
        }
      }
    }
    heldSections = next;
    // Back in view (and the builder playing): they run again on the next frame, the time held taken out of what they're
    // told.
    const now = pageNow();
    for (const [id, fn] of held) {
      const loop = loops.get(fn);
      if (holding() || heldSections.has(loop.section) || still(loop)) continue;
      held.delete(id);
      if (loop.heldAt !== undefined) loop.offset = heldOffset(loop.offset, loop.heldAt, now);
      loop.heldAt = undefined;
      callbacks.set(id, fn);
    }
    schedule();
    reconcile();
    tell();
    slow = null;
    if (struggling) {
      for (const fn of callbacks.values()) {
        const loop = loops.get(fn);
        if (loop?.section && (slow === null || loop.cost > slow.cost)) slow = loop;
      }
    }
  };
  nativeTimers.setInterval(check, CHECK_MS);
  // While paused, an endless animation (CSS's, or one a script starts) or a video starting is paused as it starts, not
  // at the next look: once, after whatever started it, before the frame is drawn.
  let reconciling = false;
  const reconcileSoon = () => {
    if (!paused || reconciling) return;
    reconciling = true;
    queueMicrotask(() => {
      reconciling = false;
      reconcile();
    });
  };
  document.addEventListener?.("animationstart", reconcileSoon, true);
  document.addEventListener?.("play", reconcileSoon, true);
  document.addEventListener?.("DOMContentLoaded", reconcileSoon);
  const nativeAnimate = window.Element?.prototype?.animate;
  if (typeof nativeAnimate === "function") {
    window.Element.prototype.animate = function () {
      const animation = nativeAnimate.apply(this, arguments);
      reconcileSoon();
      return animation;
    };
  }
  window.addEventListener("beforeprint", () => {
    printing = true;
    settle();
    check();
  });
  window.addEventListener("afterprint", () => {
    printing = false;
    settle();
    check();
  });

  // The page's own timers (set from its code, not Next's), only in a frame (the builder's preview): its setInterval
  // callbacks are skipped while the builder pauses, its setTimeout callbacks wait while frozen and run as it thaws.
  const waiting = new Map();
  // Inside one of the page's timer callbacks: whatever it sets is the page's too (no stack needed).
  let inPage = 0;
  const pageTimer = (native, interval) =>
    function (fn, ms, ...rest) {
      if (typeof fn !== "function" || (inPage === 0 && !pageCaller(new Error().stack?.split("\n")[2]))) {
        return native(fn, ms, ...rest);
      }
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
      const id = native(() => {
        if (interval ? !holding() : !frozen) call();
        else if (!interval) waiting.set(id, call);
      }, ms);
      return id;
    };
  const clearPageTimer = (native) => (id) => {
    waiting.delete(id);
    native(id);
  };
  if (window.top != null && window.top !== window) {
    window.setTimeout = pageTimer(nativeTimers.setTimeout, false);
    window.setInterval = pageTimer(nativeTimers.setInterval, true);
    window.clearTimeout = clearPageTimer(nativeTimers.clearTimeout);
    window.clearInterval = clearPageTimer(nativeTimers.clearInterval);
  }

  // Frozen or not, from the pause and the time one-off motion may still play; on thawing, the waiting timers run.
  const settle = () => {
    nativeTimers.clearTimeout(burstEnd);
    const left = playUntil - realNow();
    if (holding() && left > 0) burstEnd = nativeTimers.setTimeout(settle, left);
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
  // A Canvas frame's intro ends INTRO_MS after its page has loaded (or at INTRO_LIMIT_MS): then it holds and freezes.
  if (START_PAUSED) {
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      introUntil = -Infinity;
      playUntil = -Infinity;
      settle();
      check();
      reconcile();
      schedule();
    };
    const loaded = () => {
      introUntil = Math.min(realNow() + INTRO_MS, started + INTRO_LIMIT_MS);
      nativeTimers.setTimeout(end, Math.max(0, introUntil - realNow()));
    };
    nativeTimers.setTimeout(end, INTRO_LIMIT_MS);
    if (document.readyState === "complete") loaded();
    else window.addEventListener("load", loaded, { once: true });
  }
  /** One-off motion plays on for a moment: as a pause starts, and as the paused page comes into use. */
  const playOn = () => {
    if (!holding()) return;
    playUntil = realNow() + (hold ? HOLD_AFTER_MS : BURST_MS);
    settle();
  };
  for (const type of ["pointerdown", "pointerover", "wheel", "keydown", "touchstart", "scroll"]) {
    window.addEventListener(type, playOn, { capture: true, passive: true });
  }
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
  try {
    Object.defineProperty(performance, "now", { value: pageNow, configurable: true, writable: true });
  } catch {
    // A browser that won't let it be redefined keeps its own clock: a frozen page's loops then jump as they resume.
  }
  // A Canvas frame starts paused: its first seconds timed from now, its sections' changes watched as a pause's are.
  if (START_PAUSED) {
    arrivals?.observe(document, { childList: true, subtree: true });
    settle();
  }

  window.requestAnimationFrame = (fn) => {
    const id = nextId++;
    callbacks.set(id, fn);
    schedule();
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (!callbacks.delete(id) && !held.delete(id)) nativeCancel(id);
  };

  const dpr =
    Object.getOwnPropertyDescriptor(window, "devicePixelRatio") ??
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window), "devicePixelRatio");
  const realDpr = () => (dpr?.get ? dpr.get.call(window) : (dpr?.value ?? 1));
  try {
    Object.defineProperty(window, "originkitRealDpr", { get: realDpr, configurable: true });
    Object.defineProperty(window, "devicePixelRatio", {
      get: () => reportedDpr(realDpr(), struggling),
      set() {},
      configurable: true,
    });
  } catch {
    // A browser that won't let it be redefined keeps its own.
  }

  window.originkitMotion = {
    /**
     * The builder's motion-pause: the page's loops held at once, everything frozen once one-off motion has played.
     * `canvasHold` (a Canvas frame's): that one-off motion runs a frame a second at most, for its first seconds.
     */
    setPaused: (next, canvasHold = false) => {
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
      schedule();
    },
    /** Whether the page's address asked for it to start paused (a Canvas frame): what the bridge goes back to. */
    startPaused: START_PAUSED,
    /** The browser's own frames and timers, for the builder's drawing and messages, which never wait on the gate. */
    native: { request: nativeRequest, cancel: nativeCancel, ...nativeTimers },
    /**
     * For a section's own code: `fn({ active, quality })` now and on each change, until the returned function is called.
     * active: its section isn't held and the builder isn't pausing; quality: "low" once the page struggles, else "high".
     */
    watch: (element, fn) => {
      let said = "";
      const watcher = () => {
        const active = printing || (!paused && !inHeldSection(element));
        const quality = struggling ? "low" : "high";
        if (`${active}|${quality}` === said) return;
        said = `${active}|${quality}`;
        try {
          fn({ active, quality });
        } catch (error) {
          reportError(error);
        }
      };
      watchers.add(watcher);
      // Looked at now, so a section mounting out of view is never told it's active first.
      check();
      watcher();
      return () => void watchers.delete(watcher);
    },
    /** For the tests: the rules, and the gate's state. */
    pure: { lowEnd, frameDue, outOfView, holdable, loopSection, heldOffset, reportedDpr, lateScore, pageCaller, endless, LATE_AT, FRAME_MS, BURST_MS, PAUSED_FRAME_MS, HOLD_AFTER_MS, INTRO_MS },
    state: () => ({ struggling, paused, frozen, held: held.size, heldSections: [...heldSections], slow: slow !== null }),
  };
})();
