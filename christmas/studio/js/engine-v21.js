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
      // 珍珠星光链仅优雅垂挂在中上部清晰 6 层大裙摆（l=4,6,8,10,12,14），远离底部礼盒区
      if (isMajor && l >= 4 && l <= 14) {
        tips.sort((p, q) => p[0] - q[0]);
        tierAnchors.push({ y0, R, tips });
      }
    }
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
    return { solid, mist, core, count: n, tierAnchors, glints };
  }

  // ---------- 皇家垂挂暖金珍珠星光链 + 冰晶泪滴吊坠（外置贴合裙边外空气层不被树叶遮挡） ----------
  function buildGarlands(tierAnchors) {
    const rng = U.mulberry32(8825);
    const pos = [], rnd = [], uu = [], drop = [];
    for (const tier of tierAnchors) {
      const tips = tier.tips;
      const m = tips.length;
      if (m < 4) continue;
      for (let i = 0; i < m; i++) {
        const A = tips[i], B = tips[(i + 1) % m];
        const segN = 16;
        const sag = 0.28 + 0.16 * (tier.R / R0);
        for (let k = 0; k <= segN; k++) {
          const s = k / segN;
          let bx = U.lerp(A[1], B[1], s), by = U.lerp(A[2], B[2], s), bz = U.lerp(A[3], B[3], s);
          const rad = Math.hypot(bx, bz) || 1;
          const targetR = Math.max(rad * 1.12, tier.R * 1.14 + 0.16);
          const scaleR = targetR / rad;
          bx *= scaleR; bz *= scaleR;
          by -= Math.sin(s * Math.PI) * sag;
          pos.push(bx, by, bz);
          rnd.push(rng(), rng(), rng(), rng());
          uu.push(U.clamp(by / H, 0, 1));
          drop.push(0);
          if (k === Math.floor(segN / 2)) {
            for (let d = 1; d <= 3; d++) {
              pos.push(bx * 1.01, by - d * 0.105, bz * 1.01);
              rnd.push(rng(), rng(), rng(), 1.05 - d * 0.22);
              uu.push(U.clamp(by / H, 0, 1));
              drop.push(1);
            }
          }
        }
      }
    }
    return geo({
      position: [new Float32Array(pos), 3],
      aRnd: [new Float32Array(rnd), 4],
      aU: [new Float32Array(uu), 1],
      aDrop: [new Float32Array(drop), 1],
    });
  }

  // ---------- 十字拉丝星芒闪钻层 ----------
  function buildGlints(rawGlints) {
    const rng = U.mulberry32(9912);
    const pos = [], rnd = [], birth = [];
    const targetN = Math.min(280, rawGlints.length);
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

  // ---------- 灯串 ----------
  function buildBulbs() {
    const rng = U.mulberry32(99);
    const pos = [], rnd = [], uu = [], col = [];
    const pal = [[1.0, 0.80, 0.48], [1.0, 0.70, 0.36], [1.0, 0.88, 0.66]];
    const N = 120, turns = 4.0;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const y = 0.7 + u * (H * 0.88 - 0.7);
      const r = Rs(y) * 1.15 + 0.10;
      const a = u * turns * Math.PI * 2 + Math.PI + 0.6;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      rnd.push(rng(), rng(), rng(), rng()); uu.push(0.15 + u * 0.85);
      col.push(...pal[Math.floor(rng() * pal.length)]);
    }
    const NB = 44;
    for (let i = 0; i < NB; i++) {
      const a = i / NB * Math.PI * 2;
      const r = Rs(0.4) * 1.0;
      pos.push(Math.cos(a) * r, 0.52 + Math.sin(a * 3) * 0.04, Math.sin(a) * r);
      rnd.push(rng(), rng(), rng(), rng()); uu.push(i / NB * 0.15);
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

  // ---------- 树下 18 个礼物盒（返回几何体与地面接触阴影坐标数组） ----------
  function buildGifts() {
    const rng = U.mulberry32(2412);
    const pos = [], nrm = [], col = [], rnd = [], birth = [];
    const palettes = [
      [[.67, .12, .22], [.98, .82, .51]], [[.24, .44, .66], [.91, .97, 1]],
      [[.83, .80, .73], [.55, .19, .28]], [[.80, .61, .31], [1, .92, .73]],
      [[.11, .38, .33], [.91, .80, .54]], [[.42, .37, .59], [.93, .89, 1]]
    ];
    const smallScreen = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
    const boxes = [];
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 12 : 6;
      for (let j = 0; j < count; j++) {
        const a = (j + (ring ? .5 : 0)) * Math.PI * 2 / count + (rng() - .5) * .10;
        const r = (ring === 0 ? 5.02 : 4.05) + rng() * .30;
        const size = (ring === 0 ? .92 : .76) + rng() * .30;
        const [c, rb] = palettes[(j + ring * 3) % palettes.length];
        boxes.push({ a, r, w: size, h: size * (.54 + rng() * .32), d: size * (.76 + rng() * .22), c, rb });
      }
    }
    const shadowVectors = [];
    const shadowColors = [];
    boxes.forEach((bx, bi) => {
      const cxw = Math.cos(bx.a) * bx.r, czw = Math.sin(bx.a) * bx.r;
      // 注意地面 plane 旋转了 -PI/2 around X，所以 plane 的局部 (x, y) 对应世界的 (x, -z)
      shadowVectors.push(new THREE.Vector4(cxw, -czw, Math.max(bx.w, bx.d) * 0.72, 1.0));
      shadowColors.push(new THREE.Vector3(bx.c[0], bx.c[1], bx.c[2]));
      const yaw = rng() * Math.PI;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const tb = T.orn1 + 0.1 + bi * 0.085;
      const put = (lx, ly, lz, n, c) => {
        pos.push(cxw + cy * lx - sy * lz, ly, czw + sy * lx + cy * lz);
        nrm.push(cy * n[0] - sy * n[2], n[1], sy * n[0] + cy * n[2]);
        const v = 0.85 + 0.3 * rng();
        col.push(c[0] * v, c[1] * v, c[2] * v); rnd.push(rng(), rng(), rng(), rng()); birth.push(tb);
      };
      const hw = bx.w / 2, hd = bx.d / 2, h = bx.h;
      const band = 0.06;
      const isRibbon = (u, v) => Math.abs(u) < band || Math.abs(v) < band;
      const dens = smallScreen ? 1300 : 1950;
      const face = (nfn, area, sample) => { const n = Math.round(area * dens); for (let i = 0; i < n; i++) sample(nfn); };
      face([0, 1, 0], bx.w * bx.d, n => { const x = (rng() - .5) * bx.w, z = (rng() - .5) * bx.d; put(x, h, z, n, isRibbon(x, z) ? bx.rb : bx.c); });
      face([0, 0, 1], bx.w * h, n => { const x = (rng() - .5) * bx.w, y = rng() * h; put(x, y, hd, n, Math.abs(x) < band ? bx.rb : bx.c); });
      face([0, 0, -1], bx.w * h, n => { const x = (rng() - .5) * bx.w, y = rng() * h; put(x, y, -hd, n, Math.abs(x) < band ? bx.rb : bx.c); });
      face([1, 0, 0], bx.d * h, n => { const z = (rng() - .5) * bx.d, y = rng() * h; put(hw, y, z, n, Math.abs(z) < band ? bx.rb : bx.c); });
      face([-1, 0, 0], bx.d * h, n => { const z = (rng() - .5) * bx.d, y = rng() * h; put(-hw, y, z, n, Math.abs(z) < band ? bx.rb : bx.c); });
      for (const side of [-1, 1]) {
        for (let i = 0; i < (smallScreen ? 230 : 350); i++) {
          const t = rng() * Math.PI * 2, s = 0.14 + 0.03 * rng();
          const lx = side * (0.05 + s * (1 + Math.cos(t)) * 0.55), ly = h + 0.02 + s * Math.sin(t) * 0.6 + s * 0.55;
          put(lx, ly, (rng() - .5) * 0.06, [side * 0.3, 0.9, 0.3], bx.rb);
        }
      }
      for (let i = 0; i < 60; i++) put((rng() - .5) * 0.08, h + 0.04 + rng() * 0.06, (rng() - .5) * 0.08, [0, 1, 0], bx.rb);
    });
    return {
      geometry: geo({ position: [new Float32Array(pos), 3], aNorm: [new Float32Array(nrm), 3], aCol: [new Float32Array(col), 3], aRnd: [new Float32Array(rnd), 4], aBirth: [new Float32Array(birth), 1] }),
      shadowVectors,
      shadowColors,
    };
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

      // 挂饰
      const orn = buildOrnaments();
      const balls = new THREE.Points(orn.balls, new THREE.ShaderMaterial({
        vertexShader: S.ballVert, fragmentShader: S.treeFragSolid, uniforms: { uTime, uPx },
        depthWrite: true, depthTest: true, transparent: true, blending: THREE.NormalBlending,
      }));
      balls.renderOrder = 2; balls.frustumCulled = false;
      this.treeGroup.add(balls); this.ornBalls = balls;
      const flakes = new THREE.Points(orn.flakes, pointsMat(S.flakeVert, S.glowFrag, { uTime, uPx }));
      flakes.renderOrder = 12; flakes.frustumCulled = false;
      this.treeGroup.add(flakes); this.ornFlakes = flakes;

      // 礼物盒
      const giftData = buildGifts();
      const gifts = new THREE.Points(giftData.geometry, new THREE.ShaderMaterial({
        vertexShader: S.giftVert, fragmentShader: S.treeFragSolid, uniforms: { uTime, uPx },
        depthWrite: true, depthTest: true, transparent: true, blending: THREE.NormalBlending,
      }));
      gifts.renderOrder = 3; gifts.frustumCulled = false;
      sc.add(gifts); this.giftParticles = gifts;

      // 地面接触阴影平面（NormalBlending）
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

      // 彩带与珍珠星光链、十字星芒闪钻
      this.ribbonU = { uTime, uPx, uHead: { value: 0 }, uMix: { value: 0 }, uH: { value: H }, uDur: { value: T.ribbon1 - T.ribbon0 }, uColA: colU(), uColB: colU(), uRose: { value: 0 } };
      const ribbon = new THREE.Points(buildRibbon(), pointsMat(S.ribbonVert, S.glowFrag, this.ribbonU));
      ribbon.renderOrder = 11; ribbon.frustumCulled = false;
      this.treeGroup.add(ribbon);

      this.garlandU = { uTime, uPx, uT0: { value: T.garland0 }, uT1: { value: T.garland1 }, uRose: { value: 0 } };
      const garlands = new THREE.Points(buildGarlands(tree.tierAnchors), pointsMat(S.garlandVert, S.glowFrag, this.garlandU));
      garlands.renderOrder = 12; garlands.frustumCulled = false;
      this.treeGroup.add(garlands); this.garlandParticles = garlands;

      this.glintU = { uTime, uPx, uRose: { value: 0 } };
      const glints = new THREE.Points(buildGlints(tree.glints), pointsMat(S.glintVert, S.glintFrag, this.glintU));
      glints.renderOrder = 15; glints.frustumCulled = false;
      this.treeGroup.add(glints); this.glintParticles = glints;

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
      this.matPre = m(S.prefilterFrag, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0.92 } });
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
      this.garlandU.uRose.value = rose ? 1 : 0;
      this.glintU.uRose.value = rose ? 1 : 0;
      this.starU.uRose.value = rose ? 1 : 0;
      this.galaxyU.uRose.value = rose ? 1 : 0;
      this.bgMat.uniforms.uRose.value = rose ? 1 : 0;
      this.classicStar.visible = !rose; this.roseHeart.visible = rose;
      this.ornBalls.visible = this.ornFlakes.visible = this.giftParticles.visible = this.bulbParticles.visible = true;
      this.matComp.uniforms.uBloom.value = rose ? .60 : .54;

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
      this.starU.uBright.value = U.lerp(1.18, rose ? .84 : .46, U.smooth(T.starForm0, T.starForm1 + 0.6, t));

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
