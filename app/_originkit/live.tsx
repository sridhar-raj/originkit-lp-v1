"use client";
// A library piece that animates (WebGL, a canvas, a frame loop), as the builder installs it: components/originkit/live/
// <slug>.tsx is `live(Piece, { webgl })` around its file under ui/, and that's what a section imports (AGENTS.md
// "Preview heat"). On screen it's the piece itself, unchanged (its wrapper is display: contents). Around it:
// - a WebGL piece mounts once it's within a viewport of the screen, and then stays mounted, resting while it's out of
//   view: each mount makes a new WebGL context and compiles its shaders, so unmounting and mounting it again as the page
//   scrolls cost more than it saved (3 Dec 2026: 190 contexts on one page). Only past MAX_ALIVE WebGL pieces mounted at
//   once does one let go, the farthest, and only once it's more than two viewports away, so no piece goes and comes back
//   within one pass; it mounts again when it's near;
// - any piece out of view, or after its first frames under prefers-reduced-motion (its still frame), says
//   data-originkit-still, and the motion gate (public/originkit-motion.js) holds the loops that draw in it; a hidden tab
//   gets no frames at all. Another piece renders from the start, so its words are in the page's HTML.
// The builder manages this file.
import { type ComponentType, type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";

/**
 * WebGL pieces mounted at once before the farthest lets go: under the browser's own limit (about sixteen contexts, the
 * oldest dropped past it), with room for a build's own WebGL. A paused piece costs GPU memory, not frames; one let go
 * makes a new context when it comes back (with 4, a page of 10 made 9 more each pass down and up).
 */
export const MAX_ALIVE = 12;
/** How near a WebGL piece mounts: one viewport above or below the screen. */
const NEAR = "100% 0px";
/** How far (in viewports) a piece must be before it may let go of its context. */
const FAR_SCREENS = 2;
/** How far out of view a piece goes still: past a sixth of the viewport, as the gate holds a section. */
const IN_VIEW = "16% 0px";
/** Under reduced motion, how long a piece plays before it rests on its still frame. */
const FIRST_FRAMES_MS = 800;

interface Alive {
  readonly box: () => Element | null;
  readonly release: () => void;
}
// The WebGL pieces mounted now.
const alive = new Set<Alive>();

/** Distance from the viewport, 0 when on screen. */
const distance = (element: Element | null) => {
  if (element === null) return 0;
  const { top, bottom } = element.getBoundingClientRect();
  return bottom < 0 ? -bottom : top > window.innerHeight ? top - window.innerHeight : 0;
};

/** Past MAX_ALIVE, the farthest that's more than FAR_SCREENS away lets go (none that near: the page keeps them all). */
const makeRoom = () => {
  if (alive.size <= MAX_ALIVE) return;
  const far = [...alive]
    .map((each) => ({ each, away: distance(each.box()) }))
    .filter(({ away }) => away > window.innerHeight * FAR_SCREENS)
    .toSorted((a, b) => b.away - a.away)[0];
  far?.each.release();
};

/**
 * What stands in the wrapper with a box of its own, piece or placeholder: its first child that's displayed (a piece may
 * start with a <style>, which never intersects); none, and the piece simply plays.
 */
export const boxOf = (wrapper: Element | null, displayOf = (element: Element) => getComputedStyle(element).display): Element | null =>
  [...(wrapper?.children ?? [])].find((child) => !/^(none|contents)$/.test(displayOf(child))) ?? null;

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * `name`: the piece's slug (liveSource writes it), which the gate's per-piece metrics report it by; a wrapper written
 * before it has none, and the gate numbers it ("piece 1").
 */
export function live<P extends object>(Piece: ComponentType<P>, options: { readonly webgl: boolean; readonly name?: string }) {
  function Live(props: P) {
    const wrapper = useRef<HTMLSpanElement>(null);
    const [mounted, setMounted] = useState(!options.webgl);
    // The box it took when mounted, kept for its placeholder, so nothing below it moves.
    const [height, setHeight] = useState<number | undefined>(undefined);

    // Observed on whatever stands in the wrapper, piece or placeholder, again each time that changes.
    useEffect(() => {
      const element = wrapper.current;
      if (element === null) return;
      const target = boxOf(element);
      // Nothing with a box to watch: it plays as it would without the wrapper.
      if (target === null) {
        if (!mounted) setMounted(true);
        return;
      }
      const observers: Array<IntersectionObserver> = [];
      const watch = (margin: string, read: (entry: IntersectionObserverEntry) => void) => {
        const observer = new IntersectionObserver(([entry]) => entry !== undefined && read(entry), { rootMargin: margin });
        observer.observe(target);
        observers.push(observer);
      };
      // A WebGL piece not mounted yet (or let go): mounts when it's near.
      if (options.webgl && !mounted) watch(NEAR, (entry) => entry.isIntersecting && setMounted(true));
      watch(IN_VIEW, (entry) => {
        if (!prefersReducedMotion()) element.toggleAttribute("data-originkit-still", !entry.isIntersecting);
      });
      // Mounted: counted among the alive, and the farthest past the budget lets go.
      let self: Alive | undefined;
      if (options.webgl && mounted) {
        self = { box: () => boxOf(wrapper.current), release: () => setMounted(false) };
        alive.add(self);
        makeRoom();
      }
      return () => {
        for (const observer of observers) observer.disconnect();
        if (self !== undefined) alive.delete(self);
      };
    }, [mounted]);

    // Mounted: remember its height; under reduced motion, rest on a still frame after its first ones.
    useEffect(() => {
      const element = wrapper.current;
      if (!mounted || element === null) return;
      const box = boxOf(element);
      if (box !== null && getComputedStyle(box).position !== "absolute") setHeight(box.getBoundingClientRect().height || undefined);
      if (!prefersReducedMotion()) return;
      const timer = window.setTimeout(() => element.setAttribute("data-originkit-still", ""), FIRST_FRAMES_MS);
      return () => window.clearTimeout(timer);
    }, [mounted]);

    // Spans, so the wrapper is valid wherever the piece is (inside a <p> too). Not mounted (the server's render included),
    // the placeholder keeps the piece's own content: a hero's headline wrapped in it stays in the page's HTML.
    const { className, style, children } = props as { readonly className?: string; readonly style?: CSSProperties; readonly children?: ReactNode };
    return (
      <span ref={wrapper} data-originkit-live={options.name ?? ""} style={{ display: "contents" }}>
        {mounted ? (
          <Piece {...props} />
        ) : (
          <span
            {...(children == null ? { "aria-hidden": true } : {})}
            className={className}
            style={{ display: "block", ...style, ...(height === undefined ? {} : { minHeight: height }) }}
          >
            {children}
          </span>
        )}
      </span>
    );
  }
  Live.displayName = `live(${Piece.displayName ?? Piece.name ?? "Piece"})`;
  return Live;
}
