/* V23: 梦幻水晶星尘灵鹿 — 高精度平滑放样 3D 雕塑、双色琉璃星尘材质与拆信/圣诞树双舞台互动 */
(function () {
  'use strict';

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 沿 3D 曲线生成平滑截面放样几何体（闭合两端，自动连续标架与平滑法线）
  function loftCurve(pts3D, rxArr, ryArr, tubularSeg, radialSeg) {
    const vecs = pts3D.map(p => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.45);
    const nPts = rxArr.length;
    const sampleR = (arr, u) => {
      const f = clamp(u, 0, 1) * (nPts - 1);
      const i = Math.min(nPts - 2, Math.floor(f));
      return lerp(arr[i], arr[i + 1], f - i);
    };

    const ringCount = tubularSeg + 1;
    const vertPerRing = radialSeg + 1;
    const positions = [];
    const uvs = [];
    const indices = [];

    const prevB = new THREE.Vector3();
    const tangents = [];
    const points = [];
    for (let i = 0; i <= tubularSeg; i++) {
      const u = i / tubularSeg;
      points.push(curve.getPointAt(u));
      tangents.push(curve.getTangentAt(u).normalize());
    }

    // Bishop 并行传输标架，消除 3D 弯折扭转奇点
    const normals = [];
    const binormals = [];
    {
      const t0 = tangents[0];
      const ref = Math.abs(t0.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const n0 = new THREE.Vector3().crossVectors(ref, t0).normalize();
      const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
      normals.push(n0);
      binormals.push(b0);
    }
    for (let i = 1; i <= tubularSeg; i++) {
      const prevT = tangents[i - 1];
      const curT = tangents[i];
      const prevN = normals[i - 1].clone();
      const axis = new THREE.Vector3().crossVectors(prevT, curT);
      const axisLen = axis.length();
      if (axisLen > 1e-5) {
        axis.divideScalar(axisLen);
        const ang = Math.acos(clamp(prevT.dot(curT), -1, 1));
        prevN.applyAxisAngle(axis, ang);
      }
      prevN.normalize();
      const curB = new THREE.Vector3().crossVectors(curT, prevN).normalize();
      normals.push(prevN);
      binormals.push(curB);
    }

    // 尽量使 binormal 指向世界 +Y 方向附近以便椭圆 (rx=横向Z, ry=纵向Y) 对齐解剖上下
    for (let i = 0; i <= tubularSeg; i++) {
      const u = i / tubularSeg;
      const c = points[i];
      const T = tangents[i];
      // 以世界 +Y 投影作为“背腹方向 B”，侧面方向 S = T x B
      let B = new THREE.Vector3(0, 1, 0).addScaledVector(T, -T.y);
      if (B.lengthSq() < 1e-4) B = binormals[i].clone();
      else B.normalize();
      // 保持符号一致性防止翻转
      if (i > 0 && B.dot(prevB) < 0) B.negate();
      prevB.copy(B);
      const S = new THREE.Vector3().crossVectors(T, B).normalize();

      const rx = sampleR(rxArr, u);
      const ry = sampleR(ryArr, u);

      for (let j = 0; j <= radialSeg; j++) {
        const v = j / radialSeg;
        const th = v * Math.PI * 2;
        const ct = Math.cos(th), st = Math.sin(th);
        const px = c.x + S.x * ct * rx + B.x * st * ry;
        const py = c.y + S.y * ct * rx + B.y * st * ry;
        const pz = c.z + S.z * ct * rx + B.z * st * ry;
        positions.push(px, py, pz);
        uvs.push(u, v);
      }
    }

    for (let i = 0; i < tubularSeg; i++) {
      for (let j = 0; j < radialSeg; j++) {
        const a = i * vertPerRing + j;
        const b = (i + 1) * vertPerRing + j;
        const c = (i + 1) * vertPerRing + (j + 1);
        const d = i * vertPerRing + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    // 闭合前端盖 & 后端盖
    const startCenterIdx = positions.length / 3;
    const pStart = points[0].clone().addScaledVector(tangents[0], -0.008);
    positions.push(pStart.x, pStart.y, pStart.z);
    uvs.push(0, 0.5);
    for (let j = 0; j < radialSeg; j++) {
      indices.push(startCenterIdx, j + 1, j);
    }

    const endCenterIdx = positions.length / 3;
    const pEnd = points[tubularSeg].clone().addScaledVector(tangents[tubularSeg], 0.008);
    positions.push(pEnd.x, pEnd.y, pEnd.z);
    uvs.push(1, 0.5);
    const lastBase = (ringCount - 1) * vertPerRing;
    for (let j = 0; j < radialSeg; j++) {
      indices.push(endCenterIdx, lastBase + j, lastBase + j + 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // 生成变半径光滑角管几何
  function taperedTube(pts3D, rStart, rEnd, tubularSeg, radialSeg) {
    const curve = new THREE.CatmullRomCurve3(pts3D.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const rxArr = [], ryArr = [];
    for (let i = 0; i <= tubularSeg; i++) {
      const u = i / tubularSeg;
      const r = lerp(rStart, rEnd, Math.pow(u, 0.85));
      rxArr.push(r);
      ryArr.push(r);
    }
    const sampled = [];
    const nCtrl = 10;
    for (let i = 0; i <= nCtrl; i++) {
      const p = curve.getPointAt(i / nCtrl);
      sampled.push([p.x, p.y, p.z]);
    }
    return loftCurve(sampled, rxArr, ryArr, tubularSeg, radialSeg);
  }

  // 外层冰种星钻琉璃着色器（无 fwidth，全 pow 底数安全保护）
  const CRYSTAL_VERT = `
  varying vec3 vNormW;
  varying vec3 vPosW;
  varying vec2 vUv;
  void main(){
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    vec3 nRaw = mat3(modelMatrix) * normal;
    float nLen = length(nRaw);
    vNormW = nLen > 1e-4 ? nRaw / nLen : vec3(0.0, 1.0, 0.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

  const CRYSTAL_FRAG = `
  precision highp float;
  varying vec3 vNormW;
  varying vec3 vPosW;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uRose;
  uniform float uAlpha;
  uniform float uBellyGlow;
  uniform float uHitFlash;

  void main(){
    float nLen = length(vNormW);
    vec3 N = nLen > 1e-4 ? vNormW / nLen : vec3(0.0, 1.0, 0.0);
    vec3 camD = cameraPosition - vPosW;
    float camL = length(camD);
    vec3 V = camL > 1e-4 ? camD / camL : vec3(0.0, 0.0, 1.0);
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);

    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.15);
    float coreMask = pow(ndv, 1.35);

    // 冰晶蓝 vs 星钻粉珀体积色彩
    vec3 deepTint = mix(vec3(0.16, 0.42, 0.78), vec3(0.56, 0.24, 0.54), uRose);
    vec3 midTint  = mix(vec3(0.56, 0.88, 1.00), vec3(1.00, 0.70, 0.88), uRose);
    vec3 edgeIce  = mix(vec3(0.84, 0.97, 1.00), vec3(1.00, 0.88, 0.96), uRose);
    vec3 warmKey  = vec3(1.00, 0.86, 0.62);

    // 三点布光：左上方星河冷主光 + 右后树心香槟暖逆光 + 微弱底反光
    vec3 L1 = normalize(vec3(-0.45, 0.72, 0.62));
    vec3 L2 = normalize(vec3(0.55, 0.48, -0.68));
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 48.0);
    float spec2 = pow(clamp(dot(N, H2), 0.0, 1.0), 32.0);

    // 琉璃内折射闪光微纹
    float shimmer = 0.5 + 0.5 * sin(vPosW.x * 18.0 + vPosW.y * 22.0 - uTime * 2.2);
    float facet = pow(max(0.0, shimmer), 6.0) * 0.26;

    // 胸腹柔和奶油星雾过渡（让头部、胸前更有灵秀白透感）
    float belly = smoothstep(-0.3, 0.7, -N.y) * uBellyGlow;
    vec3 bodyCol = mix(deepTint, midTint, 0.35 + 0.55 * diff1 + coreMask * 0.22);
    bodyCol = mix(bodyCol, vec3(0.95, 0.98, 1.0), belly * 0.36);

    vec3 rimCol = mix(edgeIce, warmKey, 0.36 * diff2) * fresnel * (1.28 + 0.35 * uHitFlash);
    vec3 specCol = vec3(1.0, 0.98, 0.96) * (spec1 * 1.15 + spec2 * 0.75) + midTint * facet;

    vec3 col = bodyCol * (0.58 + 0.55 * diff1) + rimCol + specCol + warmKey * diff2 * 0.22 * fresnel;
    col += mix(vec3(0.75, 0.94, 1.0), vec3(1.0, 0.80, 0.92), uRose) * uHitFlash * 0.32;

    float alpha = clamp(mix(0.56, 0.97, fresnel + spec1 * 0.45) * uAlpha, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }`;

  // 24K 香槟金 / 红丝绒菲涅尔质感着色器（鹿角、金铃铛、红丝绒项圈）
  const ACCENT_VERT = CRYSTAL_VERT;
  const ACCENT_FRAG = `
  precision highp float;
  varying vec3 vNormW;
  varying vec3 vPosW;
  uniform float uTime;
  uniform float uRose;
  uniform float uAlpha;
  uniform vec3 uBaseCol;
  uniform vec3 uGlowCol;
  uniform float uEmit;
  uniform float uHitFlash;

  void main(){
    float nLen = length(vNormW);
    vec3 N = nLen > 1e-4 ? vNormW / nLen : vec3(0.0, 1.0, 0.0);
    vec3 camD = cameraPosition - vPosW;
    float camL = length(camD);
    vec3 V = camL > 1e-4 ? camD / camL : vec3(0.0, 0.0, 1.0);
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.0);
    vec3 L = normalize(vec3(-0.4, 0.78, 0.65));
    float diff = 0.42 + 0.58 * max(dot(N, L), 0.0);
    float spec = pow(clamp(dot(N, normalize(L + V)), 0.0, 1.0), 36.0);
    float pulse = 0.88 + 0.12 * sin(uTime * 2.6 + vPosW.y * 6.0);
    vec3 col = uBaseCol * diff + uGlowCol * (uEmit * pulse + fresnel * 0.72 + uHitFlash * 0.45) + vec3(1.0, 0.97, 0.9) * spec * 0.95;
    gl_FragColor = vec4(col, clamp(uAlpha, 0.0, 1.0));
  }`;

  // 体内星尘与互动心星粒子着色器
  const STAR_PTS_VERT = `
  attribute vec4 aRnd;
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPx;
  uniform float uRose;
  uniform float uAlpha;
  varying vec3 vCol;
  varying float vA;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.55 + 0.45 * pow(max(0.0, 0.5 + 0.5 * sin(uTime * (1.8 + aRnd.x * 2.4) + aPhase)), 4.0);
    vec3 iceC = mix(vec3(0.76, 0.94, 1.0), vec3(1.0, 0.90, 0.66), step(0.58, aRnd.y));
    vec3 roseC = mix(vec3(1.0, 0.76, 0.92), vec3(1.0, 0.91, 0.68), step(0.55, aRnd.y));
    vCol = mix(iceC, roseC, uRose) * (0.85 + 0.75 * tw);
    vA = uAlpha * (0.42 + 0.58 * tw);
    float dist = max(0.3, -mv.z);
    gl_PointSize = clamp(aSize * uPx / dist * (0.85 + 0.35 * tw), 1.2, 36.0);
  }`;

  const STAR_PTS_FRAG = `
  precision highp float;
  varying vec3 vCol;
  varying float vA;
  void main(){
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    if(r > 1.0) discard;
    float core = exp(-r * 10.0);
    float star = (exp(-abs(p.x) * 16.0 - abs(p.y) * 3.0) + exp(-abs(p.y) * 16.0 - abs(p.x) * 3.0)) * 0.45;
    float a = (core + star) * (1.0 - smoothstep(0.65, 1.0, r)) * vA;
    float alpha = clamp(max(max(vCol.r, vCol.g), vCol.b) * a, 0.0, 1.0);
    gl_FragColor = vec4(vCol * a, alpha);
  }`;

  // 脚下呼吸星纹光环着色器
  const RING_VERT = `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
  const RING_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uRose;
  uniform float uAlpha;
  uniform float uHitFlash;
  void main(){
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if(r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float ring1 = exp(-pow((r - 0.74) / 0.055, 2.0));
    float ring2 = exp(-pow((r - 0.46) / 0.035, 2.0)) * (0.55 + 0.45 * sin(ang * 6.0 + uTime * 2.2));
    float inner = exp(-r * r * 5.2) * 0.42;
    vec3 c1 = mix(vec3(0.55, 0.86, 1.0), vec3(1.0, 0.68, 0.88), uRose);
    vec3 c2 = vec3(1.0, 0.87, 0.58);
    float ringLum = ring1 * 0.95 + ring2 * 0.65 + inner;
    vec3 col = mix(c1, c2, ring2 * 0.65 + uHitFlash * 0.45) * ringLum;
    float env = (1.0 - smoothstep(0.84, 1.0, r)) * uAlpha * (0.85 + 0.15 * sin(uTime * 2.4) + uHitFlash * 0.65);
    float outA = clamp(ringLum * env, 0.0, 1.0);
    gl_FragColor = vec4(col * env, outA);
  }`;

  // 创建阴影径向渐变纹理
  let sharedShadowTex = null;
  function getShadowTex() {
    if (sharedShadowTex) return sharedShadowTex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, 'rgba(3, 8, 22, 0.62)');
    g.addColorStop(0.55, 'rgba(3, 8, 22, 0.28)');
    g.addColorStop(1, 'rgba(3, 8, 22, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    sharedShadowTex = new THREE.CanvasTexture(c);
    return sharedShadowTex;
  }

  // 构建 3D 梦幻水晶星尘灵鹿实例
  function buildCrystalFawn(opts) {
    const o = opts || {};
    const pxScale = o.pxScale || 420;
    const rng = makeRng(20261224);

    const uniforms = {
      uTime: { value: 0 },
      uRose: { value: 0 },
      uAlpha: { value: 1 },
      uPx: { value: pxScale },
      uHitFlash: { value: 0 },
    };

    const crystalMat = new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_VERT,
      fragmentShader: CRYSTAL_FRAG,
      uniforms: Object.assign({}, uniforms, { uBellyGlow: { value: 1.0 } }),
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });

    const goldMat = new THREE.ShaderMaterial({
      vertexShader: ACCENT_VERT,
      fragmentShader: ACCENT_FRAG,
      uniforms: Object.assign({}, uniforms, {
        uBaseCol: { value: new THREE.Vector3(0.92, 0.72, 0.34) },
        uGlowCol: { value: new THREE.Vector3(1.0, 0.90, 0.62) },
        uEmit: { value: 0.68 },
      }),
      transparent: true,
      depthWrite: true,
    });

    const collarMat = new THREE.ShaderMaterial({
      vertexShader: ACCENT_VERT,
      fragmentShader: ACCENT_FRAG,
      uniforms: Object.assign({}, uniforms, {
        uBaseCol: { value: new THREE.Vector3(0.68, 0.12, 0.24) },
        uGlowCol: { value: new THREE.Vector3(1.0, 0.56, 0.42) },
        uEmit: { value: 0.32 },
      }),
      transparent: true,
      depthWrite: true,
    });

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161222, transparent: true, opacity: 0.98 });
    const eyeHiMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98 });
    const noseMat = new THREE.MeshBasicMaterial({ color: 0xffd7a3, transparent: true, opacity: 0.95 });

    const root = new THREE.Group();
    const noShadowDisc = !!o.noShadowDisc;
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.65),
      new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false, opacity: noShadowDisc ? 0.0 : 0.65 })
    );
    shadowMesh.visible = !noShadowDisc;
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0.0, 0.014, 0.0);
    shadowMesh.renderOrder = 2;
    root.add(shadowMesh);

    const haloMat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: Object.assign({}, uniforms, { uAlpha: { value: noShadowDisc ? 0.42 : 1.0 } }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(noShadowDisc ? 1.28 : 1.75, noShadowDisc ? 1.28 : 1.75), haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.set(0.04, 0.020, 0.0);
    haloMesh.renderOrder = 5;
    root.add(haloMesh);

    // 整体摆动骨盆/躯干根节点（迈步起伏、轻跃倾斜）
    const bodyRig = new THREE.Group();
    root.add(bodyRig);

    // 1. 躯干 + 修长天鹅颈一体放样
    const torsoPts = [
      [-0.44, 0.72, 0], [-0.30, 0.76, 0], [-0.04, 0.73, 0],
      [0.24, 0.77, 0], [0.35, 0.90, 0], [0.42, 1.10, 0], [0.47, 1.28, 0]
    ];
    const torsoRx = [0.065, 0.145, 0.132, 0.162, 0.102, 0.072, 0.062];
    const torsoRy = [0.075, 0.168, 0.152, 0.185, 0.112, 0.078, 0.066];
    const torsoMesh = new THREE.Mesh(loftCurve(torsoPts, torsoRx, torsoRy, 34, 18), crystalMat);
    torsoMesh.renderOrder = 6;
    bodyRig.add(torsoMesh);

    // 2. 灵巧上翘小鹿尾
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-0.42, 0.77, 0);
    const tailGeo = loftCurve(
      [[0, 0, 0], [-0.055, 0.055, 0], [-0.095, 0.125, 0], [-0.11, 0.175, 0]],
      [0.036, 0.042, 0.026, 0.008],
      [0.042, 0.052, 0.032, 0.010],
      10, 10
    );
    const tailMesh = new THREE.Mesh(tailGeo, crystalMat);
    tailMesh.renderOrder = 6;
    tailPivot.add(tailMesh);
    bodyRig.add(tailPivot);

    // 3. 皇家红丝绒项圈 + 飘带 + 可摆动金铃铛
    const collarPivot = new THREE.Group();
    collarPivot.position.set(0.355, 0.90, 0);
    collarPivot.rotation.z = -0.52;
    const collarGeo = new THREE.TorusGeometry(0.116, 0.022, 10, 28);
    collarGeo.rotateX(Math.PI / 2);
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.renderOrder = 7;
    collarPivot.add(collarMesh);

    // 颈侧红丝绒小飘带
    const ribbonGeo = loftCurve(
      [[0.02, -0.02, 0.095], [-0.06, -0.07, 0.11], [-0.14, -0.14, 0.12]],
      [0.024, 0.030, 0.014],
      [0.008, 0.008, 0.004],
      8, 8
    );
    const ribbonMesh = new THREE.Mesh(ribbonGeo, collarMat);
    ribbonMesh.renderOrder = 7;
    collarPivot.add(ribbonMesh);

    const bellPivot = new THREE.Group();
    bellPivot.position.set(0.125, -0.015, 0);
    const bellSphere = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), goldMat);
    bellSphere.position.set(0.01, -0.045, 0);
    bellSphere.renderOrder = 7;
    bellPivot.add(bellSphere);
    collarPivot.add(bellPivot);
    bodyRig.add(collarPivot);

    // 4. 头部枢纽 (位于颈顶)
    const headPivot = new THREE.Group();
    headPivot.position.set(0.47, 1.28, 0);
    bodyRig.add(headPivot);

    const headPts = [
      [-0.05, -0.02, 0], [0.02, 0.045, 0], [0.10, 0.025, 0], [0.18, -0.012, 0], [0.245, -0.024, 0]
    ];
    const headRx = [0.058, 0.096, 0.080, 0.052, 0.030];
    const headRy = [0.062, 0.104, 0.074, 0.048, 0.030];
    const headMesh = new THREE.Mesh(loftCurve(headPts, headRx, headRy, 18, 16), crystalMat);
    headMesh.renderOrder = 6;
    headPivot.add(headMesh);

    // 香槟粉金小鼻尖
    const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), noseMat);
    noseMesh.position.set(0.248, -0.014, 0);
    noseMesh.scale.set(0.95, 0.85, 1.15);
    noseMesh.renderOrder = 7;
    headPivot.add(noseMesh);

    // 双眼（支持实时眨眼 scale.y）
    const eyeGeo = new THREE.SphereGeometry(0.024, 10, 8);
    const hiGeo1 = new THREE.SphereGeometry(0.0085, 6, 6);
    const hiGeo2 = new THREE.SphereGeometry(0.0045, 6, 6);
    const eyes = [];
    for (const side of [-1, 1]) {
      const eg = new THREE.Group();
      eg.position.set(0.115, 0.042, side * 0.073);
      const eb = new THREE.Mesh(eyeGeo, eyeMat);
      eb.scale.set(0.85, 1.18, 0.72);
      const h1 = new THREE.Mesh(hiGeo1, eyeHiMat);
      h1.position.set(0.014, 0.012, side * 0.011);
      const h2 = new THREE.Mesh(hiGeo2, eyeHiMat);
      h2.position.set(0.012, -0.008, side * 0.012);
      eg.add(eb, h1, h2);
      headPivot.add(eg);
      eyes.push(eg);
    }

    // 柳叶灵动双耳
    const ears = [];
    const earGeo = loftCurve(
      [[0, 0, 0], [0.01, 0.065, 0], [0.004, 0.135, 0], [-0.012, 0.185, 0]],
      [0.022, 0.042, 0.032, 0.008],
      [0.014, 0.018, 0.012, 0.005],
      10, 10
    );
    for (const side of [-1, 1]) {
      const earP = new THREE.Group();
      earP.position.set(-0.015, 0.095, side * 0.072);
      earP.rotation.set(side * 0.42, side * -0.25, 0.24);
      const em = new THREE.Mesh(earGeo, crystalMat);
      em.renderOrder = 6;
      earP.add(em);
      headPivot.add(earP);
      ears.push({ pivot: earP, side, baseRotX: side * 0.42, baseRotZ: 0.24 });
    }

    // 24K 香槟金三叉发光鹿角（主枝 + 眉叉 + 上侧叉）
    const antlerTips = [];
    for (const side of [-1, 1]) {
      const ag = new THREE.Group();
      ag.position.set(0.015, 0.115, side * 0.045);
      // 主枝优美 S 型曲线
      const mainPts = [
        [0, 0, 0], [-0.045, 0.11, side * 0.045], [-0.075, 0.22, side * 0.095], [-0.015, 0.33, side * 0.11], [0.055, 0.40, side * 0.085]
      ];
      const browPts = [
        [-0.035, 0.085, side * 0.035], [0.045, 0.145, side * 0.055], [0.105, 0.195, side * 0.045]
      ];
      const upperPts = [
        [-0.055, 0.21, side * 0.09], [0.015, 0.275, side * 0.145], [0.055, 0.34, side * 0.155]
      ];
      const backPts = [
        [-0.068, 0.24, side * 0.10], [-0.115, 0.32, side * 0.12]
      ];
      for (const [pts, r0, r1] of [
        [mainPts, 0.020, 0.0055],
        [browPts, 0.013, 0.0045],
        [upperPts, 0.012, 0.0045],
        [backPts, 0.010, 0.004]
      ]) {
        const tm = new THREE.Mesh(taperedTube(pts, r0, r1, 12, 8), goldMat);
        tm.renderOrder = 7;
        ag.add(tm);
      }
      antlerTips.push([0.055, 0.40, side * 0.085], [0.105, 0.195, side * 0.045], [0.055, 0.34, side * 0.155]);
      headPivot.add(ag);
    }

    // 5. 四条双关节修长鹿腿 (带香槟金水晶蹄)
    const upperFrontGeo = loftCurve([[0, 0, 0], [0, -0.18, 0], [0, -0.355, 0]], [0.058, 0.042, 0.030], [0.068, 0.046, 0.032], 10, 10);
    const lowerLegGeo = loftCurve([[0, 0, 0], [0, -0.18, 0], [0, -0.345, 0]], [0.028, 0.021, 0.022], [0.030, 0.022, 0.023], 10, 10);
    const thighHindGeo = loftCurve([[0, 0, 0], [-0.045, -0.19, 0], [-0.075, -0.37, 0]], [0.064, 0.052, 0.032], [0.082, 0.062, 0.036], 10, 10);
    const lowerHindGeo = loftCurve([[0, 0, 0], [0.040, -0.17, 0], [0.072, -0.35, 0]], [0.030, 0.021, 0.022], [0.032, 0.022, 0.023], 10, 10);
    const hoofGeo = loftCurve([[0, 0, 0], [0.012, -0.028, 0], [0.018, -0.050, 0]], [0.024, 0.026, 0.028], [0.026, 0.028, 0.030], 5, 10);

    const legs = [];
    const legSpecs = [
      { id: 'FL', pos: [0.25, 0.72, -0.095], hind: false, phase: 0 },
      { id: 'FR', pos: [0.25, 0.72,  0.095], hind: false, phase: Math.PI },
      { id: 'HL', pos: [-0.29, 0.74, -0.102], hind: true, phase: Math.PI },
      { id: 'HR', pos: [-0.29, 0.74,  0.102], hind: true, phase: 0 },
    ];
    for (const sp of legSpecs) {
      const hip = new THREE.Group();
      hip.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      const upper = new THREE.Mesh(sp.hind ? thighHindGeo : upperFrontGeo, crystalMat);
      upper.renderOrder = 6;
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(sp.hind ? -0.075 : 0, sp.hind ? -0.37 : -0.355, 0);
      const lower = new THREE.Mesh(sp.hind ? lowerHindGeo : lowerLegGeo, crystalMat);
      lower.renderOrder = 6;
      knee.add(lower);

      const hoof = new THREE.Mesh(hoofGeo, goldMat);
      hoof.position.set(sp.hind ? 0.072 : 0, sp.hind ? -0.345 : -0.340, 0);
      hoof.renderOrder = 7;
      knee.add(hoof);

      hip.add(knee);
      bodyRig.add(hip);
      legs.push({ hip, knee, phase: sp.phase, hind: sp.hind });
    }

    // 6. 体内流光星尘银河 + 鹿角尖星芒 + 梅花星斑（Points）
    const iPos = [], iRnd = [], iSize = [], iPhase = [];
    const addStar = (x, y, z, sz, ph) => {
      iPos.push(x, y, z);
      iRnd.push(rng(), rng(), rng(), rng());
      iSize.push(sz);
      iPhase.push(ph == null ? rng() * Math.PI * 2 : ph);
    };
    // 躯干与颈部体内星尘（280 颗）
    for (let i = 0; i < 280; i++) {
      const u = rng();
      let cx, cy, crx, cry;
      if (u < 0.74) {
        const s = u / 0.74;
        cx = lerp(-0.38, 0.30, s);
        cy = 0.74 + Math.sin(s * Math.PI) * 0.03;
        crx = 0.105 * (0.75 + 0.3 * Math.sin(s * Math.PI));
        cry = 0.125 * (0.75 + 0.3 * Math.sin(s * Math.PI));
      } else {
        const s = (u - 0.74) / 0.26;
        cx = lerp(0.32, 0.46, s);
        cy = lerp(0.84, 1.26, s);
        crx = lerp(0.08, 0.042, s);
        cry = crx;
      }
      const ang = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * 0.85;
      addStar(cx + (rng() - 0.5) * 0.04, cy + Math.sin(ang) * cry * rad, Math.cos(ang) * crx * rad, 0.030 + 0.032 * rng());
    }
    // 鹿背两侧闪烁梅花星斑（14 颗柔大星花）
    const spots = [
      [-0.22, 0.82, 0.135], [-0.11, 0.84, 0.138], [-0.28, 0.78, 0.135],
      [-0.17, 0.76, 0.138], [-0.03, 0.81, 0.132], [0.06, 0.82, 0.140], [-0.08, 0.74, 0.138]
    ];
    for (const [sx, sy, sz] of spots) {
      for (const sd of [-1, 1]) addStar(sx, sy, sz * sd, 0.056 + 0.015 * rng());
    }

    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(iPos, 3));
    innerGeo.setAttribute('aRnd', new THREE.Float32BufferAttribute(iRnd, 4));
    innerGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(iSize, 1));
    innerGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(iPhase, 1));
    const innerPtsMat = new THREE.ShaderMaterial({
      vertexShader: STAR_PTS_VERT,
      fragmentShader: STAR_PTS_FRAG,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const innerStars = new THREE.Points(innerGeo, innerPtsMat);
    innerStars.renderOrder = 8;
    bodyRig.add(innerStars);

    // 鹿角尖 6 颗闪烁星芒（挂在 headPivot 随头转动）
    const hPos = [], hRnd = [], hSize = [], hPhase = [];
    for (let i = 0; i < antlerTips.length; i++) {
      const tip = antlerTips[i];
      hPos.push(0.015 + tip[0], 0.115 + tip[1], tip[2]);
      hRnd.push(0.9, 0.8, 0.9, 0.9);
      hSize.push(0.085);
      hPhase.push(i * 1.1);
    }
    const hornStarGeo = new THREE.BufferGeometry();
    hornStarGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
    hornStarGeo.setAttribute('aRnd', new THREE.Float32BufferAttribute(hRnd, 4));
    hornStarGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(hSize, 1));
    hornStarGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(hPhase, 1));
    const hornStars = new THREE.Points(hornStarGeo, innerPtsMat);
    hornStars.renderOrder = 9;
    headPivot.add(hornStars);

    // 7. 互动升腾星尘爱心粒子池（44 颗，轻抚触发时绕鹿身与头顶绽放升腾）
    const BURST_N = 44;
    const bPos = new Float32Array(BURST_N * 3);
    const bVel = new Float32Array(BURST_N * 3);
    const bLife = new Float32Array(BURST_N);
    const bRnd = new Float32Array(BURST_N * 4);
    const bSize = new Float32Array(BURST_N);
    const bPhase = new Float32Array(BURST_N);
    for (let i = 0; i < BURST_N; i++) {
      bRnd[i * 4] = rng(); bRnd[i * 4 + 1] = rng(); bRnd[i * 4 + 2] = rng(); bRnd[i * 4 + 3] = rng();
      bSize[i] = 0.055 + 0.045 * rng();
      bPhase[i] = rng() * 6.28;
    }
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    burstGeo.setAttribute('aRnd', new THREE.BufferAttribute(bRnd, 4));
    burstGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
    burstGeo.setAttribute('aPhase', new THREE.BufferAttribute(bPhase, 1));
    const burstMat = new THREE.ShaderMaterial({
      vertexShader: STAR_PTS_VERT,
      fragmentShader: STAR_PTS_FRAG,
      uniforms: Object.assign({}, uniforms, { uAlpha: { value: 0 } }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const burstPts = new THREE.Points(burstGeo, burstMat);
    burstPts.renderOrder = 12;
    burstPts.frustumCulled = false;
    root.add(burstPts);

    let burstActive = 0;
    function emitBurst(strength) {
      burstActive = Math.max(burstActive, strength || 1.0);
      for (let i = 0; i < BURST_N; i++) {
        // 混合心形弧线与环绕上升粒子
        const th = (i / BURST_N) * Math.PI * 2 + rng() * 0.4;
        const hx = 0.18 * Math.pow(Math.sin(th), 3);
        const hy = 0.16 * (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 16;
        bPos[i * 3] = 0.42 + (rng() - 0.5) * 0.25 + hx * 0.6;
        bPos[i * 3 + 1] = 1.48 + hy * 0.55;
        bPos[i * 3 + 2] = (rng() - 0.5) * 0.28;
        bVel[i * 3] = (rng() - 0.5) * 0.48 + hx * 0.65;
        bVel[i * 3 + 1] = 0.55 + rng() * 0.72 + Math.max(0, hy) * 0.4;
        bVel[i * 3 + 2] = (rng() - 0.5) * 0.48;
        bLife[i] = 0.85 + rng() * 0.45;
      }
      burstGeo.attributes.position.needsUpdate = true;
    }

    // 骨骼动画更新函数
    let walkPhase = 0;
    let blinkTimer = 2.6;
    let hopPhase = 0;

    function updatePose(dt, time, optsPose) {
      const p = optsPose || {};
      const speed = p.speed || 0;
      const isPet = !!p.petted;
      const gazeUp = p.gazeUp || 0;
      const turnBank = p.turnBank || 0;

      uniforms.uTime.value = time;
      uniforms.uRose.value = p.rose != null ? p.rose : uniforms.uRose.value;
      uniforms.uAlpha.value = p.alpha != null ? p.alpha : 1;
      if (p.pxScale) uniforms.uPx.value = p.pxScale;
      uniforms.uHitFlash.value = lerp(uniforms.uHitFlash.value, isPet ? 1.0 : 0.0, 1 - Math.exp(-dt * 8));

      // 迈步相位累加
      if (speed > 0.02) walkPhase += dt * (4.2 + speed * 4.5);

      // 欢跃反弹（被轻抚后持续 1.1s 欢快小跳）
      if (isPet && p.petPulse) {
        hopPhase = Math.min(1, hopPhase + dt * 2.2);
      } else if (!isPet) {
        hopPhase = 0;
      }
      const hopY = p.hopAmt ? Math.sin(clamp(p.hopAmt, 0, 1) * Math.PI) * 0.14 : 0;

      // 躯干上下律动 & 微倾斜
      const strideAmp = clamp(speed * 1.15, 0, 1);
      const bob = strideAmp * Math.abs(Math.sin(walkPhase)) * 0.032 + Math.sin(time * 2.3) * 0.008;
      bodyRig.position.y = bob + hopY;
      bodyRig.rotation.z = strideAmp * Math.cos(walkPhase) * 0.028 + (p.hopAmt ? Math.sin(p.hopAmt * Math.PI * 2) * 0.08 : 0);
      bodyRig.rotation.x = clamp(turnBank, -0.14, 0.14);

      shadowMesh.scale.setScalar(1.0 - hopY * 1.4);

      // 四肢真实双关节迈步屈伸
      for (const l of legs) {
        const s = Math.sin(walkPhase + l.phase);
        const lift = Math.max(0, Math.cos(walkPhase + l.phase));
        const hipA = strideAmp * s * (l.hind ? 0.44 : 0.48);
        const kneeA = strideAmp * (l.hind ? -0.35 * lift - s * 0.22 : -0.62 * lift);
        const restHip = l.hind ? -0.05 : 0.03;
        l.hip.rotation.z = restHip + hipA;
        l.knee.rotation.z = kneeA;
      }

      // 头部灵动仰望 / 轻抚蹭蹭
      const idlePitch = Math.sin(time * 1.4) * 0.05 + gazeUp * 0.26;
      const idleYaw = Math.sin(time * 0.9) * 0.08;
      if (isPet) {
        headPivot.rotation.z = lerp(headPivot.rotation.z, -0.16 + Math.sin(time * 9.0) * 0.09, 1 - Math.exp(-dt * 12));
        headPivot.rotation.y = lerp(headPivot.rotation.y, Math.sin(time * 5.2) * 0.16, 1 - Math.exp(-dt * 10));
      } else {
        headPivot.rotation.z = lerp(headPivot.rotation.z, idlePitch, 1 - Math.exp(-dt * 6));
        headPivot.rotation.y = lerp(headPivot.rotation.y, idleYaw, 1 - Math.exp(-dt * 5));
      }

      // 眨眼（轻抚时弯眸，平时每 ~4s 眨眼一次）
      blinkTimer -= dt;
      if (blinkTimer <= -0.18) blinkTimer = 3.2 + (Math.sin(time * 7.3) + 1) * 1.4;
      const blinkScale = isPet ? 0.16 : (blinkTimer < 0 ? 0.12 : 1.0);
      for (const eg of eyes) eg.scale.y = lerp(eg.scale.y, blinkScale, 1 - Math.exp(-dt * 24));

      // 耳朵扇动、尾巴摇摆、红丝绒金铃铛微晃
      const earBeat = isPet ? Math.sin(time * 12.0) * 0.18 : Math.sin(time * 2.2) * 0.05;
      for (const e of ears) {
        e.pivot.rotation.z = e.baseRotZ + earBeat;
        e.pivot.rotation.x = e.baseRotX + e.side * earBeat * 0.6;
      }
      tailPivot.rotation.z = (isPet ? Math.sin(time * 14) * 0.28 : Math.sin(time * 3.1) * 0.10);
      bellPivot.rotation.z = (isPet ? Math.sin(time * 15) * 0.42 : strideAmp * Math.sin(walkPhase) * 0.22 + Math.sin(time * 2.8) * 0.05);

      // 粒子爆发送飞更新
      if (burstActive > 0.01) {
        let alive = 0;
        for (let i = 0; i < BURST_N; i++) {
          if (bLife[i] > 0) {
            bLife[i] -= dt * 0.95;
            bPos[i * 3] += bVel[i * 3] * dt;
            bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt;
            bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt;
            bVel[i * 3 + 1] *= Math.exp(-dt * 0.6);
            alive++;
          } else {
            bPos[i * 3 + 1] = -50;
          }
        }
        burstGeo.attributes.position.needsUpdate = true;
        burstActive = alive > 0 ? clamp(burstActive - dt * 0.45, 0, 1) : 0;
        burstMat.uniforms.uAlpha.value = burstActive;
      } else {
        burstMat.uniforms.uAlpha.value = 0;
      }
    }

    return {
      root,
      headPivot,
      uniforms,
      updatePose,
      emitBurst,
      dispose() {
        [torsoMesh.geometry, tailGeo, collarGeo, ribbonGeo, bellSphere.geometry, headMesh.geometry,
         noseMesh.geometry, eyeGeo, hiGeo1, hiGeo2, earGeo, upperFrontGeo, lowerLegGeo,
         thighHindGeo, lowerHindGeo, hoofGeo, innerGeo, hornStarGeo, burstGeo, haloMesh.geometry, shadowMesh.geometry
        ].forEach(g => g && g.dispose && g.dispose());
        [crystalMat, goldMat, collarMat, eyeMat, eyeHiMat, noseMat, innerPtsMat, burstMat, haloMat, shadowMesh.material
        ].forEach(m => m && m.dispose && m.dispose());
      }
    };
  }

  // ==================== 舞台一：拆信界面 3D 灵鹿陪伴 ====================
  function initIntroFawn() {
    const deer = document.getElementById('fawn13');
    const intro = document.getElementById('correspondence');
    if (!deer || !intro || typeof THREE === 'undefined') return;

    const svg = deer.querySelector('svg');
    let canvas, renderer, scene, camera, fawn;
    try {
      canvas = document.createElement('canvas');
      canvas.className = 'fawn3d-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(31, 1, 0.1, 20);
      camera.position.set(0.02, 1.02, 3.35);
      camera.lookAt(0.02, 0.78, 0);

      fawn = buildCrystalFawn({ pxScale: 380, noShadowDisc: true });
      fawn.root.scale.setScalar(1.04);
      fawn.root.rotation.y = Math.PI - 0.34; // 默认向左走微展侧面轮廓
      scene.add(fawn.root);

      if (svg) svg.style.display = 'none';
      deer.insertBefore(canvas, deer.firstChild);
    } catch (e) {
      console.warn('Intro 3D fawn fallback to SVG:', e);
      return;
    }

    intro.appendChild(deer);
    deer.classList.add('wander15');
    deer.setAttribute('aria-label', '3D 水晶小麋鹿，点击或轻抚');
    deer.setAttribute('aria-pressed', 'false');
    const message = document.createElement('span');
    message.className = 'pet-message15';
    message.setAttribute('aria-live', 'polite');
    deer.appendChild(message);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let x = 0, dir = -1, last = 0, until = 0, held = false, strokeAt = 0, initialized = false, pauseUntil = 0;
    let curYaw = Math.PI, petHop = 0, introSuspended = false, curW = 0, curH = 0;

    function syncSize(w, h) {
      const rw = Math.min(260, Math.round(w * 2));
      const rh = Math.min(260, Math.round(h * 2));
      if (rw !== curW || rh !== curH) {
        curW = rw; curH = rh;
        renderer.setSize(rw, rh, false);
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
      }
    }

    function pet() {
      until = performance.now() + 3400;
      petHop = 0.001;
      deer.setAttribute('aria-pressed', 'true');
      message.textContent = '好舒服呀 ✧';
      deer.classList.add('petted15');
      fawn.emitBurst(1.0);
    }

    deer.addEventListener('pointerdown', e => { held = true; pet(); try { deer.setPointerCapture(e.pointerId); } catch (_) {} });
    deer.addEventListener('pointermove', () => { if (held && performance.now() - strokeAt > 160) { strokeAt = performance.now(); pet(); } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) deer.addEventListener(n, () => { held = false; until = performance.now() + 2600; });
    deer.addEventListener('click', e => { e.stopImmediatePropagation(); pet(); }, true);

    const style = document.createElement('style');
    style.textContent = `
    #correspondence>.wander15{position:absolute!important;z-index:7!important;width:var(--deer-w,126px)!important;height:var(--deer-h,126px)!important;right:auto!important;bottom:auto!important;margin:0!important;translate:none!important;transform:none!important;transition:opacity .4s!important;touch-action:none!important;pointer-events:auto!important;background:none!important;border:0!important}
    .fawn3d-canvas{display:block;width:100%;height:100%;pointer-events:none}
    .wander15 .pet-message15{position:absolute;left:50%;top:-10px;transform:translateX(-50%);font:11px 'Songti SC',serif;white-space:nowrap;letter-spacing:.12em;color:#ffe9be;text-shadow:0 2px 9px #290710;pointer-events:none}
    `;
    document.head.appendChild(style);

    function suspendIntro() {
      if (introSuspended) return;
      introSuspended = true;
      curW = curH = 0;
      try { renderer.setSize(1, 1, false); } catch (_) {}
    }

    window.addEventListener('winter:enter', () => {
      setTimeout(() => { if (intro.hidden) suspendIntro(); }, 1250);
    });
    window.addEventListener('winter:letter', () => {
      introSuspended = false;
      last = 0;
    });

    function frame(now) {
      requestAnimationFrame(frame);
      if (intro.hidden || intro.dataset.step === 'depart') {
        held = false; last = now;
        if (intro.hidden) suspendIntro();
        return;
      }
      introSuspended = false;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const w = innerWidth < 640 ? Math.min(innerWidth * 0.28, innerHeight * 0.175, 126) : Math.min(innerWidth * 0.26, innerHeight * 0.20, 144);
      const h = w * 1.02;
      const controls = intro.querySelector('.cor-controls');
      const dots = intro.querySelector('.cor-dots');
      const controlTop = controls ? controls.getBoundingClientRect().top : innerHeight - 120;
      const dotsRect = dots ? dots.getBoundingClientRect() : null;
      const safeBottom = dotsRect && dotsRect.height > 0 ? Math.min(controlTop, dotsRect.top) : controlTop;
      const land = innerWidth > innerHeight && innerHeight < 510;
      const maxX = Math.max(10, innerWidth - w - 10), minX = 10;
      if (!initialized) { x = maxX * 0.84; initialized = true; }
      x = clamp(x, minX, maxX);

      const isPet = held || now < until;
      if (!isPet && deer.classList.contains('petted15')) {
        deer.classList.remove('petted15');
        deer.setAttribute('aria-pressed', 'false');
        message.textContent = '';
      }

      const moving = !isPet && !reduced && now >= pauseUntil && intro.dataset.step !== 'opening';
      let turnBank = 0;
      if (moving) {
        x += dir * dt * 34;
        if (x >= maxX || x <= minX) {
          x = clamp(x, minX, maxX);
          dir *= -1;
          pauseUntil = now + 560;
        }
      }
      const y = land ? innerHeight - h - 6 : Math.max(60, Math.min(innerHeight - h - 8, safeBottom - h - 4));
      deer.style.setProperty('--deer-w', w + 'px');
      deer.style.setProperty('--deer-h', h + 'px');
      deer.style.left = x + 'px';
      deer.style.top = y + 'px';

      // 目标 3D 朝向：行走时微微展露优雅 3/4 侧面线条，被轻抚时也保持优美回眸侧颜（绝不死板正视成一根杆）
      const targetYaw = isPet ? (dir < 0 ? Math.PI - 0.56 : 0.56) : (dir < 0 ? Math.PI + 0.34 : -0.34);
      let dyaw = targetYaw - curYaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      curYaw += dyaw * (1 - Math.exp(-dt * 6.5));
      turnBank = clamp(dyaw * 0.14, -0.14, 0.14);
      fawn.root.rotation.y = curYaw;

      if (petHop > 0) {
        petHop += dt * 1.45;
        if (petHop >= 1) petHop = 0;
      }

      syncSize(w, h);
      fawn.updatePose(dt, now * 0.001, {
        speed: moving ? 0.62 : 0,
        petted: isPet,
        hopAmt: petHop,
        gazeUp: isPet ? 0.12 : 0.05,
        turnBank,
        rose: 0.48, // 拆信页皇家玫瑰酒红氛围中揉入温暖玫瑰金光泽
        pxScale: Math.max(220, curH * 1.45),
      });
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }

  // ==================== 舞台二：3D 圣诞树雪原灵鹿控制器 ====================
  const PET_LINES = ['好舒服呀 ✧', '圣诞快乐呀 ❄', '愿满天星光都拥抱你 ✦'];

  function attachToEngine(engine, canvas) {
    if (!engine || !engine.scene) return null;

    const fawn = buildCrystalFawn({ pxScale: engine.uPx ? engine.uPx.value : 600 });
    fawn.root.visible = false;
    fawn.root.scale.setScalar(1.06);
    engine.scene.add(fawn.root);

    // 浮动玻璃态对话气泡
    let bubble = document.querySelector('.fawn3d-bubble');
    if (!bubble) {
      bubble = document.createElement('div');
      bubble.className = 'fawn3d-bubble';
      bubble.setAttribute('aria-live', 'polite');
      bubble.hidden = true;
      document.body.appendChild(bubble);
      const bStyle = document.createElement('style');
      bStyle.textContent = `
      .fawn3d-bubble{position:fixed;z-index:5;pointer-events:none;transform:translate(-50%,-100%);padding:6px 13px;border-radius:999px;background:rgba(12,24,46,.82);border:1px solid rgba(244,214,148,.65);color:#fff2d6;font:12px "Songti SC","PingFang SC",serif;letter-spacing:.1em;white-space:nowrap;box-shadow:0 6px 22px rgba(2,6,18,.68),0 0 14px rgba(132,205,255,.32);backdrop-filter:blur(8px);transition:opacity .28s ease}
      body[data-theme="rose"] .fawn3d-bubble{background:rgba(38,14,34,.82);border-color:rgba(255,190,224,.72);color:#ffe9f4;box-shadow:0 6px 22px rgba(16,4,16,.68),0 0 14px rgba(255,168,214,.38)}
      `;
      document.head.appendChild(bStyle);
    }

    const APPEAR_T = 5.45;
    const PATH_R = 6.45; // 礼盒外环 (r ~ 5.3) 外侧开阔安全星原圆弧
    const ARC_LIMIT = 0.44;
    let theta = 0.22;
    let dir = -1;
    let curYaw = Math.PI;
    let lastT = -1;
    let petUntil = -1;
    let petHop = 0;
    let stopTimer = 0;
    let isAdmiring = false;
    let lineIdx = 0;
    let roseBlend = 0;
    let projScreen = new THREE.Vector3();
    let projHead = new THREE.Vector3();
    let screenValid = false;
    let screenX = -999, screenY = -999, hitRadius = 46;

    function triggerPet(nowSec) {
      if (lastT < APPEAR_T + 0.3) return false;
      petUntil = performance.now() + 3400;
      petHop = 0.001;
      fawn.emitBurst(1.0);
      bubble.textContent = PET_LINES[lineIdx % PET_LINES.length];
      lineIdx++;
      bubble.hidden = false;
      return true;
    }

    function hitTest(clientX, clientY) {
      if (!screenValid || !fawn.root.visible) return false;
      return Math.hypot(clientX - screenX, clientY - screenY) <= hitRadius;
    }

    engine.onBeforeRender = (t, cfg, cam) => {
      if (t < APPEAR_T) {
        fawn.root.visible = false;
        lastT = t;
        bubble.hidden = true;
        screenValid = false;
        return;
      }
      fawn.root.visible = true;
      const dt = (lastT >= 0 && t >= lastT) ? Math.min(0.06, t - lastT) : 0.016;
      lastT = t;

      const appear = smoothstep(APPEAR_T, APPEAR_T + 1.15, t);
      const nowMs = performance.now();
      const isPet = nowMs < petUntil;

      // 主题平滑过渡
      roseBlend = lerp(roseBlend, cfg.color === 'rose' ? 1 : 0, 1 - Math.exp(-dt * 5));

      // 漫步与停步仰望状态切换
      let speed = 0;
      if (!isPet && appear > 0.75) {
        if (stopTimer > 0) {
          stopTimer -= dt;
          if (stopTimer <= 0) isAdmiring = false;
        } else {
          speed = 0.42;
          theta += dir * dt * 0.115;
          if (theta > ARC_LIMIT) { theta = ARC_LIMIT; dir = -1; isAdmiring = true; stopTimer = 2.6; }
          else if (theta < -ARC_LIMIT) { theta = -ARC_LIMIT; dir = 1; isAdmiring = true; stopTimer = 2.6; }
        }
      }

      const wx = Math.sin(theta) * PATH_R;
      const wz = Math.cos(theta) * PATH_R;
      fawn.root.position.set(wx, 0.02, wz);
      fawn.root.scale.setScalar(1.06 * lerp(0.35, 1.0, appear));

      // 目标世界 Y 旋转：沿圆弧切线前进 / 停步仰望树 / 被轻抚保持 38° 优雅回眸侧颜（完整展现躯干曲线与星斑鹿角）
      const tangentYaw = dir > 0 ? -theta : Math.PI - theta;
      const toTreeYaw = Math.atan2(wz, -wx);
      const toCamYaw = Math.atan2(-(cam.position.z - wz), cam.position.x - wx);
      const petSide = theta >= 0 ? -0.68 : 0.68;
      const targetYaw = isPet ? (toCamYaw + petSide) : (isAdmiring ? toTreeYaw + 0.42 * dir : tangentYaw);

      let dy = targetYaw - curYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      curYaw += dy * (1 - Math.exp(-dt * 5.2));
      fawn.root.rotation.y = curYaw;

      if (petHop > 0) {
        petHop += dt * 1.45;
        if (petHop >= 1) petHop = 0;
      }

      fawn.updatePose(dt, t, {
        speed,
        petted: isPet,
        hopAmt: petHop,
        gazeUp: isAdmiring ? 0.95 : 0.25,
        turnBank: clamp(dy * 0.12, -0.12, 0.12),
        rose: roseBlend,
        alpha: appear,
        pxScale: engine.uPx ? engine.uPx.value : 600,
      });

      // 计算灵鹿屏幕投影框用于触碰拾取与浮动气泡跟随
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        projScreen.set(wx, 0.78, wz).project(cam);
        projHead.set(wx, 1.72, wz).project(cam);
        if (projScreen.z > 0 && projScreen.z < 1) {
          screenX = rect.left + (projScreen.x * 0.5 + 0.5) * rect.width;
          screenY = rect.top + (-projScreen.y * 0.5 + 0.5) * rect.height;
          const headX = rect.left + (projHead.x * 0.5 + 0.5) * rect.width;
          const headY = rect.top + (-projHead.y * 0.5 + 0.5) * rect.height;
          hitRadius = clamp(Math.abs(screenY - headY) * 1.05, 40, 88);
          screenValid = true;
          if (isPet) {
            bubble.hidden = false;
            bubble.style.left = clamp(headX, 90, innerWidth - 90) + 'px';
            bubble.style.top = Math.max(58, headY - 12) + 'px';
          } else {
            bubble.hidden = true;
          }
        } else {
          screenValid = false;
          bubble.hidden = true;
        }
      }
    };

    return { hitTest, triggerPet, hideBubble() { bubble.hidden = true; } };
  }

  // 自动初始化拆信页 3D 灵鹿
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initIntroFawn);
  } else {
    initIntroFawn();
  }

  window.CrystalFawn = { buildCrystalFawn, attachToEngine };
})();
