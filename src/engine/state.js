export const state = {
  slideIndex: 0,
  subStep: 0,
  isAnimating: false,
  isMapOpen: false,
  currentLayout: "title",
  activeBgTheme: "chamber",
  activeSimType: "portal-cube",
  servoFloatTweens: [],
  // v3: режим содержимого ЭЛТ (sim | video | image | diagram | intro | loading)
  mainFeed: "sim",
  titleFeed: "sim",
  // v3: таймер авто-цепочки fade-демо
  autoChainTimer: null,
};
