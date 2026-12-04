// OriginKit Builder manages this file (docs/agents/preview.md "Back to OriginKit"): the way back to the app from a page
// of the site opened with the builder's Open in browser. That address carries ?originkit-back=<project>; this keeps the
// project for the tab (sessionStorage, so the site's other pages have it too), takes the query out of the address, and
// shows a floating Back to OriginKit that opens originkit://open?project=<project>: the app comes forward on that
// project. Its cross hides it. Nothing anywhere else: a tab opened any other way, the builder's own frame (window.parent), a published site
// (app/layout.tsx loads it under `next dev` only). An imported codebase's preview gets it through the builder's proxy.
// Plain script, in a shadow root, so the site's CSS and the page's framework never touch it, nor it them.
(() => {
  if (window.parent !== window || window.originkitBack !== undefined) return;
  window.originkitBack = true;
  const KEY = "originkit-back";
  // A project's folder name (contracts' ProjectId).
  const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const named = (value) => (typeof value === "string" && value.length <= 120 && ID.test(value) ? value : null);

  let project = null;
  const url = new URL(location.href);
  const marked = named(url.searchParams.get(KEY));
  if (url.searchParams.has(KEY)) {
    url.searchParams.delete(KEY);
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  try {
    if (marked !== null) sessionStorage.setItem(KEY, marked);
    project = named(sessionStorage.getItem(KEY));
  } catch {
    project = marked;
  }
  if (project === null) return;

  const MARK =
    '<svg viewBox="12 28 312 272" aria-hidden="true"><defs><linearGradient id="f" x1="169" y1="31" x2="169" y2="297" gradientUnits="userSpaceOnUse"><stop stop-color="#ffad2f"/><stop offset=".94" stop-color="#fd3801"/></linearGradient></defs><path fill="url(#f)" d="M187.3 30.6C187.7 30.6 187.8 30.8 187.8 31C187.9 31.1 187.8 31.3 187.7 31.4C185.1 33.8 178.6 42.4 177.3 44.3C169.4 55.8 163.1 68 159.6 81.5C158.4 85.9 157.8 90.8 157.1 95.6C156.6 99.7 159.5 103.7 163.6 104.2C210.3 110 255.3 83.5 278 43.3C280.1 39.7 281.6 35.9 283.9 32.3C284.1 32.1 284.3 31.9 284.6 31.9C284.7 31.9 284.9 31.9 285 32C287.3 33.5 290.6 40.5 292 43.1C294.7 48.6 298.5 54.4 300.9 60.1C315 93 321.8 127.1 311.7 162.2C301.3 198.3 280.1 231.2 250.7 254.8C243.5 260.6 237 265.9 228.9 270.6C224.5 273.9 218.4 276.9 213.5 279.4C193.1 289.7 169.7 296.9 146.8 297.4C135.9 297.6 124.6 297.5 114 295.6C111.8 295.1 109.6 294.5 107.5 294C91 290.1 73.2 281.9 60.4 270.8C43.5 256.4 31.3 237.3 25.5 215.9C13.9 173.2 32.5 127.3 59.9 94.7C85.3 64.6 119.8 43.5 158.3 34.8C163.6 33.6 169.1 32.6 174.5 32C178.8 31.5 183.1 31.3 187.3 30.6ZM99.8 230.3C101 231.3 107.6 235.7 108.8 236.2C118.8 241.5 132.5 243.6 143.3 240.4C156.1 236.7 166.7 227.9 172.9 216.2C177.5 207.8 176.4 196.1 174.4 187.1L174 186.7L173.4 186.7L119.6 218.4C112.5 222.7 106.8 225 100 230.2ZM80 233.9C81.8 232.8 83.6 230.8 85 229.2L47.8 196.1C42.9 209 49.1 231.4 63.1 236.6C67.3 238.1 71.9 238 76 236.1C77.4 235.5 78.7 234.5 80 233.9Z"/><path fill="#fed093" fill-opacity=".4" d="M35.9 199.9C35.2 158.1 60.7 67.3 168.8 39.3C152.4 55.5 79.9 121.9 35.9 199.9Z"/></svg>';
  const CROSS =
    '<svg class="cross" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  // The app's own look (DESIGN.md's dark glass), over everything at the bottom right (the owner's call, 4 Dec 2026),
  // drawn as a maker's badge: "Back to", the mark and the name, a rule, and a cross that hides it.
  const EASE = "cubic-bezier(.2,.8,.2,1)";
  const STYLE = [
    ":host{all:initial}",
    ".bar{position:fixed;right:max(24px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));z-index:2147483646}",
    `.pill{display:flex;align-items:center;height:40px;padding:0 4px;border-radius:12px;background:rgba(17,17,18,.9);color:#fafafa;font:500 14px/16px Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;letter-spacing:-.15px;white-space:nowrap;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1),0 1px 2px rgba(0,0,0,.2),0 12px 32px -10px rgba(0,0,0,.5);-webkit-backdrop-filter:blur(16px) saturate(1.4);backdrop-filter:blur(16px) saturate(1.4);-webkit-font-smoothing:antialiased;animation:in .22s ${EASE} both}`,
    `a,button{display:inline-flex;align-items:center;height:32px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer;transition:background-color .15s,color .15s,transform .18s ${EASE}}`,
    "a{gap:6px;padding:0 10px;text-decoration:none}",
    "a:hover,button:hover{background:rgba(255,255,255,.08)}",
    "a:active,button:active{transform:scale(.97)}",
    "a:focus-visible,button:focus-visible{outline:2px solid #fafafa;outline-offset:-2px}",
    ".to{color:rgba(250,250,250,.7)}",
    "b{font-weight:600}",
    "a svg{width:16px;height:16px;flex:none;margin-left:2px}",
    ".rule{width:1px;height:40px;margin:0 4px 0 2px;background:rgba(255,255,255,.1)}",
    "button{justify-content:center;width:32px;padding:0;color:rgba(250,250,250,.7)}",
    "button:hover{color:#fafafa}",
    ".cross{width:16px;height:16px}",
    "@keyframes in{from{opacity:0;transform:translateY(12px)}}",
    "@media (max-width:480px){.bar{right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom))}}",
    "@media (prefers-reduced-motion:reduce){.pill,a,button{transition:none;animation:none}}",
    "@media print{.bar{display:none}}",
  ].join("");

  const show = () => {
    if (document.querySelector("originkit-back") !== null) return;
    const host = document.createElement("originkit-back");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style><div class="bar"><div class="pill"><a href="originkit://open?project=${project}" aria-label="Back to OriginKit" title="Back to the project in OriginKit"><span class="to">Back to</span>${MARK}<b>OriginKit</b></a><span class="rule"></span><button type="button" aria-label="Hide Back to OriginKit" title="Hide">${CROSS}</button></div></div>`;
    // Hidden for this tab, its other pages too; the app's next Open in browser brings it back.
    root.querySelector("button").addEventListener("click", () => {
      try {
        sessionStorage.removeItem(KEY);
      } catch {}
      host.remove();
    });
    // On <html>, not <body>: a framework that draws the body (React, Vue) never meets it. The default 404 makes room
    // under its Made with OriginKit badge while it's there (not-found-page.ts).
    document.documentElement.append(host);
  };
  if (document.readyState === "complete") show();
  else window.addEventListener("load", show, { once: true });
})();
