import { state } from "./state.js";
import { startRenderLoops } from "./renders.js";
import { SLIDES_DATA } from "../slides.js";
import { attachSeamlessLoop } from "./seamless-loop.js";

const gsap = () => window.gsap;
const katex = () => window.katex;
const slidesData = SLIDES_DATA;

/* === МЕДИА: ВЕРСИЯ + ПРЕДЗАГРУЗКА В ПАМЯТЬ (первые 3 сразу, остальные по ходу) === */
const MEDIA_VERSION = "1"; // меняйте при замене любого видео в public/media
const PRELOAD_GATE_MS = 25000; // максимум, сколько держать прелоадер
const PRELOAD_FIRST = 3; // сколько роликов ждём в прелоадере
const PRELOAD_AHEAD = 2; // сколько роликов вперёд подкачиваем по ходу показа
const KEEP_BEHIND = 2; // сколько уже показанных держим в памяти

const mediaUrl = (src) => {
  if (!src || /^(https?:)?\/\//.test(src)) return src;
  return `${src}${src.includes("?") ? "&" : "?"}v=${MEDIA_VERSION}`;
};

const mediaBlobs = new Map(); // исходный путь -> blob:URL
const mediaJobs = new Map(); // исходный путь -> Promise<boolean>
const mediaProgress = new Map(); // исходный путь -> 0..1

function resolveMedia(src) {
  if (!src) return src;
  return mediaBlobs.get(src) || mediaUrl(src);
}

function loadMedia(src) {
  if (!src) return Promise.resolve(false);
  if (mediaJobs.has(src)) return mediaJobs.get(src);
  const job = (async () => {
    try {
      const res = await fetch(mediaUrl(src), { cache: "force-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const total = Number(res.headers.get("content-length")) || 0;
      let blob;
      if (res.body && total) {
        const reader = res.body.getReader();
        const chunks = [];
        let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          got += value.length;
          mediaProgress.set(src, Math.min(0.99, got / total));
        }
        blob = new Blob(chunks, {
          type: res.headers.get("content-type") || "video/webm",
        });
      } else {
        blob = await res.blob();
      }
      mediaBlobs.set(src, URL.createObjectURL(blob));
      mediaProgress.set(src, 1);
      return true;
    } catch (_) {
      mediaProgress.set(src, 1);
      return false;
    }
  })();
  mediaJobs.set(src, job);
  return job;
}

// Порядок показа роликов по слайдам/шагам
const videoSeq = [];
slidesData.forEach((s, si) =>
  (s.steps || []).forEach((st, sti) => {
    if (st.video) videoSeq.push({ si, st: sti, src: st.video });
  }),
);
const firstVideos = [...new Set(videoSeq.map((v) => v.src))].slice(
  0,
  PRELOAD_FIRST,
);

function freeMedia(src) {
  const url = mediaBlobs.get(src);
  if (!url) return;
  URL.revokeObjectURL(url);
  mediaBlobs.delete(src);
  mediaJobs.delete(src);
  mediaProgress.delete(src);
}

// Подкачать ближайшие ролики и освободить память от давно показанных
function warmMedia(si, st) {
  let pos = videoSeq.findIndex((v) => v.si > si || (v.si === si && v.st >= st));
  if (pos < 0) pos = videoSeq.length;
  const want = new Set();
  for (let i = pos; i < videoSeq.length && want.size < PRELOAD_AHEAD + 1; i++)
    want.add(videoSeq[i].src);
  const keep = new Set(want);
  for (let i = Math.max(0, pos - KEEP_BEHIND); i < pos; i++)
    keep.add(videoSeq[i].src);
  want.forEach((s) => loadMedia(s));
  [...mediaBlobs.keys()].forEach((s) => {
    if (!keep.has(s)) freeMedia(s);
  });
}

function getMediaFraction(list) {
  if (!list.length) return 1;
  return (
    list.reduce((a, s) => a + (mediaProgress.get(s) || 0), 0) / list.length
  );
}

/* === GEOMETRY (MODULAR GRID 1920x1080) === */
const CRT_HERO = { x: 260, y: 162, width: 1400, height: 836 };
const CRT_SIDE = { x: 1034, y: 458, width: 704, height: 558 };
const CRT_CINEMA = { x: 370, y: 150, width: 1180, height: 710 };
const CRT_SIDE_FULL = { x: 1034, y: 154, width: 814, height: 862 };

/* === DOM REFS === */
const $ = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelector(sel);
const stage = $("stage");
const obsWindow = $("observation-window");
const godRays = $$(".god-rays-container");
const rigTitle = $("rig-title");
const titleLeftWall = $("title-left-wall");
const titleChamberCode = $("title-chamber-code");
const titleLinesWrap = $("title-lines-wrap");
const titleHeadline = titleLinesWrap; // alias for fitTitleLines
const titleSubtitle = $("title-subtitle");
const titleHazardStrip = $("title-hazard-strip");
const titleCrtRig = $("title-crt-rig");
const titleCrtInner = $("title-crt-inner");
const titleCrtBeam = $("title-crt-beam");
const titleCrtVideo = $("title-crt-video");
const titleCrtLabel = $("title-crt-label");
const rigWorkStage = $("rig-work-stage");
const rigTopFrame = $("rig-top-frame");
const workSectorTag = $("work-sector-tag");
const workMainTitle = $("work-main-title");
const workHazardStrip = $("work-hazard-strip");
const rigTheoryFormula = $("rig-theory-formula");
const theoryFormulaCode = $("theory-formula-code");
const theoryFormulaKatex = $("theory-formula-katex");
const theoryFormulaCaption = $("theory-formula-caption");
const theoryScanBeam = rigTheoryFormula
  ? rigTheoryFormula.querySelector(".formula-scan-beam")
  : null;
const theoryLeftArm = rigTheoryFormula
  ? rigTheoryFormula.querySelector(".left-arm")
  : null;
const theoryRightArm = rigTheoryFormula
  ? rigTheoryFormula.querySelector(".right-arm")
  : null;
const rigTilesContainer = $("rig-tiles-container");
const tileSlots = [0, 1].map((i) => ({
  assembly: $(`tile-slot-${i}`),
  card: $$(`#tile-slot-${i} .concrete-tile-card`),
  arm: $$(`#tile-slot-${i} .tile-mech-arm`),
  code: $(`tile-${i}-code`),
  step: $(`tile-${i}-step`),
  title: $(`tile-${i}-title`),
  text: $(`tile-${i}-text`),
}));
const rigSideFormula = $("rig-side-formula");
const sideFormulaCode = $("side-formula-code");
const sideFormulaKatex = $("side-formula-katex");
const sideFormulaCaption = $("side-formula-caption");
const sideScanBeam = rigSideFormula
  ? rigSideFormula.querySelector(".formula-scan-beam")
  : null;
const sideFormulaArm = rigSideFormula
  ? rigSideFormula.querySelector(".formula-mech-arm")
  : null;
const rigMainCrt = $("rig-main-crt");
const mainCrtGantry = rigMainCrt
  ? rigMainCrt.querySelector(".crt-ceiling-gantry")
  : null;
const mainCrtArm = rigMainCrt
  ? rigMainCrt.querySelector(".crt-mech-arm")
  : null;
const mainCrtInner = $("main-crt-inner");
const mainCrtBeam = $("main-crt-beam");
const mainCrtLabel = $("main-crt-label");
const mainCrtVideo = $("main-crt-video-a") || $("main-crt-video");
const mainCrtVideoB = $("main-crt-video-b");
const mapModal = $("slide-map-modal");
const terminalList = $("terminal-slide-list");
/* === DOM REFS v3 (узлы из ДИФФА 4) === */
const titleCredit = $("title-credit");
const titleLoader = $("title-crt-loader");
const titleLoaderLine = titleLoader
  ? titleLoader.querySelector(".loader-line")
  : null;
const titleLoaderPct = titleLoader
  ? titleLoader.querySelector(".loader-pct")
  : null;
const cinemaMetaLeft = $("cinema-meta-left");
const cinemaMetaRight = $("cinema-meta-right");
const cinemaSetTag = $("cinema-set-tag");
const cinemaStepNum = $("cinema-step-num");
const cinemaPips = $("cinema-pips");
const rigVerdict = $("rig-verdict-quote");
const verdictText = $("verdict-quote-text");
const rigQuoteBanner = $("rig-quote-banner");
const quoteBannerText = $("quote-banner-text");
const mainDiagram = $("main-crt-diagram");
const mainImage = $("main-crt-image");
const mainIntro = $("main-crt-intro");
const introSetTag = $("intro-set-tag");
const introSetNum = $("intro-set-num");
const introSetTitle = $("intro-set-title");
const mainLoader = $("main-crt-loader");
const mainLoaderLine = $("main-loader-line");
const mainLoaderPct = $("main-loader-pct");
const rigCaption = $("rig-cinema-caption");
const captionTag = $("caption-tag");
const captionText = $("caption-text");
const rigDisclaimer = $("rig-disclaimer");

let activeVid = mainCrtVideo;
let currentMainSrc = "";

/* === STAGE SCALING === */
function fitStageToScreen() {
  if (!stage) return;
  const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.transform = `scale(${s})`;
  fitAllFormulaNodes();
  fitTitleLines();
}

/* === NOISE TEXTURE === */
function bakeConcreteNoise() {
  try {
    const sz = 128;
    const off = document.createElement("canvas");
    off.width = sz;
    off.height = sz;
    const ctx = off.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(sz, sz);
    const d = img.data;
    let seed = 198209;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < d.length; i += 4) {
      const r1 = rnd();
      const r2 = rnd();
      const g = Math.floor(115 + (r1 - 0.5) * 75 + (r2 - 0.5) * 45);
      const p = r1 < 0.045 ? 42 : r1 > 0.96 ? 235 : g;
      d[i] = p;
      d[i + 1] = p - 2;
      d[i + 2] = p - 5;
      d[i + 3] = 90;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = "rgba(30,28,25,0.12)";
    ctx.lineWidth = 1;
    for (let y = 8; y < sz; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(sz, y + (rnd() - 0.5) * 3);
      ctx.stroke();
    }
    document.documentElement.style.setProperty(
      "--baked-concrete-noise",
      `url("${off.toDataURL("image/png")}")`,
    );
  } catch (_) {}
}

/* === FORMULAS === */
function fitFormulaNode(c) {
  if (!c) return;
  const m = c.querySelector(".katex-display") || c.querySelector(".katex");
  if (!m) return;
  m.style.transform = "scale(1)";
  m.style.transformOrigin = "center center";
  const aw = c.clientWidth - 28;
  const ah = c.clientHeight - 10;
  const cw = m.scrollWidth || m.offsetWidth;
  const ch = m.scrollHeight || m.offsetHeight;
  if (aw > 0 && ah > 0 && cw > 0 && ch > 0) {
    const s = Math.min(1, aw / cw, ah / ch);
    if (s < 0.995) m.style.transform = `scale(${s.toFixed(3)})`;
  }
}
function fitAllFormulaNodes() {
  fitFormulaNode(sideFormulaKatex);
  fitFormulaNode(theoryFormulaKatex);
}
function renderLatexToNode(node, latex) {
  if (!node) return;
  const prev = node.getAttribute("data-rendered-latex");
  if (prev === latex && node.innerHTML !== "") {
    fitFormulaNode(node);
    return;
  }
  node.setAttribute("data-rendered-latex", latex || "");
  if (katex() && latex) {
    try {
      katex().render(latex, node, { displayMode: true, throwOnError: false });
      fitFormulaNode(node);
      requestAnimationFrame(() => fitFormulaNode(node));
      return;
    } catch (_) {}
  }
  node.textContent = latex || "";
}
function pulseFormulaScanBeam(beamEl) {
  const G = gsap();
  if (!G || !beamEl) return;
  G.killTweensOf(beamEl);
  G.fromTo(
    beamEl,
    { left: "-25%", opacity: 0.95 },
    { left: "115%", opacity: 0, duration: 0.65, ease: "power2.out" },
  );
}

/* === РАЗМЕТКА ТЕКСТА: ТОЛЬКО ЯВНЫЕ АКЦЕНТЫ === */
function formatThesisText(rawText) {
  if (!rawText) return "";
  const safe = rawText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return safe
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.+?)\*/g, "<i>$1</i>")
    .replace(/\n/g, "<br>");
}

function getSlideTotalSubSteps(slide) {
  if (!slide) return 1;
  if (slide.layout === "title" || slide.layout === "thanks") return 1;
  return Math.max(1, (slide.steps || []).length);
}

/* === TILE HELPERS === */
function getTilesCount(slide, subStep) {
  const st = (slide && slide.steps && slide.steps[subStep]) || null;
  return Math.min(tileSlots.length, ((st && st.tiles) || []).length);
}
function slotsForStep(slide, subStep) {
  // по ДАННЫМ (для входных твинов)
  return tileSlots.slice(0, getTilesCount(slide, subStep));
}
function getActiveSlots() {
  // по DOM (для выходных твинов)
  return tileSlots.filter(
    (s) => s.assembly.getAttribute("data-has-tile") === "1",
  );
}
function getActiveTileAssemblies() {
  return getActiveSlots().map((s) => s.assembly);
}
function tweenActiveTilesOutSides(tl) {
  getActiveSlots().forEach((slot) => {
    const i = tileSlots.indexOf(slot);
    const dir = i === 1 ? 1 : -1;
    tl.to(
      slot.assembly,
      {
        duration: 0.32,
        x: 760 * dir,
        z: -140,
        rotationY: 26 * dir,
        autoAlpha: 0,
        ease: "power2.in",
      },
      i === 0 ? 0.05 : 0.08,
    );
  });
}

/* === STEPS MODEL === */
function populateTileSlots(slide, step) {
  const tiles = (step && step.tiles) || [];
  const count = Math.min(tileSlots.length, tiles.length);
  rigTilesContainer.classList.remove("tiles-count-1", "tiles-count-2");
  if (count > 0) rigTilesContainer.classList.add(`tiles-count-${count}`);
  const mode = rigTilesContainer.classList.contains("theory-mode")
    ? "theory"
    : rigTilesContainer.classList.contains("theses-mode")
      ? "theses"
      : "split";
  tileSlots.forEach((slot, idx) => {
    const use = slot.arm ? slot.arm.querySelector("use") : null;
    if (use)
      use.setAttribute(
        "href",
        mode === "split" || idx === 0 ? "#mech-arm-rig" : "#mech-arm-rig-right",
      );
    const td = tiles[idx];
    if (!td) {
      slot.assembly.setAttribute("data-has-tile", "0");
      slot.assembly.style.display = "none";
      slot.title.textContent = "";
      slot.text.innerHTML = "";
      gsap().set(slot.assembly, { autoAlpha: 0 });
      return;
    }
    slot.assembly.setAttribute("data-has-tile", "1");
    slot.assembly.style.display = "";
    slot.code.textContent = td.code || `PANEL 0${idx + 1}`;
    slot.step.textContent = `SUB-MATRIX 0${state.subStep + 1} // 0${getSlideTotalSubSteps(slide)}`;
    slot.title.textContent = td.title || "";
    slot.text.innerHTML = formatThesisText(td.text || "");
    gsap().set(slot.assembly, { autoAlpha: 1 });
  });
}

/* === VIDEO FEED v3 === */
function setMainFeed(mode) {
  state.mainFeed = mode;
  const canvas = $("main-crt-canvas");
  if (canvas) canvas.style.visibility = mode === "sim" ? "visible" : "hidden";
  if (mainDiagram) mainDiagram.classList.toggle("is-shown", mode === "diagram");
  if (mainImage) mainImage.classList.toggle("is-shown", mode === "image");
  if (mainIntro) mainIntro.classList.toggle("is-shown", mode === "intro");
  if (mainLoader) mainLoader.classList.toggle("is-shown", mode === "loading");
  if (mode !== "video") {
    [mainCrtVideo, mainCrtVideoB].forEach(
      (v) => v && v.classList.remove("is-playing"),
    );
    if (mainCrtInner) mainCrtInner.classList.remove("video-active");
  }
}
function setTitleFeed(mode) {
  state.titleFeed = mode;
  if (titleLoader) titleLoader.classList.toggle("is-shown", mode === "loading");
  if (mode !== "video" && titleCrtVideo)
    titleCrtVideo.classList.remove("is-playing");
  if (titleCrtInner)
    titleCrtInner.classList.toggle("video-active", mode === "video");
  const canvas = $("title-crt-canvas");
  if (canvas) canvas.style.visibility = mode === "sim" ? "visible" : "hidden";
}
function stopAllVideos() {
  [mainCrtVideo, mainCrtVideoB, titleCrtVideo].forEach((v) => v && v.pause());
}
function runLoaderPct(pctEl) {
  if (!pctEl) return () => {};
  let p = 0;
  pctEl.textContent = "000%";
  const iv = setInterval(() => {
    p = Math.min(96, p + 12);
    pctEl.textContent = `${String(p).padStart(3, "0")}%`;
    if (state.mainFeed !== "loading" && state.titleFeed !== "loading")
      clearInterval(iv);
  }, 90);
  return () => clearInterval(iv);
}
function showVideo(rawSrc, opts = {}) {
  const { fade = false, label = "" } = opts;
  const src = resolveMedia(rawSrc);
  if (mainCrtLabel) mainCrtLabel.textContent = label;
  const target =
    fade && mainCrtVideoB
      ? activeVid === mainCrtVideo
        ? mainCrtVideoB
        : mainCrtVideo
      : activeVid || mainCrtVideo;
  if (!target) {
    state.activeSimType = "gravity-flux";
    setMainFeed("sim");
    if (mainCrtLabel) mainCrtLabel.textContent = "SIGNAL LOST // LOCAL SIM";
    return;
  }
  const other = target === mainCrtVideo ? mainCrtVideoB || null : mainCrtVideo;
  let stopPct = () => {};
  if (!fade) {
    setMainFeed("loading");
    if (mainLoaderLine)
      mainLoaderLine.textContent = `ACQUIRING FEED // ${label || "SIGNAL"}`;
    stopPct = runLoaderPct(mainLoaderPct);
  }
  const onReady = () => {
    stopPct();
    target.play().catch(() => {});
    currentMainSrc = rawSrc;
    if (fade) {
      const G = gsap();
      target.classList.add("is-playing");
      if (mainCrtInner) mainCrtInner.classList.add("video-active");
      if (G) {
        G.fromTo(
          target,
          { opacity: 0 },
          { opacity: 0.92, duration: 0.6, ease: "power2.inOut" },
        );
        if (other)
          G.to(other, {
            opacity: 0,
            duration: 0.6,
            ease: "power2.inOut",
            onComplete: () => other.classList.remove("is-playing"),
          });
      } else if (other) other.classList.remove("is-playing");
      activeVid = target;
      state.mainFeed = "video";
      if (mainLoader) mainLoader.classList.remove("is-shown");
    } else {
      setMainFeed("video");
      target.classList.add("is-playing");
      target.style.opacity = "0.92";
      if (mainCrtInner) mainCrtInner.classList.add("video-active");
      activeVid = target;
    }
  };
  const onError = () => {
    stopPct();
    state.activeSimType = "gravity-flux";
    setMainFeed("sim");
    if (mainCrtLabel) mainCrtLabel.textContent = "SIGNAL LOST // LOCAL SIM";
  };
  if (target.getAttribute("src") === src && target.readyState >= 2) {
    onReady();
    return;
  }
  target.addEventListener("loadeddata", onReady, { once: true });
  target.addEventListener("error", onError, { once: true });
  target.src = src;
}
function showImage(src, fallbackSim, label) {
  if (mainCrtLabel) mainCrtLabel.textContent = label;
  setMainFeed("loading");
  if (mainLoaderLine)
    mainLoaderLine.textContent = `ACQUIRING PHOTO // ${label || "FRAME"}`;
  const stopPct = runLoaderPct(mainLoaderPct);
  mainImage.onload = () => {
    stopPct();
    setMainFeed("image");
  };
  mainImage.onerror = () => {
    stopPct();
    state.activeSimType = fallbackSim || "gravity-flux";
    setMainFeed("sim");
    if (mainCrtLabel) mainCrtLabel.textContent = "AWAITING PHOTO // LOCAL SIM";
  };
  mainImage.src = src;
}
function applyMedia(step, slide, opts = {}) {
  if (slide.layout === "title" || slide.layout === "thanks") {
    if (titleCrtLabel) titleCrtLabel.textContent = step.label || "";
    if (step.video && titleCrtVideo) {
      setTitleFeed("loading");
      if (titleLoaderLine) titleLoaderLine.textContent = "ACQUIRING FEED";
      const stopPct = runLoaderPct(titleLoaderPct);
      titleCrtVideo.addEventListener(
        "loadeddata",
        () => {
          stopPct();
          setTitleFeed("video");
          titleCrtVideo.classList.add("is-playing");
          titleCrtVideo.play().catch(() => {});
        },
        { once: true },
      );
      titleCrtVideo.addEventListener(
        "error",
        () => {
          stopPct();
          state.activeSimType = step.sim || "portal-cube";
          setTitleFeed("sim");
        },
        { once: true },
      );
      titleCrtVideo.src = resolveMedia(step.video);
      return;
    }
    state.activeSimType = step.sim || "portal-cube";
    setTitleFeed("sim");
    return;
  }
  if (step.intro) {
    if (introSetTag) introSetTag.textContent = "EXPERIMENT SET";
    if (introSetNum)
      introSetNum.textContent = String(step.setIndex || 1).padStart(2, "0");
    if (introSetTitle) introSetTitle.textContent = step.setTitle || "";
    if (mainCrtLabel)
      mainCrtLabel.textContent = `SET BRIEFING // ${step.setTitle || ""}`;
    setMainFeed("intro");
    return;
  }
  if (step.diagram) {
    if (mainDiagram) mainDiagram.innerHTML = diagramSVG();
    if (mainCrtLabel) mainCrtLabel.textContent = step.label || "";
    setMainFeed("diagram");
    return;
  }
  if (step.video) {
    showVideo(step.video, {
      fade: opts.fade === true,
      label: step.label || "",
    });
    return;
  }
  if (step.image) {
    showImage(step.image, step.sim, step.label || "");
    return;
  }
  state.activeSimType = step.sim || "portal-cube";
  if (mainCrtLabel) mainCrtLabel.textContent = step.label || "";
  setMainFeed("sim");
}

/* === v3 HELPERS === */
function fitTitleLines() {
  if (!titleHeadline || !titleLeftWall) return;
  const maxW = titleLeftWall.clientWidth - 122;
  titleHeadline.querySelectorAll(".title-headline-line").forEach((el) => {
    el.style.transform = "scale(1)";
    el.style.transformOrigin = "left center";
    const w = el.scrollWidth;
    if (w > maxW && w > 0)
      el.style.transform = `scale(${(maxW / w).toFixed(3)})`;
  });
}
function setWorkLayoutClass(layout) {
  [
    "layout-cinema",
    "layout-fade-chain",
    "layout-split",
    "layout-theory",
    "layout-theses",
    "layout-verdict",
  ].forEach((c) => rigWorkStage.classList.remove(c));
  rigWorkStage.classList.add(`layout-${layout}`);
}
function preloadNext(slide, subStep) {
  warmMedia(state.slideIndex, subStep);
}
function diagramSVG() {
  const grid =
    '<defs><pattern id="dg" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(0,229,255,0.07)" stroke-width="1"/></pattern></defs><rect width="100%" height="100%" fill="#04080f"/><rect width="100%" height="100%" fill="url(#dg)"/>';
  const ball = (x, y, label) =>
    `<circle cx="${x}" cy="${y}" r="34" fill="rgba(0,229,255,0.12)" stroke="#00e5ff" stroke-width="3"/><circle cx="${x}" cy="${y}" r="10" fill="#00e5ff"/><text x="${x}" y="${y + 62}" fill="#9beeff" font-family="JetBrains Mono,monospace" font-size="26" font-weight="700" text-anchor="middle">${label}</text>`;
  const portal = (x, y) =>
    `<ellipse cx="${x}" cy="${y}" rx="14" ry="70" fill="rgba(255,123,0,0.14)" stroke="#ff7b00" stroke-width="4"/>`;
  return (
    `<svg viewBox="0 0 1116 624">${grid}` +
    ball(300, 300, "m₁") +
    ball(760, 300, "m₂") +
    `<line x1="334" y1="300" x2="726" y2="300" stroke="#eab308" stroke-width="3" stroke-dasharray="10 8"/>` +
    `<text x="530" y="268" fill="#eab308" font-family="JetBrains Mono,monospace" font-size="30" font-weight="700" text-anchor="middle">r</text>` +
    `<line x1="558" y1="60" x2="558" y2="560" stroke="rgba(0,229,255,0.25)" stroke-width="2"/>` +
    `<text x="340" y="80" fill="#9beeff" font-family="JetBrains Mono,monospace" font-size="22" font-weight="700" text-anchor="middle">m1 | m2 |</text>` +
    ball(180, 470, "m₁") +
    portal(290, 470) +
    ball(400, 470, "m₂") +
    portal(500, 470) +
    `<text x="830" y="80" fill="#9beeff" font-family="JetBrains Mono,monospace" font-size="22" font-weight="700" text-anchor="middle">| m1 m2 |</text>` +
    portal(700, 470) +
    ball(800, 470, "m₁") +
    ball(920, 470, "m₂") +
    portal(1020, 470) +
    `<text x="558" y="600" fill="rgba(155,238,255,0.7)" font-family="JetBrains Mono,monospace" font-size="19" text-anchor="middle">NON-TRIVIAL TOPOLOGY // DISTANCE AMBIGUITY</text></svg>`
  );
}

/* === CONTENT === */
function populateSlideContent(slide, subStep) {
  const step = (slide.steps || [])[subStep] || {};
  state.activeBgTheme = slide.bgTheme || "chamber";
  state.currentLayout = slide.layout;
  const isChamber = state.activeBgTheme === "chamber";
  if (obsWindow) obsWindow.style.opacity = isChamber ? "1" : "0.18";
  if (godRays)
    godRays.style.opacity =
      slide.layout === "disclaimer" ? "0.35" : isChamber ? "1" : "0.35";
  rigTitle.classList.toggle(
    "hidden-rig",
    !(slide.layout === "title" || slide.layout === "thanks"),
  );
  rigTitle.classList.toggle("thanks-mode", slide.layout === "thanks");
  rigWorkStage.classList.toggle(
    "hidden-rig",
    slide.layout === "title" ||
      slide.layout === "thanks" ||
      slide.layout === "disclaimer",
  );
  if (rigDisclaimer)
    rigDisclaimer.classList.toggle("hidden-rig", slide.layout !== "disclaimer");
  if (slide.layout === "title" || slide.layout === "thanks") {
    if (titleChamberCode)
      titleChamberCode.textContent = slide.chamberCode || "CHAMBER 09";
    if (titleLinesWrap)
      titleLinesWrap.innerHTML = (slide.titleLines || [])
        .map((l) => `<div class="title-headline-line">${l}</div>`)
        .join("");
    if (titleSubtitle) titleSubtitle.textContent = slide.subtitle || "";
    if (titleCredit)
      titleCredit.textContent =
        slide.credit || "GRAVITATIONAL ANOMALY & WORMHOLE DIVISION";
    buildHazardStripNodes(titleHazardStrip, slide.activeIcons || []);
    applyMedia(step, slide);
    requestAnimationFrame(fitTitleLines);
    return;
  }
  if (slide.layout === "disclaimer") {
    const d1t = $("disc-col1-title");
    const d1x = $("disc-col1-text");
    const d2t = $("disc-col2-title");
    const d2x = $("disc-col2-text");
    const dcr = $("disc-credit");
    if (d1t) d1t.textContent = step.col1Title || "";
    if (d1x) d1x.innerHTML = formatThesisText(step.col1Text || "");
    if (d2t) d2t.textContent = step.col2Title || "";
    if (d2x) d2x.innerHTML = formatThesisText(step.col2Text || "");
    if (dcr) dcr.textContent = step.credit || "";
    const single = !(step.col2Title || step.col2Text);
    const col2 = d2t ? d2t.parentElement : null;
    const cols = col2 ? col2.parentElement : null;
    if (col2) col2.style.display = single ? "none" : "";
    if (cols) cols.style.gridTemplateColumns = single ? "1fr" : "";
    return;
  }
  if (workSectorTag) workSectorTag.textContent = slide.sectorTag || "";
  if (workMainTitle) workMainTitle.textContent = slide.title || "";
  buildHazardStripNodes(workHazardStrip, slide.activeIcons || []);
  setWorkLayoutClass(slide.layout);
  const isTheory = slide.layout === "theory";
  const isVerdict = slide.layout === "verdict";
  const isTheses = slide.layout === "theses";
  const isCinema = slide.layout === "cinema" || slide.layout === "fade-chain";
  const hasFormula = !!step.formula;
  if (rigTheoryFormula)
    rigTheoryFormula.style.display = isTheory ? "block" : "none";
  if (rigVerdict) rigVerdict.style.display = isVerdict ? "block" : "none";
  if (rigQuoteBanner)
    rigQuoteBanner.style.display = isTheses && slide.quote ? "flex" : "none";
  if (isTheses && slide.quote && quoteBannerText)
    quoteBannerText.textContent = slide.quote;
  if (isVerdict && verdictText)
    verdictText.textContent = `«${slide.quote || ""}»`;
  if (rigSideFormula)
    rigSideFormula.style.display =
      slide.layout === "split" && hasFormula ? "block" : "none";
  if (rigMainCrt)
    rigMainCrt.style.display =
      isTheory || isVerdict || isTheses ? "none" : "block";
  if (rigCaption) rigCaption.style.display = isCinema ? "block" : "none";
  // ВАЖНО: пустая строка отдаёт display классам split-mode / theses-mode / theory-mode
  if (rigTilesContainer)
    rigTilesContainer.style.display = isCinema ? "none" : "";
  if (isTheory && hasFormula) {
    if (theoryFormulaCode)
      theoryFormulaCode.textContent = step.formula.code || "";
    renderLatexToNode(theoryFormulaKatex, step.formula.latex || "");
    if (theoryFormulaCaption)
      theoryFormulaCaption.textContent = step.formula.caption || "";
  }
  if (slide.layout === "split" && hasFormula) {
    if (sideFormulaCode) sideFormulaCode.textContent = step.formula.code || "";
    renderLatexToNode(sideFormulaKatex, step.formula.latex || "");
    if (sideFormulaCaption)
      sideFormulaCaption.textContent = step.formula.caption || "";
  }
  if (rigTilesContainer) {
    rigTilesContainer.classList.remove(
      "split-mode",
      "theory-mode",
      "theses-mode",
    );
    rigTilesContainer.classList.add(
      isTheory || isVerdict
        ? "theory-mode"
        : isTheses
          ? "theses-mode"
          : "split-mode",
    );
    rigTilesContainer.classList.toggle("has-quote", isTheses && !!slide.quote);
  }
  if (!isCinema) populateTileSlots(slide, step);
  if (isCinema) {
    if (cinemaSetTag)
      cinemaSetTag.textContent =
        (slide.sectorTag || "").split("//")[1] || "EXPERIMENT SET";
    if (cinemaStepNum)
      cinemaStepNum.innerHTML = `${String(subStep + 1).padStart(2, "0")}<span>/${String(getSlideTotalSubSteps(slide)).padStart(2, "0")}</span>`;
    if (cinemaPips)
      cinemaPips.innerHTML = (slide.steps || [])
        .map(
          (_, i) =>
            `<span class="cinema-pip ${i === subStep ? "active" : i < subStep ? "done" : ""}"></span>`,
        )
        .join("");
    if (captionTag)
      captionTag.textContent = step.intro
        ? "SET BRIEFING"
        : `BRIEFING // EXP ${String(subStep).padStart(2, "0")}`;
    if (captionText)
      captionText.innerHTML = formatThesisText(step.caption || "");
    applyMedia(step, slide, { fade: false });
  } else if (rigMainCrt && rigMainCrt.style.display === "block") {
    applyMedia(step, slide, { fade: false });
  }
  fitAllFormulaNodes();
  preloadNext(slide, subStep);
}
function applyStaticLayoutPositions(slide, subStep) {
  const G = gsap();
  const step = (slide.steps || [])[subStep] || {};
  if (slide.layout === "title" || slide.layout === "thanks") {
    G.set(titleLeftWall, { x: 0, autoAlpha: 1 });
    G.set(titleCrtRig, {
      y: 0,
      rotationX: 0,
      autoAlpha: slide.layout === "title" ? 1 : 0,
    });
    return;
  }
  if (slide.layout === "disclaimer") {
    if (rigDisclaimer) G.set(rigDisclaimer, { autoAlpha: 1 });
    return;
  }
  G.set(rigTopFrame, { y: 0, autoAlpha: 1 });
  tileSlots.forEach((s) => {
    G.set(s.card, { x: 0, z: 0, rotationX: 0, rotationY: 0, opacity: 1 });
    G.set(s.arm, { scaleX: 1, x: 0, opacity: 1 });
    G.set([s.code, s.title, s.text], { y: 0, opacity: 1 });
  });
  const isTheory = slide.layout === "theory";
  const isVerdict = slide.layout === "verdict";
  const isTheses = slide.layout === "theses";
  const isCinema = slide.layout === "cinema" || slide.layout === "fade-chain";
  G.set([rigTheoryFormula, rigVerdict], {
    x: 0,
    y: 0,
    z: 0,
    rotationX: 0,
    autoAlpha: 0,
  });
  if (isTheory) G.set(rigTheoryFormula, { autoAlpha: 1 });
  if (isVerdict) G.set(rigVerdict, { autoAlpha: 1 });
  G.set(rigQuoteBanner, { y: 0, autoAlpha: isTheses && slide.quote ? 1 : 0 });
  G.set(rigTilesContainer, { autoAlpha: isCinema ? 0 : 1 });
  G.set(
    tileSlots.map((s) => s.assembly),
    {
      x: 0,
      y: 0,
      z: 0,
      rotationX: 0,
      rotationY: 0,
      autoAlpha: 0,
    },
  );
  if (!isCinema) {
    const act = getActiveTileAssemblies();
    if (act.length) G.set(act, { autoAlpha: 1 });
  }
  G.set(rigSideFormula, {
    x: 0,
    y: 0,
    z: 0,
    rotationY: 0,
    autoAlpha: slide.layout === "split" && step.formula ? 1 : 0,
  });
  G.set(rigCaption, { y: 0, autoAlpha: isCinema ? 1 : 0 });
  G.set([cinemaMetaLeft, cinemaMetaRight], { autoAlpha: isCinema ? 1 : 0 });
  if (isCinema) {
    G.set(rigMainCrt, {
      x: CRT_CINEMA.x,
      y: CRT_CINEMA.y,
      width: CRT_CINEMA.width,
      height: CRT_CINEMA.height,
      z: 0,
      rotationX: 0,
      autoAlpha: 1,
    });
    if (mainCrtGantry) G.set(mainCrtGantry, { autoAlpha: 1, y: 0 });
    if (mainCrtArm) G.set(mainCrtArm, { autoAlpha: 0, x: 48 });
  } else if (isTheory || isVerdict || isTheses) {
    G.set(rigMainCrt, { autoAlpha: 0 });
  } else if (slide.layout === "split" && step.formula) {
    G.set(rigMainCrt, {
      x: CRT_SIDE.x,
      y: CRT_SIDE.y,
      width: CRT_SIDE.width,
      height: CRT_SIDE.height,
      z: 0,
      rotationX: 0,
      autoAlpha: 1,
    });
    if (mainCrtGantry) G.set(mainCrtGantry, { autoAlpha: 0, y: -65 });
    if (mainCrtArm) G.set(mainCrtArm, { autoAlpha: 1, x: 0 });
  } else {
    G.set(rigMainCrt, {
      x: CRT_SIDE_FULL.x,
      y: CRT_SIDE_FULL.y,
      width: CRT_SIDE_FULL.width,
      height: CRT_SIDE_FULL.height,
      z: 0,
      rotationX: 0,
      autoAlpha: 1,
    });
    if (mainCrtGantry) G.set(mainCrtGantry, { autoAlpha: 0, y: -65 });
    if (mainCrtArm) G.set(mainCrtArm, { autoAlpha: 1, x: 0 });
  }
  fitAllFormulaNodes();
}

/* === ZERO-JITTER IDLE === */
function pauseServoFloat() {
  state.servoFloatTweens.forEach((tw) => tw.kill());
  state.servoFloatTweens = [];
}
function startIdleServoFloat() {
  pauseServoFloat();
  const G = gsap();
  if (!G) return;
  const slide = slidesData[state.slideIndex];
  if (!slide) return;
  if (slide.layout === "title" && titleCrtRig) {
    const tw = G.to(titleCrtRig, {
      y: 3.5,
      duration: 4.2,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
    });
    state.servoFloatTweens.push(tw);
  }
}

/* === ANIM PRIMITIVES === */
function buildHazardStripNodes(container, activeIcons = []) {
  if (!container) return;
  if (container.children.length !== 8) {
    let html = "";
    for (let i = 0; i < 8; i++)
      html += `<div class="hazard-cell" data-icon-idx="${i}"><svg viewBox="0 0 64 64"><use href="#hazard-icon-${i}"></use></svg></div>`;
    container.innerHTML = html;
  }
  container
    .querySelectorAll(".hazard-cell")
    .forEach((cell, idx) =>
      cell.classList.toggle("active", activeIcons.includes(idx)),
    );
}
function animateTileInnerCascade(slot, delay = 0) {
  const G = gsap();
  if (!G || !slot) return;
  G.fromTo(
    slot.code,
    { opacity: 0.25, x: -6 },
    { opacity: 1, x: 0, duration: 0.22, delay, ease: "power2.out" },
  );
  G.fromTo(
    slot.title,
    { opacity: 0, y: 8 },
    {
      opacity: 1,
      y: 0,
      duration: 0.28,
      delay: delay + 0.04,
      ease: "power2.out",
    },
  );
  G.fromTo(
    slot.text,
    { opacity: 0, y: 6 },
    {
      opacity: 1,
      y: 0,
      duration: 0.32,
      delay: delay + 0.08,
      ease: "power2.out",
    },
  );
}
function animateCrtBeamSwitch(innerEl, beamEl, onMid) {
  const G = gsap();
  if (!G || !innerEl || !beamEl) {
    if (onMid) onMid();
    return;
  }
  G.killTweensOf([innerEl, beamEl]);
  const tl = G.timeline();
  tl.to(
    beamEl,
    { opacity: 1, scaleX: 1, duration: 0.09, ease: "power2.out" },
    0,
  );
  tl.to(
    innerEl,
    {
      scaleY: 0.015,
      scaleX: 1.02,
      opacity: 0.85,
      duration: 0.13,
      ease: "power2.in",
      onComplete: () => onMid && onMid(),
    },
    0,
  );
  tl.to(innerEl, {
    scaleY: 1,
    scaleX: 1,
    opacity: 1,
    duration: 0.22,
    ease: "expo.out",
  });
  tl.to(
    beamEl,
    { opacity: 0, scaleX: 0.18, duration: 0.16, ease: "power2.in" },
    "-=0.14",
  );
}

/* === STEP SWAPS === */
function cinemaSwap(slide, newSubStep, fade) {
  const G = gsap();
  state.isAnimating = true;
  state.subStep = newSubStep;
  pauseServoFloat();
  const step = (slide.steps || [])[newSubStep] || {};
  if (fade && step.video) applyMedia(step, slide, { fade: true });
  else
    animateCrtBeamSwitch(mainCrtInner, mainCrtBeam, () =>
      applyMedia(step, slide),
    );
  if (G) {
    G.fromTo(
      rigCaption,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
    );
    G.fromTo(
      cinemaStepNum,
      { opacity: 0, y: -10 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
    );
  }
  if (captionTag)
    captionTag.textContent = step.intro
      ? "SET BRIEFING"
      : `BRIEFING // EXP ${String(newSubStep).padStart(2, "0")}`;
  if (captionText) captionText.innerHTML = formatThesisText(step.caption || "");
  if (cinemaStepNum)
    cinemaStepNum.innerHTML = `${String(newSubStep + 1).padStart(2, "0")}<span>/${String(getSlideTotalSubSteps(slide)).padStart(2, "0")}</span>`;
  if (cinemaPips)
    cinemaPips.innerHTML = (slide.steps || [])
      .map(
        (_, i) =>
          `<span class="cinema-pip ${i === newSubStep ? "active" : i < newSubStep ? "done" : ""}"></span>`,
      )
      .join("");
  window.setTimeout(
    () => {
      state.isAnimating = false;
      startIdleServoFloat();
      scheduleAutoChain(slide);
    },
    fade ? 650 : 420,
  );
  preloadNext(slide, newSubStep);
}
function clearAutoChain() {
  if (state.autoChainTimer) {
    clearTimeout(state.autoChainTimer);
    state.autoChainTimer = null;
  }
}
function scheduleAutoChain(slide) {
  clearAutoChain();
  if (!slide || !slide.autoChain) return;
  const dur =
    activeVid && activeVid.duration && isFinite(activeVid.duration)
      ? activeVid.duration * 1000
      : 8000;
  state.autoChainTimer = window.setTimeout(
    () => {
      if (state.isAnimating || state.isMapOpen) {
        scheduleAutoChain(slide);
        return;
      }
      cinemaSwap(
        slide,
        (state.subStep + 1) % getSlideTotalSubSteps(slide),
        true,
      );
    },
    Math.max(4000, dur),
  );
}
function animateTilePairSwap(slide, newSubStep) {
  const G = gsap();
  if (!G) return;
  state.isAnimating = true;
  state.subStep = newSubStep;
  pauseServoFloat();
  const step = (slide.steps || [])[newSubStep] || {};
  const nextSrc =
    step.video ||
    step.image ||
    step.diagram ||
    (step.intro ? "intro" : step.sim) ||
    "";
  if (slide.layout === "split" && nextSrc && nextSrc !== currentMainSrc) {
    animateCrtBeamSwitch(mainCrtInner, mainCrtBeam, () =>
      applyMedia(step, slide),
    );
  }
  if (slide.layout === "split" && step.formula)
    pulseFormulaScanBeam(sideScanBeam);
  const mode = rigTilesContainer.classList.contains("theory-mode")
    ? "theory"
    : rigTilesContainer.classList.contains("theses-mode")
      ? "theses"
      : "split";

  // Выходные слоты — по DOM (что сейчас на экране),
  // входные — по ДАННЫМ нового шага (DOM к этому моменту ещё старый).
  const outSlots = getActiveSlots();
  const inSlots = slotsForStep(slide, newSubStep);

  const tl = G.timeline({
    onComplete: () => {
      state.isAnimating = false;
      fitAllFormulaNodes();
      startIdleServoFloat();
    },
  });

  outSlots.forEach((slot) => {
    const idx = tileSlots.indexOf(slot);
    const dir = mode !== "split" && idx === 1 ? 1 : -1;
    tl.to(
      slot.card,
      {
        duration: 0.22,
        z: -140,
        x: 78 * dir,
        rotationY: 32 * dir,
        opacity: 0,
        ease: "power2.in",
      },
      idx * 0.04,
    );
    tl.to(
      slot.arm,
      {
        duration: 0.22,
        scaleX: 0.58,
        x: 28 * dir,
        opacity: 0.35,
        ease: "power2.in",
      },
      idx * 0.04,
    );
  });

  tl.add(() => {
    populateTileSlots(slide, step);
    inSlots.forEach((slot) => {
      const idx = tileSlots.indexOf(slot);
      const dir = mode !== "split" && idx === 1 ? 1 : -1;
      // слот мог остаться за экраном после «тёмной» фазы перехода между слайдами
      G.set(slot.assembly, {
        x: 0,
        y: 0,
        z: 0,
        rotationX: 0,
        rotationY: 0,
      });
      G.set(slot.card, {
        rotationY: -28 * dir,
        z: -140,
        x: 78 * dir,
        opacity: 0,
      });
      G.set(slot.arm, { scaleX: 0.58, x: 28 * dir, opacity: 0.35 });
    });
  });

  inSlots.forEach((slot) => {
    const idx = tileSlots.indexOf(slot);
    tl.to(
      slot.arm,
      { duration: 0.36, scaleX: 1, x: 0, opacity: 1, ease: "expo.out" },
      `+=${idx * 0.05}`,
    );
    tl.to(
      slot.card,
      {
        duration: 0.38,
        rotationY: 0,
        rotationX: 0,
        z: 0,
        x: 0,
        opacity: 1,
        ease: "expo.out",
        onStart: () => animateTileInnerCascade(slot, 0.05),
      },
      "<",
    );
  });
}

/* === SLIDE TRANSITIONS === */
/* === ГРУППЫ ЛЕЙАУТОВ ДЛЯ ХОРЕОГРАФИИ ПЕРЕХОДОВ === */
function layoutGroup(layout) {
  if (layout === "title" || layout === "thanks") return "wall";
  if (layout === "disclaimer") return "disclaimer";
  if (layout === "theory" || layout === "verdict") return "monolith";
  if (layout === "theses") return "theses";
  if (layout === "cinema" || layout === "fade-chain") return "cinema";
  return "split";
}

/* === ПЕРЕХОД МЕЖДУ СЛАЙДАМИ === */
function goToSlide(idx, subStep = 0, immediate = false) {
  if (state.isAnimating && !immediate) return;
  const target = slidesData[idx];
  if (!target) return;
  const prev = slidesData[state.slideIndex];
  clearAutoChain();
  stopAllVideos();
  state.slideIndex = idx;
  state.subStep = subStep;
  updateTerminalActiveCard();
  const G = gsap();
  if (immediate || !G || !prev) {
    populateSlideContent(target, subStep);
    applyStaticLayoutPositions(target, subStep);
    startIdleServoFloat();
    scheduleAutoChain(target);
    return;
  }
  const pg = layoutGroup(prev.layout);
  const tg = layoutGroup(target.layout);

  /* --- ОСОБЫЙ СЛУЧАЙ: ДИСКЛЕЙМЕР — ЧИСТЫЙ FADE, БЕЗ МЕХАНИКИ --- */
  if (pg === "disclaimer" || tg === "disclaimer") {
    state.isAnimating = true;
    pauseServoFloat();
    const outRig =
      prev.layout === "disclaimer"
        ? rigDisclaimer
        : prev.layout === "title" || prev.layout === "thanks"
          ? rigTitle
          : rigWorkStage;
    const inRig =
      target.layout === "disclaimer"
        ? rigDisclaimer
        : target.layout === "title" || target.layout === "thanks"
          ? rigTitle
          : rigWorkStage;
    populateSlideContent(target, subStep);
    applyStaticLayoutPositions(target, subStep);
    if (outRig !== inRig) outRig.classList.remove("hidden-rig");
    const tl = G.timeline({
      onComplete: () => {
        if (outRig !== inRig) {
          outRig.classList.add("hidden-rig");
          // сбрасываем инлайновые opacity/visibility, иначе при следующем
          // показе (в т.ч. без fade) риг останется невидимым
          G.set([outRig, inRig], { clearProps: "opacity,visibility" });
        }
        state.isAnimating = false;
        fitAllFormulaNodes();
        startIdleServoFloat();
        scheduleAutoChain(target);
      },
    });
    if (outRig !== inRig)
      tl.to(outRig, { autoAlpha: 0, duration: 0.45, ease: "power2.inOut" }, 0);
    tl.fromTo(
      inRig,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.45, ease: "power2.inOut" },
      0,
    );
    return;
  }

  state.isAnimating = true;
  pauseServoFloat();
  const tl = G.timeline({
    onComplete: () => {
      state.isAnimating = false;
      fitAllFormulaNodes();
      startIdleServoFloat();
      scheduleAutoChain(target);
    },
  });

  /* ===== ЧАСТЬ 1: ВЫХОД ПРЕДЫДУЩЕГО СЛАЙДА ===== */
  if (pg === "wall") {
    animateCrtBeamSwitch(titleCrtInner, titleCrtBeam);
    tl.to(titleLeftWall, { duration: 0.36, x: -840, ease: "power2.in" }, 0);
    if (prev.layout === "title") {
      tl.to(
        titleCrtRig,
        {
          duration: 0.34,
          y: -640,
          rotationX: 8,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.04,
      );
    }
  } else {
    tl.to(
      rigTopFrame,
      { duration: 0.28, y: -160, autoAlpha: 0, ease: "power2.in" },
      0,
    );
    if (pg === "monolith") {
      tl.to(
        [rigTheoryFormula, rigVerdict],
        {
          duration: 0.32,
          y: -340,
          z: -140,
          rotationX: 10,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.02,
      );
      tweenActiveTilesOutSides(tl);
    } else if (pg === "theses") {
      tl.to(
        rigQuoteBanner,
        { duration: 0.26, y: -120, autoAlpha: 0, ease: "power2.in" },
        0,
      );
      tweenActiveTilesOutSides(tl);
    } else if (pg === "cinema") {
      animateCrtBeamSwitch(mainCrtInner, mainCrtBeam);
      tl.to(
        rigMainCrt,
        {
          duration: 0.34,
          y: CRT_CINEMA.y - 620,
          z: -160,
          rotationX: 8,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.03,
      );
      tl.to(
        [rigCaption, cinemaMetaLeft, cinemaMetaRight],
        { duration: 0.26, autoAlpha: 0, ease: "power2.in" },
        0.05,
      );
    } else {
      animateCrtBeamSwitch(mainCrtInner, mainCrtBeam);
      getActiveSlots().forEach((slot) => {
        const i = tileSlots.indexOf(slot);
        tl.to(
          slot.assembly,
          {
            duration: 0.3,
            x: -780,
            z: -140,
            rotationY: -28,
            autoAlpha: 0,
            ease: "power2.in",
          },
          0.02 + i * 0.04,
        );
      });
      tl.to(
        rigSideFormula,
        {
          duration: 0.3,
          x: 640,
          z: -120,
          rotationY: 24,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.05,
      );
      tl.to(
        rigMainCrt,
        {
          duration: 0.33,
          x: CRT_SIDE_FULL.x + 720,
          z: -140,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.08,
      );
    }
  }

  /* ===== ЧАСТЬ 2: СМЕНА ДАННЫХ В DOM (В «ТЁМНОЙ» ФАЗЕ) ===== */
  tl.add(() => {
    populateSlideContent(target, subStep);
    applyStaticLayoutPositions(target, subStep);
    const hasF = !!(
      target.steps &&
      target.steps[subStep] &&
      target.steps[subStep].formula
    );
    if (tg === "wall") {
      G.set(titleLeftWall, { x: -840, autoAlpha: 1 });
      G.set(titleCrtRig, { y: -640, rotationX: 8, autoAlpha: 0 });
    } else {
      G.set(rigTopFrame, { y: -160, autoAlpha: 0 });
      if (tg === "monolith") {
        G.set([rigTheoryFormula, rigVerdict], {
          y: -340,
          z: -140,
          rotationX: 10,
          autoAlpha: 0,
        });
        if (theoryLeftArm && theoryRightArm)
          G.set([theoryLeftArm, theoryRightArm], { y: -28 });
        G.set(tileSlots[0].assembly, {
          x: -760,
          y: 0,
          z: -140,
          rotationY: -26,
          autoAlpha: 0,
        });
        G.set(tileSlots[1].assembly, {
          x: 760,
          y: 0,
          z: -140,
          rotationY: 26,
          autoAlpha: 0,
        });
      } else if (tg === "theses") {
        G.set(rigQuoteBanner, { y: -120, autoAlpha: 0 });
        G.set(tileSlots[0].assembly, {
          x: -760,
          y: 0,
          z: -140,
          rotationY: -26,
          autoAlpha: 0,
        });
        G.set(tileSlots[1].assembly, {
          x: 760,
          y: 0,
          z: -140,
          rotationY: 26,
          autoAlpha: 0,
        });
      } else if (tg === "cinema") {
        G.set(rigMainCrt, {
          y: CRT_CINEMA.y - 620,
          z: -160,
          rotationX: 8,
          autoAlpha: 0,
        });
        G.set([rigCaption, cinemaMetaLeft, cinemaMetaRight], { autoAlpha: 0 });
      } else {
        G.set(rigTilesContainer, { autoAlpha: 1 });
        G.set([tileSlots[0].assembly, tileSlots[1].assembly], {
          x: -780,
          y: 0,
          z: -140,
          rotationY: -28,
          autoAlpha: 0,
        });
        G.set(rigSideFormula, {
          x: 640,
          y: 0,
          z: -120,
          rotationY: 24,
          autoAlpha: 0,
        });
        if (sideFormulaArm) G.set(sideFormulaArm, { scaleX: 0.6, x: 24 });
        G.set(rigMainCrt, {
          x: (hasF ? CRT_SIDE.x : CRT_SIDE_FULL.x) + 720,
          z: -140,
          autoAlpha: 0,
        });
      }
    }
  });

  /* ===== ЧАСТЬ 3: ВХОД И ФИКСАЦИЯ НОВОГО СЛАЙДА ===== */
  if (tg === "wall") {
    tl.to(titleLeftWall, {
      duration: 0.46,
      x: 0,
      autoAlpha: 1,
      ease: "expo.out",
    });
    if (target.layout === "title") {
      tl.to(
        titleCrtRig,
        {
          duration: 0.5,
          y: 0,
          rotationX: 0,
          autoAlpha: 1,
          ease: "expo.out",
          onStart: () => animateCrtBeamSwitch(titleCrtInner, titleCrtBeam),
        },
        "-=0.38",
      );
    }
  } else {
    tl.to(rigTopFrame, {
      duration: 0.38,
      y: 0,
      autoAlpha: 1,
      ease: "expo.out",
    });
    if (tg === "monolith") {
      tl.to(
        [rigTheoryFormula, rigVerdict],
        {
          duration: 0.44,
          y: 0,
          z: 0,
          rotationX: 0,
          autoAlpha: 1,
          ease: "expo.out",
          onStart: () => pulseFormulaScanBeam(theoryScanBeam),
        },
        "-=0.28",
      );
      if (theoryLeftArm && theoryRightArm) {
        tl.to(
          [theoryLeftArm, theoryRightArm],
          { duration: 0.42, y: 0, ease: "expo.out" },
          "<",
        );
      }
      slotsForStep(target, subStep).forEach((slot, i) => {
        tl.to(
          slot.assembly,
          {
            duration: 0.44,
            x: 0,
            y: 0,
            z: 0,
            rotationX: 0,
            rotationY: 0,
            autoAlpha: 1,
            ease: "expo.out",
            onStart: () => animateTileInnerCascade(slot, 0.06),
          },
          `-=${i === 0 ? 0.32 : 0.38}`,
        );
      });
    } else if (tg === "theses") {
      if (target.quote)
        tl.to(
          rigQuoteBanner,
          { duration: 0.4, y: 0, autoAlpha: 1, ease: "expo.out" },
          "-=0.28",
        );
      slotsForStep(target, subStep).forEach((slot, i) => {
        tl.to(
          slot.assembly,
          {
            duration: 0.44,
            x: 0,
            y: 0,
            z: 0,
            rotationX: 0,
            rotationY: 0,
            autoAlpha: 1,
            ease: "expo.out",
            onStart: () => animateTileInnerCascade(slot, 0.06),
          },
          `-=${i === 0 ? 0.32 : 0.38}`,
        );
      });
    } else if (tg === "cinema") {
      tl.to(
        rigMainCrt,
        {
          duration: 0.48,
          y: CRT_CINEMA.y,
          z: 0,
          rotationX: 0,
          autoAlpha: 1,
          ease: "expo.out",
          onStart: () => animateCrtBeamSwitch(mainCrtInner, mainCrtBeam),
        },
        "-=0.28",
      );
      tl.to(
        [rigCaption, cinemaMetaLeft, cinemaMetaRight],
        { duration: 0.4, autoAlpha: 1, ease: "expo.out" },
        "-=0.3",
      );
    } else {
      const hasF = !!(
        target.steps &&
        target.steps[subStep] &&
        target.steps[subStep].formula
      );
      slotsForStep(target, subStep).forEach((slot, i) => {
        tl.to(
          slot.assembly,
          {
            duration: 0.44,
            x: 0,
            y: 0,
            z: 0,
            rotationY: 0,
            autoAlpha: 1,
            ease: "expo.out",
            onStart: () => animateTileInnerCascade(slot, 0.06),
          },
          `-=${i === 0 ? 0.3 : 0.38}`,
        );
      });
      if (hasF) {
        tl.to(
          rigSideFormula,
          {
            duration: 0.42,
            x: 0,
            z: 0,
            rotationY: 0,
            autoAlpha: 1,
            ease: "expo.out",
            onStart: () => pulseFormulaScanBeam(sideScanBeam),
          },
          "-=0.36",
        );
        if (sideFormulaArm)
          tl.to(
            sideFormulaArm,
            { duration: 0.4, scaleX: 1, x: 0, ease: "expo.out" },
            "<",
          );
      }
      tl.to(
        rigMainCrt,
        {
          duration: 0.46,
          x: hasF ? CRT_SIDE.x : CRT_SIDE_FULL.x,
          z: 0,
          autoAlpha: 1,
          ease: "expo.out",
          onStart: () => animateCrtBeamSwitch(mainCrtInner, mainCrtBeam),
        },
        "-=0.36",
      );
    }
  }
}

/* === NAVIGATION === */
function stepNext() {
  if (state.isAnimating || state.isMapOpen) return;
  const cur = slidesData[state.slideIndex];
  if (!cur) return;
  const total = getSlideTotalSubSteps(cur);
  if (state.subStep + 1 < total) {
    const ns = state.subStep + 1;
    clearAutoChain();
    if (cur.layout === "cinema" || cur.layout === "fade-chain")
      cinemaSwap(cur, ns, cur.layout === "fade-chain");
    else animateTilePairSwap(cur, ns);
    return;
  }
  if (state.slideIndex + 1 < slidesData.length)
    goToSlide(state.slideIndex + 1, 0);
}
function stepPrev() {
  if (state.isAnimating || state.isMapOpen) return;
  const cur = slidesData[state.slideIndex];
  if (!cur) return;
  if (state.subStep > 0) {
    const ps = state.subStep - 1;
    clearAutoChain();
    if (cur.layout === "cinema" || cur.layout === "fade-chain")
      cinemaSwap(cur, ps, cur.layout === "fade-chain");
    else animateTilePairSwap(cur, ps);
    return;
  }
  if (state.slideIndex > 0) {
    const pi = state.slideIndex - 1;
    goToSlide(pi, getSlideTotalSubSteps(slidesData[pi]) - 1);
  }
}
function toggleFullscreen() {
  if (!document.fullscreenElement)
    document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}
function initNavigation() {
  window.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "f" || k === "F" || k === "а" || k === "А" || e.code === "KeyF") {
      e.preventDefault();
      toggleFullscreen();
      return;
    }
    if (
      k === "m" ||
      k === "M" ||
      k === "ь" ||
      k === "Ь" ||
      e.code === "KeyM" ||
      k === "Escape"
    ) {
      e.preventDefault();
      toggleSlideMap();
      return;
    }
    if (state.isMapOpen) return;
    if (k === "ArrowRight" || k === " " || k === "PageDown") {
      e.preventDefault();
      stepNext();
    } else if (k === "ArrowLeft" || k === "PageUp") {
      e.preventDefault();
      stepPrev();
    }
  });
  let lastWheel = 0;
  window.addEventListener(
    "wheel",
    (e) => {
      if (state.isMapOpen) return;
      const now = performance.now();
      if (now - lastWheel < 520 || Math.abs(e.deltaY) < 24) return;
      lastWheel = now;
      e.deltaY > 0 ? stepNext() : stepPrev();
    },
    { passive: true },
  );
  let touchX = 0;
  window.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length > 0) touchX = e.touches[0].clientX;
    },
    { passive: true },
  );
  window.addEventListener(
    "touchend",
    (e) => {
      if (state.isMapOpen || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 55) dx < 0 ? stepNext() : stepPrev();
    },
    { passive: true },
  );
  window.addEventListener("resize", fitStageToScreen);
}

/* === TERMINAL === */
function buildTerminalMap() {
  if (!terminalList) return;
  terminalList.innerHTML = "";
  slidesData.forEach((slide, idx) => {
    const sc = getSlideTotalSubSteps(slide);
    const card = document.createElement("div");
    card.className = "terminal-card";
    card.innerHTML = `<div class="terminal-card-id"><span>SECTOR ${String(idx + 1).padStart(2, "0")} // LAYOUT: ${slide.layout.toUpperCase()}</span><span>BG: ${(slide.bgTheme || "chamber").toUpperCase()} // ${sc} STEP(S)</span></div><div class="terminal-card-title">${slide.layout === "title" || slide.layout === "thanks" ? (slide.titleLines || []).join(" ") : slide.title}</div>`;
    card.addEventListener("click", () => {
      toggleSlideMap(false);
      goToSlide(idx, 0);
    });
    terminalList.appendChild(card);
  });
}
function updateTerminalActiveCard() {
  if (!terminalList) return;
  terminalList
    .querySelectorAll(".terminal-card")
    .forEach((c, i) => c.classList.toggle("current", i === state.slideIndex));
}
function toggleSlideMap(force) {
  state.isMapOpen = typeof force === "boolean" ? force : !state.isMapOpen;
  if (mapModal) mapModal.classList.toggle("hidden", !state.isMapOpen);
}

/* === PRELOADER === */
function runPreloader(videoList, mediaPromise) {
  const pre = $("preloader");
  const bar = $("preloader-bar");
  const pct = $("preloader-percent");
  const stl = $("preloader-status-line");
  let done = false;
  let prog = 0;
  let fontsReady = false;
  let mediaReady = false;
  const setP = (v) => {
    prog = Math.min(100, Math.max(prog, v));
    if (bar) bar.style.width = `${prog}%`;
    if (pct) pct.textContent = `${String(Math.round(prog)).padStart(3, "0")}%`;
  };
  const finish = () => {
    if (done) return;
    done = true;
    clearInterval(iv);
    setP(100);
    fitAllFormulaNodes();
    if (stl)
      stl.textContent =
        "[OK] CHAMBER 09 READY. INITIATING PRESENTATION SEQUENCE.";
    setTimeout(() => {
      if (pre) pre.classList.add("loaded");
    }, 260);
  };
  const fp = document.fonts?.ready || Promise.resolve();
  fp.then(() => {
    fontsReady = true;
  });
  mediaPromise.then(() => {
    mediaReady = true;
  });
  const iv = setInterval(() => {
    setP((fontsReady ? 10 : 0) + 90 * getMediaFraction(videoList));
    if (stl && !done && videoList.length) {
      const n = videoList.filter(
        (s) => mediaJobs.has(s) && mediaProgress.get(s) === 1,
      ).length;
      stl.textContent = `LOADING FEEDS ${n}/${videoList.length}`;
    }
    if (fontsReady && mediaReady) setTimeout(finish, 320);
  }, 100);
  // страховка для медленной сети: открываем, остальное докачается в фоне
  setTimeout(finish, PRELOAD_GATE_MS);
}

/* === BOOT === */
export function bootApertureEngine() {
  fitStageToScreen();
  bakeConcreteNoise();
  buildTerminalMap();

  // бесшовный loop: двойники для всех трёх видеоплееров
  ["title-crt-video", "main-crt-video", "main-crt-video-b"].forEach((id) =>
    attachSeamlessLoop(document.getElementById(id)),
  );

  const videoList = firstVideos;
  const mediaPromise = Promise.all(firstVideos.map(loadMedia));

  const startFirst = () => {
    initNavigation();
    startRenderLoops();
    goToSlide(0, 0, true);
  };
  // если на первом слайде есть видео, ждём его blob (максимум 6 с),
  // чтобы не качать один и тот же файл дважды
  const first = slidesData[0]?.steps?.[0]?.video;
  if (first) {
    Promise.race([
      loadMedia(first),
      new Promise((r) => setTimeout(r, 6000)),
    ]).then(startFirst);
  } else {
    startFirst();
  }

  runPreloader(videoList, mediaPromise);
}
