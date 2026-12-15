/* 3D 粒子圣诞树引擎（V21 美术与真实感全面升级版） */
(function () {
  const S = window.SHADERS;
  const T = U.T;
  // V21 重塑更修长挺拔的云杉黄金比例
  const H = 10.6, R0 = 4.55, LIFT = 0.78;

  const Rs = y => R0 * Math.pow(1 - U.clamp(y / H, 0, 1), 0.82) + 0.05;
  function gauss(rng) { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); }
  const RIBBON_TURNS = 4.6;
  function ribbonPos(u, out, phaseOff) {
    const y = 0.35 + u * (H * 0.95 - 0.35);
    const r = Rs(y) * 1.04 + 0.16;
    const a = u * RIBBON_TURNS * Math.PI * 2 + 0.6 + (phaseOff || 0);
    out[0] = Math.cos(a) * r; out[1] = y; out[2] = Math.sin(a) * r;
    return out;
  }
  function shuffleInterleaved(arrs, sizes, n, rng) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      for (let a = 0; a < arrs.length; a++) {
        const A = arrs[a], s = sizes[a];
        for (let k = 0; k < s; k++) { const t = A[i * s + k]; A[i * s + k] = A[j * s + k]; A[j * s + k] = t; }
      }
    }
  }
  function geo(attrs) {
    const g = new THREE.BufferGeometry();
    for (const k in attrs) g.setAttribute(k, attrs[k] instanceof THREE.BufferAttribute ? attrs[k] : new THREE.BufferAttribute(attrs[k][0], attrs[k][1]));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 300);
    return g;
  }
  function pointsMat(vert, frag, uniforms, opts) {
    return new THREE.ShaderMaterial(Object.assign({
      vertexShader: vert, fragmentShader: frag, uniforms,
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    }, opts || {}));
  }

  // ---------- 云杉：V23 11层皇家波浪荷叶大裙摆 + 过渡内枝 + 通透内芯 ----------
  function buildTree() {
    const rng = U.mulberry32(20261225);
    const pos = [], rnd = [], info = [];
    const glints = [];
    const tierAnchors = [];
    const grain = (x, y, z, light, snowy) => { pos.push(x, Math.max(0.32, y), z); rnd.push(rng(), rng(), rng(), rng()); info.push(light, snowy); };
    const DENS = matchMedia('(pointer: coarse)').matches || innerWidth < 700 ? 15 : 28;
    function fan(ax, ay, az, bx, by, bz, thick, frost) {
      let dx = bx - ax, dy = by - ay, dz = bz - az;
      const len = Math.hypot(dx, dy, dz); dx /= len; dy /= len; dz /= len;
      let sx = -dz, sz = dx; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
      const n = Math.max(6, Math.round(len * DENS));
      for (let k = 0; k < n; k++) {
        const u = (k + rng()) / n, angle = k * 2.39996 + rng() * 0.48;
        const spread = thick * (0.58 + 0.62 * rng()) * (1 - 0.42 * u);
        const atx = ax + (bx - ax) * u, aty = ay + (by - ay) * u + 0.08 * Math.sin(Math.PI * u), atz = az + (bz - az) * u;
        const f = spread * (0.64 + 0.48 * rng()), sd = spread * Math.sin(angle);
        const nx = dx * f + sx * sd, nz = dz * f + sz * sd;
        const ny = dy * f + spread * (0.14 + 0.44 * Math.cos(angle));
        const snowy = frost && Math.cos(angle) > 0.86 && u > 0.36 ? 1 : 0;
        for (let j = 0; j < 3; j++) {
          const s = (j + rng()) / 3;
          grain(atx + nx * s, aty + ny * s, atz + nz * s, 0.20 + 0.52 * s + 0.28 * rng(), snowy);
        }
      }
    }
    // 精简内芯粒子（7200），作为深邃内衬暗核，保留层间通透负空间
    for (let i = 0; i < 7200; i++) {
      const h = rng(), y = 0.55 + h * (H * 0.93 - 0.55);
      const r = Rs(y) * 0.46 * Math.sqrt(rng()), a = rng() * Math.PI * 2;
      grain(Math.cos(a) * r, y, Math.sin(a) * r, 0.10 + 0.22 * rng(), 0);
    }
    // 11 层丰盈波浪荷叶大裙摆 + 深邃层间过渡，拉开“明浪—暗槽”奢华体积对比
    const TOTAL_TIERS = 22;
    for (let l = 0; l < TOTAL_TIERS; l++) {
      const isMajor = (l % 2 === 0);
      const level = l / (TOTAL_TIERS - 1);
      const y0 = 0.86 + Math.pow(level, 0.92) * (H * 0.96 - 0.86);
      const R = Rs(y0) * (isMajor ? 1.12 : 0.64);
      const nb = Math.max(6, Math.round(R * (isMajor ? 6.8 : 4.8)));
      const phase = l * 2.39996 + (isMajor ? 0 : 0.35);
      const tips = [];
      for (let b = 0; b < nb; b++) {
        const a = phase + b / nb * Math.PI * 2 + (rng() - 0.5) * 0.22;
        const fx = Math.cos(a), fz = Math.sin(a), cx = -fz, cz = fx;
        const len = R * (0.92 + 0.22 * rng());
        const droop = len * (isMajor ? 0.26 : 0.14);
        const y = y0 + (rng() - 0.5) * 0.12;
        // 优雅波浪下垂再末端微翘的大裙摆弧线
        const at = u => [fx * (0.10 + len * u), y + len * (0.04 * u - droop * Math.sin(u * Math.PI * 0.85) + (u > 0.78 ? (u - 0.78) * 0.16 : 0)), fz * (0.10 + len * u)];
        const e = at(1);
        fan(fx * 0.10, y, fz * 0.10, e[0], e[1], e[2], (isMajor ? 0.36 : 0.22) + 0.10 * rng(), true);
        if (isMajor) {
          tips.push([a, e[0], e[1], e[2]]);
          if (rng() < 0.72) glints.push([e[0] * 1.12, e[1] + 0.08, e[2] * 1.12, y / H]);
        }
        const stations = Math.max(3, Math.floor(2.2 + len * 2.3));
        for (let k = 0; k < stations; k++) for (const sign of [-1, 1]) {
          const u = (k + 0.45 + rng() * 0.25) / stations, st = at(u);
          const s = (0.64 + 0.16 * len) * (1 - 0.45 * u) * (0.80 + 0.38 * rng());
          const ex = st[0] + fx * s * (0.48 + 0.26 * u) + cx * s * sign * (0.90 - 0.34 * u);
          const ez = st[2] + fz * s * (0.48 + 0.26 * u) + cz * s * sign * (0.90 - 0.34 * u);
          const ey = st[1] - s * (0.12 + 0.22 * rng());
          fan(st[0], st[1], st[2], ex, ey, ez, 0.26 + 0.08 * rng(), true);
        }
      }
    }
    // 清理：V27 已彻底去除垂挂珠链“项链”，仅保留纯净枝梢与闪烁星芒
    fan(0, H * 0.89, 0, 0, H * 0.99, 0, 0.16, false);
    const n = pos.length / 3;
    const P = new Float32Array(pos), Rr = new Float32Array(rnd), I = new Float32Array(info);
    shuffleInterleaved([P, Rr, I], [3, 4, 2], n, rng);
    const aP = new THREE.BufferAttribute(P, 3), aR = new THREE.BufferAttribute(Rr, 4), aI = new THREE.BufferAttribute(I, 2);
    const solid = geo({ position: aP, aRnd: aR, aInfo: aI });
    const mist = geo({ position: aP, aRnd: aR, aInfo: aI });
    mist.setDrawRange(0, Math.floor(n / 12));
    const cPos = [], cRnd = [], cInfo = [];
    for (let i = 0; i < 1600; i++) {
      const yn = Math.pow(rng(), 1.15);
      const y = 0.7 + yn * (H * 0.88 - 0.7);
      const r = Rs(y) * 0.48 * Math.sqrt(rng());
      const a = rng() * Math.PI * 2;
      cPos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      cRnd.push(rng(), rng(), rng(), rng());
      cInfo.push(0.5, 0);
    }
    const core = geo({ position: [new Float32Array(cPos), 3], aRnd: [new Float32Array(cRnd), 4], aInfo: [new Float32Array(cInfo), 2] });
    return { solid, mist, core, count: n, glints };
  }

  // ---------- 十字拉丝星芒闪钻层（升级 320 颗，已彻底移除垂挂项链 buildGarlands） ----------
  function buildGlints(rawGlints) {
    const rng = U.mulberry32(9912);
    const pos = [], rnd = [], birth = [];
    const targetN = Math.min(320, rawGlints.length);
    for (let i = 0; i < targetN; i++) {
      const idx = Math.floor((i / targetN) * rawGlints.length);
      const g = rawGlints[idx];
      pos.push(g[0], g[1], g[2]);
      rnd.push(rng(), rng(), rng(), rng());
      birth.push(T.garland0 + (1 - g[3]) * (T.garland1 - T.garland0) + rng() * 0.35);
    }
    return geo({
      position: [new Float32Array(pos), 3],
      aRnd: [new Float32Array(rnd), 4],
      aBirth: [new Float32Array(birth), 1],
    });
  }

  // ---------- 双螺旋丝绸流光彩带（主星雾丝带 + 副香槟真金丝螺旋） ----------
  function buildRibbon() {
    const rng = U.mulberry32(77);
    const pos = [], rnd = [], uu = [], kind = [];
    const M = 1000, cum = new Float32Array(M + 1), p0 = [0, 0, 0], p1 = [0, 0, 0];
    ribbonPos(0, p0, 0);
    for (let i = 1; i <= M; i++) {
      ribbonPos(i / M, p1, 0);
      cum[i] = cum[i - 1] + Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      p0[0] = p1[0]; p0[1] = p1[1]; p0[2] = p1[2];
    }
    const total = cum[M];
    const uAtDist = s => {
      let lo = 0, hi = M;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid + 1; else hi = mid; }
      if (lo === 0) return 0;
      const f = (s - cum[lo - 1]) / Math.max(1e-6, cum[lo] - cum[lo - 1]);
      return (lo - 1 + f) / M;
    };
    const tmp = [0, 0, 0];
    const add = (n, k, w, phaseOff) => {
      for (let i = 0; i < n; i++) {
        const u = uAtDist(((i + rng()) / n) * total);
        ribbonPos(u, tmp, phaseOff || 0);
        pos.push(tmp[0] + (rng() - 0.5) * w, tmp[1] + (rng() - 0.5) * w, tmp[2] + (rng() - 0.5) * w);
        rnd.push(rng(), rng(), rng(), rng()); uu.push(u); kind.push(k);
      }
    };
    add(14500, 0, 0.052, 0); add(7500, 1, 0.088, 0); add(2600, 2, 0.058, 0);
    const small = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
    add(small ? 1800 : 3000, 3, 0.026, 0);
    // 副螺旋香槟真金流光带（与主螺旋相位差 Math.PI）
    add(small ? 2200 : 3600, 4, 0.024, Math.PI);
    return geo({ position: [new Float32Array(pos), 3], aRnd: [new Float32Array(rnd), 4], aU: [new Float32Array(uu), 1], aKind: [new Float32Array(kind), 1] });
  }

  // ---------- V27 满树 24K 暖香槟金 & 珍珠白钻星火灯海（320 颗黄金螺旋漫布 + 48 颗裙边暖灯） ----------
  function buildBulbs() {
    const rng = U.mulberry32(99);
    const pos = [], rnd = [], uu = [], col = [];
    const pal = [[1.0, 0.80, 0.44], [1.0, 0.68, 0.32], [1.0, 0.91, 0.72], [1.0, 0.84, 0.54]];
    const N = 320;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const y = 0.65 + (1 - Math.sqrt(1 - u * 0.94)) * (H * 0.90 - 0.65);
      const r = Rs(y) * (0.98 + 0.16 * rng()) + 0.08;
      const a = i * 2.39996 + rng() * 0.35;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      rnd.push(rng(), rng(), rng(), rng()); uu.push(0.10 + u * 0.90);
      col.push(...pal[Math.floor(rng() * pal.length)]);
    }
    const NB = 48;
    for (let i = 0; i < NB; i++) {
      const a = i / NB * Math.PI * 2;
      const r = Rs(0.4) * 1.02;
      pos.push(Math.cos(a) * r, 0.50 + Math.sin(a * 4) * 0.05, Math.sin(a) * r);
      rnd.push(rng(), rng(), rng(), rng()); uu.push(i / NB * 0.12);
      col.push(...pal[i % pal.length]);
    }
    return geo({ position: [new Float32Array(pos), 3], aRnd: [new Float32Array(rnd), 4], aU: [new Float32Array(uu), 1], aCol: [new Float32Array(col), 3] });
  }

  // ---------- 五角星顶饰 ----------
  function buildStar() {
    const rng = U.mulberry32(5);
    const V = [];
    for (let j = 0; j < 10; j++) {
      const a = Math.PI / 2 + j * Math.PI / 5;
      const r = j % 2 === 0 ? 1.0 : 0.44;
      V.push([Math.cos(a) * r, Math.sin(a) * r, 0]);
    }
    const F = [0, 0, 0.38], B = [0, 0, -0.38];
    const pos = [], rnd = [], edge = [];
    const seg = (p, q, n, e, j1, j2) => {
      for (let i = 0; i < n; i++) {
        const s = rng();
        const j = i < n * 0.62 ? j1 : j2;
        pos.push(p[0] + (q[0] - p[0]) * s + (rng() - .5) * j, p[1] + (q[1] - p[1]) * s + (rng() - .5) * j, p[2] + (q[2] - p[2]) * s + (rng() - .5) * j);
        rnd.push(rng(), rng(), rng(), rng()); edge.push(i < n * 0.62 ? e : e * 0.55);
      }
    };
    for (let j = 0; j < 10; j++) {
      seg(V[j], V[(j + 1) % 10], 420, 1.0, 0.028, 0.085);
      seg(F, V[j], j % 2 === 0 ? 300 : 160, j % 2 === 0 ? 0.85 : 0.60, 0.032, 0.08);
      seg(B, V[j], j % 2 === 0 ? 150 : 80, 0.48, 0.032, 0.08);
    }
    for (let j = 0; j < 10; j++) {
      const p = V[j], q = V[(j + 1) % 10];
      for (let i = 0; i < 280; i++) {
        let a = rng(), b = rng(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
        const z = rng() < 0.62 ? F : B;
        pos.push(z[0] + (p[0] - z[0]) * a + (q[0] - z[0]) * b + (rng() - .5) * 0.025,
          z[1] + (p[1] - z[1]) * a + (q[1] - z[1]) * b + (rng() - .5) * 0.025,
          z[2] + (p[2] - z[2]) * a + (q[2] - z[2]) * b + (rng() - .5) * 0.025);
        rnd.push(rng(), rng(), rng(), rng()); edge.push(0.22 * (1 - a - b));
      }
    }
      // 伯利恒斜向斜十字四芒副刺（增添皇家切面星钻高级感）
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2;
        const tip = [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0];
        seg([0, 0, 0.16], tip, 120, 0.78, 0.024, 0.055);
      }
    for (let i = 0; i < 480; i++) {
      const a = rng() * Math.PI * 2, r = 0.72 + Math.pow(rng(), 0.6) * 0.95;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, (rng() - 0.5) * 0.55);
      rnd.push(rng(), rng(), rng(), rng()); edge.push(-1.0);
    }
    for (let i = 0; i < 1800; i++) {
      pos.push(0, 0, 0);
      rnd.push(rng(), rng(), rng(), rng()); edge.push(-2.0);
    }
    return geo({ position: [new Float32Array(pos), 3], aRnd: [new Float32Array(rnd), 4], aEdge: [new Float32Array(edge), 1] });
  }

  // ---------- 玫瑰爱心顶饰 ----------
  function buildHeart() {
    const rng = U.mulberry32(191225), pos = [], rnd = [], edge = [];
    const add = (x, y, z, w) => { pos.push(x, y, z); rnd.push(rng(), rng(), rng(), rng()); edge.push(w); };
    const at = t => [Math.pow(Math.sin(t), 3), (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16];
    const steps = 360, poly = Array.from({ length: steps + 1 }, (_, i) => at(i / steps * Math.PI * 2)), cum = [0];
    for (let i = 1; i <= steps; i++) cum.push(cum[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
    for (let i = 0; i < 5800; i++) {
      const d = (i + rng()) / 5800 * cum[steps]; let lo = 0, hi = steps;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < d) lo = m; else hi = m; }
      const q = (d - cum[lo]) / Math.max(1e-8, cum[hi] - cum[lo]), x = U.lerp(poly[lo][0], poly[hi][0], q), y = U.lerp(poly[lo][1], poly[hi][1], q);
      const scale = 1 + (rng() - .5) * .13, angle = rng() * 6.283185, thickness = .11 * Math.sin(angle);
      add(x * scale + (rng() - .5) * .04, y * scale + (rng() - .5) * .04, thickness + (rng() - .5) * .035, .78 + .22 * rng());
    }
    for (let i = 0; i < 1200; i++) {
      const [x, y] = at(rng() * 6.283185), k = .22 + .72 * Math.sqrt(rng());
      add(x * k, y * k, (rng() - .5) * .18, .12 + .25 * rng());
    }
    for (let i = 0; i < 360; i++) { const a = rng() * 6.283185, r = 1.08 + rng() * .6; add(Math.cos(a) * r, Math.sin(a) * r, (rng() - .5) * .4, -1); }
    for (let i = 0; i < 1800; i++) add(0, 0, 0, -2);
    return geo({ position: [new Float32Array(pos), 3], aRnd: [new Float32Array(rnd), 4], aEdge: [new Float32Array(edge), 1] });
  }

  // ---------- V21 连续星海雪原微地形（告别黑白靶盘同心圆） ----------
  function buildGalaxy() {
    const rng = U.mulberry32(314);
    const polar = [], rnd = [], col = [];
    const tint = () => {
      const k = rng();
      if (k < 0.56) return [0.85, 0.94, 1.0];
      if (k < 0.84) return [0.98, 0.80, 0.92];
      return [0.76, 0.78, 1.0];
    };
    const push = (r, th, inten, hgt) => {
      polar.push(r, th, 0.06 + 0.24 / (1 + r * 0.28), hgt);
      rnd.push(rng(), rng(), rng(), rng());
      const c = tint(); col.push(c[0] * inten, c[1] * inten, c[2] * inten);
    };
    const small = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
    // 连续幂律分布星海雪原基底（半径 0.8 ~ 14.5）
    const baseN = small ? 16000 : 28000;
    for (let i = 0; i < baseN; i++) {
      const u = rng();
      const r = 0.8 + Math.pow(u, 0.78) * 13.7;
      const th = rng() * Math.PI * 2;
      const radialEnv = 0.35 + 0.55 * Math.exp(-Math.pow((r - 5.2) / 4.8, 2));
      push(r, th, radialEnv * (0.45 + 0.45 * rng()), gauss(rng) * 0.028);
    }
    // 三条宽幅柔和旋转星云旋臂
    for (let arm = 0; arm < 3; arm++) {
      const armN = small ? 4800 : 8500;
      for (let i = 0; i < armN; i++) {
        const r = 1.4 + Math.pow(rng(), 0.85) * 13.0;
        const th = arm * (Math.PI * 2 / 3) + Math.log(r / 1.4) * 2.35 + gauss(rng) * (0.22 + r * 0.02);
        push(r + gauss(rng) * 0.38, th, 0.58 + rng() * 0.35, gauss(rng) * 0.032);
      }
    }
    // 少量近景微浮星尘
    for (let i = 0; i < (small ? 1800 : 3200); i++) {
      push(1.0 + Math.pow(rng(), 0.75) * 13.5, rng() * Math.PI * 2, 0.28 + rng() * 0.28, 0.04 + rng() * 0.28);
    }
    const n = polar.length / 4;
    return geo({ position: [new Float32Array(n * 3), 3], aPolar: [new Float32Array(polar), 4], aRnd: [new Float32Array(rnd), 4], aCol: [new Float32Array(col), 3] });
  }

  function buildSnow() {
    const rng = U.mulberry32(8);
    const N = 900, pos = [], rnd = [];
    for (let i = 0; i < N; i++) { pos.push((rng() - 0.5) * 50, rng() * 20, -22 + rng() * 34); rnd.push(rng(), rng(), rng(), rng()); }
    return geo({ position: [new Float32Array(pos), 3], aRnd: [new Float32Array(rnd), 4] });
  }

  function buildFireworks() {
    const rng = U.mulberry32(4242);
    const pos = [], dir = [], rnd = [], meta = [];
    const SP = matchMedia('(pointer:coarse)').matches || innerWidth < 700 ? 480 : 720;
    for (let s = 0; s < U.FW_SLOTS; s++) {
      for (let i = 0; i < SP; i++) {
        const z = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - z * z);
        const d = [Math.cos(a) * r, z, Math.sin(a) * r];
        const rr = [rng(), rng(), rng(), rng()];
        for (let tr = 0; tr < 7; tr++) { pos.push(0, 0, 0); dir.push(...d); rnd.push(...rr); meta.push(s, 0, tr); }
      }
      for (let tr = 0; tr < 25; tr++) { pos.push(0, 0, 0); dir.push(0, 1, 0); rnd.push(rng(), rng(), rng(), rng()); meta.push(s, 1, tr); }
      pos.push(0, 0, 0); dir.push(0, 1, 0); rnd.push(0, 0, 0, 0); meta.push(s, 2, 0);
    }
    return geo({ position: [new Float32Array(pos), 3], aDir: [new Float32Array(dir), 3], aRnd: [new Float32Array(rnd), 4], aMeta: [new Float32Array(meta), 3] });
  }

  function buildMeteors() {
    const rng = U.mulberry32(606);
    const pos = [], rnd = [], meta = [];
    for (let s = 0; s < U.METEOR_SLOTS; s++) {
      for (let k = 0; k < 140; k++) { pos.push(0, 0, 0); rnd.push(rng(), rng(), rng(), rng()); meta.push(s, 0, k / 139); }
      for (let k = 0; k < 70; k++) { pos.push(0, 0, 0); rnd.push(rng(), rng(), rng(), rng()); meta.push(s, 1, 0); }
      pos.push(0, 0, 0); rnd.push(0, 0, 0, 0); meta.push(s, 2, 0);
    }
    return geo({ position: [new Float32Array(pos), 3], aRnd: [new Float32Array(rnd), 4], aMeta: [new Float32Array(meta), 3] });
  }

  // ---------- 挂饰：吹制玻璃粒子球 + 雪花 ----------
  function buildOrnaments() {
    const rng = U.mulberry32(1225);
    const B = { position: [], aOff: [], aCol: [], aFrom: [], aRnd: [], aBall: [] };
    const F = { position: [], aOff: [], aFrom: [], aRnd: [], aBall: [] };
    // 高级丝绒酒红、香槟流金、冰珀银蓝配色
    const cols = [
      [0.74, 0.14, 0.22], [0.74, 0.14, 0.22], [0.74, 0.14, 0.22],
      [0.92, 0.72, 0.34], [0.92, 0.72, 0.34],
      [0.76, 0.86, 0.96], [0.76, 0.86, 0.96],
      [0.95, 0.84, 0.64]
    ];
    const placed = [];
    let tries = 0;
    while (placed.length < 82 && tries < 40000) {
      tries++;
      const u = rng();
      const y = 0.9 + (1 - Math.sqrt(1 - u)) * (H * 0.86 - 0.9);
      const a = rng() * Math.PI * 2;
      const r = Rs(y) * 1.0 + 0.04;
      const p = [Math.cos(a) * r, y - 0.15, Math.sin(a) * r];
      if (placed.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.8)) continue;
      placed.push(p);
      const out = 4 + rng() * 6;
      const from = [Math.cos(a) * out + (rng() - 0.5) * 3, (rng() - 0.35) * 6, Math.sin(a) * out + (rng() - 0.5) * 3];
      const birth = T.orn0 + rng() * (T.orn1 - T.orn0 - 1.0);
      const br = rng();
      if (rng() < 0.1) {
        const tx = -Math.sin(a), tz = Math.cos(a);
        const rad = 0.25;
        const addF = (ox, oy) => { F.position.push(...p); F.aOff.push(tx * ox, oy, tz * ox); F.aFrom.push(...from); F.aRnd.push(rng(), rng(), rng(), rng()); F.aBall.push(rad, br, birth, 0); };
        for (let arm = 0; arm < 6; arm++) {
          const an = arm * Math.PI / 3, ca = Math.cos(an), sa = Math.sin(an);
          for (let k = 0; k <= 10; k++) { const d = k / 10; addF(ca * d, sa * d); }
          for (const sd of [-1, 1]) for (let k = 1; k <= 4; k++) {
            const d = 0.55, b = k / 4 * 0.3, an2 = an + sd * 0.7;
            addF(ca * d + Math.cos(an2) * b, sa * d + Math.sin(an2) * b);
          }
        }
        continue;
      }
      const c = cols[Math.floor(rng() * cols.length)];
      const rad = (0.165 + 0.038 * rng()) * (0.9 + 0.28 * (1 - y / H));
      const N = 380;
      for (let i = 0; i < N; i++) {
        const z = 1 - 2 * (i + 0.5) / N, t = i * 2.39996, rr = Math.sqrt(1 - z * z);
        B.position.push(...p);
        B.aOff.push(Math.cos(t) * rr, z, Math.sin(t) * rr);
        const v = 0.90 + 0.20 * rng();
        B.aCol.push(c[0] * v, c[1] * v, c[2] * v);
        B.aFrom.push(...from);
        B.aRnd.push(rng(), rng(), rng(), rng());
        B.aBall.push(rad, br, birth, 0);
      }
    }
    const mk = (o, sizes) => { const a = {}; for (const k in o) a[k] = [new Float32Array(o[k]), sizes[k]]; return geo(a); };
    return {
      balls: mk(B, { position: 3, aOff: 3, aCol: 3, aFrom: 3, aRnd: 4, aBall: 4 }),
      flakes: mk(F, { position: 3, aOff: 3, aFrom: 3, aRnd: 4, aBall: 4 }),
    };
  }

  // ---------- V27 礼盒布局元数据（保留精确 18 礼盒地面阴影与高定配色，供 Blender 3D 礼盒 & 阴影同步） ----------
  function buildGifts() {
    const rng = U.mulberry32(2412);
    // 高定丝绸礼盒色系（盒体色, 24K金/珍珠白/酒红缎带色）
    const palettes = [
      ['#4f0818', '#d4a64a'], // 勃艮第酒红丝绒 × 24K 金
      ['#0a1e47', '#d4a64a'], // 午夜皇家蓝丝绸 × 24K 金
      ['#092e28', '#d6aa50'], // 深祖母绿丝绒 × 香槟金
      ['#8a6523', '#ede0c4'], // 古董香槟金 × 象牙珍珠
      ['#b8ad9c', '#6b0b1f'], // 高级暖象牙丝绸 × 酒红丝绒
      ['#2c123d', '#d4a64a'], // 深紫罗兰天鹅绒 × 24K 金
    ];
    const boxes = [];
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 12 : 6;
      for (let j = 0; j < count; j++) {
        let a = (j + (ring ? .5 : 0)) * Math.PI * 2 / count + (rng() - .5) * .10;
        const frontDiff = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
        if (Math.abs(frontDiff) < 0.22) a += (frontDiff >= 0 ? 0.24 : -0.24);
        const r = (ring === 0 ? 5.02 : 4.05) + rng() * .30;
        const size = (ring === 0 ? .92 : .76) + rng() * .30;
        const [cHex, rbHex] = palettes[(j + ring * 3) % palettes.length];
        boxes.push({
          a, r,
          w: size, h: size * (.54 + rng() * .32), d: size * (.76 + rng() * .22),
          yaw: rng() * Math.PI,
          birth: T.orn1 + 0.1 + boxes.length * 0.085,
          c: U.hex(cHex), rb: U.hex(rbHex),
        });
      }
    }
    const shadowVectors = [];
    const shadowColors = [];
    boxes.forEach(bx => {
      const cxw = Math.cos(bx.a) * bx.r, czw = Math.sin(bx.a) * bx.r;
      shadowVectors.push(new THREE.Vector4(cxw, -czw, Math.max(bx.w, bx.d) * 0.72, 1.0));
      shadowColors.push(new THREE.Vector3(bx.c[0], bx.c[1], bx.c[2]));
    });
    return { boxes, shadowVectors, shadowColors };
  }

  // ---------- 程序化星夜金灯反射环境贴图（PMREM） ----------
  function buildCoutureEnvMap(renderer) {
    if (!THREE.PMREMGenerator) return null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      const disposables = [];
      const addPanel = (col, x, y, z, sx, sy) => {
        const g = new THREE.PlaneGeometry(sx, sy);
        const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(g, m);
        mesh.position.set(x, y, z);
        mesh.lookAt(0, 3, 0);
        envScene.add(mesh);
        disposables.push(g, m);
      };
      // 深邃宝蓝夜空穹顶衬底
      const domeG = new THREE.SphereGeometry(40, 16, 12);
      const domeM = new THREE.MeshBasicMaterial({ color: 0x0a1736, side: THREE.BackSide });
      envScene.add(new THREE.Mesh(domeG, domeM));
      disposables.push(domeG, domeM);
      // 柔和月光冷蓝高光灯条
      addPanel(0xbbe4ff, -10, 14, 12, 8, 6);
      addPanel(0x88c8ff, 12, 12, -10, 9, 5);
      addPanel(0xfff5e4, 0, 18, 6, 12, 4);
      // 四周高对比 24K 暖香槟金高光灯板（让金属与宝石球切面炸出璀璨奢华反光）
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const rr = 14;
        const yy = k % 2 === 0 ? 5.5 : 2.2;
        const col = k % 3 === 0 ? 0xffdf96 : (k % 3 === 1 ? 0xffecc2 : 0xa6ddff);
        addPanel(col, Math.cos(a) * rr, yy, Math.sin(a) * rr, 2.8, 3.6);
      }
      const rt = pmrem.fromScene(envScene, 0.04);
      disposables.forEach(d => d.dispose());
      pmrem.dispose();
      return rt.texture;
    } catch (e) {
      console.warn('PMREM env skipped:', e);
      return null;
    }
  }

  // =========================== 引擎 ===========================
  class Engine {
    constructor(canvas) {
      this.canvas = canvas;
      const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
      r.autoClear = false;
      r.setPixelRatio(1);
      this.isGL2 = r.capabilities.isWebGL2;
      this._suspended = false;
      this.fov = 38;
      this.camera = new THREE.PerspectiveCamera(this.fov, 16 / 9, 0.1, 400);
      this.scene = new THREE.Scene();
      this.tmpV = new THREE.Vector3();
      this._build();
      this._buildPost();
    }

    _build() {
      const sc = this.scene;
      const uPx = this.uPx = { value: 800 };
      const uTime = this.uTime = { value: 0 };
      const colU = () => ({ value: new THREE.Vector3(1, 1, 1) });

      this.bgMat = new THREE.ShaderMaterial({
        vertexShader: S.quadVert, fragmentShader: S.bgFrag, depthTest: false, depthWrite: false,
        uniforms: {
          uTime, uRes: { value: new THREE.Vector2(1920, 1080) }, uMode: { value: 0 }, uHorizon: { value: 0.4 },
          uFade: { value: 1 },
          uRose: { value: 0 }, uPhotoA: { value: null }, uPhotoB: { value: null }, uPhotoAspectA: { value: 1 }, uPhotoAspectB: { value: 1 }, uPhotoMix: { value: 0 }, uPhotoStrength: { value: 0 }, uVideo: { value: null }, uVideoAspect: { value: 1 }, uVideoStrength: { value: 0 }, uSleigh: { value: null }, uSleighReady: { value: 0 },
        },
      });
      const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bgMat);
      bg.frustumCulled = false; bg.renderOrder = -100;
      sc.add(bg);

      this.treeGroup = new THREE.Group();
      this.treeGroup.position.y = LIFT;
      sc.add(this.treeGroup);

      // 树（半透明柔和微晶主体 + 树芯发光体积 + 表层微晶星尘）
      this.treeU = {
        uTime, uPx, uH: { value: H }, uT0: { value: T.tree0 }, uT1: { value: T.tree1 }, uMode: { value: 0 },
        uBaseA: colU(), uBaseB: colU(), uLightA: colU(), uLightB: colU(), uMix: { value: 0 }, uRose: { value: 0 },
      };
      const tree = buildTree();
      this.treeCount = tree.count;
      const treeSolid = new THREE.Points(tree.solid, new THREE.ShaderMaterial({
        vertexShader: S.treeVert, fragmentShader: S.treeFragSolid, uniforms: this.treeU,
        depthWrite: true, depthTest: true, transparent: true, blending: THREE.NormalBlending,
      }));
      treeSolid.renderOrder = 1; treeSolid.frustumCulled = false;
      this.treeGroup.add(treeSolid);
      const treeCore = new THREE.Points(tree.core, pointsMat(S.treeVert, S.glowFrag, Object.assign({}, this.treeU, { uMode: { value: 2 } })));
      treeCore.renderOrder = 4; treeCore.frustumCulled = false;
      this.treeGroup.add(treeCore);
      const mist = new THREE.Points(tree.mist, pointsMat(S.treeVert, S.glowFrag, Object.assign({}, this.treeU, { uMode: { value: 1 } })));
      mist.renderOrder = 10; mist.frustumCulled = false;
      this.treeGroup.add(mist);

      // 挂饰（V27 使用 Blender 实雕 3D 珠宝体取代旧粒子球；保留精致 3D 星晶雪花点缀）
      const orn = buildOrnaments();
      const flakes = new THREE.Points(orn.flakes, pointsMat(S.flakeVert, S.glowFrag, { uTime, uPx }));
      flakes.renderOrder = 12; flakes.frustumCulled = false;
      this.treeGroup.add(flakes); this.ornFlakes = flakes;

      // 礼物盒布局数据 + 地面接触阴影平面（NormalBlending）
      const giftData = buildGifts();
      this._giftBoxes = giftData.boxes;
      this.shadowU = {
        uBoxes: { value: giftData.shadowVectors },
        uTime,
        uTreeA: { value: 0 },
        uGiftT0: { value: T.orn1 + 0.1 },
      };
      const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.ShaderMaterial({
        vertexShader: S.poolVert, fragmentShader: S.shadowFrag, uniforms: this.shadowU,
        transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      }));
      shadowMesh.rotation.x = -Math.PI / 2; shadowMesh.position.y = 0.008; shadowMesh.renderOrder = 0;
      sc.add(shadowMesh);

      // V27 双螺旋丝绸流光彩带 + 320 颗星芒闪钻（已彻底去除垂挂项链）
      this.ribbonU = { uTime, uPx, uHead: { value: 0 }, uMix: { value: 0 }, uH: { value: H }, uDur: { value: T.ribbon1 - T.ribbon0 }, uColA: colU(), uColB: colU(), uRose: { value: 0 } };
      const ribbon = new THREE.Points(buildRibbon(), pointsMat(S.ribbonVert, S.glowFrag, this.ribbonU));
      ribbon.renderOrder = 11; ribbon.frustumCulled = false;
      this.treeGroup.add(ribbon);

      this.glintU = { uTime, uPx, uRose: { value: 0 } };
      const glints = new THREE.Points(buildGlints(tree.glints), pointsMat(S.glintVert, S.glintFrag, this.glintU));
      glints.renderOrder = 15; glints.frustumCulled = false;
      this.treeGroup.add(glints); this.glintParticles = glints;

      // Blender 真 3D 高定珠宝与丝绸礼盒系统 + PMREM 镜面环境光
      this._buildCouture3D();

      // 灯串
      const bulbs = new THREE.Points(buildBulbs(), pointsMat(S.bulbVert, S.glowFrag, { uTime, uPx, uT0: { value: T.bulbs0 }, uT1: { value: T.bulbs1 } }));
      bulbs.renderOrder = 12; bulbs.frustumCulled = false;
      this.treeGroup.add(bulbs); this.bulbParticles = bulbs;

      // 地面光池 + 礼盒地面微光 + 天体星盘魔法阵与开场光环
      this.poolU = {
        uCol: colU(), uA: { value: 0 }, uTime, uPortalR: { value: 0 }, uPortalA: { value: 0 }, uAstrolabeA: { value: 0 },
        uBoxes: { value: giftData.shadowVectors },
        uBoxCols: { value: giftData.shadowColors },
        uGiftT0: { value: T.orn1 + 0.1 },
      };
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.ShaderMaterial({
        vertexShader: S.poolVert, fragmentShader: S.poolFrag, uniforms: this.poolU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.012; pool.renderOrder = 1;
      sc.add(pool);

      // 星海雪原（带礼盒底座阴影联动）
      this.galaxyU = { uTime, uPx, uR0: { value: T.ring0 }, uR1: { value: T.ring1 }, uTint: colU(), uRose: { value: 0 }, uBoxes: { value: giftData.shadowVectors }, uGiftT0: { value: T.orn1 + 0.1 } };
      const galaxy = new THREE.Points(buildGalaxy(), pointsMat(S.galaxyVert, S.glowFrag, this.galaxyU));
      galaxy.renderOrder = 9; galaxy.frustumCulled = false;
      sc.add(galaxy);

      // 星星与玫瑰爱心
      this.starGroup = new THREE.Group();
      sc.add(this.starGroup);
      const star = new THREE.Points(buildStar(), pointsMat(S.starVert, S.glowFrag, this.starU = { uTime, uPx, uF0: { value: T.starForm0 }, uF1: { value: T.starForm1 }, uBright: { value: 1 }, uRose: { value: 0 } }));
      star.renderOrder = 13; star.frustumCulled = false;
      this.starGroup.add(star); this.classicStar = star;
      const heart = new THREE.Points(buildHeart(), pointsMat(S.starVert, S.glowFrag, this.starU));
      heart.renderOrder = 13; heart.frustumCulled = false; heart.visible = false;
      this.starGroup.add(heart); this.roseHeart = heart;

      // 雪
      this.snowU = { uTime, uPx, uOn: { value: 1 } };
      const snow = new THREE.Points(buildSnow(), pointsMat(S.snowVert, S.glowFrag, this.snowU));
      snow.renderOrder = 14; snow.frustumCulled = false;
      sc.add(snow);

      // 烟花
      const v3a = () => [0, 1, 2].map(() => new THREE.Vector3());
      this.fwU = {
        uTime, uPx, uOn: { value: 1 }, uLife: { value: U.FW_LIFE },
        uCenter: { value: v3a() }, uC1: { value: v3a() }, uC2: { value: v3a() },
        uInfo: { value: [0, 1, 2].map(() => new THREE.Vector4(-1, 0, 0, 1)) },
      };
      const fw = new THREE.Points(buildFireworks(), pointsMat(S.fwVert, S.fireworkFrag, this.fwU));
      fw.renderOrder = 8; fw.frustumCulled = false;
      sc.add(fw);

      // 流星
      this.metU = {
        uMet: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uMetB: { value: [new THREE.Vector4(), new THREE.Vector4()] },
        uAsp: { value: 16 / 9 }, uScale: { value: 1 }, uOn: { value: 1 },
      };
      this.bgMat.uniforms.uMet = this.metU.uMet;
      this.bgMat.uniforms.uMetB = this.metU.uMetB;
      this.bgMat.uniforms.uMetOn = this.metU.uOn;

      // 电影级星心、领航彗星耀斑与三维金色星火尾迹
      this.flareGeo = geo({ position: [new Float32Array(12), 3], aCol: [new Float32Array(12), 3], aSize: [new Float32Array(4), 1] });
      const flares = new THREE.Points(this.flareGeo, pointsMat(S.flareVert, S.flareFrag, { uPx }, { depthTest: false }));
      flares.renderOrder = 20; flares.frustumCulled = false;
      sc.add(flares);
      this._ribPos = [0, 0, 0];
      this._ribPos2 = [0, 0, 0];

      const COMET_N = 300;
      const ctSeed = new Float32Array(COMET_N * 4);
      const rngC = U.mulberry32(2026);
      for (let i = 0; i < COMET_N * 4; i++) ctSeed[i] = rngC();
      this._ctSeed = ctSeed;
      this.cometGeo = geo({
        position: [new Float32Array(COMET_N * 3), 3],
        aSize: [new Float32Array(COMET_N), 1],
        aCol: [new Float32Array(COMET_N * 3), 3],
        aAlpha: [new Float32Array(COMET_N), 1],
      });
      const cometPts = new THREE.Points(this.cometGeo, pointsMat(S.cometTailVert, S.glowFrag, { uPx }, { depthTest: false }));
      cometPts.renderOrder = 19; cometPts.frustumCulled = false;
      sc.add(cometPts); this.cometPts = cometPts;
    }

    _buildCouture3D() {
      const sc = this.scene;
      // 烘焙星夜金灯环境反射贴图 + 高定柔光补光（不干扰粒子着色器）
      const envTex = buildCoutureEnvMap(this.renderer);
      if (envTex) sc.environment = envTex;
      if (!sc.userData.coutureLightsAdded) {
        sc.userData.coutureLightsAdded = true;
        const topWarm = new THREE.PointLight(0xffd792, 0.62, 24, 1.4);
        topWarm.position.set(-2.5, 6.8, 7.2);
        sc.add(topWarm);
        const lowWarm = new THREE.PointLight(0xffcb7a, 0.38, 18, 1.5);
        lowWarm.position.set(2.2, 2.0, 6.2);
        sc.add(lowWarm);
      }
      this._couture = null;
      this._coutureRose = null;
      this._coutureAnimDone = false;
      if (!THREE.GLTFLoader) return;

      new THREE.GLTFLoader().load('assets/couture-ornaments-v27.glb?v=27', gltf => {
        const meshes = {};
        gltf.scene.traverse(obj => {
          if (obj.isMesh && obj.geometry) {
            meshes[obj.name] = obj.geometry;
            // 也兼容 Blender 自动附加后缀的命名（如 BowRibbon.001）
            const clean = obj.name.replace(/\.\d+$/, '');
            if (!meshes[clean]) meshes[clean] = obj.geometry;
          }
        });
        if (!meshes.BaubleBody || !meshes.BowRibbon || !meshes.GiftBoxBase) {
          console.warn('Couture GLB missing expected meshes:', Object.keys(meshes));
          return;
        }

        const rng = U.mulberry32(271225);
        const dummy = new THREE.Object3D();
        const placedOrns = [];
        const tooClose = (p, minDist) => placedOrns.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < minDist);

        // 1. 22 个巴黎高定立体双层丝绒大蝴蝶结 + 中央镶钻金扣（4 层黄金环错落外向排列）
        const bowData = [];
        const bowTiers = [
          { y: 1.85, n: 7, sc: 0.42 },
          { y: 3.65, n: 6, sc: 0.37 },
          { y: 5.50, n: 5, sc: 0.32 },
          { y: 7.30, n: 4, sc: 0.27 },
        ];
        bowTiers.forEach((tier, ti) => {
          for (let k = 0; k < tier.n; k++) {
            const a = ((k + ti * 0.5) / tier.n) * Math.PI * 2 + (rng() - 0.5) * 0.16;
            const y = tier.y + (rng() - 0.5) * 0.26;
            const r = Rs(y) * 1.07 + 0.10;
            const x = Math.cos(a) * r, z = Math.sin(a) * r;
            placedOrns.push([x, y, z]);
            bowData.push({
              x, y, z, a,
              scale: tier.sc * (0.94 + 0.12 * rng()),
              tilt: (rng() - 0.5) * 0.10,
              birth: T.orn0 + 0.20 + (1 - y / H) * 0.85 + rng() * 0.25,
              idx: bowData.length,
            });
          }
        });

        // 2. 112 颗 3D 镜面吹制玻璃珠宝球 + 金冠帽
        const baubleData = [];
        let tries = 0;
        while (baubleData.length < 112 && tries < 18000) {
          tries++;
          const u = rng();
          const y = 0.88 + (1 - Math.sqrt(1 - u * 0.94)) * (H * 0.88 - 0.88);
          const a = rng() * Math.PI * 2;
          const r = Rs(y) * 1.02 + 0.08;
          const p = [Math.cos(a) * r, y, Math.sin(a) * r];
          if (tooClose(p, 0.62)) continue;
          placedOrns.push(p);
          const sc = (y < 3.8 ? (0.23 + 0.07 * rng()) : (y < 6.8 ? (0.18 + 0.06 * rng()) : (0.13 + 0.05 * rng())));
          baubleData.push({
            x: p[0], y: p[1], z: p[2],
            yaw: a + rng() * Math.PI,
            tiltX: (rng() - 0.5) * 0.14,
            scale: sc,
            birth: T.orn0 + (1 - y / H) * 1.05 + rng() * 0.35,
            idx: baubleData.length,
          });
        }

        // 3. 34 颗多切面钻石球 + 金挂帽
        const diamondData = [];
        tries = 0;
        while (diamondData.length < 34 && tries < 9000) {
          tries++;
          const u = rng();
          const y = 1.15 + (1 - Math.sqrt(1 - u * 0.90)) * (H * 0.86 - 1.15);
          const a = rng() * Math.PI * 2;
          const r = Rs(y) * 1.03 + 0.08;
          const p = [Math.cos(a) * r, y, Math.sin(a) * r];
          if (tooClose(p, 0.54)) continue;
          placedOrns.push(p);
          const sc = (0.15 + 0.06 * rng()) * (1.0 - 0.25 * (y / H));
          diamondData.push({
            x: p[0], y: p[1], z: p[2],
            yaw: rng() * Math.PI * 2,
            scale: sc,
            birth: T.orn0 + 0.15 + rng() * 1.15,
            idx: diamondData.length,
          });
        }

        // 4. 36 根螺旋切面水晶冰棱挂坠
        const icicleData = [];
        for (let i = 0; i < 36; i++) {
          const y = 1.25 + (i / 35) * (H * 0.78 - 1.25);
          const a = i * 2.39996 + 0.42;
          const r = Rs(y) * 1.10 + 0.14;
          icicleData.push({
            x: Math.cos(a) * r, y, z: Math.sin(a) * r,
            yaw: a,
            scale: 0.22 + 0.09 * (1 - y / H),
            birth: T.orn0 + 0.35 + rng() * 0.95,
          });
        }

        // 5. 28 枚 24K 鎏金八芒太阳星徽章
        const starburstData = [];
        for (let i = 0; i < 28; i++) {
          const y = 1.45 + (i / 27) * (H * 0.84 - 1.45);
          const a = i * 2.39996 + 1.55;
          const r = Rs(y) * 1.08 + 0.12;
          starburstData.push({
            x: Math.cos(a) * r, y, z: Math.sin(a) * r,
            a,
            scale: 0.18 + 0.06 * (1 - y / H),
            birth: T.orn0 + 0.25 + rng() * 1.0,
          });
        }

        // 创建材质与 InstancedMesh（压稳反光杜绝过曝炸白）
        const matGlass = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.72, roughness: 0.15, envMapIntensity: 1.25 });
        const matCap = new THREE.MeshStandardMaterial({ color: 0xdfb150, metalness: 0.94, roughness: 0.18, envMapIntensity: 1.35 });
        const matDiamond = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.88, roughness: 0.10, envMapIntensity: 1.45, flatShading: true });
        const matBow = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.14, roughness: 0.44, envMapIntensity: 0.72 });
        const matBowGem = new THREE.MeshStandardMaterial({ color: 0xe6bc5c, metalness: 0.94, roughness: 0.14, envMapIntensity: 1.35 });
        const matIcicle = new THREE.MeshStandardMaterial({ color: 0xd2f0ff, metalness: 0.30, roughness: 0.08, envMapIntensity: 1.45, transparent: true, opacity: 0.86, flatShading: true });
        const matStarGold = new THREE.MeshStandardMaterial({ color: 0xe5bc5a, metalness: 0.95, roughness: 0.16, envMapIntensity: 1.45, flatShading: true });
        const matGiftBase = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.12, roughness: 0.42, envMapIntensity: 0.65 });
        const matGiftRib = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.80, roughness: 0.24, envMapIntensity: 1.15 });

        const mkInst = (geom, mat, count, order) => {
          const im = new THREE.InstancedMesh(geom, mat, count);
          im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          im.frustumCulled = false;
          im.renderOrder = order;
          return im;
        };

        const baubleBodyInst = mkInst(meshes.BaubleBody, matGlass, baubleData.length, 6);
        const baubleCapInst = mkInst(meshes.BaubleCap, matCap, baubleData.length, 6);
        const diamondBodyInst = mkInst(meshes.DiamondOrbBody, matDiamond, diamondData.length, 6);
        const diamondCapInst = mkInst(meshes.BaubleCap, matCap, diamondData.length, 6);
        const bowRibbonInst = mkInst(meshes.BowRibbon, matBow, bowData.length, 7);
        const bowGemInst = mkInst(meshes.BowGem, matBowGem, bowData.length, 7);
        const icicleBodyInst = mkInst(meshes.IcicleCrystal, matIcicle, icicleData.length, 8);
        const icicleCapInst = mkInst(meshes.IcicleCap, matCap, icicleData.length, 8);
        const starburstInst = mkInst(meshes.GoldStarburst, matStarGold, starburstData.length, 7);

        [baubleBodyInst, baubleCapInst, diamondBodyInst, diamondCapInst, bowRibbonInst, bowGemInst, icicleBodyInst, icicleCapInst, starburstInst]
          .forEach(im => this.treeGroup.add(im));

        const boxes = this._giftBoxes || [];
        const giftBaseInst = mkInst(meshes.GiftBoxBase, matGiftBase, Math.max(1, boxes.length), 5);
        const giftRibbonInst = mkInst(meshes.GiftBoxRibbon, matGiftRib, Math.max(1, boxes.length), 5);
        const tmpC = new THREE.Color();
        boxes.forEach((bx, idx) => {
          giftBaseInst.setColorAt(idx, tmpC.setRGB(bx.c[0], bx.c[1], bx.c[2]));
          giftRibbonInst.setColorAt(idx, tmpC.setRGB(bx.rb[0], bx.rb[1], bx.rb[2]));
        });
        if (giftBaseInst.instanceColor) giftBaseInst.instanceColor.needsUpdate = true;
        if (giftRibbonInst.instanceColor) giftRibbonInst.instanceColor.needsUpdate = true;
        sc.add(giftBaseInst);
        sc.add(giftRibbonInst);

        // 3D 实体皇冠顶星 & 3D 玫瑰立体圣心（稳坐于粒子星芒核心）
        const crownStarMesh = meshes.CrownTopStar
          ? new THREE.Mesh(meshes.CrownTopStar, new THREE.MeshStandardMaterial({
            color: 0xffd97d, metalness: 0.96, roughness: 0.11, envMapIntensity: 2.5, flatShading: true, emissive: 0x452d08, emissiveIntensity: 0.45,
          })) : null;
        if (crownStarMesh) { crownStarMesh.renderOrder = 14; crownStarMesh.scale.setScalar(0.86); this.starGroup.add(crownStarMesh); }

        const crownHeartMesh = meshes.CrownTopHeart
          ? new THREE.Mesh(meshes.CrownTopHeart, new THREE.MeshStandardMaterial({
            color: 0xf46a9c, metalness: 0.85, roughness: 0.12, envMapIntensity: 2.4, flatShading: true, emissive: 0x4a0b22, emissiveIntensity: 0.45,
          })) : null;
        if (crownHeartMesh) { crownHeartMesh.renderOrder = 14; crownHeartMesh.scale.setScalar(0.86); crownHeartMesh.visible = false; this.starGroup.add(crownHeartMesh); }

        this._couture = {
          dummy, tmpC, boxes,
          baubleData, diamondData, bowData, icicleData, starburstData,
          baubleBodyInst, baubleCapInst, diamondBodyInst, diamondCapInst,
          bowRibbonInst, bowGemInst, icicleBodyInst, icicleCapInst, starburstInst,
          giftBaseInst, giftRibbonInst,
          matIcicle, crownStarMesh, crownHeartMesh,
        };
        this._applyCouturePalette(false);
        this._updateCouture(this.uTime.value || 0, false, true);
      }, undefined, e => console.warn('Couture GLB load failed:', e));
    }

    _applyCouturePalette(rose) {
      const c = this._couture;
      if (!c) return;
      if (this._coutureRose === rose) return;
      this._coutureRose = rose;
      const tmp = c.tmpC;

      const baubleHexIce = ['#c49434', '#6e071a', '#0c3a85', '#a8ccf2', '#9c7120', '#580614'];
      const baubleHexRose = ['#c99142', '#680620', '#d8b394', '#96194c', '#e3c0d4', '#54051d'];
      const bPal = rose ? baubleHexRose : baubleHexIce;
      c.baubleData.forEach((d, idx) => c.baubleBodyInst.setColorAt(idx, tmp.set(bPal[idx % bPal.length])));
      if (c.baubleBodyInst.instanceColor) c.baubleBodyInst.instanceColor.needsUpdate = true;

      const dPal = rose ? ['#f2d6e4', '#deb566', '#f2edf0'] : ['#d8ecff', '#dfc06e', '#b6dcff'];
      c.diamondData.forEach((d, idx) => c.diamondBodyInst.setColorAt(idx, tmp.set(dPal[idx % dPal.length])));
      if (c.diamondBodyInst.instanceColor) c.diamondBodyInst.instanceColor.needsUpdate = true;

      // 蝴蝶结高定丝绒撞色：正统勃艮第酒红丝绒 × 古董24K真金 × 皇家宝蓝丝绒
      const bowPal = rose ? ['#5e051d', '#be8e3e', '#8c1744'] : ['#660618', '#b8882e', '#0f3478', '#70081c'];
      c.bowData.forEach((d, idx) => c.bowRibbonInst.setColorAt(idx, tmp.set(bowPal[idx % bowPal.length])));
      if (c.bowRibbonInst.instanceColor) c.bowRibbonInst.instanceColor.needsUpdate = true;

      c.matIcicle.color.set(rose ? 0xffe4f3 : 0xdaf2ff);
    }

    _updateCouture(t, rose, force) {
      const c = this._couture;
      if (!c) return;
      this._applyCouturePalette(rose);
      if (c.crownStarMesh) c.crownStarMesh.visible = !rose;
      if (c.crownHeartMesh) c.crownHeartMesh.visible = rose;

      const settledTime = 7.4;
      if (!force && this._coutureAnimDone && t >= settledTime) return;
      const d = c.dummy;

      // 珠宝球
      c.baubleData.forEach((it, i) => {
        const p = U.clamp((t - it.birth) / 0.85, 0, 1);
        const s = p <= 0 ? 0.0001 : it.scale * Math.max(0.0001, U.easeOutBack(p));
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(it.tiltX, it.yaw, 0);
        d.scale.setScalar(s);
        d.updateMatrix();
        c.baubleBodyInst.setMatrixAt(i, d.matrix);
        c.baubleCapInst.setMatrixAt(i, d.matrix);
      });
      c.baubleBodyInst.instanceMatrix.needsUpdate = c.baubleCapInst.instanceMatrix.needsUpdate = true;

      // 钻石球
      c.diamondData.forEach((it, i) => {
        const p = U.clamp((t - it.birth) / 0.85, 0, 1);
        const s = p <= 0 ? 0.0001 : it.scale * Math.max(0.0001, U.easeOutBack(p));
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(0, it.yaw, 0);
        d.scale.setScalar(s);
        d.updateMatrix();
        c.diamondBodyInst.setMatrixAt(i, d.matrix);
        c.diamondCapInst.setMatrixAt(i, d.matrix);
      });
      c.diamondBodyInst.instanceMatrix.needsUpdate = c.diamondCapInst.instanceMatrix.needsUpdate = true;

      // 立体丝绒蝴蝶结（法线朝径向外侧 + 微仰角）
      c.bowData.forEach((it, i) => {
        const p = U.clamp((t - it.birth) / 0.90, 0, 1);
        const s = p <= 0 ? 0.0001 : it.scale * Math.max(0.0001, U.easeOutBack(p));
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(0, Math.atan2(it.x, it.z), it.tilt, 'YXZ');
        d.scale.setScalar(s);
        d.updateMatrix();
        c.bowRibbonInst.setMatrixAt(i, d.matrix);
        c.bowGemInst.setMatrixAt(i, d.matrix);
      });
      c.bowRibbonInst.instanceMatrix.needsUpdate = c.bowGemInst.instanceMatrix.needsUpdate = true;

      // 棱面冰棱挂坠
      c.icicleData.forEach((it, i) => {
        const p = U.clamp((t - it.birth) / 0.85, 0, 1);
        const s = p <= 0 ? 0.0001 : it.scale * Math.max(0.0001, U.easeOutBack(p));
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(0, it.yaw, 0);
        d.scale.setScalar(s);
        d.updateMatrix();
        c.icicleBodyInst.setMatrixAt(i, d.matrix);
        c.icicleCapInst.setMatrixAt(i, d.matrix);
      });
      c.icicleBodyInst.instanceMatrix.needsUpdate = c.icicleCapInst.instanceMatrix.needsUpdate = true;

      // 24K 金八芒星徽章
      c.starburstData.forEach((it, i) => {
        const p = U.clamp((t - it.birth) / 0.85, 0, 1);
        const s = p <= 0 ? 0.0001 : it.scale * Math.max(0.0001, U.easeOutBack(p));
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(0, Math.atan2(it.x, it.z), 0);
        d.scale.setScalar(s);
        d.updateMatrix();
        c.starburstInst.setMatrixAt(i, d.matrix);
      });
      c.starburstInst.instanceMatrix.needsUpdate = true;

      // 地面 18 个高定立体丝绸礼盒
      c.boxes.forEach((bx, i) => {
        const p = U.clamp((t - bx.birth) / 1.0, 0, 1);
        const e = U.easeOutBack(p);
        const sc = p <= 0 ? 0.0001 : Math.max(0.0001, e);
        const dropY = p <= 0 ? 0 : (1 - U.easeOutCubic(p)) * 1.15;
        d.position.set(Math.cos(bx.a) * bx.r, 0.015 + dropY, Math.sin(bx.a) * bx.r);
        d.rotation.set(0, bx.yaw + (1 - p) * 0.45, 0);
        d.scale.set(bx.w * sc, bx.h * sc, bx.d * sc);
        d.updateMatrix();
        c.giftBaseInst.setMatrixAt(i, d.matrix);
        c.giftRibbonInst.setMatrixAt(i, d.matrix);
      });
      c.giftBaseInst.instanceMatrix.needsUpdate = c.giftRibbonInst.instanceMatrix.needsUpdate = true;

      this._coutureAnimDone = (t >= settledTime);
    }

    _buildPost() {
      const gl2 = this.isGL2;
      const ext = this.renderer.extensions;
      const canHalfFloat = gl2
        ? (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'))
        : (ext.has('EXT_color_buffer_half_float') && ext.has('OES_texture_half_float_linear'));
      this.mk = (w, h, _samples, depth) => new THREE.WebGLRenderTarget(w, h, {
        type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        depthBuffer: !!depth, stencilBuffer: false,
      });
      this.rtScene = null; this.mips = []; this.ups = [];
      this.postScene = new THREE.Scene();
      this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
      this.quad.frustumCulled = false;
      this.postScene.add(this.quad);
      const m = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
      this.matPre = m(S.prefilterFrag, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 1.05 } });
      this.matDown = m(S.downFrag, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
      this.matUp = m(S.upFrag, { tLow: { value: null }, tHigh: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1.0 } });
      this.matComp = m(S.compositeFrag, { tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.54 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2() } });
    }

    suspend() {
      if (this._suspended) return;
      this._suspended = true;
      if (this.rtScene) {
        this.rtScene.dispose();
        this.mips.forEach(r => r.dispose());
        this.ups.forEach(r => r.dispose());
        this.rtScene = null; this.mips = []; this.ups = [];
      }
      this.w = 0; this.h = 0;
    }

    resume(w, h) {
      this._suspended = false;
      this.setSize(w, h);
    }

    setSize(w, h) {
      this._suspended = false;
      w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
      if (this.w === w && this.h === h && this.rtScene) return;
      this.w = w; this.h = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
      this.uPx.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.fov / 2)));
      this.bgMat.uniforms.uRes.value.set(w, h);
      this.matComp.uniforms.uRes.value.set(w, h);
      this.metU.uAsp.value = w / h; this.metU.uScale.value = h / 1080;
      if (this.rtScene) { this.rtScene.dispose(); this.mips.forEach(r => r.dispose()); this.ups.forEach(r => r.dispose()); }
      this.rtScene = this.mk(w, h, 0, true);
      this.mips = []; this.ups = [];
      let mw = w, mh = h;
      for (let i = 0; i < 6; i++) {
        mw = Math.max(2, Math.round(mw / 2)); mh = Math.max(2, Math.round(mh / 2));
        this.mips.push(this.mk(mw, mh, 0, false));
        if (i < 5) this.ups.push(this.mk(mw, mh, 0, false));
      }
    }

    _pass(mat, target) {
      this.quad.material = mat;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.postScene, this.postCam);
    }

    render(t, cfg) {
      if (this._suspended || !this.rtScene) return;
      const cam = this.camera;
      this.uTime.value = t;
      const rose = cfg.color === 'rose';
      this.treeU.uRose.value = rose ? 1 : 0;
      this.ribbonU.uRose.value = rose ? 1 : .24;
      this.glintU.uRose.value = rose ? 1 : 0;
      this.starU.uRose.value = rose ? 1 : 0;
      this.galaxyU.uRose.value = rose ? 1 : 0;
      this.bgMat.uniforms.uRose.value = rose ? 1 : 0;
      this.classicStar.visible = !rose; this.roseHeart.visible = rose;
      this.ornFlakes.visible = this.bulbParticles.visible = true;
      this.matComp.uniforms.uBloom.value = rose ? .48 : .44;

      // V26 高定微俯环绕大片运镜：保持开场全程视角海拔 >= 5.0 保障手机竖屏地面星盘宏伟铺展，t >= 6.0 回归稳态黄金机位
      const warpZoom = cfg.warpZoom || 0;
      const wDrop = 1 - U.smooth(0.88, 1.65, t);
      const wClimb = U.smooth(1.05, 1.70, t) * (1 - U.smooth(3.70, 5.75, t));
      const climbProg = U.clamp((t - T.ribbon0) / (T.ribbon1 - T.ribbon0), 0, 1);
      const cineOrbit = -0.56 * (1 - U.easeInOutSine(U.clamp((t - 1.0) / 4.4, 0, 1))) * U.smooth(0.15, 1.0, t) * (1 - U.smooth(4.4, 5.85, t));
      const cineElev = 0.16 * wDrop + 0.045 * wClimb;
      const cineDist = 2.4 * (1 - U.easeInOutSine(U.clamp(t / 5.4, 0, 1))) - 2.2 * wClimb;
      const cineTargetY = -1.45 * wDrop + U.lerp(-0.55, 0.95, climbProg) * wClimb;
      const orbit = (cfg.orbit || 0) + cineOrbit, elev = (cfg.elevation || 0) + cineElev, px = cfg.panX || 0, py = cfg.panY || 0;
      const dist = (26.3 + cineDist) * Math.max(1, 0.79 / cam.aspect) / ((cfg.zoom || 1) * (1 + warpZoom));
      const baseTargetY = cam.aspect < 1 ? 4.35 : 4.72;
      const targetY = baseTargetY + cineTargetY - py;
      const rightX = Math.cos(orbit) * px, rightZ = -Math.sin(orbit) * px;
      const rawCamY = 4.25 + dist * Math.sin(elev) - py;
      const camYPos = t < 6.0 ? Math.max(5.0, rawCamY) : rawCamY;
      cam.position.set(Math.sin(orbit) * dist * Math.cos(elev) - rightX, camYPos, Math.cos(orbit) * dist * Math.cos(elev) - rightZ);
      cam.lookAt(-rightX, targetY, -rightZ);
      cam.updateMatrixWorld();
      this.tmpV.set(cam.position.x, cam.position.y, cam.position.z - 3000).project(cam);
      this.bgMat.uniforms.uHorizon.value = U.clamp(this.tmpV.y * 0.5 + 0.5, 0.2, 0.8);
      this.bgMat.uniforms.uMode.value = cfg.bg | 0;
      this.bgMat.uniforms.uFade.value = 0.45 + 0.55 * U.smooth(0.0, 1.4, t);

      this.treeGroup.rotation.y = cfg.angle == null ? t * 0.16 : cfg.angle;
      this.treeGroup.updateMatrixWorld();

      // 颜色与地面联动
      const ca = U.colorAt(cfg.color, t);
      const pa = U.PALETTES[ca.a], pb = U.PALETTES[ca.b];
      const set = (u, h) => { const c = U.hex(h); u.value.set(c[0], c[1], c[2]); };
      set(this.treeU.uBaseA, pa.base); set(this.treeU.uBaseB, pb.base);
      set(this.treeU.uLightA, pa.light); set(this.treeU.uLightB, pb.light);
      this.treeU.uMix.value = ca.mix;
      set(this.ribbonU.uColA, pa.ribbon); set(this.ribbonU.uColB, pb.ribbon);
      this.ribbonU.uMix.value = ca.mix;
      const la = U.hex(pa.light), lb = U.hex(pb.light);
      const L = [0, 1, 2].map(i => U.lerp(la[i], lb[i], ca.mix));
      this.galaxyU.uTint.value.set(L[0], L[1], L[2]);
      this.poolU.uCol.value.set(L[0] * (rose ? .32 : .20), L[1] * (rose ? .22 : .22), L[2] * (rose ? .30 : .26));
      const treeAppear = U.smooth(T.tree0, T.tree1, t);
      this.poolU.uA.value = treeAppear;
      this.shadowU.uTreeA.value = treeAppear;
      const pp = U.clamp((t - T.portal0) / (T.portal1 - T.portal0), 0, 1);
      const preWake = U.smooth(0.45, T.portal0, t) * 0.28;
      this.poolU.uPortalR.value = Math.max(2.6 * preWake / 0.28, 0.8 + U.easeOutCubic(pp) * 11.4);
      const ringBurst = Math.sin(Math.PI * U.clamp((t - T.portal0) / 1.85, 0, 1));
      this.poolU.uPortalA.value = Math.max(preWake * 0.45, ringBurst * 0.96);
      const fullAstro = U.smooth(T.portal0, T.portal0 + 0.28, t) * (1 - U.smooth(T.portal1 - 1.15, T.portal1, t)) * 0.98;
      this.poolU.uAstrolabeA.value = Math.max(preWake * (1 - U.smooth(T.portal0, T.portal0 + 0.25, t)), fullAstro);

      // 彩带头部
      const RA = 0.25, rdur = (T.ribbon1 - T.ribbon0) / (1 + RA / 2);
      this.ribbonU.uDur.value = rdur;
      const rx = (t - T.ribbon0) / rdur;
      this.ribbonU.uHead.value = rx <= 0 ? -0.01 : (rx < RA ? rx * rx / (2 * RA) : rx - RA / 2);

      // V23 树顶原位加冕绽放：彗星冲顶瞬间由星光核心轰然凝结
      const crownPop = U.easeOutBack(U.clamp((t - T.starForm0) / 0.95, 0, 1));
      const starVis = t >= T.starForm0 - 0.15 ? 1 : 0;
      this.starGroup.visible = starVis > 0;
      this.starGroup.position.set(0, H + 0.52 + LIFT, 0);
      this.starGroup.scale.setScalar(U.lerp(0.18, 0.72, Math.max(0.05, crownPop)));
      this.starGroup.rotation.y = rose ? orbit + Math.sin(t * .65) * .16 : Math.sin(t * 0.7) * 0.55;
      this.starU.uBright.value = U.lerp(1.10, rose ? .62 : .36, U.smooth(T.starForm0, T.starForm1 + 0.6, t));
      this._updateCouture(t, rose, false);

      const fp = this.flareGeo.attributes;
      // 0: 顶饰呼吸柔晕
      fp.position.setXYZ(0, 0, H + 0.52 + LIFT, 0);
      fp.aSize.setX(0, (rose ? .58 : .96) * U.smooth(T.starForm0, T.starForm1 + 0.25, t));
      fp.aCol.setXYZ(0, rose ? 1.0 : .74, rose ? .68 : .92, rose ? .86 : 1.0);

      // 1 & 2: 第一幕双天降许愿星弧线对称俯冲对撞 -> 第二幕双螺旋冰金双龙彗星冲顶耀斑
      const rotY = this.treeGroup.rotation.y;
      const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
      if (t >= T.wish0 && t < T.wish1) {
        const w = U.easeInOutCubic((t - T.wish0) / (T.wish1 - T.wish0));
        const wx1 = U.lerp(-6.2, 0.0, w);
        const wy1 = U.lerp(13.8, 0.45, w * w) + Math.sin(w * Math.PI) * 1.45;
        const wz1 = U.lerp(-2.5, 0.0, w);
        fp.position.setXYZ(1, wx1, wy1, wz1);
        fp.aSize.setX(1, U.lerp(1.25, 2.55, w));
        fp.aCol.setXYZ(1, 1.0, 0.90, 0.62);

        const wx2 = U.lerp(5.8, 0.0, w);
        const wy2 = U.lerp(12.6, 0.45, w * w) + Math.sin(w * Math.PI) * 1.25;
        const wz2 = U.lerp(-1.8, 0.0, w);
        fp.position.setXYZ(2, wx2, wy2, wz2);
        fp.aSize.setX(2, U.lerp(1.05, 2.10, w));
        fp.aCol.setXYZ(2, rose ? 1.0 : 0.72, rose ? 0.76 : 0.92, 1.0);
        fp.aSize.setX(3, 0);
      } else if (t >= T.ribbon0 && t < T.ribbon1 + 0.75) {
        const headU = U.clamp(this.ribbonU.uHead.value, 0, 1);
        ribbonPos(headU, this._ribPos, 0);
        ribbonPos(headU, this._ribPos2, Math.PI);
        const lx1 = this._ribPos[0], ly1 = this._ribPos[1] + LIFT, lz1 = this._ribPos[2];
        const lx2 = this._ribPos2[0], ly2 = this._ribPos2[1] + LIFT, lz2 = this._ribPos2[2];
        const env = U.smooth(T.ribbon0, T.ribbon0 + 0.16, t) * (1 - U.smooth(T.ribbon1 - 0.05, T.ribbon1 + 0.72, t));
        fp.position.setXYZ(1, lx1 * cosR + lz1 * sinR, ly1, -lx1 * sinR + lz1 * cosR);
        fp.aSize.setX(1, 2.50 * env);
        fp.aCol.setXYZ(1, rose ? 1.0 : 0.85, rose ? 0.78 : 0.96, rose ? 0.92 : 1.0);
        fp.position.setXYZ(2, lx2 * cosR + lz2 * sinR, ly2, -lx2 * sinR + lz2 * cosR);
        fp.aSize.setX(2, 1.95 * env);
        fp.aCol.setXYZ(2, 1.0, 0.86, 0.52);
        // 冲顶瞬闪加冕耀斑
        const crownBurst = Math.exp(-Math.pow((t - T.starForm0) / 0.28, 2));
        fp.position.setXYZ(3, 0, H + 0.52 + LIFT, 0);
        fp.aSize.setX(3, 4.0 * crownBurst);
        fp.aCol.setXYZ(3, 1.0, 0.95, 0.82);
      } else {
        fp.aSize.setX(1, 0);
        fp.aSize.setX(2, 0);
        fp.aSize.setX(3, 0);
      }
      fp.position.needsUpdate = fp.aSize.needsUpdate = fp.aCol.needsUpdate = true;

      // V26 300 颗双龙彗星瀑布尾迹（0..99 主星，100..179 副星）+ 树顶双层 3D 加冕星环冲击波与垂落金雨（180..299）
      const ctA = this.cometGeo.attributes;
      if (t >= T.wish0 && t < T.starForm0 + 2.15) {
        this.cometPts.visible = true;
        const seeds = this._ctSeed;
        const tmpC = [0, 0, 0];
        for (let i = 0; i < 300; i++) {
          let cx = 0, cy = 0, cz = 0, alpha = 0, sz = 0.08;
          let rC = 1.0, gC = 0.92, bC = 0.72;
          if (i < 100) {
            const frac = i / 99;
            const tEval = t - frac * 0.46;
            if (tEval >= T.wish0 && tEval < T.wish1) {
              const w = U.easeInOutCubic((tEval - T.wish0) / (T.wish1 - T.wish0));
              cx = U.lerp(-6.2, 0.0, w);
              cy = U.lerp(13.8, 0.45, w * w) + Math.sin(w * Math.PI) * 1.45;
              cz = U.lerp(-2.5, 0.0, w);
              alpha = Math.pow(1 - frac, 1.28) * 0.96;
            } else if (tEval >= T.ribbon0 && tEval < T.ribbon1 + 0.35) {
              const rrx = (tEval - T.ribbon0) / rdur;
              const hu = U.clamp(rrx <= 0 ? 0 : (rrx < RA ? rrx * rrx / (2 * RA) : rrx - RA / 2), 0, 1);
              ribbonPos(hu, tmpC, 0);
              const ry = cfg.angle == null ? tEval * 0.16 : cfg.angle;
              const cR = Math.cos(ry), sR = Math.sin(ry);
              cx = tmpC[0] * cR + tmpC[2] * sR;
              cy = tmpC[1] + LIFT;
              cz = -tmpC[0] * sR + tmpC[2] * cR;
              alpha = Math.pow(1 - frac, 1.35) * (1 - U.smooth(T.ribbon1, T.ribbon1 + 0.35, tEval));
            }
            const spread = 0.04 + frac * 0.25;
            cx += (seeds[i * 4] - 0.5) * spread;
            cy += (seeds[i * 4 + 1] - 0.5) * spread - frac * 0.14;
            cz += (seeds[i * 4 + 2] - 0.5) * spread;
            sz = (1 - frac * 0.62) * (0.095 + 0.085 * seeds[i * 4 + 3]);
            const warm = 1 - frac * 0.65;
            rC = 1.0; gC = 0.88 + 0.08 * warm; bC = 0.55 + 0.40 * (1 - warm);
          } else if (i < 180) {
            const frac = (i - 100) / 79;
            const tEval = t - frac * 0.44;
            if (tEval >= T.wish0 && tEval < T.wish1) {
              const w = U.easeInOutCubic((tEval - T.wish0) / (T.wish1 - T.wish0));
              cx = U.lerp(5.8, 0.0, w);
              cy = U.lerp(12.6, 0.45, w * w) + Math.sin(w * Math.PI) * 1.25;
              cz = U.lerp(-1.8, 0.0, w);
              alpha = Math.pow(1 - frac, 1.32) * 0.90;
            } else if (tEval >= T.ribbon0 && tEval < T.ribbon1 + 0.35) {
              const rrx = (tEval - T.ribbon0) / rdur;
              const hu = U.clamp(rrx <= 0 ? 0 : (rrx < RA ? rrx * rrx / (2 * RA) : rrx - RA / 2), 0, 1);
              ribbonPos(hu, tmpC, Math.PI);
              const ry = cfg.angle == null ? tEval * 0.16 : cfg.angle;
              const cR = Math.cos(ry), sR = Math.sin(ry);
              cx = tmpC[0] * cR + tmpC[2] * sR;
              cy = tmpC[1] + LIFT;
              cz = -tmpC[0] * sR + tmpC[2] * cR;
              alpha = Math.pow(1 - frac, 1.38) * 0.92 * (1 - U.smooth(T.ribbon1, T.ribbon1 + 0.35, tEval));
            }
            const spread = 0.03 + frac * 0.22;
            cx += (seeds[i * 4] - 0.5) * spread;
            cy += (seeds[i * 4 + 1] - 0.5) * spread - frac * 0.12;
            cz += (seeds[i * 4 + 2] - 0.5) * spread;
            sz = (1 - frac * 0.58) * (0.085 + 0.078 * seeds[i * 4 + 3]);
            rC = 1.0; gC = 0.86; bC = 0.46 + 0.34 * (1 - frac);
          } else if (i < 252) {
            // 双层反向倾斜 3D 皇冠加冕星环冲击波
            const bi = i - 180;
            const bp = U.clamp((t - T.starForm0) / 1.65, 0, 1);
            if (bp > 0 && bp < 1) {
              const ringLayer = bi % 2;
              const rad = 0.18 + U.easeOutCubic(bp) * ((ringLayer === 0 ? 5.8 : 4.4) + seeds[i * 4] * 1.4);
              const ang = (bi / 72) * Math.PI * 2 + seeds[i * 4 + 1] * 0.25 + bp * (ringLayer === 0 ? 0.75 : -0.65);
              const tilt = (ringLayer === 0 ? 0.28 : -0.26) * Math.sin(ang);
              cx = Math.cos(ang) * rad;
              cz = Math.sin(ang) * rad;
              cy = H + 0.52 + LIFT + tilt * rad * 0.36 - bp * bp * 0.95 + (seeds[i * 4 + 2] - 0.5) * 0.26;
              alpha = U.smooth(0, 0.09, bp) * (1 - U.smooth(0.32, 1.0, bp)) * 0.96;
              sz = (0.098 + 0.090 * seeds[i * 4 + 3]) * (1 - 0.35 * bp);
              const isWarm = bi % 3 !== 0;
              rC = isWarm ? 1.0 : (rose ? 1.0 : 0.72);
              gC = isWarm ? 0.89 : (rose ? 0.72 : 0.94);
              bC = isWarm ? 0.56 : 1.0;
            }
          } else {
            // 漫天华丽垂落 24K 香槟金钻星雨（48 颗自树顶星冠倾泻飘洒树身）
            const di = i - 252;
            const bp = U.clamp((t - T.starForm0 - seeds[i * 4] * 0.28) / 1.85, 0, 1);
            if (bp > 0 && bp < 1) {
              const fall = U.easeOutCubic(bp);
              const rad = 0.35 + fall * (1.2 + seeds[i * 4 + 1] * 4.2);
              const ang = (di / 48) * Math.PI * 2 + seeds[i * 4 + 2] * 1.4 - bp * 0.45;
              cx = Math.cos(ang) * rad;
              cz = Math.sin(ang) * rad;
              cy = H + 0.65 + LIFT - Math.pow(bp, 1.28) * (5.2 + seeds[i * 4 + 3] * 4.8);
              alpha = U.smooth(0, 0.12, bp) * (1 - U.smooth(0.45, 1.0, bp)) * 0.92;
              sz = (0.082 + 0.072 * seeds[i * 4]) * (1 - 0.30 * bp);
              rC = 1.0; gC = 0.88; bC = 0.54;
            }
          }
          ctA.position.setXYZ(i, cx, cy, cz);
          ctA.aSize.setX(i, sz);
          ctA.aAlpha.setX(i, alpha);
          ctA.aCol.setXYZ(i, rC, gC, bC);
        }
        ctA.position.needsUpdate = ctA.aSize.needsUpdate = ctA.aAlpha.needsUpdate = ctA.aCol.needsUpdate = true;
      } else {
        this.cometPts.visible = false;
      }

      this.snowU.uOn.value = cfg.snow ? 1 : 0;

      // 烟花
      this.fwU.uOn.value = cfg.fireworks ? 1 : 0;
      for (let s = 0; s < U.FW_SLOTS; s++) {
        const f = cfg.fireworks ? U.fireworkSlot(s, t, cfg.color) : null;
        const info = this.fwU.uInfo.value[s];
        if (!f) { info.set(-1, 0, 0, 1); continue; }
        info.set(f.lt, f.type, f.tilt, f.size);
        const side = f.center[0] < 0 ? -1 : 1;
        const sx = side * (.57 + .12 * U.hash(s, f.cycle, 21));
        const fs = .45 + .23 * U.hash(s, f.cycle, 22);
        this.tmpV.set(sx, fs, .98).unproject(cam).sub(cam.position);
        const k = (dist + Math.abs(f.center[2])) / this.tmpV.length();
        this.fwU.uCenter.value[s].copy(cam.position).addScaledVector(this.tmpV, k);
        info.w *= Math.min(1, cam.aspect / .67);
        this.fwU.uC1.value[s].set(...U.hex(f.c1));
        this.fwU.uC2.value[s].set(...U.hex(f.c2));
      }

      // 流星
      this.metU.uOn.value = cfg.meteors ? 1 : 0;
      const asp = this.w / this.h;
      for (let i = 0; i < U.METEOR_SLOTS; i++) {
        const m = cfg.meteors ? U.meteorSlot(i, t) : null;
        const A = this.metU.uMet.value[i], B = this.metU.uMetB.value[i];
        if (!m) { B.set(0, 0, 0, 0); continue; }
        A.set(m.x0 * asp, m.y0, m.dx, m.dy);
        const pr = m.prog;
        const inten = pr <= 1 ? U.smooth(0, .12, pr) * (1. - U.smooth(.72, 1., pr)) : 0;
        const dustA = pr <= 1 ? Math.min(1, pr * 3) : Math.max(0, 1 - (pr - 1) / 0.4);
        B.set(pr, m.len, inten, dustA);
      }

      const r = this.renderer;
      if (this.onBeforeRender) this.onBeforeRender(t, cfg, cam);
      r.setRenderTarget(this.rtScene);
      r.setClearColor(0x000000, 1);
      r.clear(true, true, true);
      r.render(this.scene, cam);

      this.matPre.uniforms.tSrc.value = this.rtScene.texture;
      this.matPre.uniforms.uTexel.value.set(1 / this.w, 1 / this.h);
      this._pass(this.matPre, this.mips[0]);
      for (let i = 1; i < this.mips.length; i++) {
        const src = this.mips[i - 1];
        this.matDown.uniforms.tSrc.value = src.texture;
        this.matDown.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
        this._pass(this.matDown, this.mips[i]);
      }
      let low = this.mips[this.mips.length - 1];
      for (let i = this.mips.length - 2; i >= 0; i--) {
        this.matUp.uniforms.tLow.value = low.texture;
        this.matUp.uniforms.tHigh.value = this.mips[i].texture;
        this.matUp.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
        this._pass(this.matUp, this.ups[i]);
        low = this.ups[i];
      }
      this.matComp.uniforms.tScene.value = this.rtScene.texture;
      this.matComp.uniforms.tBloom.value = this.ups[0].texture;
      this.matComp.uniforms.uTime.value = t;
      this._pass(this.matComp, null);
    }
  }

  Engine.H = H;
  window.Engine = Engine;
})();
