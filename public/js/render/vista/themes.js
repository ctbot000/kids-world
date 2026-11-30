// How each island of the Lost Kingdom (the eighth episode of Adventure Isle:
// shared/isle-kingdom.js) looks, drawn as a land in an adventure of today is
// (render/vista/): the colours of its ground, its rock and its plants, its
// sea, its sky and the haze in its air, and which trees grow there in place
// of the blocks' (blocks.js WILD_TREES). Nothing here loads three.js, so the
// renderer can ask isVista before it loads the WebGPU build.

export const VISTA_THEMES = {
  // A jungle over the old city: deep greens, warm haze, mossy stone.
  lostverdant: {
    grass: [0.24, 0.42, 0.11],
    forest: [0.17, 0.2, 0.09],
    dirt: [0.33, 0.24, 0.15],
    sand: [0.74, 0.63, 0.45],
    rock: [0.5, 0.47, 0.41],
    gravel: [0.55, 0.53, 0.47],
    snow: [0.92, 0.95, 1],
    stone: [0.52, 0.5, 0.44],
    moss: 0.85,
    sea: { deep: [0.02, 0.17, 0.22], shallow: [0.07, 0.46, 0.47], clear: 0.55 },
    haze: [0.72, 0.8, 0.7],
    hazeDensity: 0.00213,
    turbidity: 6,
    rayleigh: 1.8,
    clouds: 0.45,
    trees: { oak: 'canopy', birch: 'emergent', palm: 'palm', pine: 'canopy', snag: 'snag' },
    leaf: [[0.16, 0.36, 0.07], [0.22, 0.42, 0.09], [0.12, 0.3, 0.08]],
    grassDensity: 1.1,
    exposure: 1.0,
  },
  // A lagoon as clear as glass: white sand, palms, bright sea.
  lostlagoon: {
    grass: [0.34, 0.52, 0.16],
    forest: [0.22, 0.27, 0.12],
    dirt: [0.5, 0.42, 0.3],
    sand: [0.93, 0.87, 0.72],
    rock: [0.58, 0.53, 0.46],
    gravel: [0.85, 0.8, 0.67],
    snow: [0.92, 0.95, 1],
    stone: [0.74, 0.7, 0.62],
    moss: 0.35,
    sea: { deep: [0.01, 0.2, 0.36], shallow: [0.1, 0.78, 0.74], clear: 0.85 },
    haze: [0.78, 0.88, 0.95],
    hazeDensity: 0.00125,
    turbidity: 3,
    rayleigh: 1.4,
    clouds: 0.35,
    trees: { oak: 'canopy', birch: 'palm', palm: 'palm', pine: 'palm', snag: 'snag' },
    leaf: [[0.24, 0.46, 0.1], [0.3, 0.5, 0.12], [0.2, 0.4, 0.1]],
    grassDensity: 0.9,
    exposure: 1.0,
  },
  // A canyon of red rock, lava in its cracks, ash in its air.
  lostcanyon: {
    grass: [0.43, 0.38, 0.17],
    forest: [0.3, 0.2, 0.13],
    dirt: [0.48, 0.25, 0.13],
    sand: [0.74, 0.45, 0.25],
    rock: [0.6, 0.3, 0.17],
    gravel: [0.5, 0.34, 0.24],
    snow: [0.92, 0.95, 1],
    stone: [0.52, 0.36, 0.28],
    moss: 0,
    strata: 1,
    sea: { deep: [0.03, 0.1, 0.16], shallow: [0.12, 0.36, 0.4], clear: 0.4 },
    haze: [0.86, 0.66, 0.5],
    hazeDensity: 0.00237,
    turbidity: 9,
    rayleigh: 1.2,
    clouds: 0.25,
    trees: { oak: 'snag', birch: 'snag', palm: 'snag', pine: 'pine', snag: 'snag' },
    leaf: [[0.3, 0.3, 0.12], [0.34, 0.32, 0.14], [0.26, 0.26, 0.1]],
    grassDensity: 0.35,
    exposure: 1.0,
  },
  // The white peaks: snow, ice, dark pines, thin cold air.
  lostpeaks: {
    grass: [0.3, 0.4, 0.2],
    forest: [0.15, 0.17, 0.11],
    dirt: [0.33, 0.28, 0.22],
    sand: [0.65, 0.62, 0.55],
    rock: [0.42, 0.43, 0.45],
    gravel: [0.55, 0.55, 0.56],
    snow: [0.93, 0.96, 1.02],
    stone: [0.6, 0.62, 0.66],
    moss: 0.1,
    frost: 1,
    sea: { deep: [0.02, 0.09, 0.17], shallow: [0.1, 0.32, 0.42], clear: 0.5 },
    haze: [0.8, 0.87, 0.97],
    hazeDensity: 0.0015,
    turbidity: 2,
    rayleigh: 2.2,
    clouds: 0.5,
    trees: { oak: 'fir', birch: 'fir', palm: 'fir', pine: 'fir', snag: 'snag' },
    leaf: [[0.1, 0.22, 0.12], [0.12, 0.25, 0.13], [0.09, 0.2, 0.11]],
    grassDensity: 0.6,
    exposure: 1.0,
  },
  // The citadel on its crag: grey stone, dark pines, stormy light.
  lostcitadel: {
    grass: [0.28, 0.36, 0.15],
    forest: [0.16, 0.18, 0.1],
    dirt: [0.3, 0.25, 0.19],
    sand: [0.6, 0.56, 0.47],
    rock: [0.36, 0.35, 0.36],
    gravel: [0.46, 0.45, 0.43],
    snow: [0.92, 0.95, 1],
    stone: [0.5, 0.49, 0.5],
    moss: 0.45,
    sea: { deep: [0.02, 0.07, 0.12], shallow: [0.07, 0.24, 0.3], clear: 0.35 },
    haze: [0.6, 0.62, 0.72],
    hazeDensity: 0.00263,
    turbidity: 8,
    rayleigh: 2.6,
    clouds: 0.75,
    trees: { oak: 'pine', birch: 'pine', palm: 'pine', pine: 'pine', snag: 'snag' },
    leaf: [[0.13, 0.22, 0.1], [0.15, 0.25, 0.11], [0.11, 0.2, 0.09]],
    grassDensity: 0.8,
    exposure: 0.95,
  },
};

// Whether an island is drawn so.
export const isVista = (theme) => Object.hasOwn(VISTA_THEMES, theme);

// Its look (the first's for nonsense).
export const vistaLook = (theme) => VISTA_THEMES[theme] ?? VISTA_THEMES.lostverdant;
