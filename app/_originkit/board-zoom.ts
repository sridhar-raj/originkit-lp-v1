// OriginKit Builder's Canvas zoom, in a frame on the Canvas (`next dev` only). The builder manages this file.
//
// A selected frame's page takes the pointer, so a pinch (a trackpad's wheel with ctrlKey) or ⌘-scroll over it would
// zoom this page, not the board. Here it is the board's zoom, as it is over the board: passed on with where it was, in
// this page's viewport px, as { source: "originkit-site", type: "board-zoom", x, y, deltaY, deltaMode, pinch }, and never
// this page's own zoom. A plain scroll still scrolls the page.
//
// Started before any of the page's code (instrumentation-client.ts; an imported codebase's bridge, apps/server/bridge/
// page.ts, as it starts), so a page still loading or broken (Next's error page, where app/_originkit/bridge.tsx never
// runs) passes it on too: until 15 Dec 2026 the bridge did, and a pinch over such a page did nothing.

/** Whether this page is on the Canvas: a frame's page (its address's flag), or one a design is tried on (it plays, so it has none). */
const onCanvas = () =>
  window.parent !== window &&
  (new URLSearchParams(window.location.search).get("originkit-motion") === "paused" ||
    window.location.pathname.startsWith("/originkit-canvas/try/"));

let started = false;

/** Passes this page's pinches and ⌘-scrolls to the Canvas, once a load, only in a frame on it. */
export const passBoardZoom = (): void => {
  if (started || !onCanvas()) return;
  started = true;
  window.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      // The builder's own origin is file:// (opaque) in the app, so no target origin can name it; nothing here is secret.
      window.parent.postMessage(
        { source: "originkit-site", type: "board-zoom", x: event.clientX, y: event.clientY, deltaY: event.deltaY, deltaMode: event.deltaMode, pinch: event.ctrlKey },
        "*",
      );
    },
    { passive: false },
  );
};
