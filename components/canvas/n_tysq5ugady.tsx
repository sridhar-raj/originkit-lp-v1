"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import LightBloom from "@/components/originkit/ui/light-bloom";
import AppWindow, { type View } from "@/components/canvas/n_6lvi5pi58x/app-window";
import HeroTag from "@/components/originkit/ui/inbox-hero/hero-tag";

// The hero with one glass segmented pill centred over the app window. The window plays through
// its views on its own; pressing a segment slides the thumb to it and carries on from that view.
// Spacing lives in the stylesheet below: site.css resets every margin and padding
// outside Tailwind's layers, so spacing utilities don't apply here.

const css = `
.ihp{position:relative;overflow:clip;background:var(--bg)}
.ihp::after{content:"";position:absolute;left:0;right:0;bottom:0;height:min(90px,12%);z-index:3;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.35) 50%,var(--bg) 100%)}
.ihp>.nav ul{margin-left:auto;align-items:center;gap:28px;font-size:14.5px;color:var(--ink-2)}
.ihp>.nav .btn{margin:0;height:34px;padding:0 14px;font-size:14px}
.ihp>.nav .btn svg{width:14px;height:14px}
.ihp-menu{display:none;margin-left:auto;width:38px;height:38px;border:1px solid var(--line-2);border-radius:var(--r-btn);background:rgba(255,255,255,.04);color:var(--ink);cursor:pointer;place-items:center}
.ihp-menu svg{width:18px;height:18px}
@media (max-width:900px){
  .ihp-menu{display:grid}
  .ihp>.nav ul{display:flex;position:absolute;left:0;right:0;top:64px;flex-direction:column;align-items:stretch;gap:0;margin:0;padding:8px var(--gut) 20px;background:var(--bg);box-shadow:0 30px 60px -20px rgba(0,0,0,.8);border-bottom:1px solid var(--line);font-size:17px}
  .ihp>.nav ul li a{display:block;padding:14px 0;border-bottom:1px solid var(--line)}
  .ihp>.nav ul li:last-child a{display:flex;border:0;margin-top:16px;padding:0;justify-content:center;height:46px}
  .ihp>.nav:not(.open) ul{display:none}
}
.ihp-bg{position:absolute;inset:0;pointer-events:none;opacity:.75;
  -webkit-mask-image:linear-gradient(180deg,#000 0%,#000 40%,transparent 75%);mask-image:linear-gradient(180deg,#000 0%,#000 40%,transparent 75%)}
.ihp-in{position:relative;padding-top:168px}
.ihp-top{display:grid;grid-template-columns:1.1fr 1fr;gap:64px;align-items:end}
.ihp h1{font:500 clamp(36px,4.5vw,60px)/1.05 var(--sans);letter-spacing:-.04em;color:var(--ink)}
.ihp-side{text-align:right;display:flex;flex-direction:column;align-items:flex-end}
.ihp-lede{max-width:48ch;font-size:17px;line-height:1.6;color:#fff;text-wrap:balance}
.ihp-side .btn{margin-top:28px}
.ihp-side .btn-note{color:#fff}

/* The segmented pill: one piece of glass, a lighter thumb under the pressed segment. */
.ihp-bar{position:relative;z-index:2;display:flex;justify-content:center;margin-top:64px}
.ihp-seg{position:relative;display:flex;max-width:100%;padding:4px;border:1px solid rgba(255,255,255,.14);border-radius:999px;
  background:rgba(38,36,35,.55);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 12px 32px -12px rgba(0,0,0,.7)}
.ihp-thumb{position:absolute;left:0;top:4px;bottom:4px;border-radius:999px;pointer-events:none;
  background:linear-gradient(180deg,rgba(255,255,255,.24),rgba(255,255,255,.16));
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.1),inset 0 1px 0 rgba(255,255,255,.18),0 2px 8px rgba(0,0,0,.35);
  transition:transform .45s cubic-bezier(.3,1.1,.4,1),width .45s cubic-bezier(.3,1.1,.4,1),scale .18s ease-out}
.ihp-seg:has(button[aria-pressed="true"]:active) .ihp-thumb{scale:.97 .94}
.ihp-seg button{position:relative;flex:1 1 auto;height:44px;min-width:44px;padding:0 20px;border:0;border-radius:999px;background:transparent;
  color:var(--ink-2);font:500 14px/1 var(--sans);letter-spacing:-.005em;white-space:nowrap;cursor:pointer;
  touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:color .25s,background-color .2s}
.ihp-seg button>span{display:flex;align-items:center;justify-content:center;gap:8px;transition:transform .18s ease-out}
.ihp-seg svg{width:16px;height:16px;flex:none}
.ihp-seg button[aria-pressed="true"]{color:#fff}
@media (hover:hover){
  .ihp-seg button:hover{color:#fff}
  .ihp-seg button[aria-pressed="false"]:hover{background:rgba(255,255,255,.06)}
}
.ihp-seg button[aria-pressed="false"]:active{background:rgba(255,255,255,.1);color:#fff}
.ihp-seg button:active>span{transform:scale(.95)}
.ihp-seg button:focus-visible{outline:2px solid var(--accent-2);outline-offset:-2px}
@media (max-width:520px){
  .ihp-seg button{padding:0 9px;font-size:12.5px}
  .ihp-seg button>span{gap:5px}
  .ihp-seg svg{width:14px;height:14px}
}
@media (max-width:374px){
  .ihp-seg button{padding:0 6px;font-size:12px}
  .ihp-seg button>span{gap:4px}
  .ihp-seg svg{width:12px;height:12px}
}

.ihp-frame{position:relative;margin-top:20px;padding:10px 10px 0;border:1px solid rgba(255,255,255,.12);border-bottom:0;border-radius:18px 18px 0 0;
  background:rgba(255,255,255,.04);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
/* On load, once, in the Creative Engine tag's hand: the light rises out of the dark; the
   headline's letters rise one after another out of a warm blur, glowing amber, and cool to
   white; the lede follows word by word; the button rises; the note types itself in; then the
   app window lifts into place and the pill settles over it. */
.ihp-h .ln{display:block}
.ihp-h .w,.ihp-lede .w{display:inline-block;white-space:nowrap}
.ihp-h .l,.ihp-note .c{display:inline-block;white-space:pre}
.ihp-frame::before{content:"";position:absolute;left:10%;right:10%;top:-120px;height:260px;z-index:-1;pointer-events:none;border-radius:50%;
  background:radial-gradient(closest-side,rgba(253,90,30,.5),rgba(255,207,138,.16) 55%,transparent);filter:blur(30px);opacity:0}
@media (prefers-reduced-motion:no-preference){
  .ihp-bg{animation:ihp-light 2.2s cubic-bezier(.2,.7,.2,1) both}
  .ihp>.nav{animation:ihp-up .9s .1s cubic-bezier(.2,.7,.2,1) both;--y:-12px}
  .ihp-h .l{opacity:0;filter:blur(10px);transform:translateY(.38em) rotate(7deg);transform-origin:0 100%;color:#ffcf8a;
    animation:ihp-letter 1s cubic-bezier(.2,.7,.2,1) calc(.3s + var(--i) * 20ms) forwards}
  .ihp-lede .w{opacity:0;filter:blur(6px);transform:translateY(10px);
    animation:ihp-blur .8s cubic-bezier(.2,.7,.2,1) calc(.8s + var(--i) * 45ms) forwards}
  .ihp-side .btn{animation:ihp-up .9s 1.2s cubic-bezier(.2,.7,.2,1) both;--y:16px}
  .ihp-note .c{opacity:0;animation:ihp-type .01s calc(1.55s + var(--i) * 28ms) forwards}
  .ihp-bar{animation:ihp-up .9s 1.4s cubic-bezier(.2,.7,.2,1) both;--y:12px}
  .ihp-frame{transform-origin:50% 0;animation:ihp-tilt 1.5s 1s cubic-bezier(.16,1,.3,1) both}
  .ihp-frame::before{animation:ihp-pool 2.4s 1.1s ease-out both}
  @keyframes ihp-light{from{opacity:0;transform:scale(1.12) translateY(-4%)}to{opacity:.75;transform:none}}
  @keyframes ihp-up{from{opacity:0;transform:translateY(var(--y))}to{opacity:1;transform:none}}
  @keyframes ihp-letter{55%{color:#ffad2f}to{opacity:1;filter:blur(0);transform:none;color:var(--ink)}}
  @keyframes ihp-blur{to{opacity:1;filter:blur(0);transform:none}}
  @keyframes ihp-type{to{opacity:1}}
  @keyframes ihp-tilt{from{opacity:0;transform:perspective(1400px) translateY(110px) rotateX(26deg) scale(.95)}40%{opacity:1}to{opacity:1;transform:none}}
  @keyframes ihp-pool{0%{opacity:0;transform:scale(.6)}35%{opacity:1;transform:scale(1.1)}100%{opacity:.35;transform:scale(1)}}
}
@media (max-width:900px){.ihp-top{grid-template-columns:1fr;gap:28px}.ihp-side{text-align:left;align-items:flex-start}
  .ihp-in{padding-top:120px}.ihp-bar{margin-top:48px}}
@media (max-width:620px){.ihp-frame{margin-top:16px;padding:6px 6px 0}}
`;

const apple = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.72-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.86-.76-1.47.02-2.83.86-3.59 2.17-1.53 2.66-.39 6.6 1.1 8.75.73 1.05 1.6 2.24 2.73 2.2 1.1-.05 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.46-.03-.01-2.29-.88-2.3-3.52zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.55 1.31-.56.65-1.05 1.69-.92 2.68.97.08 1.96-.49 2.57-1.23z"/></svg>
);

const HEAD = ["If you can imagine it,", "you can build it."];
const LEDE = "A new way to design, build and publish high-quality marketing websites with AI.";
const NOTE = "For Mac with Apple silicon";

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const VIEWS: { id: View; label: string; note: string; icon: ReactNode }[] = [
  {
    id: "layers", label: "Layers", note: "Every page and section, beside the live preview.",
    icon: icon(<><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" /><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" /><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" /></>),
  },
  {
    id: "canvas", label: "Canvas", note: "The whole page laid out side by side, frame by frame.",
    icon: icon(<path d="M22 6H2M22 18H2M6 2v20M18 2v20" />),
  },
  {
    id: "data", label: "Data", note: "Account requests and sales notes the page collects.",
    icon: icon(<><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M3 5v14a9 3 0 0 0 18 0V5" /><path d="M3 12a9 3 0 0 0 18 0" /></>),
  },
  {
    id: "analytics", label: "Analytics", note: "Who came, how far they read, and who signed up.",
    icon: icon(<><path d="M3 3v18h18" /><path d="M7 15v3M12 10v8M17 6v12" /></>),
  },
];

// How long each view stays (ms): just past the end of its own animation. A fresh window's first
// Layers also waits for it to lift into place.
const HOLD: Partial<Record<View, number>> = { layers: 4200, canvas: 3000, data: 2900, analytics: 5400 };
const FIRST_HOLD = 5000;

export default function InboxHero() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const [vi, setVi] = useState(0);
  const [thumb, setThumb] = useState({ x: 0, w: 0 });
  const segRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const cur = VIEWS[vi];

  // The window plays through its views on its own, round and round, and rests while the hero is
  // scrolled away. A press jumps to that view, which plays in full, and the round carries on from there.
  const [moved, setMoved] = useState(false);
  const [seen, setSeen] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Each change of view, its own or a press, starts a fresh count. With reduced motion only a press moves it.
  useEffect(() => {
    if (!seen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => {
      setVi((vi + 1) % VIEWS.length);
      setMoved(true);
    }, moved || vi !== 0 ? HOLD[VIEWS[vi].id] : FIRST_HOLD);
    return () => clearTimeout(t);
  }, [seen, vi, moved]);

  // The thumb takes the pressed segment's place and width, also when the pill or its font resizes.
  useEffect(() => {
    const seg = segRef.current, btn = btnRefs.current[vi];
    if (!seg || !btn) return;
    const place = () => setThumb({ x: btn.offsetLeft, w: btn.offsetWidth });
    place();
    const ro = new ResizeObserver(place);
    ro.observe(seg);
    ro.observe(btn);
    return () => ro.disconnect();
  }, [vi]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = VIEWS.length - 1;
    let n: number;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = i === last ? 0 : i + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = i === 0 ? last : i - 1;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = last;
    else return;
    e.preventDefault();
    setVi(n);
    setMoved(true);
    btnRefs.current[n]?.focus();
  };

  return (
    <section id="inbox" ref={rootRef} className="ihp">
      <style>{css}</style>
      <nav className={`nav${open ? " open" : ""}`} aria-label="Main">
        <div className="wrap wide">
          <a className="brand" href="#inbox-hero" aria-label="OriginKit home" onClick={close}>
            <img src="/originkit-logo.svg" alt="" width="26" height="25" />
            OriginKit
          </a>
          <button className="ihp-menu" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
          <ul>
            <li><a href="#wall-c-magnetic-letters" onClick={close}>Showcase</a></li>
            <li><a href="#our-system-orange-smooth-curves" onClick={close}>Our system</a></li>
            <li><a href="https://discord.gg/kgGCR5b6gC" target="_blank" rel="noopener" onClick={close}>Join Discord</a></li>
            <li><a className="btn" href="#join" onClick={close}>{apple}Download for Mac</a></li>
          </ul>
        </div>
      </nav>

      <div className="ihp-bg" aria-hidden="true">
        <LightBloom
          variant="shafts"
          direction="top"
          background="#000000"
          baseColor="#fd5a1e"
          accentColor="#ffcf8a"
          speed={110}
          shafts={{ drift: 100 }}
          style={{ position: "absolute", inset: 0, minWidth: 0, minHeight: 0 }}
        />
      </div>

      <div className="wrap wide ihp-in">
        <div className="ihp-top">
          <div>
            <HeroTag />
            <h1 className="ihp-h">
              <span className="sr-only">If you can imagine it, you can build it.</span>
              {(() => {
                let i = 0;
                return HEAD.map((line) => (
                  <span key={line} className="ln" aria-hidden="true">
                    {line.split(" ").map((word, w, all) => (
                      <span key={w} className="w">
                        {(word + (w < all.length - 1 ? " " : "")).split("").map((c, k) => (
                          <span key={k} className="l" style={{ "--i": i++ } as CSSProperties}>{c}</span>
                        ))}
                      </span>
                    ))}
                  </span>
                ));
              })()}
            </h1>
          </div>
          <div className="ihp-side">
            <p className="ihp-lede">
              <span className="sr-only">{LEDE}</span>
              <span aria-hidden="true">
                {LEDE.split(" ").map((w, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <span className="w" style={{ "--i": i } as CSSProperties}>{w}</span>
                  </Fragment>
                ))}
              </span>
            </p>
            <a className="btn" href="#inbox-hero">{apple}Download for macOS</a>
            <p className="btn-note ihp-note">
              <span className="sr-only">{NOTE}</span>
              <span aria-hidden="true">
                {NOTE.split("").map((c, i) => (
                  <span key={i} className="c" style={{ "--i": i } as CSSProperties}>{c}</span>
                ))}
              </span>
            </p>
          </div>
        </div>

        <div className="ihp-bar">
          <div ref={segRef} className="ihp-seg" role="group" aria-label="Choose what the app window shows">
            <span className="ihp-thumb" aria-hidden="true" style={{ width: thumb.w, transform: `translateX(${thumb.x}px)` }} />
            {VIEWS.map((v, i) => (
              <button
                key={v.id}
                ref={(el) => { btnRefs.current[i] = el; }}
                type="button"
                aria-pressed={i === vi}
                onClick={() => { if (i !== vi) { setVi(i); setMoved(true); } }}
                onKeyDown={(e) => onKey(e, i)}
              >
                <span>{v.icon}{v.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Only the picture of the app is an image; the pill's buttons sit outside it. */}
        <div className="ihp-frame" role="img" aria-label={`The OriginKit app, showing ${cur.label}: ${cur.note}`}>
          <AppWindow view={cur.id} />
        </div>
      </div>
    </section>
  );
}
