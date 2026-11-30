import { PALETTES, DEFAULT_PARAMS, hashSeed, traceStreams, randomSeedWord } from './field.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#canvas');
const ctx = canvas.getContext('2d');
const seedInput = $('#seed');
const sliders = { density: $('#density'), scale: $('#scale'), turns: $('#turns') };

const state = { seed: '', palette: 0, ...DEFAULT_PARAMS };
let job = 0; // increments on every redraw so stale animation frames stop themselves

// --- state <-> URL hash so any artwork can be shared as a link --------------
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  state.seed = p.get('s') || randomSeedWord();
  state.palette = Math.min(PALETTES.length - 1, Math.max(0, Number(p.get('p')) || 0));
  for (const k of Object.keys(DEFAULT_PARAMS)) {
    const v = Number(p.get(k[0]));
    state[k] = p.has(k[0]) && v >= 0 && v <= 1 ? v : DEFAULT_PARAMS[k];
  }
}

function writeHash() {
  const p = new URLSearchParams({ s: state.seed, p: state.palette });
  for (const k of Object.keys(DEFAULT_PARAMS)) p.set(k[0], state[k].toFixed(2));
  history.replaceState(null, '', `#${p}`);
}

// --- painting ----------------------------------------------------------------
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function paint() {
  const id = ++job;
  const pal = PALETTES[state.palette];
  document.documentElement.style.setProperty('--bg', pal.bg);
  document.documentElement.dataset.tone = pal.id === 'ink' ? 'light' : 'dark';
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, innerWidth, innerHeight);
  ctx.lineCap = 'round';

  const streams = traceStreams({
    seed: hashSeed(state.seed), width: innerWidth, height: innerHeight,
    density: state.density, scale: state.scale, turns: state.turns, colorCount: pal.colors.length,
  });

  const perFrame = Math.max(12, Math.ceil(streams.length / 90)); // finishes in ~1.5s
  let i = 0;
  (function frame() {
    if (id !== job) return;
    for (const end = Math.min(i + perFrame, streams.length); i < end; i++) {
      const s = streams[i];
      ctx.strokeStyle = pal.colors[s.color];
      ctx.globalAlpha = s.alpha;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.points[0], s.points[1]);
      for (let k = 2; k < s.points.length; k += 2) ctx.lineTo(s.points[k], s.points[k + 1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (i < streams.length) requestAnimationFrame(frame);
  })();
}

function redraw() {
  seedInput.value = state.seed;
  document.querySelectorAll('.swatch').forEach((el, n) => el.setAttribute('aria-pressed', n === state.palette));
  for (const [k, el] of Object.entries(sliders)) el.value = state[k];
  writeHash();
  paint();
}

// --- controls ----------------------------------------------------------------
$('#palettes').append(...PALETTES.map((pal, n) => {
  const b = document.createElement('button');
  b.className = 'swatch';
  b.title = pal.name;
  b.setAttribute('aria-label', `팔레트 ${pal.name}`);
  b.style.background = `linear-gradient(135deg, ${pal.bg} 0 50%, ${pal.colors[0]} 50% 100%)`;
  b.addEventListener('click', () => { state.palette = n; redraw(); });
  return b;
}));

for (const [k, el] of Object.entries(sliders)) {
  el.addEventListener('change', () => { state[k] = Number(el.value); redraw(); });
}

seedInput.addEventListener('change', () => {
  state.seed = seedInput.value.trim() || randomSeedWord();
  redraw();
});

const reroll = () => { state.seed = randomSeedWord(); redraw(); };
$('#reroll').addEventListener('click', reroll);

function save() {
  const a = document.createElement('a');
  a.download = `flow-loom-${state.seed}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}
$('#save').addEventListener('click', save);

$('#toggle').addEventListener('click', () => $('#panel').classList.toggle('closed'));

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); reroll(); }
  if (e.key === 's') save();
  if (e.key === 'h') $('#toggle').click();
});

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { resize(); paint(); }, 150);
});
addEventListener('hashchange', () => { readHash(); redraw(); });

readHash();
resize();
redraw();
