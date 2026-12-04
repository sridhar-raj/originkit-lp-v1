"use client";
// A library piece that animates (WebGL, a canvas, a frame loop), as the builder installs it: components/originkit/live/
// <slug>.tsx is `live(Piece, { webgl })` around its file under ui/, and that's what a section imports (AGENTS.md
// "Preview heat"). On screen it's the piece itself, unchanged (its wrapper is display: contents). Around it:
// - a WebGL piece mounts once it's within a viewport of the screen, and lets go of its context once it's more than two
//   away; off screen, at most MAX_WEBGL are mounted at once (one on screen always mounts), the others an empty box of
//   their size until they're nearer (each context costs, and browsers drop the oldest past about sixteen). The gap
//   between the two distances keeps a piece from mounting again and again: each mount compiles its shaders;
// - any of them, out of view or after its first frames under prefers-reduced-motion (its still frame), says
//   data-originkit-still, and the motion gate (public/originkit-motion.js) holds the loops that draw in it; a hidden tab
//   gets no frames at all. Another piece renders from the start, so its words are in the page's HTML.
// The builder manages this file.
import { type ComponentType, type CSSProperties, useEffect, useRef, useState } from "react";

/** WebGL pieces mounted at once off screen. */
export const MAX_WEBGL = 2;
/** How near a WebGL piece mounts, and how far it goes before it unmounts. */
const NEAR = "100% 0px";
const FAR = "200% 0px";
/** How far out of view a piece goes still: past a sixth of the viewport, as the gate holds a section. */
const IN_VIEW = "16% 0px";
/** Under reduced motion, how long a piece plays before it rests on its still frame. */
const FIRST_FRAMES_MS = 800;

// WebGL pieces mounted now, and those waiting for room.
let mountedWebgl = 0;
const waiting = new Set<() => void>();
const freed = () => {
  for (const wake of waiting) wake();
};

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export function live<P extends object>(Piece: ComponentType<P>, options: { readonly webgl: boolean }) {
  function Live(props: P) {
    const wrapper = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState(!options.webgl);
    // The box it took when mounted, kept for its placeholder, so nothing below it moves.
    const [height, setHeight] = useState<number | undefined>(undefined);
    const state = useRef({ near: false, far: true, inView: false, counted: false });

    // Observed on whatever stands in the wrapper, piece or placeholder, again each time that changes.
    useEffect(() => {
      const element = wrapper.current;
      const target = element?.firstElementChild;
      if (element === null || target == null) return;
      const now = state.current;
      const decide = () => {
        if (!options.webgl) return;
        if (now.counted && now.far) {
          now.counted = false;
          mountedWebgl -= 1;
          setMounted(false);
          freed();
        } else if (!now.counted && now.near && (now.inView || mountedWebgl < MAX_WEBGL)) {
          now.counted = true;
          mountedWebgl += 1;
          setMounted(true);
        }
      };
      const watch = (margin: string, read: (entry: IntersectionObserverEntry) => void) => {
        const observer = new IntersectionObserver(([entry]) => {
          if (entry !== undefined) read(entry);
          decide();
        }, { rootMargin: margin });
        observer.observe(target);
        return observer;
      };
      const observers = [
        watch(NEAR, (entry) => (now.near = entry.isIntersecting)),
        watch(FAR, (entry) => (now.far = !entry.isIntersecting)),
        watch(IN_VIEW, (entry) => {
          now.inView = entry.isIntersecting;
          if (!prefersReducedMotion()) element.toggleAttribute("data-originkit-still", !entry.isIntersecting);
        }),
      ];
      if (options.webgl) waiting.add(decide);
      return () => {
        for (const observer of observers) observer.disconnect();
        waiting.delete(decide);
      };
    }, [mounted]);

    // Gone from the page: its place freed.
    useEffect(
      () => () => {
        if (!state.current.counted) return;
        state.current.counted = false;
        mountedWebgl -= 1;
        freed();
      },
      [],
    );

    // Mounted: remember its height; under reduced motion, rest on a still frame after its first ones.
    useEffect(() => {
      const element = wrapper.current;
      if (!mounted || element === null) return;
      const box = element.firstElementChild;
      if (box !== null && getComputedStyle(box).position !== "absolute") setHeight(box.getBoundingClientRect().height || undefined);
      if (!prefersReducedMotion()) return;
      const timer = window.setTimeout(() => element.setAttribute("data-originkit-still", ""), FIRST_FRAMES_MS);
      return () => window.clearTimeout(timer);
    }, [mounted]);

    const { className, style } = props as { readonly className?: string; readonly style?: CSSProperties };
    return (
      <div ref={wrapper} data-originkit-live="" style={{ display: "contents" }}>
        {mounted ? (
          <Piece {...props} />
        ) : (
          <div aria-hidden="true" className={className} style={{ ...style, ...(height === undefined ? {} : { minHeight: height }) }} />
        )}
      </div>
    );
  }
  Live.displayName = `live(${Piece.displayName ?? Piece.name ?? "Piece"})`;
  return Live;
}
