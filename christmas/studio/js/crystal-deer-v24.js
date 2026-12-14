/* V24: 专业雕塑级 CC0 骨骼动画 3D 水晶神鹿（双 Pass 无穿帮冰晶琉璃 + 24K 流金鹿角 + 拆信/主树双舞台互动） */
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

  let glbBufPromise = null;
  function loadStagBuffer() {
    if (!glbBufPromise) {
      glbBufPromise = fetch('assets/stag-cc0.glb?v=24')
        .then(r => {
          if (!r.ok) throw Error('stag-cc0.glb http ' + r.status);
          return r.arrayBuffer();
        })
        .catch(e => {
          glbBufPromise = null;
          throw e;
        });
    }
    return glbBufPromise;
  }

  function parseStagInstance() {
    return loadStagBuffer().then(buf => new Promise((resolve, reject) => {
      if (typeof THREE === 'undefined' || !THREE.GLTFLoader) {
        reject(Error('GLTFLoader missing'));
        return;
      }
      new THREE.GLTFLoader().parse(buf.slice(0), '', resolve, reject);
    }));
  }

  // 安全晶体 + 24K 流金菲涅尔着色注入（无 fwidth，所有 pow 底数保护）
  function patchCrystalShader(mat, sharedUniforms, roleFlags) {
    mat.onBeforeCompile = shader => {
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.uniforms.uRose = sharedUniforms.uRose;
      shader.uniforms.uAlpha = sharedUniforms.uAlpha;
      shader.uniforms.uHitFlash = sharedUniforms.uHitFlash;
      shader.uniforms.uIsBelly = { value: roleFlags.belly ? 1.0 : 0.0 };
      shader.uniforms.uIsHorn = { value: roleFlags.horn ? 1.0 : 0.0 };

      shader.fragmentShader =
        'uniform float uTime, uRose, uAlpha, uHitFlash, uIsBelly, uIsHorn;\n' +
        shader.fragmentShader.replace(
          '#include <output_fragment>',
          `
          float nLen = length(normal);
          vec3 cN = nLen > 1e-4 ? normal / nLen : vec3(0.0, 0.0, 1.0);
          float vLen = length(vViewPosition);
          vec3 cV = vLen > 1e-4 ? vViewPosition / vLen : vec3(0.0, 0.0, 1.0);
          float ndv = clamp(abs(dot(cN, cV)), 0.0, 1.0);
          float fres = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.1);
          if (uIsHorn > 0.5) {
            float pulse = 0.88 + 0.12 * sin(uTime * 2.4 + vViewPosition.y * 5.0);
            vec3 goldRim = vec3(1.0, 0.90, 0.56) * fres * (1.05 + 0.35 * sin(uTime * 2.1));
            outgoingLight = outgoingLight * pulse + goldRim + vec3(1.0, 0.85, 0.52) * uHitFlash * 0.48;
            diffuseColor.a = clamp(uAlpha, 0.0, 1.0);
          } else {
            vec3 rimIce = mix(vec3(0.68, 0.94, 1.0), vec3(1.0, 0.92, 0.72), 0.25);
            vec3 rimRose = mix(vec3(1.0, 0.76, 0.92), vec3(1.0, 0.92, 0.76), 0.28);
            vec3 rimC = mix(rimIce, rimRose, uRose);
            vec3 coreIce = mix(vec3(0.24, 0.56, 0.94), vec3(0.68, 0.90, 1.0), ndv * 0.55);
            vec3 coreRose = mix(vec3(0.76, 0.34, 0.66), vec3(1.0, 0.74, 0.90), ndv * 0.55);
            vec3 coreC = mix(coreIce, coreRose, uRose);
            coreC = mix(coreC, vec3(0.95, 0.98, 1.0), uIsBelly * 0.60);
            float facet = pow(clamp(0.5 + 0.5 * sin(vViewPosition.x * 16.0 + vViewPosition.y * 20.0 - uTime * 2.0), 0.0, 1.0), 6.0);
            outgoingLight = mix(outgoingLight * 0.65, coreC * (0.76 + 0.44 * ndv), 0.56)
              + rimC * fres * (1.40 + 0.42 * uHitFlash)
              + rimC * facet * 0.26
              + rimC * uHitFlash * 0.34;
            diffuseColor.a = clamp(mix(uIsBelly > 0.5 ? 0.70 : 0.58, 0.98, fres + facet * 0.22) * uAlpha, 0.0, 1.0);
          }
          #include <output_fragment>`
        );
    };
    mat.customProgramCacheKey = () =>
      roleFlags.horn ? 'crystal_stag_horn_v24' : (roleFlags.belly ? 'crystal_stag_belly_v24' : 'crystal_stag_body_v24');
  }

  // 星尘颗粒着色彩色器（透底安全，无黑方框）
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
    vec3 p = position;
    p.y += sin(uTime * (0.9 + aRnd.x * 0.7) + aPhase) * 0.035;
    p.x += cos(uTime * (0.7 + aRnd.y * 0.6) + aPhase) * 0.025;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.50 + 0.50 * pow(max(0.0, 0.5 + 0.5 * sin(uTime * (1.9 + aRnd.x * 2.2) + aPhase)), 4.0);
    vec3 iceC = mix(vec3(0.76, 0.94, 1.0), vec3(1.0, 0.90, 0.64), step(0.56, aRnd.z));
    vec3 roseC = mix(vec3(1.0, 0.78, 0.92), vec3(1.0, 0.90, 0.68), step(0.52, aRnd.z));
    vCol = mix(iceC, roseC, uRose) * (0.88 + 0.75 * tw);
    vA = uAlpha * (0.42 + 0.58 * tw);
    float dist = max(0.3, -mv.z);
    gl_PointSize = clamp(aSize * uPx / dist * (0.85 + 0.35 * tw), 1.4, 38.0);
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
    float lum = (core + star) * (1.0 - smoothstep(0.65, 1.0, r));
    float alpha = clamp(lum * vA, 0.0, 1.0);
    gl_FragColor = vec4(vCol * lum, alpha);
  }`;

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
    float ring1 = exp(-pow((r - 0.76) / 0.045, 2.0)) * 0.85;
    float ring2 = exp(-pow((r - 0.48) / 0.032, 2.0)) * (0.52 + 0.48 * sin(ang * 6.0 + uTime * 2.2)) * 0.65;
    float inner = exp(-r * r * 6.5) * 0.25;
    float ringLum = ring1 + ring2 + inner;
    vec3 c1 = mix(vec3(0.58, 0.88, 1.0), vec3(1.0, 0.70, 0.90), uRose);
    vec3 c2 = vec3(1.0, 0.88, 0.60);
    vec3 col = mix(c1, c2, ring2 * 0.75 + uHitFlash * 0.45) * (0.95 + 0.35 * uHitFlash);
    float env = (1.0 - smoothstep(0.84, 1.0, r)) * uAlpha * (0.85 + 0.15 * sin(uTime * 2.4) + uHitFlash * 0.60);
    float outA = clamp(ringLum * env, 0.0, 1.0);
    gl_FragColor = vec4(col, outA);
  }`;

  let sharedShadowTex = null;
  function getShadowTex() {
    if (sharedShadowTex) return sharedShadowTex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, 'rgba(3, 8, 22, 0.56)');
    g.addColorStop(0.55, 'rgba(3, 8, 22, 0.22)');
    g.addColorStop(1, 'rgba(3, 8, 22, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    sharedShadowTex = new THREE.CanvasTexture(c);
    return sharedShadowTex;
  }

  // 构建带有双 Pass 水晶琉璃 + 24K 金鹿角 + 星尘流光 + 动画控制器的神鹿实例
  function wrapCrystalStag(gltf, opts) {
    const o = opts || {};
    const targetHeight = o.height || 1.65;
    const noShadowDisc = !!o.noShadowDisc;
    const pxScale = o.pxScale || 460;
    const rng = makeRng(20261224);

    const uniforms = {
      uTime: { value: 0 },
      uRose: { value: 0 },
      uAlpha: { value: 1 },
      uPx: { value: pxScale },
      uHitFlash: { value: 0 },
    };

    const root = new THREE.Group();
    const model = gltf.scene;

    // 规范化包围盒缩放与接地 y=0
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const sz = box.getSize(new THREE.Vector3());
    const scale = targetHeight / Math.max(0.001, sz.y);
    model.scale.multiplyScalar(scale);
    model.updateMatrixWorld(true);
    const boxScaled = new THREE.Box3().setFromObject(model);
    model.position.y -= boxScaled.min.y;
    // 居中 X / Z
    const center = boxScaled.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    root.add(model);

    // 准备专属材质槽
    const crystalBodyMat = new THREE.MeshPhongMaterial({
      color: 0x7fd2ff,
      emissive: 0x164478,
      emissiveIntensity: 0.45,
      specular: 0xffffff,
      shininess: 105,
      transparent: true,
      depthWrite: false,
    });
    patchCrystalShader(crystalBodyMat, uniforms, { belly: false, horn: false });

    const crystalBellyMat = new THREE.MeshPhongMaterial({
      color: 0xe6f6ff,
      emissive: 0x3b6396,
      emissiveIntensity: 0.42,
      specular: 0xffffff,
      shininess: 110,
      transparent: true,
      depthWrite: false,
    });
    patchCrystalShader(crystalBellyMat, uniforms, { belly: true, horn: false });

    const hornGoldMat = new THREE.MeshPhongMaterial({
      color: 0xffd378,
      emissive: 0xd99b2e,
      emissiveIntensity: 0.68,
      specular: 0xfff6d8,
      shininess: 120,
      transparent: true,
      depthWrite: true,
    });
    patchCrystalShader(hornGoldMat, uniforms, { belly: false, horn: true });

    const hoofSilverMat = new THREE.MeshPhongMaterial({
      color: 0xbde2ff,
      emissive: 0x4b78b0,
      emissiveIntensity: 0.42,
      specular: 0xffffff,
      shininess: 95,
    });

    const eyeObsidianMat = new THREE.MeshPhongMaterial({
      color: 0x0b0916,
      specular: 0xffffff,
      shininess: 160,
    });

    const depthPreMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

    const disposables = [
      crystalBodyMat, crystalBellyMat, hornGoldMat, hoofSilverMat, eyeObsidianMat, depthPreMat
    ];

    const skinnedToClone = [];
    model.traverse(node => {
      if (!node.isMesh) return;
      node.frustumCulled = false;
      const isHorns = /horn/i.test(node.name);
      if (isHorns) {
        node.material = hornGoldMat;
        node.renderOrder = 7;
        return;
      }

      const origMats = Array.isArray(node.material) ? node.material : [node.material];
      const nextMats = origMats.map((m, idx) => {
        const name = m ? m.name : '';
        if (name === 'Material.011') return eyeObsidianMat; // 黑曜石双眸
        if (name === 'Material.001') return hoofSilverMat;  // 冰银鹿蹄
        if (name === 'Material.003') return crystalBellyMat; // 珍珠星白胸腹绒毛
        if (name === 'Material' || name === 'Material.010') return crystalBodyMat; // 冰晶琉璃主体 & 鼻吻
        // 兜底依据颜色亮度分配
        if (m && m.color) {
          const lum = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
          if (lum < 0.012) return eyeObsidianMat;
          if (lum > 0.25) return crystalBellyMat;
        }
        return idx === 0 ? crystalBellyMat : crystalBodyMat;
      });
      node.material = Array.isArray(node.material) ? nextMats : nextMats[0];
      node.renderOrder = 6;

      if (node.isSkinnedMesh && node.skeleton) {
        skinnedToClone.push(node);
      }
    });

    // 为带骨骼的 Mesh 挂载同骨骼 Pass-1 Depth Prepass（消灭背面透视穿帮）
    for (const orig of skinnedToClone) {
      const dm = new THREE.SkinnedMesh(orig.geometry, depthPreMat);
      dm.name = orig.name + '_depth';
      dm.frustumCulled = false;
      dm.renderOrder = 4;
      dm.position.copy(orig.position);
      dm.quaternion.copy(orig.quaternion);
      dm.scale.copy(orig.scale);
      dm.bind(orig.skeleton, orig.bindMatrix);
      if (orig.parent) orig.parent.add(dm);
    }

    // 脚下接地柔光影与星纹光环
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(targetHeight * 1.1, targetHeight * 0.65),
      new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false, opacity: noShadowDisc ? 0 : 0.72 })
    );
    shadowMesh.visible = !noShadowDisc;
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.015;
    shadowMesh.renderOrder = 2;
    root.add(shadowMesh);

    const haloMat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: Object.assign({}, uniforms, { uAlpha: { value: noShadowDisc ? 0.55 : 0.92 } }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(targetHeight * (noShadowDisc ? 0.92 : 1.18), targetHeight * (noShadowDisc ? 0.92 : 1.18)),
      haloMat
    );
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = 0.022;
    haloMesh.renderOrder = 5;
    root.add(haloMesh);
    disposables.push(shadowMesh.geometry, shadowMesh.material, haloMesh.geometry, haloMat);

    // 环绕鹿身与鹿角的流光星尘微钻（140 颗）
    const ORB_N = 140;
    const oPos = [], oRnd = [], oSize = [], oPhase = [];
    for (let i = 0; i < ORB_N; i++) {
      const th = rng() * Math.PI * 2;
      const rr = (0.14 + 0.34 * rng()) * targetHeight * 0.55;
      const yy = (0.28 + 0.68 * rng()) * targetHeight;
      oPos.push(Math.cos(th) * rr, yy, (rng() - 0.5) * targetHeight * 0.65);
      oRnd.push(rng(), rng(), rng(), rng());
      oSize.push((0.022 + 0.024 * rng()) * targetHeight * 0.6);
      oPhase.push(rng() * Math.PI * 2);
    }
    const orbGeo = new THREE.BufferGeometry();
    orbGeo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
    orbGeo.setAttribute('aRnd', new THREE.Float32BufferAttribute(oRnd, 4));
    orbGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(oSize, 1));
    orbGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(oPhase, 1));
    const ptsMat = new THREE.ShaderMaterial({
      vertexShader: STAR_PTS_VERT,
      fragmentShader: STAR_PTS_FRAG,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const orbPts = new THREE.Points(orbGeo, ptsMat);
    orbPts.renderOrder = 8;
    root.add(orbPts);
    disposables.push(orbGeo, ptsMat);

    // 轻抚互动爆发粉金爱心星尘粒子池（48 颗）
    const BURST_N = 48;
    const bPos = new Float32Array(BURST_N * 3);
    const bVel = new Float32Array(BURST_N * 3);
    const bLife = new Float32Array(BURST_N);
    const bRnd = new Float32Array(BURST_N * 4);
    const bSize = new Float32Array(BURST_N);
    const bPhase = new Float32Array(BURST_N);
    for (let i = 0; i < BURST_N; i++) {
      bRnd[i * 4] = rng(); bRnd[i * 4 + 1] = rng(); bRnd[i * 4 + 2] = rng(); bRnd[i * 4 + 3] = rng();
      bSize[i] = (0.042 + 0.036 * rng()) * targetHeight * 0.6;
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
    disposables.push(burstGeo, burstMat);

    let burstActive = 0;
    function emitBurst(strength) {
      burstActive = Math.max(burstActive, strength || 1.0);
      for (let i = 0; i < BURST_N; i++) {
        const th = (i / BURST_N) * Math.PI * 2 + rng() * 0.4;
        const hx = 0.22 * Math.pow(Math.sin(th), 3);
        const hy = 0.20 * (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 16;
        bPos[i * 3] = (rng() - 0.5) * 0.22 * targetHeight + hx * 0.55;
        bPos[i * 3 + 1] = targetHeight * 0.88 + hy * 0.5;
        bPos[i * 3 + 2] = targetHeight * 0.22 + (rng() - 0.5) * 0.28;
        bVel[i * 3] = (rng() - 0.5) * 0.45 + hx * 0.65;
        bVel[i * 3 + 1] = (0.48 + rng() * 0.65 + Math.max(0, hy) * 0.35) * targetHeight * 0.55;
        bVel[i * 3 + 2] = (rng() - 0.5) * 0.45;
        bLife[i] = 0.85 + rng() * 0.45;
      }
      burstGeo.attributes.position.needsUpdate = true;
    }

    // 骨骼动画状态机
    const mixer = new THREE.AnimationMixer(model);
    const clips = {};
    for (const c of (gltf.animations || [])) {
      const n = c.name.split('|').pop();
      clips[n] = mixer.clipAction(c);
    }
    let activeAction = null;
    function playAnim(name, fadeSec, loopOnce) {
      const next = clips[name] || clips.Idle || clips.Walk;
      if (!next || next === activeAction) return;
      next.reset();
      if (loopOnce) {
        next.setLoop(THREE.LoopOnce, 1);
        next.clampWhenFinished = true;
      } else {
        next.setLoop(THREE.LoopRepeat, Infinity);
        next.clampWhenFinished = false;
      }
      next.play();
      if (activeAction) activeAction.crossFadeTo(next, fadeSec || 0.28, false);
      activeAction = next;
    }
    if (clips.Idle) playAnim('Idle', 0.01, false);
    else if (clips.Walk) playAnim('Walk', 0.01, false);

    function updatePose(dt, time, optsPose) {
      const p = optsPose || {};
      const isPet = !!p.petted;
      uniforms.uTime.value = time;
      if (p.rose != null) uniforms.uRose.value = p.rose;
      if (p.alpha != null) uniforms.uAlpha.value = p.alpha;
      if (p.pxScale) uniforms.uPx.value = p.pxScale;
      uniforms.uHitFlash.value = lerp(uniforms.uHitFlash.value, isPet ? 1.0 : 0.0, 1 - Math.exp(-dt * 8));

      // 主题基色平滑跟随
      const rVal = uniforms.uRose.value;
      crystalBodyMat.color.setRGB(lerp(0.50, 1.0, rVal), lerp(0.82, 0.72, rVal), lerp(1.0, 0.88, rVal));
      crystalBodyMat.emissive.setRGB(lerp(0.08, 0.36, rVal), lerp(0.26, 0.12, rVal), lerp(0.48, 0.28, rVal));

      if (p.anim) playAnim(p.anim, p.fadeSec || 0.28, !!p.loopOnce);
      mixer.timeScale = p.timeScale || 1.0;
      mixer.update(dt);

      if (burstActive > 0.01) {
        let alive = 0;
        for (let i = 0; i < BURST_N; i++) {
          if (bLife[i] > 0) {
            bLife[i] -= dt * 0.92;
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
      uniforms,
      updatePose,
      emitBurst,
      dispose() {
        disposables.forEach(d => d && d.dispose && d.dispose());
      }
    };
  }

  // ==================== 舞台一：拆信界面 3D 水晶神鹿 ====================
  function initIntroFawn() {
    const deer = document.getElementById('fawn13');
    const intro = document.getElementById('correspondence');
    if (!deer || !intro || typeof THREE === 'undefined') return;

    const svg = deer.querySelector('svg');
    let canvas, renderer, scene, camera, stag = null;
    try {
      canvas = document.createElement('canvas');
      canvas.className = 'fawn3d-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xeef6ff, 0x62304e, 1.35));
      const keyL = new THREE.DirectionalLight(0xffe7c2, 1.85);
      keyL.position.set(-2.5, 5.0, 4.2);
      scene.add(keyL);
      const rimL = new THREE.DirectionalLight(0x9bd8ff, 1.25);
      rimL.position.set(3.2, 3.0, -3.5);
      scene.add(rimL);

      camera = new THREE.PerspectiveCamera(31, 1, 0.1, 25);
      camera.position.set(0.0, 1.22, 4.45);
      camera.lookAt(0.0, 0.88, 0);

      deer.insertBefore(canvas, deer.firstChild);
    } catch (e) {
      console.warn('Intro WebGL init fallback:', e);
      return;
    }

    const message = document.createElement('span');
    message.className = 'pet-message15';
    message.setAttribute('aria-live', 'polite');
    deer.appendChild(message);
    intro.appendChild(deer);
    deer.classList.add('wander15');
    deer.setAttribute('aria-label', '3D 水晶神鹿，点击或轻抚');
    deer.setAttribute('aria-pressed', 'false');

    const style = document.createElement('style');
    style.textContent = `
    #correspondence>.wander15{position:absolute!important;z-index:7!important;width:var(--deer-w,136px)!important;height:var(--deer-h,136px)!important;right:auto!important;bottom:auto!important;margin:0!important;translate:none!important;transform:none!important;transition:opacity .4s!important;touch-action:none!important;pointer-events:auto!important;background:none!important;border:0!important}
    .fawn3d-canvas{display:block;width:100%;height:100%;pointer-events:none}
    .wander15 .pet-message15{position:absolute;left:50%;top:-10px;transform:translateX(-50%);font:11px 'Songti SC',serif;white-space:nowrap;letter-spacing:.12em;color:#ffe9be;text-shadow:0 2px 9px #290710;pointer-events:none}
    `;
    document.head.appendChild(style);

    parseStagInstance().then(gltf => {
      stag = wrapCrystalStag(gltf, { height: 1.78, noShadowDisc: true, pxScale: 340 });
      stag.root.rotation.y = -Math.PI * 0.42; // 舒展向左 3/4 侧面角度 (+Z 为前)
      scene.add(stag.root);
      if (svg) svg.style.display = 'none';
    }).catch(e => {
      console.warn('Intro stag load fallback to SVG:', e);
      canvas.style.display = 'none';
      if (svg) svg.style.display = '';
    });

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let x = 0, dir = -1, last = 0, until = 0, held = false, strokeAt = 0, initialized = false, pauseUntil = 0;
    let curYaw = -Math.PI * 0.42, introSuspended = false, curW = 0, curH = 0, petBurstReady = false;

    function syncSize(w, h) {
      const rw = Math.min(280, Math.round(w * 2));
      const rh = Math.min(280, Math.round(h * 2));
      if (rw !== curW || rh !== curH) {
        curW = rw; curH = rh;
        renderer.setSize(rw, rh, false);
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
      }
    }

    function pet() {
      until = performance.now() + 3400;
      deer.setAttribute('aria-pressed', 'true');
      message.textContent = '好舒服呀 ✧';
      deer.classList.add('petted15');
      if (stag && !petBurstReady) {
        petBurstReady = true;
        stag.emitBurst(1.0);
        setTimeout(() => { petBurstReady = false; }, 350);
      }
    }

    deer.addEventListener('pointerdown', e => { held = true; pet(); try { deer.setPointerCapture(e.pointerId); } catch (_) {} });
    deer.addEventListener('pointermove', () => { if (held && performance.now() - strokeAt > 180) { strokeAt = performance.now(); pet(); } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) deer.addEventListener(n, () => { held = false; until = performance.now() + 2600; });
    deer.addEventListener('click', e => { e.stopImmediatePropagation(); pet(); }, true);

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

      const w = innerWidth < 640 ? Math.min(innerWidth * 0.31, innerHeight * 0.19, 138) : Math.min(innerWidth * 0.28, innerHeight * 0.22, 156);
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
      if (moving) {
        x += dir * dt * 36;
        if (x >= maxX || x <= minX) {
          x = clamp(x, minX, maxX);
          dir *= -1;
          pauseUntil = now + 700;
        }
      }
      const y = land ? innerHeight - h - 6 : Math.max(58, Math.min(innerHeight - h - 8, safeBottom - h - 4));
      deer.style.setProperty('--deer-w', w + 'px');
      deer.style.setProperty('--deer-h', h + 'px');
      deer.style.left = x + 'px';
      deer.style.top = y + 'px';

      if (stag) {
        // +Z 为前：向右走 targetYaw = +0.40*PI，向左走 targetYaw = -0.40*PI；被轻抚面向前面偏侧 3/4 优雅角度
        const targetYaw = isPet ? (dir < 0 ? -0.58 : 0.58) : (dir > 0 ? Math.PI * 0.42 : -Math.PI * 0.42);
        let dyaw = targetYaw - curYaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        curYaw += dyaw * (1 - Math.exp(-dt * 6.0));
        stag.root.rotation.y = curYaw;

        syncSize(w, h);
        stag.updatePose(dt, now * 0.001, {
          anim: isPet ? (now < until - 2450 ? 'Jump_toIdle' : 'Idle_2') : (moving ? 'Walk' : 'Idle'),
          timeScale: moving ? 0.92 : 1.0,
          petted: isPet,
          rose: 0.46,
          pxScale: Math.max(240, curH * 1.45),
        });
        renderer.render(scene, camera);
      }
    }
    requestAnimationFrame(frame);
  }

  // ==================== 舞台二：3D 圣诞树星原漫步与触碰轻抚 ====================
  const PET_LINES = ['好舒服呀 ✧', '圣诞快乐呀 ❄', '愿满天星光都拥抱你 ✦'];

  function attachToEngine(engine, canvas) {
    if (!engine || !engine.scene) return null;

    // 添加神鹿专属柔和三点照明（对树体 ShaderMaterial 无影响）
    const sc = engine.scene;
    if (!sc.userData.deerLightsAdded) {
      sc.userData.deerLightsAdded = true;
      sc.add(new THREE.HemisphereLight(0xdaf0ff, 0x4b2f58, 1.35));
      const keyD = new THREE.DirectionalLight(0xffe7bd, 1.85);
      keyD.position.set(-5, 9, 8);
      sc.add(keyD);
      const rimD = new THREE.DirectionalLight(0x8cd0ff, 1.3);
      rimD.position.set(5, 5, -6);
      sc.add(rimD);
    }

    let stag = null;
    let loading = true;
    const TARGET_H = 2.18; // 高雅醒目比例，在手机竖屏与桌面横屏清晰不压礼盒

    parseStagInstance().then(gltf => {
      stag = wrapCrystalStag(gltf, { height: TARGET_H, noShadowDisc: false, pxScale: engine.uPx ? engine.uPx.value : 600 });
      stag.root.visible = false;
      sc.add(stag.root);
      loading = false;
    }).catch(e => {
      loading = false;
      console.warn('Main stag load failed:', e);
    });

    let bubble = document.querySelector('.fawn3d-bubble');
    if (!bubble) {
      bubble = document.createElement('div');
      bubble.className = 'fawn3d-bubble';
      bubble.setAttribute('aria-live', 'polite');
      bubble.hidden = true;
      document.body.appendChild(bubble);
      const bStyle = document.createElement('style');
      bStyle.textContent = `
      .fawn3d-bubble{position:fixed;z-index:5;pointer-events:none;transform:translate(-50%,-100%);padding:6px 14px;border-radius:999px;background:rgba(12,24,46,.84);border:1px solid rgba(244,214,148,.68);color:#fff2d6;font:12px "Songti SC","PingFang SC",serif;letter-spacing:.1em;white-space:nowrap;box-shadow:0 6px 22px rgba(2,6,18,.68),0 0 14px rgba(132,205,255,.32);backdrop-filter:blur(8px);transition:opacity .28s ease}
      body[data-theme="rose"] .fawn3d-bubble{background:rgba(38,14,34,.84);border-color:rgba(255,190,224,.75);color:#ffe9f4;box-shadow:0 6px 22px rgba(16,4,16,.68),0 0 14px rgba(255,168,214,.38)}
      `;
      document.head.appendChild(bStyle);
    }

    const APPEAR_T = 5.45;
    const PATH_R = 7.45; // 位于外圈礼盒（r <= 5.45）正前方的开阔星海前景雪原
    const ARC_LIMIT = 0.40;
    let theta = 0.16;
    let dir = -1;
    let curYaw = -Math.PI * 0.5;
    let lastT = -1;
    let petUntil = -1;
    let petJumpUntil = -1;
    let stopTimer = 0;
    let isAdmiring = false;
    let lineIdx = 0;
    let roseBlend = 0;
    const projScreen = new THREE.Vector3();
    const projHead = new THREE.Vector3();
    let screenValid = false;
    let screenX = -999, screenY = -999, hitRadius = 56;

    function triggerPet() {
      if (!stag || lastT < APPEAR_T + 0.3) return false;
      const now = performance.now();
      petUntil = now + 3500;
      petJumpUntil = now + 1050;
      stag.emitBurst(1.0);
      bubble.textContent = PET_LINES[lineIdx % PET_LINES.length];
      lineIdx++;
      bubble.hidden = false;
      return true;
    }

    function hitTest(clientX, clientY) {
      if (!screenValid || !stag || !stag.root.visible) return false;
      return Math.hypot(clientX - screenX, clientY - screenY) <= hitRadius;
    }

    engine.onBeforeRender = (t, cfg, cam) => {
      if (!stag || loading) return;
      if (t < APPEAR_T) {
        stag.root.visible = false;
        lastT = t;
        bubble.hidden = true;
        screenValid = false;
        return;
      }
      stag.root.visible = true;
      const dt = (lastT >= 0 && t >= lastT) ? Math.min(0.06, t - lastT) : 0.016;
      lastT = t;

      const appear = smoothstep(APPEAR_T, APPEAR_T + 1.15, t);
      const nowMs = performance.now();
      const isPet = nowMs < petUntil;
      const isJump = nowMs < petJumpUntil;

      roseBlend = lerp(roseBlend, cfg.color === 'rose' ? 1 : 0, 1 - Math.exp(-dt * 5));

      let walking = false;
      if (!isPet && appear > 0.72) {
        if (stopTimer > 0) {
          stopTimer -= dt;
          if (stopTimer <= 0) isAdmiring = false;
        } else {
          walking = true;
          theta += dir * dt * 0.11;
          if (theta > ARC_LIMIT) { theta = ARC_LIMIT; dir = -1; isAdmiring = true; stopTimer = 2.8; }
          else if (theta < -ARC_LIMIT) { theta = -ARC_LIMIT; dir = 1; isAdmiring = true; stopTimer = 2.8; }
        }
      }

      const wx = Math.sin(theta) * PATH_R;
      const wz = Math.cos(theta) * PATH_R;
      stag.root.position.set(wx, 0.02, wz);
      stag.root.scale.setScalar(lerp(0.32, 1.0, appear));

      // +Z 为模型正前：切线方向 dx = dir * cos(theta), dz = -dir * sin(theta)
      const dx = dir * Math.cos(theta);
      const dz = -dir * Math.sin(theta);
      const tangentYaw = Math.atan2(dx, dz);
      // 停步时优雅侧望圣诞树 (-wx, -wz)
      const toTreeYaw = Math.atan2(-wx, -wz) + 0.45 * dir;
      // 被轻抚时转向相机并带 ~35° 优雅回眸侧颜
      const toCamYaw = Math.atan2(cam.position.x - wx, cam.position.z - wz);
      const petSide = theta >= 0 ? -0.60 : 0.60;
      const targetYaw = isPet ? (toCamYaw + petSide) : (isAdmiring ? toTreeYaw : tangentYaw);

      let dy = targetYaw - curYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      curYaw += dy * (1 - Math.exp(-dt * 5.2));
      stag.root.rotation.y = curYaw;

      const anim = isPet ? (isJump ? 'Jump_toIdle' : 'Idle_Headlow') : (walking ? 'Walk' : 'Idle_2');
      stag.updatePose(dt, t, {
        anim,
        timeScale: walking ? 0.90 : 1.0,
        petted: isPet,
        rose: roseBlend,
        alpha: appear,
        pxScale: engine.uPx ? engine.uPx.value : 600,
      });

      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        projScreen.set(wx, TARGET_H * 0.45, wz).project(cam);
        projHead.set(wx, TARGET_H * 1.05, wz).project(cam);
        if (projScreen.z > 0 && projScreen.z < 1) {
          screenX = rect.left + (projScreen.x * 0.5 + 0.5) * rect.width;
          screenY = rect.top + (-projScreen.y * 0.5 + 0.5) * rect.height;
          const headX = rect.left + (projHead.x * 0.5 + 0.5) * rect.width;
          const headY = rect.top + (-projHead.y * 0.5 + 0.5) * rect.height;
          hitRadius = clamp(Math.abs(screenY - headY) * 1.15, 48, 96);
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initIntroFawn);
  } else {
    initIntroFawn();
  }

  window.CrystalFawn = { attachToEngine };
})();
