import "./style.css";
import "katex/dist/katex.min.css";
import katex from "katex";
import { gsap } from "gsap";
import { bootApertureEngine } from "./engine/index.js";

// Глобальные ссылки для совместимости движка
window.katex = katex;
window.gsap = gsap;

bootApertureEngine();
