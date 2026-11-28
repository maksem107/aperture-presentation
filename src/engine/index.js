import { state } from "./state.js";
import { startRenderLoops } from "./renders.js";
import { SLIDES_DATA } from "../slides.js";

const gsap = () => window.gsap;
const katex = () => window.katex;
const slidesData = SLIDES_DATA;

/* === GEOMETRY (ВЫРОВНЕНО ПО МОДУЛЬНОЙ СЕТКЕ 1920x1080) === */
const CRT_HERO = { x: 260, y: 162, width: 1400, height: 836 };
const CRT_SIDE = { x: 1034, y: 458, width: 704, height: 558 };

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
const theoryScanBeam = rigTheoryFormula?.querySelector(".formula-scan-beam");
const theoryLeftArm = rigTheoryFormula?.querySelector(".left-arm");
const theoryRightArm = rigTheoryFormula?.querySelector(".right-arm");

const rigTilesContainer = $("rig-tiles-container");
const tileSlots = [0, 1].map((i) => ({
  assembly: $(`tile-slot-${i}`),
  card: $$(`#tile-slot-${i} .concrete-tile-card`),
  arm: $$(`#tile-slot-${i} .tile-mech-arm`),
  armUse: $(`tile-${i}-arm-use`),
  code: $(`tile-${i}-code`),
  step: $(`tile-${i}-step`),
  title: $(`tile-${i}-title`),
  text: $(`tile-${i}-text`),
}));

const rigSideFormula = $("rig-side-formula");
const sideFormulaCode = $("side-formula-code");
const sideFormulaKatex = $("side-formula-katex");
const sideFormulaCaption = $("side-formula-caption");
const sideScanBeam = rigSideFormula?.querySelector(".formula-scan-beam");
const sideFormulaArm = rigSideFormula?.querySelector(".formula-mech-arm");

const rigMainCrt = $("rig-main-crt");
const mainCrtGantry = rigMainCrt?.querySelector(".crt-ceiling-gantry");
const mainCrtArm = rigMainCrt?.querySelector(".crt-mech-arm");
const mainCrtInner = $("main-crt-inner");
const mainCrtBeam = $("main-crt-beam");
const mainCrtVideo = $("main-crt-video");
const mainCrtLabel = $("main-crt-label");

/* HUD Refs */
const hudChamberReadout = $("hud-chamber-readout");
const hudLayoutReadout = $("hud-layout-readout");
const hudSubstepLeds = $("hud-substep-leds");
const hudProgressFill = $("hud-progress-fill");
const hudBtnPrev = $("hud-btn-prev");
const hudBtnNext = $("hud-btn-next");
const hudBtnMap = $("hud-btn-map");
const hudBtnFs = $("hud-btn-fs");

const mapModal = $("slide-map-modal");
const terminalList = $("terminal-slide-list");

/* === STAGE SCALING === */
function fitStageToScreen() {
  if (!stage) return;
  const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.transform = `scale(${s})`;
  fitAllFormulaNodes();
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

/* === УМНОЕ ФОРМАТИРОВАНИЕ ТЕЗИСОВ (СМЫСЛОВОЙ АКЦЕНТ НА ПЕРВОЙ ФРАЗЕ) === */
function formatThesisText(rawText) {
  if (!rawText) return "";
  const safe = rawText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const dotIdx = safe.indexOf(". ");
  if (dotIdx > 12 && dotIdx < 165) {
    const lead = safe.slice(0, dotIdx + 1);
    const rest = safe.slice(dotIdx + 1);
    return `<span class="tile-lead-sentence">${lead}</span>${rest}`;
  }
  return safe;
}

/* === CONTENT & HUD HELPERS === */
function getSlideTotalSubSteps(slide) {
  if (!slide || slide.layout === "title") return 1;
  const pc = Math.max(1, Math.ceil((slide.tiles || []).length / 2));
  return slide.layout === "media-shift" ? 1 + pc : pc;
}

function getPairIndexForSubStep(slide, subStep) {
  if (!slide) return 0;
  return slide.layout === "media-shift"
    ? Math.max(0, subStep - 1)
    : Math.max(0, subStep);
}

function updateHudTelemetry() {
  const slide = slidesData[state.slideIndex];
  if (!slide) return;
  const totalSlides = slidesData.length;
  const curSlideNum = String(state.slideIndex + 1).padStart(2, "0");
  const maxSlideNum = String(totalSlides).padStart(2, "0");

  if (hudChamberReadout) {
    hudChamberReadout.textContent = `CHAMBER ${curSlideNum} // ${maxSlideNum}`;
  }
  if (hudLayoutReadout) {
    hudLayoutReadout.textContent = `LAYOUT: ${slide.layout.toUpperCase()} // SIM: ${(state.activeSimType || "NONE").toUpperCase()}`;
  }

  const totalSub = getSlideTotalSubSteps(slide);
  if (hudSubstepLeds) {
    let html = "";
    for (let i = 0; i < totalSub; i++) {
      const cls =
        i === state.subStep
          ? "hud-led-pip active"
          : i < state.subStep
            ? "hud-led-pip done"
            : "hud-led-pip";
      html += `<span class="${cls}" data-substep="${i}" title="Шаг ${i + 1} из ${totalSub}"></span>`;
    }
    hudSubstepLeds.innerHTML = html;
  }

  if (hudProgressFill) {
    const pct =
      ((state.slideIndex + (state.subStep + 1) / totalSub) / totalSlides) * 100;
    hudProgressFill.style.width = `${Math.min(100, Math.max(4, pct)).toFixed(1)}%`;
  }
}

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

function populateTileSlots(slide, pairIndex, shouldShow = true) {
  const tiles = slide.tiles || [];
  const totalPairs = Math.max(1, Math.ceil(tiles.length / 2));
  const pairTiles = tiles.slice(pairIndex * 2, pairIndex * 2 + 2);
  if (tileSlots[1] && tileSlots[1].armUse) {
    tileSlots[1].armUse.setAttribute(
      "href",
      slide.layout === "theory" ? "#mech-arm-rig-right" : "#mech-arm-rig",
    );
  }
  tileSlots.forEach((slot, idx) => {
    const td = pairTiles[idx];
    if (!td) {
      slot.assembly.setAttribute("data-has-tile", "0");
      gsap().set(slot.assembly, { autoAlpha: 0 });
      return;
    }
    slot.assembly.setAttribute("data-has-tile", "1");
    slot.code.textContent = td.code || `PANEL 0${idx + 1}`;
    slot.step.textContent = `SUB-MATRIX 0${pairIndex + 1} // 0${totalPairs}`;
    slot.title.textContent = td.title || "";
    slot.text.innerHTML = formatThesisText(td.text || "");
    if (!shouldShow) gsap().set(slot.assembly, { autoAlpha: 0 });
    else slot.assembly.style.visibility = "visible";
  });
}

function syncVideoSource(videoEl, videoSrc) {
  if (!videoEl) return;
  const cur = videoEl.getAttribute("data-active-src") || "";
  if (!videoSrc) {
    videoEl.setAttribute("data-active-src", "");
    videoEl.style.opacity = "0";
    videoEl.pause();
    if (mainCrtInner) mainCrtInner.classList.remove("video-active");
    videoEl.classList.remove("is-playing");
    return;
  }
  if (cur === videoSrc) return;
  videoEl.setAttribute("data-active-src", videoSrc);
  videoEl.style.opacity = "0";
  videoEl.src = videoSrc;
  videoEl.addEventListener(
    "loadeddata",
    () => {
      if (videoEl.videoWidth > 0) {
        videoEl.style.opacity = "0.9";
        videoEl.play().catch(() => {});
      }
    },
    { once: true },
  );
  videoEl.addEventListener(
    "error",
    () => {
      videoEl.style.opacity = "0";
    },
    { once: true },
  );
}

function populateSlideContent(slide, subStep) {
  const pairIndex = getPairIndexForSubStep(slide, subStep);
  const pairFirstTile = (slide.tiles || [])[pairIndex * 2];
  state.activeBgTheme = slide.bgTheme || "chamber";
  state.currentLayout = slide.layout;
  state.activeSimType =
    (pairFirstTile && pairFirstTile.simType) || slide.simType || "portal-cube";

  const isChamber = state.activeBgTheme === "chamber";
  if (obsWindow) obsWindow.style.opacity = isChamber ? "1" : "0.18";
  if (godRays) godRays.style.opacity = isChamber ? "1" : "0.35";

  if (slide.layout === "title") {
    if (titleChamberCode)
      titleChamberCode.textContent = slide.chamberCode || "CHAMBER 09";
    if (titleLinesWrap)
      titleLinesWrap.innerHTML = (slide.titleLines || [])
        .map((l) => `<div class="title-headline-line">${l}</div>`)
        .join("");
    if (titleSubtitle) titleSubtitle.textContent = slide.subtitle || "";
    buildHazardStripNodes(titleHazardStrip, slide.activeIcons || []);
    if (titleCrtLabel) titleCrtLabel.textContent = slide.crtLabel || "";
    syncVideoSource(titleCrtVideo, slide.videoSrc);
    updateHudTelemetry();
    return;
  }

  if (workSectorTag) workSectorTag.textContent = slide.sectorTag || "";
  if (workMainTitle) workMainTitle.textContent = slide.title || "";
  buildHazardStripNodes(workHazardStrip, slide.activeIcons || []);

  if (slide.formula) {
    if (slide.layout === "theory") {
      if (theoryFormulaCode)
        theoryFormulaCode.textContent = slide.formula.code || "";
      renderLatexToNode(theoryFormulaKatex, slide.formula.latex || "");
      if (theoryFormulaCaption)
        theoryFormulaCaption.textContent = slide.formula.caption || "";
    } else {
      if (sideFormulaCode)
        sideFormulaCode.textContent = slide.formula.code || "";
      renderLatexToNode(sideFormulaKatex, slide.formula.latex || "");
      if (sideFormulaCaption)
        sideFormulaCaption.textContent = slide.formula.caption || "";
    }
  }

  const shouldShow = !(slide.layout === "media-shift" && subStep === 0);
  populateTileSlots(slide, pairIndex, shouldShow);

  if (slide.layout === "theory") {
    rigTilesContainer.classList.remove("split-mode");
    rigTilesContainer.classList.add("theory-mode");
  } else {
    rigTilesContainer.classList.remove("theory-mode");
    rigTilesContainer.classList.add("split-mode");
  }

  if (slide.layout !== "theory") {
    const lbl =
      (pairFirstTile && pairFirstTile.crtLabel) || slide.crtLabel || "";
    if (mainCrtLabel) mainCrtLabel.textContent = lbl;
    syncVideoSource(mainCrtVideo, slide.videoSrc);
  }
  fitAllFormulaNodes();
  updateHudTelemetry();
}

function applyStaticLayoutPositions(slide, subStep) {
  const G = gsap();
  if (slide.layout === "title") {
    rigTitle.classList.remove("hidden-rig");
    rigWorkStage.classList.add("hidden-rig");
    G.set(titleLeftWall, { x: 0, autoAlpha: 1 });
    G.set(titleCrtRig, { y: 0, rotationX: 0, autoAlpha: 1 });
    return;
  }
  rigTitle.classList.add("hidden-rig");
  rigWorkStage.classList.remove("hidden-rig");
  G.set(rigTopFrame, { y: 0, autoAlpha: 1 });
  tileSlots.forEach((s) => {
    G.set(s.card, { x: 0, z: 0, rotationX: 0, rotationY: 0, opacity: 1 });
    G.set(s.arm, { scaleX: 1, x: 0, opacity: 1 });
    G.set([s.code, s.title, s.text], { y: 0, opacity: 1 });
  });

  if (slide.layout === "media-shift") {
    G.set(rigTheoryFormula, { autoAlpha: 0 });
    if (subStep === 0) {
      G.set(rigTilesContainer, { autoAlpha: 0 });
      G.set([tileSlots[0].assembly, tileSlots[1].assembly], { autoAlpha: 0 });
      G.set(rigSideFormula, { autoAlpha: 0 });
      G.set(rigMainCrt, {
        x: CRT_HERO.x,
        y: CRT_HERO.y,
        width: CRT_HERO.width,
        height: CRT_HERO.height,
        z: 0,
        rotationX: 0,
        autoAlpha: 1,
      });
      if (mainCrtGantry) G.set(mainCrtGantry, { autoAlpha: 1, y: 0 });
      if (mainCrtArm) G.set(mainCrtArm, { autoAlpha: 0, x: 48 });
    } else {
      G.set(rigTilesContainer, { autoAlpha: 1 });
      G.set([tileSlots[0].assembly, tileSlots[1].assembly], {
        x: 0,
        y: 0,
        z: 0,
        rotationX: 0,
        rotationY: 0,
        autoAlpha: 1,
      });
      G.set(rigSideFormula, { x: 0, y: 0, z: 0, rotationY: 0, autoAlpha: 1 });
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
    }
  } else if (slide.layout === "theory") {
    G.set(rigTheoryFormula, { x: 0, y: 0, z: 0, rotationX: 0, autoAlpha: 1 });
    G.set(rigTilesContainer, { autoAlpha: 1 });
    G.set([tileSlots[0].assembly, tileSlots[1].assembly], {
      x: 0,
      y: 0,
      z: 0,
      rotationX: 0,
      rotationY: 0,
      autoAlpha: 1,
    });
    G.set(rigSideFormula, { autoAlpha: 0 });
    G.set(rigMainCrt, { autoAlpha: 0 });
  } else {
    G.set(rigTheoryFormula, { autoAlpha: 0 });
    G.set(rigTilesContainer, { autoAlpha: 1 });
    G.set([tileSlots[0].assembly, tileSlots[1].assembly], {
      x: 0,
      y: 0,
      z: 0,
      rotationX: 0,
      rotationY: 0,
      autoAlpha: 1,
    });
    G.set(rigSideFormula, { x: 0, y: 0, z: 0, rotationY: 0, autoAlpha: 1 });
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
  }
  fitAllFormulaNodes();
}

/* === ZERO-JITTER IDLE (ТОЛЬКО ПОДВЕСНОЙ ТИТУЛЬНЫЙ ЭЛТ, ТЕКСТ НЕПОДВИЖЕН) === */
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

  // Качаем ТОЛЬКО подвесной монитор на титульном слайде — все текстовые плиты и формулы стоят монолитно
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

/* === КАСКАД ВНИМАНИЯ ВНУТРИ ПЛИТЫ ТЕЗИСА === */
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

/* === АНИМАЦИЯ ЛУЧА ЭЛТ И СМЕНЫ ПАРЫ ПЛИТ === */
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

function animateTilePairSwap(slide, newPairIndex, newSubStep) {
  const G = gsap();
  if (!G) return;
  state.isAnimating = true;
  state.subStep = newSubStep;
  pauseServoFloat();

  const pf = (slide.tiles || [])[newPairIndex * 2];
  const nextSim = (pf && pf.simType) || slide.simType || state.activeSimType;
  const nextLbl = (pf && pf.crtLabel) || slide.crtLabel || "";

  if (
    slide.layout !== "theory" &&
    (nextSim !== state.activeSimType || (pf && pf.crtLabel))
  ) {
    animateCrtBeamSwitch(mainCrtInner, mainCrtBeam, () => {
      state.activeSimType = nextSim;
      if (nextLbl && mainCrtLabel) mainCrtLabel.textContent = nextLbl;
      updateHudTelemetry();
    });
  } else {
    updateHudTelemetry();
  }

  const tl = G.timeline({
    onComplete: () => {
      state.isAnimating = false;
      startIdleServoFloat();
    },
  });

  // 1. ГИДРАВЛИЧЕСКИЙ ОТВОД НАЗАД (Сжатие поршня)
  tileSlots.forEach((slot, idx) => {
    const rm = slide.layout === "theory" && idx === 1;
    const dir = rm ? 1 : -1;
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

  // 2. СМЕНА КОНТЕНТА
  tl.add(() => {
    populateTileSlots(slide, newPairIndex, true);
    tileSlots.forEach((slot, idx) => {
      const rm = slide.layout === "theory" && idx === 1;
      const dir = rm ? 1 : -1;
      G.set(slot.card, {
        rotationY: -28 * dir,
        z: -140,
        x: 78 * dir,
        opacity: 0,
      });
      G.set(slot.arm, { scaleX: 0.58, x: 28 * dir, opacity: 0.35 });
    });
  });

  // 3. ТОЧНАЯ ПОСАДКА В ПАЗ + МИКРО-КАСКАД ТЕКСТА
  tileSlots.forEach((slot, idx) => {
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

function animateMediaShiftStep(slide, toShifted) {
  const G = gsap();
  if (!G) return;
  state.isAnimating = true;
  state.subStep = toShifted ? 1 : 0;
  pauseServoFloat();
  updateHudTelemetry();

  const tl = G.timeline({
    onComplete: () => {
      state.isAnimating = false;
      fitAllFormulaNodes();
      startIdleServoFloat();
    },
  });

  if (toShifted) {
    populateTileSlots(slide, 0, true);
    rigTilesContainer.classList.remove("theory-mode");
    rigTilesContainer.classList.add("split-mode");
    G.set(rigTilesContainer, { autoAlpha: 1 });
    G.set([tileSlots[0].assembly, tileSlots[1].assembly], {
      x: -720,
      y: 0,
      z: -140,
      rotationY: -28,
      autoAlpha: 0,
    });
    G.set([tileSlots[0].card, tileSlots[1].card], {
      x: 0,
      z: 0,
      rotationX: 0,
      rotationY: 0,
      opacity: 1,
    });
    G.set([tileSlots[0].arm, tileSlots[1].arm], {
      scaleX: 0.65,
      x: -24,
      opacity: 1,
    });
    G.set(rigSideFormula, {
      x: 560,
      y: 0,
      z: -120,
      rotationY: 24,
      autoAlpha: 0,
    });
    fitAllFormulaNodes();

    tl.to(
      rigMainCrt,
      {
        duration: 0.56,
        x: CRT_SIDE.x,
        y: CRT_SIDE.y,
        width: CRT_SIDE.width,
        height: CRT_SIDE.height,
        ease: "expo.inOut",
      },
      0,
    );
    if (mainCrtGantry)
      tl.to(
        mainCrtGantry,
        { duration: 0.25, autoAlpha: 0, y: -65, ease: "power2.in" },
        0,
      );
    if (mainCrtArm) {
      G.set(mainCrtArm, { x: 48, autoAlpha: 0 });
      tl.to(
        mainCrtArm,
        { duration: 0.38, autoAlpha: 1, x: 0, ease: "expo.out" },
        0.18,
      );
    }
    tl.to(
      rigSideFormula,
      {
        duration: 0.44,
        x: 0,
        z: 0,
        rotationY: 0,
        autoAlpha: 1,
        ease: "expo.out",
        onStart: () => pulseFormulaScanBeam(sideScanBeam),
      },
      0.14,
    );
    tileSlots.forEach((slot, idx) => {
      tl.to(
        slot.assembly,
        {
          duration: 0.46,
          x: 0,
          z: 0,
          rotationY: 0,
          autoAlpha: 1,
          ease: "expo.out",
          onStart: () => animateTileInnerCascade(slot, 0.06),
        },
        0.18 + idx * 0.06,
      );
      tl.to(
        slot.arm,
        { duration: 0.42, scaleX: 1, x: 0, ease: "expo.out" },
        0.18 + idx * 0.06,
      );
    });
  } else {
    tileSlots.forEach((slot, idx) => {
      tl.to(
        slot.assembly,
        {
          duration: 0.32,
          x: -720,
          z: -140,
          rotationY: -28,
          autoAlpha: 0,
          ease: "power2.in",
        },
        idx * 0.04,
      );
    });
    tl.to(
      rigSideFormula,
      {
        duration: 0.3,
        x: 560,
        z: -120,
        rotationY: 24,
        autoAlpha: 0,
        ease: "power2.in",
      },
      0.02,
    );
    tl.to(
      rigMainCrt,
      {
        duration: 0.56,
        x: CRT_HERO.x,
        y: CRT_HERO.y,
        width: CRT_HERO.width,
        height: CRT_HERO.height,
        ease: "expo.inOut",
      },
      0.1,
    );
    if (mainCrtArm)
      tl.to(
        mainCrtArm,
        { duration: 0.24, autoAlpha: 0, x: 48, ease: "power2.in" },
        0.04,
      );
    if (mainCrtGantry)
      tl.to(
        mainCrtGantry,
        { duration: 0.36, autoAlpha: 1, y: 0, ease: "expo.out" },
        0.2,
      );
    tl.add(() => {
      G.set(rigTilesContainer, { autoAlpha: 0 });
      G.set([tileSlots[0].assembly, tileSlots[1].assembly], { autoAlpha: 0 });
      G.set(rigSideFormula, { autoAlpha: 0 });
    });
  }
}

/* === ПЕРЕХОД МЕЖДУ СЛАЙДАМИ (ТОЧНАЯ ПРОМЫШЛЕННАЯ ХОРЕОГРАФИЯ) === */
function goToSlide(idx, subStep = 0, immediate = false) {
  if (state.isAnimating && !immediate) return;
  const target = slidesData[idx];
  if (!target) return;
  const prev = slidesData[state.slideIndex];
  const prevSub = state.subStep;
  state.slideIndex = idx;
  state.subStep = subStep;
  updateTerminalActiveCard();

  if (immediate || !gsap() || !prev) {
    populateSlideContent(target, subStep);
    applyStaticLayoutPositions(target, subStep);
    startIdleServoFloat();
    return;
  }

  const G = gsap();
  state.isAnimating = true;
  pauseServoFloat();
  const tl = G.timeline({
    onComplete: () => {
      state.isAnimating = false;
      fitAllFormulaNodes();
      startIdleServoFloat();
    },
  });

  // === ЧАСТЬ 1: ВЫХОД ПРЕДЫДУЩЕГО СЛАЙДА ===
  if (prev.layout === "title") {
    animateCrtBeamSwitch(titleCrtInner, titleCrtBeam);
    tl.to(titleLeftWall, { duration: 0.36, x: -840, ease: "power2.in" }, 0);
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
  } else {
    tl.to(
      rigTopFrame,
      { duration: 0.28, y: -160, autoAlpha: 0, ease: "power2.in" },
      0,
    );
    if (prev.layout === "theory") {
      tl.to(
        rigTheoryFormula,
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
      tl.to(
        tileSlots[0].assembly,
        {
          duration: 0.32,
          x: -760,
          z: -140,
          rotationY: -26,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.05,
      );
      tl.to(
        tileSlots[1].assembly,
        {
          duration: 0.32,
          x: 760,
          z: -140,
          rotationY: 26,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.08,
      );
    } else if (prev.layout === "media-shift" && prevSub === 0) {
      animateCrtBeamSwitch(mainCrtInner, mainCrtBeam);
      tl.to(
        rigMainCrt,
        {
          duration: 0.34,
          y: CRT_HERO.y - 620,
          z: -160,
          rotationX: 8,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.03,
      );
    } else {
      animateCrtBeamSwitch(mainCrtInner, mainCrtBeam);
      tileSlots.forEach((slot, i) => {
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
          x: CRT_SIDE.x + 720,
          z: -140,
          autoAlpha: 0,
          ease: "power2.in",
        },
        0.08,
      );
    }
  }

  // === СМЕНА ДАННЫХ В DOM ===
  tl.add(() => {
    populateSlideContent(target, subStep);
    applyStaticLayoutPositions(target, subStep);
    if (target.layout === "title") {
      G.set(titleLeftWall, { x: -840, autoAlpha: 1 });
      G.set(titleCrtRig, { y: -640, rotationX: 8, autoAlpha: 0 });
    } else {
      G.set(rigTopFrame, { y: -160, autoAlpha: 0 });
      if (target.layout === "theory") {
        G.set(rigTheoryFormula, {
          y: -340,
          z: -140,
          rotationX: 10,
          autoAlpha: 0,
        });
        if (theoryLeftArm && theoryRightArm) {
          G.set([theoryLeftArm, theoryRightArm], { y: -28 });
        }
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
      } else if (target.layout === "media-shift" && subStep === 0) {
        G.set(rigTilesContainer, { autoAlpha: 0 });
        G.set([tileSlots[0].assembly, tileSlots[1].assembly], { autoAlpha: 0 });
        G.set(rigSideFormula, { autoAlpha: 0 });
        G.set(rigMainCrt, {
          x: CRT_HERO.x,
          y: CRT_HERO.y - 620,
          width: CRT_HERO.width,
          height: CRT_HERO.height,
          z: -160,
          rotationX: 8,
          autoAlpha: 0,
        });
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
          x: CRT_SIDE.x + 720,
          y: CRT_SIDE.y,
          width: CRT_SIDE.width,
          height: CRT_SIDE.height,
          z: -140,
          autoAlpha: 0,
        });
      }
    }
  });

  // === ЧАСТЬ 2: ВХОД И ФИКСАЦИЯ НОВОГО СЛАЙДА ===
  if (target.layout === "title") {
    tl.to(titleLeftWall, {
      duration: 0.46,
      x: 0,
      autoAlpha: 1,
      ease: "expo.out",
    });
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
  } else {
    tl.to(rigTopFrame, {
      duration: 0.38,
      y: 0,
      autoAlpha: 1,
      ease: "expo.out",
    });
    if (target.layout === "theory") {
      tl.to(
        rigTheoryFormula,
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
      tileSlots.forEach((slot, i) => {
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
    } else if (target.layout === "media-shift" && subStep === 0) {
      tl.to(
        rigMainCrt,
        {
          duration: 0.48,
          x: CRT_HERO.x,
          y: CRT_HERO.y,
          z: 0,
          rotationX: 0,
          autoAlpha: 1,
          ease: "expo.out",
          onStart: () => animateCrtBeamSwitch(mainCrtInner, mainCrtBeam),
        },
        "-=0.28",
      );
    } else {
      tileSlots.forEach((slot, i) => {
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
      if (sideFormulaArm) {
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
          x: CRT_SIDE.x,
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
    if (cur.layout === "media-shift" && state.subStep === 0)
      animateMediaShiftStep(cur, true);
    else animateTilePairSwap(cur, getPairIndexForSubStep(cur, ns), ns);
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
    if (cur.layout === "media-shift" && ps === 0)
      animateMediaShiftStep(cur, false);
    else animateTilePairSwap(cur, getPairIndexForSubStep(cur, ps), ps);
    return;
  }
  if (state.slideIndex > 0) {
    const pi = state.slideIndex - 1;
    const prev = slidesData[pi];
    goToSlide(pi, getSlideTotalSubSteps(prev) - 1);
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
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

  // Кнопки тактического HUD-бара
  hudBtnPrev?.addEventListener("click", stepPrev);
  hudBtnNext?.addEventListener("click", stepNext);
  hudBtnMap?.addEventListener("click", () => toggleSlideMap());
  hudBtnFs?.addEventListener("click", toggleFullscreen);

  // Клик по светодиодным индикаторам подшагов (быстрый переход внутри слайда)
  hudSubstepLeds?.addEventListener("click", (e) => {
    const pip = e.target.closest(".hud-led-pip");
    if (!pip || state.isAnimating) return;
    const targetSub = parseInt(pip.getAttribute("data-substep"), 10);
    if (Number.isNaN(targetSub) || targetSub === state.subStep) return;
    const cur = slidesData[state.slideIndex];
    if (!cur) return;
    if (
      cur.layout === "media-shift" &&
      (targetSub === 0 || state.subStep === 0)
    ) {
      if (targetSub === 0) animateMediaShiftStep(cur, false);
      else goToSlide(state.slideIndex, targetSub, false);
    } else {
      animateTilePairSwap(
        cur,
        getPairIndexForSubStep(cur, targetSub),
        targetSub,
      );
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
    card.innerHTML = `
      <div class="terminal-card-id">
        <span>SECTOR 0${idx + 1} // LAYOUT: ${slide.layout.toUpperCase()}</span>
        <span>BG: ${(slide.bgTheme || "chamber").toUpperCase()} // ${sc} STEP(S)</span>
      </div>
      <div class="terminal-card-title">${slide.layout === "title" ? (slide.titleLines || []).join(" ") : slide.title}</div>`;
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

/* === VIDEO MANAGEMENT === */
function initVideoManagement() {
  const wire = (inner, vid) => {
    if (!inner || !vid) return;
    const show = () => {
      if (vid.getAttribute("src") && vid.videoWidth > 0 && !vid.error) {
        inner.classList.add("video-active");
        vid.classList.add("is-playing");
      }
    };
    const hide = () => {
      inner.classList.remove("video-active");
      vid.classList.remove("is-playing");
    };
    vid.addEventListener("loadeddata", show);
    vid.addEventListener("playing", show);
    vid.addEventListener("error", hide);
    vid.addEventListener("emptied", hide);
    vid.addEventListener("abort", hide);
  };
  wire(mainCrtInner, mainCrtVideo);
  wire(titleCrtInner, titleCrtVideo);
}

/* === PRELOADER === */
function runPreloader(onReady) {
  const pre = $("preloader");
  const bar = $("preloader-bar");
  const pct = $("preloader-percent");
  const stl = $("preloader-status-line");
  let done = false;
  let prog = 0;

  const setP = (v) => {
    prog = Math.min(100, Math.max(prog, v));
    if (bar) bar.style.width = `${prog}%`;
    if (pct) pct.textContent = `${String(Math.round(prog)).padStart(3, "0")}%`;
  };

  const finish = () => {
    if (done) return;
    done = true;
    setP(100);
    fitAllFormulaNodes();
    if (stl)
      stl.textContent =
        "[OK] CHAMBER 09 READY. INITIATING PRESENTATION SEQUENCE.";
    setTimeout(() => {
      if (pre) pre.classList.add("loaded");
      if (onReady) onReady();
    }, 260);
  };

  const ticker = setInterval(() => {
    if (prog < 90) setP(prog + 24);
    else clearInterval(ticker);
  }, 80);

  const fp = document.fonts?.ready || Promise.resolve();
  fp.then(() => setTimeout(finish, 320));
  setTimeout(finish, 3200);
}

/* === BOOT === */
export function bootApertureEngine() {
  fitStageToScreen();
  bakeConcreteNoise();
  buildTerminalMap();
  initNavigation();
  initVideoManagement();
  startRenderLoops();
  goToSlide(0, 0, true);
  runPreloader();
}
