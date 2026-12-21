"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import LightBloom from "@/components/originkit/ui/light-bloom";
import AppWindow, { type View } from "@/components/originkit/ui/text-fill/app-window";
import HeroTag from "@/components/originkit/ui/inbox-hero/hero-tag";

// The hero with a one-line caption over the app window: its views' names, the current one
// filling from grey to white, letter by letter, while it plays. The window plays through its views on its own; pressing a name carries on from that view.
// Spacing lives in the stylesheet below: site.css resets every margin and padding
// outside Tailwind's layers, so spacing utilities don't apply here.

const css = `
.ihp{position:relative;overflow:clip;background:var(--bg)}
.ihp::after{content:"";position:absolute;left:0;right:0;bottom:0;height:min(90px,12%);z-index:3;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.35) 50%,var(--bg) 100%)}
/* The navbar: the same width as the page's content container (the hero's headline edge), whether
   scrolled or not. At the top there's no background and no side padding: the brand sits flush with
   the container's left edge, the Download button with its right. Once the page scrolls, a plain
   solid panel forms at that same width and the items step in by its padding (transform only).
   No glass, no shadows. Outer radius = the button's 8px + its 12px inset, so the corners nest. */
.ihp>.nav{--px-l:18px;--px-r:12px;
  inset:14px var(--gut) auto var(--gut);max-width:var(--wide);margin:0 auto;border-radius:20px;
  background:none;-webkit-backdrop-filter:none;backdrop-filter:none}
.ihp>.nav::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;
  background:#1a1a1b;border:1px solid #2a2a2d;opacity:0;transform:scale(1.025,1.12);
  transition:opacity .2s cubic-bezier(.23,1,.32,1),transform .2s cubic-bezier(.23,1,.32,1)}
.ihp>.nav.scrolled::before,.ihp>.nav.open::before{opacity:1;transform:none;transition-duration:.32s}
.ihp>.nav .brand,.ihp>.nav ul li:last-child{transition:transform .4s cubic-bezier(.23,1,.32,1)}
.ihp>.nav.scrolled .brand{transform:translateX(var(--px-l))}
.ihp>.nav.scrolled ul li:last-child{transform:translateX(calc(var(--px-r) * -1))}
@media (prefers-reduced-motion:reduce){.ihp>.nav::before{transform:none}.ihp>.nav .brand,.ihp>.nav ul li:last-child{transition-duration:0s}}
.ihp>.nav .wrap{height:58px;max-width:none;padding:0}
.ihp>.nav ul{align-items:center;gap:28px;font-size:14.5px;color:#fff}
/* on wide screens the links sit on the bar's true centre, the Download button at its right edge;
   the list spans the bar, so only its items take the pointer and the brand stays clickable */
@media (min-width:900.02px){
  .ihp>.nav ul{position:absolute;inset:0;margin:0;justify-content:center;pointer-events:none}
  .ihp>.nav ul li{pointer-events:auto}
  .ihp>.nav ul li:last-child{position:absolute;right:0}
}
@media (hover:hover) and (pointer:fine){.ihp>.nav ul a:not(.btn):hover{color:#fff;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px}}
.ihp>.nav .btn{margin:0;height:34px;padding:0 14px;font-size:14px}
.ihp>.nav .btn svg{width:14px;height:14px}
.ihp-menu{display:none;margin-left:auto;width:38px;height:38px;border:1px solid var(--line-2);border-radius:var(--r-btn);background:rgba(255,255,255,.04);color:var(--ink);cursor:pointer;place-items:center}
.ihp-menu svg{width:18px;height:18px}
@media (max-width:900px){
  .ihp-menu{display:grid}
  .ihp>.nav{inset:10px 10px auto 10px;max-width:none;border-radius:16px}
  .ihp>.nav.scrolled .brand,.ihp>.nav.scrolled ul li:last-child{transform:none}
  .ihp>.nav .wrap{height:54px;padding:0 8px 0 14px}
  .ihp-menu{border-radius:8px}
  .ihp>.nav ul{display:flex;position:absolute;left:-1px;right:-1px;top:calc(100% + 8px);flex-direction:column;align-items:stretch;gap:0;margin:0;padding:6px 18px 18px;
    background:#1a1a1b;border:1px solid #2a2a2d;border-radius:16px;font-size:17px}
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
.ihp-side .btn{margin-top:28px;background:#fcfcfc;color:#0e0e0f}
.ihp-side .btn:hover{background:var(--btn-hover)}
.ihp-side .btn-note{color:#fff}
.ihp-note[data-for]{display:none}
html[data-os="mac"] .ihp-note[data-for="mac"],html[data-os="windows"] .ihp-note[data-for="windows"],html[data-os="linux"] .ihp-note[data-for="linux"],html:is(:not([data-os]),[data-os="other"]) .ihp-note[data-for="other"]{display:block}

/* The caption: the views' names on the window's left edge.
   Each button is 44px tall around its small word; the first one's padding hangs outside the edge. */
.ihcap{position:relative;z-index:2;display:flex;margin-top:64px;
  color:#8e8e94;font:400 13px/20px var(--sans);text-shadow:0 0 10px rgba(0,0,0,.55)}
.ihcap-names{display:flex;flex:none;margin-left:-10px}
.ihcap-names button{position:relative;height:44px;min-width:44px;padding:0 10px;border:0;background:none;color:inherit;font:inherit;text-shadow:inherit;
  white-space:nowrap;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;outline:none;transition:color .4s ease}
.ihcap-names button+button::before{content:"/";content:"/" / "";position:absolute;left:0;top:12px;transform:translateX(-50%);
  color:var(--ink);opacity:.28;font-weight:300;pointer-events:none}
/* The current name's own grey, a step up from the rest, is what its fill runs over, so hover and press leave it be. */
.ihcap-names button[aria-pressed="true"]{color:#a8a8ad;transition-duration:.15s}
.ihcap-names button:not([aria-pressed="true"]):active{color:var(--ink)}
@media (hover:hover){.ihcap-names button:not([aria-pressed="true"]):hover{color:var(--ink);transition-duration:.15s}}
.ihcap-names button>span{position:relative;display:inline-block;border-radius:3px}
.ihcap-names button:focus-visible>span{outline:2px solid var(--accent-2);outline-offset:4px}
/* The current name's letters fill with white, left to right, for as long as its view stays: a white
   copy lies exactly over the word and is uncovered. Left early, the fill stops where it is and fades. */
.ihcap-fill{position:absolute;inset:0;color:#fff;text-shadow:none;opacity:0;pointer-events:none;-webkit-user-select:none;user-select:none;
  transition:opacity .35s ease}
.ihcap-names button[aria-pressed="true"] .ihcap-fill{opacity:1;transition:none}
@media (prefers-reduced-motion:no-preference){.ihcap-fill{clip-path:inset(0 100% 0 0)}}
@media (prefers-reduced-motion:reduce){.ihcap-names button[aria-pressed="true"]{color:#fff}}
.ihcap+.ihp-frame{margin-top:8px}
@media (max-width:900px){.ihcap{margin-top:40px}}
@media (prefers-reduced-motion:no-preference){.ihcap{animation:ihp-up .9s 1.4s cubic-bezier(.2,.7,.2,1) both;--y:12px}}

.ihp-frame{position:relative;margin-top:20px;padding:10px 10px 0;border:1px solid rgba(255,255,255,.12);border-bottom:0;border-radius:18px 18px 0 0;
  background:rgba(255,255,255,.04);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
/* On load, once, in the Creative Engine tag's hand: the light rises out of the dark; the
   headline's letters rise one after another out of a warm blur, glowing amber, and cool to
   white; the lede follows word by word; the button rises; the note types itself in; then the
   app window lifts into place and the caption settles over it. */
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
  .ihp-in{padding-top:120px}}
/* On a phone the outer corner is the window's corner plus the padding and the 1px border, so both curves share one centre. */
@media (max-width:620px){.ihp-frame{--r-card:8px;--pad:4px;margin-top:16px;padding:var(--pad) var(--pad) 0;
  border-top-left-radius:calc(var(--r-card) + var(--pad) + 1px);border-top-right-radius:calc(var(--r-card) + var(--pad) + 1px)}}
`;

const HEAD = ["If you can imagine it,", "you can build it."];
const LEDE = "A new way to design, build and publish high-quality marketing websites with AI.";
// One line per system: <html data-os> (the site's Cloudflare Worker says it) shows the visitor's own.
const NOTES = [["mac", "For Mac with Apple silicon"], ["windows", "For Windows 10 and 11"], ["linux", "For Ubuntu and Debian"], ["other", "For Mac, Windows and Linux"]] as const;

const VIEWS: { id: View; label: string; note: string }[] = [
  { id: "layers", label: "Layers", note: "Every page and section, beside the live preview." },
  { id: "canvas", label: "Canvas", note: "The whole page laid out side by side, frame by frame." },
  { id: "data", label: "Data", note: "Account requests and sales notes the page collects." },
  { id: "analytics", label: "Analytics", note: "Who came, how far they read, and who signed up." },
];

// How long each view stays (ms): just past the end of its own animation. A fresh window's first
// Layers also waits for it to lift into place.
const HOLD: Partial<Record<View, number>> = { layers: 4200, canvas: 3000, data: 2900, analytics: 5400 };
const FIRST_HOLD = 5000;

export default function InboxHero() {
  const [open, setOpen] = useState(false);
  // The navbar's panel shows once the page has scrolled at all.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const close = () => setOpen(false);
  // The bar's and the hero's Download glide down to the closing download section (#download), where each system's file
  // and the Windows guide are: never a file straight away (the owner, 21 Dec 2026).
  const toDownload = (e: MouseEvent) => {
    // To the section's heading, just under the bar, so its three download cards are on screen (the owner, 21 Dec 2026:
    // the section's top left them below the fold).
    const target = document.querySelector("#download .sk-hd") ?? document.getElementById("download") ?? document.querySelector(".sk");
    setOpen(false);
    if (!target) return;
    e.preventDefault();
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const go = (behavior: ScrollBehavior) => {
      const bar = document.querySelector("nav.nav")?.getBoundingClientRect().bottom ?? 80;
      // The heading under the bar; on a screen too short for it and the cards, the cards' bottom on screen instead.
      const cards = document.querySelector("#download .sk-doors")?.getBoundingClientRect();
      const off = Math.max(target.getBoundingClientRect().top - bar - 40, cards === undefined ? -Infinity : cards.bottom - window.innerHeight + 24);
      if (Math.abs(off) > 4) window.scrollTo({ top: window.scrollY + off, behavior });
    };
    go(smooth ? "smooth" : "auto");
    // The sections it passes settle as it scrolls (a fresh load's first click landed 150px short): put it right once it ends.
    let fixed = false;
    const settle = () => { if (fixed) return; fixed = true; window.removeEventListener("scrollend", settle); go("auto"); };
    window.addEventListener("scrollend", settle);
    setTimeout(settle, 1400);
    history.replaceState(null, "", "#download");
  };
  const [vi, setVi] = useState(0);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const fillRefs = useRef<(HTMLElement | null)[]>([]);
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
  // Each change of view, its own or a press, starts a fresh count, and the
  // current name's letters fill over exactly that time. With reduced motion only a press moves it.
  useEffect(() => {
    if (!seen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const hold = (moved || vi !== 0 ? HOLD[VIEWS[vi].id] : FIRST_HOLD) ?? FIRST_HOLD;
    const word = fillRefs.current[vi];
    word?.getAnimations().forEach((a) => a.cancel());
    const fill = word?.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], { duration: hold, fill: "forwards" });
    const t = window.setTimeout(() => {
      setVi((vi + 1) % VIEWS.length);
      setMoved(true);
    }, hold);
    return () => {
      clearTimeout(t);
      if (fill?.playState === "running") fill.pause();
    };
  }, [seen, vi, moved]);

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
      <nav className={`nav${open ? " open" : ""}${scrolled ? " scrolled" : ""}`} aria-label="Main">
        <div className="wrap wide">
          <a className="brand" href="#logo" aria-label="OriginKit home" onClick={close}>
            <img src="/originkit-logo.svg" alt="" width="26" height="25" />
            OriginKit
          </a>
          <button className="ihp-menu" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
          <ul>
            <li><a href="#showcase" onClick={close}>Showcase</a></li>
            <li><a href="#our-system" onClick={close}>Our system</a></li>
            <li><a href="https://discord.gg/kgGCR5b6gC" target="_blank" rel="noopener" onClick={close}>Join Discord</a></li>
            <li><a className="btn" href="#download" onClick={toDownload}>Download</a></li>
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
            <a className="btn" href="#download" onClick={toDownload}>Download</a>
            {NOTES.map(([os, note]) => (
              <p key={os} className="btn-note ihp-note" data-for={os}>
                <span className="sr-only">{note}</span>
                <span aria-hidden="true">
                  {note.split("").map((c, i) => (
                    <span key={i} className="c" style={{ "--i": i } as CSSProperties}>{c}</span>
                  ))}
                </span>
              </p>
            ))}
          </div>
        </div>

        <div className="ihcap">
          <div className="ihcap-names" role="group" aria-label="Choose what the app window shows">
            {VIEWS.map((v, i) => (
              <button
                key={v.id}
                ref={(el) => { btnRefs.current[i] = el; }}
                type="button"
                aria-pressed={i === vi}
                onClick={() => { if (i !== vi) { setVi(i); setMoved(true); } }}
                onKeyDown={(e) => onKey(e, i)}
              >
                <span>
                  {v.label}
                  <span className="ihcap-fill" aria-hidden="true" ref={(el) => { fillRefs.current[i] = el; }}>{v.label}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Only the picture of the app is an image; the caption's buttons sit outside it. */}
        <div className="ihp-frame" role="img" aria-label={`The OriginKit app, showing ${cur.label}: ${cur.note}`}>
          <AppWindow view={cur.id} />
        </div>
      </div>

    </section>
  );
}
