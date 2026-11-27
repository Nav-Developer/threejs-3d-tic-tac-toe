export interface Theme {
  id: string;
  name: string;
  bg: string; // css gradient
  sceneBg: number;
  fog: number;
  xColor: number;
  oColor: number;
  xCss: string;
  oCss: string;
  tile: number;
  base: number;
  ground: number;
  accentCss: string;
  swatchX: string;
  swatchO: string;
}

export const THEMES: Theme[] = [
  {
    id: "neon",
    name: "Neon Night",
    bg: "radial-gradient(1200px 800px at 70% 20%, #1e1b4b 0%, #0f0a2e 45%, #050510 100%)",
    sceneBg: 0x070714,
    fog: 0x070714,
    xColor: 0x22d3ee,
    oColor: 0xf472b6,
    xCss: "#22d3ee",
    oCss: "#f472b6",
    tile: 0x1e293b,
    base: 0x0f172a,
    ground: 0x0a0a1a,
    accentCss: "#22d3ee",
    swatchX: "#22d3ee",
    swatchO: "#f472b6",
  },
  {
    id: "sunset",
    name: "Sunset",
    bg: "radial-gradient(1200px 800px at 70% 20%, #7c2d12 0%, #431407 45%, #1c0a00 100%)",
    sceneBg: 0x1a0b06,
    fog: 0x1a0b06,
    xColor: 0xfb923c,
    oColor: 0xa78bfa,
    xCss: "#fb923c",
    oCss: "#a78bfa",
    tile: 0x292524,
    base: 0x1c1917,
    ground: 0x140b06,
    accentCss: "#fb923c",
    swatchX: "#fb923c",
    swatchO: "#a78bfa",
  },
  {
    id: "mint",
    name: "Mint Lab",
    bg: "radial-gradient(1200px 800px at 70% 20%, #064e3b 0%, #022c22 45%, #01110d 100%)",
    sceneBg: 0x02120e,
    fog: 0x02120e,
    xColor: 0x34d399,
    oColor: 0xfbbf24,
    xCss: "#34d399",
    oCss: "#fbbf24",
    tile: 0x134e4a,
    base: 0x042f2e,
    ground: 0x02120e,
    accentCss: "#34d399",
    swatchX: "#34d399",
    swatchO: "#fbbf24",
  },
  {
    id: "candy",
    name: "Candy Pop",
    bg: "radial-gradient(1200px 800px at 70% 20%, #831843 0%, #500724 45%, #1a0210 100%)",
    sceneBg: 0x160310,
    fog: 0x160310,
    xColor: 0xfacc15,
    oColor: 0x38bdf8,
    xCss: "#facc15",
    oCss: "#38bdf8",
    tile: 0x3b0764,
    base: 0x2e1065,
    ground: 0x160310,
    accentCss: "#facc15",
    swatchX: "#facc15",
    swatchO: "#38bdf8",
  },
];
