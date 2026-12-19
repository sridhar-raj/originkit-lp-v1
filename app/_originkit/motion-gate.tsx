"use client";

// OriginKit Builder's motion gate loader. The builder manages this file.

import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";

const GATE = "/originkit-motion.js";
const unchanging = () => () => {};

/**
 * The motion gate (public/originkit-motion.js), before any of the page's own code (next/script beforeInteractive), in
 * the builder's preview and on the published site alike: every animation frame goes through it, so it can hold what's
 * out of view and cap frames at 60fps.
 *
 * Next writes beforeInteractive as an inline script in the server's HTML, which hydration adopts. When React builds the
 * page on the client instead (recovering from a section that threw while rendering) it won't create a script tag: it
 * logs "Encountered a script tag", one more issue in the builder's pill, and the gate never runs. So a render made on
 * the client draws no tag, and adds the gate to the head itself when it isn't there yet.
 */
export function MotionGate() {
  // True while the server renders and while hydration adopts its HTML; false in a render made on the client.
  const fromServer = useSyncExternalStore(
    unchanging,
    () => false,
    () => true,
  );
  useEffect(() => {
    if (fromServer || "originkitMotion" in window || document.querySelector(`script[src="${GATE}"]`) !== null) return;
    const script = document.createElement("script");
    script.src = GATE;
    document.head.append(script);
  }, [fromServer]);
  return fromServer ? <Script id="originkit-motion" src={GATE} strategy="beforeInteractive" /> : null;
}
