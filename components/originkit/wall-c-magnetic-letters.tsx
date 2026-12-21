"use client";

import { useEffect, useRef } from "react";
import BuiltWallTop from "@/components/originkit/ui/built-wall/BuiltWallTop";

// Option C · Magnetic letters, in B2's fluid fill. Every letter carries the live ember-and-amber
// Fluid Field from the start: the field is drawn once for the whole word and each letter shows
// its own slice of it, cut to its shape, so at rest the word reads as one continuous fill and
// each letter takes its piece with it when it moves.
// Motion: the letters fly in from a scatter (turned, shrunk, blurred) and land in a stagger. Then
// the nearest ones lean toward the cursor in 3D, lift, swell and glow brighter. A click spins a
// letter right round, and when nobody's touching it a slow wave rolls through the word.

const WORD = "OriginKit";
const PAD = 0.22; // room around each glyph, in em, for the g's tail and the glow

// B2's fluid field: background #d24a0e, base #ff7a2e, accent #ffe6c4, speed 42, flow 70/110/150/300
const FIELD = { bg: [210, 74, 14], base: [255, 122, 46], accent: [255, 230, 196], speed: 0.84, scale: 0.7, warp: 1.1, beam: 1.5, glow: 3 };

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `
precision highp float;
uniform vec2 uRes;uniform float uTime,uScale,uWarp,uBeam,uGlowK;uniform vec3 uBg,uBase,uAccent;
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec2 mod289(vec2 x){return x-floor(x*(1./289.))*289.;}
vec3 permute(vec3 x){return mod289(((x*34.)+1.)*x);}
float snoise(vec2 v){
  const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);
  vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod289(i);
  vec3 p=permute(permute(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m=m*m;m=m*m;
  vec3 x=2.*fract(p*C.www)-1.;vec3 h=abs(x)-.5;vec3 ox=floor(x+.5);vec3 a0=x-ox;
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;return 130.*dot(m,g);
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;uv.x*=uRes.x/max(uRes.y,1.);
  vec2 st=uv*.7*uScale;
  st+=vec2(snoise(st+uTime*.05),snoise(st-uTime*.05))*.3*uWarp;
  float hi=max(.12,.1+.7*uBeam);
  float beam=smoothstep(.1,hi,snoise(vec2(st.x+st.y*1.5-uTime*.15,uTime*.02)));
  vec3 glow=mix(uBase,uAccent,snoise(uv*1.5+uTime*.1)*.5+.5);
  gl_FragColor=vec4(uBg+glow*beam*.7*uGlowK,1.);
}`;

// fixed scatter per letter (no randomness at render, so server and client agree)
const scatter = (i: number) => {
  const r = (n: number) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  // Rounded: Math.sin's last digits differ between the server's Node and a browser, and ×43758 lifts them into the
  // figures, so the page didn't hydrate (21 Dec 2026). Three places are more than a letter's scatter shows.
  const q = (v: number) => Math.round(v * 1000) / 1000;
  return { x: q((r(1) - 0.5) * 3.2), y: q((r(2) - 0.5) * 2.2 + 0.6), rot: q((r(3) - 0.5) * 120), s: q(0.35 + r(4) * 0.3) };
};

const css = `
.ml-glow{display:inline-block;filter:drop-shadow(0 0 42px rgba(253,90,30,.28))}
.ml{display:inline-flex;perspective:900px;padding:0 .04em;cursor:default;user-select:none}
.ml-o{display:inline-block;transform-style:preserve-3d;
  transform:translate(calc(var(--sx) * 1em),calc(var(--sy) * 1em)) rotate(var(--sr)) scale(var(--ss));opacity:0;filter:blur(14px);
  transition:transform 1.5s cubic-bezier(.2,1.25,.3,1) var(--d),opacity .7s ease var(--d),filter 1s ease var(--d)}
.ml.on .ml-o{transform:none;opacity:1;filter:none}
.ml-w{display:inline-block;transform-style:preserve-3d}
.ml.wave .ml-w{animation:ml-wave 1.3s cubic-bezier(.45,0,.2,1) calc(var(--i) * 70ms) both}
.ml-o.spin{animation:ml-spin .9s cubic-bezier(.3,1.4,.4,1)}
.ml-i{position:relative;display:inline-block;will-change:transform;transform-origin:50% 70%}
/* the letter keeps its place as real text; the fill is drawn over it */
.ml-t{color:transparent}
.ml-c{position:absolute;left:-${PAD}em;top:-${PAD}em;width:calc(100% + ${PAD * 2}em);height:calc(100% + ${PAD * 2}em);pointer-events:none}
/* before the fill has drawn, the letters carry the same ember colours, flat */
.ml:not(.drawn) .ml-t{background:linear-gradient(100deg,#d24a0e,#ff7a2e 50%,#ffb27a);-webkit-background-clip:text;background-clip:text}
@keyframes ml-wave{0%,100%{transform:none}40%{transform:translateY(-.14em) rotateX(-38deg) scale(1.04)}70%{transform:translateY(.02em) rotateX(8deg)}}
@keyframes ml-spin{from{transform:rotateY(0)}to{transform:rotateY(360deg)}}
@media (prefers-reduced-motion:reduce){.ml-o{transition:none;transform:none;opacity:1;filter:none}}
`;

function Magnetic({ live, seen, still }: { live: boolean; seen: boolean; still: boolean }) {
  const root = useRef<HTMLSpanElement>(null);
  const outs = useRef<(HTMLSpanElement | null)[]>([]);
  const ins = useRef<(HTMLSpanElement | null)[]>([]);
  const cvs = useRef<(HTMLCanvasElement | null)[]>([]);
  const paint = useRef<(t: number) => void>(() => {});
  // the word's font size, read once per layout instead of every frame
  const fsRef = useRef(120);

  // the field: one WebGL canvas the size of the word; each letter copies its own slice
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const glc = document.createElement("canvas");
    const gl = glc.getContext("webgl", { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
    if (!gl) return;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const c3 = (v: number[]) => v.map((x) => x / 255) as [number, number, number];
    gl.uniform1f(u("uScale"), FIELD.scale);
    gl.uniform1f(u("uWarp"), FIELD.warp);
    gl.uniform1f(u("uBeam"), FIELD.beam);
    gl.uniform1f(u("uGlowK"), FIELD.glow);
    gl.uniform3f(u("uBg"), ...c3(FIELD.bg));
    gl.uniform3f(u("uBase"), ...c3(FIELD.base));
    gl.uniform3f(u("uAccent"), ...c3(FIELD.accent));
    const uRes = u("uRes"), uTime = u("uTime");

    let layout: { dpr: number; pad: number; font: string; base: number; letters: { x: number; w: number; h: number }[] } | null = null;

    const measure = () => {
      const fs = parseFloat(getComputedStyle(el).fontSize) || 120;
      fsRef.current = fs;
      const first = ins.current[0];
      if (!first || first.offsetWidth < 1) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pad = fs * PAD;
      const cs = getComputedStyle(first);
      const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const x0 = outs.current[0]?.offsetLeft || 0; // offsets are from a shared parent; measure from the first letter
      const letters = outs.current.map((o, i) => ({ x: o ? o.offsetLeft - x0 : 0, w: ins.current[i]?.offsetWidth || 0, h: ins.current[i]?.offsetHeight || 0 }));
      const H = letters[0].h;
      const W = letters.reduce((m, l) => Math.max(m, l.x + l.w), 0);
      glc.width = Math.round((W + pad * 2) * dpr);
      glc.height = Math.round((H + pad * 2) * dpr);
      gl.viewport(0, 0, glc.width, glc.height);
      gl.uniform2f(uRes, glc.width, glc.height);
      // the baseline inside each letter, as the browser lays the text out
      const m = (() => { const c = document.createElement("canvas").getContext("2d")!; c.font = font; return c.measureText(WORD); })();
      const asc = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent;
      const desc = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
      const base = (H - (asc + desc)) / 2 + asc;
      cvs.current.forEach((c, i) => {
        if (!c) return;
        c.width = Math.round((letters[i].w + pad * 2) * dpr);
        c.height = Math.round((H + pad * 2) * dpr);
      });
      layout = { dpr, pad, font, base, letters };
    };

    paint.current = (t: number) => {
      if (!layout) return;
      gl.uniform1f(uTime, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const { dpr, pad, font, base, letters } = layout;
      cvs.current.forEach((c, i) => {
        const ctx = c?.getContext("2d");
        if (!c || !ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = "copy";
        ctx.drawImage(glc, Math.round(letters[i].x * dpr), 0, c.width, c.height, 0, 0, c.width, c.height);
        ctx.globalCompositeOperation = "destination-in";
        ctx.scale(dpr, dpr);
        ctx.font = font;
        ctx.textBaseline = "alphabetic";
        ctx.fillText(WORD[i], pad, pad + base);
      });
      el.classList.add("drawn");
    };

    let gone = false;
    const redo = () => { if (gone) return; measure(); paint.current(6); };
    document.fonts?.ready.then(redo);
    const ro = new ResizeObserver(redo);
    ro.observe(el);
    return () => { gone = true; ro.disconnect(); paint.current = () => {}; };
  }, []);

  // one loop: the field flows, and the letters answer the cursor
  useEffect(() => {
    const el = root.current;
    if (!el || !live) return;
    const host = el.closest("section") ?? el;
    const n = WORD.length;
    const cur = Array.from({ length: n }, () => ({ x: 0, y: 0, rx: 0, ry: 0, s: 1, h: 0 }));
    let px = -1e4, py = -1e4, inside = false, raf = 0, lastTouch = performance.now();
    let clock = 6, last = performance.now(), rested = false;

    const move = (e: PointerEvent) => { px = e.clientX; py = e.clientY; inside = true; lastTouch = performance.now(); };
    const leave = () => { inside = false; };
    host.addEventListener("pointermove", move as any);
    host.addEventListener("pointerleave", leave);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt * FIELD.speed;
      paint.current(clock);

      // at rest and untouched, nothing moves: skip the layout reads and style writes
      const settled = !inside && cur.every((c) => Math.abs(c.h) < 0.001 && Math.abs(c.x) < 0.01 && Math.abs(c.y) < 0.01 && Math.abs(c.rx) < 0.01 && Math.abs(c.ry) < 0.01 && Math.abs(c.s - 1) < 0.0005);
      if (settled) {
        if (!rested) { ins.current.forEach((e) => { if (e) { e.style.transform = ""; e.style.filter = ""; } }); rested = true; }
        raf = requestAnimationFrame(tick);
        return;
      }
      rested = false;
      // every read before any write, so the browser lays the word out once a frame
      const fs = fsRef.current;
      const R = fs * 1.5;
      const rects = inside ? outs.current.map((o) => o?.getBoundingClientRect()) : [];
      for (let i = 0; i < n; i++) {
        const o = outs.current[i], inner = ins.current[i];
        if (!o || !inner) continue;
        let t = { x: 0, y: 0, rx: 0, ry: 0, s: 1, h: 0 };
        if (inside && rects[i]) {
          const b = rects[i]!;
          const dx = px - (b.left + b.width / 2), dy = py - (b.top + b.height / 2);
          let f = Math.max(0, 1 - Math.hypot(dx, dy) / R);
          f = f * f * (3 - 2 * f);
          const cx = Math.max(-1, Math.min(1, dx / R)), cy = Math.max(-1, Math.min(1, dy / R));
          t = { x: dx * 0.05 * f, y: dy * 0.08 * f - fs * 0.09 * f, rx: -cy * 30 * f, ry: cx * 30 * f, s: 1 + 0.08 * f, h: f };
        }
        const c = cur[i];
        const k = 0.14;
        c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k; c.rx += (t.rx - c.rx) * k;
        c.ry += (t.ry - c.ry) * k; c.s += (t.s - c.s) * k; c.h += (t.h - c.h) * 0.1;
        inner.style.transform = `translate3d(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px,${(c.h * 60).toFixed(1)}px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg) scale(${c.s.toFixed(3)})`;
        // nearer the cursor, the letter's fill burns brighter and glows
        inner.style.filter = c.h > 0.02
          ? `brightness(${(1 + c.h * 0.35).toFixed(3)}) drop-shadow(0 0 ${(c.h * 36).toFixed(0)}px rgba(255,122,46,${(c.h * 0.6).toFixed(2)}))`
          : "";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // the idle wave, only when nobody has touched the word for a while
    const wave = window.setInterval(() => {
      if (inside || performance.now() - lastTouch < 3000) return;
      el.classList.remove("wave");
      void el.offsetWidth;
      el.classList.add("wave");
    }, 5200);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(wave);
      host.removeEventListener("pointermove", move as any);
      host.removeEventListener("pointerleave", leave);
    };
  }, [live]);

  const spin = (i: number) => {
    const o = outs.current[i];
    if (!o || still) return;
    o.classList.remove("spin");
    void o.offsetWidth;
    o.classList.add("spin");
  };

  return (
    <span className="ml-glow" aria-hidden="true">
      <style>{css}</style>
      <span ref={root} className={`ml${seen || still ? " on" : ""}`}>
        {WORD.split("").map((ch, i) => {
          const s = scatter(i);
          return (
            <span
              key={i}
              ref={(e) => { outs.current[i] = e; }}
              className="ml-o"
              onClick={() => spin(i)}
              onAnimationEnd={(e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove("spin"); }}
              style={{ ["--sx" as any]: s.x, ["--sy" as any]: s.y, ["--sr" as any]: `${s.rot}deg`, ["--ss" as any]: s.s, ["--d" as any]: `${0.15 + i * 0.07}s`, ["--i" as any]: i }}
            >
              <span className="ml-w">
                <span ref={(e) => { ins.current[i] = e; }} className="ml-i">
                  <span className="ml-t">{ch}</span>
                  <canvas ref={(e) => { cvs.current[i] = e; }} className="ml-c" />
                </span>
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

export default function WallMagnetic() {
  return <BuiltWallTop rows={3} sub="What once took weeks, now built with AI in hours." mark={(s) => <Magnetic {...s} />} />;
}
