"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import DownloadButton from "@/components/originkit/ui/join-silk/download-button";

// The Windows card's Download: starts the installer's download and, over the page, opens
// a short guide through Windows' first-run screens, SmartScreen's "More info" and "Run anyway" among them.
// Dark take: near-black surfaces, light text, quiet solid borders, a white primary button, black and white ticks for done, orange only for what to press.
// defaultOpen shows it open on load, so the Canvas design can be judged in place.
// Anything may open it by sending "originkit:windows-guide"; since 21 Dec 2026 the hero and the bar only glide down here.
const FILE = "OriginKit-setup.exe";

const css = `
.wi-dlg{width:min(880px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);margin:auto;padding:0;border:1px solid #2a2a2d;border-radius:18px;
  background:#141414;color:#f7f7f7;overflow:hidden;font-family:var(--sans);box-shadow:none}
.wi-dlg::backdrop{background:rgba(0,0,0,.66)}
.wi-dlg[open]{display:grid;grid-template-columns:248px minmax(0,1fr);grid-template-rows:minmax(0,1fr);animation:wi-in .22s cubic-bezier(.23,1,.32,1)}
.wi-dlg[open]::backdrop{animation:wi-fade .22s ease}
@keyframes wi-in{from{opacity:0;transform:translateY(8px) scale(.97)}}
@keyframes wi-fade{from{opacity:0}}

.wi-side{display:flex;flex-direction:column;padding:28px 16px 24px 20px;background:#1a1a1b;border-right:1px solid #2a2a2d}
.wi-dlg h2{color:#f7f7f7;max-width:none}
.wi-side h2{margin:0 0 0 4px;font:600 22px/1.15 var(--sans);letter-spacing:-.03em}
.wi-steps{display:flex;flex-direction:column;gap:2px;margin:22px 0 0;list-style:none;padding:0}
.wi-step{display:flex;align-items:center;gap:12px;width:100%;padding:10px;border-radius:10px;text-align:left;font:500 14px/1.3 var(--sans);color:#b7b7b8;
  background:transparent;border:0;cursor:pointer;transition:background-color .15s ease,color .15s ease}
.wi-step i{display:grid;place-items:center;flex:none;width:24px;height:24px;border-radius:50%;font:500 12px/1 var(--mono);font-style:normal;
  border:1px solid #3c3d3e;color:#b7b7b8;transition:background-color .15s ease,color .15s ease,border-color .15s ease}
.wi-step[aria-current="step"]{background:#232325;color:#f7f7f7}
.wi-step[aria-current="step"] i{background:#f7f7f7;border-color:#f7f7f7;color:#141414}
.wi-step.done:not([aria-current]) i{background:#000;border-color:#f7f7f7;color:#fff}
.wi-step i svg{width:12px;height:12px}
@media (hover:hover) and (pointer:fine){.wi-step:hover{background:#1f1f21;color:#f7f7f7}}
.wi-step:active{background:#2a2a2d}
.wi-step:focus-visible,.wi-x:focus-visible,.wi-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

.wi-main{position:relative;display:flex;flex-direction:column;min-width:0;padding:18px 28px 24px;overflow-y:auto}
/* the info tag: why Windows shows these screens, on one line with the close button */
.wi-tag{display:inline-flex;align-items:center;align-self:flex-start;gap:7px;min-height:28px;margin-right:36px;padding:5px 11px 5px 8px;border-radius:8px;
  background:#232325;border:1px solid #3c3d3e;font:500 13px/1.25 var(--sans);color:#f7f7f7}
.wi-tag svg{flex:none;width:15px;height:15px;color:#b7b7b8}
.wi-x{position:absolute;top:14px;right:14px;display:grid;place-items:center;width:36px;height:36px;border-radius:10px;border:0;background:transparent;color:#b7b7b8;cursor:pointer;
  transition:background-color .15s ease,color .15s ease,transform .16s cubic-bezier(.23,1,.32,1)}
@media (hover:hover) and (pointer:fine){.wi-x:hover{background:#232325;color:#f7f7f7}}
.wi-x:active{transform:scale(.94)}
.wi-x svg{width:16px;height:16px}

/* the stage: a dark desk with the Windows screen of this step on it */
.wi-stage{position:relative;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;height:clamp(240px,calc(100dvh - 300px),340px);margin-top:18px;flex:none;border-radius:12px;overflow:hidden;
  background:#1a1a1b;border:1px solid #2a2a2d}
.wi-shot{grid-area:1/1;display:flex;justify-content:center;width:100%;animation:wi-shot .26s cubic-bezier(.23,1,.32,1)}
@keyframes wi-shot{from{opacity:0;transform:translateY(6px);filter:blur(2px)}}

.wi-copy{margin:20px 0 0;min-height:24px;font-size:16px;line-height:1.5;color:#b7b7b8;max-width:56ch}
.wi-copy b{font-weight:500;color:#f7f7f7}

.wi-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:auto;padding-top:18px;border-top:1px solid #2a2a2d}
.wi-copy+.wi-nav{margin-top:20px}
.wi-btn{display:inline-flex;align-items:center;justify-content:center;height:44px;padding:0 20px;border-radius:10px;border:0;font:500 15px/1 var(--sans);cursor:pointer;
  background:#f7f7f7;color:#141414;transition:background-color .15s ease,color .15s ease,opacity .15s ease,transform .16s cubic-bezier(.23,1,.32,1)}
@media (hover:hover) and (pointer:fine){.wi-btn:hover{background:#e4e4e6}.wi-btn.ghost:hover{background:#232325}}
.wi-btn:active{transform:scale(.97)}
.wi-btn.ghost{background:transparent;color:#f7f7f7;border:1px solid #2a2a2d}
.wi-btn:disabled{opacity:.35;cursor:default;transform:none;background:transparent}
.wi-count{font:500 12px/1 var(--mono);letter-spacing:.08em;color:#8a8a90}

/* the Windows screens, drawn as they look */
.ws-win{width:440px;max-width:calc(100% - 32px);font-family:"Segoe UI",var(--sans);text-align:left}
.ws-smart{background:#0067b8;color:#fff;padding:22px 24px 20px;border-radius:2px}
.ws-smart h4{margin:0;font:300 26px/1.15 "Segoe UI",var(--sans);letter-spacing:-.01em}
.ws-smart p{margin-top:14px;font-size:13px;line-height:1.45;opacity:.95;color:#fff}
.ws-meta{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;margin-top:12px;font-size:13px}
.ws-link{display:inline-block;margin-top:10px;font-size:13px;text-decoration:underline;text-underline-offset:2px}
.ws-btns{display:flex;justify-content:flex-end;gap:10px;margin-top:56px}
.ws-btns span{display:inline-flex;align-items:center;height:32px;padding:0 18px;border:2px solid rgba(255,255,255,.9);font-size:13px;font-weight:600}
/* the one thing to press, ringed in the site's orange (an outline, no shadow) */
.ws-hot{position:relative;border-radius:3px;outline:3px solid var(--accent);outline-offset:2px;animation:ws-ring 1.8s ease-in-out infinite}
@keyframes ws-ring{50%{outline-offset:5px;outline-color:rgba(253,90,30,.55)}}

.ws-dl{background:#fbfbfb;color:#1b1b1b;border-radius:8px;padding:14px;border:1px solid rgba(0,0,0,.08)}
.ws-dl header{display:flex;justify-content:space-between;font-size:13px;font-weight:600}
.ws-dl header span{font-weight:400;color:#616161}
.ws-file{display:flex;align-items:center;gap:12px;margin-top:12px;padding:10px;border-radius:6px;background:#f0f0f0}
.ws-file i{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:4px;background:#fff;border:1px solid rgba(0,0,0,.08)}
.ws-file i img{width:16px;height:16px}
.ws-file div{flex:1;min-width:0;font-size:13px}
.ws-file div span{display:block;margin-top:2px;font-size:12px}
.ws-file div span.hot{display:inline-block;margin-top:6px;padding:1px 4px;color:#0067b8;text-decoration:underline;text-underline-offset:2px}

@media (max-width:760px){
  .wi-dlg[open]{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;overflow-y:auto}
  .wi-side{padding:22px 20px 16px;border-right:0;border-bottom:1px solid #2a2a2d}
  .wi-side h2{font-size:20px;padding-right:40px;margin-left:0}
  .wi-steps{flex-direction:row;gap:6px;margin-top:14px}
  .wi-step{width:auto;padding:6px}
  .wi-step span{display:none}
  .wi-main{padding:16px 20px 20px;overflow-y:visible}
  .wi-stage{height:290px;margin-top:14px}
  .wi-x{top:12px;right:14px}
  .ws-smart h4{font-size:21px}
  .ws-btns{margin-top:32px}
}
@media (max-width:420px){
  .wi-btn{padding:0 16px}
  .ws-smart{padding:18px 18px 16px}
}
@media (prefers-reduced-motion:reduce){
  .wi-dlg[open],.wi-shot{animation:wi-fade .15s ease}
  .ws-hot{animation:none}
  .wi-btn:active,.wi-x:active{transform:none}
}
`;

const win = <img src="/icons/brand/windows-11.svg" alt="" width={16} height={16} />;
const check = (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 6.2l2.3 2.3 4.7-5" /></svg>
);

function Smart({ more }: { more?: boolean }) {
  return (
    <div className="ws-win ws-smart" aria-hidden="true">
      <h4>Windows protected your PC</h4>
      <p>Microsoft Defender SmartScreen prevented an unrecognised app from starting. Running this app might put your PC at risk.</p>
      {more ? (
        <div className="ws-meta"><span>App:</span><span>{FILE}</span><span>Publisher:</span><span>Unknown publisher</span></div>
      ) : (
        <span className="ws-link ws-hot">More info</span>
      )}
      <div className="ws-btns">
        {more && <span className="ws-hot">Run anyway</span>}
        <span>Don&apos;t run</span>
      </div>
    </div>
  );
}

const STEPS: { label: string; body: ReactNode; shot: ReactNode }[] = [
  {
    label: "Open the installer",
    body: <>Open <b>{FILE}</b> from your downloads.</>,
    shot: (
      <div className="ws-win ws-dl" aria-hidden="true">
        <header>Downloads <span>Today</span></header>
        <div className="ws-file">
          <i>{win}</i>
          <div>{FILE}<br /><span className="hot ws-hot">Open file</span></div>
        </div>
      </div>
    ),
  },
  {
    label: "Click More info",
    body: <>Windows hasn&apos;t met OriginKit yet. Click <b>More info</b>.</>,
    shot: <Smart />,
  },
  {
    label: "Click Run anyway",
    body: <>Click <b>Run anyway</b>. OriginKit installs and opens.</>,
    shot: <Smart more />,
  },
];

export default function WindowsInstall({ children, className = "", defaultOpen = false }: { children: ReactNode; className?: string; defaultOpen?: boolean }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const last = STEPS.length - 1;

  const open = () => {
    setStep(0);
    if (!dlg.current?.open) dlg.current?.showModal();
  };
  useEffect(() => {
    window.addEventListener("originkit:windows-guide", open);
    return () => window.removeEventListener("originkit:windows-guide", open);
  }, []);
  const close = () => dlg.current?.close();

  useEffect(() => {
    const d = dlg.current;
    if (defaultOpen && d && !d.open) d.showModal();
  }, [defaultOpen]);

  // arrows step through the guide while it's open
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setStep((s) => Math.min(last, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    d.addEventListener("keydown", onKey);
    return () => d.removeEventListener("keydown", onKey);
  }, [last]);

  const s = STEPS[step];

  return (
    <>
      <style>{css}</style>
      <DownloadButton os="windows" className={className} onStart={open}>{children}</DownloadButton>

      <dialog
        ref={dlg}
        className="wi-dlg"
        aria-labelledby="wi-h"
        onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      >
        <div className="wi-side">
          <h2 id="wi-h">Install on Windows</h2>
          <ol className="wi-steps">
            {STEPS.map((x, i) => (
              <li key={x.label}>
                <button
                  type="button"
                  className={`wi-step${i < step ? " done" : ""}`}
                  aria-current={i === step ? "step" : undefined}
                  aria-label={`${x.label}${i < step ? ", done" : ""}`}
                  onClick={() => setStep(i)}
                >
                  <i>{i < step ? check : i + 1}</i>
                  <span>{x.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="wi-main">
          <button type="button" className="wi-x" aria-label="Close" onClick={close}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
          </button>

          <p className="wi-tag">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.25" /><path d="M8 7.25v3.5M8 5.1v.05" /></svg>
            Windows shows this for apps it hasn&apos;t met yet. You&apos;ll only see it once.
          </p>

          <div className="wi-stage">
            <div className="wi-shot" key={step}>{s.shot}</div>
          </div>

          <p className="wi-copy" aria-live="polite">{s.body}</p>

          <div className="wi-nav">
            <button type="button" className="wi-btn ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
            <span className="wi-count">{step + 1} / {STEPS.length}</span>
            {step < last ? (
              <button type="button" className="wi-btn" autoFocus onClick={() => setStep(step + 1)}>Next</button>
            ) : (
              <button type="button" className="wi-btn" onClick={close}>Done</button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
