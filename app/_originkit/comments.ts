// OriginKit Builder's comments on this page while it runs in the builder's preview (`next dev` only; bridge.tsx starts
// it). The builder sends the page's pins ("comment-pins"): each on a section (data-section-id) at fractions of its box,
// or on the page itself; this draws them in a layer of their own over the page, which never touches the page's markup or
// styles, and keeps them on their spots as the page scrolls, resizes and changes. In comment mode the element under the
// pointer is outlined and a click comments on it, its pin where it was pressed; a drag draws a dashed area and takes
// every element it touches, its pin on the area's top-left corner ("comment-place": `picks` the elements, `fw` and `fh`
// for an area); a pin pressed opens its thread ("comment-open"); the open one's spot is reported as it moves
// ("comment-spot"). What the open comment (and the new one) is about is outlined, and brought into view as it opens.
// The builder manages this file.

/** An area on a section (or the page, section null), as fractions of its box: its left, top, width and height. */
export interface PageArea {
  readonly fx: number;
  readonly fy: number;
  readonly fw: number;
  readonly fh: number;
}

export interface PinPick {
  readonly section: string;
  readonly path: string;
}

/** An element as "comment-place" names it: its section, its layer path there, its tag and its words. */
export interface PlacedPick extends PinPick {
  readonly tag: string;
  readonly text: string;
}

/** How comment mode takes elements: the bridge's own picking, so it takes what Select does. */
export interface Picking {
  readonly at: (target: Element | null) => Element | null;
  readonly within: (area: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }) => ReadonlyArray<Element>;
  readonly brief: (element: Element) => PlacedPick | undefined;
}

export interface PagePin {
  readonly id: string;
  readonly section: string | null;
  readonly fx: number;
  readonly fy: number;
  /** The area it's about: drawn dashed while it's open. */
  readonly area?: PageArea;
  readonly label: string;
  readonly mark: string;
  readonly tone: "unread" | "read" | "resolved";
  /** The elements it's about (section, layer path), in the order picked: open, each is outlined. */
  readonly picks?: ReadonlyArray<PinPick>;
  /** Its pin is at fx, fy (where it was pressed, its area's corner), not on its first element. */
  readonly own?: boolean;
  /** The author's photo, drawn in place of `mark`. */
  readonly picture?: string;
}

export interface PinDraft {
  readonly section: string | null;
  readonly fx: number;
  readonly fy: number;
  readonly area?: PageArea;
  readonly picks?: ReadonlyArray<PinPick>;
  readonly own?: boolean;
}

type Post = (message: Record<string, unknown>) => void;
/** The element a layer path names under its section (the bridge's `layerElement`), or null once the page changed. */
type Find = (section: string, path: string) => Element | null;

// The builder's chrome colours for pins, spelled out: this page has its own theme, which the pins must never take
// (the builder's DESIGN.md "Comments": comment-surface, comment-pin, shadow-comment-pin).
const SURFACE = "#29292b";
// comment-pin, the comment orange: a hard one, to show on any page (the owner's call, 14 Dec 2026).
const ACCENT = "#ff5c00";
const FACE = { unread: "#4b4b55", read: "#3d3d40", resolved: "#3d3d40" } as const;
const DROP = "0 1px 3px rgba(0,0,0,.5),0 3px 7px rgba(0,0,0,.14),0 8px 16px -10px rgba(0,0,0,.04),inset 0 .5px 0 rgba(255,255,255,.14)";
const RING = `inset 0 0 0 2px ${ACCENT},${DROP}`;
const PIN = 36;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const sectionBox = (id: string): DOMRect | undefined => {
  const element = document.querySelector(`[data-section-id="${CSS.escape(id)}"]`);
  return element instanceof HTMLElement ? element.getBoundingClientRect() : undefined;
};

/** The box fractions are of, in the viewport now: its section's, or the whole page's (scrolled). */
const frameOf = (section: string | null): { left: number; top: number; width: number; height: number } | undefined => {
  if (section === null) {
    const root = document.documentElement;
    return { left: 0, top: -window.scrollY, width: root.clientWidth, height: root.scrollHeight };
  }
  const box = sectionBox(section);
  return box === undefined || box.height === 0 ? undefined : box;
};

/** An area in the viewport now, or undefined when its section isn't on the page. */
const areaBox = (section: string | null, area: PageArea) => {
  const box = frameOf(section);
  if (box === undefined) return undefined;
  return { left: box.left + area.fx * box.width, top: box.top + area.fy * box.height, width: area.fw * box.width, height: area.fh * box.height };
};

/** The section holding a viewport point (the comments' layer takes no pointer, so it's the page's). */
const sectionAt = (x: number, y: number): HTMLElement | null => {
  const under = document.elementFromPoint(x, y);
  const section = under instanceof Element ? under.closest("[data-section-id]") : null;
  return section instanceof HTMLElement ? section : null;
};

/** A drag shorter than this is a click: a comment on the element under it. */
const DRAG = 4;
/** The most elements a comment is about (the builder's COMMENT_PICKS_MAX). */
const MAX_PICKS = 20;
/** How long an opened comment is kept in view against the builder's own scroll to its section, and how long the page is still first. */
const BRING_MS = 2000;
const STILL_MS = 160;

/** Where a pin is in the viewport now: its own spot, or its first element's top right; undefined when its section isn't on the page. */
const spotOf = (pin: PinDraft, find: Find): { x: number; y: number } | undefined => {
  const first = pin.own === true ? undefined : pin.picks?.[0];
  const element = first === undefined ? null : find(first.section, first.path);
  if (element !== null) {
    const box = element.getBoundingClientRect();
    if (box.width > 0 || box.height > 0) return { x: box.right, y: box.top };
  }
  if (pin.section === null) {
    const root = document.documentElement;
    return { x: pin.fx * root.clientWidth, y: pin.fy * root.scrollHeight - window.scrollY };
  }
  const box = sectionBox(pin.section);
  if (box === undefined || box.height === 0) return undefined;
  return { x: box.left + pin.fx * box.width, y: box.top + pin.fy * box.height };
};

/** A box laid over an element as it is now; hidden with none, or one that shows nothing. */
const cover = (box: HTMLElement, element: Element | null | undefined) => {
  const rect = element?.getBoundingClientRect();
  if (rect === undefined || (rect.width === 0 && rect.height === 0)) {
    box.style.display = "none";
    return;
  }
  Object.assign(box.style, { display: "block", width: `${rect.width}px`, height: `${rect.height}px`, transform: `translate(${rect.left}px, ${rect.top}px)` });
};

const areaOfRect = (rect: { left: number; top: number; width: number; height: number }) => ({ left: rect.left, top: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height });

export function startComments(post: Post, find: Find, picking: Picking) {
  let pins: ReadonlyArray<PagePin> = [];
  let mode = false;
  let open: string | null = null;
  let draft: PinDraft | null = null;
  let lastSpot = "";
  let frame = 0;

  const layer = document.createElement("div");
  layer.setAttribute("data-originkit-comments", "");
  // Over everything the page draws; the layer itself takes no pointer, its pins do.
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483646;contain:strict;";
  // Comment mode takes the page's presses, never its wheel: a layer over the page would stop the browser's own scrolling
  // (and a page's inner scrollers) and made scrolling lag (14 Dec 2026). So no cover: presses, clicks and the rest are
  // taken from the window as they start (capture), and the page shows a crosshair, pins their pointer.
  const look = document.createElement("style");
  look.textContent = [
    "html[data-originkit-commenting],html[data-originkit-commenting] *{cursor:crosshair!important}",
    "html[data-originkit-commenting] [data-originkit-comments] button{cursor:pointer!important}",
    "html[data-originkit-drawing] *{user-select:none!important}",
  ].join("");
  document.head.append(look);
  // What the open comment is about, outlined (under the pins).
  const outlines = document.createElement("div");
  outlines.style.cssText = "position:absolute;inset:0;pointer-events:none;";
  layer.append(outlines);
  document.body.append(layer);

  // The area being drawn: dashed in the accent, a faint wash inside (the same look an open comment's area has).
  // 2px, with a faint dark line either side, so it shows on a page of any colour (red, orange, black).
  const areaStyle = `position:absolute;left:0;top:0;box-sizing:border-box;border:2px dashed ${ACCENT};background:${ACCENT}1a;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.28),inset 0 0 0 1px rgba(0,0,0,.28);pointer-events:none;`;
  const drawing = document.createElement("div");
  drawing.style.cssText = `${areaStyle}display:none;`;
  layer.append(drawing);
  // What a press would take: the element under the pointer, or while an area is drawn each one it touches.
  const marks: Array<HTMLElement> = [];
  let caught: ReadonlyArray<Element> = [];
  const pickStyle = `position:absolute;left:0;top:0;box-sizing:border-box;border:2px solid ${ACCENT};border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.28);pointer-events:none;will-change:transform;`;
  const showCaught = () => {
    while (marks.length < caught.length) {
      const box = document.createElement("div");
      box.style.cssText = `${pickStyle}display:none;`;
      marks.push(box);
      outlines.append(box);
    }
    marks.forEach((box, index) => cover(box, caught[index]));
  };
  let from: { readonly x: number; readonly y: number; readonly id: number } | null = null;
  const rectOf = (x: number, y: number) => {
    const start = from!;
    return { left: Math.min(start.x, x), top: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) };
  };

  /** A press of the page's own while comment mode is on (a pin takes its own). */
  const ours = (event: Event) => mode && !(event.target instanceof Element && event.target.closest("[data-originkit-comments]") !== null);
  const onDown = (event: PointerEvent) => {
    if (!ours(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0) return;
    from = { x: event.clientX, y: event.clientY, id: event.pointerId };
    // The drag follows the pointer past the page's edge.
    document.documentElement.setPointerCapture(event.pointerId);
    document.documentElement.setAttribute("data-originkit-drawing", "");
  };
  const onMove = (event: PointerEvent) => {
    if (from === null) {
      // Over the page: the element a click would comment on. Over a pin, none.
      const element = ours(event) && event.target instanceof Element ? picking.at(event.target) : null;
      if (element !== (caught[0] ?? null)) {
        caught = element === null ? [] : [element];
        showCaught();
      }
      return;
    }
    if (event.pointerId !== from.id) return;
    event.preventDefault();
    const rect = rectOf(event.clientX, event.clientY);
    if (rect.width < DRAG && rect.height < DRAG) return;
    caught = picking.within(areaOfRect(rect)).slice(0, MAX_PICKS);
    showCaught();
    Object.assign(drawing.style, { display: "block", width: `${rect.width}px`, height: `${rect.height}px`, transform: `translate(${rect.left}px, ${rect.top}px)` });
  };
  // The pointer leaves the page (onto the builder): nothing under it.
  const onOut = (event: PointerEvent) => {
    if (from !== null || event.relatedTarget !== null || caught.length === 0) return;
    caught = [];
    showCaught();
  };
  const finish = (event: PointerEvent, cancelled: boolean) => {
    if (from === null || event.pointerId !== from.id) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = rectOf(event.clientX, event.clientY);
    from = null;
    document.documentElement.removeAttribute("data-originkit-drawing");
    drawing.style.display = "none";
    caught = [];
    showCaught();
    if (cancelled) return;
    const dragged = rect.width >= DRAG || rect.height >= DRAG;
    // What it's about: every element the area touches, or the one pressed.
    const pressed = dragged ? null : picking.at(document.elementFromPoint(event.clientX, event.clientY));
    const elements = dragged ? picking.within(areaOfRect(rect)) : pressed === null ? [] : [pressed];
    const picks = elements.flatMap((each) => picking.brief(each) ?? []).slice(0, MAX_PICKS);
    // A point: where it was pressed. An area: on the section holding its top-left corner when the area stays inside
    // it, else on the page as a whole.
    const at = dragged ? { x: rect.left, y: rect.top } : { x: event.clientX, y: event.clientY };
    const element = sectionAt(at.x + 1, at.y + 1);
    let section: string | null = element?.dataset.sectionId ?? null;
    let box = section === null ? undefined : frameOf(section);
    if (dragged && box !== undefined && (rect.left + rect.width > box.left + box.width + 1 || rect.top + rect.height > box.top + box.height + 1)) {
      section = null;
      box = undefined;
    }
    const basis = box ?? frameOf(null)!;
    const fx = clamp01((at.x - basis.left) / Math.max(1, basis.width));
    const fy = clamp01((at.y - basis.top) / Math.max(1, basis.height));
    post({
      type: "comment-place",
      section,
      fx,
      fy,
      ...(picks.length === 0 ? {} : { picks }),
      ...(dragged ? { fw: Math.min(1 - fx, rect.width / Math.max(1, basis.width)), fh: Math.min(1 - fy, rect.height / Math.max(1, basis.height)) } : {}),
      x: at.x,
      y: at.y,
    });
  };
  const onUp = (event: PointerEvent) => finish(event, false);
  const onCancel = (event: PointerEvent) => finish(event, true);
  // What a press goes on to fire (a link's click, a menu's mousedown, focus, a drag of a picture) never reaches the page.
  const swallow = (event: Event) => {
    if (!ours(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const SWALLOWED = ["mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "dragstart"] as const;
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerout", onOut, true);
  window.addEventListener("pointerup", onUp, true);
  window.addEventListener("pointercancel", onCancel, true);
  for (const type of SWALLOWED) window.addEventListener(type, swallow, { capture: true, passive: false });

  const pinElement = (pin: PagePin | null): HTMLElement => {
    const element = document.createElement(pin === null ? "div" : "button");
    element.style.cssText = [
      "position:absolute",
      "left:0",
      "top:0",
      `width:${PIN}px`,
      `height:${PIN}px`,
      "box-sizing:border-box",
      "padding:6px",
      "border-radius:999px 999px 999px 0",
      `background:${pin === null ? ACCENT : SURFACE}`,
      "display:flex",
      "align-items:center",
      "justify-content:center",
      `box-shadow:${pin === null ? RING : DROP}`,
      "pointer-events:auto",
      "cursor:pointer",
      "border:0",
      "transition:transform 150ms cubic-bezier(0.22,1,0.36,1),box-shadow 150ms",
      "will-change:transform",
    ].join(";");
    if (pin === null) {
      element.style.pointerEvents = "none";
      return element;
    }
    // The author's initial in a 24px face, as the builder's pins have it; unread, the accent's dot at the top right.
    const face = document.createElement("span");
    face.style.cssText = `width:24px;height:24px;border-radius:999px;display:flex;align-items:center;justify-content:center;background:${FACE[pin.tone]};color:#fff;font:500 11px/1 Inter,ui-sans-serif,system-ui,sans-serif;${pin.tone === "resolved" ? "opacity:.55;" : ""}`;
    if (typeof pin.picture === "string" && pin.picture.startsWith("https://")) {
      const photo = document.createElement("img");
      photo.src = pin.picture;
      photo.alt = "";
      photo.referrerPolicy = "no-referrer";
      photo.style.cssText = "width:100%;height:100%;border-radius:999px;object-fit:cover;display:block;";
      // A photo that won't load leaves the initial.
      photo.addEventListener("error", () => photo.replaceWith(document.createTextNode(pin.mark)));
      face.append(photo);
    } else face.textContent = pin.mark;
    element.append(face);
    if (pin.tone === "unread") {
      const dot = document.createElement("span");
      dot.style.cssText = `position:absolute;top:0;right:0;width:8px;height:8px;border-radius:999px;background:${ACCENT};box-shadow:0 0 0 2px ${SURFACE};`;
      element.append(dot);
    }
    element.setAttribute("aria-label", pin.label);
    element.setAttribute("data-comment-pin", pin.id);
    element.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    element.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const box = element.getBoundingClientRect();
      post({ type: "comment-open", id: pin.id, x: box.right, y: box.top });
    });
    return element;
  };

  let drawn: Array<{ readonly pin: PagePin | null; readonly element: HTMLElement }> = [];
  const build = () => {
    for (const each of drawn) each.element.remove();
    drawn = pins.map((pin) => ({ pin, element: pinElement(pin) }));
    if (draft !== null) drawn.push({ pin: null, element: pinElement(null) });
    for (const each of drawn) layer.append(each.element);
    if (mode) document.documentElement.setAttribute("data-originkit-commenting", "");
    else document.documentElement.removeAttribute("data-originkit-commenting");
    place();
  };

  // The open comment's area and the new one's, dashed round what they're about.
  const areas = [document.createElement("div"), document.createElement("div")];
  for (const each of areas) {
    each.style.cssText = `${areaStyle}display:none;will-change:transform;`;
    outlines.append(each);
  }
  const showAreas = () => {
    const openPin = pins.find((each) => each.id === open);
    const shown = [openPin?.area === undefined ? undefined : { section: openPin.section, area: openPin.area }, draft?.area === undefined ? undefined : { section: draft.section, area: draft.area }];
    shown.forEach((each, index) => {
      const element = areas[index]!;
      const rect = each === undefined ? undefined : areaBox(each.section, each.area);
      if (rect === undefined) {
        element.style.display = "none";
        return;
      }
      Object.assign(element.style, { display: "block", width: `${rect.width}px`, height: `${rect.height}px`, transform: `translate(${rect.left}px, ${rect.top}px)` });
    });
  };

  // The elements of the comment being written, else the open one's. One alone has a faint wash; several without an area
  // are numbered in the order picked.
  let outlined: { readonly key: string; readonly boxes: ReadonlyArray<{ readonly box: HTMLElement; readonly pick: PinPick }> } = { key: "", boxes: [] };
  const outline = () => {
    showAreas();
    showCaught();
    const about = draft ?? pins.find((each) => each.id === open);
    const picks = about?.picks ?? [];
    const numbered = picks.length > 1 && about?.area === undefined;
    const key = `${numbered} ${about?.area === undefined} ${picks.map((each) => `${each.section}/${each.path}`).join()}`;
    if (key !== outlined.key) {
      for (const each of outlined.boxes) each.box.remove();
      outlined = {
        key,
        boxes: picks.map((pick, index) => {
          const box = document.createElement("div");
          box.setAttribute("data-comment-about", "");
          box.style.cssText = `${pickStyle}${picks.length === 1 && about?.area === undefined ? `background:${ACCENT}1a;` : ""}`;
          if (numbered) {
            const badge = document.createElement("span");
            badge.textContent = String(index + 1);
            badge.style.cssText = `position:absolute;left:-9px;top:-9px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:999px;background:${ACCENT};color:#fff;font:600 11px/18px Inter,ui-sans-serif,system-ui,sans-serif;text-align:center;`;
            box.append(badge);
          }
          outlines.append(box);
          return { box, pick };
        }),
      };
    }
    for (const { box, pick } of outlined.boxes) cover(box, find(pick.section, pick.path));
  };

  // An opened comment comes into view: once the page is still (the builder scrolls to its section as well, and a page
  // just opened settles), and for a moment after, unless the person scrolls or presses first.
  let bringing: { readonly until: number; y: number; still: number } | null = null;
  const LETS_GO = ["wheel", "pointerdown", "keydown", "touchstart"] as const;
  const letGo = () => {
    bringing = null;
  };
  for (const type of LETS_GO) window.addEventListener(type, letGo, { capture: true, passive: true });
  /** What the open comment is about, in the viewport now: its area, its first element, else its pin's spot. */
  const openRect = (): { top: number; height: number } | undefined => {
    const pin = pins.find((each) => each.id === open);
    if (pin === undefined) return undefined;
    const area = pin.area === undefined ? undefined : areaBox(pin.section, pin.area);
    if (area !== undefined) return area;
    const first = pin.picks?.[0];
    const box = first === undefined ? undefined : find(first.section, first.path)?.getBoundingClientRect();
    if (box !== undefined && box.height > 0) return box;
    const spot = spotOf(pin, find);
    return spot === undefined ? undefined : { top: spot.y - PIN, height: PIN };
  };
  const bringOpen = () => {
    if (bringing === null) return;
    const now = performance.now();
    if (now > bringing.until) {
      bringing = null;
      return;
    }
    if (Math.abs(window.scrollY - bringing.y) > 1) {
      bringing.y = window.scrollY;
      bringing.still = now;
      return;
    }
    if (now - bringing.still < STILL_MS) return;
    const rect = openRect();
    if (rect === undefined) return;
    const seen = Math.min(rect.top + rect.height, window.innerHeight) - Math.max(rect.top, 0);
    if (seen >= Math.min(rect.height, window.innerHeight / 3) - 1) return;
    bringing.still = now;
    const over = Math.max(window.innerHeight * 0.15, (window.innerHeight - rect.height) / 2);
    window.scrollBy({ top: rect.top - over, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };

  const place = () => {
    outline();
    for (const { pin, element } of drawn) {
      const spot = spotOf(pin ?? draft!, find);
      if (spot === undefined) {
        element.style.display = "none";
        continue;
      }
      element.style.display = "flex";
      // The pin's tip (its bottom-left corner) on the spot.
      element.style.transform = `translate(${spot.x}px, ${spot.y - PIN}px)`;
      if (pin !== null) element.style.boxShadow = pin.id === open ? RING : DROP;
      element.style.transformOrigin = "0 100%";
    }
    // Where the card goes: the new comment's pin while there's one (id "draft", one started from a menu has no click to
    // say it), else the open pin's.
    const id = draft !== null ? "draft" : open;
    if (id !== null) {
      const pin = draft !== null ? draft : pins.find((each) => each.id === open);
      const spot = pin === undefined ? undefined : spotOf(pin, find);
      const key = spot === undefined ? `${id} none` : `${id} ${Math.round(spot.x)},${Math.round(spot.y)}`;
      if (key !== lastSpot) {
        lastSpot = key;
        post({ type: "comment-spot", id, spot: spot === undefined ? null : { x: spot.x + PIN, y: spot.y - PIN } });
      }
    }
  };

  // Each frame while there are pins (or comment mode, whose outline follows its element): sections move with the page's
  // own animations, lazy pictures and edits, which no one event says; the work is a few rects.
  const tick = () => {
    frame = 0;
    if (drawn.length === 0 && !mode) return;
    bringOpen();
    place();
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    if (frame === 0 && (drawn.length > 0 || mode)) frame = requestAnimationFrame(tick);
  };

  return {
    set(next: { readonly pins: ReadonlyArray<PagePin>; readonly mode: boolean; readonly open: string | null; readonly draft: PinDraft | null }) {
      pins = next.pins;
      mode = next.mode;
      if (!mode) caught = [];
      const opened = next.open !== open;
      if (opened) lastSpot = "";
      open = next.open;
      // A new comment out of sight (one started from a menu, on a section further down): its section comes into view.
      const started = draft === null && next.draft !== null ? next.draft : null;
      draft = next.draft;
      if (started?.section != null) {
        const box = sectionBox(started.section);
        if (box !== undefined && (box.bottom < 0 || box.top > window.innerHeight)) {
          document.querySelector(`[data-section-id="${CSS.escape(started.section)}"]`)?.scrollIntoView({ block: "center" });
        }
      }
      if (opened) bringing = open === null ? null : { until: performance.now() + BRING_MS, y: window.scrollY, still: performance.now() };
      build();
      run();
    },
    stop() {
      if (frame !== 0) cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerout", onOut, true);
      for (const type of LETS_GO) window.removeEventListener(type, letGo, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onCancel, true);
      for (const type of SWALLOWED) window.removeEventListener(type, swallow, true);
      document.documentElement.removeAttribute("data-originkit-commenting");
      document.documentElement.removeAttribute("data-originkit-drawing");
      look.remove();
      layer.remove();
    },
  };
}
