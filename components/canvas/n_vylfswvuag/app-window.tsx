"use client";

import { useEffect, useRef } from "react";
import { ic } from "@/components/originkit/ui/inbox-hero/icons";

// The OriginKit app window for "Switch the view", drawn after the app's own screens (its
// dark tokens, tab bar, rail, editor, status bar). Its main area shows the view the hero's
// switcher picks, as the app lays each one out:
//   Layers    the Layers card beside the preview and the chat (the editor)
//   Canvas    the board: a group of frames, the page's sections, built in turn
//   Assets    the editor with the Assets popover open beside the rail
//   Data      the site's forms beside a table of entries (no chat, as in the app)
//   Analytics the numbers over a line chart with a picked day, that day, the visitor map
//             and the lists, panning down slowly; the chat offers questions
// The matching rail icon is selected and the composer follows. Views crossfade with opacity
// and transform only. It scales to its box's width and shows the top `shown` px.

export type View = "layers" | "canvas" | "assets" | "data" | "analytics";

const css = `
.aw-fit{position:relative;width:100%;overflow:hidden;border-radius:var(--r-card) var(--r-card) 0 0}
.aw-in{position:absolute;left:0;top:0;width:1120px;transform-origin:0 0;
  --b0:#131314;--b1:#1E1E1F;--b2:#242426;--b3:#29292B;--b4:#2F2F31;--b5:#363638;--b6:#3D3D40;--bi:#0F0F10;
  --l1:#2A2A2C;--l2:#303032;--l3:#404041;--l4:#4E4E51;
  --t1:#EBEBEB;--t2:#D3D3D5;--t3:#8A8C90;--t4:#77777A;--ok:#5CC98A;--ok-bg:rgb(60 180 110/.14);--bad:#F0716B;--bad-bg:rgb(240 113 107/.14);
  --act:#F2F2F2;--act-fg:#141414;--claude:#D97757;
  --v1:#F2F2F3;--v2:#C6C6C9;--v3:#9A9B9F;--v4:#6E6F73;--v5:#4B4B4F;--v6:#333336}
.aw-in svg{display:block;flex:none}
.aw-in .app{background:var(--b0);box-shadow:none;grid-template-rows:44px minmax(0,1fr) 28px;color:var(--t2);
  font:13px/1.45 var(--sans);letter-spacing:-.01em;font-feature-settings:'cv01','cv05','cv09','cv11','ss03','ss07'}
.aw-in .ib{width:32px;height:32px;display:grid;place-items:center;border-radius:10px;color:var(--t3)}
.aw-in .ib svg{width:16px;height:16px}
.aw-in .tsp{flex:1}
.aw-in .cm{width:12px;height:12px;color:var(--claude)}

/* Tab bar */
.aw-in .ts{position:relative;z-index:1;display:flex;align-items:center;padding:0 12px 0 0;background:var(--b0);font-size:13px;color:var(--t3)}
.aw-in .lt{position:absolute;left:16px;top:16px;display:flex;gap:8px}
.aw-in .lt i{width:12px;height:12px;border-radius:50%;background:#3c3c3f}
.aw-in .tbb{width:30px;height:30px;display:grid;place-items:center;border-radius:10px;color:var(--t4)}
.aw-in .tbb svg{width:16px;height:16px;stroke-width:1.75}
.aw-in .tbb.off{color:var(--l4)}
.aw-in .tbb.back{margin-left:84px}
.aw-in .tbb.fwd{margin-right:8px}
.aw-in .tbb.home{margin:0 4px 0 2px}
.aw-in .tbb.new{margin:0 4px 0 5px;color:var(--t3)}
.aw-in .tab{position:relative;width:220px;flex:none;display:flex;align-items:center;gap:10px;padding:0 9px 0 14px;color:var(--t3);white-space:nowrap}
.aw-in .tab span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.aw-in .tab.on{z-index:2;align-self:flex-start;height:26px;margin:9px 0 0 14px;padding:0 5px 0 14px;color:var(--t1);
  background:var(--b1);border:1px solid var(--l2);border-bottom:0;border-radius:10px 10px 0 0}
.aw-in .tab.on > *{transform:translateY(1.5px)}
.aw-in .tab.on::after{content:"";position:absolute;z-index:-2;top:100%;left:-1px;right:-1px;height:10px;background:var(--b1)}
.aw-in .tab.on::before{content:"";position:absolute;z-index:-1;top:100%;left:-10px;right:-10px;height:10px;
  --ft:transparent 9px,var(--l2) 9px,var(--l2) 10px,var(--b1) 10.5px;
  background:radial-gradient(circle at 0 0,var(--ft)) left top/10px 10px no-repeat,radial-gradient(circle at 100% 0,var(--ft)) right top/10px 10px no-repeat}
.aw-in .tab.on + .tab{align-self:stretch;padding-left:17px;background:linear-gradient(var(--l3),var(--l3)) right 0 top 12px/1px 20px no-repeat}
.aw-in .tx{width:20px;height:20px;display:grid;place-items:center;border-radius:8px;color:var(--t1)}
.aw-in .tx svg{width:14px;height:14px}
.aw-in .ta{display:flex;align-items:center;gap:6px}
.aw-in .ob{height:30px;display:flex;align-items:center;gap:8px;padding:0 11px;border-radius:10px;background:var(--b1);border:1px solid var(--l2);color:var(--t1);font-size:13.5px;white-space:nowrap}
.aw-in .ob svg{width:16px;height:16px}
.aw-in .ob.gh{width:30px;padding:0;justify-content:center;color:var(--t2)}
.aw-in .ob img{width:20px;height:20px;border-radius:50%;object-fit:cover;background:var(--b4);display:block}
.aw-in .pb{height:30px;display:flex;align-items:center;padding:0 12px;border-radius:10px;background:var(--act);color:var(--act-fg);font-weight:500;font-size:13.5px}

/* Rail and the workspace */
.aw-in .bdy{display:grid;grid-template-columns:56px minmax(0,1fr);min-height:0}
.aw-in .rl{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 0 10px;color:var(--t3)}
.aw-in .rl .logo{width:26px;height:auto;margin-bottom:6px}
.aw-in .rs{width:24px;height:0;margin:4px 0;border-top:1px solid var(--l2)}
.aw-in .ri{width:36px;height:36px;display:grid;place-items:center;border-radius:10px;transition:background-color .3s,color .3s,box-shadow .3s}
.aw-in .ri svg{width:18px;height:18px}
.aw-in .ri.on{background:var(--b3);color:var(--t1);box-shadow:inset 0 0 0 1px var(--l2)}
.aw-in .ws{position:relative;display:grid;grid-template-columns:264px minmax(0,1fr) 340px;min-height:0;margin-right:8px;
  border:1px solid var(--l2);border-radius:14px;background:linear-gradient(90deg,transparent 250px,var(--b1) 0) top/100% 48px no-repeat}

/* Editor (Layers and Assets): the Layers card and the preview step back for the other views */
.aw-in .ly,.aw-in .cc{transition:opacity .4s var(--ease),transform .55s var(--ease)}
.aw-in .app:not(.vl) .ly,.aw-in .app:not(.vl) .cc{opacity:0;transform:translateY(-6px)}
.aw-in .ly{position:relative;z-index:3;margin:-1px 0 -1px -1px;min-height:0;display:grid;grid-template-rows:48px minmax(0,1fr);
  background:var(--b2);border:1px solid var(--l3);border-radius:14px 14px 0 14px;font-size:13.5px}
.aw-in .ly-h{position:relative;display:flex;align-items:center;gap:6px;padding:0 8px 0 16px}
.aw-in .ly-h::before{content:"";position:absolute;left:14px;right:14px;bottom:0;height:1px;border-radius:1px;background:var(--l3)}
.aw-in .ly-h b{flex:1;font-weight:500;color:var(--t1)}
.aw-in .ly-h .ib,.aw-in .ly-s .ib{width:26px;height:26px}
.aw-in .ly-h .ib svg,.aw-in .ly-s .ib svg{width:14px;height:14px}
.aw-in .ly-b{padding:6px 6px 16px;overflow:hidden}
.aw-in .ly-s{display:flex;align-items:center;justify-content:space-between;height:32px;margin-top:6px;padding:0 2px 0 10px;font-size:12px;font-weight:500;color:var(--t3)}
.aw-in .ly-pp{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding-bottom:8px;border-bottom:1px solid var(--l3)}
.aw-in .lp{display:flex;align-items:center;gap:8px;height:28px;padding:0 10px;border-radius:10px;color:#AFB0B3}
.aw-in .lp svg{width:14px;height:14px;color:var(--t4)}
.aw-in .lp.on{background:var(--b5);color:var(--t1);font-weight:500}
.aw-in .lp.on svg{color:var(--t1)}
.aw-in .ltr{display:grid;grid-template-columns:minmax(0,1fr);gap:2px}
.aw-in .lr{position:relative;display:flex;align-items:center;gap:4px;height:28px;padding:0 4px 0 calc(4px + var(--d,0) * 14px);border-radius:10px;color:var(--t2)}
.aw-in .lr .cv{width:18px;height:18px;display:grid;place-items:center;color:var(--t3)}
.aw-in .lr .cv svg{width:12px;height:12px}
.aw-in .lr .cv.o svg{transform:rotate(90deg)}
.aw-in .lr .cv.no{visibility:hidden}
.aw-in .lr > svg{width:14px;height:14px;color:var(--t3)}
.aw-in .lr span{flex:1;min-width:0;margin-left:4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.aw-in .lr.f > svg{color:var(--t2)}
.aw-in .lr.f span{font-weight:500;color:var(--t1)}
.aw-in .lr.on{background:var(--b5);color:var(--t1)}
.aw-in .lr i.g{position:absolute;top:-1px;bottom:-1px;left:13px;width:1px;background:var(--l3)}
.aw-in .lr{transition:background-color .25s,color .25s}
.aw-in .lr.hv:not(.on){background:var(--b3)}
/* Layers interactions: a cursor clicks through the tree; the picked layer is outlined in the preview */
/* The selection glides from layer to layer: its edges, handles and name tag each move
   (and stretch) by transform alone, so the box flows into its next shape. */
.aw-in .lsel{position:absolute;left:0;top:0;z-index:5;pointer-events:none;opacity:0;transition:opacity .2s var(--ease)}
.aw-in .lsel.on{opacity:1}
.aw-in .lsel>*{position:absolute;left:0;top:0;transform-origin:0 0;transition:transform .26s cubic-bezier(.2,.9,.25,1.06)}
.aw-in .lsel.nt>*{transition:none}
.aw-in .lsel .e{background:#4d8dff}
.aw-in .lsel .e.x{width:1px;height:1.5px}
.aw-in .lsel .e.y{width:1.5px;height:1px}
.aw-in .lsel .h{width:7px;height:7px;background:#fff;border:1.5px solid #4d8dff;border-radius:1.5px}
.aw-in .lsel b{padding:2px 6px;border-radius:4px 4px 4px 0;background:#4d8dff;color:#fff;font:500 10.5px/1.3 var(--sans);letter-spacing:0;white-space:nowrap}
.aw-in .lsel::before{content:"";position:absolute;left:0;top:0;width:1px;height:1px;transform-origin:0 0;background:rgba(77,141,255,.1);
  transform:var(--fill);transition:transform .26s cubic-bezier(.2,.9,.25,1.06)}
/* The tree's highlight slides to the clicked row */
.aw-in .ltr{position:relative}
.aw-in .ltr .lhl{position:absolute;left:0;right:0;top:0;height:28px;border-radius:10px;background:var(--b5);opacity:0;
  transition:transform .2s cubic-bezier(.2,.9,.25,1),opacity .15s}
.aw-in .ltr .lhl.on{opacity:1}
.aw-in .ltr.lgo .lr.on{background:transparent}
.aw-in .ltr .lr{z-index:1}
/* The picked part of the page gives a small nod */
.aw-in .lpop{animation:lPop .32s cubic-bezier(.2,.9,.25,1)}
@keyframes lPop{35%{transform:scale(1.035)}}
.aw-in .lcur{position:absolute;left:0;top:0;z-index:20;width:18px;height:18px;pointer-events:none;opacity:0;
  transition:transform .22s cubic-bezier(.5,0,.15,1),opacity .2s}
.aw-in .lcur.on{opacity:1}
.aw-in .lcur svg{position:relative;width:18px;height:18px;transition:transform .1s;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.aw-in .lcur.dn svg{transform:scale(.8)}
.aw-in .lcur i{position:absolute;left:-7px;top:-7px;width:22px;height:22px;border-radius:50%;border:1.5px solid #4d8dff;opacity:0}
.aw-in .lcur.dn i{animation:lRip .35s ease-out}
@keyframes lRip{from{opacity:.9;transform:scale(.2)}to{opacity:0;transform:scale(1.6)}}

.aw-in .cc{display:grid;grid-template-rows:48px minmax(0,1fr);min-width:0;min-height:0;border-right:1px solid var(--l1)}
.aw-in .cb{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:0 10px;background:var(--b1)}
.aw-in .cb-c{display:flex;align-items:center;gap:6px}
.aw-in .cb-r{display:flex;justify-content:flex-end}
.aw-in .cb .ib{color:var(--t2)}
.aw-in .cb-c .ib{width:28px;height:28px}
.aw-in .cb-c .ib svg{width:15px;height:15px}
.aw-in .adr{display:flex;align-items:center;width:200px;height:28px;border-radius:10px;background:var(--b2);border:1px solid var(--l3)}
.aw-in .adr-b{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:0 6px 0 10px;font-size:13.5px;color:var(--t1)}
.aw-in .adr-b em{flex:1;font-style:normal}
.aw-in .adr svg{width:13px;height:13px;color:var(--t3)}
.aw-in .sep{width:1px;height:14px;background:var(--l3)}
.aw-in .rld{width:28px;height:100%;display:grid;place-items:center}
.aw-in .pr{display:flex;align-items:center;height:28px;margin-left:2px;border-radius:10px;background:var(--b2);border:1px solid var(--l3)}
.aw-in .pr span{width:30px;height:26px;display:grid;place-items:center;color:var(--t2)}
.aw-in .pr svg{width:15px;height:15px}
.aw-in .pv{position:relative;overflow:hidden;background:#0a0a0b;color:#fff;font-family:var(--sans);letter-spacing:normal;font-feature-settings:normal}

/* Chat */
.aw-in .ch{display:grid;grid-template-rows:48px minmax(0,1fr) auto;min-height:0;background:var(--b0);border-radius:0 13px 13px 0;overflow:hidden}
.aw-in .chb{display:flex;align-items:center;gap:4px;padding:0 8px 0 10px;box-shadow:inset 0 -1px transparent;transition:box-shadow .4s}
.aw-in .app:not(.vl) .chb{box-shadow:inset 0 -1px var(--l1)}
.aw-in .cts{display:grid}
.aw-in .ct{grid-area:1/1;justify-self:start;height:30px;display:flex;align-items:center;padding:0 10px;border-radius:10px;background:var(--b3);border:1px solid var(--l2);color:var(--t1);font-size:13.5px;white-space:nowrap}
.aw-in .ct,.aw-in .thr,.aw-in .cmp-t span{transition:opacity .35s var(--ease),transform .45s var(--ease)}
.aw-in .app.va .x-d,.aw-in .app:not(.va) .x-a{opacity:0;transform:translateY(4px)}
.aw-in .thw{position:relative;min-height:0}
.aw-in .thr{position:absolute;inset:0;display:flex;flex-direction:column;gap:16px;padding:16px 18px 18px;overflow:hidden}
.aw-in .thr.x-a{justify-content:flex-end;gap:6px;align-items:flex-start}
.aw-in .bub{align-self:flex-end;max-width:86%;padding:10px 14px;border-radius:16px;background:var(--b2);border:1px solid var(--l2);color:var(--t1);font-size:15px;line-height:1.45}
.aw-in .ans{display:grid;gap:10px;color:var(--t2);font-size:15px;line-height:1.45}
.aw-in .tht{display:inline-flex;align-items:center;gap:4px;color:var(--t3);font-size:13.5px}
.aw-in .stp{list-style:none;display:grid;gap:6px}
.aw-in .stp.two{grid-template-columns:1fr 1fr;column-gap:12px}
.aw-in .stp li{display:flex;align-items:center;gap:8px;color:var(--t1);font-size:13.5px}
.aw-in .stp li svg{width:14px;height:14px;color:var(--ok)}
.aw-in .an-sk{display:inline-flex;align-items:center;gap:6px;margin:0 0 4px 2px;color:var(--t3);font-size:12px}
.aw-in .an-sk svg{width:13px;height:13px}
.aw-in .an-q{max-width:100%;padding:8px 12px;border-radius:12px;border:1px solid var(--l2);background:var(--b1);color:var(--t2);font-size:13.5px;line-height:1.35}
.aw-in .cmp{margin:0 12px 12px;padding:14px;border-radius:22px;background:var(--b2);border:1px solid var(--l3)}
.aw-in .cmp-t{position:relative;height:52px;padding:4px 8px 0;font-size:15px;line-height:1.5;color:var(--t3)}
.aw-in .cmp-t span{position:absolute;left:8px;top:4px}
.aw-in .cmp-r{display:flex;align-items:center;gap:4px;margin-top:6px}
.aw-in .cmp-r .tl{width:28px;height:28px;display:grid;place-items:center;border-radius:50%;background:var(--b4);color:var(--t2)}
.aw-in .cmp-r .tl svg{width:15px;height:15px}
.aw-in .cmp-r .tl.md svg{width:14px;height:14px}
.aw-in .cmp-r .tsp{min-width:4px}
.aw-in .mdl{display:flex;align-items:center;gap:5px;height:28px;padding:0 6px;font-size:12px;color:var(--t2);white-space:nowrap}
.aw-in .mdl .cm{width:13px;height:13px}
.aw-in .mdl svg:last-child{width:12px;height:12px;color:var(--t3)}
.aw-in .snd{width:28px;height:28px;display:grid;place-items:center;border-radius:50%;background:var(--act);color:var(--act-fg)}
.aw-in .snd svg{width:15px;height:15px}

/* Status bar */
.aw-in .stb{display:flex;align-items:center;gap:16px;padding:0 12px;font-size:12px;color:var(--t3);white-space:nowrap;overflow:hidden}
.aw-in .stb span{display:inline-flex;align-items:center;gap:6px}
.aw-in .stb svg{width:13px;height:13px}
.aw-in .stb .on{color:var(--t2)}
.aw-in .stb .ok svg{color:var(--ok)}
.aw-in .stb i{width:6px;height:6px;border-radius:50%;background:var(--ok)}
.aw-in .stb em{font-style:normal;color:var(--t4)}
.aw-in .stb .u{color:var(--t3)}
.aw-in .stb .up{color:var(--t2)}
.aw-in .stb .up svg{animation:awSpin 1s linear infinite}
@keyframes awSpin{to{transform:rotate(360deg)}}

/* The other views: a surface over the workspace, crossfading in */
.aw-in .bo{position:absolute;z-index:4;left:0;top:0;bottom:0;right:340px;display:grid;grid-template-rows:48px minmax(0,1fr);
  border-radius:13px 0 0 13px;overflow:hidden;border-right:1px solid var(--l2);background:var(--b1);
  opacity:0;transform:translateY(10px) scale(.99);transform-origin:50% 0;pointer-events:none;
  transition:opacity .4s var(--ease),transform .55s var(--ease)}
.aw-in .bo.on{opacity:1;transform:none}
.aw-in .bo-b{display:flex;align-items:center;gap:4px;padding:0 10px;border-bottom:1px solid var(--l1)}
.aw-in .bo-b b{margin-left:6px;font-weight:500;font-size:13.5px;color:var(--t1)}
.aw-in .bo-b .ib{color:var(--t2)}
.aw-in .si{opacity:0;transform:translateY(8px);transition:opacity .45s var(--ease),transform .55s var(--ease)}
.aw-in .on .si{opacity:1;transform:none;transition-delay:calc(var(--i) * 45ms + 120ms)}

/* Canvas */
.aw-in .lb{height:32px;display:flex;align-items:center;gap:7px;padding:0 12px 0 10px;border-radius:10px;background:var(--b2);border:1px solid var(--l3);color:var(--t1);font-size:13.5px;white-space:nowrap}
.aw-in .lb svg{width:15px;height:15px}
.aw-in .lb + .lb{margin-left:2px}
.aw-in .lb + .ib{margin-left:6px}
.aw-in .brd{position:relative;overflow:hidden;background:var(--bi)}
.aw-in .bw{position:absolute;left:50%;top:50%;width:1176px;transform:translate(-50%,calc(-50% - 20px)) scale(.505)}
.aw-in .grp{position:relative;padding:40px 16px 16px;border-radius:16px;border:1px dashed var(--l3);background:rgba(255,255,255,.02)}
.aw-in .gt{position:absolute;left:12px;top:10px;height:24px;display:flex;align-items:center;gap:6px;padding:0 9px;border-radius:8px;
  border:1px solid var(--l2);background:var(--b2);color:var(--t1);font-size:12px}
.aw-in .gt svg{width:13px;height:13px;color:var(--t3)}
.aw-in .gt em{font-style:normal;color:var(--t4)}
.aw-in .frs{display:grid;grid-template-columns:repeat(3,360px);gap:32px}
.aw-in .fr{position:relative;opacity:0;transform:translateY(8px) scale(.98);transition:opacity .45s var(--ease),transform .45s var(--ease)}
.aw-in .fr.go{opacity:1;transform:none}
.aw-in .fr:not(.go){transition:none}
.aw-in .fr-h{display:flex;align-items:center;gap:6px;height:20px;font-size:11px;color:var(--t3)}
.aw-in .fr-h svg{width:12px;height:12px}
.aw-in .fr.go:not(.done) .fr-h{color:var(--t1)}
.aw-in .fr.go:not(.done) .fc{outline:1.5px solid var(--v1)}
.aw-in .fr.go:not(.done)::after{content:"";position:absolute;inset:20px 0 0;margin:-3px;pointer-events:none;
  background:linear-gradient(var(--v1),var(--v1)) 0 0/7px 7px no-repeat,linear-gradient(var(--v1),var(--v1)) 100% 0/7px 7px no-repeat,
    linear-gradient(var(--v1),var(--v1)) 0 100%/7px 7px no-repeat,linear-gradient(var(--v1),var(--v1)) 100% 100%/7px 7px no-repeat}
.aw-in .fc{position:relative;height:226px;border-radius:6px;padding:14px;overflow:hidden;outline:1px solid var(--l2);
  display:flex;flex-direction:column;gap:7px;font-family:var(--sans);letter-spacing:normal;font-feature-settings:normal;background:#0a0a0b;color:#fff}
.aw-in .fc.bl{background:linear-gradient(180deg,#3563ff 0%,#7f9dff 60%,#c4d2ff 100%)}
.aw-in .fc.wt{background:#fff;color:#0e142f}
.aw-in .pc{opacity:0;transform:translateY(6px);transition:opacity .5s var(--ease),transform .5s var(--ease);transition-delay:calc(var(--i) * 120ms)}
.aw-in .fr.go .pc{opacity:1;transform:none}
.aw-in .fr:not(.go) .pc{transition:none}
.aw-in .f-glow{position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(60% 40% at 50% 105%,rgba(53,99,255,.75),transparent 70%),radial-gradient(35% 30% at 0% 35%,rgba(53,99,255,.35),transparent 70%)}
.aw-in .f-row{position:relative;display:flex;align-items:center;justify-content:space-between;gap:6px}
.aw-in .f-col{position:relative;display:flex;flex-direction:column;gap:6px;align-items:center;text-align:center}
.aw-in .f-logo{display:flex;align-items:center;gap:4px;font-size:9px;font-weight:600}
.aw-in .f-logo i{width:11px;height:11px;border-radius:3px;background:linear-gradient(135deg,#6b8fff,#3563ff)}
.aw-in .f-eb{font:italic 400 10px/1 var(--serif);color:#7d9bff}
.aw-in .bl .f-eb{color:rgba(255,255,255,.85)}
.aw-in .wt .f-eb{color:#3563ff}
.aw-in .f-h{font:600 17px/1.02 var(--sans);letter-spacing:-.04em}
.aw-in .f-h.xl{font-size:22px}
.aw-in .f-t{font-size:8px;line-height:1.45;color:#a4abc4;max-width:40ch}
.aw-in .bl .f-t{color:rgba(255,255,255,.88)}
.aw-in .wt .f-t{color:#5a6180}
.aw-in .f-btn{background:#3563ff;color:#fff;font-size:8px;font-weight:500;padding:5px 8px;border-radius:5px;box-shadow:0 4px 10px -5px rgba(53,99,255,.9)}
.aw-in .f-btn.w{background:#fff;color:#0e142f;box-shadow:0 4px 10px -6px rgba(20,50,140,.5)}
.aw-in .f-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 7px 2px 2px;border:1px solid #2a3150;border-radius:999px;font-size:7px;color:#c9cde0}
.aw-in .f-badge b{background:#3563ff;color:#fff;border-radius:999px;padding:1.5px 5px;font-weight:500}
.aw-in .f-shot{position:relative;margin-top:4px;width:86%;height:56px;border-radius:5px 5px 0 0;border:1px solid rgba(160,180,255,.35);border-bottom:0;padding:3px 3px 0;background:rgba(255,255,255,.06)}
.aw-in .f-shot::before{content:"";position:absolute;top:-1px;left:22%;right:22%;height:1px;background:linear-gradient(90deg,transparent,#dfe8ff,transparent)}
.aw-in .f-shot div{height:100%;border-radius:3px 3px 0 0;background:#eef0f6;display:grid;grid-template-columns:22% 30% 1fr}
.aw-in .f-shot span{border-right:1px solid #dfe3ee}
.aw-in .f-iso{position:relative;flex:1;min-height:0;display:grid;place-items:center;background:radial-gradient(40% 50% at 50% 55%,rgba(53,99,255,.22),transparent 70%)}
.aw-in .f-iso svg{height:100%;max-height:70px}
.aw-in .f-tabs{position:relative;display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #23252c}
.aw-in .f-tabs span{display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 2px;font-size:7px;color:#9aa0b6;border-right:1px solid #23252c}
.aw-in .f-tabs span:last-child{border-right:0}
.aw-in .f-tabs i{width:10px;height:10px;border-radius:3px;border:1px solid #3a3d48}
.aw-in .f-tabs .on{color:#fff;background:radial-gradient(80% 90% at 50% 100%,rgba(53,99,255,.35),transparent)}
.aw-in .f-tabs .on i{background:#3563ff;border-color:#3563ff}
.aw-in .f-stats{position:relative;display:grid;grid-template-columns:repeat(2,1fr);border-top:1px solid #23252c;margin-top:auto}
.aw-in .f-stats div{padding:6px 0 6px 8px;border-left:1.5px solid #3563ff;margin-top:6px}
.aw-in .f-stats b{display:block;font:600 15px/1 var(--sans);letter-spacing:-.03em}
.aw-in .f-stats small{font-size:7px;color:#a4abc4}
.aw-in .f-net{position:absolute;right:-14px;top:8px;width:120px;height:120px;opacity:.85}
.aw-in .f-stk{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;margin-top:auto}
.aw-in .f-stk span{display:flex;align-items:center;gap:5px;width:78%;padding:5px 7px;border-radius:5px;background:rgba(255,255,255,.55);color:#2a3150;font-size:7.5px}
.aw-in .f-stk span i{width:10px;height:10px;border-radius:3px;background:#6b8fff}
.aw-in .f-stk span.on{width:88%;background:#fff;color:#0e142f;font-weight:600;box-shadow:0 6px 14px -8px rgba(20,50,140,.6)}
.aw-in .f-stk span.on i{background:#d39a6a}
.aw-in .f-stk em{margin-left:auto;font-style:normal;font-weight:400;font-size:6.5px;color:#8a90a8}
.aw-in .f-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:auto}
.aw-in .f-cards div{border:1px solid #e6e9f2;border-radius:5px;padding:7px;display:flex;flex-direction:column;gap:3px;background:linear-gradient(180deg,#f3f6ff,#fff)}
.aw-in .f-cards i{width:10px;height:10px;border-radius:3px;background:#3563ff}
.aw-in .f-cards b{font-size:8px;font-weight:600}
.aw-in .f-cards small{font-size:6.5px;line-height:1.35;color:#5a6180}
.aw-in .f-ft{position:relative;display:flex;justify-content:space-between;font-size:6.5px;color:#6f7590;padding-top:6px;border-top:1px solid #23252c;margin-top:auto}

/* Assets: the popover beside the rail's Assets button */
.aw-in .as{position:absolute;z-index:6;left:56px;top:183px;width:440px;height:485px;display:flex;flex-direction:column;overflow:hidden;
  border-radius:16px;background:var(--b2);border:1px solid var(--l3);box-shadow:0 18px 50px rgb(0 0 0/.5);color:var(--t2);font-size:13.5px;
  opacity:0;transform:translateX(-6px) scale(.98);transform-origin:left top;transition:opacity .3s var(--ease),transform .45s var(--ease)}
.aw-in .as.on{opacity:1;transform:none}
.aw-in .as-h{display:flex;align-items:center;gap:8px;height:48px;padding:0 8px 0 16px;flex:none}
.aw-in .as-h b{color:var(--t1);font-weight:500}
.aw-in .as-h em{flex:1;font-style:normal;color:var(--t3)}
.aw-in .as-h .ib{width:30px;height:30px}
.aw-in .as-h .ib svg,.aw-in .as svg{width:15px;height:15px}
.aw-in .as-t{padding:0 12px 10px;border-bottom:1px solid var(--l2);flex:none}
.aw-in .as-s{display:flex;align-items:center;gap:8px;height:32px;padding:0 10px;border-radius:10px;background:var(--b1);border:1px solid var(--l3);color:var(--t4)}
.aw-in .as-s svg{width:14px;height:14px;color:var(--t3)}
.aw-in .as-b{flex:1;min-height:0;overflow:hidden;padding:12px}
.aw-in .as-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 10px}
.aw-in .at{display:grid;gap:6px;min-width:0}
.aw-in .at-a{position:relative;aspect-ratio:4/3;border-radius:10px;border:1px solid var(--l2);overflow:hidden;display:grid;place-items:center;background:#0a0a0b;color:#fff}
.aw-in .at-n{font-size:12px;color:var(--t3);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.aw-in .at.on .at-a{border-color:var(--l4)}
.aw-in .at.on .at-n{color:var(--t1)}
.aw-in .as-f{flex:none;padding:0 12px 12px}
.aw-in .as-d{display:flex;align-items:center;justify-content:center;gap:8px;height:52px;border-radius:12px;background:var(--b1);border:1px dashed var(--l4);color:var(--t3)}
.aw-in .as-d svg{width:16px;height:16px}
.aw-in .as-d b{color:var(--t1);font-weight:500}
.aw-in .a-glow{background:radial-gradient(60% 55% at 50% 105%,rgba(70,115,255,.85),transparent 70%),radial-gradient(40% 40% at 0 30%,rgba(53,99,255,.45),transparent 70%),#0a0a0b}
.aw-in .a-ui{width:78%;height:64%;background:#eef0f6;border-radius:4px;display:grid;grid-template-columns:22% 34% 1fr;overflow:hidden;box-shadow:0 10px 20px -10px rgba(53,99,255,.9)}
.aw-in .a-ui span{border-right:1px solid #dfe3ee;background:repeating-linear-gradient(#0000 0 7px,#dfe3ee 7px 8px)}
.aw-in .a-ui span:last-child{background:#fff}
.aw-in .a-sh{background:radial-gradient(70% 60% at 50% 110%,rgba(53,99,255,.6),transparent 70%),#0a0a0b}
.aw-in .a-av{width:100%;height:100%;display:grid;place-items:center;font:500 26px/1 var(--sans);font-style:normal;color:rgba(255,255,255,.92)}
.aw-in .a-og{background:linear-gradient(180deg,#3563ff,#7f9dff 60%,#c4d2ff);align-content:center;justify-items:start;padding:0 10px;gap:4px}
.aw-in .a-og b{font:600 11px/1.05 var(--sans);letter-spacing:-.03em}
.aw-in .a-og small{font-size:7px;color:rgba(255,255,255,.85)}
.aw-in .a-iso svg{width:84%}
.aw-in .a-net svg{width:62%;height:auto}
.aw-in .a-fav{background:#fbf9f6}
.aw-in .a-lg{width:26px;height:26px;border-radius:7px;background:linear-gradient(135deg,#6b8fff,#3563ff);box-shadow:0 8px 18px -8px rgba(53,99,255,.9)}

/* Data: the forms card, then the entries */
.aw-in .bo.dv{left:-1px;top:-1px;bottom:-1px;right:-1px;grid-template-rows:none;grid-template-columns:248px minmax(0,1fr);background:none;border:0;border-radius:14px;overflow:visible}
.aw-in .dfm{display:grid;grid-template-rows:48px minmax(0,1fr) 44px;min-height:0;background:var(--b2);border:1px solid var(--l3);border-radius:14px 14px 0 14px}
.aw-in .dfm-h{position:relative;display:flex;align-items:center;gap:8px;padding:0 16px}
.aw-in .dfm-h::after,.aw-in .dfm-c::before{content:"";position:absolute;left:14px;right:14px;height:1px;border-radius:1px;background:var(--l3)}
.aw-in .dfm-h::after{bottom:0}
.aw-in .dfm-c::before{top:0}
.aw-in .dfm-h b{color:var(--t1);font-weight:500;font-size:13.5px}
.aw-in .dfm-h span{color:var(--t3);font-size:12px}
.aw-in .dfl{display:grid;align-content:start;gap:2px;padding:8px}
.aw-in .dfo{display:flex;align-items:center;gap:10px;height:34px;padding:0 10px;border-radius:10px;color:var(--t3);font-size:13.5px}
.aw-in .dfo svg{width:15px;height:15px;color:var(--t3)}
.aw-in .dfo span{flex:1}
.aw-in .dfo em{font-style:normal;font-size:12px;color:var(--t3)}
.aw-in .dfo.on{background:var(--b5);color:var(--t1)}
.aw-in .dfo.on svg{color:var(--t1)}
.aw-in .dfm-c{position:relative;display:flex;align-items:center;gap:8px;padding:0 16px;color:var(--t2);font-size:12px}
.aw-in .dfm-c i{width:6px;height:6px;border-radius:50%;background:var(--ok);box-shadow:0 0 0 3px var(--ok-bg)}
.aw-in .dfm-c code{margin-left:auto;color:var(--t3);font:11px ui-monospace,Menlo,monospace}
.aw-in .dmn{display:grid;grid-template-rows:48px minmax(0,1fr) 44px;min-width:0;min-height:0;background:var(--b1);border:1px solid var(--l2);border-left:0;border-radius:0 14px 14px 0;overflow:hidden}
.aw-in .dtl{display:flex;align-items:center;gap:6px;padding:0 10px;border-bottom:1px solid var(--l2)}
.aw-in .db{height:30px;min-width:30px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 9px;border-radius:10px;border:1px solid var(--l2);color:var(--t2);font-size:13.5px;white-space:nowrap}
.aw-in .db svg{width:15px;height:15px;color:var(--t3)}
.aw-in .db.ic{width:30px;padding:0}
.aw-in .db.gh{border-color:transparent}
.aw-in .db.rz{background:var(--b3);border-color:var(--l3);color:#F2F2F2;font-weight:500;padding:0 10px}
.aw-in .db.ht{gap:0;padding:0}
.aw-in .db.ht span{display:grid;place-items:center;height:100%;padding:0 10px;border-right:1px solid var(--l2);color:var(--t3)}
.aw-in .db.ht b{display:flex;align-items:center;gap:8px;padding:0 9px 0 10px;color:var(--t1);font-weight:400}
.aw-in .db.ht b svg{width:14px;height:14px}
.aw-in .dtb{position:relative;min-height:0;overflow:hidden;background:var(--b0);font-size:13.5px}
.aw-in .dr{display:grid;grid-template-columns:52px 1fr 1.05fr .95fr 28% 100px 118px}
.aw-in .dr > span{min-width:0;padding:10px 14px;border-bottom:1px solid var(--l2);color:var(--t1)}
.aw-in .dr > span + span{border-left:1px solid var(--l2)}
.aw-in .dr.h > span{height:38px;display:flex;align-items:center;padding:0 14px;background:var(--b3);border-bottom-color:var(--l3);color:var(--t2);font-weight:500;white-space:nowrap}
.aw-in .dr.h > span + span{border-left-color:var(--l3)}
.aw-in .dr.chk{background:var(--b2)}
.aw-in .dr.chk > span{border-color:var(--l3)}
.aw-in .dr > span.ix{display:flex;justify-content:center;padding:12px 0 0}
.aw-in .dr.h > span.ix{padding:0}
.aw-in .dc{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;line-height:20px;min-height:40px;overflow-wrap:anywhere}
.aw-in .dc.one{display:block;white-space:nowrap;text-overflow:ellipsis;-webkit-line-clamp:unset;min-height:0}
.aw-in .dr .e{color:var(--t4)}
.aw-in .ck{width:16px;height:16px;border-radius:8px;border:1px solid var(--l4);background:var(--bi);display:grid;place-items:center}
.aw-in .ck svg{width:10px;height:10px;stroke-width:4}
.aw-in .ck.on{background:var(--act);border-color:var(--act);color:var(--act-fg)}
.aw-in .ck.mx::after{content:"";width:8px;height:2px;border-radius:1px;background:var(--act-fg)}
.aw-in .ck.mx{background:var(--act);border-color:var(--act)}
.aw-in .dft{display:flex;align-items:center;gap:8px;padding:0 6px 0 14px;border-top:1px solid var(--l2);color:var(--t2);font-size:12px}
.aw-in .dft span{flex:1}

/* Analytics */
.aw-in .an-h{display:flex;align-items:center;gap:12px;padding:0 12px 0 20px;border-bottom:1px solid var(--l1);white-space:nowrap}
.aw-in .an-h h5{font:600 16px var(--sans);letter-spacing:-.01em;color:var(--t1)}
.aw-in .an-st{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;border:1px solid var(--l2);color:var(--t2);font-size:13.5px}
.aw-in .an-st svg{width:14px;height:14px}
.aw-in .an-on{display:inline-flex;align-items:center;gap:8px;color:var(--t2);font-size:13.5px}
.aw-in .an-on i{width:7px;height:7px;border-radius:50%;background:var(--ok)}
.aw-in .drf{margin-left:auto;display:flex;gap:2px;height:36px;padding:3px;border-radius:12px;background:var(--b0);border:1px solid var(--l1)}
.aw-in .drf span{display:flex;align-items:center;height:100%;border-radius:8px}
.aw-in .drf span:first-child{justify-content:center;width:32px;color:var(--t3)}
.aw-in .drf span + span{justify-content:space-between;gap:12px;min-width:160px;padding:0 10px 0 12px;background:var(--b3);box-shadow:inset 0 0 0 1px var(--l2);color:var(--t1);font-size:13.5px}
.aw-in .drf svg{width:15px;height:15px}
.aw-in .drf span + span svg{width:14px;height:14px;color:var(--t3)}
.aw-in .an-sc{position:relative;overflow:hidden;min-height:0}
.aw-in .tfz{position:absolute;left:0;top:0;width:calc(100% / .75);transform:scale(.75);transform-origin:0 0}
.aw-in .tf{display:grid;gap:16px;padding:20px;color:var(--t2);font-size:13.5px;line-height:1.4;font-variant-numeric:tabular-nums}
.aw-in .bo.on .tf{animation:anPan 15s .8s var(--ease) infinite}
@keyframes anPan{0%,5%{transform:none}38%,58%{transform:translateY(-980px)}92%,100%{transform:none}}
.aw-in .tf-c{position:relative;min-width:0;border-radius:16px;background:var(--b2);border:1px solid var(--l2)}
.aw-in .tf-c > header{display:flex;align-items:center;gap:8px;height:48px;padding:0 20px;color:var(--t3);letter-spacing:0}
.aw-in .tf-c > header b{color:var(--t1);font-weight:500}
.aw-in .tf-c > header > svg{width:16px;height:16px;margin-left:auto;stroke-width:1.75}
.aw-in .tf-tb{display:grid;grid-template-columns:calc(100% / 3 + 5px) calc(100% / 3 + 6px) minmax(0,1fr);border-bottom:1px solid var(--l2)}
.aw-in .tf-tb > div{position:relative;display:grid;grid-template-columns:auto auto;justify-content:start;align-items:center;gap:12px;padding:20px;border-left:1px solid var(--l2);line-height:20px}
.aw-in .tf-tb > div:first-child{border-left:0;border-top-left-radius:15px;background:var(--b3)}
.aw-in .tf-tb > div:first-child::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1px;background:var(--l4)}
.aw-in .tf-tb span{grid-column:1/-1;color:var(--t3)}
.aw-in .tf-tb > div:first-child span{color:var(--t2)}
.aw-in .tf-tb strong{font:600 28px/32px var(--sans);letter-spacing:-.02em;color:var(--t2)}
.aw-in .tf-tb > div:first-child strong{color:var(--t1)}
.aw-in .tf-tb em{height:24px;padding:0 8px;border-radius:6px;font:500 12px/24px var(--sans);font-style:normal;color:var(--ok);background:var(--ok-bg)}
.aw-in .tf-ch{display:grid;gap:16px;padding:20px}
.aw-in .tf-od{display:flex;align-items:center;gap:8px;color:var(--t3);font-size:12px}
.aw-in .tf-od > span{margin-right:4px}
.aw-in .tf-od b{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 12px;border-radius:10px;background:var(--b3);border:1px solid var(--l2);color:var(--t2);font-weight:400;white-space:nowrap}
.aw-in .tf-od b em{font-style:normal;font-weight:500}
.aw-in .tf-od b.on{background:var(--b5);border-color:var(--l4);color:var(--t1)}
.aw-in .tf-pl{display:grid;grid-template-columns:minmax(0,1fr) 32px;column-gap:12px;min-width:0}
.aw-in .tf-ar,.aw-in .tf-y{position:relative;height:260px;margin-top:24px}
.aw-in .tf-hr .tf-ar,.aw-in .tf-hr .tf-y{height:168px}
.aw-in .tf-ar .ln{position:absolute;left:0;right:0;height:1px;background:repeating-linear-gradient(90deg,rgb(255 255 255/.09) 0 3px,transparent 3px 8px)}
.aw-in .tf-y span{position:absolute;right:0;transform:translateY(50%);color:var(--t3);font-size:12px;line-height:1}
.aw-in .tf-x{position:relative;height:16px;margin-top:12px;color:var(--t3);font-size:12px;line-height:16px}
.aw-in .tf-x span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.aw-in .tf-x .first{transform:none}
.aw-in .tf-x .last{transform:translateX(-100%)}
.aw-in .tf-x.dt{height:28px;margin-top:10px}
.aw-in .tf-x.dt span{top:6px}
.aw-in .tf-x.dt .pk{top:0;display:inline-flex;align-items:center;height:28px;padding:0 12px;border:1px solid var(--l4);border-radius:8px;background:var(--b5);color:var(--t1);font-weight:500}
.aw-in .tf-ln{position:absolute;inset:0}
.aw-in .tf-ln svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.aw-in .tf-ln path,.aw-in .tf-ln line{vector-effect:non-scaling-stroke;stroke-linejoin:round}
.aw-in .tf-ln .nw{fill:none;stroke:var(--t2);stroke-width:1.6}
.aw-in .tf-ln .pt{stroke-dasharray:3 4}
.aw-in .tf-ln .us{fill:none;stroke:var(--t4);stroke-width:1.25;stroke-dasharray:3 4}
.aw-in .tf-ln .gd{stroke:rgb(255 255 255/.34);stroke-width:1}
.aw-in .tf-ln .dot{position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--v1);box-shadow:0 0 0 3px var(--b2),0 0 0 4px var(--t4)}
.aw-in .tf-dy{display:grid;grid-template-columns:calc((100% + 10px) / 3 - 21px) minmax(0,1fr);gap:16px 37px;padding:8px 20px 20px}
.aw-in .tf-ab{display:flex;flex-direction:column;min-width:0;padding:15px;border-radius:8px;background:var(--b4);border:1px solid var(--l3);--q:color-mix(in srgb,var(--t2) 35%,var(--t3))}
.aw-in .tf-ab > span{color:var(--q);line-height:20px}
.aw-in .tf-ab strong{margin-top:8px;font:500 40px/1 var(--sans);letter-spacing:-.03em;color:var(--t1)}
.aw-in .tf-ab p{min-height:38px;margin:12px 0 16px;color:var(--q)}
.aw-in .tf-ab p b{font-weight:500;color:var(--t1)}
.aw-in .tf-ab p b.good{color:var(--ok)}
.aw-in .tf-ab dl{display:grid;gap:8px;margin-top:auto}
.aw-in .tf-ab dl div{display:flex;justify-content:space-between;line-height:16px}
.aw-in .tf-ab dt{color:var(--q)}
.aw-in .tf-ab dd{color:var(--t1);font-weight:500}
.aw-in .tf-nv{display:flex;gap:4px;margin:0 -8px 0 auto;color:var(--t3)}
.aw-in .tf-nv span{width:32px;height:32px;display:grid;place-items:center}
.aw-in .tf-nv svg{width:16px;height:16px}
.aw-in .tf-hr{min-width:0;padding:16px 0}
.aw-in .tf-hr > span{color:var(--t3);line-height:20px}
.aw-in .tf-bs{position:absolute;inset:0;display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:6px;align-items:end}
.aw-in .tf-bs i{position:relative;height:calc(var(--h) * 1%);border-radius:4px 4px 0 0;background:var(--b5)}
.aw-in .tf-bs i.on{background:var(--t1)}
.aw-in .tf-bs i em{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:6px;color:var(--t1);font-size:12px;font-style:normal;font-weight:500;line-height:16px;white-space:nowrap}
.aw-in .tf-mp{position:relative;display:grid;grid-template-columns:minmax(0,1fr) calc((100% + 10px) / 3 - 42px);gap:37px;padding:4px 20px 20px}
.aw-in .tf-wl{display:grid;place-items:center;height:320px;padding:12px;border-radius:8px;background:color-mix(in srgb,var(--b0) 70%,var(--b1))}
.aw-in .tf-wl svg{width:100%;height:auto;overflow:visible}
.aw-in .tf-wl path{fill:none;stroke-width:2.7;stroke-linecap:round;stroke-dasharray:0 3;stroke-dashoffset:-.5}
.aw-in .tf-wl circle{fill:none;stroke:var(--v2);stroke-width:1.2;transform-box:fill-box;transform-origin:center;animation:anPing 2.4s ease-out infinite}
@keyframes anPing{from{opacity:.8;transform:scale(.6)}to{opacity:0;transform:scale(2.4)}}
.aw-in .tf-cn{display:grid;gap:4px;align-content:start;height:320px;overflow:hidden;-webkit-mask-image:linear-gradient(#000 calc(100% - 56px),transparent);mask-image:linear-gradient(#000 calc(100% - 56px),transparent)}
.aw-in .tf-cn div{position:relative;display:flex;align-items:center;gap:10px;height:32px;padding:0 10px;border-radius:6px}
.aw-in .tf-cn div::before{content:"";position:absolute;z-index:0;inset:0 auto 0 0;width:var(--w);min-width:4px;border-radius:inherit;background:rgb(255 255 255/.055)}
.aw-in .tf-cn div:first-child::before{background:rgb(255 255 255/.08)}
.aw-in .tf-cn div > *{position:relative}
.aw-in .tf-cn .fl{width:18px;font:14px/1 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif;text-align:center}
.aw-in .tf-cn .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--t1)}
.aw-in .tf-cn .v{color:var(--t3);font-size:12px}
.aw-in .tf-cn b{width:44px;color:var(--t1);font-weight:500;text-align:right}
.aw-in .tf-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.aw-in .tf-bd{height:264px;padding:0 20px;overflow:hidden}
.aw-in .tf-hd{display:flex;align-items:center;justify-content:space-between;min-height:32px;margin-bottom:8px;color:var(--t3)}
.aw-in .sgm{display:flex;gap:2px;padding:2px;border-radius:10px;background:var(--b1);border:1px solid var(--l2)}
.aw-in .sgm span{height:24px;display:grid;place-items:center;padding:0 10px;border-radius:6px;font-size:12px;color:var(--t3)}
.aw-in .sgm span.on{background:var(--b4);color:var(--t1)}
.aw-in .tf-rw{display:grid;gap:4px}
.aw-in .tf-rw div{position:relative;display:flex;align-items:center;gap:12px;height:32px;padding:0 10px}
.aw-in .tf-rw i{position:absolute;left:0;top:0;bottom:0;width:var(--w);border-radius:6px;background:rgb(255 255 255/.055)}
.aw-in .tf-rw div:first-child i{background:rgb(255 255 255/.08)}
.aw-in .tf-rw span{position:relative;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--t1)}
.aw-in .tf-rw b{position:relative;color:var(--t1);font-weight:500}

/* Tidewell's page, in the preview */
.aw-in .tw-glow{position:absolute;inset:0;pointer-events:none;animation:twGlow 6.8s ease-in-out infinite;
  background:radial-gradient(38% 34% at 4% 32%,rgba(53,99,255,.4),transparent 70%),radial-gradient(40% 36% at 98% 50%,rgba(53,99,255,.3),transparent 70%),radial-gradient(60% 40% at 50% 92%,rgba(70,115,255,.6),transparent 70%)}
@keyframes twGlow{50%{opacity:.7;transform:scale(1.03)}}
.aw-in .tw-faces{display:flex}
.aw-in .tw-faces i{width:13px;height:13px;border-radius:50%;border:1.5px solid #141828;margin-left:-4px;background:#d39a6a}
.aw-in .tw-faces i:first-child{margin-left:0;background:#7fb59a}.aw-in .tw-faces i:last-child{background:#9b8cf0}
.aw-in .tw-nav{position:relative;display:flex;align-items:center;gap:14px;padding:14px 16px;font-size:10px;color:#c9cde0;white-space:nowrap}
.aw-in .tw-logo{display:flex;align-items:center;gap:7px;font-weight:600;font-size:12.5px;color:#fff}
.aw-in .tw-logo i{width:17px;height:17px;border-radius:5px;background:linear-gradient(135deg,#6b8fff,#3563ff)}
.aw-in .tw-links{display:flex;gap:11px}
.aw-in .tw-r{margin-left:auto;display:flex;gap:6px}
.aw-in .tw-ghost{background:#1b1c22;color:#fff;padding:6px 10px;border-radius:7px}
.aw-in .tw-btn{background:#3563ff;color:#fff;padding:6px 10px;border-radius:7px;font-weight:500;box-shadow:0 6px 16px -8px rgba(53,99,255,.9)}
.aw-in .tw-hero{position:relative;text-align:center;padding-top:22px;display:flex;flex-direction:column;align-items:center}
.aw-in .tw-badge{display:inline-flex;align-items:center;gap:7px;padding:3px 10px 3px 3px;border:1px solid #2a3150;border-radius:999px;background:rgba(20,24,40,.7);font-size:9px;color:#c9cde0}
.aw-in .tw-badge b{background:#3563ff;color:#fff;border-radius:999px;padding:3px 8px;font-weight:500}
.aw-in .tw-hero h4{margin-top:14px;font:600 36px/1.04 var(--sans);letter-spacing:-.045em;color:#fff}
.aw-in .tw-hero p{margin-top:11px;max-width:52ch;padding:0 24px;font-size:10.5px;line-height:1.55;color:#a4abc4}
.aw-in .tw-btn.lg{margin-top:16px;padding:9px 15px;font-size:11px}
.aw-in .tw-shot{position:relative;margin:24px 16px 0;padding:6px 6px 0;border:1px solid rgba(160,180,255,.32);border-bottom:0;border-radius:12px 12px 0 0;background:rgba(255,255,255,.07);
  -webkit-mask-image:linear-gradient(#000 55%,transparent);mask-image:linear-gradient(#000 55%,transparent)}
.aw-in .tw-shot::before{content:"";position:absolute;top:-1px;left:18%;right:18%;height:1.5px;background:linear-gradient(90deg,transparent,#dfe8ff,transparent)}
.aw-in .tw-app{display:grid;grid-template-columns:86px 138px 1fr;height:230px;background:#eef0f6;border-radius:7px 7px 0 0;overflow:hidden;color:#0e142f;font-size:8px}
.aw-in .tw-sb{padding:9px 8px;border-right:1px solid #dfe3ee;display:flex;flex-direction:column;gap:4px}
.aw-in .tw-sb .tw-logo{font-size:9px;color:#0e142f;margin-bottom:5px}
.aw-in .tw-sb .tw-logo i{width:12px;height:12px;border-radius:3.5px}
.aw-in .tw-it{display:flex;justify-content:space-between;align-items:center;padding:4px 6px;border-radius:5px;color:#4a5170}
.aw-in .tw-it.on{background:#fff;border:1px solid #dfe3ee;color:#0e142f;font-weight:500}
.aw-in .tw-it em{font-style:normal;background:#3563ff;color:#fff;border-radius:999px;padding:1px 5px;font-size:6.5px}
.aw-in .tw-lb{font-size:6px;letter-spacing:.1em;color:#8a90a8;margin:5px 0 1px 6px}
.aw-in .tw-ls{border-right:1px solid #dfe3ee;display:flex;flex-direction:column}
.aw-in .tw-lh{display:flex;justify-content:space-between;padding:9px;font-weight:600;font-size:8.5px;border-bottom:1px solid #dfe3ee}
.aw-in .tw-lh span{font-weight:400;color:#8a90a8}
.aw-in .tw-cv{padding:7px 9px;border-bottom:1px solid #dfe3ee;display:flex;flex-direction:column;gap:3px}
.aw-in .tw-cv.on{background:#e3e7f3;box-shadow:inset 2px 0 #3563ff}
.aw-in .tw-n{display:flex;align-items:center;gap:5px;font-weight:600}
.aw-in .tw-n time{margin-left:auto;font-weight:400;color:#8a90a8;font-size:7px}
.aw-in .tw-av{width:13px;height:13px;border-radius:50%;display:grid;place-items:center;font-size:6px;color:#fff;background:#d39a6a}
.aw-in .tw-av.g{background:#7fb59a}.aw-in .tw-av.v{background:#9b8cf0}
.aw-in .tw-cv p{color:#4a5170;font-size:7.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.aw-in .tw-tg{display:flex;gap:3px}
.aw-in .tw-tg span{font-size:6.5px;padding:1px 5px;border-radius:999px;background:#e1e4ec;color:#4a5170}
.aw-in .tw-tg span.ai{background:#dbe4ff;color:#3563ff}
.aw-in .tw-cn{display:flex;flex-direction:column;min-width:0}
.aw-in .tw-ch{display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-bottom:1px solid #dfe3ee}
.aw-in .tw-ch b{font-size:9px}
.aw-in .tw-ch small{display:block;font-size:7px;color:#8a90a8;margin-top:2px}
.aw-in .tw-ch span{border:1px solid #cdd2e0;border-radius:5px;padding:3px 8px;font-size:7px;background:#fff}
.aw-in .tw-bub{margin:10px 10px 8px;align-self:flex-start;background:#fff;border:1px solid #dfe3ee;border-radius:8px;padding:6px 9px;font-size:7.5px;max-width:86%}
.aw-in .tw-ai{margin:0 10px 0 auto;width:84%;border:1px solid #a9bcff;background:#f3f6ff;border-radius:8px;padding:7px 9px;font-size:7.5px;line-height:1.45}
.aw-in .tw-ai b{display:block;font-size:6px;letter-spacing:.1em;color:#3563ff;margin-bottom:3px}
.aw-in .tw-ai small{display:block;margin-top:4px;font-size:6.5px;color:#8a90a8}

@media (prefers-reduced-motion:reduce){
  .aw-in .bo.on .tf,.aw-in .stb .up svg,.aw-in .tf-wl circle,.aw-in .tw-glow{animation:none}
}
`;

const lu = (d: string, sw = 1.6) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// Lucide's glyphs, as the app uses them.
const g = {
  chevL: lu('<path d="m15 18-6-6 6-6"/>'),
  chevR: lu('<path d="m9 18 6-6-6-6"/>'),
  chevD: lu('<path d="m6 9 6 6 6-6"/>'),
  house: lu('<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  x: lu('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', 2),
  plus: lu('<path d="M5 12h14"/><path d="M12 5v14"/>'),
  upload: lu('<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>'),
  layers: lu('<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>'),
  frame: lu('<path d="M22 6H2M22 18H2M6 2v20M18 2v20"/>'),
  images: lu('<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.3-1.3a2.4 2.4 0 0 0-3.4 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>'),
  db: lu('<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>'),
  chart: lu('<path d="M12 16v5"/><path d="M16 14v7"/><path d="M20 10v11"/><path d="m22 3-8.65 8.65a.5.5 0 0 1-.7 0L9.35 8.35a.5.5 0 0 0-.7 0L2 15"/><path d="M4 18v3"/><path d="M8 14v7"/>'),
  gear: lu('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
  panelL: lu('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>'),
  panelR: lu('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>'),
  file: lu('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>'),
  fileText: lu('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8M16 13H8M16 17H8"/>'),
  hash: lu('<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>'),
  rows: lu('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M21 9H3M21 15H3"/>'),
  type: lu('<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>'),
  link: lu('<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><path d="M8 12h8"/>'),
  image: lu('<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>'),
  imagePlus: lu('<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/>'),
  monitor: lu('<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>'),
  reload: lu('<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>'),
  open: lu('<path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6"/><path d="m21 3-9 9"/><path d="M15 3h6v6"/>'),
  ext: lu('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
  full: lu('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  more: lu('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'),
  history: lu('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>'),
  gridPlus: lu('<path d="M12 3v17a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1H3"/><path d="M16 19h6M19 22v-6"/>'),
  pointer: lu('<path d="M4.04 4.69a.5.5 0 0 1 .65-.65l16 6.5a.5.5 0 0 1-.06.95l-6.13 1.58a2 2 0 0 0-1.43 1.43l-1.58 6.13a.5.5 0 0 1-.95.06z"/>'),
  mic: lu('<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>'),
  check: lu('<path d="M20 6 9 17l-5-5"/>', 2.2),
  circleX: lu('<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>'),
  alert: lu('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>'),
  loader: lu('<path d="M21 12a9 9 0 1 1-6.219-8.56"/>'),
  crop: lu('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>'),
  download: lu('<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>'),
  broom: lu('<path d="m16 22-1-4"/><path d="M19 14a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2h-3a1 1 0 0 1-1-1V4a2 2 0 0 0-4 0v5a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2v1a1 1 0 0 0 1 1"/><path d="M5 14h14l1.97 6.77A1 1 0 0 1 20 22H4a1 1 0 0 1-.97-1.23z"/><path d="m8 22 1-4"/>'),
  fit: lu('<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>'),
  group: lu('<path d="M3 7V5c0-1.1.9-2 2-2h2M17 3h2c1.1 0 2 .9 2 2v2M21 17v2c0 1.1-.9 2-2 2h-2M7 21H5c-1.1 0-2-.9-2-2v-2"/><rect width="7" height="5" x="7" y="7" rx="1"/><rect width="7" height="5" x="10" y="12" rx="1"/>'),
  filter: lu('<path d="M3 6h18M7 12h10M10 18h4"/>'),
  sort: lu('<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/>'),
  palette: lu('<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"/>'),
  eyeOff: lu('<path d="M10.73 5.08a10.74 10.74 0 0 1 11.2 6.57 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-1.44 2.49"/><path d="M14.08 14.16a3 3 0 0 1-4.24-4.24"/><path d="M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14"/><path d="m2 2 20 20"/>'),
  bell: lu('<path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/>'),
  table: lu('<path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>'),
  search: lu('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  cal: lu('<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  globe: lu('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'),
  compass: lu('<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.8 5.41a2 2 0 0 1-1.27 1.27L7.76 16.24l1.8-5.41a2 2 0 0 1 1.27-1.27z"/>'),
  sparkles: lu('<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/><path d="M20 3v4M22 5h-4M4 17v2M5 18H3"/>'),
};
// Claude's mark (the app's LOGOS.claude), in Claude's own orange wherever Claude is named.
const claude = `<svg class="cm" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"/></svg>`;

const num = (n: number) => Math.round(n).toLocaleString("en-US");

const p = (i: number, tag: string, cls: string, html: string, style = "") =>
  `<${tag} class="pc ${cls}" style="--i:${i}${style ? `;${style}` : ""}">${html}</${tag}>`;

const net = (cls = "f-net") => {
  const pts = Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.39996, r = 44 * Math.sqrt((i + 0.5) / 22);
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  });
  const lines = pts.flatMap(([x, y], i) =>
    pts.slice(i + 1).filter(([u, v]) => Math.hypot(u - x, v - y) < 30)
      .map(([u, v]) => `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${u.toFixed(1)}" y2="${v.toFixed(1)}"/>`)).join("");
  const dots = pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.3"/>`).join("");
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#7d9bff" stroke-width=".4" opacity=".6">${lines}</g><g fill="#c9d6ff">${dots}</g></svg>`;
};

const iso = (() => {
  const box = (x: number, y: number, s: number) =>
    `<g transform="translate(${x} ${y})"><path d="M0 ${s * .5}L${s} 0L${s * 2} ${s * .5}L${s} ${s}Z" fill="#2a2c33"/><path d="M0 ${s * .5}L${s} ${s}V${s * 1.6}L0 ${s * 1.1}Z" fill="#17181c"/><path d="M${s} ${s}L${s * 2} ${s * .5}V${s * 1.1}L${s} ${s * 1.6}Z" fill="#202227"/><path d="M${s * .7} ${s * .45}l${s * .5} -${s * .25}" stroke="#7d9bff" stroke-width="1.2"/></g>`;
  return `<svg viewBox="0 0 160 70" aria-hidden="true"><path d="M10 40L80 6L150 40L80 74Z" fill="#1d1e23" stroke="#2c2e36"/>${box(40, 16, 13)}${box(70, 10, 15)}${box(96, 22, 13)}${box(62, 32, 11)}</svg>`;
})();

// ── Canvas: the page's sections as frames in one group, tidied three across ──
const frames: [string, string, string?][] = [
  ["Hero", `
    <div class="f-glow"></div>
    <div class="f-row">${p(0, "span", "f-logo", "<i></i>Tidewell")}${p(0, "span", "f-btn", "Get started →")}</div>
    <div class="f-col" style="margin-top:4px">
      ${p(1, "span", "f-badge", "<b>★ 4.8</b>2M+ questions answered")}
      ${p(2, "div", "f-h xl", "Support that<br>answers itself.")}
      ${p(3, "div", "f-t", "An AI agent that clears most questions in seconds.")}
      ${p(4, "span", "f-btn", "Start free trial →")}
      ${p(5, "div", "f-shot", "<div><span></span><span></span></div>")}
    </div>`],
  ["Features", `
    <div class="f-col">
      ${p(0, "span", "f-eb", "Why Tidewell")}
      ${p(1, "div", "f-h", "Answer more.<br>Hire less.")}
      ${p(2, "div", "f-t", "Every channel, an AI agent and your team's inbox in one place.")}
    </div>
    ${p(3, "div", "f-iso", iso)}
    ${p(4, "div", "f-tabs", ["Channels", "AI agent", "Inbox", "Insights"].map((t, i) => `<span${i ? "" : ' class="on"'}><i></i>${t}</span>`).join(""))}`],
  ["Proof", `
    ${p(0, "div", "", net(), "position:absolute;inset:0")}
    ${p(0, "span", "f-eb", "Trusted by support teams", "position:relative")}
    ${p(1, "div", "f-h xl", "Real<br>teams", "position:relative;font-size:26px")}
    ${p(2, "div", "f-stats", [["38M+", "Questions answered"], ["71%", "Solved by AI"], ["9,000+", "Support teams"], ["4.8/5", "Average rating"]].map(([n, l]) => `<div><b>${n}</b><small>${l}</small></div>`).join(""))}`],
  ["Suite", `
    ${p(0, "span", "f-eb", "The Tidewell suite")}
    ${p(1, "div", "f-h", "Stop answering tickets.<br>Start resolving them.")}
    ${p(2, "span", "f-btn w", "Explore the suite →", "align-self:flex-start")}
    ${p(3, "div", "f-stk", `<span><i></i>Order status</span><span class="on"><i></i>Billing questions<em>81% resolved</em></span><span><i></i>Password resets</span>`)}`, "bl"],
  ["Platform", `
    <div class="f-col">
      ${p(0, "span", "f-eb", "One platform, all connected")}
      ${p(1, "div", "f-h", "Your whole support desk.<br>One place.")}
    </div>
    ${p(2, "div", "f-cards", [["AI agent", "Answers in your brand's voice."], ["Help center", "Articles your AI learns from."], ["Shared inbox", "Every channel, one queue."]].map(([t, d]) => `<div><i></i><b>${t}</b><small>${d}</small></div>`).join(""))}`, "wt"],
  ["Get started", `
    <div class="f-glow" style="background:radial-gradient(60% 50% at 50% 40%,rgba(53,99,255,.4),transparent 70%)"></div>
    <div class="f-col" style="flex:1;justify-content:center">
      ${p(0, "div", "f-h xl", "Answer your first<br>question today.")}
      ${p(1, "div", "f-t", "Set up in an afternoon. Free for 14 days.")}
      ${p(2, "span", "f-btn", "Start free trial →")}
    </div>
    ${p(3, "div", "f-ft", "<span>© 2026 Tidewell</span><span>Pricing · Docs · Status</span>")}`],
];

const canvasView = `
<div class="bo" data-v="canvas">
  <div class="bo-b">
    <span class="ib">${g.panelL}</span><b>Canvas</b><span class="tsp"></span>
    <span class="lb">${g.crop}Add frame</span><span class="lb">${g.download}Import</span>
    <span class="ib">${g.broom}</span><span class="ib">${g.fit}</span>
  </div>
  <div class="brd"><div class="bw"><div class="grp">
    <span class="gt">${g.group}Tidewell home<em>${frames.length}</em></span>
    <div class="frs">${frames
      .map(([name, body, tone]) => `<div class="fr go done"><div class="fr-h">${g.monitor}${name}</div><div class="fc${tone ? ` ${tone}` : ""}">${body}</div></div>`)
      .join("")}</div>
  </div></div></div>
</div>`;

// ── Assets: the popover's images ──
const assets: [string, string, string][] = [
  ["hero-glow.jpg", "a-glow", ""],
  ["inbox-shot.png", "a-sh", `<div class="a-ui"><span></span><span></span><span></span></div>`],
  ["og-image.png", "a-og", `<b>Support that<br>answers itself.</b><small>tidewell.originkit.site</small>`],
  ["maya-chen.jpg", "a-av", `<i class="a-av" style="background:radial-gradient(70% 70% at 40% 30%,#e3b58e,#a86e45)">M</i>`],
  ["luis-ortega.jpg", "a-av", `<i class="a-av" style="background:radial-gradient(70% 70% at 40% 30%,#9fcdb4,#4f8a6c)">L</i>`],
  ["sara-ahmed.jpg", "a-av", `<i class="a-av" style="background:radial-gradient(70% 70% at 40% 30%,#bcb0f6,#6c5bd0)">S</i>`],
  ["channels.png", "a-iso", iso],
  ["network.png", "a-net", net("")],
  ["favicon.png", "a-fav", `<i class="a-lg"></i>`],
];
const assetsPop = `
<div class="as" data-v="assets">
  <div class="as-h"><b>Assets</b><em>${assets.length} images</em><span class="ib">${g.x}</span></div>
  <div class="as-t"><div class="as-s">${g.search}Search images</div></div>
  <div class="as-b"><div class="as-g">${assets
    .map(([n, cls, art], i) => `<div class="at si${i === 1 ? " on" : ""}" style="--i:${i}"><div class="at-a ${cls}">${art}</div><span class="at-n">${n}</span></div>`)
    .join("")}</div></div>
  <div class="as-f"><div class="as-d">${g.imagePlus}<span><b>Drop images</b> or click to upload</span></div></div>
</div>`;

// ── Data: the site's forms, and the entries Contact sales has had ──
const forms: [string, number][] = [["Trial sign-ups", 214], ["Contact sales", 7], ["Newsletter", 1208]];
const entries: string[][] = [
  ["Maya Chen", "maya@northwindgoods.com", "Northwind Goods", "We run support for three stores. Can Tidewell answer in all three brand voices?", "/pricing", "Dec 2, 2026"],
  ["Luis Ortega", "luis@brightline.io", "Brightline", "Looking for a demo next week, ideally Tuesday or Wednesday afternoon.", "Home", "Dec 1, 2026"],
  ["Sara Ahmed", "sara.ahmed@kettle.co", "Kettle & Co.", "Does the Team plan include WhatsApp, or is that an add-on?", "/pricing", "Nov 30, 2026"],
  ["Tom Becker", "tom@fieldnote.app", "", "Sent without JavaScript", "/contact", "Nov 28, 2026"],
  ["Aiko Mori", "aiko@parcellane.jp", "Parcel Lane", "We answer around 40k questions a month in English and Japanese. What would that cost?", "Home", "Nov 27, 2026"],
  ["Daniel Reyes", "d.reyes@loophealth.com", "Loop Health", "Is the AI agent HIPAA compliant? Our support touches patient bookings.", "/customers", "Nov 26, 2026"],
  ["Priya Nair", "priya@coastline.studio", "Coastline", "Testing the form from the preview.", "Home", "Nov 25, 2026"],
];
const dataView = `
<div class="bo dv" data-v="data">
  <aside class="dfm">
    <div class="dfm-h"><b>Data</b><span>${forms.length}</span></div>
    <div class="dfl">${forms.map(([n, c], i) => `<div class="dfo${i === 1 ? " on" : ""}">${g.table}<span>${n}</span><em>${num(c)}</em></div>`).join("")}</div>
    <div class="dfm-c"><i></i>Connected<code>site 7c1e04ad</code></div>
  </aside>
  <section class="dmn">
    <div class="dtl">
      <span class="db ic">${g.filter}</span><span class="db ic">${g.sort}</span><span class="db ic">${g.palette}</span><span class="db ic">${g.group}</span>
      <span class="db ht"><span>Height</span><b>Medium${g.chevD}</b></span>
      <span class="db ic">${g.eyeOff}</span><span class="db ic">${g.search}</span><span class="tsp"></span>
      <span class="db ic">${g.bell}</span><span class="db rz">Import</span><span class="db ic gh">${g.panelR}</span>
    </div>
    <div class="dtb">
      <div class="dr h"><span class="ix"><i class="ck mx"></i></span>${["Name", "Email", "Company", "Message", "Sent from", "Submitted at"].map((f) => `<span>${f}</span>`).join("")}</div>
      ${entries.map((r, i) => `<div class="dr si${i === 1 ? " chk" : ""}" style="--i:${i}"><span class="ix"><i class="ck${i === 1 ? " on" : ""}">${i === 1 ? g.check : ""}</i></span>${r
        .map((v, k) => `<span${v ? "" : ' class="e"'}><span class="dc${k === 1 ? " one" : ""}">${v || "—"}</span></span>`).join("")}</div>`).join("")}
    </div>
    <div class="dft"><span>${entries.length} entries · 1 selected</span><span class="db ic gh">${g.reload}</span></div>
  </section>
</div>`;

// ── Analytics: thirty days of Tidewell's visitors, a day picked on the line ──
const DAY0 = Date.UTC(2026, 10, 4), N = 30, PICK = 14;
const dt = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }); return (d: Date) => f.format(d); };
const short = dt({ month: "short", day: "numeric" }), long = dt({ weekday: "long", month: "short", day: "numeric" }), wday = dt({ weekday: "long" });
const noise = (a: number, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
const WEEK = [0.72, 1, 1.07, 1.1, 1.05, 0.94, 0.74];
const EVENT: Record<number, number> = { 6: 190, 14: 820, 21: 270 };
const days = Array.from({ length: N }, (_, i) => {
  const date = new Date(DAY0 + i * 864e5), part = i === N - 1 ? 0.55 : 1;
  const usual = (300 + i * 6) * WEEK[date.getUTCDay()];
  return { date, usual: usual * part, v: Math.round((usual * (1 + noise(i) * 0.08) + (EVENT[i] || 0)) * part) };
});
const scale = (max: number) => {
  const mag = 10 ** Math.floor(Math.log10(max / 4));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((k) => k * mag).find((x) => x * 4 >= max) ?? mag * 10);
  return [step, step * Math.ceil(max / step)];
};
const plotLines = (step: number, top: number, fmt = num) => {
  const vals = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
  return [vals.map((v) => `<i class="ln" style="bottom:${(v / top) * 100}%"></i>`).join(""), vals.map((v) => `<span style="bottom:${(v / top) * 100}%">${fmt(v)}</span>`).join("")];
};
const off = (i: number) => ((days[i].v - days[i].usual) / days[i].usual) * 100;
const odd = days.map((_, i) => i).filter((i) => i < N - 1).sort((a, b) => Math.abs(off(b)) - Math.abs(off(a))).slice(0, 3).sort((a, b) => a - b);
const lineChart = (() => {
  const H = 260, [step, top] = scale(Math.max(...days.map((d) => Math.max(d.v, d.usual))));
  const sx = (k: number) => (k / (N - 1)) * 1000, y = (v: number) => H - (v / top) * H, pos = (k: number) => `${(k / (N - 1)) * 100}%`;
  const path = (vs: number[], a = 0, b = vs.length) => `M${vs.slice(a, b).map((v, i) => `${sx(i + a).toFixed(1)},${y(v).toFixed(1)}`).join(" L")}`;
  const vs = days.map((d) => d.v), us = days.map((d) => d.usual), [lines, ys] = plotLines(step, top);
  const every = Math.max(1, Math.round(N / 7)), side = (k: number) => (k === 0 ? "first" : k === N - 1 ? "last" : "");
  const name = (k: number) => (k === N - 1 ? "Today" : short(days[k].date));
  const xs = days.map((_, k) => ((N - 1 - k) % every === 0 && Math.abs(k - PICK) > every * 0.5 ? `<span class="${side(k)}" style="left:${pos(k)}">${name(k)}</span>` : "")).join("");
  return `<div class="tf-pl"><div class="tf-ar">${lines}<div class="tf-ln">
    <svg viewBox="0 0 1000 ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="aw-wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2F2F3" stop-opacity=".2"/><stop offset=".45" stop-color="#F2F2F3" stop-opacity=".07"/><stop offset="1" stop-color="#F2F2F3" stop-opacity="0"/></linearGradient></defs>
      <path d="${path(vs)} L1000,${H} L0,${H} Z" fill="url(#aw-wash)"/>
      <path d="${path(us)}" class="us"/>
      <path d="${path(vs, 0, N - 1)}" class="nw"/><path d="${path(vs, N - 2)}" class="nw pt"/>
      <line x1="${sx(PICK)}" x2="${sx(PICK)}" y1="0" y2="${H}" class="gd"/>
    </svg><span class="dot" style="left:${pos(PICK)};top:${y(vs[PICK]).toFixed(1)}px"></span></div></div>
    <div class="tf-y">${ys}</div>
    <div class="tf-x dt">${xs}<span class="pk" style="left:${pos(PICK)}">${short(days[PICK].date)}</span></div></div>`;
})();
const pick = days[PICK], curve = (h: number) => Math.exp(-((h - 15) ** 2) / 34) + 0.35 * Math.exp(-((h - 21) ** 2) / 6) + 0.05;
const hourW = Array.from({ length: 24 }, (_, h) => curve(h) + 2.2 * Math.exp(-((h - 16) ** 2) / 5));
const hours = hourW.map((w) => Math.round((pick.v * w) / hourW.reduce((a, b) => a + b, 0)));
const hourChart = (() => {
  const busy = hours.indexOf(Math.max(...hours)), [step, top] = scale(Math.max(...hours, 4)), [lines, ys] = plotLines(step, top);
  const h12 = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
  const bars = hours.map((v, h) => `<i${h === busy ? ' class="on"' : ""} style="--h:${(v / top) * 100}">${h === busy ? `<em>${h12(h)} · ${v}</em>` : ""}</i>`).join("");
  const xs = [0, 4, 8, 12, 16, 20].map((h) => `<span${h ? ` style="left:${((h + 0.5) / 24) * 100}%"` : ' class="first"'}>${h12(h)}</span>`).join("");
  return `<div class="tf-hr"><span>Visitors by hour</span><div class="tf-pl"><div class="tf-ar">${lines}<div class="tf-bs">${bars}</div></div><div class="tf-y">${ys}</div><div class="tf-x">${xs}</div></div></div>`;
})();
const total = days.reduce((a, d) => a + d.v, 0);

// Where they are: Natural Earth land on a 1.5° grid (the app's worldgrid.js, run-length encoded: - sea, # land,
// a India, b United States, c Germany, d United Kingdom, e Brazil, f Australia). Each run is one dashed stroke, a dot per cell.
const WORLD = "-57#2-1#15-2#34-71#3|-56#6-1#8-5#32-19#6-1#3-45#5|-45#2-8#1-7#5-3#36-22#3-2#2-50#1|-39#3-4#2-5#2-1#3-1#7-6#33-57#3-21#4-1#3|-45#4-4#2-1#11-14#25-51#3-18#17-17#4-2#2|-37#6-6#1-3#2-1#3-2#2-1#1-1#2-15#23-50#2-16#25-3#3-8#3|-36#4-1#9-3#3-4#10-13#21-50#3-9#2-3#35-7#7|-13b6-25#7-5#3-2#13-10#19-33#5-24#3-2#56|-11b15#2-1#13-2#4-2#2-2#2-1#4-2#3-3#6-11#17-29#12-17#3-2#2-2#63-1#6|#3-7b16#21-1#13-1#4-3#1-1#6-7#14-32#17-2#1-2#17-1#70|-1#6-2b17#37-8#4-1#2-6#12-8#2-1#3-18#15-4#93|-4#1-6b15#35-1#3-3#8-9#8-12#5-17#7-2#7-2#93|-10b16#33-14#2-1#1-9#6-33#7-2#106|-9b17#32-10#4-15#5-31#8-3#91-1#2-1#7|-9b1-1b7-1b2-4b2#30-11#6-50#8-3#1-3#84-5#2-3#1|-15b2-11b3#27-10#10-39d1-6#2-1#4-5#78-12#2|-14b2-1b1-13b1#28-9#10-37d3-7#1-1#3-3#79-11#5|-12b1-19b1#30-5#12-37d2-6#1-1#1-6#77-13#4|-31#1-1#32-2#15-32#2-2d2-6c3-1#81-1#1-11#3|-34#32-2#15-31#2-1d4-2#2c5#86-8#2|-35#46-1#1-34d4#3c5#85-1#1|-35#40-2#1-3#2-37#4c4#86-1#1|-37b25#15-4#4-32#8c4#84|-37b27#9b2#3-1#1-39#21-1#3-1#8-2#57-3#1|-37b28#5b5-2#2-40#9-2#10-2#2-1#6-3#57|-37b28#2b6-41#3-2#6-2#2-2#8-8#5-2#56-4#3|-37b28#1b7-41#8-6#2-3#6-3#2-4#4-3#52-6#1|-37b34-43#6-6#1-3#2-1#3-1#1-1#14-2#45-1#5-7#1|-38b32-44#6-14#1-3#15-3#43-4#2-8#1|-38b32-44#5-9#2-4#2-2#15-3#43-1#1-3#2-6#2|-39b30-51#7-17#56-4#2-5#3|-40b28-48#11-17#25a3#28-4#1-3#3|-42b25-47#14-15#27a3#28-5#3|-42#1-1#2b2#1b17-48#16-3#5-2#1-2#27a3#28-6#1|-43#1-1#5b10-3b3-48#38-1#16a5#27|-44#9b3-9b1-46#40-2#14a6#8a2#17|-44#1-2#7b1-10b2-44#31-2#9-2#2-1#8a11#4a3#16|-45#1-1#8-55#33-2#9-3#1-1#8a12#1a3#17|-46#1-2#6-55#34-1#13-7#1a13#2a2#16-1#1|-49#6-9#3-42#35-2#14-6a13#1-1#15-4#1|-50#5-5#2-6#2-39#36-1#13-8a11-3#10-2#1|-16b1-33#6-4#2-9#2-36#36-2#11-11a8-5#9-2#1|-52#9-7#1-3#1-2#1-33#37-2#10-11a7-7#8-9#1|-54#7-48#37-2#7-14a6-8#1-1#7-8#2|-58#7-44#38-2#5-15a4-12#8-7#1|-60#4-45#39-1#2-19a4-11#8-9#1|-62#2-8#1-36#40-21a3-13#1-1#5-10#1|-63#1-6#6-1#1-32#39-1#4-17a2-17#2-7#1-2#1|-64#4-1#10-32#43-17a1-1#1-12#1-11#1|-66#1-1#13-31#41-20#2-11#1-14#1-1#1|-68#14-31#8-2#30-34#1-9#1-5#1|-68#11e1#5-29#1-9#1-1#26-32#1-2#2-7#3|-68#9e3#5e1-41#24-34#2-1#1-6#3|-67#6e2#2e3#1e6-39#24-36#2-5#6-6#1|-67#6e13-40#23-37#3-4#5|-66#8e16-36#22-39#3-3#5-2#2-6#1|-67#7e19-34#20-41#3-3#4-1#1-1#1-3#2-1#7|-66#6e23-33#18-43#2-10#1-8#7-4#1|-66#5e26-31#18-45#1-17#1-2#6-1#2-2#1|-67#4e26-32#17-45#4-17#6|-68#3e26-32#17-57#1-10#2-2#1|-68#5e2#1e20-33#18|-69#8e18-34#18-61f2|-69#10e15-34#19-5#1-54f4-3f2|-70#10e14-34#19-4#3-49f7-4f3|-71#10e13-34#18-4#3-49f10-2f3-22#1|-73#9e12-34#17-4#4-49f15-21#1|-73#8e13-35#15-6#3-48f17|-73#8e12-36#14-6#3-45f22|-73#10e9-38#14-5#3-44f24|-73#11e5-41#14-5#3-44f25|-73#11e4-42#12-54f26|-73#11e4-42#12-54f26|-72#11e4-44#11-54f26|-72#10e5-44#10-56f25|-72#12e2-46#8-57f25|-72#12e1-47#7-58f6-7f11|-72#9-1#2-49#1-63f3-10f1-1f9|-72#10-131f7|-71#11-131f7-16#1|-71#7-139f1-18#3|-71#8-158#1|-71#6-140f2-15#2|-71#6-140f1-15#2|-70#6-155#3|-70#5-157#1|-70#6|-70#5-91#1|-70#4|-70#3|-71#1-1#2|-74#1";
const PLACES: Record<string, [string, string, number, number, number]> = {   // name, flag, share, lat, lon
  b: ["United States", "🇺🇸", 0.34, 40, -98], d: ["United Kingdom", "🇬🇧", 0.14, 54, -3], c: ["Germany", "🇩🇪", 0.12, 51, 10],
  a: ["India", "🇮🇳", 0.1, 22, 79], f: ["Australia", "🇦🇺", 0.05, -25, 134], e: ["Brazil", "🇧🇷", 0.03, -12, -50],
};
const MORE: [string, string, number][] = [["Canada", "🇨🇦", 0.07], ["France", "🇫🇷", 0.04], ["Netherlands", "🇳🇱", 0.03]];
const SHADES = ["var(--v6)", "var(--v5)", "var(--v4)", "var(--v3)", "var(--v2)", "var(--v1)"];
const mapView = (() => {
  const runs: Record<string, string> = {};
  WORLD.split("|").forEach((row, y) => {
    let x = 0;
    row.replace(/([-#a-f])(\d+)/g, (_, c: string, n: string) => {
      const k = +n;
      if (c !== "-") runs[c] = (runs[c] || "") + `M${6 + 3 * x} ${3 * y - 2}h${3 * k - 2}`;
      x += k;
      return "";
    });
  });
  const top = PLACES.b[2];
  const fill = (c: string) => (c === "#" ? "var(--b5)" : SHADES[Math.max(0, Math.min(5, Math.round((0.35 + (PLACES[c][2] / top) * 0.55) * 5)))]);
  const paths = Object.entries(runs).map(([c, d]) => `<path d="${d}" stroke="${fill(c)}"/>`).join("");
  const pings = ["b", "d", "c"].map((c) => `<circle cx="${(PLACES[c][4] + 180) * 2 + 5}" cy="${(80 - PLACES[c][3]) * 2}" r="7"/>`).join("");
  const rows = [...Object.values(PLACES).map(([n, f, s]) => [n, f, s] as [string, string, number]), ...MORE].sort((a, b) => b[2] - a[2]);
  const all = rows.reduce((t, r) => t + r[2], 0);
  const list = rows.map(([n, f, s]) => `<div style="--w:${(s / rows[0][2]) * 100}%"><span class="fl">${f}</span><span class="nm">${n}</span><span class="v">${num(total * s)}</span><b>${((s / all) * 100).toFixed(1)}%</b></div>`).join("");
  return `<div class="tf-mp"><div class="tf-wl"><svg viewBox="8 0 714 280" aria-hidden="true">${paths}${pings}</svg></div><div class="tf-cn">${list}</div></div>`;
})();

const listCard = (icon: string, title: string, head: string, rows: [string, number][], share = false) => {
  const topV = rows[0][1];
  return `<section class="tf-c"><header><b>${title}</b>${icon}</header><div class="tf-bd"><div class="tf-hd">${head}<span>${share ? "Share" : "Visitors"}</span></div>
    <div class="tf-rw">${rows.map(([n, v]) => `<div><i style="--w:${Math.max(4, (v / topV) * 100)}%"></i><span>${n}</span><b>${share ? `${v}%` : num(total * v / 100)}</b></div>`).join("")}</div></div></section>`;
};
const analyticsView = `
<div class="bo" data-v="analytics">
  <div class="an-h">
    <h5>Analytics</h5><span class="an-st">tidewell.originkit.site${g.ext}</span><span class="an-on"><i></i>4 online</span>
    <div class="drf"><span>${g.cal}</span><span>Last 30 days${g.chevD}</span></div>
  </div>
  <div class="an-sc"><div class="tfz"><div class="tf">
    <section class="tf-c">
      <div class="tf-tb">${[["Visitors", num(total), "+38%"], ["Page views", num(total * 2.3), "+41%"], ["Bounce rate", "47%", "−3 pts"]]
        .map(([l, v, d]) => `<div><span>${l}</span><strong>${v}</strong><em>${d}</em></div>`).join("")}</div>
      <div class="tf-ch">
        <div class="tf-od"><span>Stood out</span>${odd.map((i) => `<b${i === PICK ? ' class="on"' : ""}>${short(days[i].date)}<em>+${Math.round(off(i))}%</em></b>`).join("")}</div>
        ${lineChart}
      </div>
    </section>
    <section class="tf-c">
      <header><b>${long(pick.date)}</b><span>${N - 1 - PICK} days ago</span><div class="tf-nv"><span>${g.chevL}</span><span>${g.chevR}</span></div></header>
      <div class="tf-dy">
        <div class="tf-ab"><span>Visitors</span><strong>${num(pick.v)}</strong>
          <p><b class="good">${Math.round(off(PICK))}% more</b> than usual. Most came from <b>producthunt.com</b>.</p>
          <dl><div><dt>Usual ${wday(pick.date)}</dt><dd>${num(pick.usual)}</dd></div><div><dt>Page views</dt><dd>${num(pick.v * 2.4)}</dd></div><div><dt>Bounce rate</dt><dd>54%</dd></div></dl>
        </div>
        ${hourChart}
      </div>
    </section>
    <section class="tf-c"><header><b>Where they are</b>${g.globe}</header>${mapView}</section>
    <div class="tf-3">
      ${listCard(g.fileText, "Top pages", "<span>Page</span>", [["/", 41], ["/pricing", 17], ["/features/ai-agent", 12], ["/customers", 9], ["/docs", 7], ["/contact", 5]])}
      ${listCard(g.compass, "Sources", "<span>Came from</span>", [["Direct", 31], ["google.com", 24], ["producthunt.com", 18], ["linkedin.com", 9], ["x.com", 6], ["g2.com", 4]])}
      ${listCard(g.monitor, "Technology", `<div class="sgm"><span class="on">Browsers</span><span>Systems</span><span>Devices</span></div>`, [["Chrome", 58], ["Safari", 24], ["Edge", 9], ["Firefox", 6], ["Arc", 3]], true)}
    </div>
  </div></div></div>
</div>`;

// ── The editor ──
const row = (d: number, icon: string, name: string, cls = "", kids?: boolean, open?: boolean) =>
  `<div class="lr${cls}" style="--d:${d}">${d ? '<i class="g"></i>' : ""}<i class="cv${kids ? (open ? " o" : "") : " no"}">${g.chevR}</i>${icon}<span>${name}</span></div>`;
const layers = `
<div class="ly">
  <div class="ly-h"><b>Layers</b><span class="ib">${g.panelL}</span></div>
  <div class="ly-b">
    <div class="ly-s"><span>Pages</span><span class="ib">${g.plus}</span></div>
    <div class="ly-pp">${["Home", "Pricing", "Customers", "Contact"].map((n, i) => `<div class="lp${i ? "" : " on"}">${g.file}${n}</div>`).join("")}</div>
    <div class="ly-s"><span>Home</span></div>
    <div class="ltr">
      ${row(0, g.hash, "Hero", " f on", true, true)}
      ${row(1, g.rows, "Navigation", "", true)}
      ${row(1, g.type, "Support that answers itself.")}
      ${row(1, g.link, "Start free trial")}
      ${row(1, g.image, "Inbox screenshot")}
      ${frames.slice(1).map(([n]) => row(0, g.hash, n, " f", true)).join("")}
    </div>
  </div>
</div>`;

const convos: [string, string, string, string, string[], boolean?][] = [
  ["M", "", "Maya Chen", "Can I change the size on my order?", ["Chat", "AI draft ready"], true],
  ["L", " g", "Luis Ortega", "My invoice shows the wrong company name", ["Email", "AI draft ready"]],
  ["S", " v", "Sara Ahmed", "Does the Team plan cost per seat?", ["WhatsApp"]],
];

const steps = (names: string[], two = false) =>
  `<ul class="stp${two ? " two" : ""}">${names.map((n) => `<li>${g.check}${n}</li>`).join("")}</ul>`;

// rail: [the views it's lit in, icon]
const rail: [string, string][] = [["layers assets", g.layers], ["canvas", g.frame], ["assets", g.images], ["data", g.db], ["analytics", g.chart]];

const app = `
<div class="app vl" data-view="layers">
  <div class="ts">
    <div class="lt"><i></i><i></i><i></i></div>
    <span class="tbb back">${g.chevL}</span><span class="tbb off fwd">${g.chevR}</span>
    <span class="tbb home">${g.house}</span>
    <div class="tab on"><span>Tidewell</span><b class="tx">${g.x}</b></div>
    <div class="tab"><span>Lumen Studio</span></div>
    <span class="tbb new">${g.plus}</span>
    <span class="tsp"></span>
    <div class="ta">
      <span class="ob gh">${ic.github}</span>
      <span class="ob">${g.upload}Export</span>
      <span class="ob"><img src="/avatars/maya-lin.svg" alt="" width="20" height="20">Share</span>
      <span class="pb">Publish</span>
    </div>
  </div>
  <div class="bdy">
    <div class="rl">${ic.logo}<span class="rs"></span>${rail.map(([v, svg]) => `<span class="ri${v.split(" ").includes("layers") ? " on" : ""}" data-v="${v}">${svg}</span>`).join("")}<span class="rs"></span><span class="ri">${g.gear}</span></div>
    <div class="ws">
      ${layers}
      <section class="cc">
        <div class="cb">
          <span></span>
          <div class="cb-c">
            <span class="ib">${g.monitor}</span>
            <div class="adr"><span class="adr-b"><em>/</em>${g.chevD}</span><i class="sep"></i><span class="rld">${g.reload}</span></div>
            <div class="pr"><span>${g.open}</span><i class="sep"></i><span>${g.full}</span></div>
          </div>
          <div class="cb-r"><span class="ib">${g.more}</span></div>
        </div>
        <div class="pv">
          <div class="tw-glow"></div>
          <div class="tw-nav">
            <span class="tw-logo"><i></i>Tidewell</span>
            <span class="tw-links"><span>Product</span><span>Customers</span><span>Pricing</span></span>
            <span class="tw-r"><span class="tw-ghost">Log in</span><span class="tw-btn">Get started →</span></span>
          </div>
          <div class="tw-hero">
            <span class="tw-badge"><b>★ 4.8 rating</b><span class="tw-faces"><i></i><i></i><i></i></span>2M+ questions answered</span>
            <h4>Support that<br>answers itself.</h4>
            <p>Tidewell's AI agent clears most questions in seconds, across chat, email and WhatsApp, and hands the rest to your team with a reply already written.</p>
            <span class="tw-btn lg">Start free trial →</span>
          </div>
          <div class="tw-shot">
            <div class="tw-app">
              <div class="tw-sb">
                <span class="tw-logo"><i></i>Tidewell</span>
                <span class="tw-it on">Inbox<em>24</em></span>
                <span class="tw-lb">AUTOMATE</span>
                <span class="tw-it">AI agent</span><span class="tw-it">Help center</span><span class="tw-it">Workflows</span>
              </div>
              <div class="tw-ls">
                <div class="tw-lh">Open conversations<span>24</span></div>
                ${convos.map(([l, c, n, m, tags, on], i) =>
                  `<div class="tw-cv${on ? " on" : ""}"><div class="tw-n"><span class="tw-av${c}">${l}</span>${n}<time>${[2, 6, 11][i]}m</time></div><p>${m}</p><div class="tw-tg">${tags.map((t) => `<span${t.startsWith("AI") ? ' class="ai"' : ""}>${t}</span>`).join("")}</div></div>`).join("")}
              </div>
              <div class="tw-cn">
                <div class="tw-ch"><div><b>Maya Chen</b><small>Order #20417 · Live chat</small></div><span>Resolve</span></div>
                <div class="tw-bub">Hi! Can I change the size on order #20417 to a medium?</div>
                <div class="tw-ai"><b>✦ TIDEWELL AI · DRAFT</b>Of course, Maya. It hasn't shipped yet, so I've switched it to a medium. Anything else?<small>Source: Help center › Changing an order</small></div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <aside class="ch">
        <div class="chb"><div class="cts"><span class="ct x-d">Tidewell page</span><span class="ct x-a">New chat</span></div><span class="ib">${g.plus}</span><span class="tsp"></span><span class="ib">${g.history}</span></div>
        <div class="thw">
          <div class="thr x-d">
            <div class="bub">An AI support desk that answers customers on chat, email and WhatsApp.</div>
            <div class="ans">
              <span class="tht">${claude}Claude</span>
              Building a dark, calm page with the product front and centre.
              ${steps(["Navigation", "Hero and headline", "Inbox screenshot", "Blue glow"])}
            </div>
            <div class="ans">
              <span class="tht">${claude}Claude</span>
              Laying out the rest of the page on the canvas, side by side.
              ${steps(frames.map(([n]) => n), true)}
            </div>
          </div>
          <div class="thr x-a">
            <span class="an-sk">${g.sparkles}Ask about your traffic</span>
            <span class="an-q">What happened on ${short(pick.date)}?</span>
            <span class="an-q">How do I get another day like my best one?</span>
          </div>
        </div>
        <div class="cmp">
          <div class="cmp-t"><span class="x-d">Describe a change to the page</span><span class="x-a">Ask about your traffic, or describe a change</span></div>
          <div class="cmp-r"><span class="tl">${g.plus}</span><span class="tl">${g.gridPlus}</span><span class="tl md">${g.pointer}</span><span class="tsp"></span><span class="mdl">${claude}Opus 5.5${g.chevD}</span><span class="snd">${g.mic}</span></div>
        </div>
      </aside>
      ${canvasView}
      ${dataView}
      ${analyticsView}
    </div>
  </div>
  <div class="stb">
    <span class="on"><i></i>Preview live</span><span>${g.circleX}0 ${g.alert}0</span><span class="ok">${g.check}Synced</span>
    <span class="tsp"></span>
    ${["OriginKit", "Claude Code<em>Max</em>", "Figma", "ChatGPT", "GitHub"].map((s) => `<span class="on"><i></i>${s}</span>`).join("")}<span class="on">Plugins</span>
    <span class="on"><i></i>Published<span class="u">tidewell.originkit.site</span></span><span class="up">${g.loader}Updating v0.2.25</span>
  </div>
  ${assetsPop}
</div>
`;

export default function AppWindow({ shown = 600, view = "layers" }: { shown?: number; view?: View }) {
  const fitRef = useRef<HTMLDivElement>(null);
  const innRef = useRef<HTMLDivElement>(null);

  // Scale the 1120px window to the box's width.
  useEffect(() => {
    const fit = fitRef.current, inn = innRef.current;
    if (!fit || !inn) return;
    const scale = () => {
      const s = Math.min(1, fit.clientWidth / 1120);
      inn.style.transform = `scale(${s})`;
      fit.style.height = `${shown * s}px`;
    };
    scale();
    const ro = new ResizeObserver(scale);
    ro.observe(fit);
    return () => ro.disconnect();
  }, [shown]);

  // Show the picked view: its surface, its rail icon, the chat it has. On the Canvas the
  // frames build again in turn, each selected while it builds.
  useEffect(() => {
    const root = innRef.current;
    if (!root) return;
    const app = root.querySelector<HTMLElement>(".app");
    if (!app) return;
    app.dataset.view = view;
    app.classList.toggle("vl", view === "layers" || view === "assets");
    app.classList.toggle("va", view === "analytics");
    root.querySelectorAll<HTMLElement>("[data-v]").forEach((e) => e.classList.toggle("on", (e.dataset.v || "").split(" ").includes(view)));
    const timers: number[] = [];
    if (view === "canvas" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frs = Array.from(root.querySelectorAll<HTMLElement>(".fr"));
      frs.forEach((f) => f.classList.remove("go", "done"));
      void root.offsetWidth;
      frs.forEach((f, i) => {
        timers.push(window.setTimeout(() => f.classList.add("go"), 250 + i * 260));
        timers.push(window.setTimeout(() => f.classList.add("done"), 250 + (i + 1) * 260));
      });
    }
    return () => {
      timers.forEach(clearTimeout);
      root.querySelectorAll<HTMLElement>(".fr").forEach((f) => f.classList.add("go", "done"));
    };
  }, [view]);

  // Layers: a cursor clicks through the tree, each picked layer lit in the tree and
  // outlined, with its name, on the page in the preview. Loops while Layers is showing.
  useEffect(() => {
    const root = innRef.current;
    if (!root || view !== "layers") return;
    const pv = root.querySelector<HTMLElement>(".pv");
    const rows = Array.from(root.querySelectorAll<HTMLElement>(".ltr .lr"));
    if (!pv || rows.length < 5) return;
    const tree = root.querySelector<HTMLElement>(".ltr")!;
    let sel = pv.querySelector<HTMLElement>(".lsel");
    if (!sel) {
      sel = document.createElement("div");
      sel.className = "lsel nt";
      sel.innerHTML = '<i class="e x"></i><i class="e x"></i><i class="e y"></i><i class="e y"></i><i class="h"></i><i class="h"></i><i class="h"></i><i class="h"></i><b></b>';
      pv.appendChild(sel);
    }
    let hl = tree.querySelector<HTMLElement>(".lhl");
    if (!hl) {
      hl = document.createElement("i");
      hl.className = "lhl";
      tree.prepend(hl);
    }
    let cur = root.querySelector<HTMLElement>(".lcur");
    if (!cur) {
      cur = document.createElement("div");
      cur.className = "lcur";
      cur.innerHTML = '<i></i><svg viewBox="0 0 24 24"><path d="M5 3l14 7.5-6.2 1.6L10 18.5z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
      root.appendChild(cur);
    }
    const targets: [number, string, string][] = [
      [0, ".tw-hero", "Hero"],
      [1, ".tw-nav", "Navigation"],
      [2, ".tw-hero h4", "Heading"],
      [3, ".tw-hero .tw-btn.lg", "Link"],
      [4, ".tw-shot", "Image"],
      [2, ".tw-hero h4", "Heading"],
      [1, ".tw-nav", "Navigation"],
    ];
    const scale = () => root.getBoundingClientRect().width / 1120 || 1;
    const parts = Array.from(sel.children) as HTMLElement[];
    const show = (k: number, still = false) => {
      const [ri, q, name] = targets[k];
      const el = pv.querySelector<HTMLElement>(q);
      if (!el || !sel || !hl) return;
      tree.classList.add("lgo");
      rows.forEach((r, i) => r.classList.toggle("on", i === ri));
      hl.style.transform = `translateY(${rows[ri].offsetTop}px)`;
      hl.classList.add("on");
      const s = scale(), a = el.getBoundingClientRect(), p = pv.getBoundingClientRect();
      const pad = 4;
      const x = (a.left - p.left) / s - pad, y = (a.top - p.top) / s - pad;
      const w = a.width / s + pad * 2, h = a.height / s + pad * 2;
      const [t, b, l, r, h1, h2, h3, h4, tag] = parts;
      t.style.transform = `translate(${x}px,${y}px) scaleX(${w})`;
      b.style.transform = `translate(${x}px,${y + h - 1.5}px) scaleX(${w})`;
      l.style.transform = `translate(${x}px,${y}px) scaleY(${h})`;
      r.style.transform = `translate(${x + w - 1.5}px,${y}px) scaleY(${h})`;
      h1.style.transform = `translate(${x - 3.5}px,${y - 3.5}px)`;
      h2.style.transform = `translate(${x + w - 3.5}px,${y - 3.5}px)`;
      h3.style.transform = `translate(${x - 3.5}px,${y + h - 3.5}px)`;
      h4.style.transform = `translate(${x + w - 3.5}px,${y + h - 3.5}px)`;
      tag.style.transform = `translate(${x}px,${Math.max(0, y - 19)}px)`;
      tag.textContent = name;
      sel.style.setProperty("--fill", `translate(${x}px,${y}px) scale(${w},${h})`);
      sel.classList.add("on");
      if (!still) {
        el.classList.remove("lpop");
        void el.offsetWidth;
        el.classList.add("lpop");
      }
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reset = () => {
      sel?.classList.remove("on");
      sel?.classList.add("nt");
      hl?.classList.remove("on");
      tree.classList.remove("lgo");
      pv.querySelectorAll(".lpop").forEach((e) => e.classList.remove("lpop"));
      rows.forEach((x, i) => { x.classList.remove("hv"); x.classList.toggle("on", i === 0); });
    };
    if (reduce) { show(0, true); return reset; }

    // Quick rhythm: glide to the row, click, the box flows to its part of the page.
    const timers: number[] = [];
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
    let k = 0, alive = true;
    show(0, true);
    hl.classList.add("nt");
    void sel.offsetWidth;
    sel.classList.remove("nt");
    const step = () => {
      if (!alive || !cur) return;
      const row = rows[targets[k][0]];
      const s = scale(), a = row.getBoundingClientRect(), rr = root.getBoundingClientRect();
      cur.classList.add("on");
      cur.style.transform = `translate(${(a.left - rr.left) / s + 70 + (k % 3) * 14}px,${(a.top - rr.top) / s + 7}px)`;
      rows.forEach((x) => x.classList.remove("hv"));
      at(140, () => row.classList.add("hv"));
      at(210, () => { cur!.classList.remove("dn"); void cur!.offsetWidth; cur!.classList.add("dn"); show(k); });
      at(320, () => { cur!.classList.remove("dn"); row.classList.remove("hv"); });
      at(620, () => { k = (k + 1) % targets.length; if (k === 0) k = 1; step(); });
    };
    k = 1;
    at(150, step);
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      cur?.classList.remove("on", "dn");
      reset();
    };
  }, [view]);

  return (
    <div className="aw-fit" ref={fitRef} aria-hidden="true">
      <style>{css}</style>
      <div className="aw-in" ref={innRef} dangerouslySetInnerHTML={{ __html: app }} />
    </div>
  );
}
