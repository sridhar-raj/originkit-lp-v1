// OriginKit Builder's watch on Next's dev overlay, while the page runs in the builder's preview (`next dev` only). The
// builder manages this file.
//
// A page that loaded while a section threw stays on Next's error page after the file is fixed: Fast Refresh can't bring
// back a tree that never mounted, only a reload does. Next runs this file before any of the app's code on every load,
// broken or not (app/_originkit/bridge.tsx, inside the app, never runs on such a load), so it is where the page says
// whether it is there: every half second, and to the builder whenever that changes,
// { source: "originkit-site", type: "issues", count, broken, message? }: the overlay's issue count, whether the page's
// <main> is gone (Next's error page instead), and the last error the page logged. The builder reloads the frame when its
// own check finds the page renders but the frame is still broken.
//
// In the frame Next's own overlay is hidden (its badge would sit on the founder's site and read as their bug): the
// builder shows the count as its own pill, with Ask Claude to fix.

import { passBoardZoom } from "./app/_originkit/board-zoom";
import { startScreen } from "./app/_originkit/screen";

const overlayIssues = () => {
  // Next's dev overlay is a <nextjs-portal> with an open shadow root; its badge counts the page's issues.
  const root = document.querySelector("nextjs-portal")?.shadowRoot;
  if (root === null || root === undefined) return 0;
  const count = Number.parseInt(root.querySelector("[data-issues-count]")?.textContent ?? "", 10);
  if (Number.isFinite(count)) return count;
  return root.querySelector("[data-nextjs-dialog]") === null ? 0 : 1;
};

// A page Next answered with its not-found (an address the site has no page for) isn't broken: under `next dev` its
// <main> (app/not-found.tsx's) is only drawn once the page's code runs, and a 404 of the site's own may have none.
const notFound = () => document.querySelector('template[data-next-error-digest^="NEXT_HTTP_ERROR_FALLBACK;404"]') !== null;

// An error's first line, as the builder shows it.
const firstLine = (value: unknown) =>
  (value instanceof Error ? value.message : typeof value === "string" ? value : "").split("\n")[0]?.trim().slice(0, 300) ?? "";

if (process.env.NODE_ENV === "development" && window.parent !== window) {
  const hide = document.createElement("style");
  hide.textContent = "nextjs-portal{display:none!important}";
  document.head.append(hide);

  // The screen the page is taken to be on (app/_originkit/screen.ts), before any of it is drawn.
  const native = (window as { originkitMotion?: { native?: Partial<Parameters<typeof startScreen>[0]> } }).originkitMotion?.native;
  startScreen({ setInterval: native?.setInterval ?? window.setInterval.bind(window), setTimeout: native?.setTimeout ?? window.setTimeout.bind(window) });

  // On the Canvas, a pinch or ⌘-scroll over the page is the board's zoom (app/_originkit/board-zoom.ts), on a page
  // still loading or broken too.
  passBoardZoom();

  // The last error the page threw, rejected or logged: what Next's overlay counts. And each different one since the
  // page was last clean: Next counts a client section's error twice (the server render's copy, "Runtime Error", beside
  // the browser's), so the count said is never more than the errors there are.
  let lastError = "";
  const seen = new Set<string>();
  const remember = (value: unknown) => {
    const line = firstLine(value);
    if (line === "") return;
    lastError = line;
    seen.add(line);
  };
  window.addEventListener("error", (event) => remember(event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => remember(event.reason));
  // What a section's KeepSection caught (app/_originkit/section.tsx): Next logs it past the console.error below.
  window.addEventListener("originkit-section-error", (event) => remember((event as CustomEvent).detail));
  const logError = console.error;
  console.error = (...args: Array<unknown>) => {
    // React logs an error a section's boundary caught as ("%o\n\n…", error, …): the error, not the format.
    remember(args.find((arg) => arg instanceof Error) ?? args[0]);
    logError.apply(console, args);
  };

  let last = "";
  let hadCounted = false;
  const report = () => {
    const counted = overlayIssues();
    // Next's own "This page couldn't load" (`<html id="__next_error__">`, an error past every boundary) is broken however
    // it's drawn, as an imported codebase's bridge reads it (apps/server/bridge/rules.ts; the app review, 9 Dec 2026).
    const broken =
      document.documentElement.id === "__next_error__" || (document.readyState !== "loading" && document.querySelector("main") === null && !notFound());
    // The overlay counts an error a moment after it's thrown, so what's remembered is forgotten only once the overlay
    // had counted and counts none again: not as the page's <main> comes back before the overlay has counted (a reload
    // onto a section that throws), which forgot the error just caught and left the count Next's and the error unnamed.
    if (hadCounted && counted === 0 && !broken) {
      lastError = "";
      seen.clear();
    }
    hadCounted = counted > 0;
    const count = seen.size > 0 ? Math.min(counted, seen.size) : counted;
    const issues = count > 0 || broken;
    const message = issues ? lastError : "";
    const key = `${count}:${broken}:${message}`;
    if (key === last) return;
    last = key;
    // The builder's own origin is file:// (opaque) in the app, so no target origin can name it; nothing here is secret.
    window.parent.postMessage(
      { source: "originkit-site", type: "issues", count, broken, ...(message === "" ? {} : { message }) },
      "*",
    );
  };
  report();
  // As soon as the document is there too, so the builder covers Next's error page before it's seen.
  document.addEventListener("DOMContentLoaded", report);
  window.addEventListener("load", report);
  // The browser's own timer (the page's motion gate skips the page's intervals while the builder pauses it).
  const gate = (window as { originkitMotion?: { native?: { setInterval?: typeof setInterval } } }).originkitMotion;
  (gate?.native?.setInterval ?? setInterval)(report, 500);
}
