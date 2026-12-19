import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { preload } from "react-dom";

import site from "../site.json";
import { OriginkitBridge } from "./_originkit/bridge";
import { MotionGate } from "./_originkit/motion-gate";
import { CALM_MOTION_CSS, calmMotion, googleTag, metaPixel, readSeoSite, siteDirection, siteLanguage } from "./_originkit/seo";
import { fontsHref } from "./theme.generated";
import "./globals.css";

// OriginKit Builder manages this file: it loads the site theme's fonts (app/theme.generated.ts) for a site with no
// stylesheets of its own, and the faces a publish self-hosted (site-meta.json's `fonts`); globals.css imports
// app/theme.css, which puts the body on the theme's colours and font, then site.css, the site's own stylesheet (never
// rewritten by the builder), last and in Tailwind's components layer: what it says wins over the theme, and the utility
// classes on an element win over it. The site's language, direction and calm motion are its
// Site settings (site.json's "settings", app/_originkit/seo.ts), read per request.

// The site's visits, for the builder's Analytics: public/originkit-analytics.js, which the app writes once the site is in
// its database. Only a production build (a published site) loads it, so the preview is never counted; none with Site
// settings' visitor analytics off.
const countsVisits =
  process.env.NODE_ENV === "production" &&
  existsSync(path.join(process.cwd(), "public", "originkit-analytics.js")) &&
  readSeoSite().settings?.visits !== false;

// Site settings' Google Analytics or Tag Manager and Meta Pixel, on a production build alone for the same reason. Each
// ID is checked (_originkit/seo.ts) before it's written into a script.
const google = process.env.NODE_ENV === "production" ? googleTag(readSeoSite()) : undefined;
const pixel = process.env.NODE_ENV === "production" ? metaPixel(readSeoSite()) : undefined;
const tagManager = google?.startsWith("GTM-") === true;

// A design system's runtime the site carries in public/taste/ (a build's design-taste-frontend): its page behaviour
// (system.js) and motion layer, loaded once for every page, as its own pages load them.
const tasteScripts = ["taste/system.js", "taste/motion/motion.js"].filter((file) =>
  existsSync(path.join(process.cwd(), "public", file)),
);

// What the site's own page asks of <html> and <body> (their class and data-* attributes), its metas, its stylesheets
// from elsewhere (Google Fonts: a bundled stylesheet drops a remote @import) and its scripts in order, from
// site-meta.json (a build's split writes it): { "html": { "class": "dark" }, "body": {…}, "meta": {…},
// "stylesheets": ["https://fonts.googleapis.com/css2?…"], "scripts": [{ "src": "/site.js", "module": false }] }.
// Read per request.
const strings = (value: unknown, keep: (key: string) => boolean): Record<string, string> =>
  Object.fromEntries(
    Object.entries(typeof value === "object" && value !== null ? value : {}).filter(
      (entry): entry is [string, string] => keep(entry[0]) && typeof entry[1] === "string",
    ),
  );
const carried = (key: string) => key === "class" || /^data-[a-z0-9_.-]+$/.test(key);
type SiteScript = { readonly src: string; readonly module: boolean };
const siteMeta = () => {
  try {
    const read = JSON.parse(readFileSync(path.join(process.cwd(), "site-meta.json"), "utf8")) as Record<string, unknown>;
    const scripts = (Array.isArray(read.scripts) ? read.scripts : []).flatMap((each: unknown): Array<SiteScript> =>
      typeof each === "object" && each !== null && "src" in each && typeof each.src === "string"
        ? [{ src: each.src, module: "module" in each && each.module === true }]
        : [],
    );
    const stylesheets = (Array.isArray(read.stylesheets) ? read.stylesheets : []).filter(
      (href: unknown): href is string => typeof href === "string" && href.startsWith("https://"),
    );
    // Font files to preload (a publish lists the first screen's faces after self-hosting the site's Google Fonts).
    const fonts = (Array.isArray(read.fonts) ? read.fonts : []).filter(
      (href: unknown): href is string => typeof href === "string" && href.startsWith("/") && !href.startsWith("//"),
    );
    return {
      // The site's language too (<html lang>, "en" until it says another): search engines and screen readers read it.
      html: strings(read.html, (key) => key === "lang" || carried(key)),
      body: strings(read.body, carried),
      // The description is the route's to write (generateMetadata), so a page never gets two.
      meta: strings(read.meta, (key) => /^[a-z0-9-]+$/.test(key) && key !== "description"),
      stylesheets,
      fonts,
      scripts,
    };
  } catch {
    return { html: {}, body: {}, meta: {}, stylesheets: [], fonts: [], scripts: [] };
  }
};

// The page's scripts run after React has the page, one after another in its order. They were written for a static
// page, so a DOMContentLoaded or load listener added once that has happened runs at once instead of never.
const loadScripts = (scripts: ReadonlyArray<SiteScript>) => `(async () => {
  const late = { DOMContentLoaded: () => document.readyState !== "loading", load: () => document.readyState === "complete" };
  for (const target of [window, document]) {
    const add = target.addEventListener;
    target.addEventListener = function (type, listener, options) {
      if (late[type]?.() && listener) {
        const event = new Event(type);
        queueMicrotask(() => (typeof listener === "function" ? listener.call(target, event) : listener.handleEvent(event)));
        return;
      }
      return add.call(this, type, listener, options);
    };
  }
  for (const { src, module } of ${JSON.stringify(scripts)}) {
    await new Promise((done) => {
      const script = document.createElement("script");
      if (module) script.type = "module";
      script.src = src;
      script.onload = script.onerror = done;
      document.body.append(script);
    });
  }
})();`;

// A published page's aria-hidden parts, out of the keyboard's way (issue #137): a decorative copy (a marquee's second
// row, a duplicate for a loop) or a closed drawer hidden from screen readers but still holding links or buttons is
// Lighthouse's "[aria-hidden] elements contain focusable descendants". Each focusable inside an aria-hidden="true"
// subtree gets tabindex -1, and its own back once the subtree is shown again (a drawer opening), so nothing is lost.
// Watches only aria-hidden changes and added elements, a pass at most every 50ms. A production build alone.
const HIDDEN_FOCUS = `(() => {
  const FOCUSABLE = 'a[href],area[href],button,input,select,textarea,iframe,summary,[contenteditable=""],[contenteditable="true"],[tabindex]';
  const KEPT = "data-originkit-tabindex";
  let due = false;
  const pass = () => {
    due = false;
    for (const el of document.querySelectorAll('[aria-hidden="true"] :is(' + FOCUSABLE + ')')) {
      if (el.hasAttribute(KEPT) || el.getAttribute("tabindex") === "-1") continue;
      el.setAttribute(KEPT, el.getAttribute("tabindex") ?? "");
      el.setAttribute("tabindex", "-1");
    }
    for (const el of document.querySelectorAll("[" + KEPT + "]")) {
      if (el.closest('[aria-hidden="true"]')) continue;
      const was = el.getAttribute(KEPT);
      el.removeAttribute(KEPT);
      if (was === "") el.removeAttribute("tabindex");
      else el.setAttribute("tabindex", was);
    }
  };
  const later = () => {
    if (due) return;
    due = true;
    setTimeout(pass, 50);
  };
  pass();
  new MutationObserver(later).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-hidden"] });
})();`;

export const metadata: Metadata = {
  title: site.name,
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  const meta = siteMeta();
  // The language is siteLanguage()'s (Site settings, then site-meta.json's), so site-meta's lang isn't spread again.
  const { class: htmlClass, lang: _lang, ...html } = meta.html;
  const { class: bodyClass, ...body } = meta.body;
  // The legacy theme's fonts are for a site that brings none of its own (an older project set in the theme's fonts): a
  // site with its own stylesheets sets its fonts in them, and the theme's would be one more render-blocking request.
  // ponytail: "has its own stylesheets" stands for "doesn't use the theme's fonts"; read the CSS if one turns up that does both.
  // A string, not the one its module says: compared with "" as that, an exported site's build fails its type check.
  const themeHref: string = fontsHref;
  const themeFonts = themeHref !== "" && meta.stylesheets.length === 0 ? [themeHref] : [];
  const remote = [...themeFonts, ...meta.stylesheets];
  // The faces a publish self-hosted, fetched first. React's own preload: a <link rel="preload"> in the head is hoisted
  // and kept as well, so each one went out twice.
  for (const href of meta.fonts) preload(href, { as: "font", type: "font/woff2", crossOrigin: "" });
  return (
    <html lang={siteLanguage()} dir={siteDirection()} className={htmlClass} {...html}>
      <head>
        {calmMotion() && <style id="originkit-calm-motion">{CALM_MOTION_CSS}</style>}
        {/* OriginKit Builder's motion gate (public/originkit-motion.js): before any of the page's own code, so every
            animation frame goes through it. It holds what's out of view and caps frames at 60fps. MotionGate also
            loads it on a page React draws on the client (after a section throws), where a script tag can't go. */}
        <MotionGate />
        {Object.entries(meta.meta).map(([name, content]) => (
          <meta key={name} name={name} content={content} />
        ))}
        {remote.length > 0 && <link rel="preconnect" href="https://fonts.googleapis.com" />}
        {remote.length > 0 && <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />}
        {remote.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
      </head>
      <body className={bodyClass === undefined ? "antialiased" : `antialiased ${bodyClass}`} {...body}>
        {google !== undefined && tagManager && (
          <noscript>
            {/* Google's own snippet: a sandbox would stop it. */}
            {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
            <iframe title="Google Tag Manager" src={`https://www.googletagmanager.com/ns.html?id=${google}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} />
          </noscript>
        )}
        {children}
        {google !== undefined && tagManager && (
          <Script id="originkit-google" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({"gtm.start":new Date().getTime(),event:"gtm.js"});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src="https://www.googletagmanager.com/gtm.js?id="+i;f.parentNode.insertBefore(j,f)})(window,document,"script","dataLayer","${google}")`}
          </Script>
        )}
        {google !== undefined && !tagManager && (
          <Script id="originkit-google-tag" src={`https://www.googletagmanager.com/gtag/js?id=${google}`} strategy="afterInteractive" />
        )}
        {google !== undefined && !tagManager && (
          <Script id="originkit-google" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","${google}")`}
          </Script>
        )}
        {pixel !== undefined && (
          <Script id="originkit-meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");fbq("init","${pixel}");fbq("track","PageView")`}
          </Script>
        )}
        {process.env.NODE_ENV === "production" && (
          <Script id="originkit-hidden-focus" strategy="afterInteractive">
            {HIDDEN_FOCUS}
          </Script>
        )}
        {countsVisits && <Script src="/originkit-analytics.js" strategy="afterInteractive" />}
        {meta.scripts.length > 0 && (
          <Script id="originkit-site-scripts" strategy="afterInteractive">
            {loadScripts(meta.scripts)}
          </Script>
        )}
        {tasteScripts.map((file) => (
          <Script key={file} src={`/${file}`} type="module" strategy="afterInteractive" />
        ))}
        {/* OriginKit Builder's preview link: section picking, outlines and annotating. Dev server only. */}
        {process.env.NODE_ENV === "development" && <OriginkitBridge appName={site.name} />}
        {/* OriginKit Builder's way back to the app, in a tab its Open in browser opened (public/originkit-back.js). Dev server only. */}
        {process.env.NODE_ENV === "development" && <Script id="originkit-back" src="/originkit-back.js" strategy="afterInteractive" />}
      </body>
    </html>
  );
}
