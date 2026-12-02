import { state } from "./state.js";
const W = 1920;
const H = 1080;

/* ---- ПРОИЗВОДИТЕЛЬНОСТЬ ---- */
const BG_FPS = 30; // фон медленный — 30 кадров достаточно
const CRT_FPS = 60; // потолок для симуляций на ЭЛТ (на 144 Гц не гоняем 144)
const GL_SCALE = 0.5; // WebGL-фон в половинном разрешении
const MECH_SCALE = 0.75; // 2D-слой фона в 75% разрешения
const BG_INTERVAL = 1000 / BG_FPS - 2;
const CRT_INTERVAL = 1000 / CRT_FPS - 2;

let simTime = 0;
let bgClock = 0;
let lastCrtTime = 0;
let lastBgTime = 0;
const weights = [1, 0, 0, 0];
const dust = Array.from({ length: 58 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  r: Math.random() * 1.5 + 0.5,
  vx: (Math.random() - 0.4) * 3.2,
  vy: (Math.random() - 0.65) * 3.8,
  alpha: Math.random() * 0.28 + 0.06,
}));

let gl = null;
let glProg = null;
let uT = null;
let uW = null;

/* Кэш DOM-элементов для исключения поиска в RAF */
let titleCrtCanvas = null;
let mainCrtCanvas = null;
let mainCrtInner = null;
let bgMechCanvas = null;
let bgMechCtx = null;
let bgWebglCanvas = null;

export function startRenderLoops() {
  titleCrtCanvas = document.getElementById("title-crt-canvas");
  mainCrtCanvas = document.getElementById("main-crt-canvas");
  mainCrtInner = document.getElementById("main-crt-inner");
  bgMechCanvas = document.getElementById("bg-mech-canvas");
  bgWebglCanvas = document.getElementById("bg-webgl-canvas");
  if (titleCrtCanvas) {
    titleCrtCanvas.width = 1114; // 58% от 1920
    titleCrtCanvas.height = 1080;
  }
  if (bgMechCanvas) {
    bgMechCanvas.width = Math.round(W * MECH_SCALE);
    bgMechCanvas.height = Math.round(H * MECH_SCALE);
    bgMechCtx = bgMechCanvas.getContext("2d");
  }
  initWebGL();
  initFormulaFit();
  const t0 = performance.now();
  lastCrtTime = t0;
  lastBgTime = t0;
  requestAnimationFrame(tick);
}

function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden) {
    lastCrtTime = now;
    lastBgTime = now;
    return;
  }
  const dtC = now - lastCrtTime;
  if (dtC >= CRT_INTERVAL) {
    lastCrtTime = now;
    simTime += Math.min(0.05, dtC * 0.001) * 1.32;
    renderCrt();
  }
  const dtB = now - lastBgTime;
  if (dtB >= BG_INTERVAL) {
    lastBgTime = now;
    const dt = Math.min(0.1, dtB * 0.001);
    bgClock += dt * 0.27;
    renderBg(dt);
  }
}

function initWebGL() {
  const c = bgWebglCanvas;
  if (!c) return;
  // половинное разрешение буфера; CSS-размер 1920×1080 не меняется
  c.width = Math.round(W * GL_SCALE);
  c.height = Math.round(H * GL_SCALE);
  gl =
    c.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    }) || c.getContext("experimental-webgl");
  if (!gl) return;
  const vs = `attribute vec2 a_pos;varying vec2 v_uv;
void main(){v_uv=a_pos*0.5+0.5;gl_Position=vec4(a_pos,0.0,1.0);}`;
  const fs = `precision mediump float;varying vec2 v_uv;
uniform float u_time;uniform vec4 u_weights;
void main(){
vec2 uv=v_uv;vec2 p=(uv-0.5)*vec2(1.777,1.0);float r=length(p);
vec3 col=vec3(0.036,0.05,0.072);
float beam=smoothstep(0.65,0.0,abs((uv.x-0.72)+(1.0-uv.y)*0.48));
vec3 ch=col+vec3(0.028,0.07,0.105)*beam*uv.y;
float lens=0.14/(r+0.12);vec2 w=p*(1.0-lens*0.35);
float g=abs(sin(w.x*22.0+u_time*0.5))*abs(sin(w.y*22.0-u_time*0.4));
float ring=smoothstep(0.12,0.0,abs(r-0.27));
vec3 wh=col+vec3(0.0,0.15,0.21)*(1.0-smoothstep(0.05,0.65,r))*(0.45+0.55*g)+vec3(0.26,0.12,0.02)*ring;
float fb=exp(-abs(p.x)*7.5);float wv=0.5+0.5*sin(uv.y*28.0-u_time*2.2);
vec3 fn=col+vec3(0.0,0.17,0.25)*fb*(0.55+0.45*wv);
float tp=exp(-length(p-vec2(0.0,0.38))*4.5);float bp=exp(-length(p-vec2(0.0,-0.38))*4.5);
float cd=exp(-abs(p.x)*6.0)*(0.5+0.5*sin(uv.y*20.0+u_time*2.5));
vec3 cc=col+vec3(0.28,0.13,0.01)*tp+vec3(0.01,0.20,0.28)*bp+vec3(0.03,0.11,0.17)*cd;
gl_FragColor=vec4(ch*u_weights.x+wh*u_weights.y+fn*u_weights.z+cc*u_weights.w,1.0);}`;
  function comp(t, s) {
    const sh = gl.createShader(t);
    gl.shaderSource(sh, s);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }
  const v = comp(gl.VERTEX_SHADER, vs);
  const f = comp(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  glProg = gl.createProgram();
  gl.attachShader(glProg, v);
  gl.attachShader(glProg, f);
  gl.linkProgram(glProg);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const ap = gl.getAttribLocation(glProg, "a_pos");
  gl.enableVertexAttribArray(ap);
  gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  uT = gl.getUniformLocation(glProg, "u_time");
  uW = gl.getUniformLocation(glProg, "u_weights");
}

function renderCrt() {
  const lay = state.currentLayout;
  // лейауты без ЭЛТ не рисуем вовсе
  if (
    lay === "theory" ||
    lay === "theses" ||
    lay === "verdict" ||
    lay === "disclaimer" ||
    lay === "thanks"
  )
    return;
  const isTitle = lay === "title";
  // мгновенный culling по feed
  const feed = isTitle ? state.titleFeed : state.mainFeed;
  if (feed !== "sim") return;
  if (
    !isTitle &&
    mainCrtInner &&
    mainCrtInner.classList.contains("video-active")
  )
    return;
  const c = isTitle ? titleCrtCanvas : mainCrtCanvas;
  if (c) drawCrtCanvas(c, state.activeSimType, simTime);
}

function renderBg(dt) {
  const ctx = bgMechCtx;
  if (!ctx) return;
  const idx =
    state.activeBgTheme === "wormhole-core"
      ? 1
      : state.activeBgTheme === "gravity-funnel"
        ? 2
        : state.activeBgTheme === "portal-conduit"
          ? 3
          : 0;
  const lerpFactor = Math.min(1, dt * 3.4);
  for (let i = 0; i < 4; i++) {
    weights[i] += ((i === idx ? 1 : 0) - weights[i]) * lerpFactor;
  }
  if (gl && glProg && bgWebglCanvas) {
    gl.viewport(0, 0, bgWebglCanvas.width, bgWebglCanvas.height);
    gl.useProgram(glProg);
    gl.uniform1f(uT, bgClock);
    gl.uniform4f(uW, weights[0], weights[1], weights[2], weights[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  // рисуем в «логических» 1920×1080, физически холст меньше
  ctx.setTransform(MECH_SCALE, 0, 0, MECH_SCALE, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (weights[1] > 0.02) drawBgWH(ctx, W, H, bgClock, weights[1]);
  if (weights[2] > 0.02) drawBgGF(ctx, W, H, bgClock, weights[2]);
  if (weights[3] > 0.02) drawBgPC(ctx, W, H, bgClock, weights[3]);
  for (let i = 0; i < dust.length; i++) {
    const p = dust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 0) p.x = W;
    else if (p.x > W) p.x = 0;
    if (p.y < 0) p.y = H;
    else if (p.y > H) p.y = 0;
    const ib = p.x > 760 && p.x < 1760 && p.y < 920;
    const op = (ib ? p.alpha * 1.15 : p.alpha * 0.38) * 0.7;
    ctx.fillStyle = `rgba(195,232,255,${op.toFixed(2)})`;
    ctx.fillRect(p.x, p.y, p.r * 1.6, p.r * 1.6);
  }
}

/* ==========================================================================
   АВТОПОДГОНКА ФОРМУЛ: берём максимум из CSS и уменьшаем, только если не влезает
   ========================================================================== */
let fitBusy = false;
function fitFormula(el) {
  if (fitBusy || !el || !el.clientWidth) return;
  const target =
    el.querySelector(".katex-display") || el.querySelector(".katex");
  if (!target) return;
  fitBusy = true;
  el.style.fontSize = ""; // сброс к CSS-максимуму
  const cs = getComputedStyle(el);
  let fs = parseFloat(cs.fontSize);
  const aw =
    el.clientWidth -
    parseFloat(cs.paddingLeft) -
    parseFloat(cs.paddingRight) -
    6;
  const ah =
    el.clientHeight -
    parseFloat(cs.paddingTop) -
    parseFloat(cs.paddingBottom) -
    6;
  const prev = target.style.display;
  target.style.display = "inline-block"; // естественная ширина формулы
  for (let i = 0; i < 5; i++) {
    const k = Math.min(aw / target.offsetWidth, ah / target.offsetHeight);
    if (!isFinite(k) || k >= 0.998) break;
    fs = Math.max(16, fs * k * 0.985);
    el.style.fontSize = fs + "px";
  }
  target.style.display = prev;
  fitBusy = false;
}
function initFormulaFit() {
  const els = Array.from(
    document.querySelectorAll(".theory-katex-render, .formula-katex-render"),
  );
  if (!els.length) return;
  const mo = new MutationObserver((list) => {
    for (const r of list) fitFormula(r.target);
  });
  els.forEach((el) => mo.observe(el, { childList: true }));
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver((es) =>
      es.forEach((e) => fitFormula(e.target)),
    );
    els.forEach((el) => ro.observe(el));
  }
  if (document.fonts && document.fonts.ready)
    document.fonts.ready.then(() => els.forEach((el) => fitFormula(el)));
  els.forEach((el) => fitFormula(el));
}

/* ==========================================================================
   БЫСТРЫЕ ХЕЛПЕРЫ ОСЦИЛЛОГРАФА (БЕЗ ТЯЖЕЛОГО SHADOWBLUR)
   ========================================================================== */
function strokePhosphorEllipse(
  ctx,
  x,
  y,
  rx,
  ry,
  coreColor,
  glowColor,
  lineWidth = 3.5,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = lineWidth * 2.8;
  ctx.stroke();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawVectorArrow(ctx, x1, y1, x2, y2, color, headLen = 8) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(ang - 0.42),
    y2 - headLen * Math.sin(ang - 0.42),
  );
  ctx.lineTo(
    x2 - headLen * Math.cos(ang + 0.42),
    y2 - headLen * Math.sin(ang + 0.42),
  );
  ctx.closePath();
  ctx.fill();
}

/* ==========================================================================
   ЭЛТ-СИМУЛЯЦИИ (НАУЧНАЯ ТЕЛЕМЕТРИЯ И ГЕОМЕТРИЯ)
   ========================================================================== */
function drawCrtCanvas(c, simType, t) {
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const w = c.width;
  const h = c.height;

  ctx.fillStyle = "#04080f";
  ctx.fillRect(0, 0, w, h);

  // Координатная сетка осциллографа (1 проход)
  ctx.strokeStyle = "rgba(0, 229, 255, 0.055)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 48; x < w; x += 48) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 48; y < h; y += 48) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // Центральные реперные оси
  ctx.strokeStyle = "rgba(0, 229, 255, 0.11)";
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 42);
  ctx.lineTo(w * 0.5, h - 36);
  ctx.moveTo(32, h * 0.5);
  ctx.lineTo(w - 32, h * 0.5);
  ctx.stroke();

  if (simType === "portal-cube") simPortal(ctx, w, h, t);
  else if (simType === "wormhole-metric") simWormhole(ctx, w, h, t);
  else if (simType === "exotic-matter") simExotic(ctx, w, h, t);
  else if (simType === "magnet-portal") simMagnet(ctx, w, h, t);
  else simGravity(ctx, w, h, t);

  // Верхняя строка научной телеметрии
  ctx.fillStyle = "rgba(4, 10, 18, 0.78)";
  ctx.fillRect(14, 10, w - 28, 26);
  ctx.strokeStyle = "rgba(0, 229, 255, 0.25)";
  ctx.lineWidth = 1;
  ctx.strokeRect(14, 10, w - 28, 26);

  ctx.fillStyle = "rgba(0, 229, 255, 0.88)";
  ctx.font = "700 12px 'JetBrains Mono', monospace";
  ctx.fillText(`TELEMETRY // ${simType.toUpperCase()}`, 24, 27);
  ctx.fillText(`τ = ${(t * 8.0).toFixed(2)}s`, w - 125, 27);
}

/* 1. СИМУЛЯЦИЯ ПАДЕНИЯ КУБА И БАЛАНСА ПОТЕНЦИАЛА */
function simPortal(ctx, w, h, t) {
  const cx = w * 0.5;
  const topY = 76;
  const botY = h - 66;

  // Левая шкала гравитационного потенциала Φ(z)
  const scaleX = 56;
  ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(scaleX, topY);
  ctx.lineTo(scaleX, botY);
  for (let i = 0; i <= 6; i++) {
    const ty = topY + (i / 6) * (botY - topY);
    ctx.moveTo(scaleX - 5, ty);
    ctx.lineTo(scaleX + 5, ty);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(155, 220, 255, 0.72)";
  ctx.font = "600 11px 'JetBrains Mono', monospace";
  ctx.fillText("Φ_max (z=H)", scaleX + 12, topY + 4);
  ctx.fillText("Φ_min (z=0)", scaleX + 12, botY + 4);
  ctx.fillText("∮ g·dl = 0", scaleX + 12, (topY + botY) * 0.5);

  // Замкнутые петли поля вокруг краев (показывают возврат поля)
  ctx.strokeStyle = "rgba(0, 229, 255, 0.16)";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -t * 36;
  for (let side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 95, botY - 8);
    ctx.bezierCurveTo(
      cx + side * 230,
      botY - 40,
      cx + side * 230,
      topY + 40,
      cx + side * 95,
      topY + 8,
    );
    ctx.stroke();
  }

  // Вертикальные линии потока внутри канала
  ctx.strokeStyle = "rgba(0, 229, 255, 0.24)";
  for (let dx = -72; dx <= 72; dx += 36) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, topY + 18);
    ctx.lineTo(cx + dx, botY - 18);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Верхний (Оранжевый) и Нижний (Синий) порталы
  strokePhosphorEllipse(
    ctx,
    cx,
    topY,
    122,
    21,
    "#ff7b00",
    "rgba(255, 123, 0, 0.24)",
    4,
  );
  strokePhosphorEllipse(
    ctx,
    cx,
    botY,
    122,
    21,
    "#00e5ff",
    "rgba(0, 229, 255, 0.24)",
    4,
  );

  // Позиция куба и шлейф
  const prog = (t * 0.56) % 1;
  const cy = topY + 26 + prog * (botY - topY - 52);

  // Метка положения на шкале потенциала
  ctx.fillStyle = "#ff7b00";
  ctx.fillRect(scaleX - 4, cy - 2, 8, 4);

  // Куб Aperture
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 1.15);
  ctx.fillStyle = "rgba(18, 28, 42, 0.94)";
  ctx.strokeStyle = "#e6f4ff";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.rect(-34, -34, 68, 68);
  ctx.fill();
  ctx.stroke();

  // Внутреннее кольцо куба
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Вектор скорости v
  ctx.lineWidth = 2.2;
  drawVectorArrow(ctx, cx + 52, cy - 18, cx + 52, cy + 34, "#ff7b00", 8);
  ctx.fillStyle = "#ff7b00";
  ctx.font = "700 12px 'JetBrains Mono', monospace";
  ctx.fillText("v(z)", cx + 62, cy + 14);
}

/* 2. МЕТРИКА ЧЕРВОТОЧИНЫ МОРРИСА — ТОРНА (ВЛОЖЕНИЕ + ПРОФИЛЬ b(r)) */
function simWormhole(ctx, w, h, t) {
  const cx = w * 0.48;
  const cy = h * 0.53;
  const rings = 14;
  const mers = 18;
  const sc = Math.min(w, h) / 435;
  const tilt = 0.52;

  // Параллели гиперболоида
  for (let i = -rings; i <= rings; i++) {
    const u = i / rings;
    const r = 44 * sc * Math.cosh(u * 1.42);
    const z = 116 * sc * u;
    const sy = cy + z * Math.cos(tilt);
    const isThroat = i === 0;

    if (isThroat) {
      strokePhosphorEllipse(
        ctx,
        cx,
        sy,
        r * 1.38,
        r * Math.sin(tilt) * 0.55,
        "#ff7b00",
        "rgba(255, 123, 0, 0.28)",
        3,
      );
    } else {
      ctx.strokeStyle =
        Math.abs(i) === 1
          ? "rgba(255, 165, 60, 0.55)"
          : "rgba(0, 229, 255, 0.38)";
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        sy,
        r * 1.38,
        r * Math.sin(tilt) * 0.55,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }

  // Меридианы (вращающаяся координатная сетка)
  ctx.strokeStyle = "rgba(0, 229, 255, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let m = 0; m < mers; m++) {
    const a = (m / mers) * Math.PI * 2 + t * 0.32;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    for (let i = -rings; i <= rings; i++) {
      const u = i / rings;
      const r = 44 * sc * Math.cosh(u * 1.42);
      const z = 116 * sc * u;
      const px = cx + cosA * r * 1.38;
      const py = cy + z * Math.cos(tilt) + sinA * r * Math.sin(tilt) * 0.55;
      if (i === -rings) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();

  // Выноска радиуса горловины r_0 = b_0
  const throatRx = 44 * sc * 1.38;
  ctx.strokeStyle = "#ff7b00";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx + throatRx + 6, cy);
  ctx.lineTo(cx + throatRx + 58, cy);
  ctx.stroke();
  ctx.fillStyle = "#ff7b00";
  ctx.font = "700 12px 'JetBrains Mono', monospace";
  ctx.fillText("r₀ = b(r₀) [THROAT]", cx + throatRx + 64, cy + 4);

  // Мини-график функции формы b(r)/r в правом нижнем углу
  const gx = w - 205;
  const gy = h - 115;
  const gw = 175;
  const gh = 86;
  ctx.fillStyle = "rgba(6, 12, 20, 0.85)";
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
  ctx.strokeRect(gx, gy, gw, gh);

  ctx.fillStyle = "rgba(170, 225, 255, 0.85)";
  ctx.font = "600 10.5px 'JetBrains Mono', monospace";
  ctx.fillText("METRIC PROFILE: b(r)/r", gx + 10, gy + 16);

  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let s = 0; s <= 1; s += 0.05) {
    const px = gx + 16 + s * (gw - 28);
    const val = 1 / (1 + s * 3.2);
    const py = gy + gh - 14 - val * (gh - 36);
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

/* 3. ДЕВИАЦИЯ ГЕОДЕЗИЧЕСКИХ И ПРИЛИВНЫЙ РАЗРЫВ (EXOTIC MATTER / TIDAL) */
function simExotic(ctx, w, h, t) {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const sc = Math.min(w, h) / 440;
  const pulse = 1 + 0.05 * Math.sin(t * 2.4);
  const rad = 68 * sc * pulse;

  // Зона сферической горловины / высокой кривизны
  strokePhosphorEllipse(
    ctx,
    cx,
    cy,
    rad,
    rad,
    "#ff7b00",
    "rgba(255, 123, 0, 0.22)",
    3.2,
  );

  ctx.strokeStyle = "rgba(255, 123, 0, 0.35)";
  ctx.lineWidth = 1.3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, 96 * sc, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Пучок геодезических линий с расхождением (девиация Якоби)
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 1.8;
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    ctx.beginPath();
    for (let x = 44; x < w - 44; x += 12) {
      const dx = (x - cx) / (94 * sc);
      const df = 1 + 0.92 * Math.exp(-dx * dx);
      const y = cy + i * 19 * sc * df + Math.sin(x * 0.022 - t * 2.6) * 2.2;
      if (x === 44) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Движущийся протяженный тестовый квадрат, испытывающий приливную деформацию
  const prog = (t * 0.38) % 1;
  const bx = 90 + prog * (w - 180);
  const dxNorm = (bx - cx) / (94 * sc);
  const tidalStretch = 1 + 0.85 * Math.exp(-dxNorm * dxNorm);
  const halfW = (22 * sc) / Math.sqrt(tidalStretch);
  const halfH = 22 * sc * tidalStretch;

  ctx.fillStyle = "rgba(255, 123, 0, 0.18)";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(bx - halfW, cy - halfH, halfW * 2, halfH * 2);
  ctx.fill();
  ctx.stroke();

  // Векторы приливного разрыва (вверх/вниз)
  if (tidalStretch > 1.25) {
    drawVectorArrow(ctx, bx, cy - halfH - 4, bx, cy - halfH - 24, "#ff7b00", 6);
    drawVectorArrow(ctx, bx, cy + halfH + 4, bx, cy + halfH + 24, "#ff7b00", 6);
  }

  ctx.fillStyle = "rgba(255, 175, 90, 0.88)";
  ctx.font = "700 11.5px 'JetBrains Mono', monospace";
  ctx.fillText(
    `TIDAL STRAIN |R·ξ| : ${(tidalStretch * 1.4).toFixed(2)}x`,
    24,
    h - 22,
  );
}

/* 4. КРАЕВЫЕ ЛОВУШКИ ПОЛЯ И ПЕРЕТЕКАНИЕ ИМПУЛЬСА (GRAVITY FLUX) */
function simGravity(ctx, w, h, t) {
  const ix = w * 0.27;
  const iy = h * 0.74;
  const ox = w * 0.65;
  const oy = h * 0.37;

  // Вихревые кольца сингулярности на острых кромках входного портала
  ctx.strokeStyle = "rgba(0, 229, 255, 0.25)";
  ctx.lineWidth = 1.2;
  for (let r = 10; r <= 28; r += 9) {
    ctx.beginPath();
    ctx.arc(ix - 82, iy, r, 0, Math.PI * 2);
    ctx.arc(ix + 82, iy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Входной синий портал
  strokePhosphorEllipse(
    ctx,
    ix,
    iy,
    82,
    18,
    "#00e5ff",
    "rgba(0, 229, 255, 0.24)",
    4,
  );

  // Выходной наклонный оранжевый портал
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(-Math.PI / 4);
  strokePhosphorEllipse(
    ctx,
    0,
    0,
    82,
    18,
    "#ff7b00",
    "rgba(255, 123, 0, 0.24)",
    4,
  );
  ctx.restore();

  // Входная вертикальная траектория
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(ix, iy - 165);
  ctx.lineTo(ix, iy - 8);
  ctx.stroke();

  // Выходная баллистическая парабола
  ctx.strokeStyle = "#ff7b00";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let s = 0; s <= 1; s += 0.05) {
    const px = ox + s * 220;
    const py = oy - s * 140 + s * s * 195;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Пролетающее пробное тело
  const ph = (t * 0.68) % 2;
  let bx = ix;
  let by = iy;
  if (ph < 1) {
    bx = ix;
    by = iy - 165 + ph * 155;
  } else {
    const s = ph - 1;
    bx = ox + s * 220;
    by = oy - s * 140 + s * s * 195;
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.beginPath();
  ctx.arc(bx, by, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(0, 229, 255, 0.85)";
  ctx.font = "700 11.5px 'JetBrains Mono', monospace";
  ctx.fillText("EDGE GRADIENT ∇Φ → ∞ [RING SINGULARITY]", 24, h - 22);
}

/* 5. МАГНИТ У ПОРТАЛА A — СТАЛЬНОЙ ШАРИК У ПОРТАЛА B (MAGNET-PORTAL) */
function drawSteelBall(ctx, x, y, r, a) {
  const g = ctx.createRadialGradient(
    x - r * 0.35,
    y - r * 0.4,
    r * 0.1,
    x,
    y,
    r,
  );
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, "#9fb1c4");
  g.addColorStop(1, "#2a3646");
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(230, 244, 255, 0.9)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function simMagnet(ctx, w, h, t) {
  const sc = Math.min(w, h) / 440;
  const cy = h * 0.54;
  const R = 15 * sc; // радиус шарика
  const mh = 50 * sc; // высота магнита
  const mx0 = w * 0.09;
  const mx1 = w * 0.23;
  const mxm = (mx0 + mx1) / 2;
  const Ax = w * 0.4; // портал A (рядом с магнитом, открыт влево)
  const Bx = w * 0.64; // портал B (рядом с шариком, открыт вправо)
  const prx = 14 * sc;
  const pry = 88 * sc;
  const xs = w * 0.86; // старт шарика
  const xStuck = mx1 + R + 2;

  // --- фаза цикла ---
  const u = (t * 0.26) % 1;
  let bx = xs;
  let alpha = 1;
  let onRight = false;
  let cross = -1;
  let stuck = 0;
  if (u < 0.12) {
    alpha = u / 0.12;
    onRight = true;
  } else if (u < 0.6) {
    const s = (u - 0.12) / 0.48;
    bx = xs + (Bx + R - xs) * s * s; // падает к порталу B под действием поля
    onRight = true;
  } else if (u < 0.65) {
    cross = (u - 0.6) / 0.05; // проход через портал
  } else if (u < 0.8) {
    const s = (u - 0.65) / 0.15;
    const x0 = Ax - R;
    bx = x0 + (xStuck - x0) * (0.8 * s + 0.2 * s * s);
  } else {
    bx = xStuck;
    stuck = (u - 0.8) / 0.2;
  }

  // --- внешние силовые петли магнита (N → S) ---
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "rgba(0, 229, 255, 0.28)";
  ctx.setLineDash([6, 8]);
  ctx.lineDashOffset = -t * 40;
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(mx1, cy + sg * mh * 0.5);
    ctx.bezierCurveTo(
      mx1 + 20 * sc,
      cy + sg * 128 * sc,
      mx0 - 30 * sc,
      cy + sg * 128 * sc,
      mx0,
      cy + sg * mh * 0.5,
    );
    ctx.stroke();
  }

  // --- силовые линии сквозь портал: N → A, затем B → шарик ---
  ctx.lineWidth = 1.6;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -t * 46;
  const xa = Ax - prx;
  const xb = Bx + prx;
  const dxm = xa - mx1;
  for (let k = -3; k <= 3; k++) {
    const f = k / 3;
    const y0 = cy + f * mh * 0.42;
    const y1 = cy + f * pry * 0.62;
    ctx.strokeStyle = `rgba(0, 229, 255, ${(0.78 - Math.abs(f) * 0.35).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(mx1, y0);
    ctx.bezierCurveTo(mx1 + dxm * 0.55, y0, xa - dxm * 0.45, y1, xa, y1);
    ctx.stroke();

    let ex;
    let ey;
    if (onRight) {
      ex = Math.max(bx - R, xb + 6);
      ey = cy + f * R * 0.5;
    } else {
      ex = w * 0.94;
      ey = cy + f * pry * 0.95;
    }
    const dxb = ex - xb;
    ctx.beginPath();
    ctx.moveTo(xb, y1);
    ctx.bezierCurveTo(xb + dxb * 0.5, y1, ex - dxb * 0.45, ey, ex, ey);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // --- магнит: S слева, N справа (к порталу) ---
  ctx.fillStyle = "rgba(0, 229, 255, 0.22)";
  ctx.fillRect(mx0, cy - mh / 2, mxm - mx0, mh);
  ctx.fillStyle = "rgba(255, 123, 0, 0.32)";
  ctx.fillRect(mxm, cy - mh / 2, mx1 - mxm, mh);
  ctx.strokeStyle = "#e6f4ff";
  ctx.lineWidth = 2;
  ctx.strokeRect(mx0, cy - mh / 2, mx1 - mx0, mh);
  ctx.beginPath();
  ctx.moveTo(mxm, cy - mh / 2);
  ctx.lineTo(mxm, cy + mh / 2);
  ctx.stroke();
  ctx.font = "800 16px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#00e5ff";
  ctx.fillText("S", (mx0 + mxm) / 2, cy + 6);
  ctx.fillStyle = "#ff9a3c";
  ctx.fillText("N", (mxm + mx1) / 2, cy + 6);

  // --- шарик ---
  if (cross >= 0) {
    const off = R * (1 - 2 * cross);
    // входит в B: видна только часть справа от плоскости портала
    ctx.save();
    ctx.beginPath();
    ctx.rect(Bx, 0, w, h);
    ctx.clip();
    drawSteelBall(ctx, Bx + off, cy, R, 1);
    ctx.restore();
    // выходит из A: видна только часть слева от плоскости портала
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, Ax, h);
    ctx.clip();
    drawSteelBall(ctx, Ax + off, cy, R, 1);
    ctx.restore();
  } else {
    drawSteelBall(ctx, bx, cy, R, alpha);
  }
  if (stuck > 0) {
    ctx.strokeStyle = `rgba(255, 154, 60, ${(1 - stuck).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, cy, R + stuck * 26 * sc, 0, Math.PI * 2);
    ctx.stroke();
  }

  // --- порталы (поверх шарика) ---
  strokePhosphorEllipse(
    ctx,
    Ax,
    cy,
    prx,
    pry,
    "#ff7b00",
    "rgba(255, 123, 0, 0.24)",
    4,
  );
  strokePhosphorEllipse(
    ctx,
    Bx,
    cy,
    prx,
    pry,
    "#00e5ff",
    "rgba(0, 229, 255, 0.24)",
    4,
  );

  // --- подписи ---
  ctx.font = "700 11px 'JetBrains Mono', monospace";
  ctx.fillStyle = "rgba(255, 175, 90, 0.9)";
  ctx.fillText("PORTAL A", Ax, cy + pry + 22);
  ctx.fillStyle = "rgba(120, 235, 255, 0.9)";
  ctx.fillText("PORTAL B", Bx, cy + pry + 22);
  ctx.fillStyle = "rgba(200, 225, 245, 0.85)";
  ctx.fillText("MAGNET", (mx0 + mx1) / 2, cy + mh / 2 + 22);
  if (onRight && alpha > 0.95) ctx.fillText("STEEL BALL", xs, cy + R + 24);
  ctx.textAlign = "left";

  // эффективное расстояние до магнита «через портал» и относительная сила
  let d;
  if (onRight) d = bx - Bx + (Ax - mx1);
  else if (cross >= 0) d = Ax - mx1;
  else d = bx - mx1;
  const F = Math.pow((Ax - mx1) / Math.max(d, 8), 2);
  ctx.fillStyle = "rgba(255, 175, 90, 0.9)";
  ctx.font = "700 11.5px 'JetBrains Mono', monospace";
  ctx.fillText(
    `F ∝ 1/d² = ${Math.min(F, 9.99).toFixed(2)}   [∇·B = 0 : FLUX A → B]`,
    24,
    h - 22,
  );
}

/* ==========================================================================
   ФОНОВЫЕ МЕХАНИЗМЫ КАМЕРЫ (LAYER 1)
   ========================================================================== */
function drawBgWH(ctx, w, h, t, a) {
  const cx = w * 0.5;
  const cy = h * 0.54;
  ctx.save();
  ctx.globalAlpha = a * 0.28;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.35);
  ctx.strokeStyle = "#3c4d63";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, 390, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 42]);
  ctx.beginPath();
  ctx.arc(0, 0, 390, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-t * 0.55);
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([45, 25]);
  ctx.beginPath();
  ctx.arc(0, 0, 290, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.setLineDash([]);
  for (let i = 1; i <= 6; i++) {
    const rad = 75 + i * 34 + Math.sin(t * 1.4 + i) * 4;
    ctx.strokeStyle = i === 1 ? "#ff7b00" : "rgba(0,229,255,0.36)";
    ctx.lineWidth = i === 1 ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBgGF(ctx, w, h, t, a) {
  const cx = w * 0.5;
  const bw = 280;
  ctx.save();
  ctx.globalAlpha = a * 0.26;
  ctx.strokeStyle = "rgba(0,229,255,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - bw / 2, 0);
  ctx.lineTo(cx - bw / 2, h);
  ctx.moveTo(cx + bw / 2, 0);
  ctx.lineTo(cx + bw / 2, h);
  ctx.stroke();

  for (let i = 0; i < 9; i++) {
    const p = (i / 9 - ((t * 0.28) % 1) + 1) % 1;
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, p * h, bw * 0.5, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const cy = h * 0.5 + Math.sin(t * 1.5) * 48;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.65);
  ctx.strokeStyle = "#9beeff";
  ctx.fillStyle = "rgba(18,30,44,0.75)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.rect(-46, -46, 92, 92);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#ff7b00";
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawBgPC(ctx, w, h, t, a) {
  const cx = w * 0.5;
  const ty = 95;
  const by = h - 75;
  ctx.save();
  ctx.globalAlpha = a * 0.28;
  ctx.strokeStyle = "#ff7b00";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(cx, ty, 240, 36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(cx, by, 240, 36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([16, 14]);
  ctx.lineDashOffset = -t * 95;
  for (let dx = -180; dx <= 180; dx += 60) {
    ctx.strokeStyle = dx % 120 === 0 ? "#00e5ff" : "#ff7b00";
    ctx.beginPath();
    ctx.moveTo(cx + dx, ty + 20);
    ctx.lineTo(cx + dx, by - 20);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}
