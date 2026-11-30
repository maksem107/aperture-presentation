// Бесшовный loop без пережатия: двойник перекрывает «подвисание» на перемотке.
const PRE = 0.2; // за сколько секунд до конца включаем двойник
const AHEAD = 0.6; // на сколько секунд вперёд уводим оригинал под двойником
const LAT = 0.08; // оценка задержки старта play() оригинала (подстройка)

const ctrls = [];
let raf = 0;

export function attachSeamlessLoop(video) {
  if (!video || video.__seamless) return;
  video.__seamless = true;

  const twin = document.createElement("video");
  twin.className = "crt-video-twin";
  twin.muted = true;
  twin.defaultMuted = true;
  twin.playsInline = true;
  twin.preload = "auto";
  twin.loop = false;
  twin.setAttribute("muted", "");
  twin.setAttribute("playsinline", "");
  video.after(twin);

  let mode = "idle"; // idle | armed | twin | hold | release
  let armedFor = "";
  let target = 0;
  let t0 = 0;

  const hide = () => {
    twin.classList.remove("is-on");
    twin.pause();
  };
  const dropTwin = () => {
    hide();
    armedFor = "";
    twin.removeAttribute("src");
    twin.load();
    mode = "idle";
  };
  video.addEventListener("loadstart", dropTwin);
  video.addEventListener("emptied", dropTwin);

  const arm = () => {
    const src = video.currentSrc;
    if (!src) return;
    if (armedFor !== src) {
      armedFor = src;
      twin.src = src;
      twin.load();
    }
    twin.pause();
    const rewind = () => {
      try {
        twin.currentTime = 0;
      } catch (_) {}
    };
    if (twin.readyState >= 1) rewind();
    else twin.addEventListener("loadedmetadata", rewind, { once: true });
    mode = "armed";
  };

  const step = (now) => {
    const on = video.classList.contains("is-playing");
    const d = video.duration;
    if (!on || !isFinite(d) || d < 3) {
      if (mode !== "idle" || armedFor) dropTwin(); // освобождаем декодер
      return;
    }
    switch (mode) {
      case "idle":
        if (video.currentSrc && video.readyState >= 1) arm();
        break;

      case "armed":
        if (video.currentSrc !== armedFor) {
          dropTwin();
          break;
        }
        if (
          !video.paused &&
          twin.readyState >= 2 &&
          !twin.seeking &&
          d - video.currentTime < PRE
        ) {
          const cs = getComputedStyle(video);
          twin.style.zIndex = cs.zIndex === "auto" ? "" : cs.zIndex;
          twin.style.opacity = cs.opacity;
          twin.play().catch(() => {});
          twin.classList.add("is-on");
          mode = "twin";
          t0 = now;
        }
        break;

      case "twin":
        if (video.currentTime < d - 1) {
          // оригинал перешагнул петлю — уводим его вперёд под двойником
          target = Math.min(twin.currentTime + AHEAD, d - 0.5);
          video.pause();
          video.currentTime = target;
          mode = "hold";
          t0 = now;
        } else if (now - t0 > 2000) {
          hide();
          mode = "idle";
        }
        break;

      case "hold":
        if (
          (!video.seeking &&
            video.readyState >= 2 &&
            twin.currentTime >= target - LAT) ||
          now - t0 > 2500
        ) {
          video.play().catch(() => {});
          mode = "release";
          t0 = now;
        }
        break;

      case "release":
        if (
          (!video.paused && video.currentTime > target + 0.03) ||
          now - t0 > 1200
        ) {
          hide();
          mode = "idle"; // следующий цикл: arm() перемотает двойник на 0
        }
        break;
    }
  };

  ctrls.push(step);
  if (!raf) {
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      for (const f of ctrls) f(now);
    };
    raf = requestAnimationFrame(loop);
  }
}
