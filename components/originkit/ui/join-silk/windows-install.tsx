"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// The Windows card's Download: starts the installer download (once its address is set below) and opens
// a short guide through Windows' first-run screens, SmartScreen's "More info" and "Run anyway" among them.
// Placeholder: put the installer's real address here; until then the button only opens the guide.
const WINDOWS_DOWNLOAD_URL = "";
const FILE = "OriginKit-Setup.exe";

const css = `
.wi-dlg{width:min(920px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);margin:auto;padding:0;border:0;border-radius:18px;
  background:#f6efe7;color:#1a1310;overflow:hidden;font-family:var(--sans)}
.wi-dlg::backdrop{background:rgba(14,14,15,.62)}
.wi-dlg[open]{display:grid;grid-template-columns:260px minmax(0,1fr);animation:wi-in .22s cubic-bezier(.23,1,.32,1)}
.wi-dlg[open]::backdrop{animation:wi-fade .22s ease}
@keyframes wi-in{from{opacity:0;transform:translateY(8px) scale(.97)}}
@keyframes wi-fade{from{opacity:0}}

.wi-side{display:flex;flex-direction:column;padding:28px 20px 24px 24px;border-right:1px solid rgba(26,19,16,.12)}
.wi-dlg h2,.wi-dlg h3{color:#1a1310;max-width:none}
.wi-dlg[open]{grid-template-rows:minmax(0,1fr)}
.wi-main{overflow-y:auto}
.wi-side h2{margin-top:4px;font:600 24px/1.15 var(--sans);letter-spacing:-.03em}
.wi-side>p{margin-top:8px;font-size:14px;line-height:1.5;color:#5a4639}
.wi-steps{display:flex;flex-direction:column;gap:2px;margin-top:24px;list-style:none;padding:0}
.wi-step{display:flex;align-items:center;gap:12px;width:100%;padding:10px 10px;border-radius:10px;text-align:left;font:500 14px/1.3 var(--sans);color:#6b5548;
  background:transparent;border:0;cursor:pointer;transition:background-color .15s ease,color .15s ease}
.wi-step i{display:grid;place-items:center;flex:none;width:24px;height:24px;border-radius:50%;font:500 12px/1 var(--mono);font-style:normal;
  box-shadow:inset 0 0 0 1px rgba(26,19,16,.22);transition:background-color .15s ease,color .15s ease,box-shadow .15s ease}
.wi-step[aria-current="step"]{background:rgba(26,19,16,.07);color:#1a1310}
.wi-step[aria-current="step"] i{background:#1a1310;color:#fff6ef;box-shadow:none}
.wi-step.done i{background:var(--accent);color:#fff;box-shadow:none}
@media (hover:hover) and (pointer:fine){.wi-step:hover{background:rgba(26,19,16,.05);color:#1a1310}}
.wi-step:active{background:rgba(26,19,16,.09)}
.wi-step:focus-visible,.wi-x:focus-visible,.wi-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

.wi-main{position:relative;display:flex;flex-direction:column;min-width:0;padding:24px 28px 24px}
.wi-x{position:absolute;top:14px;right:14px;display:grid;place-items:center;width:36px;height:36px;border-radius:10px;border:0;background:transparent;color:#5a4639;cursor:pointer;
  transition:background-color .15s ease,color .15s ease,transform .16s cubic-bezier(.23,1,.32,1)}
@media (hover:hover) and (pointer:fine){.wi-x:hover{background:rgba(26,19,16,.07);color:#1a1310}}
.wi-x:active{transform:scale(.94)}
.wi-x svg{width:16px;height:16px}

/* the stage: a quiet desk with the Windows screen of this step on it */
.wi-stage{position:relative;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;height:clamp(240px,calc(100dvh - 330px),330px);margin-top:28px;border-radius:12px;overflow:hidden;
  background:linear-gradient(160deg,#2b3a4a,#16202b 60%,#101820)}
.wi-shot{grid-area:1/1;display:flex;justify-content:center;width:100%;animation:wi-shot .26s cubic-bezier(.23,1,.32,1)}
@keyframes wi-shot{from{opacity:0;transform:translateY(6px);filter:blur(2px)}}

.wi-copy{margin-top:22px;min-height:56px}
.wi-copy h3{margin-top:0;font:600 20px/1.25 var(--sans);letter-spacing:-.02em}
.wi-copy p{margin-top:6px;font-size:15px;line-height:1.5;color:#5a4639;max-width:56ch}
.wi-copy b{font-weight:600;color:#1a1310}

.wi-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:20px;padding-top:18px;border-top:1px solid rgba(26,19,16,.12)}
.wi-btn{display:inline-flex;align-items:center;justify-content:center;height:44px;padding:0 20px;border-radius:10px;border:0;font:500 15px/1 var(--sans);cursor:pointer;
  background:#1a1310;color:#fff6ef;transition:background-color .15s ease,color .15s ease,opacity .15s ease,transform .16s cubic-bezier(.23,1,.32,1)}
@media (hover:hover) and (pointer:fine){.wi-btn:hover{background:#3a2a22}.wi-btn.ghost:hover{background:rgba(26,19,16,.07)}}
.wi-btn:active{transform:scale(.97)}
.wi-btn.ghost{background:transparent;color:#1a1310}
.wi-btn:disabled{opacity:.35;cursor:default;transform:none;background:transparent}
.wi-count{font:500 12px/1 var(--mono);letter-spacing:.08em;color:#6b5548}

/* the Windows screens, drawn as they look */
.ws{width:440px;max-width:calc(100% - 32px);font-family:"Segoe UI",var(--sans);text-align:left}
.ws-smart{background:#0067b8;color:#fff;padding:22px 24px 20px;border-radius:2px}
.ws-smart h4{font:300 26px/1.15 "Segoe UI",var(--sans);letter-spacing:-.01em}
.ws-smart p{margin-top:14px;font-size:13px;line-height:1.45;opacity:.95}
.ws-meta{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;margin-top:12px;font-size:13px}
.ws-link{display:inline-block;margin-top:10px;font-size:13px;text-decoration:underline;text-underline-offset:2px}
.ws-btns{display:flex;justify-content:flex-end;gap:10px;margin-top:56px}
.ws-btns span{display:inline-flex;align-items:center;height:32px;padding:0 18px;border:2px solid rgba(255,255,255,.9);font-size:13px;font-weight:600}
/* the one thing to press, ringed in the site's orange */
.ws-hot{position:relative;border-radius:3px;box-shadow:0 0 0 3px var(--accent)}
.ws-hot::after{content:"";position:absolute;inset:-3px;border-radius:5px;box-shadow:0 0 0 0 rgba(253,90,30,.55);animation:ws-ping 1.8s cubic-bezier(.23,1,.32,1) infinite}
@keyframes ws-ping{to{box-shadow:0 0 0 12px rgba(253,90,30,0)}}

.ws-dl{background:#fbfbfb;color:#1b1b1b;border-radius:8px;padding:14px;border:1px solid rgba(0,0,0,.08)}
.ws-dl header{display:flex;justify-content:space-between;font-size:13px;font-weight:600}
.ws-dl header span{font-weight:400;color:#616161}
.ws-file{display:flex;align-items:center;gap:12px;margin-top:12px;padding:10px;border-radius:6px;background:#f0f0f0}
.ws-file i{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:4px;background:#fff;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.ws-file i img{width:16px;height:16px}
.ws-file div{flex:1;min-width:0;font-size:13px}
.ws-file div span{display:block;margin-top:2px;font-size:12px}
.ws-file div span.hot{display:inline-block;margin-top:6px;padding:1px 4px;color:#0067b8;text-decoration:underline;text-underline-offset:2px}

.ws-uac{background:#f3f3f3;color:#1b1b1b;border-radius:8px;overflow:hidden;border:1px solid rgba(0,0,0,.1)}
.ws-uac header{padding:14px 18px;background:#fff;font-size:13px}
.ws-uac h4{padding:16px 18px 0;font:600 17px/1.3 "Segoe UI",var(--sans)}
.ws-app{display:flex;align-items:center;gap:12px;padding:14px 18px}
.ws-app img{width:30px;height:30px}
.ws-app div{font-size:13px;line-height:1.45}
.ws-app div span{display:block;color:#616161}
.ws-yn{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:6px 18px 18px}
.ws-yn span{display:grid;place-items:center;height:32px;border-radius:4px;font-size:13px;background:#fff;box-shadow:inset 0 0 0 1px rgba(0,0,0,.14)}
.ws-yn span.hot{background:#0067b8;color:#fff;box-shadow:0 0 0 3px var(--accent)}

@media (max-width:760px){
  .wi-dlg[open]{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;overflow-y:auto}
  .wi-side{padding:22px 20px 0;border-right:0}
  .wi-side h2{font-size:20px;margin-top:14px;padding-right:40px}
  .wi-steps{flex-direction:row;gap:6px;margin-top:16px}
  .wi-step{width:auto;padding:6px}
  .wi-step span{display:none}
  .wi-main{padding:8px 20px 20px}
  .wi-stage{height:290px;margin-top:12px}
  .wi-main{overflow-y:visible}
  .wi-x{top:16px;right:14px}
  .ws-smart h4{font-size:21px}
  .ws-btns{margin-top:32px}
}
@media (prefers-reduced-motion:reduce){
  .wi-dlg[open],.wi-shot{animation:wi-fade .15s ease}
  .ws-hot::after{animation:none}
  .wi-btn:active,.wi-x:active{transform:none}
}
`;

const win = <img src="/icons/brand/windows-11.svg" alt="" width={16} height={16} />;

function Smart({ more }: { more?: boolean }) {
  return (
    <div className="ws ws-smart" aria-hidden="true">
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

const STEPS: { title: string; label: string; body: ReactNode; shot: ReactNode }[] = [
  {
    label: "Open the installer",
    title: "Open the installer",
    body: <>Open <b>{FILE}</b> from your downloads.</>,
    shot: (
      <div className="ws ws-dl" aria-hidden="true">
        <header>Downloads <span>Today</span></header>
        <div className="ws-file">
          <i>{win}</i>
          <div>{FILE}<span className="hot ws-hot">Open file</span></div>
        </div>
      </div>
    ),
  },
  {
    label: "Click More info",
    title: "Click More info",
    body: <>Windows hasn&apos;t met OriginKit yet. Click <b>More info</b>.</>,
    shot: <Smart />,
  },
  {
    label: "Click Run anyway",
    title: "Click Run anyway",
    body: <>Click <b>Run anyway</b>. You&apos;ll only see this once.</>,
    shot: <Smart more />,
  },
  {
    label: "Allow and install",
    title: "Click Yes",
    body: <>OriginKit installs and opens.</>,
    shot: (
      <div className="ws ws-uac" aria-hidden="true">
        <header>User Account Control</header>
        <h4>Do you want to allow this app to make changes to your device?</h4>
        <div className="ws-app">
          <img src="/icons/brand/windows-11.svg" alt="" width={30} height={30} />
          <div>{FILE}<span>Publisher: Unknown</span></div>
        </div>
        <div className="ws-yn"><span className="hot">Yes</span><span>No</span></div>
      </div>
    ),
  },
];

export default function WindowsInstall({ children }: { children: ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const last = STEPS.length - 1;

  const open = () => {
    if (WINDOWS_DOWNLOAD_URL) {
      const a = document.createElement("a");
      a.href = WINDOWS_DOWNLOAD_URL;
      a.download = FILE;
      a.click();
    }
    setStep(0);
    dlg.current?.showModal();
  };
  const close = () => dlg.current?.close();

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
      <button
        type="button"
        className="btn transition-[background-color,color,transform] duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:brightness-110 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[var(--accent)]"
        aria-haspopup="dialog"
        onClick={open}
      >
        {children}
      </button>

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
                  aria-label={`Step ${i + 1}: ${x.label}`}
                  onClick={() => setStep(i)}
                >
                  <i>{i < step ? "✓" : i + 1}</i>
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

          <div className="wi-stage">
            <div className="wi-shot" key={step}>{s.shot}</div>
          </div>

          <div className="wi-copy" aria-live="polite">
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </div>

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
