// The closing call. One wide banner with Join's dappled light; a glass tag, the headline and its line centred on it; then two glass doors in:
// download the app, or watch a session first.

import type { CSSProperties } from "react";
import SilkReveal from "@/components/originkit/ui/join-silk/reveal";
import SilkBlaze from "@/components/originkit/ui/join-silk/blaze";
import DownloadButton from "@/components/originkit/ui/join-silk/download-button";
import WindowsInstall from "@/components/originkit/ui/join-silk/windows-install-dark";

const css = `
.ks.sk{padding:164px 0 136px}
.sk-in{position:relative;z-index:1}

/* the banner: the silk fills the section edge to edge, like Join's, and opens from its centre
   as a growing circle, scrubbed by the scroll as the section comes up */
.sk-bg{position:absolute;inset:24px 18px;z-index:0;isolation:isolate;overflow:hidden;border-radius:18px;pointer-events:none;background:#0e0e0f;
  clip-path:circle(var(--sk-r,0px) at 50% 50%);will-change:clip-path}
/* Join's banner, the same: a dark centre with orange and amber in the far corners, under the dappled light */
.sk-zoom{position:absolute;inset:0;transform:scale(calc(1.18 - var(--sk-p,0) * .18));
  background:radial-gradient(56% 46% at 50% 50%,#0e0e0f 52%,transparent 100%),linear-gradient(33deg,var(--accent-2) 0%,var(--accent) 12%,#0e0e0f 27%,#0e0e0f 73%,var(--accent) 88%,var(--accent-2) 100%)}
.sk-blaze{position:absolute;inset:0}
.sk-mesh{display:block;width:100%;height:100%;opacity:0;transition:opacity 1s ease}
.sk-mesh.on{opacity:1}

/* the silk: two wide blurred layers of diagonal light drifting against each other */
.sk-silk{position:absolute;inset:-35% -25%;pointer-events:none;filter:blur(28px);will-change:transform}
.sk-silk.a{background:linear-gradient(118deg,#0d0a09 6%,#3b1407 15%,#c2410c 22%,#fd5a1e 27%,#ffb877 31%,#e5590f 35%,#2a1008 46%,#140b08 52%,#4a1a08 60%,#f06a24 68%,#ffd3a6 72%,#ff8a3d 76%,#3a1508 86%,#0d0a09 94%);
  animation:skA 22s ease-in-out infinite alternate}
.sk-silk.b{opacity:.55;mix-blend-mode:screen;background:linear-gradient(124deg,transparent 18%,rgba(255,200,150,.55) 26%,transparent 34%,transparent 58%,rgba(255,173,47,.45) 66%,transparent 74%);
  animation:skB 28s ease-in-out infinite alternate}
@keyframes skA{from{transform:translate3d(-4%,2%,0) rotate(0deg)}to{transform:translate3d(5%,-3%,0) rotate(3deg)}}
@keyframes skB{from{transform:translate3d(6%,-2%,0)}to{transform:translate3d(-6%,3%,0)}}
.sk-arcs{position:absolute;inset:0;z-index:-1;width:100%;height:100%;pointer-events:none}

.sk-hd{display:flex;flex-direction:column;align-items:center;text-align:center}
/* the heading follows Join's: same tag, headline and line */
/* the banner is dark at its centre, so its heading reads in warm white on every screen */
.sk .ks-tag{border-color:rgba(255,246,239,.3);background:rgba(14,14,15,.45);color:#fff6ef}
.sk .ks-tag::before{box-shadow:none}
.sk-hd h2{font:600 clamp(40px,6.4vw,88px)/.98 var(--sans);letter-spacing:-.06em;color:#fff6ef;max-width:18ch;text-shadow:0 2px 24px rgba(14,14,15,.55)}
.sk-hd h2 em{font-style:normal}
.sk-hd p{max-width:62ch;text-wrap:balance;margin-top:24px;font-size:17px;line-height:1.5;color:rgba(255,246,239,.86);text-shadow:0 1px 14px rgba(14,14,15,.7)}

/* the doors: one warm paper ticket, torn in three by perforated lines, notched where each folds */
.sk-doors{--nt:15px;position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));max-width:1080px;margin:72px auto 0;
  background:#f6efe7;color:#1a1310;border-radius:18px;
  box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 40px 80px -36px rgba(0,0,0,.9);
  --n:#0000 calc(var(--nt) - .5px),#000 var(--nt);
  -webkit-mask:radial-gradient(circle at 33.333% 0,var(--n)),radial-gradient(circle at 33.333% 100%,var(--n)),radial-gradient(circle at 66.667% 0,var(--n)),radial-gradient(circle at 66.667% 100%,var(--n));
  -webkit-mask-composite:source-in;
          mask:radial-gradient(circle at 33.333% 0,var(--n)),radial-gradient(circle at 33.333% 100%,var(--n)),radial-gradient(circle at 66.667% 0,var(--n)),radial-gradient(circle at 66.667% 100%,var(--n));
          mask-composite:intersect}
.sk-doors::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:.5;mix-blend-mode:multiply;
  background:radial-gradient(80% 60% at 0% 0%,rgba(255,173,47,.18),transparent 60%),radial-gradient(70% 70% at 100% 100%,rgba(253,90,30,.12),transparent 60%)}
.sk-card{position:relative;display:flex;flex-direction:column;min-width:0;padding:36px 32px 32px}
/* the real marks in their own colours: Apple's graphite apple, Windows 11's blue panes, Tux */
.sk-ic .sk-logo{display:block;flex:none;height:auto}
.sk-ic.wn .sk-logo{width:34px}
.sk-ic.lx .sk-logo{width:40px;margin-left:-2px}
.sk-foot .btn{display:inline-flex;align-items:center;gap:8px;transition:background-color .15s ease,color .15s ease,border-color .15s ease,transform .16s cubic-bezier(.23,1,.32,1)}
.sk-foot .btn:active{transform:scale(.97)}
.sk-foot .btn small{font:400 13px/1 var(--sans);opacity:.62}
/* the visitor's own system is the dark one: <html data-os>, said by the site's Cloudflare Worker before the page is
   drawn. On a phone, or in OriginKit's preview where nothing says it, the Mac's. */
html:is(:not([data-os]),[data-os="mac"],[data-os="other"]) .sk-foot .btn.mac,html[data-os="windows"] .sk-foot .btn.windows,html[data-os="linux"] .sk-foot .btn.linux{background:#1a1310;color:#fff6ef;border-color:#1a1310}
@media (hover:hover) and (pointer:fine){.sk-foot .btn:hover{background:rgba(26,19,16,.06);border-color:#1a1310}
html:is(:not([data-os]),[data-os="mac"],[data-os="other"]) .sk-foot .btn.mac:hover,html[data-os="windows"] .sk-foot .btn.windows:hover,html[data-os="linux"] .sk-foot .btn.linux:hover{background:#3a2a22}}
@media (prefers-reduced-motion:reduce){.sk-foot .btn:active{transform:none}}
.sk-soon{display:inline-flex;align-items:center;height:44px;padding:0 18px;border-radius:10px;border:1px dashed rgba(26,19,16,.3);
  font:500 15px/1 var(--sans);color:#5a4639}
.sk-card+.sk-card::before{content:"";position:absolute;left:0;top:28px;bottom:28px;border-left:2px dashed rgba(26,19,16,.2)}
.sk-top{display:flex;align-items:flex-start;justify-content:space-between}
.sk-num{display:block;font:400 64px/.8 var(--serif);letter-spacing:-.02em;color:var(--accent)}
.sk-n{display:block;margin-top:12px;font:500 11px/1 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:#6b5548}
/* the two marks sized by eye, not by box: the narrow apple larger, the wide Discord mark smaller,
   so both read the same weight, centred on one line and flush to the card's left edge */
.sk-ic{display:flex;align-items:center;height:48px;color:#1a1310}
.sk-ic svg{width:48px;height:48px}
/* the platform icons are the icon set's files, drawn in the text colour through a mask */
.sk-m{display:block;flex:none;background:currentColor;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat}
.sk-ic.ap .sk-m{width:31px;height:36px}
.sk-ic.dc svg{width:38px;height:38px}
.sk-ic img{width:22px;height:auto;display:block}
.sk-card h3{margin-top:32px;font:600 26px/1.15 var(--sans);letter-spacing:-.03em;color:#1a1310;max-width:16ch}
.sk-card>p{margin-top:10px;font-size:16px;line-height:1.5;color:#5a4639}

.sk-stage{display:flex;align-items:center;min-height:52px;margin:28px 0}
.sk-box{flex:1;display:flex;align-items:center;gap:10px;min-width:0;height:52px;padding:0 6px 0 16px;border-radius:10px;
  background:#fffaf5;border:1px solid rgba(26,19,16,.14);box-shadow:inset 0 1px 2px rgba(26,19,16,.06)}
.sk-say{flex:1;min-width:0;overflow:hidden;white-space:nowrap;font-size:15px;color:#1a1310}
.sk-say b{display:inline-block;width:1.5px;height:16px;margin-left:2px;vertical-align:-3px;background:var(--accent);animation:skc 1s steps(1) infinite}
@keyframes skc{50%{opacity:0}}
.sk-go{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:8px;background:#1a1310;color:#fff6ef}
.sk-go svg{width:14px;height:14px}
.sk-av{display:flex;align-items:center;gap:14px}
.sk-av span{display:flex}
.sk-av img{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#e8ddd2;box-shadow:0 0 0 3px #f6efe7}
.sk-av img+img{margin-left:-11px}

.sk-foot{display:flex;flex-direction:column;align-items:stretch;gap:12px;margin-top:auto;padding-top:22px;border-top:1px solid rgba(26,19,16,.12)}
.sk-card>p{margin-bottom:36px}
.sk-foot .btn{width:100%;justify-content:center;white-space:nowrap;height:44px;padding:0 8px;font-size:15px;background:transparent;color:#1a1310;border:1px solid rgba(26,19,16,.55)}
.sk-foot .btn:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.sk-foot .btn.ghost{background:#5865f2;color:#fff;box-shadow:none}
.sk-foot .btn.ghost:hover{background:#4752c4}
.sk-foot .btn.ghost svg{fill:#fff;width:18px;height:18px}

@media (max-width:900px){
  .ks.sk{padding:112px 0 120px}
  .sk-bg{inset:16px 8px;border-radius:14px}
  .sk-doors{grid-template-columns:minmax(0,1fr);margin-top:48px;
    -webkit-mask:radial-gradient(circle at 0 33.333%,var(--n)),radial-gradient(circle at 100% 33.333%,var(--n)),radial-gradient(circle at 0 66.667%,var(--n)),radial-gradient(circle at 100% 66.667%,var(--n));
    -webkit-mask-composite:source-in;
            mask:radial-gradient(circle at 0 33.333%,var(--n)),radial-gradient(circle at 100% 33.333%,var(--n)),radial-gradient(circle at 0 66.667%,var(--n)),radial-gradient(circle at 100% 66.667%,var(--n));
            mask-composite:intersect}
  .sk-card{padding:28px 24px 24px}
  .sk-card+.sk-card::before{left:24px;right:24px;top:0;bottom:auto;border-left:0;border-top:2px dashed rgba(26,19,16,.2)}
}
@media (max-width:480px){
  .sk-num{font-size:52px}
  .sk-card h3{font-size:22px}
}
/* where the browser can tie an animation to the scroll, it opens the banner itself: no script on scroll */
@supports (animation-timeline:view()){
  @media (prefers-reduced-motion:no-preference){
    .sk-bg{will-change:auto;animation:sk-open cubic-bezier(.3,.75,.45,1) both;animation-timeline:view();animation-range:cover 10vh cover 75vh}
    .sk-zoom{animation:sk-zoom cubic-bezier(.3,.75,.45,1) both;animation-timeline:view();animation-range:cover 10vh cover 75vh}
    @keyframes sk-open{from{clip-path:circle(0 at 50% 50%)}to{clip-path:circle(72% at 50% 50%)}}
    @keyframes sk-zoom{from{transform:scale(1.18)}to{transform:none}}
  }
}
@media (prefers-reduced-motion:reduce){.sk-silk,.sk-say b{animation:none}}
`;

const mark = (src: string) => <i className="sk-m" style={{ "--m": `url(${src})` } as CSSProperties} aria-hidden="true" />;
const apple = mark("/icons/brand/apple.svg");
// eslint-disable-next-line @next/next/no-img-element
const windows = <img className="sk-logo" src="/icons/brand/windows-11.svg" alt="" width={34} height={34} />;
// Tux, Linux's own penguin (Larry Ewing, drawn with The GIMP).
// eslint-disable-next-line @next/next/no-img-element
const linux = <img className="sk-logo" src="/icons/brand/tux.svg" alt="" width={40} height={47} />;

export default function JoinSilk() {
  return (
    <section className="ks sk" aria-labelledby="sk-h">
      <style>{css}</style>
      <SilkReveal className="sk-bg">
        <div className="sk-zoom">
          <SilkBlaze />
        </div>
      </SilkReveal>

      <div className="wrap wide sk-in">
          <div className="sk-hd">
            <span className="ks-tag">Begin today</span>
            <h2 id="sk-h">Let&apos;s build the next generation<br /><em>of the web.</em></h2>
            <p>Download OriginKit and join a growing community of designers, developers and creators exploring what&apos;s possible.</p>
          </div>

          <div className="sk-doors">
            <div className="sk-card">
              <div className="sk-top">
                <span className="sk-ic ap">{apple}</span>
              </div>
              <h3>Mac</h3>
              <p>Build your page in one sitting. Say it in a sentence, publish it in a click.</p>
              <div className="sk-foot">
                <DownloadButton os="mac">Download for macOS (.dmg)</DownloadButton>
              </div>
            </div>

            <div className="sk-card">
              <div className="sk-top">
                <span className="sk-ic wn">{windows}</span>
              </div>
              <h3>Windows</h3>
              <p>The same live session, on your PC. Describe it, watch it build, publish.</p>
              <div className="sk-foot">
                <WindowsInstall>Download for Windows (.exe)</WindowsInstall>
              </div>
            </div>

            <div className="sk-card">
              <div className="sk-top">
                <span className="sk-ic lx">{linux}</span>
              </div>
              <h3>Linux</h3>
              <p>For the makers who live in a terminal. The whole page, built beside you.</p>
              <div className="sk-foot">
                <DownloadButton os="linux">Download for Linux (.deb)</DownloadButton>
              </div>
            </div>
          </div>
      </div>
    </section>
  );
}
