/*
 * Casa — mapa de calor (Home Assistant)
 * Planta vista de cima com a temperatura estimada entre sensores, média da casa,
 * equipamentos animados (AC, aquecedores, lareira) e painel de controlo.
 */
const VERSION = '0.10.0';

// seleção partilhada entre os cartões da página (temperatura/humidade e piso)
const SYNC = { metric: null, view: undefined };
const syncSend = (detail) => { Object.assign(SYNC, detail); window.dispatchEvent(new CustomEvent('home-heatmap-sync', { detail })); };

const T = {
  pt: {
    avg: 'Média da casa', all: 'Todos', legend: 'Temperatura', estimate: 'Estimado entre sensores', outside: 'Exterior',
    devices: 'Equipamentos', rooms: 'Divisões', on: 'Ligado', off: 'Desligado', lit: 'Acesa', heating: 'A aquecer',
    cooling: 'A arrefecer', idle: 'Em pausa', fan: 'Ventilação', dry: 'Desumidificar', auto: 'Automático', unavailable: 'Indisponível',
    nOn: (n) => (n === 1 ? '1 ligado' : `${n} ligados`), allOff: 'Tudo desligado', target: 'alvo', recenter: 'Recentrar', floor: 'Piso', outsideShort: 'Exterior', lastH: (h) => `últimas ${h} h`, devOn: 'ligado', devOff: 'desligado', mTemp: 'Temperatura', mHum: 'Humidade', avgHum: 'Humidade média', sunLeg: 'sol na fachada', cloudLeg: 'nublado', nightLeg: 'noite', nowWord: 'agora', devOffAll: 'sempre desligado neste período', sunNow: 'fachada ao sol', sunCloud: 'sol tapado', effTitle: 'Eficiência da casa', effDays: (d) => `últimos ${d} dias`, effTau: 'Retenção de calor', effTauSub: (x) => `perde ${x} °C por hora com 10 °C de diferença para o exterior`,
    effSun: 'Ganho solar', effSunSub: (h) => `com sol direto · ${h} h de sol por dia`, effRooms: 'Por divisão', effTauShort: 'Retém o calor', effSunShort: 'Com sol',
    effNote: (h) => `Medido sempre que os equipamentos de cada divisão estão desligados há mais de 1 h, a qualquer hora (casa toda desligada: ${h} h). Separa o efeito da temperatura exterior, do sol na fachada e do calor que vem das outras divisões. Valores maiores são melhores. ~ = poucos dados ou medição pouco consistente.`, effData: (h) => `${h} h de dados`,
    effLoading: 'A analisar o histórico…', effNoOut: 'É preciso um sensor de temperatura exterior (<code>outside_sensor</code>) para calcular a eficiência.', effErr: 'Não foi possível ler o histórico.',
    effNoNights: 'ainda sem dados suficientes com os equipamentos desligados', effNoSun: 'ainda sem horas de sol com os equipamentos desligados', effNoFac: 'sem fachada virada ao sol', effNoFacShort: 'sem sol', effApprox: 'poucos dados ou medição pouco consistente',
    srcWait: 'A procurar o cartão da planta neste painel…', srcMissing: 'Não encontrei nenhum cartão <b>custom:home-heatmap-card</b> nos painéis. Põe primeiro o cartão da planta, ou cola aqui o YAML dele (mudando só a linha <code>type:</code>).', compassTip: 'Norte, nascer e pôr do sol de hoje. No editor visual, arrasta a rosa para a rodar até o Norte ficar certo.',
  },
  en: {
    avg: 'House average', all: 'All', legend: 'Room temperature', estimate: 'Estimated between sensors', outside: 'Outside',
    devices: 'Devices', rooms: 'Rooms', on: 'On', off: 'Off', lit: 'Lit', heating: 'Heating', cooling: 'Cooling', idle: 'Idle',
    fan: 'Fan', dry: 'Dry', auto: 'Auto', unavailable: 'Unavailable', nOn: (n) => `${n} on`, allOff: 'All off', target: 'target',
    recenter: 'Recenter', floor: 'Floor', outsideShort: 'Outside', lastH: (h) => `last ${h} h`, devOn: 'on', devOff: 'off', mTemp: 'Temperature', mHum: 'Humidity', avgHum: 'Average humidity', sunLeg: 'sun on façade', cloudLeg: 'cloudy', nightLeg: 'night', nowWord: 'now', devOffAll: 'off for the whole period', sunNow: 'sunlit façade', sunCloud: 'sun behind clouds', effTitle: 'Home efficiency', effDays: (d) => `last ${d} days`, effTau: 'Heat retention', effTauSub: (x) => `loses ${x} °C per hour with a 10 °C difference to outside`,
    effSun: 'Solar gain', effSunSub: (h) => `in direct sun · ${h} h of sun per day`, effRooms: 'Rooms', effTauShort: 'Keeps heat', effSunShort: 'In sun',
    effNote: (h) => `Measured whenever a room's devices have been off for more than 1 h, at any time of day (whole house off: ${h} h). It separates the effect of the outside temperature, the sun on the façade and the heat coming from the other rooms. Higher is better. ~ = little data or an inconsistent fit.`, effData: (h) => `${h} h of data`,
    effLoading: 'Analysing history…', effNoOut: 'An outside temperature sensor (<code>outside_sensor</code>) is needed to work out efficiency.', effErr: 'Could not read the history.',
    effNoNights: 'not enough data with the devices off yet', effNoSun: 'no sunny hours with the devices off yet', effNoFac: 'no sun-facing façade', effNoFacShort: 'no sun', effApprox: 'little data or an inconsistent fit',
    srcWait: 'Looking for the floor plan card on this dashboard…', srcMissing: 'No <b>custom:home-heatmap-card</b> found on your dashboards. Add the floor plan card first, or paste its YAML here (changing only the <code>type:</code> line).', compassTip: 'North, today\'s sunrise and sunset. In the visual editor, drag the rose to rotate it until North is right.',
  },
};

// ---------- Cores ----------
// Degradê entre as cores dadas (por defeito azul → vermelho), interpolado em OKLab para não ficar baço a meio
const DEFAULT_COLORS = ['#6d9ef0', '#ee6658'];
const hex = (h) => {
  const x = String(h).trim().replace('#', '');
  const v = x.length === 3 ? x.split('').map((c) => c + c).join('') : x;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
};
const toLin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toSrgb = (c) => Math.round(255 * Math.max(0, Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
function rgbToOklab([r, g, b]) {
  r = toLin(r); g = toLin(g); b = toLin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function oklabToRgb([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
function makeLUT(colors) {
  const cols = (Array.isArray(colors) && colors.length >= 2 ? colors : DEFAULT_COLORS).map((c) => rgbToOklab(hex(c)));
  const out = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const k = (i / 255) * (cols.length - 1);
    const j = Math.min(cols.length - 2, Math.floor(k)), f = k - j;
    const lab = [0, 1, 2].map((q) => cols[j][q] + (cols[j + 1][q] - cols[j][q]) * f);
    const rgb = oklabToRgb(lab);
    out[i * 3] = rgb[0]; out[i * 3 + 1] = rgb[1]; out[i * 3 + 2] = rgb[2];
  }
  return out;
}
const DEFAULT_LUT = makeLUT(DEFAULT_COLORS);
function lutIndex(t, min, max) {
  return Math.max(0, Math.min(255, Math.round(((t - min) / (max - min || 1)) * 255)));
}
function cssTemp(t, min, max, lut = DEFAULT_LUT) {
  if (t == null || !isFinite(t)) return '#b8bcc4';
  const i = lutIndex(t, min, max) * 3;
  return `rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]})`;
}
function lutGradient(lut) {
  const st = [];
  for (let k = 0; k <= 8; k++) { const i = Math.round((k / 8) * 255) * 3; st.push(`rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]}) ${k * 12.5}%`); }
  return `linear-gradient(90deg, ${st.join(',')})`;
}

// ---------- Geometria ----------
function roomPoints(room) {
  if (Array.isArray(room.points) && room.points.length >= 3) return room.points.map((p) => [Number(p[0]), Number(p[1])]);
  if (Array.isArray(room.rect) && room.rect.length === 4) {
    const [x, y, w, d] = room.rect.map(Number);
    return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  }
  throw new Error(`home-heatmap-card: room "${room.name || '?'}" needs "rect" or "points"`);
}
function polyArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}
function polyCentroid(p) {
  const A = polyArea(p);
  if (Math.abs(A) < 1e-6) return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  let cx = 0, cy = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length];
    const f = x0 * y1 - x1 * y0;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  return [cx / (6 * A), cy / (6 * A)];
}
function pip(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function bbox(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
}
const rectPoly = ([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

// Paredes automáticas a partir das divisões (quando a planta não traz "walls")
function autoWalls(polys, openings) {
  const groups = [];
  for (const pts of polys) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 0.05) continue;
      dx /= len; dy /= len;
      if (dx < -1e-6 || (Math.abs(dx) <= 1e-6 && dy < 0)) { dx = -dx; dy = -dy; }
      const nx = -dy, ny = dx, c = nx * a[0] + ny * a[1];
      let g = groups.find((q) => Math.abs(q.dx - dx) < 1e-3 && Math.abs(q.dy - dy) < 1e-3 && Math.abs(q.c - c) < 0.02);
      if (!g) { g = { dx, dy, nx, ny, c, iv: [] }; groups.push(g); }
      const sa = dx * a[0] + dy * a[1], sb = dx * b[0] + dy * b[1];
      g.iv.push([Math.min(sa, sb), Math.max(sa, sb)]);
    }
  }
  const walls = [], windows = [];
  const quad = (P, s0, s1, t, nx, ny) => {
    const [ax, ay] = P(s0), [bx, by] = P(s1), h = t / 2;
    return [[ax + nx * h, ay + ny * h], [bx + nx * h, by + ny * h], [bx - nx * h, by - ny * h], [ax - nx * h, ay - ny * h]];
  };
  for (const g of groups) {
    let bps = g.iv.flat().sort((p, q) => p - q);
    bps = bps.filter((v, i) => i === 0 || v - bps[i - 1] > 0.01);
    const pieces = [];
    for (let i = 0; i < bps.length - 1; i++) {
      const s0 = bps[i], s1 = bps[i + 1], mid = (s0 + s1) / 2;
      const count = g.iv.filter(([lo, hi]) => lo <= mid && mid <= hi).length;
      if (!count) continue;
      const ext = count < 2, last = pieces[pieces.length - 1];
      if (last && Math.abs(last.s1 - s0) < 0.011 && last.ext === ext) last.s1 = s1;
      else pieces.push({ s0, s1, ext });
    }
    const P = (s) => [s * g.dx + g.c * g.nx, s * g.dy + g.c * g.ny];
    for (const pc of pieces) {
      const t = pc.ext ? 0.2 : 0.1;
      const cuts = [];
      for (const op of openings || []) {
        if (!Array.isArray(op?.position)) continue;
        const s = g.dx * op.position[0] + g.dy * op.position[1];
        const dist = Math.abs(g.nx * op.position[0] + g.ny * op.position[1] - g.c);
        if (dist > 0.25 || s < pc.s0 - 0.01 || s > pc.s1 + 0.01) continue;
        const w = Number(op.width ?? (op.type === 'window' ? 1.2 : 0.9));
        cuts.push({ a: Math.max(pc.s0, s - w / 2), b: Math.min(pc.s1, s + w / 2), win: op.type === 'window' });
      }
      cuts.sort((p, q) => p.a - q.a);
      let cur = pc.s0 - t / 2;
      for (const ct of cuts) {
        if (ct.a > cur + 0.01) walls.push(quad(P, cur, ct.a, t, g.nx, g.ny));
        if (ct.win) windows.push(quad(P, ct.a, ct.b, t * 0.6, g.nx, g.ny));
        cur = Math.max(cur, ct.b);
      }
      if (pc.s1 + t / 2 > cur + 0.01) walls.push(quad(P, cur, pc.s1 + t / 2, t, g.nx, g.ny));
    }
  }
  return { walls, windows };
}

// ---------- Grelha de difusão (estimativa entre sensores) ----------
const CS = 0.1; // 10 cm
// Caminho mais curto pela casa; atravessar parede custa "resist" vezes mais (o calor passa, mas devagar)
function dijkstra(gw, gh, inside, blocked, resist, start) {
  const N = gw * gh;
  const dist = new Float32Array(N).fill(Infinity);
  let cap = 1024, hi = new Int32Array(cap), hd = new Float32Array(cap), n = 0;
  const push = (i, d) => {
    if (n >= cap) {
      cap *= 2;
      const a = new Int32Array(cap); a.set(hi); hi = a;
      const b = new Float32Array(cap); b.set(hd); hd = b;
    }
    let k = n++;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hd[p] <= d) break;
      hi[k] = hi[p]; hd[k] = hd[p]; k = p;
    }
    hi[k] = i; hd[k] = d;
  };
  const pop = () => {
    const ri = hi[0], rd = hd[0];
    const li = hi[--n], ld = hd[n];
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c >= n) break;
      if (c + 1 < n && hd[c + 1] < hd[c]) c++;
      if (hd[c] >= ld) break;
      hi[k] = hi[c]; hd[k] = hd[c]; k = c;
    }
    hi[k] = li; hd[k] = ld;
    return [ri, rd];
  };
  dist[start] = 0;
  push(start, 0);
  while (n) {
    const [i, d] = pop();
    if (d > dist[i]) continue;
    const x = i % gw, y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx;
        if (!inside[j]) continue;
        if (dx && dy && (!inside[y * gw + nx] || !inside[ny * gw + x])) continue;
        const nd = d + (dx && dy ? Math.SQRT2 : 1) * (blocked[j] ? resist : 1);
        if (nd < dist[j]) { dist[j] = nd; push(j, nd); }
      }
    }
  }
  return dist;
}

function floorMasks(fl) {
  const gw = Math.ceil(fl.w / CS), gh = Math.ceil(fl.d / CS), N = gw * gh;
  const room = new Int16Array(N).fill(-1);
  const blocked = new Uint8Array(N);
  fl.rooms.forEach((r, ri) => {
    const [x0, y0, x1, y1] = bbox(r.pts);
    for (let gy = Math.max(0, Math.floor(y0 / CS)); gy <= Math.min(gh - 1, Math.ceil(y1 / CS)); gy++) {
      for (let gx = Math.max(0, Math.floor(x0 / CS)); gx <= Math.min(gw - 1, Math.ceil(x1 / CS)); gx++) {
        const i = gy * gw + gx;
        if (room[i] < 0 && pip((gx + 0.5) * CS, (gy + 0.5) * CS, r.pts)) room[i] = ri;
      }
    }
  });
  for (const poly of [...fl.wallPolys, ...fl.windowPolys]) {
    const [x0, y0, x1, y1] = bbox(poly);
    const m = 0.035;
    for (let gy = Math.max(0, Math.floor((y0 - m) / CS)); gy <= Math.min(gh - 1, Math.ceil((y1 + m) / CS)); gy++) {
      for (let gx = Math.max(0, Math.floor((x0 - m) / CS)); gx <= Math.min(gw - 1, Math.ceil((x1 + m) / CS)); gx++) {
        const cx = (gx + 0.5) * CS, cy = (gy + 0.5) * CS;
        if (pip(cx, cy, poly) || (poly.length === 4 && cx >= x0 - m && cx <= x1 + m && cy >= y0 - m && cy <= y1 + m && (x1 - x0 < 0.25 || y1 - y0 < 0.25))) blocked[gy * gw + gx] = 1;
      }
    }
  }
  // zonas exteriores (terraços, varandas): pintadas com a temperatura exterior
  const out = new Uint8Array(N);
  for (const poly of fl.outdoorPolys || []) {
    const [x0, y0, x1, y1] = bbox(poly);
    for (let gy = Math.max(0, Math.floor(y0 / CS)); gy <= Math.min(gh - 1, Math.ceil(y1 / CS)); gy++) {
      for (let gx = Math.max(0, Math.floor(x0 / CS)); gx <= Math.min(gw - 1, Math.ceil(x1 / CS)); gx++) {
        const i = gy * gw + gx;
        if (room[i] < 0 && pip((gx + 0.5) * CS, (gy + 0.5) * CS, poly)) out[i] = 1;
      }
    }
  }
  // Interior da casa = tudo o que as paredes exteriores fecham (mesmo sem divisão definida).
  // Para o cálculo, fecham-se as aberturas até ~1,2 m (portas da rua) engrossando as paredes.
  const R = Math.round(0.6 / CS);
  const dil = new Uint8Array(N), tmpD = new Uint8Array(N);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let v = 0;
    for (let k = -R; k <= R && !v; k++) { const xx = x + k; if (xx >= 0 && xx < gw && blocked[y * gw + xx]) v = 1; }
    tmpD[y * gw + x] = v;
  }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let v = 0;
    for (let k = -R; k <= R && !v; k++) { const yy = y + k; if (yy >= 0 && yy < gh && tmpD[yy * gw + x]) v = 1; }
    dil[y * gw + x] = v;
  }
  const outside = new Uint8Array(N);
  const q = [];
  const seed = (j) => { if (!outside[j] && !dil[j]) { outside[j] = 1; q.push(j); } };
  for (let x = 0; x < gw; x++) { seed(x); seed((gh - 1) * gw + x); }
  for (let y = 0; y < gh; y++) { seed(y * gw); seed(y * gw + gw - 1); }
  const nb = (i, f) => {
    const x = i % gw, y = (i / gw) | 0;
    if (x > 0) f(i - 1); if (x < gw - 1) f(i + 1); if (y > 0) f(i - gw); if (y < gh - 1) f(i + gw);
  };
  for (let h = 0; h < q.length; h++) nb(q[h], (j) => { if (!outside[j] && !dil[j]) { outside[j] = 1; q.push(j); } });
  // volta a encostar o exterior às paredes (o engrossamento afastou-o): inclui as margens da imagem
  // e anda também na diagonal, para chegar aos cantos de fora
  let front = q.slice();
  const edge = (j) => { if (!outside[j] && !blocked[j]) { outside[j] = 1; front.push(j); } };
  for (let x = 0; x < gw; x++) { edge(x); edge((gh - 1) * gw + x); }
  for (let y = 0; y < gh; y++) { edge(y * gw); edge(y * gw + gw - 1); }
  for (let step = 0; step <= R + 1 && front.length; step++) {
    const next = [];
    for (const i of front) {
      const x = i % gw, y = (i / gw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx;
        if (outside[j] || blocked[j]) continue;
        if (dx && dy && (blocked[y * gw + nx] || blocked[ny * gw + x])) continue;
        outside[j] = 1;
        next.push(j);
      }
    }
    front = next;
  }
  const inside = new Uint8Array(N);
  const insideIdx = [];
  for (let i = 0; i < N; i++) {
    if (room[i] >= 0 || (!outside[i] && !out[i])) { inside[i] = 1; insideIdx.push(i); }
  }
  return { gw, gh, N, room, blocked, out, inside, insideIdx };
}

function buildGrid(fl, opts = {}) {
  const resist = Math.max(1, Number(opts.resist ?? 2.5));
  const power = Math.max(0.5, Number(opts.power ?? 1.5));
  const { gw, gh, N, room, blocked, out, inside, insideIdx } = fl._masks || (fl._masks = floorMasks(fl));
  // sensores: ponto de partida = célula livre mais próxima (de preferência na própria divisão)
  const sensors = [];
  fl.rooms.forEach((r, ri) => {
    if (!r.cfg.sensor && !r.cfg.humidity) return;
    const gx = Math.floor(r.spos[0] / CS), gy = Math.floor(r.spos[1] / CS);
    let start = -1, best = Infinity;
    for (const pass of [(j) => inside[j] && !blocked[j] && room[j] === ri, (j) => inside[j] && !blocked[j], (j) => inside[j]]) {
      for (let R = 0; R < 60 && start < 0; R++) {
        for (let yy = gy - R; yy <= gy + R; yy++) {
          for (let xx = gx - R; xx <= gx + R; xx++) {
            if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
            const j = yy * gw + xx;
            if (!pass(j)) continue;
            const dd = (xx - gx) ** 2 + (yy - gy) ** 2;
            if (dd < best) { best = dd; start = j; }
          }
        }
      }
      if (start >= 0) break;
    }
    if (start < 0) return;
    const dist = dijkstra(gw, gh, inside, blocked, resist, start);
    const w = new Float32Array(insideIdx.length);
    insideIdx.forEach((i, k) => {
      const d = dist[i];
      w[k] = isFinite(d) ? 1 / Math.pow(d * CS + 0.5, power) : 0;
    });
    sensors.push({ room: ri, w });
  });
  // núcleo gaussiano para suavizar a superfície
  const sigma = Math.max(0.05, Number(opts.smooth ?? 1.0)) / CS;
  const rad = Math.ceil(sigma * 2.5);
  const kern = new Float32Array(rad * 2 + 1);
  for (let k = -rad; k <= rad; k++) kern[k + rad] = Math.exp(-(k * k) / (2 * sigma * sigma));
  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh;
  const ctx = canvas.getContext('2d');
  return { gw, gh, room, out, inside, insideIdx, sensors, kern, rad, canvas, ctx, img: ctx.createImageData(gw, gh), field: new Float32Array(N), tmp: new Float32Array(N), wsum: new Float32Array(N), wtmp: new Float32Array(N) };
}

// ---------- Equipamentos (vista de cima) ----------
const MODE_RGB = { heat: [245, 128, 60], cool: [70, 160, 235], dry: [110, 190, 240], fan_only: [150, 165, 185], auto: [80, 190, 130] };
const kindOf = (cfg) => {
  const t = String(cfg.type || 'ac').toLowerCase();
  if (['fireplace', 'lareira', 'stove', 'salamandra'].includes(t)) return 'fireplace';
  if (['heater', 'radiator', 'aquecedor', 'radiador', 'towel', 'toalheiro'].includes(t)) return 'heater';
  return 'ac';
};
function facing(cfg) {
  if (cfg.rotation != null && isFinite(Number(cfg.rotation))) return (Number(cfg.rotation) * Math.PI) / 180;
  const f = String(cfg.facing || 'down').toLowerCase();
  return { down: 0, baixo: 0, left: Math.PI / 2, esquerda: Math.PI / 2, up: Math.PI, cima: Math.PI, right: -Math.PI / 2, direita: -Math.PI / 2 }[f] ?? 0;
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

class Device {
  constructor(cfg, offset) {
    this.cfg = cfg;
    this.kind = kindOf(cfg);
    this.x = Number(cfg.position?.[0] ?? 0);
    this.y = Number(cfg.position?.[1] ?? 0);
    this.a = facing(cfg);
    this.off = offset;
    this.p = [];
    this.acc = 0;
    this.state = { on: false };
    const s = Number(cfg.size);
    if (this.kind === 'ac') { this.W = s > 0 ? s : 1.05; this.D = 0.32; }
    else if (this.kind === 'heater') { this.W = s > 0 ? s : 0.85; this.D = 0.18; }
    else { this.W = s > 0 ? s : 1.3; this.D = 0.45; }
  }
  local(px, py) {
    const dx = px - this.x, dy = py - this.y, c = Math.cos(-this.a), s = Math.sin(-this.a);
    return [dx * c - dy * s, dx * s + dy * c];
  }
  world(lx, ly) {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    return [this.x + lx * c - ly * s, this.y + lx * s + ly * c];
  }
  hit(px, py) {
    const [lx, ly] = this.local(px, py);
    return Math.abs(lx) < this.W / 2 + 0.15 && ly > this.off - 0.15 && ly < this.off + this.D + (this.kind === 'fireplace' ? 0.4 : 0.2);
  }
  get running() { return this.state.on && !this.state.idle; }
  spawn(n, f) { for (let i = 0; i < n; i++) this.p.push(f()); }
  step(dt) {
    for (const q of this.p) {
      q.age += dt;
      q.vx *= 1 - (q.drag || 0) * dt;
      q.vy *= 1 - (q.drag || 0) * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    this.p = this.p.filter((q) => q.age < q.life);
  }
  draw(ctx, t, dt) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.a);
    let busy;
    if (this.kind === 'ac') busy = this.drawAC(ctx, t, dt);
    else if (this.kind === 'heater') busy = this.drawHeater(ctx, t, dt);
    else busy = this.drawFire(ctx, t, dt);
    ctx.restore();
    return busy;
  }
  drawAC(ctx, t, dt) {
    const { W, D, off } = this;
    const col = MODE_RGB[this.state.mode] || MODE_RGB.auto;
    const run = this.running;
    if (run) {
      this.acc += dt * 42;
      while (this.acc >= 1) {
        this.acc -= 1;
        const x = (Math.random() - 0.5) * W * 0.8;
        this.spawn(1, () => ({ x, y: off + D + 0.03, vx: x * 0.7 + (Math.random() - 0.5) * 0.18, vy: 0.75 + Math.random() * 0.5, age: 0, life: 1.6 + Math.random() * 0.8, drag: 0.55 }));
      }
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.2);
      const g = ctx.createRadialGradient(0, off + D, 0.05, 0, off + D, 2.5);
      g.addColorStop(0, rgba(col, 0.32 * pulse));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-W * 0.45, off + D);
      ctx.lineTo(W * 0.45, off + D);
      ctx.lineTo(1.45, off + D + 2.4);
      ctx.lineTo(-1.45, off + D + 2.4);
      ctx.closePath();
      ctx.fill();
    } else this.acc = 0;
    this.step(dt);
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.05;
    for (const q of this.p) {
      const k = q.age / q.life;
      ctx.strokeStyle = rgba(col, 0.85 * Math.sin(Math.PI * k));
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(q.x - q.vx * 0.18, q.y - q.vy * 0.18);
      ctx.stroke();
    }
    const on = this.state.on, idle = this.state.idle;
    // brilho à volta do aparelho quando ligado (âmbar a pulsar devagar se estiver em pausa)
    if (on) {
      const pl = 0.5 + 0.5 * Math.sin(t * (run ? 3.2 : 1.5));
      ctx.strokeStyle = run ? rgba(col, 0.22 + 0.38 * pl) : `rgba(245,158,11,${0.18 + 0.4 * pl})`;
      ctx.lineWidth = 0.08 + 0.06 * pl;
      ctx.beginPath();
      ctx.roundRect(-W / 2 - 0.05, off - 0.05, W + 0.1, D + 0.1, 0.1);
      ctx.stroke();
    }
    // palheta: abre e fecha enquanto sopra
    if (run) {
      const open = 0.05 + 0.06 * (0.5 + 0.5 * Math.sin(t * 1.7));
      ctx.fillStyle = '#eef1f5';
      ctx.strokeStyle = '#3b3f47';
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.moveTo(-W / 2 + 0.07, off + D - 0.02);
      ctx.lineTo(W / 2 - 0.07, off + D - 0.02);
      ctx.lineTo(W / 2 - 0.1, off + D + open);
      ctx.lineTo(-W / 2 + 0.1, off + D + open);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // corpo
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#3b3f47';
    ctx.lineWidth = 0.032;
    ctx.beginPath();
    ctx.roundRect(-W / 2, off, W, D, 0.07);
    ctx.fill();
    ctx.stroke();
    // grelha (as riscas deslizam quando está a soprar)
    ctx.strokeStyle = run ? rgba(col, 0.9) : '#9aa1ab';
    ctx.lineWidth = 0.022;
    if (run) { ctx.setLineDash([0.1, 0.07]); ctx.lineDashOffset = -t * 0.35; }
    for (const yy of [off + D - 0.1, off + D - 0.055]) {
      ctx.beginPath();
      ctx.moveTo(-W / 2 + 0.1, yy);
      ctx.lineTo(W / 2 - 0.1, yy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    const blink = idle ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3)) : 1;
    ctx.fillStyle = on ? (idle ? `rgba(245,158,11,${blink})` : rgba(col, 1)) : '#c3c7cd';
    ctx.beginPath();
    ctx.arc(W / 2 - 0.12, off + 0.09, 0.04, 0, Math.PI * 2);
    ctx.fill();
    return on || this.p.length > 0;
  }
  drawHeater(ctx, t, dt) {
    const { W, D, off } = this;
    const on = this.state.on;
    const pulse = 0.8 + 0.2 * Math.sin(t * 2.4);
    if (on) {
      const g = ctx.createRadialGradient(0, off + D, 0.05, 0, off + D, 1.5);
      g.addColorStop(0, `rgba(255,110,40,${0.42 * pulse})`);
      g.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, off + D, 1.5, 0, Math.PI);
      ctx.fill();
      ctx.lineWidth = 0.03;
      ctx.lineCap = 'round';
      const sx = Math.max(0.7, W / 0.8);
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.32 + k / 3) % 1;
        const r = 0.15 + ph * 1.25;
        ctx.strokeStyle = `rgba(240,90,40,${(1 - ph) * 0.7})`;
        ctx.beginPath();
        for (let a = -1.05; a <= 1.05; a += 0.06) {
          const rr = r + 0.035 * Math.sin(a * 11 + t * 5);
          const px = Math.sin(a) * rr * sx, py = off + D + Math.cos(a) * rr;
          if (a === -1.05) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    if (on) {
      ctx.strokeStyle = `rgba(240,90,40,${0.2 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.6))})`;
      ctx.lineWidth = 0.08 + 0.05 * (0.5 + 0.5 * Math.sin(t * 2.6));
      ctx.beginPath();
      ctx.roundRect(-W / 2 - 0.05, off - 0.05, W + 0.1, D + 0.1, 0.07);
      ctx.stroke();
    }
    const hp = 0.5 + 0.5 * Math.sin(t * 2.6);
    ctx.fillStyle = on ? `rgb(255,${Math.round(205 - 55 * hp)},${Math.round(175 - 75 * hp)})` : '#f4f5f7';
    ctx.strokeStyle = '#3b3f47';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.roundRect(-W / 2, off, W, D, 0.035);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 0.022;
    const n = Math.max(3, Math.round(W / 0.08));
    for (let i = 1; i < n; i++) {
      const x = -W / 2 + (i * W) / n;
      // aletas: uma onda de calor percorre-as quando está ligado
      ctx.strokeStyle = on ? `rgba(220,70,30,${0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4 - i * 0.7))})` : '#a9afb8';
      ctx.beginPath();
      ctx.moveTo(x, off + 0.03);
      ctx.lineTo(x, off + D - 0.03);
      ctx.stroke();
    }
    return on;
  }
  drawFire(ctx, t, dt) {
    const { W, D, off } = this;
    const on = this.state.on;
    const fl = 0.8 + 0.12 * Math.sin(t * 13) + 0.08 * Math.sin(t * 7.3 + 1.1);
    if (on) {
      const g = ctx.createRadialGradient(0, off + D, 0.1, 0, off + D, 2.8);
      g.addColorStop(0, `rgba(255,120,30,${0.5 * fl})`);
      g.addColorStop(0.5, `rgba(255,140,50,${0.18 * fl})`);
      g.addColorStop(1, 'rgba(255,140,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, off + D, 2.8, 0, Math.PI);
      ctx.fill();
    }
    const bw = W * 0.62, by = off + 0.07, bh = D - 0.14;
    if (on) {
      ctx.strokeStyle = `rgba(255,120,30,${0.25 + 0.3 * fl})`;
      ctx.lineWidth = 0.1;
      ctx.beginPath();
      ctx.roundRect(-W / 2 - 0.16, off - 0.06, W + 0.32, D + 0.36, 0.08);
      ctx.stroke();
    }
    // lareira
    ctx.fillStyle = '#d3ccc2';
    ctx.strokeStyle = '#3b3833';
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.roundRect(-W / 2 - 0.1, off + D, W + 0.2, 0.24, 0.03);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#958a80';
    ctx.beginPath();
    ctx.roundRect(-W / 2, off, W, D, 0.03);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b2622';
    ctx.beginPath();
    ctx.roundRect(-bw / 2, by, bw, bh + 0.07, 0.02);
    ctx.fill();
    // lenha
    ctx.strokeStyle = on ? `rgba(255,${90 + 40 * fl},30,1)` : '#5a4636';
    ctx.lineWidth = 0.06;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-bw * 0.32, by + bh * 0.75);
    ctx.lineTo(bw * 0.3, by + bh * 0.55);
    ctx.moveTo(-bw * 0.28, by + bh * 0.45);
    ctx.lineTo(bw * 0.33, by + bh * 0.8);
    ctx.stroke();
    if (on) {
      this.acc += dt * 70;
      while (this.acc >= 1) {
        this.acc -= 1;
        this.spawn(1, () => ({ x: (Math.random() - 0.5) * bw * 0.75, y: by + 0.04 + Math.random() * 0.05, vx: (Math.random() - 0.5) * 0.1, vy: 0.22 + Math.random() * 0.3, age: 0, life: 0.45 + Math.random() * 0.4, r: 0.07 + Math.random() * 0.06, s: Math.random() }));
      }
    } else this.acc = 0;
    for (const q of this.p) q.vx += Math.sin(t * 9 + q.s * 20) * 0.5 * dt - q.x * 1.2 * dt;
    this.step(dt);
    if (this.p.length) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-bw / 2, by, bw, bh + 0.25);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (const q of this.p) {
        const k = q.age / q.life;
        const r = q.r * (1 - k * 0.5);
        const c = k < 0.35 ? [255, 225 - 120 * (k / 0.35), 120 - 90 * (k / 0.35)] : [255 - 60 * ((k - 0.35) / 0.65), 105 - 75 * ((k - 0.35) / 0.65), 30];
        const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        g.addColorStop(0, rgba(c.map(Math.round), 0.9 * (1 - k)));
        g.addColorStop(1, rgba(c.map(Math.round), 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    return on || this.p.length > 0;
  }
}

function resolveState(cfg, hass) {
  const st = cfg.entity ? hass?.states?.[cfg.entity] : null;
  const out = { on: false, mode: cfg.mode || null, idle: false, available: true, target: null, power: null };
  if (cfg.power_entity) {
    const ps = hass?.states?.[cfg.power_entity];
    const p = parseFloat(ps?.state);
    out.power = isFinite(p) ? p : null;
    out.on = isFinite(p) && p > Number(cfg.threshold ?? 5);
    if (!ps) out.available = false;
  } else if (st) {
    const s = String(st.state);
    if (s === 'unavailable' || s === 'unknown') out.available = false;
    else if (Array.isArray(cfg.on_states)) out.on = cfg.on_states.map(String).includes(s);
    else {
      const domain = cfg.entity.split('.')[0];
      if (domain === 'climate' || domain === 'water_heater') out.on = s !== 'off';
      else if (['sensor', 'input_number', 'number'].includes(domain)) {
        const v = parseFloat(s);
        out.on = isFinite(v) && v > Number(cfg.threshold ?? 5);
      } else out.on = ['on', 'heat', 'cool', 'heating', 'cooling', 'true', 'open'].includes(s);
    }
  } else if (cfg.entity) out.available = false;
  if (st && cfg.entity.startsWith('climate.')) {
    const action = st.attributes?.hvac_action;
    if (!cfg.mode && ['heat', 'cool', 'dry', 'fan_only', 'auto', 'heat_cool'].includes(st.state)) out.mode = st.state === 'heat_cool' ? 'auto' : st.state;
    if (action === 'heating') out.mode = 'heat';
    else if (action === 'cooling') out.mode = 'cool';
    else if (action === 'drying') out.mode = 'dry';
    else if (action === 'fan') out.mode = 'fan_only';
    if (out.on && (action === 'idle' || action === 'off')) out.idle = true;
    const tg = parseFloat(st.attributes?.temperature);
    out.target = isFinite(tg) ? tg : null;
    out.step = Number(st.attributes?.target_temp_step) || 0.5;
  }
  if (!out.mode) out.mode = kindOf(cfg) === 'ac' ? 'auto' : 'heat';
  return out;
}

// ---------- Ícones ----------
const ICON = {
  flame: '<path d="M12 2.6c.7 3 4 4.9 5 8.2a5.5 5.5 0 0 1-5 7.6 5.3 5.3 0 0 1-5.3-5.4c0-2.3 1.2-4.1 2.6-5.3-.1 1.9.6 3.2 1.8 3.7-.4-3 .1-6 .9-8.8z" fill="currentColor"/>',
  waves: '<path d="M7.5 19c-1.8-2 1.8-4 0-6s1.8-4 0-6M12 19c-1.8-2 1.8-4 0-6s1.8-4 0-6M16.5 19c-1.8-2 1.8-4 0-6s1.8-4 0-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 6l2.5-1.5M9.5 19.5 12 18l2.5 1.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  ac: '<path d="M3.5 6.5h17v6h-17z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 10h12M8 16c0 1.5-1 2.5-1 3.5M12 16v4M16 16c0 1.5 1 2.5 1 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  sun: '<circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  drop: '<path d="M12 3.2s-5.5 6.2-5.5 10.1a5.5 5.5 0 0 0 11 0C17.5 9.4 12 3.2 12 3.2z" fill="currentColor"/>',
  center: '<circle cx="12" cy="12" r="3.2" fill="currentColor"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  minus: '<path d="M6 12h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  plus: '<path d="M6 12h12M12 6v12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
function devIcon(kind, st) {
  if (kind === 'fireplace') return 'flame';
  if (kind === 'heater') return 'waves';
  if (st.on && !st.idle && (st.mode === 'cool' || st.mode === 'dry')) return 'snow';
  return 'ac';
}
function devColor(kind, st) {
  if (!st.on) return '#9aa0aa';
  if (st.idle) return '#f59e0b';
  if (kind === 'fireplace') return '#f97316';
  if (kind === 'heater') return '#ef5a2f';
  return rgba(MODE_RGB[st.mode] || MODE_RGB.auto, 1);
}

// histórico do Recorder → { entidade: [{ t: ms, s: estado }] }
function parseHistory(res) {
  const data = {};
  for (const [id, arr] of Object.entries(res || {})) {
    data[id] = (arr || []).map((e) => ({ t: e.lu != null || e.lc != null ? (e.lu ?? e.lc) * 1000 : Date.parse(e.last_updated || e.last_changed), s: e.s ?? e.state }))
      .filter((x) => isFinite(x.t)).sort((a, b) => a.t - b.t);
  }
  return data;
}

// ---------- Sol ----------
// posição do sol (algoritmo simplificado, precisão ~0,5°): azimute a partir de Norte (sentido horário) e altura em graus
function sunPos(ms, lat, lon) {
  const rad = Math.PI / 180, d = ms / 864e5 - 10957.5;
  const M = rad * (357.5291 + 0.98560028 * d);
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + rad * 102.9372 + Math.PI, e = rad * 23.4397;
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
  const phi = lat * rad, H = rad * (280.16 + 360.9856235 * d) + lon * rad - ra;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return { alt: alt / rad, az: (az / rad + 540) % 360 };
}
const COMPASS = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
  SSO: 202.5, SO: 225, OSO: 247.5, O: 270, ONO: 292.5, NO: 315, NNO: 337.5 };
const COMPASS_NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function parseBearing(v) {
  if (v == null || v === '') return null;
  const k = String(v).trim().toUpperCase();
  if (k in COMPASS) return COMPASS[k];
  const n = parseFloat(k);
  return isFinite(n) ? ((n % 360) + 360) % 360 : null;
}
function parseNorth(v) {
  const m = { UP: 0, TOP: 0, CIMA: 0, RIGHT: 90, DIREITA: 90, DOWN: 180, BOTTOM: 180, BAIXO: 180, LEFT: 270, ESQUERDA: 270 };
  if (v == null || v === '' || v === false) return null;
  const k = String(v).trim().toUpperCase();
  if (k in m) return m[k];
  const n = parseFloat(k);
  return isFinite(n) ? ((n % 360) + 360) % 360 : null;
}
const angDiff = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
// nascer/pôr do sol do dia de `ms` (hora local): instantes e azimutes
const _sunDayCache = new Map();
function sunDay(ms, lat, lon) {
  const d0 = new Date(ms); d0.setHours(0, 0, 0, 0);
  const key = `${d0.getTime()}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
  if (_sunDayCache.has(key)) return _sunDayCache.get(key);
  let rise = null, set = null, prev = sunPos(d0.getTime(), lat, lon).alt;
  for (let t = d0.getTime() + 60e3; t <= d0.getTime() + 864e5; t += 60e3) {
    const a = sunPos(t, lat, lon).alt;
    if (prev < -0.833 && a >= -0.833 && rise == null) rise = t;
    if (prev >= -0.833 && a < -0.833 && rise != null && set == null) set = t;
    prev = a;
  }
  const r = { rise, set, riseAz: rise && sunPos(rise, lat, lon).az, setAz: set && sunPos(set, lat, lon).az };
  _sunDayCache.set(key, r);
  return r;
}
// quanto sol chega segundo o estado do tempo (entidade weather.*)
const WEATHER_SUN = { sunny: 1, 'clear-night': 1, windy: 1, exceptional: 1, partlycloudy: 0.5, 'windy-variant': 0.5 };

const CSS = `
:host { display:block; }
ha-card { display:block; overflow:hidden; position:relative; container-type:inline-size;
  background: var(--ha-card-background, var(--card-background-color, #fff)); border-radius: var(--ha-card-border-radius, 16px);
  color: var(--primary-text-color, #1f2328); font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif)); }
.lay { display:flex; flex-direction:column; }
.side .lay { flex-direction:row; height:var(--h, 560px); }
.planbox { position:relative; display:flex; flex-direction:column; min-width:0; flex:none; }
.side .planbox { flex:1 1 auto; }
.plan { position:relative; flex:1 1 auto; height:var(--ph, 380px); min-height:220px; overflow:hidden; touch-action:pan-y; user-select:none; -webkit-user-select:none; }
.side .plan { height:auto; }
.plan.zoomed { touch-action:none; cursor:grab; }
.plan canvas { position:absolute; inset:0; width:100%; height:100%; display:block; }
.ov { position:absolute; inset:0; pointer-events:none; overflow:hidden; }
.rc { position:absolute; left:0; top:0; pointer-events:auto; cursor:pointer; background:#fff; color:#1d2026; border-radius:12px; padding:5px 10px 5px;
  box-shadow:0 1px 2px rgba(0,0,0,.08), 0 4px 14px rgba(0,0,0,.13); text-align:center; line-height:1.1; white-space:nowrap; transform:translate(-50%,-50%); transition: box-shadow .2s; }
.rc .t { font-size:17px; font-weight:650; letter-spacing:-.3px; font-variant-numeric:tabular-nums; }
.rc .h { font-size:11px; font-weight:550; opacity:.62; display:flex; gap:2px; align-items:center; justify-content:center; margin-top:2px; }
.rc .h svg { width:10px; height:10px; }
.rc.nohum .t { display:none; }
.rc.nohum .h { margin:0; font-size:12px; }
.rc.nohum { opacity:.8; }
.rc .n { font-size:9.5px; font-weight:600; opacity:.55; text-transform:uppercase; letter-spacing:.35px; margin-top:1px; }
.rc.hl { box-shadow:0 0 0 2px var(--primary-color,#03a9f4), 0 4px 14px rgba(0,0,0,.15); }
.dc { position:absolute; left:0; top:0; pointer-events:auto; cursor:pointer; display:flex; align-items:center; gap:6px; background:#fff; color:#1d2026;
  border-radius:12px; padding:4px 9px 4px 4px; box-shadow:0 1px 2px rgba(0,0,0,.08), 0 4px 14px rgba(0,0,0,.13); font-size:12px; font-weight:600; white-space:nowrap; transform:translate(-50%,-50%); }
.dc .i { width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; background:var(--c); }
.dc .i svg { width:14px; height:14px; }
.dc .sep { width:1px; align-self:stretch; background:rgba(0,0,0,.12); margin:2px 1px; }
.dc .tg { font-variant-numeric:tabular-nums; opacity:.8; }
.ft { position:absolute; left:0; top:0; transform:translate(-50%,-100%); font-size:12px; font-weight:700; letter-spacing:.3px; color: var(--secondary-text-color,#6b7280); text-transform:uppercase; white-space:nowrap; }
.btns { position:absolute; top:10px; right:10px; display:flex; gap:8px; }
.rbtn { width:36px; height:36px; border-radius:50%; border:0; background:#fff; color:#2a2e35; display:flex; align-items:center; justify-content:center; cursor:pointer;
  box-shadow:0 1px 2px rgba(0,0,0,.08), 0 3px 10px rgba(0,0,0,.14); }
.rbtn svg { width:18px; height:18px; }
.oc { position:absolute; top:10px; left:10px; display:flex; align-items:center; gap:7px; background:#fff; color:#1d2026; border-radius:12px; padding:6px 11px 6px 9px;
  box-shadow:0 1px 2px rgba(0,0,0,.08), 0 3px 10px rgba(0,0,0,.14); font-size:12px; cursor:pointer; white-space:nowrap; }
.oc i { width:12px; height:12px; border-radius:50%; background:var(--c); box-shadow:0 0 0 3px color-mix(in srgb, var(--c) 30%, transparent); }
.oc span { opacity:.65; font-weight:600; }
.oc b { font-size:15px; font-weight:650; font-variant-numeric:tabular-nums; }
.lg .bar { position:relative; }
.om { position:absolute; top:50%; width:14px; height:14px; margin:-7px 0 0 -7px; border-radius:50%; background:var(--c); border:2.5px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,.35); box-sizing:border-box; }
.om.lo::after, .om.hi::after { content:''; position:absolute; top:50%; margin-top:-4px; border:4px solid transparent; }
.om.lo::after { right:100%; margin-right:3px; border-right-color: var(--primary-text-color,#333); }
.om.hi::after { left:100%; margin-left:3px; border-left-color: var(--primary-text-color,#333); }
.toast { position:absolute; left:50%; bottom:12px; transform:translateX(-50%); background:rgba(20,22,28,.9); color:#fff; font-size:12px; padding:6px 11px; border-radius:8px; opacity:0; transition:opacity .25s; pointer-events:none; white-space:nowrap; }
.toast.show { opacity:1; }
.narrow .oc { padding:4px 8px 4px 7px; font-size:11px; gap:5px; }
.narrow .oc b { font-size:13px; }
.lbar { display:flex; align-items:center; gap:16px; padding:10px 16px 14px; flex-wrap:wrap; }
.lg { display:flex; align-items:center; gap:14px; flex:1 1 260px; min-width:0; }
.lg .k { font-size:11px; font-weight:700; letter-spacing:.9px; text-transform:uppercase; white-space:nowrap; }
.lseg { display:none; flex:none; padding:2px; gap:2px; border-radius:10px; background:var(--secondary-background-color, rgba(0,0,0,.06)); }
.tog .lseg { display:flex; }
.tog .lg .k { display:none; }
.lseg button { all:unset; cursor:pointer; font-size:11.5px; font-weight:600; padding:5px 10px; border-radius:8px; opacity:.7; white-space:nowrap; }
.lseg button.on { opacity:1; background:var(--card-background-color, #fff); box-shadow:0 1px 3px rgba(0,0,0,.14); }
.dc.run .i { animation: hhpulse 1.8s ease-out infinite; }
@keyframes hhpulse { 0% { box-shadow:0 0 0 0 color-mix(in srgb, var(--c) 60%, transparent); } 70% { box-shadow:0 0 0 7px color-mix(in srgb, var(--c) 0%, transparent); } 100% { box-shadow:0 0 0 0 transparent; } }
.lg .sc { flex:1 1 auto; min-width:120px; }
.lg .bar { height:8px; border-radius:5px; }
.lg .ends { display:flex; justify-content:space-between; font-size:10.5px; opacity:.65; margin-top:3px; font-variant-numeric:tabular-nums; }
.panelonly .planbox { display:none; }
.esec { display:none; }
.m-efficiency .esec { display:block; }
.m-efficiency .avg, .m-efficiency .dsec, .m-efficiency .rsec { display:none !important; }
.ehd { display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin:2px 2px 12px; }
.ehd b { font-size:16px; font-weight:650; }
.ehd span { font-size:12px; opacity:.6; }
.ehouse { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.est { border-radius:14px; padding:12px; background:var(--secondary-background-color, rgba(0,0,0,.04)); }
.est .k { font-size:11px; font-weight:700; letter-spacing:.6px; text-transform:uppercase; opacity:.65; }
.est .v { margin-top:6px; font-variant-numeric:tabular-nums; }
.est .v b { font-size:30px; font-weight:450; letter-spacing:-.5px; }
.est .v small { font-size:14px; opacity:.6; }
.est .s { margin-top:4px; font-size:12px; line-height:1.35; opacity:.7; }
.est.sun .v b { color:#d48c00; }
.ecols, .erow { display:grid; grid-template-columns: minmax(0,1.2fr) 1fr 1fr; gap:10px; align-items:center; }
.ecols { margin:16px 2px 4px; font-size:11px; font-weight:700; letter-spacing:.5px; text-transform:uppercase; opacity:.6; }
.erows .fh { margin:10px 2px 2px; }
.erow { padding:9px 2px; border-bottom:1px solid var(--divider-color, rgba(0,0,0,.08)); cursor:pointer; }
.erow:last-child { border-bottom:0; }
.erow .en { display:flex; align-items:baseline; gap:6px; min-width:0; }
.erow .en span { font-size:14px; font-weight:550; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.erow .en em { font-style:normal; font-size:11px; opacity:.6; flex:none; }
.ev { display:flex; flex-direction:column; gap:4px; font-variant-numeric:tabular-nums; }
.ev b { font-size:14px; font-weight:600; white-space:nowrap; }
.ev i { display:block; height:5px; border-radius:3px; width:var(--w); min-width:4px; background:#14a39a; }
.ev.sun i { background:#f5aa00; }
.ev.na { font-size:12px; opacity:.5; }
.enote { margin:12px 2px 2px; font-size:11.5px; line-height:1.4; opacity:.6; }
.wait { padding:18px 16px; font-size:14px; opacity:.75; line-height:1.45; }
.wait.miss { opacity:1; }
.wait code { font-size:12.5px; }
.compass { position:relative; order:2; flex:none; display:flex; align-items:center; gap:2px; margin:-8px 0 -10px auto; color:var(--primary-text-color); touch-action:none; }
.compass > svg { display:block; width:64px; height:64px; overflow:visible; }
.compass .cpc { display:flex; flex-direction:column; gap:1px; font-size:11px; font-weight:600; opacity:.8; font-variant-numeric:tabular-nums; white-space:nowrap; }
.compass .sl { display:flex; align-items:center; gap:4px; }
.compass .sl i { width:12px; height:4px; border-radius:2px; background:#f5aa00; }
.compass .sl i.cloud { background:repeating-linear-gradient(90deg, #828892 0 4px, transparent 4px 7px); }
.design .compass { cursor:grab; }
.design .compass.unset::after { content:'↻'; position:absolute; left:26px; top:22px; font-size:13px; opacity:.55; pointer-events:none; }
.panelonly .panel { border:0 !important; width:auto !important; }
.panelonly .lay { height:auto !important; flex-direction:column !important; }
.fh { font-size:11.5px; font-weight:700; letter-spacing:.5px; text-transform:uppercase; opacity:.55; margin:6px 2px 0; }
.rooms .fh { grid-column:1 / -1; }
.rooms.tiles { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap:10px; }
.rooms.tiles .tile { position:relative; display:flex; flex-direction:column; align-items:stretch; justify-content:flex-start; text-align:left; gap:0; padding:12px 12px 0; border-radius:14px; min-height:136px; overflow:hidden; cursor:pointer;
  background: var(--secondary-background-color, rgba(0,0,0,.04)); }
.rooms.tiles .tile .th { width:100%; display:flex; justify-content:space-between; align-items:center; gap:6px; min-height:24px; }
.tile .tn { font-size:14px; font-weight:600; opacity:.72; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.tile .ti { display:flex; gap:4px; flex:none; }
.tile .ti i { width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; background:var(--c); }
.tile .ti i.on { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 28%, transparent); }
.tile .ti i.off { background:transparent; color:var(--secondary-text-color,#888); box-shadow: inset 0 0 0 1.5px currentColor; opacity:.75; }
.tile .tn em { font-style:normal; font-weight:500; font-size:11px; margin-left:6px; opacity:.75; letter-spacing:.3px; }
.tile .ti i svg { width:13px; height:13px; }
.rooms.tiles .tile .tv { width:100%; margin-top:8px; display:flex; align-items:baseline; gap:3px; font-variant-numeric:tabular-nums; }
.tile .tv b { font-size:30px; font-weight:400; letter-spacing:-.5px; line-height:1; }
.tile .tv small { font-size:14px; opacity:.6; }
.tile .tv .hu { margin-left:auto; font-size:12px; opacity:.6; display:flex; align-items:center; gap:2px; }
.tile .tv .hu svg { width:10px; height:10px; }
.tile .spw { position:relative; margin:auto -12px 0; cursor:zoom-in; }
.tile .sp { display:block; width:100%; height:58px; }
.rooms.tiles .tile.big { grid-column:1 / -1; padding-bottom:10px; cursor:default; }
.tile.big .spw { margin:12px -12px 0; cursor:crosshair; touch-action:pan-y; }
.tile.big .sp { height:200px; }
.tile.big .ya { position:absolute; left:0; top:0; width:100%; height:200px; pointer-events:none; }
.tile.big .ya span { position:absolute; left:12px; transform:translateY(-50%); font-size:11px; font-weight:600; opacity:.7; pointer-events:none; text-shadow:0 0 3px var(--card-background-color,#fff); }
.tile.big .xa { position:relative; height:18px; margin:4px 12px 0; }
.tile.big .xa span { position:absolute; top:0; transform:translateX(-50%); font-size:11px; opacity:.6; white-space:nowrap; }
.tile.big .cur { display:none; position:absolute; top:0; height:200px; width:0; pointer-events:none; }
.tile.big .cur i { position:absolute; top:0; bottom:0; left:-0.5px; width:1px; background:var(--primary-text-color,#222); opacity:.55; }
.tile.big .cur span { position:absolute; top:6px; left:6px; white-space:nowrap; font-size:12px; font-weight:600; padding:3px 7px; border-radius:8px;
  background:var(--card-background-color,#fff); box-shadow:0 1px 4px rgba(0,0,0,.2); }
.tile.big .cur.flip span { left:auto; right:6px; }
.tile.big .evl { margin:8px 12px 0; display:flex; flex-direction:column; gap:4px; font-size:12px; line-height:1.35; }
.tile.big .evl i { display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--c); margin-right:6px; vertical-align:1px; }
.tile.big .evl b { font-weight:600; margin-right:4px; }
.tile.big .evl .na { opacity:.6; }
.glg { display:none; flex-wrap:wrap; gap:6px 14px; align-items:center; font-size:11.5px; opacity:.7; margin:8px 2px 0; }
.glg .lsun { width:12px; height:4px; background:#f5b301; border-radius:1px; }
.glg .lcld { width:12px; height:4px; background:#9aa0aa; opacity:.6; border-radius:1px; }
.glg .lngt { width:12px; height:10px; background:currentColor; opacity:.15; }
.glg .lrs svg { width:12px; height:12px; color:#f5b301; }
.m-rooms .glg { display:flex; }
.glg span { display:flex; align-items:center; gap:5px; }
.glg .lh { margin-left:auto; }
.glg i { display:inline-block; width:2px; height:12px; }
.glg .lon { background:#f59e0b; }
.glg .loff { background:repeating-linear-gradient(#8e949e 0 3px, transparent 3px 6px); }
.panel { display:flex; flex-direction:column; gap:12px; padding:14px; box-sizing:border-box; }
.side .panel { width:330px; flex:none; overflow-y:auto; border-left:1px solid var(--divider-color, rgba(0,0,0,.08)); }
.stack .panel { border-top:1px solid var(--divider-color, rgba(0,0,0,.08)); }
.avg .k { font-size:11px; font-weight:700; letter-spacing:.8px; text-transform:uppercase; opacity:.6; }
.avg .big { display:flex; align-items:center; gap:10px; font-size:34px; font-weight:700; letter-spacing:-1px; line-height:1.15; font-variant-numeric:tabular-nums; }
.avg .big i { width:12px; height:12px; border-radius:50%; background:var(--c); box-shadow:0 0 0 4px color-mix(in srgb, var(--c) 28%, transparent); }
.avg .sub { display:flex; flex-wrap:wrap; gap:4px 14px; font-size:13px; margin-top:4px; font-variant-numeric:tabular-nums; }
.avg .sub span { opacity:.75; }
.avg .sub b { font-weight:650; opacity:1; }
.avg .sub .od { width:9px; height:9px; border-radius:50%; background:var(--c); align-self:center; opacity:1; margin-right:-8px; }
.seg { display:flex; background: var(--secondary-background-color, rgba(0,0,0,.05)); border-radius:12px; padding:3px; }
.seg button { flex:1; font:inherit; font-size:13px; font-weight:600; border:0; background:transparent; color:inherit; padding:8px 6px; border-radius:9px; cursor:pointer; min-height:36px; }
.seg button.on { background: var(--card-background-color, #fff); box-shadow:0 1px 4px rgba(0,0,0,.14); }
.hd { display:flex; justify-content:space-between; align-items:baseline; font-size:12px; font-weight:700; letter-spacing:.6px; text-transform:uppercase; opacity:.7; margin:4px 2px 6px; }
.hd span { text-transform:none; letter-spacing:0; font-weight:600; }
.devs { display:flex; flex-direction:column; gap:6px; }
.dev { display:grid; grid-template-columns:36px minmax(0,1fr) auto; column-gap:10px; row-gap:6px; align-items:center; padding:8px 10px; border-radius:12px; background: var(--secondary-background-color, rgba(0,0,0,.04)); }
.dev .stpr { grid-column:2 / 4; display:flex; align-items:center; gap:6px; }
.dev .tgl { font-size:11.5px; opacity:.6; margin-left:2px; }
.dev .ic { width:36px; height:36px; flex:none; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; background:var(--c); cursor:pointer; }
.dev .ic svg { width:20px; height:20px; }
.dev.on .ic { animation: glow 1.8s ease-out infinite; }
.dev.on.k-fireplace .ic svg { animation: flick .35s ease-in-out infinite alternate; }
.dev.on.k-heater .ic svg { animation: rise 1.2s ease-in-out infinite; }
.dev.on.k-ac .ic svg { animation: blow 1.4s ease-in-out infinite; }
@keyframes glow { 0% { box-shadow:0 0 0 0 color-mix(in srgb, var(--c) 55%, transparent); } 100% { box-shadow:0 0 0 10px transparent; } }
@keyframes flick { from { transform:scale(.92) translateY(1px); } to { transform:scale(1.06) translateY(-1px); } }
@keyframes rise { 0%,100% { transform:translateY(1.5px); } 50% { transform:translateY(-1.5px); } }
@keyframes blow { 0%,100% { transform:translateY(0); } 50% { transform:translateY(1.5px); } }
.dev .tx { flex:1; min-width:0; cursor:pointer; }
.dev .tx b { display:block; font-size:14px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.dev .tx span { font-size:12px; opacity:.7; white-space:nowrap; }
.dev .ctl { display:flex; align-items:center; gap:4px; flex:none; }
.stp { width:30px; height:30px; border-radius:50%; border:0; background: var(--card-background-color,#fff); color:inherit; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 1px 3px rgba(0,0,0,.12); }
.stp svg { width:14px; height:14px; }
.tgv { min-width:40px; text-align:center; font-size:13px; font-weight:650; font-variant-numeric:tabular-nums; }
.sw { position:relative; width:44px; height:26px; flex:none; }
.sw input { position:absolute; opacity:0; width:100%; height:100%; margin:0; cursor:pointer; z-index:1; }
.sw i { position:absolute; inset:0; border-radius:13px; background: var(--switch-unchecked-track-color, #c4c8cf); transition:.2s; }
.sw i::after { content:''; position:absolute; left:3px; top:3px; width:20px; height:20px; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.25); transition:.2s; }
.sw input:checked + i { background: var(--switch-checked-color, var(--primary-color,#03a9f4)); }
.sw input:checked + i::after { transform:translateX(18px); }
.sw input:focus-visible + i { outline:2px solid var(--primary-color,#03a9f4); outline-offset:2px; }
.rooms { display:grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap:6px; }
.rm { display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:12px; background: var(--secondary-background-color, rgba(0,0,0,.04)); cursor:pointer; min-width:0; }
.rm i { width:10px; height:10px; border-radius:50%; flex:none; background:var(--c); }
.rm .nm { flex:1; min-width:0; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.rm .v { font-size:14px; font-weight:650; font-variant-numeric:tabular-nums; }
.rm .v small { font-size:11px; font-weight:500; opacity:.6; margin-left:4px; }
.side .rooms { grid-template-columns:1fr 1fr; }
.side .rm { padding:7px 9px; gap:6px; }
.side .rm .nm { font-size:12.5px; }
.side .rm .v small { display:none; }
.rm.hl { box-shadow: inset 0 0 0 2px var(--primary-color,#03a9f4); }
.design .plan { touch-action:none; }
.design .rc { cursor:grab; }
.rc.sel, .dc.sel { box-shadow:0 0 0 2.5px var(--primary-color,#03a9f4), 0 4px 14px rgba(0,0,0,.18); }
.rc.empty { opacity:.85; border:1.5px dashed #9aa0aa; }
.rc.empty .t { font-size:13px; opacity:.6; }
.narrow .rc { padding:3px 7px; border-radius:10px; }
.narrow .rc .t { font-size:13.5px; }
.narrow .rc .h { font-size:9.5px; }
.narrow:not(.design) .rc .n { display:none; }
.narrow .dc { font-size:10.5px; padding:2px 7px 2px 2px; gap:4px; }
.narrow .dc .i { width:18px; height:18px; }
.narrow .dc .i svg { width:11px; height:11px; }
.narrow .lbar { padding:8px 12px 10px; gap:8px 14px; }
.narrow .lg { gap:10px; }
.narrow .lg .k { font-size:10px; }

.narrow .rbtn { width:32px; height:32px; }
@media (prefers-reduced-motion: reduce) { .dev .ic, .dev .ic svg { animation:none !important; } }
`;

class HomeHeatmapCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement('home-heatmap-card-editor');
  }

  // modo de desenho (usado pelo editor visual): arrastar sensores e equipamentos
  set design(v) { this._design = !!v; }
  get design() { return !!this._design; }

  select(sel) {
    this._sel = sel || null;
    this._applySel();
    this._dirty = true;
    this._kick();
  }
  _applySel() {
    const sel = this._sel;
    for (const f of this._floors) {
      f.rooms.forEach((r, i) => r.el?.classList.toggle('sel', !!sel && sel.kind === 'room' && sel.floor === f.index && sel.index === i));
      f.devices.forEach((d, i) => d.el?.classList.toggle('sel', !!sel && sel.kind === 'device' && sel.floor === f.index && sel.index === i));
    }
  }

  static getStubConfig() {
    return {
      floors: [{
        name: 'Piso 0',
        rooms: [
          { name: 'Sala', sensor: 'sensor.sala_temperatura', rect: [0, 0, 5, 4] },
          { name: 'Cozinha', sensor: 'sensor.cozinha_temperatura', rect: [5, 0, 3.5, 4] },
        ],
        openings: [{ position: [5, 2], width: 1 }],
        devices: [{ type: 'ac', name: 'AC Sala', entity: 'climate.ac_sala', position: [0, 2], facing: 'right' }],
      }],
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._floors = [];
    this._view = 0;
    this._raf = 0;
    this._vt = { s: 1, tx: 0, ty: 0 };
    this._fitVt = null;
    this._hl = null;
  }

  setConfig(config) {
    const listCard = ['devices', 'rooms', 'efficiency'].includes(String(config?.mode || this.constructor.defaultMode || ''));
    const hasOwn = config && ((Array.isArray(config.floors) && config.floors.length) || Array.isArray(config.rooms) || Array.isArray(config.devices));
    if (listCard && !hasOwn) {
      // cartões de lista só com `type:` — usam a configuração do cartão da planta do painel
      this._src = { own: { ...(config || {}) }, state: 'pending' };
      this._renderWaiting();
      if (this._hass) this._findSource();
      return;
    }
    this._src = null;
    this._applyConfig(config);
  }

  _renderWaiting() {
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    this._ro?.disconnect();
    this._ro = null;
    this._root = null;
    this._floors = [];
    this._config = null;
    const t = this._t, miss = this._src?.state === 'missing';
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card class="stack"><div class="wait${miss ? ' miss' : ''}">${miss ? t.srcMissing : t.srcWait}</div></ha-card>`;
  }

  async _findSource() {
    const src = this._src, h = this._hass;
    if (!src || src.busy || src.state === 'ok' || !h?.callWS) return;
    src.busy = true;
    const want = (c) => c && typeof c === 'object' && !Array.isArray(c) && String(c.type || '').replace(/^custom:/, '') === 'home-heatmap-card' && Array.isArray(c.floors) && c.floors.length;
    const find = (node, depth = 0) => {
      if (!node || typeof node !== 'object' || depth > 14) return null;
      if (want(node)) return node;
      for (const v of Array.isArray(node) ? node : Object.values(node)) {
        if (v && typeof v === 'object') { const r = find(v, depth + 1); if (r) return r; }
      }
      return null;
    };
    const load = async (url_path) => { try { return find(await h.callWS({ type: 'lovelace/config', url_path })); } catch (e) { return null; } };
    const seg = decodeURIComponent(location.pathname.split('/')[1] || '');
    const here = seg && seg !== 'lovelace' ? seg : null;
    let found = await load(here);
    if (!found) {
      let list = [];
      try { list = (await h.callWS({ type: 'lovelace/dashboards/list' })) || []; } catch (e) { /* sem permissão */ }
      for (const p of [null, ...list.map((d) => d.url_path)]) {
        if (p === here) continue;
        found = await load(p);
        if (found) break;
      }
    }
    src.busy = false;
    if (this._src !== src) return;
    if (!found) { src.state = 'missing'; this._renderWaiting(); return; }
    src.state = 'ok';
    const skip = ['type', 'mode', 'controls', 'layout', 'view', 'height', 'plan_height', 'title', 'edit_mode'];
    const base = Object.fromEntries(Object.entries(found).filter(([k]) => !skip.includes(k)));
    this._applyConfig({ ...base, ...src.own });
    if (this._hass) this.hass = this._hass;
    this._subscribeLovelace();
  }

  // quando o painel é alterado (ex.: o cartão da planta), volta a ler a configuração
  _subscribeLovelace() {
    const h = this._hass;
    if (!this._src || this._llUnsub || !h?.connection?.subscribeEvents) return;
    this._llUnsub = h.connection.subscribeEvents(() => {
      if (!this._src || !this.isConnected) return;
      this._src.state = 'pending';
      this._findSource();
    }, 'lovelace_updated');
  }

  _applyConfig(config) {
    if (config && !Array.isArray(config.floors) && (Array.isArray(config.rooms) || Array.isArray(config.devices))) {
      config = { ...config, floors: [{ name: config.floor_name || '', rooms: config.rooms || [], devices: config.devices || [] }] };
    }
    if (!config || !Array.isArray(config.floors) || !config.floors.length) throw new Error('home-heatmap-card: "floors" is required');
    const mode = String(config.mode || this.constructor.defaultMode || 'full');
    this._mode = ['plan', 'devices', 'rooms', 'efficiency'].includes(mode) ? mode : 'full';
    if (this._mode === 'full' && config.controls === false) this._mode = 'plan';
    this._hasPlan = this._mode === 'full' || this._mode === 'plan';
    if (this._hasPlan) config.floors.forEach((f) => (f.rooms || []).forEach(roomPoints));
    config = JSON.parse(JSON.stringify(config));
    this._config = { height: 560, estimate: 1, show_humidity: true, show_room_names: false, device_labels: 'active', controls: true, layout: 'auto', ...config };
    const v = this._config.view;
    this._view = v == null || v === 'all' ? 'all' : Number(v) || 0;
    const est = Number(this._config.estimate);
    this._blend = Math.max(0, Math.min(1, isFinite(est) ? est : 1));
    this._lut = makeLUT(this._config.colors);
    this._build();
  }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    this._lang = String(h?.locale?.language || h?.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en';
    if (first && this._root) this._applyStrings();
    if (this._lastLang && this._lastLang !== this._lang) { if (this._root) this._applyStrings(); this._sig = null; }
    this._lastLang = this._lang;
    if (this._src && this._src.state !== 'ok') {
      if (first && !this._root) this._renderWaiting();
      this._findSource();
      if (!this._root) return;
    }
    if (this._floors.length) {
      this._update();
      if (this._floors.some((f) => f.pendingImage && !f.resolving)) this._resolveImages();
      if (this._graphs && !this._hist && !this._histLoading) this._loadHistory();
      if (this._mode === 'efficiency' && !this._effLoading && (!this._effRes || Date.now() - this._effRes.at > Math.max(5, Number(this._config.efficiency_refresh ?? 30)) * 60e3)) this._loadEff();
      this._renderCompass();
      const mk = Math.floor(Date.now() / 60e3);
      if (this._hasPlan && mk !== this._mk) { this._mk = mk; this._dirty = true; this._kick(); }
    }
  }

  // ---------- Histórico (gráficos do cartão de temperaturas) ----------
  get _graphs() { return this._mode === 'rooms' && this._config?.graphs !== false; }

  // divisão onde o equipamento está, pela posição na planta (a mais próxima até 1,5 m, se ficar numa parede)
  _autoRoom(f, d) {
    if (!Array.isArray(d.cfg.position)) return null;
    const [x, y] = d.world(0, d.off + d.D + 0.35);
    const withPts = f.rooms.filter((r) => r.pts.length >= 3);
    const inside = withPts.find((r) => pip(x, y, r.pts));
    if (inside) return inside;
    let best = null, bd = 1.5;
    for (const r of withPts) {
      const P = r.pts;
      for (let i = 0; i < P.length; i++) {
        const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length];
        const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L2));
        const dd = Math.hypot(x - ax - u * vx, y - ay - u * vy);
        if (dd < bd) { bd = dd; best = r; }
      }
    }
    return best;
  }

  // `room:` no equipamento → `devices:` na divisão → posição na planta. `room: none` = nenhuma.
  _devRoomKey(f, d) {
    if (d._roomKey !== undefined) return d._roomKey;
    let r = null;
    const want = d.cfg.room;
    if (want === false || String(want ?? '').toLowerCase() === 'none') r = null;
    else if (want != null && want !== '') r = f.rooms.find((x) => String(x.cfg.name) === String(want)) || null;
    else {
      const ids = [d.cfg.entity, d.cfg.power_entity].filter(Boolean).map(String);
      r = f.rooms.find((x) => (x.cfg.devices || []).map(String).some((id) => ids.includes(id))) || null;
      if (!r) {
        r = this._autoRoom(f, d);
        if (r && Array.isArray(r.cfg.devices) && r.cfg.devices.length) r = null;
      }
    }
    return (d._roomKey = r ? r.key : null);
  }

  _roomDevices(f, r) {
    if (!r._devs) r._devs = f.devices.filter((d) => this._devRoomKey(f, d) === r.key);
    return r._devs;
  }

  async _loadHistory() {
    const h = this._hass;
    if (!h?.callWS || !this._graphs) return;
    const hours = Math.max(1, Number(this._config.hours_to_show ?? 24));
    const end = new Date(), start = new Date(end.getTime() - hours * 3600e3);
    const ids = new Set();
    for (const f of this._floors) for (const r of f.rooms) {
      if (!r.cfg.sensor && !r.cfg.humidity) continue;
      if (r.cfg.sensor) ids.add(r.cfg.sensor);
      if (r.cfg.humidity) ids.add(r.cfg.humidity);
      for (const d of this._roomDevices(f, r)) { if (d.cfg.entity) ids.add(d.cfg.entity); if (d.cfg.power_entity) ids.add(d.cfg.power_entity); }
    }
    if (!ids.size) return;
    const wid = this._weatherId();
    if (wid) ids.add(wid);
    this._histLoading = true;
    try {
      const res = await h.callWS({ type: 'history/history_during_period', start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: [...ids], minimal_response: true, no_attributes: true, significant_changes_only: false });
      const data = parseHistory(res);
      this._hist = { start: start.getTime(), hours, data, weather: wid ? String(wid) : null };
      this._renderPanel();
    } catch (e) {
      console.warn('[home-heatmap-card] history not available', e);
      this._hist = { start: start.getTime(), hours, data: {}, failed: true };
    } finally {
      this._histLoading = false;
    }
    clearTimeout(this._histTimer);
    this._histTimer = setTimeout(() => { this._hist = null; this._loadHistory(); }, Math.max(1, Number(this._config.history_refresh ?? 5)) * 60e3);
  }

  _onIntervals(d, now, H = this._hist) {
    const id = d.cfg.power_entity || d.cfg.entity;
    const ser = id && H?.data[id];
    if (!ser?.length) return [];
    const thr = Number(d.cfg.threshold ?? 5);
    const isOn = (s) => {
      if (s == null || s === 'unavailable' || s === 'unknown') return false;
      if (d.cfg.power_entity || id.startsWith('sensor.') || id.startsWith('number.') || id.startsWith('input_number.')) { const v = parseFloat(s); return isFinite(v) && v > thr; }
      if (Array.isArray(d.cfg.on_states)) return d.cfg.on_states.map(String).includes(String(s));
      if (id.startsWith('climate.') || id.startsWith('water_heater.')) return s !== 'off';
      return ['on', 'heat', 'cool', 'heating', 'cooling', 'true', 'open'].includes(String(s));
    };
    const out = [];
    let cur = null;
    for (const p of ser) {
      const on = isOn(p.s);
      if (on && !cur) cur = { a: Math.max(p.t, H.start), b: null, startEdge: p.t <= H.start + 1500 };
      else if (!on && cur) { cur.b = p.t; out.push(cur); cur = null; }
    }
    if (cur) { cur.b = now; cur.open = true; out.push(cur); }
    return out;
  }

  // lados da divisão virados para o exterior (rumos em graus); manual com `facing:` ou calculado pela planta + `north:`
  _roomFacades(f, r) {
    if (r._fac !== undefined) return r._fac;
    const man = r.cfg.facades;
    let fac = null;
    if (man === false) fac = null;
    else if (man != null) {
      fac = (Array.isArray(man) ? man : String(man).split(/[\s,;/]+/)).map(parseBearing).filter((b) => b != null).map((b) => ({ b, len: 1 }));
    } else if (r.pts.length >= 3) {
      const north = this._north(f);
      if (north != null) {
        const M = f._masks || (f._masks = floorMasks(f));
        const isOut = (x, y) => {
          if (x < 0 || y < 0 || x >= f.w || y >= f.d) return true;
          const i = Math.floor(y / CS) * M.gw + Math.floor(x / CS);
          return !M.inside[i] || !!M.out[i];
        };
        const acc = new Map(), P = r.pts, edges = [];
        for (let i = 0; i < P.length; i++) {
          const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length];
          const L = Math.hypot(bx - ax, by - ay);
          if (L < 0.4) continue;
          let nx = (by - ay) / L, ny = -(bx - ax) / L;
          if (pip((ax + bx) / 2 + nx * 0.15, (ay + by) / 2 + ny * 0.15, P)) { nx = -nx; ny = -ny; }
          const m = Math.max(2, Math.ceil(L / 0.4));
          let ext = 0;
          const flags = [];
          for (let j = 0; j < m; j++) {
            const t = (j + 0.5) / m;
            const o = isOut(ax + (bx - ax) * t + nx * 0.9, ay + (by - ay) * t + ny * 0.9);
            flags.push(o);
            if (o) ext++;
          }
          const el = (ext / m) * L;
          if (el < 0.6) continue;
          const b = ((((Math.atan2(nx, -ny) * 180) / Math.PI - north) % 360) + 360) % 360;
          // troços contínuos virados para fora (para desenhar o sol na planta)
          for (let j = 0; j < m;) {
            if (!flags[j]) { j++; continue; }
            let k = j;
            while (k + 1 < m && flags[k + 1]) k++;
            const t0 = j / m, t1 = (k + 1) / m;
            if ((t1 - t0) * L >= 0.5) {
              const x0 = ax + (bx - ax) * t0, y0 = ay + (by - ay) * t0, x1 = ax + (bx - ax) * t1, y1 = ay + (by - ay) * t1;
              // espessura da parede: anda para fora até sair das paredes
              let off = 0.42;
              const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
              for (let dd = 0.05; dd < 1.2; dd += 0.05) {
                const X = mx + nx * dd, Y = my + ny * dd;
                if (X < 0 || Y < 0 || X >= f.w || Y >= f.d) { off = dd; break; }
                const i = Math.floor(Y / CS) * M.gw + Math.floor(X / CS);
                if (!M.blocked[i] && (!M.inside[i] || M.out[i])) { off = dd + 0.12; break; }
              }
              edges.push({ x0, y0, x1, y1, nx, ny, b, off });
            }
            j = k + 1;
          }
          const k = (Math.round(b / 15) * 15) % 360;
          acc.set(k, (acc.get(k) || 0) + el);
        }
        fac = [...acc].filter(([, len]) => len >= 0.8).map(([b, len]) => ({ b, len }));
        r._facEdges = edges;
      }
    }
    return (r._fac = fac);
  }

  // para onde aponta o Norte na planta (graus, sentido horário a partir de cima); também pelo lado do nascer/pôr do sol
  _north(f) {
    const c = this._config, src = f?.cfg || {};
    const n = parseNorth(src.north ?? c.north);
    if (n != null) return n;
    const sr = parseNorth(src.sunrise ?? c.sunrise);
    if (sr != null) return (sr + 270) % 360;
    const ss = parseNorth(src.sunset ?? c.sunset);
    if (ss != null) return (ss + 90) % 360;
    return null;
  }

  _latLon() {
    const c = this._config, h = this._hass;
    const lat = Number(c.latitude ?? h?.config?.latitude), lon = Number(c.longitude ?? h?.config?.longitude);
    return isFinite(lat) && isFinite(lon) && !(lat === 0 && lon === 0) ? [lat, lon] : null;
  }

  // rosa dos ventos na planta: Norte, nascer e pôr do sol de hoje, caminho do sol e posição atual
  _renderCompass(force) {
    const el = this._el?.compass;
    if (!el) return;
    const north = this._north(this._floors[0]);
    const show = this._hasPlan && this._config.compass !== false && (north != null || this._design);
    el.style.display = show ? '' : 'none';
    if (!show) return;
    const now = Date.now(), ll = this._latLon();
    const key = `${north}|${Math.floor(now / 60e3)}|${ll}|${this._lang}|${this._sunLit}`;
    if (!force && key === this._compassKey) return;
    this._compassKey = key;
    const N = north ?? 0, C = 42, R = 25;
    const P = (az, r) => { const a = ((N + az) * Math.PI) / 180; return [C + r * Math.sin(a), C - r * Math.cos(a)]; };
    const f2 = (v) => v.toFixed(1);
    let path = '', marks = '', cap = '';
    if (ll) {
      const sd = sunDay(now, ll[0], ll[1]);
      if (sd.rise && sd.set) {
        const [x0, y0] = P(sd.riseAz, R), [x1, y1] = P(sd.setAz, R);
        const span = (sd.setAz - sd.riseAz + 360) % 360;
        path = `<path d="M${f2(x0)},${f2(y0)}A${R},${R} 0 ${span > 180 ? 1 : 0} 1 ${f2(x1)},${f2(y1)}" fill="none" stroke="#f5b301" stroke-width="3" stroke-linecap="round" opacity=".55"/>`;
        const icon = (az, up) => { const [x, y] = P(az, R + 9); return `<g transform="translate(${f2(x - 7)},${f2(y - 7)})"><circle cx="7" cy="7" r="7.5" fill="var(--card-background-color,#fff)"/><svg width="14" height="14" viewBox="0 0 24 24" style="color:${up ? '#eab308' : '#ea580c'}">${ICON.sun}</svg></g>`; };
        marks += icon(sd.riseAz, true) + icon(sd.setAz, false);
        const tm = (ms) => new Date(ms).toLocaleTimeString(this._hass?.locale?.language || this._lang, { hour: '2-digit', minute: '2-digit' });
        cap = `<span><b style="color:#eab308">↑</b> ${tm(sd.rise)}</span><span><b style="color:#ea580c">↓</b> ${tm(sd.set)}</span>`;
      }
      if (this._sunLit) cap += `<span class="sl"><i class="${this._sunLit}"></i>${this._sunLit === 'sun' ? this._t.sunNow : this._t.sunCloud}</span>`;
      if (cap) cap = `<div class="cpc">${cap}</div>`;
      const sp = sunPos(now, ll[0], ll[1]);
      if (sp.alt > -0.833) { const [x, y] = P(sp.az, R); marks += `<circle cx="${f2(x)}" cy="${f2(y)}" r="4.5" fill="#fbbf24" stroke="var(--card-background-color,#fff)" stroke-width="2"/>`; }
    }
    const [nx, ny] = P(0, R - 9), [tx, ty] = P(0, R);
    el.classList.toggle('unset', north == null);
    el.title = this._t.compassTip;
    el.innerHTML = `<svg viewBox="0 0 84 84" width="84" height="84">
      <circle cx="${C}" cy="${C}" r="${R}" fill="var(--card-background-color,#fff)" fill-opacity=".85" stroke="currentColor" stroke-opacity=".25" stroke-width="1.5" ${north == null ? 'stroke-dasharray="3 3"' : ''}/>
      ${path}
      <line x1="${f2(tx)}" y1="${f2(ty)}" x2="${f2(C + (tx - C) * 0.72)}" y2="${f2(C + (ty - C) * 0.72)}" stroke="#e5484d" stroke-width="2.4" stroke-linecap="round"/>
      <text x="${f2(nx)}" y="${f2(ny)}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="currentColor">N</text>
      ${marks}
    </svg>${cap}`;
  }

  _startCompassDrag(e) {
    e.preventDefault(); e.stopPropagation();
    const el = this._el.compass, box = el.querySelector('svg').getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const ang = (ev) => (Math.atan2(ev.clientX - cx, -(ev.clientY - cy)) * 180) / Math.PI;
    const a0 = ang(e), n0 = this._north(this._floors[0]) ?? 0;
    let moved = false;
    const move = (ev) => {
      moved = true;
      const n = Math.round((((n0 + ang(ev) - a0) % 360) + 360) % 360 / 5) * 5 % 360;
      this._config.north = n;
      delete this._config.sunrise; delete this._config.sunset;
      this._floors.forEach((f) => f.rooms.forEach((r) => { delete r._fac; }));
      this._renderCompass(true);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!moved && this._north(this._floors[0]) == null) { this._config.north = 0; this._renderCompass(true); }
      this.dispatchEvent(new CustomEvent('hh-north', { detail: { north: this._config.north ?? 0 }, bubbles: true, composed: true }));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  _weatherId() {
    let wid = this._config.weather_entity;
    if (wid === false) return null;
    const st = this._hass?.states || {};
    if (wid == null || wid === true) wid = st['weather.forecast_home'] ? 'weather.forecast_home' : Object.keys(st).find((k) => k.startsWith('weather.'));
    return wid ? String(wid) : null;
  }

  _sunNow() {
    const ll = this._latLon();
    if (!ll || this._config.sun === false) return null;
    const key = Math.floor(Date.now() / 60e3);
    if (this._sunNowKey !== key) { this._sunNowKey = key; this._sunNowV = sunPos(Date.now(), ll[0], ll[1]); }
    return this._sunNowV;
  }

  _weatherNow() {
    const id = this._weatherId();
    const st = id && this._hass?.states?.[id]?.state;
    if (!st || st === 'unavailable' || st === 'unknown') return 1;
    return WEATHER_SUN[st] ?? 0;
  }

  // fachadas com sol agora: faixa amarela por fora da parede (cinzenta tracejada se estiver nublado)
  _drawSunFacades(ctx, f) {
    if (this._config.sun_map === false) return false;
    const sp = this._sunNow();
    if (!sp || sp.alt < 0.5 || this._north(f) == null) return false;
    const w = this._weatherNow();
    let any = false;
    ctx.save();
    ctx.lineCap = 'round';
    for (const r of f.rooms) {
      this._roomFacades(f, r);
      for (const e of r._facEdges || []) {
        const d = angDiff(sp.az, e.b);
        if (d >= 85) continue;
        any = true;
        const k = Math.cos((d * Math.PI) / 180);
        const x0 = e.x0 + e.nx * e.off, y0 = e.y0 + e.ny * e.off, x1 = e.x1 + e.nx * e.off, y1 = e.y1 + e.ny * e.off;
        const line = (style, lw) => { ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
        if (w >= 0.25) {
          const a = w >= 0.75 ? 1 : 0.6;
          line(`rgba(251,191,36,${0.25 * a})`, 0.4);
          line(`rgba(245,170,0,${(0.55 + 0.45 * k) * a})`, 0.15);
        } else {
          ctx.setLineDash([0.18, 0.14]);
          line('rgba(130,136,146,.75)', 0.12);
          ctx.setLineDash([]);
        }
      }
    }
    ctx.restore();
    return any;
  }

  _sunTimeline(now) {
    const H = this._hist, c = this._config, h = this._hass;
    if (!H || c.sun === false) return null;
    const key = Math.floor(now / 60e3);
    if (H.sunKey === key) return H.sun;
    const ll = this._latLon();
    if (!ll) { H.sunKey = key; return (H.sun = null); }
    const [lat, lon] = ll;
    const step = 5 * 60e3, S = [];
    for (let t = H.start; t < now; t += step) S.push({ t, ...sunPos(t, lat, lon) });
    S.push({ t: now, ...sunPos(now, lat, lon) });
    const ws = H.weather && H.data[H.weather];
    let k = 0;
    for (const p of S) {
      p.w = 1;
      if (!ws?.length) continue;
      while (k + 1 < ws.length && ws[k + 1].t <= p.t) k++;
      const st = String(ws[k].s);
      if (st !== 'unavailable' && st !== 'unknown') p.w = WEATHER_SUN[st] ?? 0;
    }
    const sd = sunDay(now, lat, lon);
    S.rise = sd.rise; S.set = sd.set;
    H.sunKey = key;
    return (H.sun = S);
  }

  // ---------- Eficiência ----------
  async _loadEff() {
    const h = this._hass, c = this._config;
    if (!h?.callWS || this._effLoading) return;
    this._effLoading = true;
    const days = Math.min(30, Math.max(2, Number(c.days ?? 7)));
    const end = Date.now(), start = end - days * 864e5;
    const ids = new Set();
    if (c.outside_sensor) ids.add(c.outside_sensor);
    for (const f of this._floors) {
      for (const r of f.rooms) if (r.cfg.sensor) ids.add(r.cfg.sensor);
      for (const d of f.devices) { if (d.cfg.entity) ids.add(d.cfg.entity); if (d.cfg.power_entity) ids.add(d.cfg.power_entity); }
    }
    const wid = this._weatherId();
    if (wid) ids.add(wid);
    let res;
    try {
      if (!c.outside_sensor) res = { error: 'noOut' };
      else {
        const raw = await h.callWS({ type: 'history/history_during_period', start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(), entity_ids: [...ids], minimal_response: true, no_attributes: true, significant_changes_only: false });
        res = this._computeEff(parseHistory(raw), start, end, wid);
      }
    } catch (e) {
      console.warn('[home-heatmap-card] efficiency: history not available', e);
      res = { error: 'hist' };
    }
    this._effRes = { at: Date.now(), days, ...res };
    this._effLoading = false;
    this._effHtml = null;
    this._renderPanel();
  }

  // Sempre que os equipamentos de uma divisão estão desligados há ≥ 1 h (a qualquer hora):
  //   dT/dt = (Text − T)/τ + b·(Tresto − T) + G·sol
  // τ (horas) = retenção de calor; G (°C/h) = ganho com sol direto na fachada; b = troca com o resto da casa
  _computeEff(data, start, end, wid) {
    const c = this._config, ll = this._latLon();
    const STEP = 10 * 60e3, K = Math.floor((end - start) / STEP) + 1, dtH = STEP / 3600e3, days = (end - start) / 864e5;
    const ts = new Float64Array(K);
    for (let k = 0; k < K; k++) ts[k] = start + k * STEP;
    const num = (id) => {
      const out = new Float64Array(K).fill(NaN), ser = data[id];
      if (!ser?.length) return out;
      let j = 0, cur = NaN;
      for (let k = 0; k < K; k++) {
        while (j < ser.length && ser[j].t <= ts[k]) { const v = parseFloat(ser[j].s); cur = isFinite(v) ? v : NaN; j++; }
        out[k] = cur;
      }
      return out;
    };
    const Tout = num(c.outside_sensor);
    if (!Tout.some((v) => isFinite(v))) return { error: 'noOut' };
    // sol e tempo
    const alt = new Float64Array(K), az = new Float64Array(K), w = new Float64Array(K).fill(1);
    for (let k = 0; k < K; k++) {
      if (ll) { const p = sunPos(ts[k], ll[0], ll[1]); alt[k] = p.alt; az[k] = p.az; }
      else { const hr = new Date(ts[k]).getHours(); alt[k] = hr >= 22 || hr < 7 ? -10 : 10; }
    }
    const ws = wid && data[wid];
    if (ws?.length) {
      let j = 0;
      for (let k = 0; k < K; k++) {
        while (j + 1 < ws.length && ws[j + 1].t <= ts[k]) j++;
        const st = String(ws[j].s);
        if (ws[j].t <= ts[k] && st !== 'unavailable' && st !== 'unknown') w[k] = WEATHER_SUN[st] ?? 0;
      }
    }
    // equipamentos ligados
    const H = { start, data };
    const onArr = (devs) => {
      const a = new Uint8Array(K);
      for (const d of devs) for (const iv of this._onIntervals(d, end, H)) {
        for (let k = Math.max(0, Math.floor((iv.a - start) / STEP)); k <= Math.min(K - 1, Math.ceil((iv.b - start) / STEP)); k++) a[k] = 1;
      }
      return a;
    };
    const since = (on) => { const a = new Float64Array(K); let last = -Infinity; for (let k = 0; k < K; k++) { if (on[k]) last = k; a[k] = (k - last) * 10; } return a; };
    const allDevs = this._floors.flatMap((f) => f.devices);
    const anyOn = onArr(allDevs), fireOn = onArr(allDevs.filter((d) => d.kind === 'fireplace'));
    const offAll = since(anyOn), offFire = since(fireOn);
    const ok = (v) => isFinite(v);
    const segs = (mask, minLen) => {
      const out = [];
      let a = -1;
      for (let k = 0; k <= K; k++) {
        const m = k < K && mask(k);
        if (m && a < 0) a = k;
        else if (!m && a >= 0) { if (k - 1 - a >= minLen) out.push([a, k - 1]); a = -1; }
      }
      return out;
    };
    const integ = (T, a, b) => { let I = 0; for (let k = a; k < b; k++) I += ((T[k] - Tout[k]) + (T[k + 1] - Tout[k + 1])) / 2 * dtH; return I; };
    // mínimos quadrados com coeficientes ≥ 0 (tira os negativos e volta a ajustar)
    const solve = (A, B) => {
      const n = B.length, M = A.map((row, i) => [...row, B[i]]);
      for (let i = 0; i < n; i++) {
        let p = i;
        for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
        if (Math.abs(M[p][i]) < 1e-12) return null;
        [M[i], M[p]] = [M[p], M[i]];
        for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let q = i; q <= n; q++) M[r][q] -= f * M[i][q]; }
      }
      return M.map((row, i) => row[n] / row[i]);
    };
    const fit = (X, Y, nv) => {
      let act = [...Array(nv).keys()].filter((v) => X.some((x) => Math.abs(x[v]) > 1e-9));
      while (act.length) {
        const m = act.length, A = Array.from({ length: m }, () => new Array(m).fill(0)), B = new Array(m).fill(0);
        for (let i = 0; i < X.length; i++) for (let p = 0; p < m; p++) { B[p] += X[i][act[p]] * Y[i]; for (let q = 0; q < m; q++) A[p][q] += X[i][act[p]] * X[i][act[q]]; }
        for (let p = 0; p < m; p++) A[p][p] *= 1.0001;
        const sol = solve(A, B);
        if (!sol) return null;
        if (sol.every((v) => v >= 0)) {
          const coef = new Array(nv).fill(0);
          act.forEach((v, p) => (coef[v] = sol[p]));
          const my = Y.reduce((s, y) => s + y, 0) / Y.length;
          let sr = 0, st = 0;
          X.forEach((x, i) => { const e = Y[i] - x.reduce((s, xv, j) => s + xv * coef[j], 0); sr += e * e; st += (Y[i] - my) ** 2; });
          return { coef, r2: st > 0 ? 1 - sr / st : 0 };
        }
        act = act.filter((v, p) => sol[p] >= 0);
      }
      return null;
    };
    // janelas de 1 h (de meia em meia hora) dentro de troços com tudo desligado há ≥ 1 h:
    //   ΔT = a·∫(Text − T)dt + b·∫(Tresto − T)dt + G·∫sol dt     →  τ = 1/a
    const WIN = 6, HOP = 3;
    const windows = (T, Tr, S, valid) => {
      const X = [], Y = [];
      let hrs = 0;
      for (const [a, b] of segs(valid, 12)) {
        hrs += (b - a) * dtH;
        for (let k = a; k + WIN <= b; k += HOP) {
          let x1 = 0, x2 = 0, x3 = 0;
          for (let j = k; j < k + WIN; j++) {
            x1 += ((Tout[j] - T[j]) + (Tout[j + 1] - T[j + 1])) / 2 * dtH;
            if (Tr) x2 += ((Tr[j] - T[j]) + (Tr[j + 1] - T[j + 1])) / 2 * dtH;
            x3 += (S[j] + S[j + 1]) / 2 * dtH;
          }
          const y = T[k + WIN] - T[k];
          if (isFinite(x1 + x2 + x3 + y)) { X.push([x1, x2, x3]); Y.push(y); }
        }
      }
      return { X, Y, hrs };
    };
    const estimate = (T, Tr, S, valid) => {
      const { X, Y, hrs } = windows(T, Tr, S, valid);
      const out = { tau: null, gain: null, couple: null, hours: hrs, r2: null, n: Y.length };
      if (Y.length < 8) return out;
      const f = fit(X, Y, 3);
      if (!f || !(f.coef[0] > 0)) return out;
      const tau = 1 / f.coef[0];
      if (tau < 2 || tau > 1000) return out;
      return { ...out, tau, gain: S.some((v) => v > 0) ? f.coef[2] : null, couple: f.coef[1], r2: f.r2 };
    };
    const sunHours = (S) => { let h = 0; for (let k = 0; k < K; k++) if (S[k] >= 0.75) h += dtH; return h / days; };
    // casa: média das divisões com sensor (pesada pela área)
    const temps = [];
    const acc = new Float64Array(K), wsum = new Float64Array(K);
    for (const f of this._floors) for (const r of f.rooms) {
      if (!r.cfg.sensor) continue;
      const T = num(r.cfg.sensor);
      const wt = c.average === 'simple' || !r.area ? 1 : r.area;
      const inAvg = r.cfg.include_in_average !== false;
      temps.push({ f, r, T, wt, inAvg });
      if (inAvg) for (let k = 0; k < K; k++) if (ok(T[k])) { acc[k] += T[k] * wt; wsum[k] += wt; }
    }
    const Th = new Float64Array(K).fill(NaN);
    for (let k = 0; k < K; k++) if (wsum[k]) Th[k] = acc[k] / wsum[k];
    const Sh = new Float64Array(K);
    if (ll) for (let k = 0; k < K; k++) Sh[k] = alt[k] > 5 ? w[k] : 0;
    const house = estimate(Th, null, Sh, (k) => offAll[k] >= 60 && ok(Th[k]) && ok(Tout[k]));
    house.sunH = sunHours(Sh);
    const rooms = [];
    for (const { f, r, T, wt, inAvg } of temps) {
      // resto da casa (sem esta divisão)
      const Tr = new Float64Array(K).fill(NaN);
      for (let k = 0; k < K; k++) {
        const ws2 = wsum[k] - (inAvg && ok(T[k]) ? wt : 0);
        if (ws2 > 0) Tr[k] = (acc[k] - (inAvg && ok(T[k]) ? T[k] * wt : 0)) / ws2;
      }
      const hasRest = Tr.some((v) => ok(v));
      const offRoom = since(onArr(this._roomDevices(f, r)));
      const fac = this._roomFacades(f, r);
      const S = new Float64Array(K);
      if (ll && fac?.length) for (let k = 0; k < K; k++) S[k] = alt[k] > 5 && fac.some((x) => angDiff(az[k], x.b) < 75) ? w[k] : 0;
      const est = estimate(T, hasRest ? Tr : null, S, (k) => offRoom[k] >= 60 && offFire[k] >= 60 && ok(T[k]) && ok(Tout[k]) && (!hasRest || ok(Tr[k])));
      const approx = est.tau != null && (est.n < 24 || est.r2 < 0.3);
      rooms.push({ key: r.key, floor: f.index, ...est, approx, sunH: sunHours(S), noFac: !fac?.length });
    }
    return { house, rooms };
  }

  _renderEff() {
    const el = this._el.esec, R = this._effRes, t = this._t, c = this._config;
    if (!el) return;
    const key = `${R?.at}|${this._view}|${this._lang}|${this._effLoading ? 1 : 0}`;
    if (key === this._effHtml) return;
    this._effHtml = key;
    const head = `<div class="ehd"><b>${this._esc(c.title || t.effTitle)}</b><span>${t.effDays(R?.days ?? Number(c.days ?? 7))}</span></div>`;
    if (!R) { el.innerHTML = `${head}<div class="wait">${t.effLoading}</div>`; return; }
    if (R.error) { el.innerHTML = `${head}<div class="wait miss">${R.error === 'noOut' ? t.effNoOut : t.effErr}</div>`; return; }
    const f1 = (v) => this._fmt(v, 1), sg = (v) => `${v >= 0 ? '+' : '−'}${f1(Math.abs(v))}`;
    const Hh = R.house;
    const tauTxt = (v) => (v == null ? '—' : this._fmt(v, 0));
    const house = `<div class="ehouse">
      <div class="est"><div class="k">${t.effTau}</div><div class="v"><b>${tauTxt(Hh.tau)}</b><small>${Hh.tau == null ? '' : ' h'}</small></div>
        <div class="s">${Hh.tau == null ? t.effNoNights : t.effTauSub(f1(10 / Hh.tau))}</div></div>
      <div class="est sun"><div class="k">${t.effSun}</div><div class="v"><b>${Hh.gain == null ? '—' : sg(Hh.gain)}</b><small>${Hh.gain == null ? '' : ' °C/h'}</small></div>
        <div class="s">${Hh.gain == null ? t.effNoSun : t.effSunSub(f1(Hh.sunH))}</div></div>
    </div>`;
    let shown = this._view === 'all' ? this._floors : this._floors.filter((f) => f.index === this._view);
    if (!shown.length) shown = this._floors;
    const byKey = new Map(R.rooms.map((x) => [x.key, x]));
    const vis = shown.flatMap((f) => f.rooms.filter((r) => byKey.has(r.key)).map((r) => byKey.get(r.key)));
    const maxTau = Math.max(1, ...vis.map((x) => x.tau || 0)), maxG = Math.max(0.1, ...vis.map((x) => (x.gain > 0 ? x.gain : 0)));
    const multi = shown.length > 1;
    const rows = shown.flatMap((f) => {
      const rs = f.rooms.filter((r) => byKey.has(r.key));
      return (multi && rs.length && f.name ? [`<div class="fh">${this._esc(f.name)}</div>`] : []).concat(rs.map((r) => {
        const x = byKey.get(r.key);
        const fac = this._roomFacades(f, r);
        const facTxt = fac?.length ? [...new Set([...fac].sort((a, b) => b.len - a.len).map((q) => COMPASS_NAMES[Math.round(q.b / 45) % 8]))].join(' ') : '';
        const tauCell = x.tau == null
          ? `<div class="ev na" title="${t.effNoNights}">—</div>`
          : `<div class="ev tau" title="${x.approx ? t.effApprox : t.effTauSub(f1(10 / x.tau))} · ${t.effData(this._fmt(x.hours, 0))}"><b>${x.approx ? '~' : ''}${tauTxt(x.tau)} h</b><i style="--w:${Math.round((100 * x.tau) / maxTau)}%"></i></div>`;
        const sunCell = x.gain == null
          ? `<div class="ev na" title="${x.noFac ? t.effNoFac : t.effNoSun}">${x.noFac ? t.effNoFacShort : '—'}</div>`
          : `<div class="ev sun" title="${t.effSunSub(f1(x.sunH))}"><b>${sg(x.gain)} °C/h</b><i style="--w:${Math.round((100 * Math.max(0, x.gain)) / maxG)}%"></i></div>`;
        return `<div class="erow" data-e="${this._esc(r.cfg.sensor)}"><div class="en"><span>${this._esc(r.cfg.name || '')}</span>${facTxt ? `<em>${facTxt}</em>` : ''}</div>${tauCell}${sunCell}</div>`;
      }));
    }).join('');
    el.innerHTML = `${head}${house}
      <div class="ecols"><span>${t.effRooms}</span><span>${t.effTauShort}</span><span>${t.effSunShort}</span></div>
      <div class="erows">${rows}</div>
      <div class="enote">${t.effNote(this._fmt(Hh.hours, 0))}</div>`;
  }

  // eixos, cursor e lista de períodos ligados do gráfico aumentado
  _sparkBig(f, r) {
    const m = r._sp, t = this._t;
    if (!m) return '';
    const pct = (v) => (((3 + (1 - (v - m.lo) / (m.hi - m.lo)) * 34) / 40) * 100).toFixed(1);
    const u = m.hm ? '%' : '°';
    const fv = (v) => (m.hm ? Math.round(v) : this._fmt(v));
    const ya = `<span style="top:${pct(m.dmax)}%">${fv(m.dmax)}${u}</span>${m.dmax - m.dmin > 0.15 ? `<span style="top:${pct(m.dmin)}%">${fv(m.dmin)}${u}</span>` : ''}`;
    const hours = (m.now - m.t0) / 3600e3, stepH = hours <= 12 ? 3 : hours <= 48 ? 6 : 24;
    const loc = this._hass?.locale?.language || this._lang;
    const tm = (ms) => new Date(ms).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
    const d0 = new Date(m.t0); d0.setHours(0, 0, 0, 0);
    let xa = '';
    for (let tt = d0.getTime(); tt < m.now; tt += stepH * 3600e3) {
      const x = ((tt - m.t0) / (m.now - m.t0)) * 100;
      if (x < 4 || x > 96) continue;
      xa += `<span style="left:${x.toFixed(1)}%">${stepH >= 24 ? new Date(tt).toLocaleDateString(loc, { weekday: 'short' }) : tm(tt)}</span>`;
    }
    const now = Date.now();
    const ev = this._roomDevices(f, r).map((d) => {
      const iv = this._onIntervals(d, now);
      const name = this._esc(d.cfg.name || d.cfg.entity || '');
      const col = devColor(d.kind, { on: true });
      return `<div><i style="--c:${col}"></i><b>${name}</b> ${iv.length ? iv.map((x) => `${x.startEdge ? '…' : tm(x.a)}–${x.open ? t.nowWord : tm(x.b)}`).join(', ') : `<span class="na">${t.devOffAll}</span>`}</div>`;
    }).join('');
    return `<div class="ya">${ya}</div><div class="cur"><i></i><span></span></div><div class="xa">${xa}</div>${ev ? `<div class="evl">${ev}</div>` : ''}`;
  }

  _scrub(e) {
    const w = e.target.closest?.('.tile.big .spw');
    const prev = this._scrubEl;
    if (!w) { if (prev) prev.style.display = 'none'; return; }
    const tile = w.closest('.tile'), cur = w.querySelector('.cur');
    let room = null;
    for (const f of this._floors) for (const r of f.rooms) if (r.key === tile.dataset.k) room = r;
    const m = room?._sp, svgEl = w.querySelector('svg');
    if (!m || !cur || !svgEl) return;
    const bb = svgEl.getBoundingClientRect();
    const fx = Math.max(0, Math.min(1, (e.clientX - bb.left) / bb.width));
    const tt = m.t0 + fx * (m.now - m.t0);
    let best = m.ser[0];
    for (const p of m.ser) if (Math.abs(p.t - tt) < Math.abs(best.t - tt)) best = p;
    const loc = this._hass?.locale?.language || this._lang;
    cur.style.display = 'block';
    cur.style.left = `${(fx * 100).toFixed(2)}%`;
    cur.classList.toggle('flip', fx > 0.6);
    cur.querySelector('span').textContent = `${new Date(best.t).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })} · ${m.hm ? Math.round(best.v) : this._fmt(best.v)}${m.hm ? '%' : ' °C'}`;
    this._scrubEl = cur;
  }

  _spark(f, r, hm = false) {
    const H = this._hist;
    if (!H) return '<div class="sp"></div>';
    const now = Date.now(), t0 = H.start;
    const ent = hm ? r.cfg.humidity : r.cfg.sensor;
    const cur = hm ? r.hum : r.temp;
    const colOf = hm
      ? (v) => cssTemp(v, Number(this._config.humidity_min ?? 30), Number(this._config.humidity_max ?? 70), this._humLut)
      : (v) => cssTemp(v, this._min, this._max, this._lut);
    const pts = (H.data[ent] || []).map((p) => ({ t: Math.max(p.t, t0), v: parseFloat(p.s) })).filter((p) => isFinite(p.v));
    if (cur != null) pts.push({ t: now, v: cur });
    if (pts.length < 2) return '<div class="sp"></div>';
    // médias por intervalos de tempo (no máximo ~100 pontos)
    const N = this._bigKey === r.key ? 240 : 100, bw = (now - t0) / N, buckets = [];
    for (const p of pts) {
      const k = Math.min(N - 1, Math.floor((p.t - t0) / bw));
      (buckets[k] = buckets[k] || []).push(p);
    }
    const ser = [];
    buckets.forEach((b) => { if (b) ser.push({ t: b.reduce((s, p) => s + p.t, 0) / b.length, v: b.reduce((s, p) => s + p.v, 0) / b.length }); });
    if (ser[0].t > t0) ser.unshift({ t: t0, v: ser[0].v });
    ser.push({ t: now, v: ser[ser.length - 1].v });
    let lo = Math.min(...ser.map((p) => p.v)), hi = Math.max(...ser.map((p) => p.v));
    const minSpan = hm ? 5 : 1;
    if (hi - lo < minSpan) { const m = (hi + lo) / 2; lo = m - minSpan / 2; hi = m + minSpan / 2; }
    const dmin = lo, dmax = hi;
    const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    r._sp = { t0, now, lo, hi, dmin: Math.min(...ser.map((p) => p.v)), dmax: Math.max(...ser.map((p) => p.v)), ser, hm };
    const X = (t) => (((t - t0) / (now - t0)) * 100).toFixed(2), Y = (v) => (3 + (1 - (v - lo) / (hi - lo)) * 34).toFixed(2);
    const line = ser.map((p, i) => `${i ? 'L' : 'M'}${X(p.t)},${Y(p.v)}`).join('');
    const gid = `g${r.key.replace(':', '_')}${hm ? 'h' : 't'}`;
    const stops = [0, 0.25, 0.5, 0.75, 1].map((k) => `<stop offset="${k}" stop-color="${colOf(hi - k * (hi - lo))}"/>`).join('');
    // noite, sol na fachada desta divisão e nebulosidade
    let bg = '', strip = '';
    const S = this._sunTimeline(now);
    if (S) {
      const segs = (cls) => {
        const out = [];
        let cur = null;
        for (let i = 0; i < S.length; i++) {
          const v = cls(S[i]), tEnd = S[i + 1]?.t ?? now;
          if (cur && cur.v === v) cur.b = tEnd;
          else { if (cur) out.push(cur); cur = { v, a: S[i].t, b: tEnd }; }
        }
        if (cur) out.push(cur);
        return out.filter((x) => x.v);
      };
      for (const n of segs((p) => p.alt < -0.833)) bg += `<rect x="${X(n.a)}" y="0" width="${(X(n.b) - X(n.a)).toFixed(2)}" height="40" fill="currentColor" opacity=".07"/>`;
      const fac = this._roomFacades(f, r);
      if (fac?.length) {
        const cls = (p) => (p.alt > 2 && fac.some((x) => angDiff(p.az, x.b) < 85) ? (p.w >= 0.75 ? 'sun' : p.w >= 0.25 ? 'part' : 'cloud') : null);
        for (const sg of segs(cls)) {
          const x = X(sg.a), w = Math.max(0.3, X(sg.b) - x).toFixed(2);
          if (sg.v !== 'cloud') bg += `<rect x="${x}" y="0" width="${w}" height="40" fill="url(#s${gid})" opacity="${sg.v === 'sun' ? 1 : 0.5}"/>`;
          strip += `<rect x="${x}" y="0" width="${w}" height="${this._bigKey === r.key ? 1.1 : 3.4}" fill="${sg.v === 'cloud' ? '#9aa0aa' : '#f5b301'}" opacity="${sg.v === 'sun' ? 1 : 0.55}"/>`;
        }
      }
    }
    let ev = '';
    for (const d of this._roomDevices(f, r)) {
      const col = d.kind === 'ac' ? '#f59e0b' : d.kind === 'fireplace' ? '#f97316' : '#ef5a2f';
      for (const iv of this._onIntervals(d, now)) {
        const xa = X(iv.a), xb = X(iv.b);
        ev += `<rect x="${xa}" y="0" width="${Math.max(0.3, xb - xa).toFixed(2)}" height="40" fill="${col}" opacity=".13"/>`;
        if (!iv.startEdge) ev += `<line x1="${xa}" x2="${xa}" y1="0" y2="40" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
        if (!iv.open) ev += `<line x1="${xb}" x2="${xb}" y1="0" y2="40" stroke="#8e949e" stroke-width="1.6" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`;
      }
    }
    return `<svg class="sp" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${gid}" x1="0" y1="${Y(hi)}" x2="0" y2="${Y(lo)}" gradientUnits="userSpaceOnUse">${stops}</linearGradient>
      <linearGradient id="s${gid}" x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fbbf24" stop-opacity=".34"/><stop offset=".75" stop-color="#fbbf24" stop-opacity="0"/></linearGradient></defs>
      ${bg}${ev}
      <path d="${line}L100,40L0,40Z" fill="url(#${gid})" opacity=".22"/>
      <path d="${line}" fill="none" stroke="url(#${gid})" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      ${strip}
    </svg>`;
  }
  get hass() { return this._hass; }
  get _t() { return T[this._lang || 'pt']; }

  connectedCallback() {
    if (!this._onSync) this._onSync = (e) => this._receiveSync(e.detail || {});
    window.addEventListener('home-heatmap-sync', this._onSync);
    if (this._root && !this._ro) this._observe();
    this._kick();
    if (this._src?.state === 'ok') this._subscribeLovelace();
  }
  disconnectedCallback() {
    if (this._onSync) window.removeEventListener('home-heatmap-sync', this._onSync);
    if (this._llUnsub) { Promise.resolve(this._llUnsub).then((u) => typeof u === 'function' && u()).catch(() => {}); this._llUnsub = null; }
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    clearTimeout(this._histTimer);
    this._hist = null;
    this._ro?.disconnect();
    this._ro = null;
  }
  getCardSize() { return 10; }
  getGridOptions() { return { columns: 'full', min_columns: 6, rows: 'auto' }; }

  // ---------- Construção ----------
  _build() {
    const c = this._config;
    this._ids = null;
    this._sig = null;
    // reconstrução (nova configuração): a tela nova tem de voltar a ser medida
    this._ro?.disconnect();
    this._ro = null;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    this._pw = this._ph = this._dpr = 0;
    this._lang = this._lang || 'pt';
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
      <ha-card class="stack">
        <div class="lay">
          <div class="planbox">
            <div class="plan"><canvas></canvas><div class="ov"></div>
              <div class="toast"></div>
            </div>
            <div class="lbar">
              <div class="compass"></div>
              <div class="lg"><div class="k"></div><div class="lseg"><button data-m="temp"></button><button data-m="hum"></button></div><div class="sc"><div class="bar"></div><div class="ends"><span class="e0"></span><span class="e1"></span><span class="e2"></span></div></div></div>
            </div>
          </div>
          <div class="panel">
            <div class="mseg seg"><button data-m="temp"></button><button data-m="hum"></button></div>
            <div class="avg"><div class="k"></div><div class="big"><i></i><span class="av">—</span></div><div class="sub fl"></div><div class="sub out"></div></div>
            ${c.floors.length > 1 && this._hasPlan ? `<div class="seg">${c.floors.map((f, i) => `<button data-v="${i}">${this._esc(f.name || `Piso ${i}`)}</button>`).join('')}<button data-v="all"></button></div>` : ''}
            <div class="dsec"><div class="hd"><b class="dh"></b><span class="dn"></span></div><div class="devs"></div></div>
            <div class="rsec"><div class="hd"><b class="rh"></b><span class="rn"></span></div><div class="rooms"></div><div class="glg"></div></div>
            <div class="esec"></div>
          </div>
        </div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._root = $('ha-card');
    this._root.classList.toggle('design', !!this._design);
    this._root.classList.add(`m-${this._mode}`);
    if (!this._hasPlan) { this._view = 'all'; this._root.classList.add('panelonly'); }
    this._el = {
      plan: $('.plan'), canvas: $('canvas'), ov: $('.ov'), e0: $('.e0'), e1: $('.e1'), e2: $('.e2'),
      av: $('.av'), dot: $('.avg .big i'), fl: $('.avg .fl'), out: $('.avg .out'), devs: $('.devs'), dn: $('.dn'), rooms: $('.rooms'), panel: $('.panel'),
      dsec: $('.dsec'), rsec: $('.rsec'), avgb: $('.avg'), seg: $('.panel .seg:not(.mseg)'), mseg: $('.mseg'), lseg: $('.lseg'), toast: $('.toast'), glg: $('.glg'), compass: $('.compass'), esec: $('.esec'),
    };
    if (this._mode === 'plan') this._el.panel.style.display = 'none';
    const cfgMetric = String(c.metric || '').startsWith('hum') ? 'hum' : 'temp';
    if (this._mode !== 'rooms' || c.metric_toggle === false) this._el.mseg.remove();
    const mapToggle = this._hasPlan && !this._design && c.metric_toggle !== false;
    if (mapToggle) this._root.classList.add('tog');
    else { this._el.lseg.remove(); this._el.lseg = null; }
    const canToggle = (this._mode === 'rooms' && c.metric_toggle !== false) || mapToggle;
    if (!canToggle || this._mode === 'devices') this._metric = cfgMetric;
    else this._metric = this._metric || (c.sync !== false && SYNC.metric) || cfgMetric;
    if (!this._hasPlan && c.sync !== false && SYNC.view !== undefined && (SYNC.view === 'all' || this._floors.some((f) => f.index === SYNC.view))) this._view = SYNC.view;
    this._humLut = this._humLut || makeLUT(c.humidity_colors || ['#e9b44c', '#3f8fe0']);
    this._compassKey = null;
    this._el.compass.addEventListener('pointerdown', (e) => { if (this._design) this._startCompassDrag(e); });
    const onMetric = (e) => {
      const b = e.target.closest('button[data-m]');
      if (b) this._setMetric(b.dataset.m, true);
    };
    this._el.mseg.addEventListener('click', onMetric);
    this._el.lseg?.addEventListener('click', onMetric);
    this._ctx = this._el.canvas.getContext('2d');
    this.shadowRoot.querySelector('.lg .bar').style.background = lutGradient(this._lut);
    this._el.seg?.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) this._setView(b.dataset.v === 'all' ? 'all' : Number(b.dataset.v), true);
    });
    this._el.devs.addEventListener('click', (e) => this._onDevClick(e));
    this._el.devs.addEventListener('change', (e) => this._onDevChange(e));
    this._el.rooms.addEventListener('click', (e) => {
      const r = e.target.closest('.rm');
      if (!r) return;
      if (this._graphs && e.target.closest('.spw')) {
        this._bigKey = this._bigKey === r.dataset.k ? null : r.dataset.k;
        this._renderPanel();
        const el = this._bigKey && this._el.rooms.querySelector('.tile.big');
        if (el?.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      this._moreInfo(r.dataset.e);
    });
    this._el.rooms.addEventListener('pointermove', (e) => this._scrub(e));
    this._el.rooms.addEventListener('pointerdown', (e) => this._scrub(e));
    this._el.rooms.addEventListener('pointerleave', () => { if (this._scrubEl) this._scrubEl.style.display = 'none'; });
    this._el.rooms.addEventListener('pointerover', (e) => { const r = e.target.closest('.rm'); this._highlight(r ? r.dataset.k : null); });
    this._el.rooms.addEventListener('pointerleave', () => this._highlight(null));
    this._el.esec.addEventListener('click', (e) => {
      const r = e.target.closest('[data-e]');
      if (r && r.dataset.e) this._moreInfo(r.dataset.e);
    });
    this._effHtml = null;
    this._el.ov.addEventListener('click', (e) => {
      if (this._design) return;
      const ch = e.target.closest('[data-e]');
      if (ch) { e.stopPropagation(); this._moreInfo(ch.dataset.e); }
    });
    this._bindPointer();
    this._floors = c.floors.map((f, i) => this._buildFloor(f, i));
    this._layoutFloors();
    this._applyStrings();
    if (this.isConnected) this._observe();
    if (this._hass) { this._update(); this._resolveImages(); }
    this._applySel();
  }

  _applyStrings() {
    const t = this._t;
    const q = (s) => this.shadowRoot.querySelector(s);
    q('.lg .k').textContent = t.legend;
    q('.avg .k').textContent = (this._mode !== 'devices' && this._config.title) || t.avg;
    q('.dh').textContent = (this._mode === 'devices' && this._config.title) || t.devices;
    for (const box of [this._el.mseg, this._el.lseg]) {
      const ms = box?.querySelectorAll('button');
      if (ms) { ms[0].textContent = t.mTemp; ms[1].textContent = t.mHum; }
    }
    this._syncLegend();
    this._syncMetric();
    q('.rh').textContent = t.rooms;
    const all = this._el.seg?.querySelector('[data-v="all"]');
    if (all) all.textContent = t.all;
    this._syncSeg();
  }

  _buildFloor(f, index) {
    const rooms = (f.rooms || []).map((r, ri) => {
      // nos cartões só de lista (devices/rooms) as divisões podem não ter contorno
      if (!this._hasPlan && !(Array.isArray(r.points) && r.points.length >= 3) && !(Array.isArray(r.rect) && r.rect.length === 4)) {
        return { cfg: r, key: `${index}:${ri}`, pts: [], area: 0, spos: [0, 0], temp: null, disp: null, hum: null };
      }
      const pts = roomPoints(r);
      let c = polyCentroid(pts);
      if (!pip(c[0], c[1], pts)) {
        const [x0, y0, x1, y1] = bbox(pts);
        let best = null, bd = Infinity;
        for (let y = y0 + 0.2; y < y1; y += 0.2) for (let x = x0 + 0.2; x < x1; x += 0.2) if (pip(x, y, pts)) { const d = (x - c[0]) ** 2 + (y - c[1]) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
        if (best) c = best;
      }
      const spos = (r.sensor_position || r.label_position || c).map(Number);
      return { cfg: r, key: `${index}:${ri}`, pts, area: Math.abs(polyArea(pts)), spos, temp: null, disp: null, hum: null };
    });
    let w = Number(f.width), d = Number(f.depth);
    if (!(w > 0) || !(d > 0)) {
      let mx = 0, my = 0;
      rooms.forEach((r) => r.pts.forEach(([x, y]) => { mx = Math.max(mx, x); my = Math.max(my, y); }));
      if (!(w > 0)) w = mx + 0.2;
      if (!(d > 0)) d = my + 0.2;
    }
    let wallPolys, windowPolys;
    if (!this._hasPlan && !((this._graphs || this._mode === 'efficiency') && rooms.some((r) => r.pts.length))) {
      wallPolys = [];
      windowPolys = [];
    } else if (Array.isArray(f.walls)) {
      wallPolys = f.walls.map(rectPoly);
      windowPolys = (f.windows || []).map(rectPoly);
    } else {
      const aw = autoWalls(rooms.map((r) => r.pts), f.openings || []);
      wallPolys = aw.walls;
      windowPolys = aw.windows;
    }
    const outdoorPolys = (f.outdoor || []).map((o) => (Array.isArray(o[0]) ? o.map((q) => q.map(Number)) : rectPoly(o.map(Number))));
    const fl = { cfg: f, index, name: f.name || `Piso ${index}`, rooms, w, d, wallPolys, windowPolys, outdoorPolys, ox: 0, oy: 0, dirtyHeat: true };
    if (f.image && this._hasPlan) {
      if (String(f.image).startsWith('media-source://')) fl.pendingImage = String(f.image); // resolvido quando houver hass
      else this._setImage(fl, String(f.image));
    }
    fl.grid = this._hasPlan ? buildGrid(fl, this._gridOpts()) : null;
    const near = (x, y) => {
      let best = 0.08, bd = Infinity;
      for (const p of wallPolys) {
        const [x0, y0, x1, y1] = bbox(p);
        const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1);
        const dd = Math.hypot(dx, dy);
        if (dd < bd) { bd = dd; best = Math.min(x1 - x0, y1 - y0) / 2; }
      }
      return bd < 0.3 ? Math.min(0.2, best) + 0.01 : 0.03;
    };
    fl.devices = (f.devices || []).map((dc) => new Device(dc, Number(dc.offset ?? near(Number(dc.position?.[0] ?? 0), Number(dc.position?.[1] ?? 0)))));
    // camada de etiquetas
    fl.title = document.createElement('div');
    fl.title.className = 'ft';
    fl.title.textContent = fl.name;
    this._el.ov.appendChild(fl.title);
    for (const r of rooms) {
      if (!r.cfg.sensor && !r.cfg.humidity && !this._design) continue;
      const el = document.createElement('div');
      el.className = 'rc' + (!r.cfg.sensor && !r.cfg.humidity ? ' empty' : '');
      el.dataset.e = r.cfg.sensor || r.cfg.humidity || '';
      el.dataset.k = r.key;
      el.innerHTML = `<div class="t">—</div><div class="h"></div>${this._config.show_room_names || this._design ? `<div class="n">${this._esc(r.cfg.name || '')}</div>` : ''}`;
      el.addEventListener('pointerenter', () => this._highlight(r.key));
      el.addEventListener('pointerleave', () => this._highlight(null));
      if (this._design) el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this._startDrag(e, { kind: 'room', f: fl, r }); });
      this._el.ov.appendChild(el);
      r.el = el;
    }
    for (const dv of fl.devices) {
      const el = document.createElement('div');
      el.className = 'dc';
      el.dataset.e = dv.cfg.entity || dv.cfg.power_entity || '';
      el.style.display = 'none';
      if (this._design) el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this._emitDesign('hh-select', 'device', fl, fl.devices.indexOf(dv)); });
      this._el.ov.appendChild(el);
      dv.el = el;
    }
    return fl;
  }

  _gridOpts() {
    return { resist: this._config.wall_resistance, smooth: this._config.smoothing, power: this._config.spread };
  }

  _setImage(fl, url) {
    const img = new Image();
    img.onload = () => { fl.img = img; this._dirty = true; this._kick(); };
    img.onerror = () => { console.warn(`[home-heatmap-card] could not load plan image for ${fl.name}`); this._toast(`${fl.name}: ${this._lang === 'pt' ? 'imagem da planta não encontrada' : 'plan image not found'}`); };
    img.src = url;
  }

  // Imagens carregadas em Multimédia (media-source://…) são resolvidas pelo HA para um endereço assinado
  async _resolveImages() {
    const h = this._hass;
    if (!h?.callWS) return;
    for (const fl of this._floors) {
      if (!fl.pendingImage || fl.resolving) continue;
      const src = fl.pendingImage;
      fl.resolving = true;
      try {
        const res = await h.callWS({ type: 'media_source/resolve_media', media_content_id: src });
        fl.pendingImage = null;
        this._setImage(fl, typeof h.hassUrl === 'function' ? h.hassUrl(res.url) : res.url);
      } catch (e) {
        console.warn(`[home-heatmap-card] could not resolve ${src}`, e);
        this._toast(`${fl.name}: ${this._lang === 'pt' ? 'imagem não encontrada em Multimédia' : 'image not found in Media'}`);
        fl.pendingImage = null;
      } finally {
        fl.resolving = false;
      }
    }
  }

  _toast(msg) {
    const el = this._el?.toast;
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove('show'), 3500);
  }

  _layoutFloors() {
    const shown = this._view === 'all' ? this._floors : this._floors.filter((f) => f.index === this._view);
    this._floors.forEach((f) => (f.shown = shown.includes(f)));
    // espaço entre pisos (m): `floor_gap`, mais pequeno quando estão um por cima do outro
    const gapV = Math.max(0, Number(this._config.floor_gap ?? 0.35)), gapH = Math.max(gapV, 1);
    const W = this._pw || 800, H = this._ph || 400;
    const horiz = { w: shown.reduce((s, f) => s + f.w, 0) + gapH * (shown.length - 1), h: Math.max(...shown.map((f) => f.d)) };
    const vert = { w: Math.max(...shown.map((f) => f.w)), h: shown.reduce((s, f) => s + f.d, 0) + gapV * (shown.length - 1) + (shown.length > 1 ? 0.7 * shown.length : 0) };
    const useH = shown.length < 2 || Math.min(W / horiz.w, H / horiz.h) >= Math.min(W / vert.w, H / vert.h);
    let o = 0;
    const lift = shown.length > 1 ? 0.7 : 0;
    for (const f of (useH ? shown : [...shown].reverse())) {
      if (useH) { f.ox = o; f.oy = lift; o += f.w + gapH; }
      else { f.ox = (vert.w - f.w) / 2; f.oy = o + lift; o += f.d + gapV + lift; }
    }
    this._content = useH ? { w: horiz.w, h: horiz.h + lift } : { w: vert.w, h: o - gapV };
    this._dirty = true;
  }

  _observe() {
    this._ro = new ResizeObserver(() => this._resize());
    this._ro.observe(this._root);
    this._resize();
  }

  _syncLayout() {
    const c = this._config;
    const W = this._root.clientWidth || 360;
    const side = this._mode === 'full' && (c.layout === 'side' || (c.layout === 'auto' && W >= 760));
    this._root.classList.toggle('side', side);
    this._root.classList.toggle('stack', !side);
    this._root.classList.toggle('narrow', (side ? W - 330 : W) < 520);
    this._root.style.setProperty('--h', `${Number(c.height) || 560}px`);
    if (!side) {
      // altura da planta pela proporção da casa (pisos um por cima do outro no telemóvel)
      const shown = this._view === 'all' ? this._floors : this._floors.filter((f) => f.index === this._view);
      let ratio;
      if (shown.length === 1) ratio = shown[0].d / shown[0].w;
      else ratio = (shown.reduce((sum, f) => sum + f.d, 0) + Math.max(0, Number(c.floor_gap ?? 0.35)) * (shown.length - 1) + 0.7 * shown.length) / Math.max(...shown.map((f) => f.w));
      const ph = Number(c.plan_height) || Math.round(Math.min(700, Math.max(240, W * ratio + 30)));
      this._root.style.setProperty('--ph', `${ph}px`);
    }
  }

  _resize() {
    if (!this._root) return;
    this._syncLayout();
    if (!this._hasPlan) return;
    const r = this._el.plan.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (w !== this._pw || h !== this._ph || dpr !== this._dpr) {
      this._pw = w; this._ph = h; this._dpr = dpr;
      this._el.canvas.width = Math.round(w * dpr);
      this._el.canvas.height = Math.round(h * dpr);
      this._floors.forEach((f) => { f.rooms.forEach((r) => (r._sz = null)); f.devices.forEach((d) => (d._sz = null)); });
      this._layoutFloors();
      this._fit(false);
    }
  }

  _fit(animate) {
    if (!this._content || !this._pw) return;
    const narrow = this._root.classList.contains('narrow');
    const pad = narrow ? 10 : 18;
    const top = 4;
    const s = Math.min((this._pw - pad * 2) / this._content.w, (this._ph - pad * 2 - top) / this._content.h);
    const vt = { s, tx: (this._pw - this._content.w * s) / 2, ty: top + (this._ph - top - this._content.h * s) / 2 };
    this._fitVt = vt;
    if (animate) this._tween = { t: 0, a: { ...this._vt }, b: vt };
    else { this._vt = { ...vt }; this._tween = null; }
    this._el.plan.classList.remove('zoomed');
    this._dirty = true;
    this._kick();
  }

  _zoomAt(px, py, factor) {
    const fit = this._fitVt;
    if (!fit) return;
    const s = Math.max(fit.s, Math.min(fit.s * 6, this._vt.s * factor));
    const k = s / this._vt.s;
    this._vt = { s, tx: px - (px - this._vt.tx) * k, ty: py - (py - this._vt.ty) * k };
    this._tween = null;
    this._el.plan.classList.toggle('zoomed', s > fit.s * 1.02);
    this._clampPan();
    this._dirty = true;
    this._kick();
  }
  _clampPan() {
    const { s } = this._vt, W = this._pw, H = this._ph;
    const cw = this._content.w * s, ch = this._content.h * s;
    const lim = (v, size, view) => (size <= view ? (view - size) / 2 : Math.min(40, Math.max(view - size - 40, v)));
    this._vt.tx = lim(this._vt.tx, cw, W);
    this._vt.ty = lim(this._vt.ty, ch, H);
  }

  _bindPointer() {
    const el = this._el.plan;
    const pts = new Map();
    let start = null, lastTap = 0, tapTimer = 0, pinch = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.rbtn, .rc, .dc')) return;
      if (this._design) {
        const r = el.getBoundingClientRect();
        const p = this._toPlan(e.clientX - r.left, e.clientY - r.top);
        const dv = p && p.f.devices.find((d) => d.hit(p.x, p.y));
        if (dv) { e.preventDefault(); this._startDrag(e, { kind: 'device', f: p.f, d: dv }); return; }
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      start = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, vt: { ...this._vt } };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: this._vt.s };
      }
      if (el.classList.contains('zoomed')) el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) start.moved = true;
      const r = el.getBoundingClientRect();
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this._zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, (pinch.s * (d / pinch.d)) / this._vt.s);
      } else if (pts.size === 1 && el.classList.contains('zoomed')) {
        this._vt.tx += e.clientX - prev.x;
        this._vt.ty += e.clientY - prev.y;
        this._clampPan();
        this._dirty = true;
        this._kick();
      }
    });
    const end = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (!start || start.moved || pts.size) { if (!pts.size) start = null; return; }
      const r = el.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      const now = performance.now();
      if (now - lastTap < 320) {
        clearTimeout(tapTimer);
        lastTap = 0;
        if (el.classList.contains('zoomed')) this._fit(true);
        else this._zoomAt(px, py, 2.2);
      } else {
        lastTap = now;
        tapTimer = setTimeout(() => this._tap(px, py), 280);
      }
      start = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = null; start = null; });
    el.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !el.classList.contains('zoomed')) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      this._zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)));
    }, { passive: false });
  }

  _toPlan(px, py) {
    const { s, tx, ty } = this._vt;
    const X = (px - tx) / s, Y = (py - ty) / s;
    for (const f of this._floors) {
      if (!f.shown) continue;
      const x = X - f.ox, y = Y - f.oy;
      if (x >= -0.5 && y >= -0.5 && x <= f.w + 0.5 && y <= f.d + 0.5) return { f, x, y };
    }
    return null;
  }

  _tap(px, py) {
    const p = this._toPlan(px, py);
    if (!p) return;
    if (this._design) { this._emitDesign('hh-select', null, p.f, -1); return this._toastCoords(p); }
    if (this._config.edit_mode) return this._toastCoords(p);
    const dv = p.f.devices.find((d) => d.hit(p.x, p.y));
    if (dv) return this._moreInfo(dv.cfg.entity || dv.cfg.power_entity);
    const r = p.f.rooms.find((rr) => pip(p.x, p.y, rr.pts));
    if (r && (r.cfg.sensor || r.cfg.humidity)) this._moreInfo(r.cfg.sensor || r.cfg.humidity);
  }
  _toastCoords(p) {
    const msg = `${p.f.name} · x ${p.x.toFixed(2)} · y ${p.y.toFixed(2)} m`;
    console.info(`[home-heatmap-card] ${msg}`);
    this._toast(msg);
  }

  _emitDesign(type, kind, f, index, extra = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail: { kind, floor: f.index, index, ...extra }, bubbles: true, composed: true }));
  }

  _startDrag(e, item) {
    const plan = this._el.plan;
    const start = { x: e.clientX, y: e.clientY };
    let moved = false;
    const f = item.f;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 5) return;
      moved = true;
      const rect = plan.getBoundingClientRect();
      const { s, tx, ty } = this._vt;
      const lx = clamp((ev.clientX - rect.left - tx) / s - f.ox, 0, f.w);
      const ly = clamp((ev.clientY - rect.top - ty) / s - f.oy, 0, f.d);
      if (item.kind === 'room') item.r.spos = [lx, ly];
      else { item.d.x = lx; item.d.y = ly; }
      this._dirty = true;
      this._kick();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const r2 = (v) => Math.round(v * 100) / 100;
      if (item.kind === 'room') {
        const index = f.rooms.indexOf(item.r);
        if (!moved) return this._emitDesign('hh-select', 'room', f, index);
        item.r.spos = item.r.spos.map(r2);
        f.grid = buildGrid(f, this._gridOpts());
        f.dirtyHeat = true;
        this._dirty = true;
        this._kick();
        this._emitDesign('hh-move', 'room', f, index, { position: item.r.spos });
      } else {
        const index = f.devices.indexOf(item.d);
        if (!moved) return this._emitDesign('hh-select', 'device', f, index);
        this._snapDevice(f, item.d);
        this._dirty = true;
        this._kick();
        this._emitDesign('hh-move', 'device', f, index, { position: [r2(item.d.x), r2(item.d.y)], facing: item.d.cfg.facing });
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  // encosta o equipamento à parede mais próxima, virado para dentro da divisão
  _snapDevice(f, d) {
    let best = null, bd = 0.9;
    for (const p of [...f.wallPolys, ...f.windowPolys]) {
      const [x0, y0, x1, y1] = bbox(p);
      const w = x1 - x0, h = y1 - y0;
      if (Math.max(w, h) < 0.3) continue;
      const dist = Math.hypot(Math.max(x0 - d.x, 0, d.x - x1), Math.max(y0 - d.y, 0, d.y - y1));
      if (dist < bd) { bd = dist; best = { x0, y0, x1, y1, w, h }; }
    }
    if (best) {
      const cx = (best.x0 + best.x1) / 2, cy = (best.y0 + best.y1) / 2;
      if (best.w >= best.h) {
        d.cfg.facing = d.y >= cy ? 'down' : 'up';
        d.y = cy;
        d.x = Math.max(best.x0, Math.min(best.x1, d.x));
      } else {
        d.cfg.facing = d.x >= cx ? 'right' : 'left';
        d.x = cx;
        d.y = Math.max(best.y0, Math.min(best.y1, d.y));
      }
      d.off = Math.min(0.2, Math.min(best.w, best.h) / 2) + 0.01;
      delete d.cfg.rotation;
      delete d.cfg.offset;
      d.a = facing(d.cfg);
    }
    d.cfg.position = [Math.round(d.x * 100) / 100, Math.round(d.y * 100) / 100];
    d.p = [];
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }

  _highlight(key) {
    if (this._hl === key) return;
    this._hl = key;
    this.shadowRoot.querySelectorAll('.rc, .rm').forEach((el) => el.classList.toggle('hl', !!key && el.dataset.k === key));
    this._dirty = true;
    this._kick();
  }

  // ---------- Estados ----------
  _num(id, attrTemp = false) {
    const s = id && this._hass?.states?.[id];
    if (!s) return null;
    const v = parseFloat(attrTemp && id.startsWith('climate.') ? s.attributes?.current_temperature : s.state);
    return isFinite(v) ? v : null;
  }

  _update() {
    const c = this._config;
    const h = this._hass;
    const ids = this._ids || (this._ids = [c.outside_sensor, c.average_entity, ...this._floors.flatMap((f) => [
      ...f.rooms.flatMap((r) => [r.cfg.sensor, r.cfg.humidity]),
      ...f.devices.flatMap((d) => [d.cfg.entity, d.cfg.power_entity]),
    ])].filter(Boolean));
    const sig = this._lang + '|' + ids.map((id) => { const st = h?.states?.[id]; return st ? `${st.state}/${st.attributes?.hvac_action ?? ''}/${st.attributes?.temperature ?? ''}/${st.attributes?.current_temperature ?? ''}` : '-'; }).join('|');
    if (sig === this._sig) return;
    this._sig = sig;
    let all = [];
    for (const f of this._floors) {
      for (const r of f.rooms) {
        const t = this._num(r.cfg.sensor, true);
        r.temp = t;
        if (r.disp == null || t == null) { r.disp = t; f.dirtyHeat = true; }
        r.hum = r.cfg.humidity ? this._num(r.cfg.humidity) : null;
        if (t != null) all.push(t);
      }
      for (const d of f.devices) d.state = resolveState(d.cfg, this._hass);
    }
    // escala
    const auto = c.scale === 'auto';
    let min = Number(c.min_temp ?? (auto ? NaN : 19)), max = Number(c.max_temp ?? (auto ? NaN : 24));
    if (!isFinite(min) || !isFinite(max)) {
      const lo = all.length ? Math.min(...all) : 16, hi = all.length ? Math.max(...all) : 26;
      const span = Math.max(Number(c.min_span ?? 4), hi - lo);
      const mid = (lo + hi) / 2;
      min = isFinite(min) ? min : Math.floor((mid - span / 2) * 2) / 2;
      max = isFinite(max) ? max : Math.ceil((mid + span / 2) * 2) / 2;
    }
    if (min !== this._min || max !== this._max) { this._min = min; this._max = max; this._floors.forEach((f) => (f.dirtyHeat = true)); }
    const outT = c.outside_sensor ? this._num(c.outside_sensor, true) : null;
    if (outT !== this._outT) { this._outT = outT; this._floors.forEach((f) => (f.dirtyHeat = true)); }
    this._outH = c.outside_humidity_sensor ? this._num(c.outside_humidity_sensor) : null;
    if (this._metric === 'hum') this._floors.forEach((f) => (f.dirtyHeat = true));
    this._renderOutside();
    this._syncLegend();
    this._renderPanel();
    this._dirty = true;
    this._kick();
  }

  _renderOutside() { /* o exterior aparece só na cor à volta da casa e no painel */ }

  _syncLegend() {
    const el = this._el;
    if (!el?.e0) return;
    const hm = this._metric === 'hum';
    const [min, max] = hm ? this._humRange() : [this._min ?? 19, this._max ?? 24];
    const u = hm ? '%' : '°', dg = hm ? 0 : 1;
    el.e0.textContent = `${this._fmt(min, dg)}${u}`;
    el.e1.textContent = `${this._fmt((min + max) / 2, dg)}${u}`;
    el.e2.textContent = `${this._fmt(max, dg)}${u}`;
    const bar = this.shadowRoot.querySelector('.lg .bar');
    const lut = hm ? this._humLut : this._lut;
    if (bar && bar._lut !== lut) { bar.style.background = lutGradient(lut); bar._lut = lut; }
    el.lseg?.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === this._metric));
  }

  _setMetric(m, send) {
    m = m === 'hum' ? 'hum' : 'temp';
    if (m === this._metric || !this._root) return;
    this._metric = m;
    this._syncMetric();
    this._syncLegend();
    this._floors.forEach((f) => { f.dirtyHeat = true; f.rooms.forEach((r) => (r._sz = null)); });
    this._renderPanel();
    this._dirty = true;
    this._kick();
    if (send && this._config.sync !== false) syncSend({ metric: m });
  }

  _setView(v, send) {
    if (!this._root) return;
    const ok = v === 'all' || this._floors.some((f) => f.index === v);
    if (!ok || v === this._view) return;
    this._view = v;
    if (this._hasPlan) {
      this._syncSeg();
      this._layoutFloors();
      this._syncLayout();
      this._fit(false);
    }
    this._renderPanel();
    if (send && this._config.sync !== false) syncSend({ view: v });
  }

  _receiveSync(d) {
    if (this._design || !this._root || this._config?.sync === false) return;
    if (d.metric && this._mode !== 'devices') this._setMetric(d.metric, false);
    if (d.view !== undefined && this._floors.length > 1) this._setView(d.view, false);
  }

  _averages() {
    const c = this._config;
    if (this._mode !== 'devices' && this._metric === 'hum') {
      let sT = 0, sN = 0;
      const per = this._floors.map((f) => {
        const v = f.rooms.map((r) => r.hum).filter((x) => x != null);
        sT += v.reduce((a, b) => a + b, 0); sN += v.length;
        return { name: f.name, v: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
      });
      return { avg: sN ? sT / sN : null, per, hum: true };
    }
    let sT = 0, sW = 0;
    const per = this._floors.map((f) => {
      let fT = 0, fW = 0;
      for (const r of f.rooms) {
        if (r.temp == null || r.cfg.include_in_average === false) continue;
        const w = c.average === 'simple' || !r.area ? 1 : r.area;
        fT += r.temp * w; fW += w;
      }
      sT += fT; sW += fW;
      return { name: f.name, v: fW ? fT / fW : null };
    });
    let avg = sW ? sT / sW : null;
    if (c.average_entity) avg = this._num(c.average_entity, true);
    return { avg, per };
  }

  _devText(d, hideTarget = false) {
    const t = this._t, st = d.state;
    if (!st.available) return t.unavailable;
    if (!st.on) return t.off;
    let s;
    if (st.idle) s = t.idle;
    else if (d.kind === 'fireplace') s = t.lit;
    else if (d.kind === 'heater') s = t.heating;
    else s = { heat: t.heating, cool: t.cooling, dry: t.dry, fan_only: t.fan, auto: t.auto }[st.mode] || t.on;
    if (st.target != null && !hideTarget) s += ` · ${t.target} ${this._fmt(st.target)}°`;
    if (st.power != null) s += ` · ${Math.round(st.power)} W`;
    return s;
  }

  _toggleable(d) {
    const id = d.cfg.entity;
    if (!id || d.cfg.control === false) return false;
    return ['switch', 'light', 'fan', 'input_boolean', 'climate', 'water_heater', 'humidifier'].includes(id.split('.')[0]);
  }

  _renderPanel() {
    if (!this._floors.length) return;
    if (this._mode === 'efficiency') { this._renderEff(); return; }
    const c = this._config, t = this._t;
    const { avg, per, hum } = this._averages();
    const u = hum ? '%' : '°';
    this._el.av.textContent = avg == null ? '—' : `${this._fmt(avg, hum ? 0 : 1)}${u}`;
    this._el.dot.style.setProperty('--c', hum ? cssTemp(avg, Number(c.humidity_min ?? 30), Number(c.humidity_max ?? 70), this._humLut) : cssTemp(avg, this._min ?? 19, this._max ?? 24, this._lut));
    this._el.fl.innerHTML = per.length > 1 ? per.map((p) => `<span>${this._esc(p.name)} <b>${p.v == null ? '—' : `${this._fmt(p.v, hum ? 0 : 1)}${u}`}</b></span>`).join('') : '';
    const out = this._outT;
    this._el.out.innerHTML = c.outside_sensor ? `<span class="od" style="--c:${cssTemp(out, this._min, this._max, this._lut)}"></span><span>${t.outside} <b>${this._fmt(out)}°</b></span>` : '';
    // equipamentos
    let shown = this._hasPlan ? this._floors.filter((f) => f.shown) : this._view === 'all' ? this._floors : this._floors.filter((f) => f.index === this._view);
    if (!shown.length) shown = this._floors;
    const devs = shown.flatMap((f) => f.devices.map((d, i) => ({ d, f, i })));
    const multi = shown.length > 1;
    this._el.dsec.style.display = devs.length && this._mode !== 'rooms' ? '' : 'none';
    this._el.rsec.style.display = this._mode === 'devices' ? 'none' : '';
    this._el.avgb.style.display = this._mode === 'devices' ? 'none' : '';
    const nOn = this._floors.reduce((s, f) => s + f.devices.filter((d) => d.state.on).length, 0);
    this._el.dn.textContent = nOn ? t.nOn(nOn) : t.allOff;
    const pend = this._pending || {};
    let lastF = null;
    this._el.devs.innerHTML = devs.map(({ d, f, i }) => {
      const st = d.state, key = `${f.index}:${i}`;
      const fh = multi && f !== lastF && f.name ? `<div class="fh">${this._esc(f.name)}</div>` : '';
      lastF = f;
      const col = devColor(d.kind, st);
      const tg = pend[key] ?? st.target;
      const climate = d.cfg.entity?.startsWith('climate.') && tg != null && this._toggleable(d);
      return `${fh}<div class="dev k-${d.kind} ${st.on && !st.idle ? 'on' : ''}" data-k="${key}" style="--c:${col}">
        <div class="ic" data-act="info">${svg(devIcon(d.kind, st))}</div>
        <div class="tx" data-act="info"><b>${this._esc(d.cfg.name || d.cfg.entity || '')}</b><span>${this._esc(this._devText(d, climate))}</span></div>
        ${this._toggleable(d) ? `<label class="sw"><input type="checkbox" data-act="tog" ${st.on ? 'checked' : ''} aria-label="${this._esc(d.cfg.name || '')}"><i></i></label>` : '<span></span>'}
        ${climate ? `<div class="stpr"><button class="stp" data-act="dn" aria-label="-">${svg('minus')}</button><span class="tgv">${this._fmt(tg)}°</span><button class="stp" data-act="up" aria-label="+">${svg('plus')}</button><span class="tgl">${t.target}</span></div>` : ''}
        </div>`;
    }).join('');
    // divisões
    if (this._graphs) {
      if (this._hist) this._sunTimeline(Date.now());
      this._el.rooms.classList.add('tiles');
      this._el.rooms.innerHTML = shown.flatMap((f) => {
        const rs = f.rooms.filter((r) => (this._metric === 'hum' ? r.cfg.humidity : r.cfg.sensor));
        return (multi && rs.length && f.name ? [`<div class="fh">${this._esc(f.name)}</div>`] : []).concat(rs.map((r) => {
          const devs = this._roomDevices(f, r);
          const icons = devs.map((d) => `<i class="${d.state.on ? 'on' : 'off'}" style="--c:${devColor(d.kind, d.state)}" title="${this._esc(`${d.cfg.name || ''} — ${d.state.on ? t.devOn : t.devOff}`)}">${svg(devIcon(d.kind, d.state))}</i>`).join('');
          const fac = this._roomFacades(f, r);
          const facTxt = fac?.length ? [...new Set(fac.sort((a, b) => b.len - a.len).map((x) => COMPASS_NAMES[Math.round(x.b / 45) % 8]))].join(' ') : '';
          const hm = this._metric === 'hum';
          const val = hm ? (r.hum == null ? '—' : this._fmt(r.hum, 0)) : r.temp == null ? '—' : this._fmt(r.temp);
          const side = hm ? (r.temp != null ? `<span class="hu">${this._fmt(r.temp)}°C</span>` : '') : c.show_humidity && r.hum != null ? `<span class="hu">${svg('drop')}${Math.round(r.hum)}%</span>` : '';
          const ent = hm ? r.cfg.humidity : r.cfg.sensor;
          const big = this._bigKey === r.key;
          const sp = this._spark(f, r, hm);
          return `<div class="tile rm${hm && !r.cfg.humidity ? ' nohum' : ''}${big ? ' big' : ''}" data-e="${this._esc(ent || r.cfg.sensor)}" data-k="${r.key}">
            <div class="th"><span class="tn">${this._esc(r.cfg.name || '')}${facTxt && this._hist?.sun ? `<em title="☀">${facTxt}</em>` : ''}</span><span class="ti">${icons}</span></div>
            <div class="tv"><b>${val}</b><small>${hm ? '%' : '°C'}</small>${side}</div>
            <div class="spw">${sp}${big ? this._sparkBig(f, r) : ''}</div></div>`;
        }));
      }).join('');
      const hrs = this._hist?.hours ?? Number(c.hours_to_show ?? 24);
      const S = this._hist?.sun;
      const tm = (ms) => new Date(ms).toLocaleTimeString(this._hass?.locale?.language || this._lang, { hour: '2-digit', minute: '2-digit' });
      const anyFac = S && shown.some((f) => f.rooms.some((r) => this._roomFacades(f, r)?.length));
      this._el.glg.innerHTML = `<span><i class="lon"></i>${t.devOn}</span><span><i class="loff"></i>${t.devOff}</span>`
        + (anyFac ? `<span><i class="lsun"></i>${t.sunLeg}</span><span><i class="lcld"></i>${t.cloudLeg}</span>` : '')
        + (S ? `<span><i class="lngt"></i>${t.nightLeg}</span>` : '')
        + (S?.rise && S?.set ? `<span class="lrs">${svg('sun')}↑ ${tm(S.rise)} · ↓ ${tm(S.set)}</span>` : '')
        + `<span class="lh">${t.lastH(hrs)}</span>`;
      return;
    }
    this._el.rooms.innerHTML = shown.flatMap((f) => {
      const rs = f.rooms.filter((r) => r.cfg.sensor);
      return (multi && rs.length && f.name ? [`<div class="fh">${this._esc(f.name)}</div>`] : []).concat(rs.map((r) =>
      `<div class="rm${this._hl === r.key ? ' hl' : ''}" data-e="${this._esc(r.cfg.sensor)}" data-k="${r.key}" style="--c:${cssTemp(r.temp, this._min, this._max, this._lut)}"><i></i><span class="nm">${this._esc(r.cfg.name || '')}</span><span class="v">${r.temp == null ? '—' : `${this._fmt(r.temp)}°`}${c.show_humidity && r.hum != null ? `<small>${Math.round(r.hum)}%</small>` : ''}</span></div>`));
    }).join('');
  }

  _devAt(key) {
    const [fi, di] = key.split(':').map(Number);
    return this._floors[fi]?.devices[di];
  }
  _onDevClick(e) {
    const row = e.target.closest('.dev');
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!row || !act) return;
    const d = this._devAt(row.dataset.k);
    if (!d) return;
    if (act === 'info') this._moreInfo(d.cfg.entity || d.cfg.power_entity);
    if (act === 'up' || act === 'dn') {
      const st = d.state, step = st.step || 0.5;
      this._pending = this._pending || {};
      const cur = this._pending[row.dataset.k] ?? st.target;
      if (cur == null) return;
      const v = Math.round((cur + (act === 'up' ? step : -step)) / step) * step;
      this._pending[row.dataset.k] = v;
      row.querySelector('.tgv').textContent = `${this._fmt(v)}°`;
      clearTimeout(this._tgTimer);
      this._tgTimer = setTimeout(() => {
        const p = this._pending;
        this._pending = {};
        for (const [k, val] of Object.entries(p)) {
          const dd = this._devAt(k);
          if (dd) this._hass?.callService('climate', 'set_temperature', { entity_id: dd.cfg.entity, temperature: val });
        }
      }, 700);
    }
  }
  _onDevChange(e) {
    const inp = e.target.closest('input[data-act="tog"]');
    if (!inp) return;
    const d = this._devAt(inp.closest('.dev').dataset.k);
    if (!d || !this._hass) return;
    const id = d.cfg.entity;
    if (id.startsWith('climate.')) this._hass.callService('climate', inp.checked ? 'turn_on' : 'turn_off', { entity_id: id });
    else this._hass.callService('homeassistant', inp.checked ? 'turn_on' : 'turn_off', { entity_id: id });
  }

  _syncMetric() {
    this._el.mseg?.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === this._metric));
    const t = this._t, k = this.shadowRoot.querySelector('.avg .k');
    if (k && this._mode !== 'devices') k.textContent = this._metric === 'hum' ? t.avgHum : (this._config.title || t.avg);
  }

  _syncSeg() {
    this._el.seg?.querySelectorAll('button').forEach((b) => {
      const v = b.dataset.v === 'all' ? 'all' : Number(b.dataset.v);
      b.classList.toggle('on', v === this._view);
    });
  }

  // ---------- Desenho ----------
  _kick() {
    if (this._raf || !this.isConnected) return;
    this._last = performance.now();
    this._raf = requestAnimationFrame((n) => this._frame(n));
  }

  _humRange() {
    const c = this._config;
    const lo = Number(c.humidity_min ?? 30), hi = Number(c.humidity_max ?? 70);
    return hi > lo ? [lo, hi] : [30, 70];
  }

  _computeHeat(f) {
    const hm = this._metric === 'hum';
    const val = hm ? (r) => r.hum : (r) => r.disp;
    const g = f.grid, blend = this._blend, lut = hm ? this._humLut : this._lut;
    const temps = g.sensors.map((sn) => val(f.rooms[sn.room]));
    const { field, tmp, wsum, wtmp, gw, gh, kern, rad, inside } = g;
    field.fill(0);
    wsum.fill(0);
    for (let k = 0; k < g.insideIdx.length; k++) {
      let num = 0, den = 0;
      for (let q = 0; q < g.sensors.length; q++) {
        const tv = temps[q];
        if (tv == null) continue;
        const w = g.sensors[q].w[k];
        num += w * tv; den += w;
      }
      const i = g.insideIdx[k];
      const tI = den > 0 ? num / den : null;
      const tR = g.room[i] >= 0 ? val(f.rooms[g.room[i]]) : null;
      const v = tR == null ? tI : tI == null ? tR : tR + (tI - tR) * blend;
      if (v != null) { field[i] = v; wsum[i] = 1; }
    }
    // suavização gaussiana só dentro da casa (convolução normalizada): superfície contínua entre divisões
    for (let y = 0; y < gh; y++) {
      const row = y * gw;
      for (let x = 0; x < gw; x++) {
        let a = 0, b = 0;
        for (let k = -rad; k <= rad; k++) {
          const xx = x + k;
          if (xx < 0 || xx >= gw) continue;
          const j = row + xx, kw = kern[k + rad] * wsum[j];
          a += field[j] * kw; b += kw;
        }
        tmp[row + x] = a; wtmp[row + x] = b;
      }
    }
    const data = g.img.data;
    const [min, max] = hm ? this._humRange() : [this._min ?? 19, this._max ?? 24];
    const outT = hm ? this._outH : this._outT;
    const outLi = outT != null ? lutIndex(outT, min, max) * 3 : 0;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x, o = i * 4;
        if (!inside[i]) {
          if (g.out[i] && outT != null) {
            data[o] = lut[outLi] * 0.6 + 102; data[o + 1] = lut[outLi + 1] * 0.6 + 102; data[o + 2] = lut[outLi + 2] * 0.6 + 102; data[o + 3] = 255;
          } else data[o + 3] = 0;
          continue;
        }
        let a = 0, b = 0;
        for (let k = -rad; k <= rad; k++) {
          const yy = y + k;
          if (yy < 0 || yy >= gh) continue;
          const j = yy * gw + x, kw = kern[k + rad];
          a += tmp[j] * kw; b += wtmp[j] * kw;
        }
        if (b <= 1e-6) { data[o + 3] = 0; continue; }
        const li = lutIndex(a / b, min, max) * 3;
        data[o] = lut[li]; data[o + 1] = lut[li + 1]; data[o + 2] = lut[li + 2]; data[o + 3] = 255;
      }
    }
    g.ctx.putImageData(g.img, 0, 0);
    f.dirtyHeat = false;
    f.lastHeat = performance.now();
  }

  _frame(now) {
    this._raf = 0;
    if (!this._hasPlan) return;
    if (!this.isConnected || !this._pw) return;
    const dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    const t = now / 1000;
    let busy = false;
    if (this._tween) {
      const tw = this._tween;
      tw.t = Math.min(1, tw.t + dt / 0.45);
      const e = 1 - (1 - tw.t) ** 3;
      this._vt = { s: tw.a.s + (tw.b.s - tw.a.s) * e, tx: tw.a.tx + (tw.b.tx - tw.a.tx) * e, ty: tw.a.ty + (tw.b.ty - tw.a.ty) * e };
      if (tw.t >= 1) this._tween = null;
      busy = true;
    }
    // transição suave de temperaturas
    const k = 1 - Math.exp(-dt * 3);
    for (const f of this._floors) {
      for (const r of f.rooms) {
        if (r.temp != null && r.disp != null && Math.abs(r.temp - r.disp) > 0.01) { r.disp += (r.temp - r.disp) * k; f.dirtyHeat = true; busy = true; }
        else if (r.temp != null) r.disp = r.temp;
      }
      if (f.shown && f.dirtyHeat) {
        if (!f.lastHeat || now - f.lastHeat > 90) this._computeHeat(f);
        else busy = true;
      }
    }
    const ctx = this._ctx, dpr = this._dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this._el.canvas.width, this._el.canvas.height);
    const { s, tx, ty } = this._vt;
    let lit = false;
    for (const f of this._floors) {
      if (!f.shown) continue;
      // terreno à volta da casa com a cor da temperatura exterior
      const hmG = this._metric === 'hum', outG = hmG ? this._outH : this._outT;
      if (outG != null && this._config.outside_ground !== false) {
        const [gMin, gMax] = hmG ? this._humRange() : [this._min, this._max];
        const li = lutIndex(outG, gMin, gMax) * 3, LUT = hmG ? this._humLut : this._lut;
        const pad = 0.45 * s;
        const gx = dpr * (tx + f.ox * s - pad), gy = dpr * (ty + f.oy * s - pad);
        const gw = dpr * (f.w * s + 2 * pad), gh = dpr * (f.d * s + 2 * pad);
        const BIG = this._el.canvas.width + gw + 400;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.shadowColor = `rgba(${LUT[li]},${LUT[li + 1]},${LUT[li + 2]},${Number(this._config.outside_opacity ?? 0.5)})`;
        ctx.shadowBlur = Math.max(10, 0.9 * s) * dpr;
        ctx.shadowOffsetX = BIG;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.roundRect(gx - BIG, gy, gw, gh, 14 * dpr);
        ctx.fill();
        ctx.restore();
      }
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (tx + f.ox * s), dpr * (ty + f.oy * s));
      // planta
      if (f.img) ctx.drawImage(f.img, 0, 0, f.w, f.d);
      else {
        ctx.fillStyle = '#fbfaf7';
        for (const r of f.rooms) { ctx.beginPath(); r.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); }
      }
      // calor
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(f.grid.canvas, 0, 0, f.grid.gw * CS, f.grid.gh * CS);
      ctx.restore();
      // divisão realçada
      const hr = f.rooms.find((r) => r.key === this._hl);
      if (hr) {
        ctx.save();
        ctx.beginPath();
        hr.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        ctx.fill();
        ctx.restore();
      }
      // equipamentos
      for (const d of f.devices) if (d.draw(ctx, t, dt)) busy = true;
      if (this._sel?.kind === 'device' && this._sel.floor === f.index && f.devices[this._sel.index]) {
        const d = f.devices[this._sel.index];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.a);
        ctx.strokeStyle = '#03a9f4';
        ctx.lineWidth = 0.045;
        ctx.setLineDash([0.12, 0.08]);
        ctx.strokeRect(-d.W / 2 - 0.14, d.off - 0.14, d.W + 0.28, d.D + 0.28 + (d.kind === 'fireplace' ? 0.24 : 0));
        ctx.restore();
      }
      // paredes e janelas
      if (this._config.draw_walls !== false && f.cfg.draw_walls !== false) {
      ctx.fillStyle = '#212327';
      ctx.beginPath();
      for (const p of f.wallPolys) { p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
      ctx.fill();
      ctx.fillStyle = '#cfe0f3';
      ctx.strokeStyle = '#8fb3dc';
      ctx.lineWidth = 0.02;
      for (const p of f.windowPolys) {
        ctx.beginPath();
        p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      }
      if (this._drawSunFacades(ctx, f)) lit = true;
    }
    const litK = lit ? (this._weatherNow() >= 0.25 ? 'sun' : 'cloud') : '';
    if (litK !== this._sunLit) { this._sunLit = litK; this._renderCompass(true); }
    this._placeOverlays();
    this._dirty = false;
    if (busy) this._raf = requestAnimationFrame((n) => this._frame(n));
  }

  _placeOverlays() {
    const { s, tx, ty } = this._vt;
    const narrow = this._root.classList.contains('narrow');
    const showT = this._view === 'all' && this._floors.filter((f) => f.shown).length > 1;
    for (const f of this._floors) {
      const X = (x) => tx + (f.ox + x) * s, Y = (y) => ty + (f.oy + y) * s;
      f.title.style.display = f.shown && showT ? '' : 'none';
      if (f.shown && showT) f.title.style.transform = `translate(${X(f.w / 2)}px, ${Y(-0.12)}px) translate(-50%,-100%)`;
      for (const r of f.rooms) {
        if (!r.el) continue;
        r.el.style.display = f.shown ? '' : 'none';
        if (!f.shown) continue;
        r.el.style.transform = `translate(${X(r.spos[0])}px, ${Y(r.spos[1])}px) translate(-50%,-50%)`;
        const tt = r.el.firstElementChild;
        const hmC = this._metric === 'hum';
        r.el.classList.toggle('nohum', hmC && r.hum == null);
        const txt = hmC ? (r.hum == null ? '—' : `${Math.round(r.hum)}%`) : r.temp == null ? '—' : `${this._fmt(r.temp)}°`;
        if (tt.textContent !== txt) { tt.textContent = txt; r._sz = null; }
        const h = r.el.children[1];
        const ht = hmC ? (r.temp != null ? `${this._fmt(r.temp)}°` : '') : this._config.show_humidity && r.hum != null ? `${svg('drop')}${Math.round(r.hum)}%` : '';
        if (h.innerHTML !== ht) { h.innerHTML = ht; h.style.display = ht ? '' : 'none'; r._sz = null; }
      }
    }
    // rectângulos ocupados pelas etiquetas das divisões
    const taken = [];
    for (const f of this._floors) {
      if (!f.shown) continue;
      for (const r of f.rooms) {
        if (!r.el) continue;
        if (!r._sz) r._sz = [r.el.offsetWidth, r.el.offsetHeight];
        const [w, h] = r._sz;
        const cx = tx + (f.ox + r.spos[0]) * s, cy = ty + (f.oy + r.spos[1]) * s;
        taken.push([cx - w / 2 - 4, cy - h / 2 - 4, cx + w / 2 + 4, cy + h / 2 + 4]);
      }
    }
    // os próprios aparelhos também contam como ocupados (a etiqueta não os tapa)
    for (const f of this._floors) {
      if (!f.shown) continue;
      for (const d of f.devices) {
        const xs = [], ys = [];
        for (const [lx, ly] of [[-d.W / 2 - 0.08, d.off - 0.08], [d.W / 2 + 0.08, d.off - 0.08], [-d.W / 2 - 0.08, d.off + d.D + 0.1], [d.W / 2 + 0.08, d.off + d.D + 0.1]]) {
          const [wx, wy] = d.world(lx, ly);
          xs.push(tx + (f.ox + wx) * s); ys.push(ty + (f.oy + wy) * s);
        }
        taken.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
      }
    }
    const overlap = (a) => taken.reduce((sum, b) => sum + Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), 0);
    for (const f of this._floors) {
      const X = (x) => tx + (f.ox + x) * s, Y = (y) => ty + (f.oy + y) * s;
      for (const d of f.devices) {
        const mode = this._design ? 'all' : this._config.device_labels;
        const show = f.shown && mode !== 'none' && (mode === 'all' || d.state.on);
        d.el.style.display = show ? '' : 'none';
        if (!show) continue;
        d.el.style.setProperty('--c', devColor(d.kind, d.state));
        d.el.classList.toggle('run', !!(d.state.on && !d.state.idle));
        const st = d.state, t = this._t;
        const label = st.idle ? t.idle : !st.on ? t.off : d.kind === 'fireplace' ? t.lit : d.kind === 'heater' ? t.on : ({ heat: t.heating, cool: t.cooling, dry: t.dry, fan_only: t.fan, auto: t.auto }[st.mode] || t.on);
        const extra = st.target != null ? `<span class="sep"></span><span class="tg">${this._fmt(st.target)}°</span>` : st.power != null && !narrow ? `<span class="sep"></span><span class="tg">${Math.round(st.power)} W</span>` : '';
        const html = this._design
          ? `<span class="i">${svg(devIcon(d.kind, st))}</span><span>${this._esc(d.cfg.name || d.cfg.entity || '?')}</span>`
          : `<span class="i">${svg(devIcon(d.kind, st))}</span>${narrow ? '' : `<span>${label}</span>`}${extra}`;
        if (d._html !== html) { d.el.innerHTML = html; d._html = html; d._sz = null; }
        if (!d._sz) d._sz = [d.el.offsetWidth, d.el.offsetHeight];
        const [w, h] = d._sz;
        const front = d.off + d.D + (d.kind === 'fireplace' ? 0.3 : 0.05);
        // meia-largura da etiqueta medida nos eixos do aparelho (que pode estar rodado)
        const ca = Math.abs(Math.cos(d.a)), sa = Math.abs(Math.sin(d.a));
        const gapM = ((ca * h + sa * w) / 2 + 6) / s;
        const side = ((ca * w + sa * h) / 2 + 8) / s;
        const cands = [[0, front + gapM], [side * 0.9, front + gapM], [-side * 0.9, front + gapM], [d.W / 2 + side, d.off + d.D / 2], [-(d.W / 2 + side), d.off + d.D / 2], [0, front + gapM + 0.8], [side, front + gapM + 0.8], [-side, front + gapM + 0.8]];
        let pos = null, best = Infinity;
        for (const [lx, ly] of cands) {
          const [wx, wy] = d.world(lx, ly);
          const cx = X(wx), cy = Y(wy);
          const rc = [cx - w / 2 - 3, cy - h / 2 - 3, cx + w / 2 + 3, cy + h / 2 + 3];
          const outside = cx - w / 2 < 0 || cx + w / 2 > this._pw || cy - h / 2 < 0 || cy + h / 2 > this._ph;
          const cost = overlap(rc) + (outside ? 1e6 : 0);
          if (cost < best) { best = cost; pos = [cx, cy, rc]; }
          if (cost === 0) break;
        }
        taken.push(pos[2]);
        d.el.style.transform = `translate(${pos[0]}px, ${pos[1]}px) translate(-50%,-50%)`;
      }
    }
  }

  _fmt(v, dgt = 1) {
    if (v == null || !isFinite(v)) return '—';
    const lang = this._hass?.locale?.language || this._hass?.language || 'pt-PT';
    try { return new Intl.NumberFormat(lang, { minimumFractionDigits: dgt, maximumFractionDigits: dgt }).format(v); } catch (e) { return Number(v).toFixed(dgt); }
  }
  _esc(s) {
    return String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  }
}

// ---------- Editor visual ----------
const ET = {
  pt: {
    tip: 'Toca num sensor ou equipamento para o escolher. Arrasta-o para o mudar de sítio — os equipamentos encostam-se sozinhos à parede mais próxima, virados para dentro da divisão. Roda a rosa dos ventos (ao lado da legenda) até o N apontar para Norte.',
    rooms: 'Divisões', devices: 'Equipamentos', add: 'Adicionar equipamento', del: 'Apagar este equipamento', general: 'Geral',
    none: 'Escolhe uma divisão ou um equipamento na planta ou na lista acima.', name: 'Nome', sensor: 'Sensor de temperatura',
    humidity: 'Sensor de humidade (opcional)', type: 'Tipo', entity: 'Entidade que liga/desliga (AC, interruptor…)', power: 'Sensor de potência (opcional)',
    facing: 'Virado para', size: 'Largura (m)', outside: 'Sensor de temperatura exterior', north: 'Norte na planta (0° = para cima, 90° = para a direita) — ou arrasta a rosa dos ventos na planta', min: 'Abaixo desta temperatura fica tudo azul (vazio = 19)',
    max: 'Acima desta temperatura fica tudo vermelho (vazio = 24)', names: 'Mostrar nomes das divisões na planta', ac: 'Ar condicionado',
    heater: 'Aquecedor / toalheiro', fireplace: 'Lareira', up: 'Cima', down: 'Baixo', left: 'Esquerda', right: 'Direita',
    room: 'Divisão (para os gráficos)', roomAuto: (n) => `Automática — ${n}`, roomNone: 'Nenhuma',
    noSensor: 'sem sensor', newDev: 'Novo equipamento', choose: '— escolher —', controls: 'Mostrar o painel (média, equipamentos, divisões) ao lado da planta',
  },
  en: {
    tip: 'Tap a sensor or device to select it. Drag it to move it — devices snap to the nearest wall, facing into the room. Turn the compass (next to the legend) until N points North.',
    rooms: 'Rooms', devices: 'Devices', add: 'Add device', del: 'Delete this device', general: 'General',
    none: 'Pick a room or a device on the plan or in the list above.', name: 'Name', sensor: 'Temperature sensor',
    humidity: 'Humidity sensor (optional)', type: 'Type', entity: 'Entity that turns it on/off (AC, switch…)', power: 'Power sensor (optional)',
    facing: 'Facing', size: 'Width (m)', outside: 'Outside temperature sensor', north: 'North on the plan (0° = up, 90° = right) — or drag the compass rose on the plan', min: 'Everything below this is blue (empty = 19)',
    max: 'Everything above this is red (empty = 24)', names: 'Show room names on the plan', ac: 'Air conditioner',
    heater: 'Heater / towel rail', fireplace: 'Fireplace', up: 'Up', down: 'Down', left: 'Left', right: 'Right',
    room: 'Room (for the graphs)', roomAuto: (n) => `Automatic — ${n}`, roomNone: 'None',
    noSensor: 'no sensor', newDev: 'New device', choose: '— choose —', controls: 'Show the panel (average, devices, rooms) next to the plan',
  },
};

const isTemp = (id, st) => id.startsWith('climate.') || (id.startsWith('sensor.') && (st.attributes?.device_class === 'temperature' || /°\s?[CF]/.test(st.attributes?.unit_of_measurement || '')));
const isHum = (id, st) => id.startsWith('sensor.') && (st.attributes?.device_class === 'humidity' || (st.attributes?.unit_of_measurement === '%' && /humid/i.test(id)));
const isPower = (id, st) => id.startsWith('sensor.') && (st.attributes?.device_class === 'power' || /^k?W$/.test(st.attributes?.unit_of_measurement || ''));
const DEV_DOMAINS = ['climate', 'switch', 'light', 'fan', 'input_boolean', 'water_heater', 'humidifier', 'binary_sensor'];
const isDev = (id) => DEV_DOMAINS.includes(id.split('.')[0]);

const ECSS = `
:host { display:block; }
.ed { display:flex; flex-direction:column; gap:12px; font-family: var(--ha-font-family-body, system-ui, sans-serif); color: var(--primary-text-color); }
.tip { margin:0; font-size:13px; line-height:1.45; color: var(--secondary-text-color); }
.seg { display:flex; background: var(--secondary-background-color, rgba(0,0,0,.05)); border-radius:12px; padding:3px; }
.seg button { flex:1; font:inherit; font-size:13px; font-weight:600; border:0; background:transparent; color:inherit; padding:8px 6px; border-radius:9px; cursor:pointer; }
.seg button.on { background: var(--card-background-color, #fff); box-shadow:0 1px 4px rgba(0,0,0,.14); }
.host { border:1px solid var(--divider-color, rgba(0,0,0,.12)); border-radius:14px; overflow:hidden; }
.lh { font-size:12px; font-weight:700; letter-spacing:.5px; text-transform:uppercase; opacity:.7; margin:2px 2px 6px; }
.chips { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px; }
.chip { font:inherit; font-size:13px; border:1px solid var(--divider-color, rgba(0,0,0,.15)); background: var(--card-background-color, #fff); color:inherit; border-radius:999px; padding:6px 11px; cursor:pointer; }
.chip.on { background: var(--primary-color, #03a9f4); border-color: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
.chip.muted { opacity:.65; }
.chip.add { border-style:dashed; }
.form, .gform { display:flex; flex-direction:column; gap:10px; }
.none { margin:0; font-size:13px; color: var(--secondary-text-color); }
.fb label { display:flex; flex-direction:column; gap:4px; font-size:12.5px; font-weight:600; color: var(--secondary-text-color); margin-bottom:10px; }
.fb input, .fb select { font:inherit; font-size:15px; padding:9px 10px; border-radius:8px; border:1px solid var(--divider-color, rgba(0,0,0,.2)); background: var(--card-background-color, #fff); color: var(--primary-text-color); }
.fb .cb { flex-direction:row; align-items:center; gap:8px; }
.del { font:inherit; font-size:13px; font-weight:600; align-self:flex-start; border:1px solid var(--error-color, #db4437); color: var(--error-color, #db4437); background:transparent; border-radius:8px; padding:8px 12px; cursor:pointer; }
details.gen { border-top:1px solid var(--divider-color, rgba(0,0,0,.12)); padding-top:10px; }
details.gen summary { cursor:pointer; font-weight:600; font-size:14px; margin-bottom:10px; }
.ver { margin:0; font-size:11px; color: var(--secondary-text-color); text-align:right; }
`;

class HomeHeatmapCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._floor = 0;
    this._sel = null;
    this._hasForm = !!customElements.get('ha-form');
  }
  get _t() {
    const l = String(this._hass?.locale?.language || this._hass?.language || 'en').toLowerCase();
    return ET[l.startsWith('pt') ? 'pt' : 'en'];
  }
  setConfig(config) {
    const json = JSON.stringify(config);
    if (json === this._json) return;
    this._json = json;
    this._config = JSON.parse(json);
    if (this._floor >= (this._config.floors?.length || 0)) this._floor = 0;
    this._render();
  }
  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    if (this._card) this._card.hass = h;
    this.shadowRoot.querySelectorAll('ha-form').forEach((f) => (f.hass = h));
    if (first && this._config) this._render();
  }
  connectedCallback() {
    this._ensureForm().then((ok) => {
      if (ok !== this._hasForm) { this._hasForm = ok; this._renderForm(); this._renderGeneral(); }
    });
  }

  async _ensureForm() {
    if (customElements.get('ha-form')) return true;
    try {
      const helpers = await window.loadCardHelpers?.();
      if (helpers) {
        const c = await helpers.createCardElement({ type: 'entities', entities: [] });
        await c?.constructor?.getConfigElement?.();
      }
    } catch (e) { /* sem ajudas do HA */ }
    await Promise.race([customElements.whenDefined('ha-form'), new Promise((r) => setTimeout(r, 2000))]);
    return !!customElements.get('ha-form');
  }

  _emit() {
    this._json = JSON.stringify(this._config);
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: JSON.parse(this._json) }, bubbles: true, composed: true }));
  }

  _esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  }

  _floorCfg() { return this._config.floors[this._floor]; }

  _render() {
    if (!this._config || !Array.isArray(this._config.floors)) return;
    const t = this._t, floors = this._config.floors;
    this.shadowRoot.innerHTML = `<style>${ECSS}</style>
      <div class="ed">
        <p class="tip">${t.tip}</p>
        ${floors.length > 1 ? `<div class="seg">${floors.map((fl, i) => `<button data-f="${i}" class="${i === this._floor ? 'on' : ''}">${this._esc(fl.name || `Piso ${i}`)}</button>`).join('')}</div>` : ''}
        <div class="host"></div>
        <div class="lists"></div>
        <div class="form"></div>
        <details class="gen"><summary>${t.general}</summary><div class="gform"></div></details>
        <p class="ver">Home Heatmap Card v${VERSION}</p>
      </div>`;
    const $ = (q) => this.shadowRoot.querySelector(q);
    $('.seg')?.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-f]');
      if (!b) return;
      this._floor = Number(b.dataset.f);
      this._sel = null;
      this._render();
    });
    $('.lists').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.act === 'add') return this._addDevice();
      this._sel = { kind: b.dataset.k, index: Number(b.dataset.i) };
      this._syncSel();
    });
    // planta em modo de desenho
    const card = document.createElement('home-heatmap-card');
    card.design = true;
    try {
      card.setConfig({ ...this._config, view: this._floor, controls: false, layout: 'stacked', remember_estimate: false });
    } catch (e) {
      $('.host').textContent = String(e.message || e);
      return;
    }
    card.addEventListener('hh-select', (e) => {
      const d = e.detail;
      this._sel = d.kind ? { kind: d.kind, index: d.index } : null;
      this._syncSel();
    });
    card.addEventListener('hh-north', (e) => {
      this._config.north = e.detail.north;
      delete this._config.sunrise;
      delete this._config.sunset;
      this._emit();
      this._renderGeneral();
    });
    card.addEventListener('hh-move', (e) => {
      const d = e.detail, fl = this._floorCfg();
      if (d.kind === 'room') fl.rooms[d.index].sensor_position = d.position;
      else {
        const dv = fl.devices[d.index];
        dv.position = d.position;
        if (d.facing) dv.facing = d.facing;
        delete dv.rotation;
        delete dv.offset;
      }
      this._sel = { kind: d.kind, index: d.index };
      this._emit();
      this._syncSel();
    });
    if (this._hass) card.hass = this._hass;
    $('.host').appendChild(card);
    this._card = card;
    this._syncSel();
    this._renderGeneral();
  }

  _refreshCard() {
    if (!this._card) return;
    try { this._card.setConfig({ ...this._config, view: this._floor, controls: false, layout: 'stacked', remember_estimate: false }); } catch (e) { return; }
    if (this._hass) this._card.hass = this._hass;
    this._card.select(this._sel ? { ...this._sel, floor: this._floor } : null);
  }

  _syncSel() {
    const t = this._t, fl = this._floorCfg() || {};
    const s = this._sel;
    const lists = this.shadowRoot.querySelector('.lists');
    if (lists) {
      lists.innerHTML = `<div class="lh">${t.rooms}</div><div class="chips">${(fl.rooms || []).map((r, i) => `<button class="chip ${s?.kind === 'room' && s.index === i ? 'on' : ''} ${r.sensor ? '' : 'muted'}" data-k="room" data-i="${i}">${this._esc(r.name || '?')}${r.sensor ? '' : ` · ${t.noSensor}`}</button>`).join('')}</div>
        <div class="lh">${t.devices}</div><div class="chips">${(fl.devices || []).map((d, i) => `<button class="chip ${s?.kind === 'device' && s.index === i ? 'on' : ''}" data-k="device" data-i="${i}">${this._esc(d.name || d.entity || '?')}</button>`).join('')}<button class="chip add" data-act="add">+ ${t.add}</button></div>`;
    }
    this._card?.select(s ? { ...s, floor: this._floor } : null);
    this._renderForm();
  }

  _addDevice() {
    const fl = this._floorCfg();
    fl.devices = fl.devices || [];
    const w = Number(fl.width) || 10, d = Number(fl.depth) || 8;
    fl.devices.push({ type: 'ac', name: this._t.newDev, position: [Math.round(w * 50) / 100, Math.round(d * 50) / 100], facing: 'down' });
    this._sel = { kind: 'device', index: fl.devices.length - 1 };
    this._emit();
    this._refreshCard();
    this._syncSel();
  }

  // formulário: ha-form do HA (com pesquisa de entidades) ou campos simples
  _form(schema, data, onChange) {
    const t = this._t;
    if (this._hasForm) {
      const f = document.createElement('ha-form');
      const labels = Object.fromEntries(schema.map((x) => [x.name, x.label]));
      f.computeLabel = (x) => labels[x.name] || x.name;
      f.hass = this._hass;
      f.data = data;
      f.schema = schema.map(({ label, pick, ...rest }) => rest);
      f.addEventListener('value-changed', (e) => onChange({ ...e.detail.value }));
      return f;
    }
    const box = document.createElement('div');
    box.className = 'fb';
    const states = this._hass?.states || {};
    for (const x of schema) {
      const lab = document.createElement('label');
      const val = data[x.name];
      if (x.selector.entity) {
        const ids = Object.keys(states).filter((id) => x.pick(id, states[id])).sort((a, b) => String(states[a].attributes?.friendly_name || a).localeCompare(String(states[b].attributes?.friendly_name || b)));
        if (val && !ids.includes(val)) ids.unshift(val);
        lab.innerHTML = `${this._esc(x.label)}<select data-n="${x.name}"><option value="">${t.choose}</option>${ids.map((id) => `<option value="${this._esc(id)}" ${id === val ? 'selected' : ''}>${this._esc(states[id]?.attributes?.friendly_name || id)} (${this._esc(id)})</option>`).join('')}</select>`;
      } else if (x.selector.select) {
        lab.innerHTML = `${this._esc(x.label)}<select data-n="${x.name}">${x.selector.select.options.map((o) => `<option value="${o.value}" ${o.value === val ? 'selected' : ''}>${this._esc(o.label)}</option>`).join('')}</select>`;
      } else if (x.selector.boolean) {
        lab.className = 'cb';
        lab.innerHTML = `<input type="checkbox" data-n="${x.name}" ${val ? 'checked' : ''}>${this._esc(x.label)}`;
      } else if (x.selector.number) {
        lab.innerHTML = `${this._esc(x.label)}<input type="number" inputmode="decimal" step="${x.selector.number.step ?? 'any'}" data-n="${x.name}" value="${val ?? ''}">`;
      } else {
        lab.innerHTML = `${this._esc(x.label)}<input type="text" data-n="${x.name}" value="${this._esc(val ?? '')}">`;
      }
      box.appendChild(lab);
    }
    box.addEventListener('change', () => {
      const out = {};
      box.querySelectorAll('[data-n]').forEach((el) => {
        const n = el.dataset.n;
        if (el.type === 'checkbox') out[n] = el.checked;
        else if (el.type === 'number') out[n] = el.value === '' ? undefined : Number(el.value);
        else out[n] = el.value;
      });
      onChange(out);
    });
    return box;
  }

  _apply(target, data, keys) {
    for (const k of keys) {
      const v = data[k];
      if (v === undefined || v === null || v === '' || (typeof v === 'number' && !isFinite(v))) delete target[k];
      else target[k] = v;
    }
  }

  _renderForm() {
    const box = this.shadowRoot.querySelector('.form');
    if (!box) return;
    box.innerHTML = '';
    const t = this._t, s = this._sel, fl = this._floorCfg();
    if (!s || !fl) { box.innerHTML = `<p class="none">${t.none}</p>`; return; }
    if (s.kind === 'room') {
      const r = fl.rooms?.[s.index];
      if (!r) return;
      const schema = [
        { name: 'name', label: t.name, selector: { text: {} } },
        { name: 'sensor', label: t.sensor, pick: isTemp, selector: { entity: { filter: [{ domain: 'sensor', device_class: 'temperature' }, { domain: 'climate' }] } } },
        { name: 'humidity', label: t.humidity, pick: isHum, selector: { entity: { filter: { domain: 'sensor', device_class: 'humidity' } } } },
      ];
      box.appendChild(this._form(schema, { name: r.name, sensor: r.sensor, humidity: r.humidity }, (d) => {
        this._apply(r, d, ['name', 'sensor', 'humidity']);
        this._emit();
        this._refreshCard();
        this._syncLists();
      }));
      return;
    }
    const dv = fl.devices?.[s.index];
    if (!dv) return;
    const schema = [
      { name: 'name', label: t.name, selector: { text: {} } },
      { name: 'type', label: t.type, selector: { select: { mode: 'dropdown', options: [{ value: 'ac', label: t.ac }, { value: 'heater', label: t.heater }, { value: 'fireplace', label: t.fireplace }] } } },
      { name: 'entity', label: t.entity, pick: (id) => isDev(id), selector: { entity: { filter: { domain: DEV_DOMAINS } } } },
      { name: 'power_entity', label: t.power, pick: isPower, selector: { entity: { filter: { domain: 'sensor', device_class: 'power' } } } },
      { name: 'facing', label: t.facing, selector: { select: { mode: 'dropdown', options: [{ value: 'down', label: t.down }, { value: 'up', label: t.up }, { value: 'left', label: t.left }, { value: 'right', label: t.right }] } } },
      { name: 'size', label: t.size, selector: { number: { min: 0.3, max: 2.5, step: 0.05, mode: 'box' } } },
    ];
    // divisão: automática (pela posição) ou escolhida
    const cf = this._card?._floors?.find((f) => f.index === this._floor);
    const cd = cf?.devices?.[s.index];
    const auto = cd ? this._card._autoRoom(cf, cd) : null;
    const roomNames = [...new Set((fl.rooms || []).map((r) => r.name).filter(Boolean))];
    schema.splice(4, 0, { name: 'room', label: t.room, selector: { select: { mode: 'dropdown', options: [
      { value: '__auto', label: t.roomAuto(auto?.cfg?.name || t.roomNone) },
      ...roomNames.map((n) => ({ value: n, label: n })),
      { value: 'none', label: t.roomNone },
    ] } } });
    const data = { name: dv.name, type: kindOf(dv), entity: dv.entity, power_entity: dv.power_entity, room: dv.room == null || dv.room === '' ? '__auto' : String(dv.room), facing: dv.facing || 'down', size: dv.size };
    box.appendChild(this._form(schema, data, (d) => {
      if ('room' in d) {
        if (!d.room || d.room === '__auto') delete dv.room;
        else dv.room = d.room;
        delete d.room;
      }
      if (d.facing && d.facing !== dv.facing) delete dv.rotation;
      this._apply(dv, d, ['name', 'type', 'entity', 'power_entity', 'facing', 'size']);
      this._emit();
      this._refreshCard();
      this._syncLists();
    }));
    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = t.del;
    del.addEventListener('click', () => {
      fl.devices.splice(s.index, 1);
      this._sel = null;
      this._emit();
      this._refreshCard();
      this._syncSel();
    });
    box.appendChild(del);
  }

  _syncLists() {
    // atualiza só os nomes nas listas, sem refazer o formulário (mantém o foco)
    const fl = this._floorCfg(), t = this._t;
    this.shadowRoot.querySelectorAll('.lists .chip[data-k]').forEach((b) => {
      const i = Number(b.dataset.i);
      if (b.dataset.k === 'room') {
        const r = fl.rooms[i];
        if (r) { b.textContent = `${r.name || '?'}${r.sensor ? '' : ` · ${t.noSensor}`}`; b.classList.toggle('muted', !r.sensor); }
      } else {
        const d = fl.devices[i];
        if (d) b.textContent = d.name || d.entity || '?';
      }
    });
  }

  _renderGeneral() {
    const box = this.shadowRoot.querySelector('.gform');
    if (!box) return;
    box.innerHTML = '';
    const t = this._t, c = this._config;
    const schema = [
      { name: 'outside_sensor', label: t.outside, pick: isTemp, selector: { entity: { filter: [{ domain: 'sensor', device_class: 'temperature' }, { domain: 'weather' }, { domain: 'climate' }] } } },
      { name: 'min_temp', label: t.min, selector: { number: { min: -10, max: 40, step: 0.5, mode: 'box' } } },
      { name: 'max_temp', label: t.max, selector: { number: { min: -10, max: 45, step: 0.5, mode: 'box' } } },
      { name: 'show_room_names', label: t.names, selector: { boolean: {} } },
      { name: 'controls', label: t.controls, selector: { boolean: {} } },
      { name: 'north', label: t.north, selector: { number: { min: 0, max: 355, step: 5, mode: 'slider', unit_of_measurement: '°' } } },
    ];
    box.appendChild(this._form(schema, { outside_sensor: c.outside_sensor, min_temp: c.min_temp, max_temp: c.max_temp, show_room_names: !!c.show_room_names, controls: c.controls !== false, north: c.north }, (d) => {
      if (d.north !== c.north && d.north != null) { delete c.sunrise; delete c.sunset; }
      this._apply(c, d, ['outside_sensor', 'min_temp', 'max_temp', 'north']);
      if (d.show_room_names) c.show_room_names = true; else delete c.show_room_names;
      if (d.controls === false) c.controls = false; else delete c.controls;
      this._emit();
      this._refreshCard();
    }));
  }
}

if (!customElements.get('home-heatmap-card-editor')) customElements.define('home-heatmap-card-editor', HomeHeatmapCardEditor);

// Cartões só de lista: equipamentos e temperaturas (mesmo YAML, sem planta)
class HomeHeatmapDevicesCard extends HomeHeatmapCard {
  static get defaultMode() { return 'devices'; }
  static get getConfigElement() { return undefined; }
  static getStubConfig() { return {}; }
  getGridOptions() { return { columns: 6, min_columns: 4, rows: 'auto' }; }
  getCardSize() { return 4; }
}
class HomeHeatmapEfficiencyCard extends HomeHeatmapCard {
  static get defaultMode() { return 'efficiency'; }
  static get getConfigElement() { return undefined; }
  static getStubConfig() { return {}; }
  getGridOptions() { return { columns: 6, min_columns: 4, rows: 'auto' }; }
  getCardSize() { return 5; }
}
class HomeHeatmapRoomsCard extends HomeHeatmapCard {
  static get defaultMode() { return 'rooms'; }
  static get getConfigElement() { return undefined; }
  static getStubConfig() { return {}; }
  getGridOptions() { return { columns: 6, min_columns: 4, rows: 'auto' }; }
  getCardSize() { return 4; }
}

if (!customElements.get('home-heatmap-card')) {
  customElements.define('home-heatmap-card', HomeHeatmapCard);
  customElements.define('home-heatmap-devices-card', HomeHeatmapDevicesCard);
  customElements.define('home-heatmap-rooms-card', HomeHeatmapRoomsCard);
  customElements.define('home-heatmap-efficiency-card', HomeHeatmapEfficiencyCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'home-heatmap-devices-card', name: 'Casa — equipamentos', description: 'Lista de AC, aquecedores e lareira com interruptores (usa a configuração do cartão da planta)', preview: false });
  window.customCards.push({ type: 'home-heatmap-efficiency-card', name: 'Casa — eficiência', description: 'Retenção de calor e ganho solar da casa e de cada divisão (usa a configuração do cartão da planta)', preview: false });
  window.customCards.push({ type: 'home-heatmap-rooms-card', name: 'Casa — temperaturas', description: 'Média da casa e gráfico de cada divisão (usa a configuração do cartão da planta)', preview: false });
  window.customCards.push({ type: 'home-heatmap-card', name: 'Casa — mapa de calor', description: 'Planta com temperatura por divisão, média da casa e equipamentos animados', preview: false });
  console.info(`%c CASA %c mapa de calor v${VERSION} `, 'background:#f39f5c;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px', 'background:#1f2328;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px');
}

export { HomeHeatmapCard, buildGrid, resolveState };
