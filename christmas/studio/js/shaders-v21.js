/* 所有 GLSL 着色器（V21 美术与真实感全面升级版） */
(function () {
  const S = {};

  S.noise = `
  float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
  float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
  float fbm(vec2 p){ float v=0., a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ v+=a*vnoise(p); p=m*p; a*=.5; } return v; }
  float fbm3(vec2 p){ float v=0., a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<3;i++){ v+=a*vnoise(p); p=m*p; a*=.5; } return v; }
  `;

  S.quadVert = `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // ---------------- 背景（天鹅绒深空星河、立体球面月相、银边星尘雪橇、极光/照片融合） ----------------
  S.bgFrag = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime; uniform vec2 uRes; uniform int uMode; uniform float uHorizon;
  uniform float uFade; uniform float uRose;
  uniform sampler2D uVideo; uniform float uVideoAspect,uVideoStrength;
  uniform sampler2D uSleigh; uniform float uSleighReady;
  uniform vec4 uMet[2], uMetB[2]; uniform float uMetOn;
  uniform sampler2D uPhotoA, uPhotoB; uniform float uPhotoAspectA, uPhotoAspectB, uPhotoMix, uPhotoStrength;
  vec2 photoUV(vec2 uv,float ar,float viewAr,float z){ vec2 k=vec2(min(1.,viewAr/ar),min(1.,ar/viewAr)); return (uv-.5)*k/z+.5; }
  ${S.noise}

  float starField(vec2 p, float scale, float density, float t){
    vec2 g = p*scale; vec2 id = floor(g); vec2 f = fract(g)-0.5;
    float h = hash12(id);
    if(h < density) return 0.0;
    vec2 o = vec2(hash12(id+3.7), hash12(id+9.1))-0.5;
    float d = length(f - o*0.68);
    float px = scale/uRes.y;
    float sz = px*(0.68 + 0.92*fract(h*37.0));
    float tw = 0.78 + 0.22*sin(t*(0.5+fract(h*91.)*1.2) + h*60.0);
    float b = (h-density)/(1.0-density);
    return exp(-d*d/(sz*sz)) * tw * (0.28 + b*0.86);
  }
  vec3 starsAll(vec2 p, float t, float amt){
    float s = starField(p, 78.0, 0.945, t)*0.58 + starField(p+17.3, 138.0, 0.955, t)*0.42 + starField(p+4.1, 42.0, 0.982, t)*0.95;
    return vec3(0.84,0.91,1.0)*s*amt;
  }
  float ridge(float x, float base, float amp, float freq, float seed){
    float n = fbm(vec2(x*freq + seed, seed*1.3));
    float r = 1.0 - abs(vnoise(vec2(x*freq*2.3+seed*2.0, seed))*2.0-1.0);
    return base + amp*(n*1.5 - 0.45 + r*0.45);
  }
  float cover(float y, float edge){ float e = 1.8 / max(uRes.y, 1.0); return smoothstep(edge+e, edge-e, y); }
  float g1(float x, float c, float w){ float d = (x-c)/w; return exp(-d*d); }

  float pineLayer(vec2 p, float base, float scale, float hmax, float seed){
    float cx = p.x*scale; float id = floor(cx); float cov = 0.0;
    float e = scale * 1.5 / max(uRes.x, 1.0);
    for(int k=-1;k<=1;k++){
      float cid = id + float(k);
      float r1 = hash11(cid*1.31+seed), r2 = hash11(cid*2.17+seed*1.7);
      float center = cid + 0.5 + (r2-0.5)*0.6;
      float th = hmax*(0.45+0.55*r1);
      float yy = (p.y - base)/th;
      if(yy < 0.0 || yy > 1.0) continue;
      float hw = (1.0-yy)*0.62*(0.68 + 0.32*fract(yy*6.0 + r1*3.0));
      float dx = abs(cx-center);
      cov = max(cov, smoothstep(hw+e, hw-e, dx));
    }
    return max(cov, step(p.y, base));
  }

  vec3 auroraCurtain(float x,float y,float t,float k){
    float drift=t*(.11+k*.035);
    float bend=.67+.08*sin(x*5.4+drift+k*1.8)+.055*sin(x*12.0-drift*.72+k*2.1)
      +.12*(vnoise(vec2(x*2.6+drift*.20,k*4.1))-0.5)-k*.065;
    float d=y-bend;
    float fold=sin(x*29.0+2.5*sin(x*7.0+drift)+drift*1.5+k*4.1);
    float ray=.46+.54*vnoise(vec2(x*95.0+fold*1.9-drift*2.1,k*9.0));
    float wide=.17+.15*vnoise(vec2(x*6.0+drift*.37,k+5.));
    float sheet=smoothstep(-.025,.015,d)*exp(-max(d,0.)/wide);
    float hd=d/.023; float hem=exp(-hd*hd);
    float pulse=.79+.21*sin(drift*1.3+x*9.0+k);
    vec3 cyan=mix(vec3(.10,.87,.67),vec3(.14,.63,.95),.5+.5*sin(x*4.+drift*.6+k));
    vec3 upper=mix(cyan,vec3(.40,.25,.85),smoothstep(.04,.28,d));
    return (upper*sheet*ray*.68+cyan*hem*.22)*pulse*(.88-k*.19);
  }
  vec3 meteorLight(vec2 p,vec4 m,vec4 b,float t,float asp){
    if(b.z<.001) return vec3(0.);
    vec2 dir=normalize(m.zw),side=vec2(-dir.y,dir.x);
    vec2 head=m.xy+dir*(min(.62,asp*.94)*b.x);
    vec2 q=p-head;
    float along=-dot(q,dir),crossd=dot(q,side);
    float L=min(b.y,asp*.60)*smoothstep(0.,.27,b.x);
    float u=clamp(along/max(L,.001),0.,1.);
    float gate=smoothstep(-.008,.001,along)*(1.-smoothstep(max(.001,L*.84),max(.002,L),along));
    float width=mix(.0026,.00075,u);
    float cr=crossd/width; float line=exp(-cr*cr)*gate*pow(clamp(1.-u,0.,1.),1.5);
    float hr=cr/4.6; float haze=exp(-hr*hr)*gate*pow(clamp(1.-u,0.,1.),2.0)*.18;
    float spark=exp(-dot(q,q)/.000014);
    float bloom=exp(-dot(q,q)/.00019)*.20;
    float flare=exp(-abs(q.x)*95.-abs(q.y)*720.)+exp(-abs(q.y)*95.-abs(q.x)*720.);
    vec3 ice=mix(vec3(.30,.68,1.),vec3(.92,.98,1.),1.-u);
    return b.z*(ice*(line*1.75+haze)+vec3(.82,.93,1.)*(spark*1.8+bloom+flare*.24));
  }
  void main(){
    vec2 uv = vUv; float asp = uRes.x/uRes.y;
    vec2 p = vec2(uv.x*asp, uv.y);
    float t = uTime; float hz = uHorizon;
    vec3 col;

    if(uMode == 0){
      float x = uv.x;
      col = mix(vec3(0.030,0.045,0.075), vec3(0.085,0.075,0.185), smoothstep(0.35, 1.0, uv.y));
      col += starsAll(p, t, 0.45) * smoothstep(hz, hz+0.3, uv.y);
      col += vec3(.13,.10,.30)*smoothstep(.48,1.,uv.y)*(.4+.6*vnoise(vec2(x*5.0+t*.07,4.)));
      vec3 aur = auroraCurtain(x,uv.y,t,0.)+auroraCurtain(x,uv.y,t,1.)*.72+auroraCurtain(x,uv.y,t,2.)*.48;
      col += aur;
      vec3 auc=vec3(.10,.52,.57);
      float m = hz + 0.03 + 0.37*g1(x, 0.30, 0.15) + 0.16*g1(x, 0.03, 0.14) + 0.12*g1(x, 0.74, 0.17) + 0.09*g1(x, 0.98, 0.12) + 0.03*(fbm3(vec2(x*7.0, 2.0))-0.5);
      float mc = smoothstep(m+0.010, m-0.010, uv.y);
      vec3 mcol = mix(vec3(0.035,0.05,0.085), vec3(0.06,0.09,0.13), smoothstep(m-0.25, m, uv.y));
      mcol += auc*0.06*smoothstep(m-0.12, m, uv.y);
      col = mix(col, mcol, mc);
      float gm = smoothstep(hz+0.01, hz-0.03, uv.y);
      vec3 gcol = mix(vec3(0.055,0.06,0.085), vec3(0.025,0.028,0.045), smoothstep(hz, 0.0, uv.y));
      col = mix(col, gcol, gm);
      col += vec3(0.08,0.12,0.14)*exp(-abs(uv.y-hz)*40.0)*0.25;
    }
    else if(uMode == 1){
      col = mix(vec3(0.07,0.11,0.22), vec3(0.015,0.03,0.08), smoothstep(hz-0.1, 1.0, uv.y));
      col += starsAll(p, t, 0.8) * smoothstep(hz, hz+0.3, uv.y);
      vec2 mp = vec2(0.86*asp, 0.82);
      float md = length(p - mp);
      float mr = 0.055;
      float moon = smoothstep(mr+0.0015, mr-0.0015, md);
      float crat = fbm(p*28.0)*0.35 + fbm(p*9.0+3.0)*0.25;
      vec3 mcol = vec3(1.0,0.97,0.88)*(0.82 - crat*0.5 + 0.2*smoothstep(mr, 0.0, md));
      col += vec3(0.5,0.6,0.8)*exp(-md*7.0)*0.4 + vec3(0.8,0.85,1.0)*exp(-md*28.0)*0.25;
      col = mix(col, mcol, moon);
      float cl = fbm(vec2(p.x*2.5 - t*0.012, p.y*7.0));
      float cloud = smoothstep(0.55, 0.85, cl) * smoothstep(0.55, 0.95, uv.y);
      col = mix(col, vec3(0.28,0.33,0.48) + vec3(0.35,0.37,0.45)*exp(-md*6.0), cloud*0.5);
      vec3 fogc = vec3(0.15,0.22,0.37);
      float L1 = pineLayer(p, hz+0.07, 34.0, 0.13, 1.0);
      col = mix(col, mix(fogc, vec3(0.10,0.16,0.28), 0.3), L1*0.85);
      col += fogc*0.22*smoothstep(hz+0.14, hz+0.02, uv.y);
      float L2 = pineLayer(p, hz+0.03, 22.0, 0.18, 4.0);
      col = mix(col, vec3(0.05,0.085,0.17), L2*0.95);
      float L3 = pineLayer(p, hz-0.01, 13.0, 0.25, 9.0);
      col = mix(col, vec3(0.015,0.03,0.065), L3);
      float gmask = smoothstep(hz-0.005, hz-0.04, uv.y);
      vec3 snowc = mix(vec3(0.09,0.13,0.22), vec3(0.035,0.05,0.10), smoothstep(hz-0.03, 0.0, uv.y));
      col = mix(col, snowc, gmask);
    }
    else if(uMode == 2){
      // V21 天鹅绒深空星河：剔除块状网格伪影，细腻渐变星云并联动冰蓝/星钻玫瑰色温
      vec2 v=uv-.5;
      vec2 q=vec2(v.x*.86+v.y*.50,v.y*.86-v.x*.50);
      float clock=t*.007;
      float center=.075*sin(q.x*5.2+clock)+.024*sin(q.x*11.6-clock*.7)+.065;
      float yy=q.y-center;
      float broad=exp(-yy*yy/.078);
      float narrow=exp(-yy*yy/.012);
      vec2 n=q*vec2(4.2,6.2)+vec2(clock,-clock*.31);
      float clouds=fbm(n+vec2(4.,9.));
      float fine=fbm3(n*2.2+vec2(-clock*.6,7.));
      float darkLane=(.50+.50*sin(q.x*8.0+fine*4.6))*exp(-((yy-.035)/.058)*((yy-.035)/.058));
      vec3 deep=mix(vec3(.004,.008,.024), vec3(.012,.005,.018), uRose*.65);
      col=deep+mix(vec3(.015,.024,.060), vec3(.036,.014,.042), uRose*.70)*broad;
      vec3 coldIce=mix(vec3(.10,.21,.46),vec3(.26,.16,.44),smoothstep(.25,.75,clouds));
      vec3 coldRose=mix(vec3(.28,.12,.30),vec3(.42,.18,.34),smoothstep(.25,.75,clouds));
      vec3 cold=mix(coldIce, coldRose, uRose*.75);
      col+=cold*broad*(.10+.36*clouds)*(.62+.38*fine);
      vec3 coreNeb=mix(vec3(.26,.40,.68), vec3(.48,.24,.44), uRose*.65);
      col+=coreNeb*narrow*smoothstep(.28,.78,clouds)*(.09+.28*fine);
      col+=mix(vec3(.14,.21,.42), vec3(.30,.15,.32), uRose*.6)*broad*smoothstep(.50,.84,fine)*.24;
      col*=1.-darkLane*.46;
      vec2 sky=p+vec2(t*.00032,t*.00011);
      col+=starsAll(sky,t*.36,.68+broad*.32);
      col+=mix(vec3(.66,.80,1.0),vec3(.96,.76,.90),uRose*.55)*starField(sky+vec2(8.3,2.1),105.,.935,t*.25)*(.28+.50*narrow);
      col+=vec3(.96,.88,.76)*starField(sky+vec2(-4.1,1.7),58.,.986,t*.40)*.72;
      float dim=1.-.56*(1.-smoothstep(.04,.48,uv.y));
      col*=dim;
      // 地平线微弱远雾辉光（避免亮斑过重）
      vec3 horizonGlow=mix(vec3(.024,.044,.088), vec3(.052,.024,.058), uRose*.65);
      col+=horizonGlow*exp(-length(vec2(v.x*.85,uv.y-.14))*5.0)*.42;
    }
    else {
      col = mix(vec3(0.90,0.52,0.52), vec3(0.40,0.23,0.50), smoothstep(hz, hz+0.28, uv.y));
      col = mix(col, vec3(0.09,0.07,0.23), smoothstep(hz+0.25, 1.0, uv.y));
      col += starsAll(p, t, 0.6) * smoothstep(hz+0.3, 0.95, uv.y);
      float cl = fbm(vec2(p.x*1.8 - t*0.008, p.y*5.0));
      float cl2 = fbm(vec2(p.x*3.2 - t*0.012 + 5.0, p.y*9.0));
      float cmask = smoothstep(0.5, 0.78, cl) * smoothstep(hz+0.04, hz+0.18, uv.y) * smoothstep(0.98, 0.7, uv.y);
      vec3 ccol = mix(vec3(0.95,0.6,0.6), vec3(0.52,0.34,0.62), smoothstep(hz+0.05, 0.85, uv.y));
      ccol += vec3(1.0,0.75,0.6)*smoothstep(0.55, 0.85, cl2)*0.2;
      col = mix(col, ccol, cmask*0.6);
      vec2 mp = vec2(0.85*asp, 0.84);
      float md = length(p-mp);
      float m1 = smoothstep(0.040, 0.037, md);
      float m2 = smoothstep(0.035, 0.032, length(p-mp-vec2(0.017,0.010)));
      col += vec3(1.0,0.85,0.9)*exp(-md*14.0)*0.25;
      col = mix(col, vec3(1.0,0.96,0.9), clamp(m1-m2, 0.0, 1.0));
      float r1 = ridge(p.x, hz+0.06, 0.12, 1.2, 31.0);
      col = mix(col, mix(vec3(0.28,0.17,0.36), vec3(0.50,0.31,0.50), smoothstep(r1-0.15, r1, uv.y)), cover(uv.y, r1)*0.9);
      float r2 = ridge(p.x+3.0, hz+0.025, 0.06, 2.0, 37.0);
      col = mix(col, vec3(0.17,0.10,0.25), cover(uv.y, r2));
      if(uv.y < hz){
        float dy = hz - uv.y;
        float rip = (vnoise(vec2(p.x*60.0, dy*220.0 - t*0.5))-0.5)*0.006*(1.0+dy*4.0);
        float ry = hz + dy*1.25 + rip;
        vec3 refl = mix(vec3(0.90,0.52,0.52), vec3(0.40,0.23,0.50), smoothstep(hz, hz+0.28, ry));
        refl = mix(refl, vec3(0.09,0.07,0.23), smoothstep(hz+0.25, 1.0, ry));
        float rr1 = ridge((uv.x+rip)*asp, hz+0.06, 0.12, 1.2, 31.0);
        refl = mix(refl, vec3(0.28,0.17,0.36), smoothstep(rr1+0.002, rr1-0.002, ry)*0.9);
        float rr2 = ridge((uv.x+rip)*asp+3.0, hz+0.025, 0.06, 2.0, 37.0);
        refl = mix(refl, vec3(0.17,0.10,0.25), smoothstep(rr2+0.002, rr2-0.002, ry));
        float fade = smoothstep(0.0, hz, uv.y);
        col = mix(vec3(0.10,0.07,0.17), refl*0.5, 0.2+0.6*fade);
        col = mix(col, vec3(0.85,0.65,0.75), exp(-dy*120.0)*0.2);
      }
    }
    vec2 vc = uv-0.5; col *= 1.0 - dot(vc,vc)*0.55;
    col *= uFade;
    if(uVideoStrength>0.001){
      vec3 v=texture2D(uVideo,photoUV(uv,uVideoAspect,asp,1.025)).rgb;
      v*=vec3(.65,.73,.83);float vign=1.-.28*dot(uv-.5,uv-.5);
      col=mix(col,v*vign,uVideoStrength);
    }
    if(uPhotoStrength>0.001){
      vec3 a=texture2D(uPhotoA,photoUV(uv,uPhotoAspectA,asp,1.07+.025*sin(t*.12))).rgb;
      vec3 b=texture2D(uPhotoB,photoUV(uv,uPhotoAspectB,asp,1.07+.025*cos(t*.12))).rgb;
      vec3 pic=mix(a,b,uPhotoMix); pic*=vec3(.55,.72,.85);
      float shade=1.-.25*exp(-dot(uv-.5,uv-.5)*12.);
      col=mix(col,pic*shade,uPhotoStrength);
    }
    // V21 立体球面月相 + 月光银边雪橇
    if(uMode==2){
      float visibleSky=(1.-uPhotoStrength)*(1.-uVideoStrength)*uFade;
      vec2 moonP=vec2(asp*.76,.835);
      vec2 md=p-moonP;
      float mr=min(.072,asp*.145);
      float r=length(md)/mr;
      float disc=1.-smoothstep(.975,1.015,r);
      vec2 muv=md/max(mr,.001);
      float mz=sqrt(max(0.0, 1.0 - min(1.0, r*r)));
      vec3 mn=normalize(vec3(muv.x, muv.y, mz));
      vec3 sunDir=normalize(vec3(-0.62, 0.42, 0.66));
      float phaseLit=smoothstep(-0.08, 0.50, dot(mn, sunDir));
      float mare=fbm(muv*3.4+vec2(8.1,2.7));
      float detail=fbm3(muv*11.5+vec2(3.2,5.9));
      vec3 moonTone=mix(vec3(.55,.68,.88), vec3(.90,.82,.92), uRose*.65);
      vec3 moonSurf=moonTone * (0.68 + 0.30*mare - 0.14*detail);
      vec3 earthShine=moonTone * 0.11;
      vec3 moonCol=mix(earthShine, moonSurf * (0.85 + 0.25*mz), phaseLit);
      float rimMoon=pow(clamp(1.0 - mz, 0.0, 1.0), 2.2) * phaseLit * 0.24;
      moonCol += moonTone * rimMoon;
      float haloInner=exp(-r*r*1.65)*.17;
      float haloOuter=exp(-r*r*0.38)*.08;
      vec3 haloCol=mix(vec3(.28,.48,.82), vec3(.58,.36,.68), uRose*.65);
      col+=haloCol*(haloInner+haloOuter)*visibleSky;
      col=mix(col,moonCol,disc*visibleSky*mix(.92,.72,uRose*.4));

      // V26 皇家鎏金 4 匹神鹿飞天雪橇（t=7.5s 首次优雅掠月滑翔，Mipmap 无锯齿，尾部魔法星尘绝不穿模）
      float cycle=mod(max(0.0,t-7.5),24.0);
      float fly=cycle/11.5;
      if(t>=7.5&&fly<1.0&&uSleighReady>0.5){
        float w=min(asp*0.72,0.46);
        vec2 center=vec2(-w*0.56+(asp+w*1.12)*fly, 0.808+0.044*sin(fly*3.14159));
        vec2 delta=p-center;
        vec2 st=delta/vec2(w,w*0.25)+0.5;
        if(st.x>0.0&&st.x<1.0&&st.y>0.0&&st.y<1.0){
          vec4 sl=texture2D(uSleigh,st);
          float slAlpha=clamp(sl.a,0.0,1.0)*visibleSky;
          float moonDist=length(p-moonP)/max(mr,0.001);
          float overMoon=1.0-smoothstep(0.84,1.14,moonDist);
          vec3 royalCol=sl.rgb*mix(vec3(0.95,0.98,1.06),vec3(1.06,0.94,1.0),uRose*0.65);
          // 掠过明亮圆月盘面时自动增强经典剪影暗部对比并保留香槟金高光
          float goldLum=max(0.0, royalCol.r - royalCol.b*0.65);
          vec3 moonSil=mix(vec3(0.015,0.025,0.058), royalCol*1.12, smoothstep(0.18,0.62,goldLum));
          vec3 finalSleigh=mix(royalCol, moonSil, overMoon*0.72);
          col=mix(col, finalSleigh, slAlpha);
          vec3 backHalo=mix(vec3(0.55,0.80,1.0), vec3(1.0,0.82,0.52), goldLum);
          col+=backHalo*slAlpha*(0.06+0.12*(1.0-overMoon))*visibleSky;
        }
        // 魔法金蓝星尘拖尾精准锁定在雪橇尾端后方，100% 绝不穿模机身
        float tailStart=center.x-w*0.41;
        float tx=(p.x-tailStart)/max(w,0.001);
        float dy1=p.y-(center.y-w*0.045)+0.010*sin(tx*14.0-t*2.4);
        float dy2=p.y-(center.y-w*0.025)-0.007*cos(tx*19.0+t*3.1);
        float tailMask=smoothstep(0.02,-0.04,tx)*(1.0-smoothstep(-0.06,-0.92,tx));
        float sparkW=0.68+0.32*sin(tx*70.0-t*11.0);
        float sparkW2=0.62+0.38*sin(tx*105.0-t*14.5+1.8);
        float trail1=tailMask*exp(-dy1*dy1/0.000016)*sparkW;
        float trail2=tailMask*exp(-dy2*dy2/0.000038)*sparkW2*0.68;
        vec3 dustCol1=mix(vec3(1.0,0.86,0.52), vec3(1.0,0.82,0.92), uRose*0.42);
        vec3 dustCol2=mix(vec3(0.70,0.90,1.0), vec3(1.0,0.78,0.92), uRose*0.55);
        col+=(dustCol1*trail1+dustCol2*trail2)*0.54*visibleSky;
      }
    }
    if(uMetOn>.5){col += meteorLight(p,uMet[0],uMetB[0],t,asp);col += meteorLight(p,uMet[1],uMetB[1],t,asp);}
    gl_FragColor = vec4(col, 1.0);
  }`;

  // ---------------- 树针叶：V26 先现深邃宝石树骨 + 螺旋径向花瓣绽放 + 自顶向下流金瀑布加冕 ----------------
  S.treeVert = `
  attribute vec4 aRnd; attribute vec2 aInfo;
  uniform float uTime, uPx, uH, uT0, uT1, uMode; uniform float uRose;
  uniform vec3 uBaseA, uBaseB, uLightA, uLightB; uniform float uMix;
  varying vec3 vCol; varying float vA;
  void main(){
    float yn = position.y/uH;
    float ang = atan(position.z, position.x);
    float rr = length(position.xz);
    float ang01 = fract((ang - 0.6) / 6.283185);
    float birth = uT0 + yn*(uT1-uT0-0.85) + ang01*0.14 + aRnd.x*0.34;
    float pr = clamp((uTime-birth)/0.95, 0.0, 1.0);
    float e = 1.0 - pow(clamp(1.0-pr, 0.0, 1.0), 3.0);
    float k = 1.0 - e;
    // 告别平头白柱截断：粒子轻盈贴合树骨并在彗星到达时呈花瓣螺旋舒展绽放
    float cA = ang + k * (1.45 + 0.85*yn);
    float bloomScale = mix(0.66, 1.0, e);
    vec3 pos = vec3(cos(cA)*rr*bloomScale, position.y - k*(0.42 + 0.25*aRnd.w), sin(cA)*rr*bloomScale);
    float alive=smoothstep(.82,1.,pr);
    float sway=sin(uTime*1.12+yn*8.2+ang*2.0);
    float drift=alive*(.011+.026*clamp(rr/4.55,0.,1.))*sway;
    pos.xz+=vec2(cos(ang),sin(ang))*drift;
    pos.y+=alive*.022*sin(uTime*.87+yn*10.+ang*1.7);
    vec4 wp = modelMatrix*vec4(pos,1.0);
    vec4 mv = viewMatrix*wp;
    gl_Position = projectionMatrix*mv;

    float lm = clamp(uMix*1.7 - yn*0.7, 0.0, 1.0);
    vec3 base = mix(uBaseA, uBaseB, lm);
    vec3 light = mix(uLightA, uLightB, lm);
    float L = aInfo.x;
    float snowy = aInfo.y;
    float rMax = 4.55 * pow(max(1.0 - yn, 0.0), 0.82) + 0.12;
    float radN = clamp(rr / rMax, 0.0, 1.0);

    // 树骨深宝石微光预览 + 克制华丽的枝梢金钻引燃波 + 3.6~5.25s 自顶向下流金加冕瀑布
    float ghostVis = smoothstep(1.25, 2.05, uTime) * (1.0 - smoothstep(0.0, 0.35, pr)) * (0.20 + 0.14*radN);
    float igniteEdge = exp(-pow((pr - 0.38) / 0.22, 2.0)) * (0.35 + 0.65 * radN);
    float flyGlow = sin(clamp(pr, 0.0, 1.0) * 3.141592) * (1.0 - smoothstep(0.68, 1.0, pr)) * 0.65;
    float crownPos = 1.18 - clamp((uTime - 3.60) / 1.55, 0.0, 1.42);
    float crownWave = exp(-pow((yn - crownPos) / 0.12, 2.0)) * smoothstep(3.52, 3.72, uTime) * (1.0 - smoothstep(5.05, 5.45, uTime));

    if(uMode < 0.5){
      // V24 枝层明暗雕刻（拉大深宝蓝/深玫紫层底暗影与外梢晶亮反差，消灭灰白泛雾感）
      float ao = mix(0.24, 1.0, smoothstep(0.14, 0.88, radN));
      float inner = pow(clamp(1.0 - radN, 0.0, 1.0), 1.65) * (1.0 - yn * 0.28);
      vec3 coreTint = mix(mix(light, vec3(0.35, 0.85, 1.0), 0.42), mix(light, vec3(1.0, 0.65, 0.86), 0.42), uRose);
      vec3 warmCore = vec3(1.0, 0.82, 0.50) * 0.34 * inner;
      float branchLayer = mix(0.42, 1.32, smoothstep(0.20, 0.88, L));
      vec3 c = mix(base * 0.42, light * 0.96, smoothstep(0.30, 1.0, L) * 0.82) * (0.72 + 0.44*aRnd.y) * branchLayer;
      vec3 wpOff = vec3(wp.x, 0.35, wp.z);
      float wpLen = length(wpOff);
      vec3 n = wpLen > 1e-4 ? wpOff / wpLen : vec3(0.0, 1.0, 0.0);
      vec3 Ld = normalize(vec3(-0.45, 0.68, 0.75));
      vec3 camDelta = cameraPosition - wp.xyz;
      float camLen = length(camDelta);
      vec3 V = camLen > 1e-4 ? camDelta / camLen : vec3(0.0, 0.0, 1.0);
      float lam = 0.28 + 0.76*clamp(dot(n, Ld), 0.0, 1.0);
      vec2 nh = wp.xz; float nhL = length(nh);
      vec2 n2 = nhL > 1e-4 ? nh / nhL : vec2(0.0, 1.0);
      vec2 vh = V.xz; float vhL = length(vh);
      vec2 v2 = vhL > 1e-4 ? vh / vhL : vec2(0.0, 1.0);
      float rim = pow(clamp(1.0 - clamp(dot(n2, v2), 0.0, 1.0), 0.0, 1.0), 2.3);
      c *= lam * ao;
      c += coreTint * inner * (0.48 + 0.22*L) + warmCore;
      c += light * rim * (0.26 + 0.22*L) * radN;
      // 极克制枝梢冰霜点睛（11% 融合度，保留宝石深邃饱满质感）
      c = mix(c, mix(vec3(0.86,0.97,1.0), vec3(1.0,0.88,0.95), uRose)*(0.84 + 0.22*aRnd.x), snowy*0.11);
      float wave = pow(max(0.0, .5+.5*sin(yn*14.0-ang*1.5-uTime*1.9)), 6.0);
      float sparkle = pow(max(0.0, .5+.5*sin(uTime*(1.4+aRnd.y*2.4)+aRnd.w*58.)), 14.0);
      float diamond = step(.885, aRnd.w) * (0.42 + 1.32*sparkle + 0.75*wave) * alive;
      c += mix(vec3(0.90, 0.98, 1.0), vec3(1.0, 0.88, 0.96), uRose) * diamond;
      c += vec3(1.0, 0.88, 0.58) * (flyGlow * 0.42 + igniteEdge * 0.62 + crownWave * 1.05);
      c += light * (0.06 * wave * alive + igniteEdge * 0.34);
      vec3 ghostCol = mix(base*0.95, light*0.85, radN*0.75);
      c = mix(ghostCol, c, smoothstep(0.0, 0.35, pr));
      float vis = max(smoothstep(0.10, 0.82, pr), ghostVis);
      vA = vis * mix(0.66, 0.98, smoothstep(0.32, 1.0, L));
      vCol = c;
      float sz = mix(.017+.013*aRnd.z, .016+.015*aRnd.z, uRose) + step(.945, aRnd.w)*.017 + flyGlow*.008 + igniteEdge*.012 + crownWave*.012;
      sz *= (1.0 + snowy*0.14);
      gl_PointSize = vis > 0.001 ? max(sz*uPx/(-mv.z)*vis, 1.15) : 0.0;
      if(vis <= 0.001) gl_Position = vec4(2.0,2.0,2.0,1.0);
    } else if(uMode < 1.5){
      // 柔绒宝石星雾外衬：蓬松丝绒辉光托住树冠层次
      float pre = smoothstep(-0.35, 0.08, uTime - birth);
      float formA = pre * (1.0 - smoothstep(0.45, 1.0, pr));
      float sheenA = smoothstep(0.55, 1.0, pr);
      float tw = 0.55 + 0.45*pow(max(0.0, 0.5 + 0.5*sin(uTime*(1.8+aRnd.y*2.0)+aRnd.w*47.0)), 8.0);
      vec3 mistCol = mix(mix(vec3(.38,.78,1.0), light, .52+.40*aRnd.y), mix(vec3(1.0,.56,.82), light, .58), uRose);
      mistCol = mix(mistCol, vec3(1.0, 0.89, 0.65), flyGlow*0.42 + igniteEdge*0.35 + crownWave*0.58);
      vCol = mistCol * (formA*.034 + sheenA*mix(.078, .102, uRose)*tw + crownWave*.065);
      vA = max(formA, sheenA);
      float sz = mix(0.16 + 0.12*aRnd.z, 0.058 + 0.054*aRnd.z + step(.91,aRnd.w)*.058*tw, sheenA);
      gl_PointSize = vA > 0.001 ? sz*uPx/(-mv.z) : 0.0;
      if(vA <= 0.001) gl_Position = vec4(2.0,2.0,2.0,1.0);
    } else {
      // 树芯内发光体积云：冷暖交融次表面辉光
      float vis = max(smoothstep(0.12, 0.92, pr), ghostVis*0.75);
      float breathe = 0.90 + 0.10*sin(uTime*0.9 + yn*5.0 + aRnd.x*6.28);
      vec3 coreC = mix(base, light, 0.65);
      coreC = mix(coreC, mix(vec3(0.75, 0.96, 1.0), vec3(1.0, 0.85, 0.92), uRose), 0.25);
      vCol = coreC * (0.028 + 0.015*aRnd.y) * breathe;
      vA = vis * (1.0 - yn*0.25);
      float sz = (0.90 + 0.70*aRnd.z) * (1.1 - yn*0.45);
      gl_PointSize = vis > 0.001 ? sz*uPx/(-mv.z) : 0.0;
      if(vis <= 0.001) gl_Position = vec4(2.0,2.0,2.0,1.0);
    }
  }`;
  S.treeFragSolid = `
  varying vec3 vCol; varying float vA;
  void main(){
    vec2 c = gl_PointCoord*2.0-1.0; float d = dot(c,c);
    if(d > 1.0) discard;
    float soft = 1.0 - smoothstep(0.32, 1.0, d);
    gl_FragColor = vec4(vCol*(1.06 - 0.28*d), vA*soft);
  }`;
  S.glowFrag = `
  varying vec3 vCol; varying float vA;
  void main(){
    vec2 c = gl_PointCoord*2.0-1.0; float d = dot(c,c);
    if(d > 1.0) discard;
    float a = exp(-d*4.5) + exp(-d*20.0)*0.65;
    gl_FragColor = vec4(vCol*a*vA, 1.0);
  }`;

  // ---------------- 双螺旋丝绸体积流光彩带（主星雾丝带 + 副香槟金丝螺旋） ----------------
  S.ribbonVert = `
  attribute vec4 aRnd; attribute float aU; attribute float aKind;
  uniform float uTime, uPx, uHead, uMix, uH, uDur; uniform float uRose;
  uniform vec3 uColA, uColB;
  varying vec3 vCol; varying float vA;
  void main(){
    vec3 pos = position;
    if(aKind > 3.5){
      // aKind==4：24K 香槟真金副螺旋细丝（与主彩带交错 PI 相位）
      float visG = clamp((uHead - aU)*220.0, 0.0, 1.0);
      float shimmerG = pow(max(0.0, .5 + .5*sin(aU*26.0 - uTime*2.8 + aRnd.x*4.0)), 2.2);
      float headG = exp(-max(uHead - aU, 0.0)*24.0) * smoothstep(1.38, 0.95, uHead);
      vec3 wpG = (modelMatrix*vec4(pos, 1.0)).xyz;
      vec2 gXZ = pos.xz; float gL = length(gXZ);
      vec3 gRad = gL > 1e-4 ? vec3(gXZ.x/gL, 0.0, gXZ.y/gL) : vec3(1.0, 0.0, 0.0);
      vec3 wpGDir = normalize(mat3(modelMatrix)*gRad);
      vec3 vGD = cameraPosition - wpG; float vGL = length(vGD);
      vec3 vGW = vGL > 1e-4 ? vGD/vGL : vec3(0.0, 0.0, 1.0);
      float backG = mix(0.48, 1.10, smoothstep(-0.35, 0.45, dot(wpGDir, vGW)));
      vec3 goldCol = mix(vec3(1.0, 0.82, 0.46), vec3(1.0, 0.95, 0.80), shimmerG*0.65 + headG*0.5);
      vCol = goldCol * (0.62 + 0.72*shimmerG + 0.92*headG) * backG;
      vA = visG * (0.64 + 0.36*shimmerG) * backG;
      vec4 mvG = viewMatrix * vec4(wpG, 1.0);
      gl_Position = projectionMatrix * mvG;
      float szG = (0.036 + 0.024*aRnd.y + shimmerG*0.016 + headG*0.028);
      gl_PointSize = vA > 0.001 ? max(1.0, szG*uPx/(-mvG.z)) : 0.0;
      return;
    }
    if(aKind>2.5){
      float speed=.085+.030*aRnd.x;
      float signDir=aRnd.w<.22?-1.:1.;
      float u=fract(aU+uTime*speed*signDir);
      float y=.35+u*(uH*.95-.35);
      float r=(4.55*pow(max(1.-y/uH,0.),.82)+.05)*1.04+.16;
      float a=u*4.6*6.283185+.6+(aRnd.y-.5)*.14;
      float band=.09+.17*aRnd.z;
      r+=band*sin(uTime*1.4+aRnd.x*6.28);
      pos=vec3(cos(a)*r,y+(aRnd.y-.5)*.14,sin(a)*r);
      float gate=smoothstep(.0,.06,u)*(1.-smoothstep(.94,1.,u));
      // 放缓加宽波峰并按绕树前后法线压暗背面约45%，拉出立体包裹纵深
      float crest=pow(max(0.0, .5+.5*sin(u*16.0-uTime*2.0+aRnd.z*2.0)), 2.4);
      float appear=smoothstep(.93,1.22,uHead);
      vec3 wpCore=(modelMatrix*vec4(pos,1.0)).xyz;
      vec3 rDirW=normalize(mat3(modelMatrix)*vec3(cos(a), 0.0, sin(a)));
      vec3 vDelta=cameraPosition - wpCore;
      float vLen=length(vDelta);
      vec3 vW=vLen>1e-4 ? vDelta/vLen : vec3(0.0,0.0,1.0);
      float wrapShade=mix(0.55, 1.08, smoothstep(-0.35, 0.45, dot(rDirW, vW)));
      vA=appear*gate*(.36+.56*crest)*wrapShade;
      vec3 coreCol=mix(vec3(.78,.95,1.0), vec3(1.0,.86,.95), uRose);
      vCol=mix(uColA, coreCol, .58 + .35*crest)*(0.88 + crest*0.62)*wrapShade;
      vec4 mv=viewMatrix*vec4(wpCore,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=vA>.001?max(1.1,(.052+.042*aRnd.x+.035*crest)*uPx/(-mv.z)):0.;
      return;
    }
    float vis = clamp((uHead - aU)*260.0, 0.0, 1.0);
    float age = (uHead - aU)*uDur;
    float spread = exp(-max(age, 0.0)*1.15);
    float yn = position.y/uH;
    pos.xz *= 1.0 + spread*(1.8 + 0.6*(1.0-yn));
    pos.y -= spread*(1.6*(1.0-yn) + 0.3);
    float lm = clamp(uMix*1.7 - yn*0.7, 0.0, 1.0);
    vec3 rc = mix(uColA, uColB, lm);
    float near = exp(-max(uHead-aU, 0.0)*32.0) * smoothstep(1.38, 1.0, uHead);
    float glint = pow(max(0.0, 0.5 + 0.5*sin(aU*15.0 - uTime*1.35)), 2.8);
    vec2 pXZ = pos.xz; float pLen = length(pXZ);
    vec3 radDir = pLen > 1e-4 ? vec3(pXZ.x/pLen, 0.0, pXZ.y/pLen) : vec3(1.0, 0.0, 0.0);
    vec3 tanDir = vec3(-radDir.z, 0.0, radDir.x);
    vec4 wpRib = modelMatrix*vec4(pos,1.0);
    vec4 mv = viewMatrix*wpRib;
    float depthFade = mix(0.62, 1.15, smoothstep(-30.0, -14.0, mv.z));
    vec3 wpDir = normalize(mat3(modelMatrix) * radDir);
    vec3 vRib = cameraPosition - wpRib.xyz;
    float vRibLen = length(vRib);
    vec3 vRibDir = vRibLen > 1e-4 ? vRib / vRibLen : vec3(0.0, 0.0, 1.0);
    float backWrap = mix(0.55, 1.05, smoothstep(-0.35, 0.45, dot(wpDir, vRibDir)));
    float a = vis;
    float sz;
    if(aKind < 0.5){
      // 复合三层银河缎带第 1 层：柔雾薄纱渐变宽带
      float edgeBoost = 1.0 + pow(abs(wpDir.x), 3.0) * 0.42;
      vec3 silkGlow = mix(rc, mix(vec3(.88,.97,1.0), vec3(1.0,.86,.95), uRose), .22 + near*.45);
      vCol = silkGlow * (mix(.14, .22, uRose) + glint*.20 + near*.42) * edgeBoost * depthFade * backWrap;
      sz = mix(.046,.058,uRose) + .022*aRnd.x + near*.034 + glint*.010;
    } else if(aKind < 1.5){
      float ph = fract(uTime*(0.22 + 0.16*aRnd.w) + aRnd.y);
      float burst = 0.12 + 0.56*pow(max(ph, 0.0), 0.85)*(0.45 + 0.9*aRnd.z);
      float driftY = (aRnd.x - 0.58)*0.55*ph - 0.22*ph*ph;
      float swirl = (aRnd.w - 0.5)*0.45*ph;
      pos += radDir * burst + tanDir * (swirl - 0.35*ph) + vec3(0.0, driftY, 0.0);
      mv = modelViewMatrix*vec4(pos,1.0);
      float fade = smoothstep(0.0, 0.12, ph) * pow(clamp(1.0 - ph, 0.0, 1.0), 1.35);
      a *= fade * (0.50 + 0.55*glint + 0.8*near) * backWrap;
      vCol = mix(rc, mix(vec3(0.85, 0.97, 1.0), vec3(1.0, 0.88, 0.95), uRose), 0.25 + 0.30*aRnd.x) * (0.34 + 0.38*aRnd.z);
      sz = (0.026 + 0.025*aRnd.x) * (1.0 - 0.38*ph);
    } else {
      float ph = fract(uTime*0.40 + aRnd.y);
      vec3 dirRaw = radDir*(0.5 + aRnd.z) + vec3(0.0, aRnd.x - 0.4, 0.0) + tanDir*(aRnd.w - 0.5);
      float dirLen = length(dirRaw);
      vec3 dir = dirLen > 1e-4 ? dirRaw / dirLen : vec3(0.0, 1.0, 0.0);
      pos += dir * (0.08 + 0.42*ph*(0.5 + near));
      mv = modelViewMatrix*vec4(pos,1.0);
      float fade = smoothstep(0.0, 0.08, ph) * pow(clamp(1.0 - ph, 0.0, 1.0), 1.5);
      a *= fade * (0.24 + 0.95*near + 0.65*glint) * backWrap;
      vCol = mix(rc, vec3(1.0, 0.97, 0.92), 0.38) * 0.40;
      sz = 0.020 + 0.022*aRnd.w;
    }
    vA = a;
    gl_Position = projectionMatrix*mv;
    gl_PointSize = a > 0.001 ? sz*uPx/(-mv.z) : 0.0;
  }`;

  // 皇家垂挂暖金珍珠星光链与冰晶泪滴吊坠
  S.garlandVert = `
  attribute vec4 aRnd; attribute float aU; attribute float aDrop;
  uniform float uTime, uPx, uT0, uT1, uRose;
  varying vec3 vCol; varying float vA;
  void main(){
    float birth = uT0 + (1.0 - aU)*(uT1 - uT0 - 0.35);
    float p = clamp((uTime - birth)/0.45, 0.0, 1.0);
    float tw = 0.72 + 0.28*sin(uTime*(2.0 + aRnd.x*1.6) + aRnd.y*38.0);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 pXZ = wp.xz; float pL = length(pXZ);
    vec3 rDir = pL > 1e-4 ? vec3(pXZ.x/pL, 0.0, pXZ.y/pL) : vec3(1.0, 0.0, 0.0);
    vec3 camD = cameraPosition - wp.xyz; float camL = length(camD);
    vec3 V = camL > 1e-4 ? camD/camL : vec3(0.0, 0.0, 1.0);
    float frontShade = mix(0.40, 1.18, smoothstep(-0.32, 0.45, dot(rDir, V)));
    vec3 pearlGold = mix(vec3(1.0, 0.84, 0.48), vec3(1.0, 0.96, 0.84), aRnd.z);
    vec3 dropIce = mix(vec3(0.84, 0.97, 1.0), vec3(1.0, 0.84, 0.95), uRose);
    vCol = mix(pearlGold, dropIce, aDrop) * (0.95 + 0.55*tw) * frontShade;
    vA = p * (0.76 + 0.24*tw) * frontShade;
    vec4 mv = viewMatrix * wp;
    gl_Position = projectionMatrix * mv;
    float sz = mix(0.060 + 0.022*aRnd.w, 0.095 + 0.028*aRnd.w, aDrop) * p;
    gl_PointSize = vA > 0.001 ? max(1.2, sz*uPx/(-mv.z)) : 0.0;
  }`;

  // 十字拉丝星芒闪钻层（高级珠宝点睛闪烁）
  S.glintVert = `
  attribute vec4 aRnd; attribute float aBirth;
  uniform float uTime, uPx, uRose;
  varying vec3 vCol; varying float vA;
  void main(){
    float p = clamp((uTime - aBirth)/0.6, 0.0, 1.0);
    float cycle = 0.5 + 0.5*sin(uTime*(1.6 + aRnd.x*2.2) + aRnd.y*62.0);
    float flash = pow(max(0.0, cycle), 4.2);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 pXZ = wp.xz; float pL = length(pXZ);
    vec3 rDir = pL > 1e-4 ? vec3(pXZ.x/pL, 0.0, pXZ.y/pL) : vec3(1.0, 0.0, 0.0);
    vec3 camD = cameraPosition - wp.xyz; float camL = length(camD);
    vec3 V = camL > 1e-4 ? camD/camL : vec3(0.0, 0.0, 1.0);
    float visSide = smoothstep(-0.20, 0.30, dot(rDir, V));
    vec3 glintIce = mix(vec3(0.86, 0.98, 1.0), vec3(1.0, 0.92, 0.66), step(0.56, aRnd.z));
    vec3 glintRose = mix(vec3(1.0, 0.88, 0.96), vec3(1.0, 0.92, 0.70), step(0.50, aRnd.z));
    vCol = mix(glintIce, glintRose, uRose) * (0.85 + 1.65*flash);
    vA = p * visSide * (0.28 + 0.72*flash);
    vec4 mv = viewMatrix * wp;
    gl_Position = projectionMatrix * mv;
    float sz = (0.22 + 0.22*aRnd.w) * (0.55 + 0.85*flash) * p;
    gl_PointSize = vA > 0.01 ? clamp(sz*uPx/(-mv.z), 2.5, 56.0) : 0.0;
  }`;
  S.glintFrag = `
  varying vec3 vCol; varying float vA;
  void main(){
    vec2 p = gl_PointCoord*2.0 - 1.0;
    float r = dot(p, p);
    if(r > 1.0) discard;
    float core = exp(-r*22.0);
    float crossRay = exp(-abs(p.x)*22.0 - abs(p.y)*3.2) + exp(-abs(p.y)*22.0 - abs(p.x)*3.2);
    float diag = (exp(-abs(p.x-p.y)*22.0 - abs(p.x+p.y)*5.0) + exp(-abs(p.x+p.y)*22.0 - abs(p.x-p.y)*5.0))*0.28;
    float lum = (core*1.1 + crossRay*0.75 + diag) * (1.0 - smoothstep(0.7, 1.0, r));
    gl_FragColor = vec4(vCol * lum * vA, 1.0);
  }`;

  // 开场三维领航彗星瀑布尾迹（140 颗实时追踪降落星/螺旋彗星头的金色粒子流）
  S.cometTailVert = `
  attribute float aSize; attribute vec3 aCol; attribute float aAlpha;
  uniform float uPx;
  varying vec3 vCol; varying float vA;
  void main(){
    vCol = aCol; vA = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aAlpha > 0.005 ? clamp(aSize * uPx / max(0.3, -mv.z), 1.5, 42.0) : 0.0;
  }`;

  // 灯串（暖色常亮，微呼吸）
  S.bulbVert = `
  attribute vec4 aRnd; attribute float aU; attribute vec3 aCol;
  uniform float uTime, uPx, uT0, uT1;
  varying vec3 vCol; varying float vA;
  void main(){
    float birth = uT0 + aU*(uT1-uT0);
    float p = clamp((uTime-birth)/0.5, 0.0, 1.0);
    float br = 0.85 + 0.15*sin(uTime*1.1 + aRnd.x*6.28);
    vCol = aCol * br * 1.25;
    vA = p;
    vec4 mv = modelViewMatrix*vec4(position,1.0);
    gl_Position = projectionMatrix*mv;
    float sz = 0.12 + 0.038*aRnd.y;
    gl_PointSize = p > 0.001 ? sz*uPx/(-mv.z) : 0.0;
  }`;

  // 星星与玫瑰爱心顶饰
  S.starVert = `
  attribute vec4 aRnd; attribute float aEdge;
  uniform float uTime, uPx, uF0, uF1, uBright; uniform float uRose;
  varying vec3 vCol; varying float vA;
  void main(){
    vec3 gold = mix(vec3(.60,.86,1.),vec3(1.,.52,.76),uRose);
    vec3 champ = mix(vec3(.95,.99,1.),vec3(1.,.93,.97),uRose);
    float tw = 0.78 + 0.22*sin(uTime*(0.9 + aRnd.z*1.2) + aRnd.w*30.0);
    vec3 pos; float a; vec3 c; float sz;

    if(aEdge < -1.5){
      float side = aRnd.x > 0.5 ? 1.0 : -1.0;
      float s0 = aRnd.y;
      float flow = fract(s0 + uTime * (0.14 + 0.08*aRnd.z));
      float r = mix(6.2, 0.35, pow(clamp(flow, 0.0, 1.0), 0.85)) * (0.82 + 0.35*aRnd.w);
      float ang = side * (1.2 - flow * 3.8) + (aRnd.z - 0.5) * 0.35 + (side < 0.0 ? 3.14159 : 0.0);
      float ribbonY = -0.45 * cos(ang * 1.4) + (aRnd.w - 0.5) * (0.30 + 0.55*(1.0 - flow));
      pos = vec3(cos(ang)*r*1.38, ribbonY, sin(ang)*r*0.55);
      float env = smoothstep(0.05, 0.65, uTime) * (1.0 - smoothstep(2.6, 4.0, uTime));
      float along = smoothstep(0.0, 0.16, flow) * smoothstep(1.0, 0.70, flow);
      a = env * along * (0.55 + 0.45*tw);
      c = mix(champ,mix(vec3(.84,.95,1.),vec3(1.,.48,.78),uRose),(1.-flow)*.45)*mix(.80,1.16,uRose);
      sz = (0.028 + 0.032*aRnd.z) * (0.75 + 0.45*flow);
      if(uRose>.5){
        float head=smoothstep(.05,2.15,uTime);
        float travel=aRnd.y*.65;
        float p=max(0.,head-travel);
        float cx=mix(-2.45,0.,p),cy=-.58*sin(p*6.283185)+.25*sin(p*3.14159);
        float tail=clamp(1.-travel/.65,0.,1.);
        float spread=.035+.18*(1.-tail);
        pos=vec3(cx+(aRnd.x-.5)*spread,cy+(aRnd.z-.5)*spread,(aRnd.w-.5)*spread*1.4);
        float live=smoothstep(.0,.18,uTime)*(1.-smoothstep(2.05,3.45,uTime))*smoothstep(.0,.045,head-travel);
        a=live*pow(clamp(tail,0.0,1.0),1.35)*(.45+.55*tw);
        c=mix(vec3(1.,.35,.65),vec3(1.,.93,.97),pow(clamp(tail,0.0,1.0),2.))*mix(.48,1.45,tail);
        sz=.018+.040*tail+.025*aRnd.z;
      }
    } else if(aEdge < -0.5){
      float ang = uTime*(0.24 + 0.28*aRnd.z)*(aRnd.w > 0.5 ? 1.0 : -1.0);
      float cs = cos(ang), sn = sin(ang);
      pos = vec3(cs*position.x - sn*position.y, sn*position.x + cs*position.y, position.z);
      pos *= 1.0 + 0.07*sin(uTime*0.8 + aRnd.x*6.28);
      float fa = smoothstep(uF1 - 0.35, uF1 + 0.65, uTime);
      c = mix(gold, champ, aRnd.x) * 0.32 * tw * uBright;
      a = fa * (0.45 + 0.55*sin(uTime*0.7 + aRnd.y*12.0));
      sz = 0.022 + 0.020*aRnd.w;
    } else {
      float birth = uF0 + aRnd.x*(uF1-uF0-0.65);
      float p = clamp((uTime-birth)/0.72, 0.0, 1.0);
      float e = 1.0 - pow(clamp(1.0-p, 0.0, 1.0), 3.0);
      // 从树顶加冕闪光核心直接向外旋绽放凝结
      float sa = aRnd.y*6.283185*2.0 + aRnd.z*0.8;
      float sr = 0.12 + aRnd.w*0.28;
      vec3 start = vec3(cos(sa)*sr, sin(sa)*sr, (aRnd.z-0.5)*0.22);
      pos = mix(start, position, e);
      float fly = 1.0 - smoothstep(0.75, 1.0, p);
      float glit = step(0.89, aRnd.z) * (0.55 + 0.45*sin(uTime*1.3 + aRnd.x*40.0));
      float rDist = length(position.xy);
      float centerWarm = exp(-rDist * 2.1) * 0.42;
      c = mix(gold, champ, aEdge*0.58 + centerWarm);
      c = c * (tw*(0.15 + aEdge*0.38 + centerWarm) + glit*0.92 + fly*0.95) * uBright;
      a = smoothstep(0.0, 0.06, p);
      sz = (0.025 + 0.018*aRnd.w + aEdge*0.015 + glit*0.019) * (1.0 + fly*1.15);
    }
    vec4 mv = modelViewMatrix*vec4(pos,1.0);
    gl_Position = projectionMatrix*mv;
    vCol = c; vA = a;
    gl_PointSize = a > 0.001 ? sz*uPx/(-mv.z) : 0.0;
  }`;

  // V26 连续星海雪原微地形（从黄金星盘中心向四周柔和漫开，彻底消灭灰白飞碟甜甜圈）
  S.galaxyVert = `
  attribute vec4 aPolar; attribute vec4 aRnd; attribute vec3 aCol;
  uniform float uTime, uPx, uR0, uR1, uGiftT0; uniform vec3 uTint; uniform float uRose;
  uniform vec4 uBoxes[18];
  varying vec3 vCol; varying float vA;
  void main(){
    float r = aPolar.x;
    float birth = uR0 + pow(clamp(r/14.5, 0.0, 1.0), 0.88)*(uR1-uR0-0.7) + aRnd.x*0.42;
    float p = clamp((uTime-birth)/1.25, 0.0, 1.0);
    float e = 1.0 - pow(clamp(1.0-p, 0.0, 1.0), 3.0);
    float th = aPolar.y + uTime*aPolar.z - (1.0-e)*1.15;
    float rd = mix(r*0.62, r, e);
    float rippleY = 0.02 + 0.035*sin(rd*0.75 + th*2.0) + aPolar.w;
    vec3 pos = vec3(cos(th)*rd, rippleY, sin(th)*rd);
    vec4 mv = modelViewMatrix*vec4(pos,1.0);
    gl_Position = projectionMatrix*mv;
    float tw = 0.72 + 0.28*sin(uTime*(0.7+aRnd.z*1.4) + aRnd.w*60.0);
    float rFade = smoothstep(0.0, 1.6, rd) * (1.0 - smoothstep(8.2, 14.5, rd)*0.85);
    float boxDark = 0.0;
    for(int i=0; i<18; i++){
      vec4 b = uBoxes[i];
      float tb = uGiftT0 + float(i)*0.085;
      float appear = smoothstep(tb, tb + 1.05, uTime);
      float dd = length(vec2(pos.x, -pos.z) - b.xy) / max(b.z*1.05, 0.25);
      boxDark = max(boxDark, exp(-dd*dd*2.1) * appear);
    }
    vec3 roseTint = mix(aCol, vec3(1.0, 0.74, 0.88)*length(aCol)*0.65, uRose*0.65);
    vCol = mix(roseTint, roseTint*uTint, 0.35) * tw * 0.56 * (1.0 - boxDark*0.80);
    vA = p * rFade;
    float sz = (0.024 + 0.036*aRnd.y*aRnd.y) * (1.0 + step(0.95, aRnd.w)*0.45);
    gl_PointSize = vA > 0.001 ? max(sz*uPx/(-mv.z), 1.1) : 0.0;
  }`;

  // 雪
  S.snowVert = `
  attribute vec4 aRnd;
  uniform float uTime, uPx, uOn;
  varying vec3 vCol; varying float vA;
  void main(){
    vec3 p = position;
    float sp = 0.4 + aRnd.x*0.7;
    p.y = mod(p.y - uTime*sp, 20.0) - 2.0;
    p.x += sin(uTime*(0.3+aRnd.y*0.5) + aRnd.z*6.28)*0.5;
    p.z += cos(uTime*(0.25+aRnd.y*0.4) + aRnd.w*6.28)*0.35;
    vec4 mv = modelViewMatrix*vec4(p,1.0);
    gl_Position = projectionMatrix*mv;
    float d = -mv.z;
    vA = uOn * smoothstep(-2.0, -1.0, p.y) * smoothstep(18.0, 16.5, p.y) * smoothstep(3.0, 7.0, d);
    vCol = vec3(0.85,0.92,1.0) * (0.10 + 0.18*aRnd.w);
    float sz = 0.04 + 0.07*aRnd.z*aRnd.z;
    gl_PointSize = vA > 0.001 ? sz*uPx/d : 0.0;
  }`;

  // 烟花
  S.fwVert = `
  attribute vec3 aDir; attribute vec4 aRnd; attribute vec3 aMeta;
  uniform float uTime, uPx, uOn, uLife;
  uniform vec3 uCenter[3]; uniform vec4 uInfo[3]; uniform vec3 uC1[3]; uniform vec3 uC2[3];
  varying vec3 vCol; varying float vA;
  void main(){
    int s = int(aMeta.x+0.5);
    vec4 info = uInfo[s];
    float lt = info.x; float type = info.y; float tilt = info.z; float size = info.w;
    float tr = aMeta.z;
    float life = type > 2.5 ? uLife*1.3 : uLife;
    float launch=.56;
    float dt = lt-launch-tr*(type > 2.5 ? 0.058 : 0.042);
    vec3 pos = uCenter[s]; float a = 0.0; vec3 col = vec3(1.0); float sz = 0.08;
    if(aMeta.y>1.5){
      float f=lt-launch;
      if(f>=0.&&f<.25){a=exp(-f*16.)*.85;sz=.32+f*1.6;col=vec3(.84,.95,1.)*1.7;}
    } else if(aMeta.y>.5){
      float age=lt-tr*.016;
      if(age>=0.&&age<launch){
        float f=clamp(age/launch,0.,1.);
        pos=uCenter[s]+vec3((aRnd.x-.5)*tr*.004,-4.1*(1.-f)*(1.-f),0.);
        a=(1.-tr/26.)*.8;sz=mix(.09,.028,tr/26.);col=vec3(.75,.90,1.0);
      }
    } else if(lt >= 0.0 && dt > 0.0 && dt < life){
      vec3 v; float g = 0.38; float k = 3.0;
      if(type < 0.5){
        v = aDir*(0.18 + 0.82*pow(clamp(aRnd.x, 0.0, 1.0), 0.58));
      } else if(type < 1.5){
        vec2 xy = aDir.xy; float xyL = length(xy);
        vec2 cdir = xyL > 1e-4 ? xy/xyL : vec2(1.0, 0.0);
        v = vec3(cdir * (0.28 + 0.72*pow(clamp(aRnd.x, 0.0, 1.0), 0.65)), 0.0);
        float ct = cos(tilt), st = sin(tilt);
        v = vec3(v.x, v.y*ct, v.y*st);
        if(aRnd.y < 0.14){ v = aDir*0.22*aRnd.x; g = 1.1; }
      } else if(type < 2.5){
        float arm = floor(aRnd.y*6.0);
        float an = arm*1.0472 + tilt;
        float along = 0.12 + 0.88*pow(clamp(aRnd.x, 0.0, 1.0), 0.72);
        vec2 dir2 = vec2(cos(an), sin(an));
        if(aRnd.z < 0.4){
          float side = aRnd.z < 0.2 ? 1.0 : -1.0;
          float b0 = 0.45 + 0.25*step(0.5, fract(aRnd.w*7.0));
          float bl = aRnd.x*0.3;
          vec2 bd = vec2(cos(an + side*0.75), sin(an + side*0.75));
          v = vec3(dir2*b0 + bd*bl, 0.0);
        } else v = vec3(dir2*along, 0.0);
        v.z = (aDir.z)*0.05;
        g = 0.22;
      } else {
        v = aDir*(0.22 + 0.78*pow(clamp(aRnd.x, 0.0, 1.0), 0.62))*0.92; g = 1.25; k = 2.2;
      }
      float R = (type > 2.5 ? 2.40 : 2.15)*size;
      pos = uCenter[s] + v*R*(1.0-exp(-k*dt)) + vec3(0.0, -0.5*g*dt*dt, 0.0);
      float fade = clamp(1.0 - dt/life, 0.0, 1.0);
      a = smoothstep(0.0, 0.035, dt) * pow(fade, 1.32) * exp(-tr*.26);
      float tw=0.72+0.28*sin(uTime*8.0+aRnd.w*53.0);
      a *= mix(1.,tw,smoothstep(.35,1.5,dt));
      col = mix(uC1[s], uC2[s], step(0.65, aRnd.z));
      col = mix(vec3(1.0, 0.92, 0.76), col, smoothstep(0.0, 0.36, dt));
      float coreFill = exp(-length(v)*2.6) * exp(-dt*1.6);
      col += vec3(1.0, 0.88, 0.65) * coreFill * 0.45;
      col *= 1.18+0.55*exp(-dt*7.);
      sz = (0.070 + 0.042*aRnd.w)*exp(-tr*.12)*(1.-.28*clamp(dt/life,0.,1.));
    }
    a *= uOn;
    vA = a; vCol = col;
    vec4 mv = modelViewMatrix*vec4(pos,1.0);
    gl_Position = projectionMatrix*mv;
    gl_PointSize = a > 0.001 ? max(sz*uPx/(-mv.z), 1.3) : 0.0;
  }`;

  S.fireworkFrag = `varying vec3 vCol; varying float vA; void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float core=exp(-r*13.);float glow=exp(-r*4.5)*.28;float flare=(exp(-abs(p.x)*18.-abs(p.y)*3.)+exp(-abs(p.y)*18.-abs(p.x)*3.))*.10;gl_FragColor=vec4(vCol*vA*(core+glow+flare)*(1.-smoothstep(.75,1.,r)),1.);}`;

  // 流星
  S.meteorVert = `
  attribute vec4 aRnd; attribute vec3 aMeta;
  uniform vec4 uMet[2]; uniform vec4 uMetB[2]; uniform float uAsp; uniform float uScale; uniform float uOn;
  varying vec3 vCol; varying float vA;
  void main(){
    int s = int(aMeta.x+0.5);
    vec4 m = uMet[s]; vec4 b = uMetB[s];
    float prog = b.x; float len = b.y; float inten = b.z; float travel = 0.62;
    vec2 dir = normalize(m.zw); vec2 perp = vec2(-dir.y, dir.x);
    vec2 head = m.xy + dir*travel*prog;
    vec2 p = head; float a = 0.0; float sz = 2.0; vec3 col = vec3(1.0);
    if(inten + b.w > 0.001){
      if(aMeta.y < 0.5){
        float u = aMeta.z;
        float l = len*min(1.0, prog*2.2);
        p = head - dir*l*u + perp*(aRnd.x-0.5)*0.004*u;
        a = pow(1.0-u, 1.5) * inten * 0.9;
        sz = mix(4.6, 1.3, u);
        col = mix(vec3(1.0,0.98,0.92), vec3(0.62,0.80,1.0), u);
      } else if(aMeta.y < 1.5){
        float pe = aRnd.x;
        float age = (prog - pe)*1.5;
        if(age > 0.0 && age < 0.75){
          p = m.xy + dir*travel*pe + perp*(aRnd.y-0.5)*0.012*(0.35+age*1.6) + vec2(0.0, -age*0.012);
          a = (1.0 - age/0.75) * 0.55 * smoothstep(0.0, 0.1, age);
          sz = 1.2 + aRnd.z;
          col = mix(vec3(0.85,0.9,1.0), vec3(1.0,0.9,0.75), aRnd.w);
        }
      } else {
        a = inten*0.75; sz = 26.0; col = vec3(0.85,0.9,1.0);
      }
    }
    a *= uOn;
    vA = a; vCol = col;
    gl_Position = vec4(p.x/uAsp*2.0-1.0, p.y*2.0-1.0, 0.99995, 1.0);
    gl_PointSize = a > 0.001 ? sz*uScale : 0.0;
  }`;

  // V23 电影级横向拉丝十字星芒耀斑（用于天降许愿星、领航螺旋彗星头与加冕顶饰）
  S.flareVert = `
  attribute vec3 aCol; attribute float aSize;
  uniform float uPx;
  varying vec3 vCol;
  void main(){
    vCol = aCol;
    vec4 mv = modelViewMatrix*vec4(position,1.0);
    gl_Position = projectionMatrix*mv;
    gl_PointSize = aSize > 0.0001 ? clamp(aSize*uPx/max(0.2, -mv.z), 0.0, 320.0) : 0.0;
  }`;
  S.flareFrag = `
  varying vec3 vCol;
  void main(){
    vec2 c = gl_PointCoord*2.0-1.0;
    float r = length(c);
    if(r > 1.0) discard;
    float core = exp(-r*r*48.0)*1.15 + exp(-r*r*7.5)*0.16;
    float anam = exp(-abs(c.y)*24.0 - abs(c.x)*2.4)*0.85;
    float vert = exp(-abs(c.x)*28.0 - abs(c.y)*4.6)*0.55;
    float g = (core + anam + vert) * (1.0 - smoothstep(0.78, 1.0, r));
    gl_FragColor = vec4(vCol*g, 1.0);
  }`;

  // V21 吹制玻璃质感挂饰球（菲涅尔边缘光 + 锐利高光点 + 丝绒深色对比）
  S.ballVert = `
  attribute vec3 aOff; attribute vec3 aCol; attribute vec3 aFrom; attribute vec4 aRnd; attribute vec4 aBall;
  uniform float uTime, uPx;
  varying vec3 vCol; varying float vA;
  vec3 rotY(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }
  void main(){
    float p = clamp((uTime - aBall.z)/1.35, 0.0, 1.0);
    float e = 1.0 - pow(clamp(1.0-p, 0.0, 1.0), 3.0);
    vec3 off = rotY(aOff, (1.0-e)*(aBall.y-0.5)*16.0);
    vec3 ctr = mix(position + aFrom, position, e);
    ctr.y -= sin(uTime*1.2 + aBall.y*6.28)*0.015*e;
    vec4 wp = modelMatrix*vec4(ctr + off*aBall.x, 1.0);
    vec3 nW = normalize(mat3(modelMatrix)*off);
    vec3 camD = cameraPosition - wp.xyz; float camL = length(camD);
    vec3 V = camL > 1e-4 ? camD / camL : vec3(0.0, 0.0, 1.0);
    float facing = clamp(dot(nW, V), 0.0, 1.0);
    vec3 Ld = normalize(vec3(-0.45, 0.72, 0.58));
    float lam = max(dot(nW, Ld), 0.0);
    float spec = pow(clamp(dot(nW, normalize(Ld + V)), 0.0, 1.0), 42.0);
    float fresnel = pow(clamp(1.0 - facing, 0.0, 1.0), 2.6) * 0.55;
    float glit = step(0.90, aRnd.x) * (0.65 + 0.35*sin(uTime*1.1 + aRnd.y*30.0));
    vec3 c = aCol*(0.24 + 0.85*lam) + vec3(1.0,0.97,0.92)*spec*1.45 + mix(aCol, vec3(.85,.95,1.0), 0.5)*fresnel + aCol*glit*0.65;
    c *= 0.78 + 0.22*facing;
    vCol = c;
    vA = 1.0;
    vec4 mv = viewMatrix*wp;
    gl_Position = projectionMatrix*mv;
    float sz = (0.025 + 0.008*aRnd.z) * smoothstep(0.0, 0.15, p);
    bool hide = p <= 0.0 || dot(nW, V) < -0.15;
    gl_PointSize = hide ? 0.0 : sz*uPx/(-mv.z);
    if(hide) gl_Position = vec4(2.0,2.0,2.0,1.0);
  }`;

  // 雪花挂饰
  S.flakeVert = `
  attribute vec3 aOff; attribute vec3 aFrom; attribute vec4 aRnd; attribute vec4 aBall;
  uniform float uTime, uPx;
  varying vec3 vCol; varying float vA;
  vec3 rotY(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }
  void main(){
    float p = clamp((uTime - aBall.z)/1.35, 0.0, 1.0);
    float e = 1.0 - pow(1.0-p, 3.0);
    vec3 off = rotY(aOff, (1.0-e)*(aBall.y-0.5)*16.0);
    vec3 ctr = mix(position + aFrom, position, e);
    vec4 mv = modelViewMatrix*vec4(ctr + off*aBall.x, 1.0);
    gl_Position = projectionMatrix*mv;
    vCol = vec3(0.86,0.94,1.0) * (0.34 + 0.14*sin(uTime*0.8 + aRnd.x*20.0));
    vA = smoothstep(0.0, 0.2, p);
    gl_PointSize = p > 0.0 ? (0.03 + 0.015*aRnd.y)*uPx/(-mv.z) : 0.0;
  }`;

  // V21 礼物盒：盒底环境光遮蔽（AO）+ 顶面受光高光，稳重立体
  S.giftVert = `
  attribute vec3 aNorm; attribute vec3 aCol; attribute vec4 aRnd; attribute float aBirth;
  uniform float uTime, uPx;
  varying vec3 vCol; varying float vA;
  void main(){
    float p = clamp((uTime - aBirth - aRnd.x*0.4)/1.1, 0.0, 1.0);
    float e = 1.0 - pow(1.0-p, 3.0);
    vec3 scat = (vec3(aRnd.y, aRnd.z, aRnd.w) - 0.5)*vec3(2.2, 1.0, 2.2) + vec3(0.0, 1.2, 0.0);
    vec3 pos = position + scat*(1.0-e);
    vec4 wp = modelMatrix*vec4(pos, 1.0);
    vec3 Ld = normalize(vec3(-0.45, 0.78, 0.55));
    float lam = max(dot(aNorm, Ld), 0.0);
    float topTreeGlow = max(aNorm.y, 0.0) * 0.22;
    float boxAO = 0.52 + 0.48 * smoothstep(0.0, 0.42, position.y);
    float glit = step(0.94, aRnd.x) * (0.65 + 0.35*sin(uTime*0.8 + aRnd.y*40.0));
    vCol = (aCol*(0.36 + 0.74*lam + topTreeGlow) + aCol*glit*0.65) * boxAO;
    vA = 1.0;
    vec4 mv = viewMatrix*wp;
    gl_Position = projectionMatrix*mv;
    float sz = (0.036 + 0.008*aRnd.w) * smoothstep(0.0, 0.2, p);
    gl_PointSize = p > 0.0 ? sz*uPx/(-mv.z) : 0.0;
    if(p <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0);
  }`;

  // 地面接触阴影层（NormalBlending：树底与 18 个礼盒底座的柔和环境光遮蔽暗影）
  S.shadowFrag = `
  varying vec2 vP;
  uniform vec4 uBoxes[18];
  uniform float uTime, uTreeA, uGiftT0;
  void main(){
    float dTree = length(vP);
    float treeAO = exp(-dTree*dTree*0.18) * 0.68 * uTreeA;
    float boxAO = 0.0;
    for(int i=0; i<18; i++){
      vec4 b = uBoxes[i];
      float tb = uGiftT0 + float(i)*0.085;
      float appear = smoothstep(tb, tb + 1.05, uTime);
      float dd = length(vP - b.xy) / max(b.z, 0.25);
      boxAO = max(boxAO, exp(-dd*dd*1.9) * 0.86 * appear);
    }
    float alpha = clamp(max(treeAO, boxAO), 0.0, 0.85);
    gl_FragColor = vec4(0.004, 0.007, 0.018, alpha);
  }`;

  // 地面发光池 + 礼盒周围漫反射微光 + 皇家金色天体星盘魔法阵与开场冲击波
  S.poolVert = `
  varying vec2 vP;
  void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
  S.poolFrag = `
  varying vec2 vP; uniform vec3 uCol; uniform float uA; uniform float uTime; uniform float uPortalR; uniform float uPortalA; uniform float uAstrolabeA;
  uniform vec4 uBoxes[18]; uniform vec3 uBoxCols[18]; uniform float uGiftT0;
  void main(){
    float d = length(vP);
    float g = exp(-d*d*0.09)*0.34 + exp(-d*d*0.75)*0.22;
    vec3 c = uCol*g*uA;
    for(int i=0; i<18; i++){
      vec4 b = uBoxes[i];
      float tb = uGiftT0 + float(i)*0.085;
      float appear = smoothstep(tb + 0.3, tb + 1.3, uTime);
      float dd = length(vP - b.xy) / max(b.z*1.7, 0.4);
      float ring = exp(-dd*dd*1.35) * smoothstep(0.25, 0.85, dd) * 0.14 * appear;
      c += uBoxCols[i] * ring;
    }
    float portalRing1 = exp(-pow((d-uPortalR)/0.085, 2.0)) * uPortalA;
    float portalRing2 = exp(-pow((d-uPortalR*0.68)/0.060, 2.0)) * uPortalA * 0.78;
    float portalRing3 = exp(-pow((d-uPortalR*0.42)/0.045, 2.0)) * uPortalA * 0.58;
    float impactFlash = exp(-d*d*0.38) * uPortalA * 0.45;
    c += mix(vec3(0.65,0.88,1.0), uCol*2.1 + vec3(0.42), 0.45) * (portalRing1 * 0.72 + portalRing3 * 0.52);
    c += vec3(1.0, 0.88, 0.56) * (portalRing2 * 0.70 + impactFlash);
    if(uAstrolabeA > 0.005){
      float reveal = smoothstep(d - 0.40, d + 0.50, max(1.0, uPortalR * 0.96)) * smoothstep(0.12, 0.45, d);
      float a0 = d > 0.01 ? atan(vP.y, vP.x) : 0.0;
      float ang1 = a0 + uTime * 0.26;
      float ang2 = a0 - uTime * 0.38;
      // 最外日晷星象环 (r=6.20 & 5.75 + 36刻度 + 12星钻节点)
      float outerTrack = exp(-pow((d - 6.20) / 0.068, 2.0)) * 1.05 + exp(-pow((d - 5.75) / 0.048, 2.0)) * 0.90;
      float ticks36 = pow(max(0.0, cos(ang1 * 18.0)), 22.0) * smoothstep(5.55, 5.78, d) * smoothstep(6.35, 6.18, d) * 0.95;
      float nodes12 = pow(max(0.0, cos(ang1 * 6.0)), 28.0) * exp(-pow((d - 5.98) / 0.12, 2.0)) * 1.25;
      // 中层交错双六芒星（十二角玫瑰花窗光阵 + r=4.05 基准环）
      float starR1 = 4.05 + 0.46 * cos(ang2 * 6.0);
      float starR2 = 4.05 + 0.46 * cos(ang1 * 6.0 + 0.5236);
      float hexStar = exp(-pow((d - starR1) / 0.056, 2.0)) * 0.95 + exp(-pow((d - starR2) / 0.052, 2.0)) * 0.82 + exp(-pow((d - 4.05) / 0.042, 2.0)) * 0.68;
      // 内层黄金罗盘核 (r=2.15 + 12道辐射星芒射线 + 核心金辉)
      float innerCompass = exp(-pow((d - 2.15) / 0.052, 2.0)) * 0.92;
      float spokes12 = pow(max(0.0, cos(ang1 * 6.0)), 34.0) * smoothstep(1.65, 2.15, d) * smoothstep(5.85, 5.15, d) * 0.68;
      float coreSun = exp(-d * d * 0.65) * 0.36;
      float astroLum = (outerTrack * 0.82 + ticks36 + nodes12 + hexStar * 0.78 + innerCompass + spokes12) * uAstrolabeA * reveal + coreSun * uAstrolabeA;
      vec3 goldCol = vec3(1.0, 0.86, 0.52);
      vec3 starCol = mix(vec3(0.70, 0.92, 1.0), uCol * 2.2 + vec3(0.32), 0.45);
      c += mix(goldCol, starCol, 0.22 + 0.22 * sin(ang1 * 3.0)) * astroLum * 1.38;
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

  // ---------------- V21 泛光与保色 ACES Filmic 色调映射后期 ----------------
  S.prefilterFrag = `
  varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh;
  vec3 safeCol(vec3 v){
    if(!(v.r >= 0.0 && v.r < 60000.0)) v.r = 0.0;
    if(!(v.g >= 0.0 && v.g < 60000.0)) v.g = 0.0;
    if(!(v.b >= 0.0 && v.b < 60000.0)) v.b = 0.0;
    return min(v, vec3(20.0));
  }
  vec3 tap(vec2 o){ return safeCol(texture2D(tSrc, vUv + o*uTexel).rgb); }
  void main(){
    vec3 c = tap(vec2(-1,-1))*0.25 + tap(vec2(1,-1))*0.25 + tap(vec2(-1,1))*0.25 + tap(vec2(1,1))*0.25;
    float br = max(max(c.r, c.g), c.b);
    float knee = 0.45;
    float soft = clamp(br - uThresh + knee, 0.0, 2.0*knee); soft = soft*soft/(4.0*knee+1e-4);
    float w = max(soft, br - uThresh)/max(br, 1e-4);
    gl_FragColor = vec4(c*w, 1.0);
  }`;
  S.downFrag = `
  varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
  vec3 T(float x, float y){ return texture2D(tSrc, vUv + vec2(x,y)*uTexel).rgb; }
  void main(){
    vec3 a=T(-2.,2.), b=T(0.,2.), c=T(2.,2.), d=T(-2.,0.), e=T(0.,0.), f=T(2.,0.), g=T(-2.,-2.), h=T(0.,-2.), i=T(2.,-2.);
    vec3 j=T(-1.,1.), k=T(1.,1.), l=T(-1.,-1.), m=T(1.,-1.);
    vec3 o = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
    gl_FragColor = vec4(o, 1.0);
  }`;
  S.upFrag = `
  varying vec2 vUv; uniform sampler2D tLow; uniform sampler2D tHigh; uniform vec2 uTexel; uniform float uRadius;
  vec3 T(float x, float y){ return texture2D(tLow, vUv + vec2(x,y)*uTexel*uRadius).rgb; }
  void main(){
    vec3 s = T(0.,0.)*4.0 + (T(-1.,0.)+T(1.,0.)+T(0.,1.)+T(0.,-1.))*2.0 + T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.);
    gl_FragColor = vec4(texture2D(tHigh, vUv).rgb + s/16.0, 1.0);
  }`;
  S.compositeFrag = `
  varying vec2 vUv; uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uBloom; uniform float uTime; uniform vec2 uRes;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  vec3 safeFin(vec3 v){
    if(!(v.r >= 0.0 && v.r < 60000.0)) v.r = 0.0;
    if(!(v.g >= 0.0 && v.g < 60000.0)) v.g = 0.0;
    if(!(v.b >= 0.0 && v.b < 60000.0)) v.b = 0.0;
    return min(v, vec3(32.0));
  }
  vec3 acesFilm(vec3 x){
    return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0);
  }
  void main(){
    vec3 sCol = safeFin(texture2D(tScene, vUv).rgb);
    vec3 bCol = safeFin(texture2D(tBloom, vUv).rgb);
    vec3 raw = sCol + bCol * uBloom;
    vec3 c = acesFilm(raw * 1.08);
    vec2 vc = vUv - 0.5;
    c *= 1.0 - dot(vc, vc) * 0.18;
    c += (h(vUv*uRes + floor(uTime*30.0)*1.7)-0.5)*0.006;
    gl_FragColor = vec4(c, 1.0);
  }`;

  window.SHADERS = S;
})();
