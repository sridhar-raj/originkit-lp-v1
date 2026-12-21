"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Built with OriginKit, the tall wall: the copy sits at the top over a dark fall-off, and the
// sites made in OriginKit fill the section as big, uncropped tiles in four drifting rows,
// clear and undimmed toward the bottom. `mark` draws the word "OriginKit" (each option its
// own animation); it gets `live` (on screen and motion allowed), `seen` and `still`.

const WORKS = [
  "/uploads/image-171d587f.png", // Relay
  "/uploads/image-e36b5786.png", // Strider
  "/uploads/image-a919b394.png", // Oriel Motion
  "/uploads/image-467ddf62.png", // Errand
  "/uploads/image-37cc613e.png", // Sundial
  "/uploads/game-night.jpg", // Rollhouse, Game night anywhere
  "/uploads/tolerance-bento.jpg", // Pulseboard, product data on one board
  "/uploads/studio-bento.jpg", // OriginKit Studio bento
  "/uploads/somna-bento.jpg", // Somna bento
  "/uploads/iris-ai-assistant.jpg", // Iris AI assistant hero
  "/uploads/image-3aa92bb1.png", // Support desk bento, Your entire support desk. One platform.
];

const ROWS = [
  { start: 0, dir: -1, secs: 140 },
  { start: 3, dir: 1, secs: 170 },
  { start: 1, dir: -1, secs: 150 },
  { start: 2, dir: 1, secs: 180 },
  { start: 4, dir: -1, secs: 160 },
];

export type MarkState = { live: boolean; seen: boolean; still: boolean };

const css = `
.bwt{padding:0;background:#050505}
.bwt-stage{--H:clamp(1100px,100vw,1400px);--gap:16px;position:relative;height:var(--H);overflow:hidden;container-type:inline-size;
  display:flex;flex-direction:column;justify-content:flex-start;gap:var(--gap)}
.bwt-row{height:calc((var(--H) - var(--gap) * 4) / 5);flex:none;display:flex;width:max-content;animation:bwt-left var(--secs) linear infinite;will-change:transform}
.bwt-row[data-dir="1"]{animation-name:bwt-right}
.bwt-set{display:flex;gap:var(--gap);padding-right:var(--gap);height:100%}
.bwt-tile{height:100%;width:auto;flex:none;border-radius:14px;overflow:hidden;background:#161616;
  box-shadow:0 0 0 1px rgba(255,255,255,.07),0 30px 60px -30px rgba(0,0,0,.9)}
.bwt-tile img{height:100%;width:auto;max-width:none;display:block}
.bwt.paused .bwt-row{animation-play-state:paused}
@keyframes bwt-left{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes bwt-right{from{transform:translateX(-50%)}to{transform:translateX(0)}}

/* dark only at the top, behind the copy; from just past the middle down the works are clear */
.bwt-shade{position:absolute;inset:0;z-index:2;pointer-events:none;background:
  radial-gradient(60% 26% at 50% 18%,rgba(5,5,5,.7),transparent 100%),
  linear-gradient(180deg,#050505 0%,rgba(5,5,5,.94) 14%,rgba(5,5,5,.86) 30%,rgba(5,5,5,.4) 38%,transparent 44%)}

.bwt-copy{position:absolute;z-index:3;left:0;right:0;top:clamp(96px,9cqw,140px);display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 var(--gut)}
.bwt-pre{margin:0;font:500 clamp(22px,2.6cqw,36px)/1.1 var(--sans);letter-spacing:-.025em;color:#f1eee9;
  opacity:0;transform:translateY(10px);transition:opacity .9s ease,transform .9s cubic-bezier(.16,1,.3,1)}
.bwt-mark{margin:clamp(2px,.4cqw,6px) 0 0;font:500 clamp(68px,13cqw,190px)/1.1 var(--sans);letter-spacing:-.055em}
.bwt-sub{margin:clamp(14px,1.4cqw,22px) 0 0;font:400 clamp(16px,1.35cqw,19px)/1.4 var(--sans);letter-spacing:-.01em;color:rgba(241,238,233,.66);
  opacity:0;transform:translateY(8px);transition:opacity .9s ease 1s,transform .9s ease 1s}
.bwt.seen .bwt-pre,.bwt.seen .bwt-sub{opacity:1;transform:none}

@media (max-width:900px){
  .bwt-stage{--H:960px;--gap:10px}
  .bwt-tile{border-radius:10px}
  .bwt-copy{top:80px}
  .bwt-mark{font-size:clamp(60px,18vw,96px)}
  .bwt-copy{top:64px}
  .bwt-shade{background:linear-gradient(180deg,#050505 0%,rgba(5,5,5,.96) 26%,rgba(5,5,5,.88) 36%,rgba(5,5,5,.3) 42%,transparent 47%)}
}
/* three rows: bigger tiles, the stage only as tall as the rows, and a taller fade behind the copy */
/* the rows start lower, so the first row's lower edge clears the fade under the copy */
.bwt--three .bwt-stage{--row:clamp(260px,27cqw,380px);--lift:clamp(200px,22vw,320px);padding-top:var(--lift);box-sizing:border-box;
  --H:calc(var(--lift) + var(--row) * 3 + var(--gap) * 2)}
.bwt--three .bwt-row{height:var(--row)}
.bwt--three .bwt-shade{background:
  radial-gradient(60% 34% at 50% 24%,rgba(5,5,5,.7),transparent 100%),
  linear-gradient(180deg,#050505 0,rgba(5,5,5,.94) 12cqw,rgba(5,5,5,.84) 25cqw,rgba(5,5,5,.38) 32cqw,transparent 38cqw)}
@media (max-width:900px){
  /* on phones the copy runs to three lines: the rows start below it, and the fade holds until they do */
  .bwt--three .bwt-stage{--row:150px;--lift:270px}
  .bwt--three .bwt-shade{background:linear-gradient(180deg,#050505 0,rgba(5,5,5,.96) 230px,rgba(5,5,5,.6) 270px,transparent 310px)}
  .bwt-sub{color:rgba(241,238,233,.8);max-width:30ch}
}
@media (prefers-reduced-motion:reduce){.bwt-row{animation:none}}
`;

// each row gets its own sites, so no site shows in two rows
function Row({ dir, secs, index, count }: (typeof ROWS)[number] & { index: number; count: number }) {
  const mine = WORKS.filter((_, i) => i % count === index);
  // each site once per pass; the second copy below only closes the loop off screen
  const own = mine;
  const set = (copy: number) => (
    <div className="bwt-set" aria-hidden={copy > 0 || undefined}>
      {own.map((src, i) => (
        <div key={i} className="bwt-tile">
          {/* eager, since lazy would pop in as the rows drift into view; low priority so the hero loads first */}
          <img src={src} alt="" loading="eager" decoding="async" fetchPriority="low" />
        </div>
      ))}
    </div>
  );
  return (
    <div className="bwt-row" data-dir={dir} style={{ ["--secs" as any]: `${secs}s` }}>
      {set(0)}
      {set(1)}
    </div>
  );
}

export default function BuiltWallTop({ mark, sub = "Real pages, each made in one live session.", rows = 5 }: { mark: (s: MarkState) => ReactNode; sub?: string; rows?: 3 | 5 }) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  const [active, setActive] = useState(true);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setStill(matchMedia("(prefers-reduced-motion: reduce)").matches);
    const io = new IntersectionObserver(([e]) => {
      setInView(e.isIntersecting);
      if (e.isIntersecting) setSeen(true);
    }, { threshold: 0.1 });
    io.observe(el);
    const stop = (window as any).originkitMotion?.watch(el, ({ active }: { active: boolean }) => setActive(active));
    return () => { io.disconnect(); stop?.(); };
  }, []);

  const live = inView && active && !still;

  return (
    <section ref={ref} className={`ks bwt${rows === 3 ? " bwt--three" : ""}${seen ? " seen" : ""}${!live ? " paused" : ""}`}>
      <style>{css}</style>
      <div className="bwt-stage">
        {ROWS.slice(0, rows).map((r, i) => <Row key={i} {...r} index={i} count={Math.min(rows, WORKS.length)} />)}
        <div className="bwt-shade" />
        <div className="bwt-copy">
          <p className="bwt-pre">Built with</p>
          <h2 className="bwt-mark" aria-label="Built with OriginKit">{mark({ live, seen, still })}</h2>
          <p className="bwt-sub">{sub}</p>
        </div>
      </div>
    </section>
  );
}
