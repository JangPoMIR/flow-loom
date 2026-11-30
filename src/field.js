// Pure generative core: seeded RNG, value noise, palettes and streamline tracing.
// No DOM access, so the same seed always yields the same artwork (and can be tested in Node).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

/** 2D value noise in [0, 1) with two octaves, repeating every 256 cells. */
export function makeNoise(seed) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(256 * 256);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const at = (x, y) => grid[((y & 255) << 8) | (x & 255)];

  const octave = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = smooth(x - xi);
    const v = smooth(y - yi);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
  };
  return (x, y) => (octave(x, y) * 2 + octave(x * 2.1 + 17, y * 2.1 + 31)) / 3;
}

export const PALETTES = [
  { id: 'deep', name: '심해', bg: '#07161f', colors: ['#6fd3c2', '#e9f1e4', '#2a8c9e', '#f2c14e'] },
  { id: 'indigo', name: '쪽빛', bg: '#0b1030', colors: ['#7aa2ff', '#e8ecff', '#b48cff', '#ff8fab'] },
  { id: 'maple', name: '단풍', bg: '#1a0c0c', colors: ['#ff7b54', '#ffd166', '#c44536', '#f6e7cb'] },
  { id: 'moss', name: '이끼', bg: '#0e1a12', colors: ['#9bd17a', '#e5f2c9', '#4f9d69', '#d8b45a'] },
  { id: 'ink', name: '먹', bg: '#e6e9ea', colors: ['#1b2a35', '#4a6572', '#b5483a', '#8da3ad'] },
];

export const DEFAULT_PARAMS = { density: 0.5, scale: 0.5, turns: 0.5 };

/**
 * Trace streamlines through a noise-driven angle field.
 * `density`, `scale`, `turns` are 0..1 sliders.
 * Returns [{ points: [x0, y0, x1, y1, ...], color, alpha, width }].
 */
export function traceStreams({ seed, width, height, density, scale, turns, colorCount = 4 }) {
  const rng = mulberry32(seed);
  const noise = makeNoise(seed ^ 0x9e3779b9);
  const unit = Math.min(width, height);
  const freq = lerp(1.2, 5.5, scale) / unit;
  const swirl = lerp(0.6, 3.4, turns) * Math.PI * 2;
  const count = Math.round(lerp(250, 1800, density) * Math.sqrt((width * height) / (1280 * 800)));
  const stepLen = unit / 260;
  const maxSteps = 220;
  const angle = (x, y) => noise(x * freq, y * freq) * swirl;

  const streams = [];
  for (let n = 0; n < count; n++) {
    let x = rng() * width;
    let y = rng() * height;
    const points = [x, y];
    const len = 40 + Math.floor(rng() * (maxSteps - 40));
    for (let s = 0; s < len; s++) {
      const a = angle(x, y);
      x += Math.cos(a) * stepLen;
      y += Math.sin(a) * stepLen;
      if (x < -10 || y < -10 || x > width + 10 || y > height + 10) break;
      points.push(x, y);
    }
    if (points.length < 8) continue;
    streams.push({
      points,
      color: Math.floor(rng() * colorCount),
      alpha: 0.12 + rng() * 0.38,
      width: 0.4 + rng() * 1.3,
    });
  }
  return streams;
}

export function randomSeedWord(rng = Math.random) {
  const a = ['바람', '이슬', '여울', '안개', '노을', '파도', '새벽', '솔숲', '달빛', '구름'];
  const b = ['결', '길', '숨', '빛', '무늬', '그늘', '소리', '자락', '물살', '온기'];
  return `${a[Math.floor(rng() * a.length)]}${b[Math.floor(rng() * b.length)]}${Math.floor(rng() * 900 + 100)}`;
}
