// Разметка текста: **жирный**, *курсив*, \n — перенос строки.
// Шаг (steps[]) = одно состояние слайда: своё медиа + подпись/плиты + опц. формула.
export const SLIDES_DATA = [
  /* 1. ТИТУЛ */
  {
    id: "chamber-01-intro",
    layout: "title",
    bgTheme: "chamber",
    chamberCode: "CHAMBER 01 // TOPOLOGICAL GRAVITY INITIATIVE",
    titleLines: ["ПОРТАЛЫ.", "ЧЕРВОТОЧИНЫ.", "ГРАВИТАЦИЯ."],
    subtitle: "ТОПОЛОГИЧЕСКОЕ ИСКАЖЕНИЕ ПОЛЯ И ЗАКОН СОХРАНЕНИЯ ЭНЕРГИИ",
    activeIcons: [0, 1, 2, 5],
    steps: [
      {
        video: "/media/CubeRender.webm",
        sim: "portal-cube",
        label: "LOCAL SIMULATION // PORTAL GRAVITY DISTORTION [60Hz]",
      },
    ],
  },

  /* 2. КРЮЧОК */
  {
    id: "chamber-02-hook",
    layout: "cinema",
    bgTheme: "portal-conduit",
    sectorTag: "TEST MODULE 02 // VALVE GAMEPLAY VS FIELD TELEPORTATION",
    title: "МЕХАНИКА ИГРЫ PORTAL И ПОСТАНОВКА ВОПРОСА",
    activeIcons: [0, 1, 4],
    steps: [
      {
        video: "/media/2026-11-20%2016-16-33.webm",
        label: "GAMEPLAY // PUZZLE MECHANICS",
        caption: "Игра Portal 2 от Valve.",
      },
      {
        video: "/media/2026-11-20%2016-19-15.webm",
        label: "GAMEPLAY // PERPETUAL FALL PARADOX",
        caption:
          "При расположении порталов на разных высотах получается вечный двигатель.",
      },
      {
        sim: "magnet-portal",
        label: "MAGNETIC TEST // CROSS-PORTAL ATTRACTION",
        caption:
          "Должен ли притягивать магнит по одну сторону портала металлический предмет по другую?",
      },
    ],
  },

  /* 3. ДИСКЛЕЙМЕР 1/2 */
  {
    id: "chamber-03-disclaimer-axioms",
    layout: "disclaimer",
    bgTheme: "chamber",
    sectorTag: "TEST MODULE 03 // MODEL AXIOMS & SCIENTIFIC DISCLAIMER",
    title: "АКСИОМАТИКА МОДЕЛИ И ФИЗИЧЕСКИЙ ДИСКЛЕЙМЕР",
    activeIcons: [2, 3, 5, 6],
    steps: [
      {
        col1Title: "АКСИОМЫ НАШЕЙ МОДЕЛИ",
        col1Text:
          "Настоящие червоточины требуют Общей теории относительности, экзотической материи и искривления времени. Мы сознательно отбрасываем ОТО, считаем портал идеальной двумерной склейкой нулевой толщины без собственной массы и смотрим только на один вопрос: как изменится обычная ньютоновская гравитация, если она будет подчиняться этой новой топологии.",
      },
    ],
  },

  /* 4. ДИСКЛЕЙМЕР 2/2 */
  {
    id: "chamber-04-disclaimer-why",
    layout: "disclaimer",
    bgTheme: "chamber",
    sectorTag: "TEST MODULE 04 // WHY LISTEN & SIMULATION CREDITS",
    title: "ЗАЧЕМ СЛУШАТЬ И КОМУ ПРИНАДЛЕЖАТ СИМУЛЯЦИИ",
    activeIcons: [2, 3, 5, 6],
    steps: [
      {
        col1Title: "ЕСЛИ НАУЧНАЯ ФАНТАСТИКА, ЗАЧЕМ СЛУШАТЬ?",
        col1Text:
          "Дальнейшее рассуждение будет происходить исключительно с физически нереальными порталами, однако своей работой мы испытали уже существующие законы физики в физически нереальных ситуациях.",
        col2Title: "КОМУ ПРИНАДЛЕЖАТ СИМУЛЯЦИИ",
        col2Text: "Все симуляции принадлежат каналу Optozorax.",
        credit: "",
      },
    ],
  },

  /* 5. ОПРЕДЕЛЕНИЕ */
  {
    id: "chamber-05-definition",
    layout: "split",
    bgTheme: "wormhole-core",
    sectorTag: "TEST MODULE 05 // HIGHER-DIMENSIONAL SPACE CONTINUITY",
    title: "ТОПОЛОГИЧЕСКОЕ ОПРЕДЕЛЕНИЕ И СКЛЕЙКА ПРОСТРАНСТВА",
    activeIcons: [1, 2, 5],
    steps: [
      {
        video:
          "/media/How%202D%20portals%20use%203D%20space%20to%20bend%20space.webm",
        label: "TOPOLOGY VIEW // 2D MANIFOLD GLUING IN 3D",
        tiles: [
          {
            code: "PANEL 05-A",
            title: "ПРИНЦИП ЧЕРВОТОЧИН",
            text: "Наши порталы — как червоточины: они искажают пространство так, что это искривление **выглядит** как телепортация.",
          },
          {
            code: "PANEL 05-B",
            title: "ПРОДОЛЖЕНИЕ ПРОСТРАНСТВА В 3D И 4D",
            text: "Само продолжение пространства происходит в **высшем измерении**.\n2D → телепортацию видно в 3D\n3D → телепортацию видно в 4D",
          },
        ],
      },
    ],
  },

  /* 6. ПЕРВОЕ ДЕМО */
  {
    id: "chamber-06-fade-demo",
    layout: "fade-chain",
    bgTheme: "portal-conduit",
    sectorTag: "TEST MODULE 06 // NAIVE VS TOPOLOGICAL GRAVITY",
    title: "ПЕРВОЕ ДЕМОНСТРИРОВАНИЕ ИСКАЖЕНИЯ ГРАВИТАЦИИ",
    activeIcons: [0, 1, 5],
    autoChain: false,
    steps: [
      {
        video: "/media/2026-11-20%2016-19-15.webm",
        label: "3D GAMEPLAY // INFINITE FALL",
        caption:
          "Старая модель: кубик бесконечно набирает кинетическую энергию — закон сохранения энергии нарушен.",
      },
      {
        video: "/media/Infinitely%20Falling%20Cube.webm",
        label: "2D TELEMETRY // NAIVE FIELD LINES",
        caption:
          "Причина: силовые линии гравитации направлены вниз в любой точке пространства.",
      },
      {
        video: "/media/BentGrav%20Cube%20between.webm",
        label: "2D TELEMETRY // TOPOLOGICAL FIELD",
        caption:
          "Наша модель: кубик между вертикальными порталами не разгоняется бесконечно — он **левитирует**.",
      },
    ],
  },

  /* 7. НЬЮТОН + ПРОБЛЕМА РАССТОЯНИЯ (схема на весь экран) */
  {
    id: "chamber-07-newton-topology",
    layout: "cinema",
    bgTheme: "gravity-funnel",
    sectorTag: "TEST MODULE 07 // NEWTONIAN FIELD & DISTANCE PROBLEM",
    title: "ЗАКОН НЬЮТОНА И ПРОБЛЕМА РАССТОЯНИЯ",
    activeIcons: [0, 2, 5],
    steps: [
      {
        diagram: "masses",
        label: "SCHEMATIC // TWO MASSES, DISTANCE r, PORTAL CONFIGS",
        caption:
          "Тут найти g по закону Ньютона невозможно. Причина: в пространстве с нетривиальной топологией непонятно, как находить расстояние между телами.",
      },
    ],
  },

  /* 8. ПОТЕНЦИАЛ + ПУАССОН */
  {
    id: "chamber-08-poisson",
    layout: "theory",
    bgTheme: "gravity-funnel",
    sectorTag: "TEST MODULE 08 // POTENTIAL & POISSON EQUATION",
    title: "ОТ ЗАКОНА НЬЮТОНА К ПОТЕНЦИАЛУ И УРАВНЕНИЮ ПУАССОНА",
    activeIcons: [0, 2, 5, 6],
    steps: [
      {
        formula: {
          code: "EQUATION MONOLITH // POISSON",
          latex:
            "\\vec{g} = -\\nabla\\varphi, \\quad \\nabla^{2}\\varphi = 4\\pi G\\rho",
          caption:
            "Ускорение — минус градиент потенциала; потенциал находится через уравнение Пуассона в пространстве любой топологии.",
        },
        tiles: [
          {
            code: "PANEL 08-A",
            title: "РЕШЕНИЕ",
            text: "Находить гравитационную силу через потенциал.\nГравитационная сила равна обратному градиенту потенциала.\nЭто значит, что тело будет стремиться в направлении уменьшения своего потенциала.",
          },
          {
            code: "PANEL 08-B",
            title: "ПОИСК ПОТЕНЦИАЛА",
            text: "Сам потенциал тоже нужно найти:\nЧерез уравнение Пуассона можно найти потенциал в любой точке поля. Обычно используется в электростатике, но его формула описывает решение и для гравитационного поля.",
          },
        ],
      },
    ],
  },

  /* 9. ЗСЭ */
  {
    id: "chamber-09-conservation",
    layout: "split",
    bgTheme: "gravity-funnel",
    sectorTag: "TEST MODULE 09 // ENERGY CONSERVATION & FIELD REDISTRIBUTION",
    title: "АВТОМАТИЧЕСКОЕ СОБЛЮДЕНИЕ ЗСЭ И ПЕРЕРАСПРЕДЕЛЕНИЕ ПОЛЯ",
    activeIcons: [0, 1, 5, 6],
    steps: [
      {
        video:
          "/media/Paradox%20Infinite%20Gravity%20near%20portal%20edges.webm",
        label: "FIELD TELEMETRY // EDGE GRADIENT",
        formula: {
          code: "CONSERVATION MODULE // CLOSED LOOP",
          latex: "\\oint_{C} \\vec{g}\\cdot d\\vec{l} = 0",
          caption:
            "Работа поля по любому замкнутому контуру, даже через портал, равна нулю.",
        },
        tiles: [
          {
            code: "PANEL 09-A",
            title: "ЗСЭ ВЫПОЛНЯЕТСЯ АВТОМАТИЧЕСКИ",
            text: "Раз у поля есть **однозначный** скалярный потенциал φ, закон сохранения энергии выполняется автоматически: работа по **любому замкнутому** контуру, даже через портал, **равна нулю**, поэтому вечный двигатель невозможен.",
          },
          {
            code: "PANEL 09-B",
            title: "ПЛОСКИЙ 2D-МИР И ПЕРЕРАСПРЕДЕЛЕНИЕ ПОЛЯ",
            text: "Все расчёты и демонстрации происходят в **плоском 2D** мире, однако физическая суть от **объёмного 3D** мира не отличается.",
          },
        ],
      },
    ],
  },

  /* 10. МКЭ (упрощённый лейаут: картинка + пояснение) */
  {
    id: "chamber-10-fem",
    layout: "cinema",
    bgTheme: "chamber",
    sectorTag: "TEST MODULE 10 // FINITE ELEMENT METHOD & COLOR MAPPING",
    title: "МЕТОД КОНЕЧНЫХ ЭЛЕМЕНТОВ И КАРТА НАПРЯЖЁННОСТИ ПОЛЯ",
    activeIcons: [2, 4, 5, 7],
    steps: [
      {
        image: "/media/фото8.png",
        sim: "gravity-flux",
        label: "FEM SOLVER // GRAVITY FIELD INTENSITY MAP",
        caption:
          "Математическая и программная части опущены в этой презентации. Но если кратко — был использован метод конечных элементов для расчёта потенциала в каждой точке пространства.",
      },
    ],
  },

  /* 11. НАБОР 1 */
  {
    id: "chamber-11-exp1",
    layout: "cinema",
    bgTheme: "portal-conduit",
    sectorTag: "TEST MODULE 11 // EXPERIMENT SET 1: VERTICAL PORTALS & CUBE",
    title: "ПЕРВЫЙ НАБОР: ДВА ПОРТАЛА ОДИН НАД ДРУГИМ, ПРОСТОЙ КУБИК",
    activeIcons: [0, 1, 5, 7],
    steps: [
      {
        intro: true,
        setIndex: 1,
        setTitle: "ДВА ПОРТАЛА ОДИН НАД ДРУГИМ. ПРОСТОЙ КУБИК.",
        caption: "Не меняем расположение порталов — двигаем только объект.",
      },
      {
        video: "/media/BentGrav%20Cube%20pushed%20out.webm",
        label: "EXP 01-A // REPULSION FROM LOWER PORTAL",
        caption:
          "Кубик над нижним порталом: его начинает **выталкивать** от нижнего портала.",
      },
      {
        video: "/media/BentGrav%20Cube%20sucked%20up.webm",
        label: "EXP 01-B // SUCTION INTO UPPER PORTAL",
        caption:
          "Кубик под верхним порталом: его начинает **засасывать** в верхний портал.",
      },
      {
        video: "/media/BentGrav%20Cube%20between.webm",
        label: "EXP 01-C // UNSTABLE MIDPOINT",
        caption:
          "Ровно между порталами: сперва падает, потом поднимается — и всё равно выталкивается.",
      },
      {
        video: "/media/BentGrav%20Cubes%20sucked%20to%20portals.webm",
        label: "EXP 01-D // LATERAL FIELD ANOMALIES",
        caption:
          "Сбоку от порталов: тела выше середины расстояния *притягивает*, ниже этой середины — *отталкивает*.",
      },
      {
        video: "/media/BentGrav%20Portal%20pendulum.webm",
        label: "EXP 01-E // PORTAL PENDULUM DOWN",
        caption:
          "Портальный маятник: кубик действительно падает вниз, но если интегрировать изменение импульса, то он будет равен нулю.",
      },
      {
        video: "/media/BentGrav%20Portal%20pendulum%20upwards.webm",
        label: "EXP 01-F // PORTAL PENDULUM UP",
        caption:
          "Интересный феномен: тело бы двигалось вверх без воздействия каких-либо внешних сил, кроме гравитационной.",
      },
    ],
  },

  /* 12. НАБОР 2 */
  {
    id: "chamber-12-exp2",
    layout: "cinema",
    bgTheme: "wormhole-core",
    sectorTag: "TEST MODULE 13 // EXPERIMENT SET 2: MASS GRID & FLUIDS",
    title: "ВТОРОЙ НАБОР: СЕТКА МАСС, ЖИДКОСТЬ И СДВИГИ ПОРТАЛОВ",
    activeIcons: [0, 3, 5, 7],
    steps: [
      {
        intro: true,
        setIndex: 2,
        setTitle: "ДВА ПОРТАЛА, БОЛЕЕ СЛОЖНЫЕ ОБЪЕКТЫ.",
        caption: "Используем более сложные объекты, двигаем порталы.",
      },
      {
        video: "/media/BentGrav%20a%20lot%20of%20particles.webm",
        label: "EXP 02-A // MASS GRID TRAJECTORIES",
        caption:
          "За этим также приятно смотреть, как на гонку капель, стекающих с окна.",
      },
      {
        video: "/media/Extra%20FluidSim%20with%20BentGrav.webm",
        label: "EXP 02-B // MULTI-PHASE FLUID SIM",
        caption:
          "Симуляция жидкости дала идею: выставить для продажи портальные лава-лампы.",
      },
      {
        video:
          "/media/Bending%20Gravity%20with%20different%20portal%20positions%20left%20right.webm",
        label: "EXP 02-C // HORIZONTAL SHIFT",
        caption:
          "Сдвиг порталов влево-вправо: поле немного деформируется, но характер искажения сохраняется.",
      },
      {
        video:
          "/media/Bending%20Gravity%20with%20different%20portal%20positions%20up%20down.webm",
        label: "EXP 02-D // VERTICAL SHIFT",
        caption:
          "Разность высот усиливает или ослабляет искажение — вплоть до привычной гравитации вниз.",
      },
    ],
  },

  /* 13. ПОРТАЛЬНЫЙ ЛИФТ (2 плиты + формула + видео справа снизу) */
  {
    id: "chamber-13-elevator",
    layout: "split",
    bgTheme: "wormhole-core",
    sectorTag: "TEST MODULE 14 // EXPERIMENT SET 2: BSUIR PORTAL ELEVATOR",
    title: "ПОРТАЛЬНЫЙ ЛИФТ БГУИР",
    activeIcons: [0, 3, 5, 7],
    steps: [
      {
        video:
          "/media/Bending%20Gravity%20with%20different%20portal%20positions%20up%20down.webm",
        label: "EXP 02-D // GRAVITY GROWS WITH PORTAL HEIGHT",
        formula: {
          code: "PORTAL ELEVATOR // BSUIR",
          latex: "\\text{Prt\\_elvtr} + \\text{Human(stud)} = \\text{dead lol}",
          caption: "Портальный лифт в одном уравнении.",
        },
        tiles: [
          {
            code: "PANEL 14-A",
            title: "ПОРТАЛЬНЫЙ ЛИФТ",
            text: "Раньше мы предполагали, что было бы удобно иметь портал на Эверест, или хотя бы на 7-й этаж пятого корпуса БГУИР.\nОднако исходя из нашей модели это невозможно: одним шагом придётся совершить такую же работу, как если бы мы поднялись на 20 метров пешком.",
          },
          {
            code: "PANEL 14-B",
            title: "А СПУСТИТЬСЯ МОЖНО БУДЕТ?",
            text: "Увы, но такая же логика работает и в другую сторону: при прохождении через верхний портал гравитация совершит над вами такую работу, как если бы вы просто свалились с лестничной площадки.",
          },
        ],
      },
    ],
  },

  /* 14. НАБОР 3 */
  {
    id: "chamber-14-exp3",
    layout: "cinema",
    bgTheme: "portal-conduit",
    sectorTag: "TEST MODULE 15 // EXPERIMENT SET 3: INCLINES & INVERSION",
    title: "ТРЕТИЙ НАБОР: НАКЛОННАЯ ПЛОСКОСТЬ И ВЫВЕРНУТЫЕ ПОРТАЛЫ",
    activeIcons: [1, 2, 5, 6],
    steps: [
      {
        intro: true,
        setIndex: 3,
        setTitle: "ИНЫЕ КОНФИГУРАЦИИ.",
        caption:
          "Крутим порталы! Общая Теория Относительности начинает громко плакать.",
      },
      {
        video: "/media/Ball%20rolling%20infinite.webm",
        label: "EXP 03-A // NAIVE INCLINE ACCELERATION",
        caption:
          "Наивная модель: шарик на наклонной плоскости бесконечно ускоряется, набирая энергию из ниоткуда.",
      },
      {
        video: "/media/Ball%20rolling%20BendGrav.webm",
        label: "EXP 03-B // DISTORTED INCLINE STOP",
        caption:
          "Наша модель: шарик, увы, не набирает энергию, а сила трения вовсе заставила его остановиться.",
      },
      {
        video: "/media/Extra%20Rotate%20Portal.webm",
        label: "EXP 03-C // INVERTED NORMAL TOPOLOGY",
        caption: "Я не буду это комментировать.",
      },
    ],
  },

  /* 15. БОНУС */
  {
    id: "chamber-15-bonus",
    layout: "cinema",
    bgTheme: "wormhole-core",
    sectorTag: "TEST MODULE 17 // BONUS: CURVED PORTALS & LATTICE STRAIN",
    title: "БОНУСНЫЙ ЭКСПЕРИМЕНТ: ПОРТАЛЬНОЕ ВЫТАЛКИВАНИЕ",
    activeIcons: [2, 3, 5, 7],
    steps: [
      {
        intro: true,
        setIndex: 4,
        setTitle: "БОНУС: ПОРТАЛЬНОЕ ВЫТАЛКИВАНИЕ.",
        caption: "Общая Теория Относительности на пределе...",
      },
      {
        video: "/media/Extra%20Curved%20Portals.webm",
        label: "BONUS // ATOMIC LATTICE RUPTURE",
        caption:
          "Тело выходит вдоль радиуса: межатомные связи меняют длину и **выталкивают** объект из портала.",
      },
    ],
  },

  /* 16. ЗАКЛЮЧЕНИЕ */
  {
    id: "chamber-16-conclusion",
    layout: "verdict",
    bgTheme: "gravity-funnel",
    sectorTag: "TEST MODULE 19 // FINAL CONCLUSION",
    title: "ЗАКЛЮЧЕНИЕ: КРАСОТА ИГРЫ И ТОРЖЕСТВО ЗАКОНОВ ФИЗИКИ",
    activeIcons: [0, 1, 2, 6],
    quote:
      "Если у тебя получился вечный двигатель — значит ты где-то ошибся в расчётах",
    steps: [
      {
        tiles: [
          {
            code: "PANEL 19-A",
            title: "НЕПРАВИЛЬНО — НЕ ЗНАЧИТ ПЛОХО",
            text: "Хоть гравитация в Portal 2 работает по наивной системе, игра не становится от этого плохой.",
          },
          {
            code: "PANEL 19-B",
            title: "О НАШЕМ ИССЛЕДОВАНИИ",
            text: "Этой моделью мы смогли визуализировать взаимодействие порталов и гравитации. Мы смогли соблюсти ЗСЭ. Также смогли испытать законы физики в физически нереальных системах.",
          },
        ],
      },
    ],
  },

  /* 17. СПАСИБО — копия титула (тот же layout "title", тот же ЭЛТ) */
  {
    id: "chamber-17-thanks",
    layout: "title",
    bgTheme: "chamber",
    chamberCode: "CHAMBER 01 // TEST COMPLETE",
    titleLines: ["СПАСИБО", "ЗА ВНИМАНИЕ"],
    subtitle: "ВОПРОСЫ ПРИНИМАЮТСЯ // APERTURE SCIENCE",
    credit: "СИМУЛЯЦИИ // КАНАЛ OPTOZORAX",
    activeIcons: [0, 1, 2, 5],
    steps: [
      {
        video: "/media/CubeRender.webm",
        sim: "portal-cube",
        label: "LOCAL SIMULATION // PORTAL GRAVITY DISTORTION [60Hz]",
      },
    ],
  },
];
