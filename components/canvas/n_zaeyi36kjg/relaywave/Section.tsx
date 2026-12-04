"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import CorollaGleam from "./components/corolla-gleam";
import { switzer } from "./fonts";

import "./post.css";

// Corolla Gleam as one sweeping spectrum ribbon: the maximum 41 slabs, wide and thin, so they overlap.
const RIBBON = {
  pinkColor: "#FF2E97",
  deepColor: "#4B2BFF",
  lightColor: "#FFFFFF",
  tealColor: "#14C8A0",
  hotColor: "#FFB13B",
  thickness: 8,
  bladeWidth: 300,
  bladeLength: 260,
  // The contact shadow paints grey streaks at the slab roots on a transparent background.
  contact: 0,
  shadow: 0,
};

type Fit = { scale: number; x: number; y: number; angle: number };

// A symmetric arch over the centred copy: crown under the nav, feet at the frame's lower corners.
function fitFor(w: number, h: number): Fit {
  const aspect = w / h;
  if (aspect > 1.2) return { scale: 215, x: 0, y: 60, angle: 0 };
  if (aspect >= 0.9) return { scale: 190, x: 0, y: 40, angle: 0 };
  return { scale: 200, x: 0, y: 38, angle: 0 };
}

const NAV = ["Platform", "Manifesto", "Company", "Download", "Blog"];

// Where the grid's hairlines cross, as percentages of the frame (columns 0.55/1×4/0.55, rows 0.4/1×4/0.4).
const XS = [0.55, 1.55, 2.55, 3.55, 4.55].map((v) => (v / 5.1) * 100);
const YS = [0.4, 1.4, 2.4, 3.4, 4.4].map((v) => (v / 4.8) * 100);

// The live network figures in the bottom band: each drifts a little around its base value.
const STATS = [
  { label: "Median latency", base: 11.4, jitter: 0.6, unit: "ms", fmt: (n: number) => n.toFixed(1) },
  { label: "Requests now", base: 48.2, jitter: 0.9, unit: "M/s", fmt: (n: number) => n.toFixed(1) },
  { label: "Reroutes today", base: 2184, jitter: 0, step: 3, unit: "", fmt: (n: number) => Math.round(n).toLocaleString("en-US") },
  { label: "Uptime, 90 days", base: 99.999, jitter: 0, unit: "%", fmt: (n: number) => n.toFixed(3) },
];

function useLiveStats(reduced: boolean | null) {
  const [values, setValues] = useState(() => STATS.map((s) => s.base));
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      setValues((prev) =>
        prev.map((v, i) => {
          const s = STATS[i];
          if (s.step) return v + Math.floor(Math.random() * s.step);
          return s.base + (Math.random() * 2 - 1) * s.jitter;
        }),
      );
    }, 1400);
    return () => clearInterval(id);
  }, [reduced]);
  return values;
}

function enter(delay: number, reduced: boolean | null) {
  return {
    initial: reduced ? false : { opacity: 0, transform: "translateY(14px)" },
    animate: { opacity: 1, transform: "translateY(0px)" },
    transition: { duration: 0.9, ease: [0.22, 0.61, 0.36, 1] as const, delay },
  };
}

function Chevron() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
      <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Section() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [fit, setFit] = useState<Fit>({ scale: 215, x: 0, y: 60, angle: 0 });
  const live = useLiveStats(reduced);

  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(([e]) => setFit(fitFor(e.contentRect.width, e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <section ref={ref} className={`rw ${switzer.variable}`}>
      <div className="rw-frame">
        <div aria-hidden className="rw-grid">
          <div className="rw-cols">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
          <div className="rw-rows">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
          <div className="rw-marks">
            {YS.flatMap((y) => XS.map((x) => <i key={`${x}-${y}`} style={{ left: `${x}%`, top: `${y}%` }} />))}
          </div>
        </div>

        <motion.div aria-hidden className="rw-arch" {...enter(0.1, reduced)}>
          <CorollaGleam
            background="transparent"
            warm="#FF5A3C"
            cool="#3B5BFF"
            count={41}
            innerRadius={80}
            scale={fit.scale}
            placement={{ x: fit.x, y: fit.y, angle: fit.angle, tilt: 0 }}
            hover={100}
            breathe={40}
            speed={35}
            spin={3}
            advanced={RIBBON}
            style={{ aspectRatio: "auto" }}
          />
        </motion.div>

        <motion.header className="rw-nav" {...enter(0, reduced)}>
          <span className="rw-logo">
            <span aria-hidden className="rw-mark" />
            Relaywave
          </span>
          <nav className="rw-links">
            {NAV.map((n) => (
              <a key={n} href={`#${n.toLowerCase()}`}>
                {n}
              </a>
            ))}
          </nav>
          <div className="rw-actions">
            <label className="rw-lang">
              <span className="sr-only">Language</span>
              <select defaultValue="EN">
                <option>EN</option>
                <option>DE</option>
                <option>JA</option>
              </select>
              <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </label>
            <a className="rw-btn rw-btn-sm" href="#contact">
              Contact us
              <Chevron />
            </a>
          </div>
        </motion.header>

        <div className="rw-copy">
          <motion.a className="rw-chip" href="#predictive" {...enter(0.25, reduced)}>
            <span className="rw-chip-tag">New</span>
            Predictive routing is live
            <Chevron />
          </motion.a>
          <motion.h1 className="rw-title" {...enter(0.35, reduced)}>
            Built for the Speed of Every Request
          </motion.h1>
          <motion.div className="rw-row" {...enter(0.5, reduced)}>
            <p className="rw-lede">
              An edge network that routes around congestion in real time, to cut latency and give you full
              visibility across 310 cities.
            </p>
            <div className="rw-ctas">
              <a className="rw-btn rw-btn-lg" href="#start">
                Start a Free Trial
                <Chevron />
              </a>
              <a className="rw-btn-ghost" href="#map">
                See the network map
              </a>
            </div>
          </motion.div>
        </div>

        <motion.dl className="rw-stats" {...enter(0.7, reduced)}>
          {STATS.map((s, i) => (
            <div key={s.label} className="rw-stat">
              <dt>
                {i === 0 && <span aria-hidden className="rw-pulse" />}
                {s.label}
              </dt>
              <dd>
                {s.fmt(live[i])}
                {s.unit && <span>{s.unit}</span>}
              </dd>
            </div>
          ))}
        </motion.dl>
      </div>
    </section>
  );
}
