/* 公共工具：随机数、缓动、调色板、时间轴、烟花与流星的确定性排程（V21 美术升级版） */
(function () {
  const U = {};

  U.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.hash = function (a, b, c) {
    let h = (a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 2147483647;
    h = (h ^ (h >>> 13)) * 1274126177;
    h = h ^ (h >>> 16);
    return ((h >>> 0) % 1000003) / 1000003;
  };
  U.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  U.easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  U.easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  U.easeInOutSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
  U.easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  U.hex = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

  // V27 高定深邃珠宝调色板：午夜皇家蓝宝/勃艮第玫瑰红底 × 剔透高亮外梢 × 暖金对比
  U.PALETTES = {
    green:    { name: '经典绿',   dot: '#3fcf86', base: '#0a442d', light: '#7fe6b5', ribbon: '#ffc76a' },
    ice:      { name: '冰蓝',     dot: '#4ab8ff', base: '#041842', light: '#4ab8ff', ribbon: '#7bd2ff' },
    sakura:   { name: '樱花粉',   dot: '#f4a6c8', base: '#7f3354', light: '#ffcce2', ribbon: '#ff9fca' },
    rose:     { name: '星钻玫瑰', dot: '#ff9ece', base: '#4c0b34', light: '#ff8ec8', ribbon: '#ffb7dc' },
    champagne:{ name: '香槟金',   dot: '#f6cf6a', base: '#6e5222', light: '#f4db9e', ribbon: '#ffd27a' },
    mint:     { name: '薄荷绿',   dot: '#7ee6c4', base: '#155c4d', light: '#93f0d2', ribbon: '#86f0cd' },
    lavender: { name: '薰衣草紫', dot: '#b9a2f5', base: '#44357e', light: '#d0c2ff', ribbon: '#b9a0ff' },
    berry:    { name: '莓红',     dot: '#f2707c', base: '#702030', light: '#f5a5b0', ribbon: '#ff7f8c' },
  };
  U.CYCLE = ['green', 'ice', 'mint', 'lavender', 'sakura', 'berry', 'champagne'];
  U.CYCLE_START = 14.5;
  U.CYCLE_HOLD = 0.85;
  U.CYCLE_FADE = 0.55;

  U.colorAt = function (mode, t) {
    if (mode !== 'random') return { a: mode, b: mode, mix: 0, idx: -1 };
    if (t < U.CYCLE_START) return { a: 'green', b: 'green', mix: 0, idx: -1 };
    const per = U.CYCLE_HOLD + U.CYCLE_FADE;
    const k = (t - U.CYCLE_START) / per;
    const i = Math.floor(k);
    const f = (k - i) * per;
    return { a: U.CYCLE[i % U.CYCLE.length], b: U.CYCLE[(i + 1) % U.CYCLE.length], mix: U.smooth(U.CYCLE_HOLD, per, f), idx: i };
  };

  // V26 极尽繁华电影级四幕开场时间轴（秒）：双星坠地大星盘 -> 宝石树骨与双龙螺旋冲顶 -> 3D加冕星环金雨 -> 礼花迎鹿
  U.T = {
    wish0: 0.25, wish1: 1.18,
    portal0: 1.12, portal1: 5.10,
    ring0: 1.25, ring1: 3.65,
    ribbon0: 1.18, ribbon1: 3.72,
    tree0: 1.38, tree1: 3.92,
    starForm0: 3.55, starForm1: 4.55,
    garland0: 3.80, garland1: 5.15,
    orn0: 4.05, orn1: 5.65,
    bulbs0: 4.25, bulbs1: 5.55,
    text0: 5.45,
    fw0: 4.35,
    meteor0: 1.4,
    pan0: 3.6, pan1: 8.5,
  };

  // 烟花（V26 首轮左右槽位紧凑齐放，营造树顶加冕瞬间盛大庆典感）
  U.FW_SLOTS = 3;
  U.FW_PERIOD = 6.6;
  U.FW_LIFE = 3.2;
  const FW_RANDOM = ['#ffffff', '#fff4dc', '#ffe0a0', '#ffd0e4', '#cfe8ff', '#e2d6ff', '#ffffff', '#ffe9c0'];
  U.fireworkSlot = function (slot, t, colorMode) {
    const firstEnd = U.T.fw0 + U.FW_LIFE + 1.25;
    const off = U.T.fw0 + (t < firstEnd + 1.2 ? slot * 0.65 : slot * (U.FW_PERIOD / U.FW_SLOTS) + slot * 0.21);
    if (t < off) return null;
    const n = t < firstEnd + 1.2 ? 0 : Math.floor((t - (U.T.fw0 + slot * (U.FW_PERIOD / U.FW_SLOTS) + slot * 0.21)) / U.FW_PERIOD);
    const lt = n === 0 && t < firstEnd + 1.2 ? (t - off) : (t - (U.T.fw0 + slot * (U.FW_PERIOD / U.FW_SLOTS) + slot * 0.21) - n * U.FW_PERIOD);
    if (lt < 0 || lt > U.FW_LIFE + 1.2) return null;
    return U.fireworkParams(slot, n, lt, colorMode);
  };
  U.fireworkParams = function (slot, n, lt, colorMode) {
    const r = k => U.hash(slot * 7 + 3, n * 13 + 1, k);
    const left = (slot + n) % 2 === 0;
    const cx = left ? -12.5 + r(1) * 6.5 : 9.5 + r(1) * 6.5;
    const cy = 11.4 + r(2) * 3.4;
    const cz = -13 - r(3) * 4;
    const tr = (slot === 0 && n === 0) ? .68 : r(6);
    const type = tr < 0.4 ? 0 : tr < 0.6 ? 1 : tr < 0.8 ? 2 : 3;
    let c1, c2;
    if (colorMode === 'random') {
      c1 = FW_RANDOM[Math.floor(r(4) * FW_RANDOM.length)];
      c2 = FW_RANDOM[Math.floor(r(5) * FW_RANDOM.length)];
    } else {
      const p = U.PALETTES[colorMode];
      const pick = colorMode === 'ice'
        ? ['#a8e1ff', '#ffe2ab', '#ffffff', '#c5d6ff']
        : ['#ffadd6', '#ffe4b8', '#ffffff', '#e6b8ff'];
      c1 = pick[Math.floor(r(4) * pick.length)];
      c2 = pick[Math.floor(r(5) * pick.length)];
    }
    if (type === 3) { c1 = colorMode === 'ice' ? '#bfe6ff' : '#ffd58a'; c2 = colorMode === 'ice' ? '#f5fbff' : '#fff0c8'; }
    return { lt, cycle: n, center: [cx, cy, cz], c1, c2, type, tilt: (r(8) - 0.5) * 0.9, size: 0.88 + r(9) * 0.34 };
  };

  // 流星
  U.METEOR_SLOTS = 2;
  U.METEOR_PERIODS = [8.3, 12.7];
  U.METEOR_DUR = 1.35;
  U.meteorSlot = function (slot, t) {
    const off = U.T.meteor0 + slot * 3.1;
    if (t < off) return null;
    const P = U.METEOR_PERIODS[slot];
    const n = Math.floor((t - off) / P);
    const lt = (t - off) - n * P;
    if (lt > U.METEOR_DUR + 0.6) return null;
    const r = k => U.hash(slot * 11 + 5, n * 17 + 3, k);
    const dir = r(1) < 0.5 ? -1 : 1;
    const ang = 0.38 + r(4) * 0.3;
    return {
      x0: dir < 0 ? 0.76 + r(2) * 0.20 : 0.04 + r(2) * 0.20, y0: 0.83 + r(3) * 0.15,
      dx: Math.cos(ang) * dir, dy: -Math.sin(ang), len: 0.30 + r(5) * 0.14, prog: lt / U.METEOR_DUR,
    };
  };

  U.SLEIGH_START = 1.5;
  U.SLEIGH_PERIOD = 17;
  U.SLEIGH_DUR = 9.5;

  window.U = U;
})();
