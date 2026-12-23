/* ============================================================================
   PrintWell — живая 3D-коробка (WebGL2, без библиотек).
   Лист → печать → фольга, тиснение, лак → вырубка → сборка коробки.

   PWBox(canvas, {small, mode}) → { ready, draw(f), show(kind, light, turn), resize(focus) }
     draw(f)            — положение истории, f от 0 до 119 (дробное: движение непрерывное)
     show(kind, l, t)   — готовая коробка крупно: вид отделки, свет -1…1, поворот -1…1
   Размеры в сантиметрах: лицо 12×17, глубина 5, картон 0,5 мм.
   ============================================================================ */
(function () {
  'use strict';

  var W = 12, H = 17, D = 5, T = 0.05, BZ = 0.12;
  var DL = D - 0.07, LID = D - 0.08, XR = W, XB = W + D;

  /* ---------- шейдеры ---------- */
  var VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aU; // aU: x,y развёртки, z — материал
  uniform mat4 uV; uniform vec4 uProj; uniform vec2 uClip; uniform vec3 uOff; uniform float uMir;
  out vec3 vP; out vec3 vN; out vec3 vU;
  void main(){
    vec3 p=aP+uOff, n=aN;
    vP=p; vN=n; vU=aU;
    if(uMir>.5) p.z=-2.*${(T + 0.01).toFixed(3)}-p.z;
    vec4 c=uV*vec4(p,1.);
    gl_Position=vec4(uProj.x*c.x-uProj.z*c.z, uProj.y*c.y-uProj.w*c.z, uClip.x*c.z+uClip.y, -c.z);
  }`;
  var FS = `#version 300 es
  precision highp float; precision highp sampler2D;
  in vec3 vP; in vec3 vN; in vec3 vU; out vec4 o;
  uniform vec3 uEye; uniform vec3 uLC[4], uLX[4], uLY[4], uLE[4];      // софтбоксы: центр, полуоси, яркость
  uniform sampler2D tFoil,tUv,tEmb,tNoise,tSh; uniform mat4 uSh; uniform float uShR; uniform int uTaps;
  uniform vec4 uInk; uniform vec3 uFin;                                  // насколько лёг каждый слой
  uniform float uMir,uClosed,uFade,uPool; uniform vec2 uTexel,uRes; uniform vec4 uEdge; // uEdge — края холста: слева от…до, снизу, справа

  float cdf(float x){return .5+.5*x/sqrt(1.+x*x);}
  // отражение софтбокса: луч попадает в прямоугольник, край размыт по шероховатости
  float boxSpec(int i,vec3 P,vec3 R,float rough){
    vec3 c=uLC[i]-P; float hx=length(uLX[i]),hy=length(uLY[i]); vec3 X=uLX[i]/hx,Y=uLY[i]/hy,n=cross(X,Y);
    float d=dot(R,n); float t=dot(c,n)/(abs(d)<1e-4?1e-4:d); if(t<=0.)return 0.;
    vec3 q=R*t-c; float s=max(t*rough*rough*1.7,.35), a=dot(q,X),b=dot(q,Y);
    float v=(cdf((a+hx)/s)-cdf((a-hx)/s))*(cdf((b+hy)/s)-cdf((b-hy)/s));
    return v*(1.-.38*clamp((a*a)/(hx*hx)+(b*b)/(hy*hy),0.,1.));
  }
  float boxDiff(int i,vec3 P,vec3 N){
    vec3 c=uLC[i]-P; float d2=dot(c,c); vec3 L=c/sqrt(d2); vec3 n=normalize(cross(uLX[i],uLY[i]));
    float A=4.*length(uLX[i])*length(uLY[i]);
    return max(dot(N,L)*.92+.08,0.)*abs(dot(n,L))*A/(3.1416*d2+A);
  }
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  float shadow(vec3 P,vec3 N){
    vec4 s=uSh*vec4(P+N*.06,1.); vec3 q=s.xyz*.5+.5;
    if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 1.;
    float r0=ign(gl_FragCoord.xy)*6.2832, bl=0.,bn=0.;
    for(int i=0;i<8;i++){float a=r0+float(i)*2.4,r=sqrt((float(i)+.5)/8.)*uShR*3.2; float z=texture(tSh,q.xy+r*vec2(cos(a),sin(a))).r; if(z<q.z-.0012){bl+=z;bn++;}}
    if(bn<.5) return 1.;
    float pen=clamp((q.z-bl/bn)*9.,.12,1.)*uShR*3.2, v=0.; int n=uTaps;
    for(int i=0;i<n;i++){float a=r0+float(i)*2.4,r=sqrt((float(i)+.5)/float(n))*pen; v+=step(q.z-.0012,texture(tSh,q.xy+r*vec2(cos(a),sin(a))).r);}
    return v/float(n);
  }
  vec3 env(vec3 R){ return mix(vec3(.010,.011,.016),vec3(.060,.064,.080),smoothstep(-.4,.9,R.z)); }
  // вблизи край маски делаем резким, издалека оставляем как есть, чтобы тонкие линии не рвались
  float crisp(float a,float px){float w=clamp(fwidth(a)*.75,.03,.5); return mix(smoothstep(.5-w,.5+w,a),min(a*1.35,1.),smoothstep(.55,1.3,px));}
  float rect(vec2 p,vec4 r){vec2 w=fwidth(p)*.6+1e-4,a=smoothstep(r.xy-w,r.xy+w,p)*(1.-smoothstep(r.zw-w,r.zw+w,p)); return a.x*a.y;}
  float wipe(float k,float x){return clamp((k*1.1-x)*16.,0.,1.);}
  vec3 tone(vec3 c){ c*=1.05; float m=max(c.r,max(c.g,c.b)); c=mix(c,vec3(m),smoothstep(1.,7.,m)*.55);
    c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }

  void put(vec4 c){ vec2 s=gl_FragCoord.xy/uRes; o=c*smoothstep(uEdge.x,uEdge.y,s.x)*smoothstep(0.,uEdge.z,s.y)*smoothstep(0.,uEdge.w,1.-s.x); }
  void main(){
    vec3 N=normalize(vN), P=vP, V=normalize(uEye-P); int m=int(vU.z+.5); vec2 u=vU.xy;
    if(uMir>.5){ V=normalize(vec3(uEye.xy,-uEye.z)-P); }
    if(m!=3&&dot(N,V)<0.) N=-N;
    vec3 alb=vec3(.74,.71,.65),f0=vec3(.035); float ro=.62,met=0.,coat=0.,ao=1.; vec3 Nc=N;
    if(m==0){
      float x=(u.x+9.5)/41.5; vec2 t=(u-vec2(-6.7,-6.7))/vec2(36.,30.4);
      // касательные к картону: из производных, чтобы рельеф гнулся вместе с листом
      vec3 px=dFdx(P),py=dFdy(P); vec2 ux=dFdx(u),uy=dFdy(u); float det=ux.x*uy.y-ux.y*uy.x; det=abs(det)<1e-12?1e-12:det;
      vec3 Tx=normalize((px*uy.y-py*ux.y)/det),Ty=normalize((py*ux.x-px*uy.x)/det);
      float px1=max(length(fwidth(t)/uTexel)*.6,0.); float in1=step(0.,t.x)*step(t.x,1.)*step(0.,t.y)*step(t.y,1.);
      float foil=crisp(texture(tFoil,t).r,px1)*wipe(uFin.x,x)*in1, uvr=texture(tUv,t).r*in1, uvm=crisp(uvr,px1)*wipe(uFin.z,x);
      // плашка с выворотками, шкала и метки на полях
      float area=rect(u,vec4(-6.85,-7.35,29.85,24.35));
      float ko=rect(u,vec4(19.4,9.2,26.4,9.33))+rect(u,vec4(19.4,8.65,25.6,8.78))+rect(u,vec4(19.4,8.1,26.2,8.23))+rect(u,vec4(19.4,7.55,23.4,7.68))+rect(u,vec4(19.4,2.,23.,3.9));
      area*=1.-min(ko,1.);
      vec4 bar=vec4(0.); if(u.y<-8.7&&u.y>-9.5&&u.x>14.&&u.x<27.){ float k=(u.x-14.2)/.62,c=floor(k); float b=rect(u,vec4(14.2+c*.62,-9.35,14.76+c*.62,-8.85)); int q=int(mod(c,4.)); if(c<20.&&c>=0.) bar[q]=b; }
      vec2 rg=min(abs(u-vec2(-8.6,8.5)),abs(u-vec2(-8.6,8.5))); float reg=0.; vec2 cs[4]=vec2[4](vec2(-8.6,8.5),vec2(31.1,8.5),vec2(11.25,26.1),vec2(11.25,-9.1)); float w=max(fwidth(u.x),fwidth(u.y));
      for(int i=0;i<4;i++){vec2 d=u-cs[i];float r=abs(length(d)-.32);float cr=min(max(abs(d.x),abs(d.y)-.55),max(abs(d.y),abs(d.x)-.55));reg=max(reg,1.-smoothstep(.018,.018+w,min(r,cr)));}
      vec4 pl=vec4(area)*vec4(.98,.91,.157,.47)+bar+reg; pl=min(pl,1.);
      pl*=vec4(wipe(uInk.x,x),wipe(uInk.y,x),wipe(uInk.z,x),wipe(uInk.w,x));
      alb=vec3(.83,.81,.76); alb*=mix(vec3(1.),vec3(.012,.30,.62),pl.x); alb*=mix(vec3(1.),vec3(.95,.17,.30),pl.y*area); alb*=mix(vec3(1.),vec3(.62,.012,.16),pl.y*(1.-area));
      alb*=mix(vec3(1.),vec3(.90,.68,.015),pl.z); alb*=mix(vec3(1.),vec3(.018,.018,.022),pl.w);
      float ink=max(pl.x,max(pl.y,max(pl.z,pl.w))); ro=.6-.12*ink;
      // рельеф: волокно картона, тиснение, толщина лака
      vec2 g=(texture(tNoise,u*.42).rg-.5)*.16*(1.-.8*foil)*(1.-.5*ink);
      vec2 e=vec2(1./2048.,1./1730.)*1.5; float hx=texture(tEmb,t+vec2(e.x,0.)).r-texture(tEmb,t-vec2(e.x,0.)).r,hy=texture(tEmb,t+vec2(0.,e.y)).r-texture(tEmb,t-vec2(0.,e.y)).r;
      g-=vec2(hx,hy)*1.55*uFin.y*in1;
      N=normalize(N+Tx*g.x+Ty*g.y); Nc=N;
      vec2 k=uTexel*1.2; float ux1=texture(tUv,t+vec2(k.x,0.)).r-texture(tUv,t-vec2(k.x,0.)).r,uy1=texture(tUv,t+vec2(0.,k.y)).r-texture(tUv,t-vec2(0.,k.y)).r;
      Nc=normalize(N-(Tx*ux1+Ty*uy1)*.12*uvm);
      coat=uvm*(1.-foil); met=foil; vec3 gold=vec3(.93,.62,.25); f0=mix(f0,gold,foil); ro=mix(ro,.24,foil); alb*=1.-foil;
      alb*=1.-.25*coat;
    } else if(m==1){ alb=vec3(.76,.735,.68); ao=mix(1.,.34,uClosed); ro=.75; vec2 g=(texture(tNoise,u*.42).rg-.5)*.12; N=normalize(N+vec3(g,0.)*.6);
    } else if(m==2){ alb=vec3(.72,.68,.60); ro=.8; ao=.85;
    } else if(m==4){ alb=vec3(.42,.44,.47); met=.72; f0=vec3(.80,.82,.86); ro=.3; Nc=N;
    } else if(m==5){ alb=vec3(.42,.30,.15); met=.72; f0=vec3(.78,.60,.32); ro=.36; }
    else { alb=vec3(.0062,.0072,.0150); ro=.52; f0=vec3(.03); }

    if(m==0){ vec3 dn=fwidth(N); ro=sqrt(ro*ro+min(dot(dn,dn)*.35,.12)); }   // сглаживание бликов
    float sh=uMir>.5?1.:shadow(P,normalize(vN)*(dot(vN,V)<0.&&m!=3?-1.:1.));
    vec3 R=reflect(-V,N),Rc=reflect(-V,Nc),dif=vec3(0.),spc=vec3(0.),ct=vec3(0.);
    for(int i=0;i<4;i++){ float s=i==0?sh:mix(sh,1.,.62);
      dif+=uLE[i]*boxDiff(i,P,N)*s; spc+=uLE[i]*boxSpec(i,P,R,ro)*mix(s,1.,.35*met); if(coat>.01) ct+=uLE[i]*boxSpec(i,P,Rc,.13); }
    float nv=max(dot(N,V),0.); vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);
    float Fc=.05+.95*pow(1.-max(dot(Nc,V),0.),5.);
    dif+=vec3(.062,.066,.080)*(.6+.4*N.z);
    vec3 c=alb*dif*ao*(1.-met)+(spc*mix(.8,1.,met)+env(R)*mix(1.,2.4,met))*F*ao;
    c=c*(1.-coat*Fc)+coat*Fc*(ct*1.25+env(Rc)*2.);
    if(m==3){ // стол: только добавляет свет к фону страницы и гасит его в тени
      float r=length(P.xy-vec2(8.,5.)); float fa=uFade*(1.-smoothstep(14.*uPool,62.*uPool,r)); vec3 t=tone(c*1.15)*fa; put(vec4(t,(1.-sh)*.55*fa)); return; }
    if(uMir>.5){ float k=.16*uFade*exp(-max(P.z,0.)*.22); put(vec4(tone(c)*k,k)); return; }
    put(vec4(tone(c),1.));
  }`;
  var VD = `#version 300 es
  layout(location=0) in vec3 aP; uniform mat4 uSh; uniform vec3 uOff; void main(){gl_Position=uSh*vec4(aP+uOff,1.);}`;
  var FD = `#version 300 es
  precision mediump float; void main(){}`;

  /* ---------- математика ---------- */
  function cl(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function lin(f, a, b) { return cl((f - a) / (b - a)); }
  function ez(f, a, b) { var t = lin(f, a, b); return t * t * t * (t * (6 * t - 15) + 10); } // без рывка в начале и в конце
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function view(eye, at) {
    var z = norm(sub(eye, at)), x = norm(cross(Math.abs(z[2]) > 0.999 ? [0, 1, 0] : [0, 0, 1], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  }
  // плавная кривая через ключевые точки (монотонная, без перелётов)
  function curve(ts, vs, open) { // open — не останавливаться на концах
    var n = ts.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i]);
    m[0] = open ? d[0] : 0; m[n - 1] = open ? d[n - 2] : 0;
    for (i = 1; i < n - 1; i++) {
      var h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i];
      m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    return function (t) {
      if (t <= ts[0]) return vs[0]; if (t >= ts[n - 1]) return vs[n - 1];
      var k = 0; while (t > ts[k + 1]) k++;
      var h = ts[k + 1] - ts[k], s = (t - ts[k]) / h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * vs[k] + (s3 - 2 * s2 + s) * h * m[k] + (3 * s2 - 2 * s3) * vs[k + 1] + (s3 - s2) * h * m[k + 1];
    };
  }
  // кадр: камера xyz, цель xyz, фокусное расстояние
  var KEYS = [[0, 11, -40, 46, 11, 7.6, 0, 42], [36, 13, -36, 47, 11, 7.8, 0, 43], [46, 15.5, -9, 15.5, 6.2, 8.8, 0, 52], [60, -1.5, -7, 14.5, 6, 8.6, 0, 52],
    [70, 6, -39, 44, 11, 7.6, 0, 42], [84, 9, -42, 42, 10, 7.6, 3, 42], [98, 8, -52, 27, 7.5, 4, 7.5, 54], [109, 8, -55, 17, 7.4, 3, 8, 60], [119, 8, -55, 13.5, 7.4, 3, 8, 62]];
  var CAM = [1, 2, 3, 4, 5, 6, 7].map(function (c) { return curve(KEYS.map(function (k) { return k[0]; }), KEYS.map(function (k) { return k[c]; })); });

  /* ---------- сгибы ---------- */
  // q — точки (x,y,w), f — исходная развёртка; линия сгиба: ось ax, координата c, сторона s, угол th
  function bend(q, i, fx, c, s, th, ax) {
    if (th < 1e-5) return;
    var uf = s * (fx - c); if (uf <= 0) return;
    var u = s * (q[i + ax] - c), w = q[i + 2], R = BZ / th;
    if (uf <= BZ) { var ph = th * uf / BZ; q[i + ax] = c + s * (R + w) * Math.sin(ph); q[i + 2] = -R + (R + w) * Math.cos(ph); return; }
    var sn = Math.sin(th), cs = Math.cos(th);
    q[i + ax] = c + s * (R * sn + (u - BZ) * cs + w * sn); q[i + 2] = -R + R * cs - (u - BZ) * sn + w * cs;
  }
  function fold(flat, q, a) {
    var h = Math.PI / 2;
    for (var j = 0, i = 0; j < flat.length; j += 2, i += 3) {
      var x = flat[j], y = flat[j + 1];
      for (var k = 0; k < 2; k++) {
        var s = k ? -1 : 1, e = k ? 'b' : 't', Y = k ? 0 : H;
        if (x > XB + 0.05) { if (s * (y - Y) > 0) { bend(q, i, y, Y + s * LID, s, a['tuck_' + e] * h, 1); bend(q, i, y, Y, s, a['lid_' + e] * h, 1); } }
        else if (((x > -DL + 0.11 && x < -0.11) || (x > XR + 0.11 && x < XB - 0.11)) && s * (y - Y) > -0.11) bend(q, i, y, Y - s * 0.1, s, a['dust_' + e] * h, 1);
      }
      if (x < -DL) bend(q, i, x, -DL, -1, a.glue * h, 0);
      if (x < 0) bend(q, i, x, 0, -1, a.left * h, 0);
      if (x > XB) bend(q, i, x, XB, 1, a.back * h, 0);
      if (x > XR) bend(q, i, x, XR, 1, a.right * h, 0);
    }
  }

  /* ---------- узор выборочного лака: рисуем сами, поэтому он всегда резкий ---------- */
  function varnish(size) {
    var c = document.createElement('canvas'); c.width = size; c.height = Math.round(size * 30.4 / 36);
    var g = c.getContext('2d'), k = size / 36, r = 1.5;
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(k, 0, 0, k, 6.7 * k, 23.7 * k);
    g.beginPath(); g.rect(-6.2, -23.5, 35.4, 30); g.clip();
    g.strokeStyle = '#fff'; g.lineWidth = 0.075;
    var no = [[1.2, W - 1.2, 4.4, 12.9], [2.4, W - 2.4, 1.2, 4.6], [-D + 0.3, -0.3, 5.6, 10.2], [W + 0.3, W + D - 0.3, 5.6, 10.2], [W + D + 1, 2 * W + D - 1, 0.2, 9.6], [W + D + 3, 2 * W + D - 3, H + 0.6, H + D - 1]];
    for (var j = -8; j < 40; j++) for (var i = -8; i < 26; i++) {
      var x = i * r * 2 + (j & 1 ? r : 0), y = j * r * 0.5 - 7; if (y > 26) continue;
      if (no.some(function (n) { return x > n[0] && x < n[1] && y > n[2] && y < n[3]; })) continue;
      [1, 0.76, 0.52, 0.28].forEach(function (q) { g.beginPath(); g.arc(x, -y, r * q, 0, 7); g.fill(); g.stroke(); });
    }
    g.fillRect(1.35, -13.1, W - 2.7, 7.2); g.strokeRect(1.35, -13.1, W - 2.7, 7.2); g.fillRect(3, -4.6, 6, 2.1); g.fillRect(-D + 0.6, -10, D - 1.2, 3); g.fillRect(W + 0.6, -10, D - 1.2, 3);
    g.fillRect(W + D + 3.8, -H - D / 2 - 1.2, 4.4, 2.4); g.fillRect(W + D + 1.6, -10, 9, 9);
    return c;
  }
  // волокно картона: бесшовная карта наклонов
  function paper() {
    var n = 256, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), s = 7, i, x, y;
    function rnd() { s = (s + 0x6D2B79F5) | 0; var q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }
    for (i = 0; i < 5200; i++) { // короткие волокна
      var a = rnd() * 6.283, l = 5 + rnd() * 14, px = rnd() * n, py = rnd() * n, v = rnd() - 0.5;
      for (var t = 0; t < l; t++) h[(((py + Math.sin(a) * t) | 0) & 255) * n + (((px + Math.cos(a) * t) | 0) & 255)] += v;
    }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      i = (y * n + x) * 4; var at = function (dx, dy) { return h[((y + dy) & 255) * n + ((x + dx) & 255)]; };
      d[i] = Math.max(0, Math.min(255, 128 + 60 * (at(1, 0) - at(-1, 0)))); d[i + 1] = Math.max(0, Math.min(255, 128 + 60 * (at(0, 1) - at(0, -1)))); d[i + 3] = 255;
    }
    return d;
  }

  function PWBox(canvas, opt) {
    var gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
    if (!gl || !window.PW_MESH) return null;
    var small = opt.small, M = window.PW_MESH;

    function prog(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(h)); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); }
      return { p: p, u: u };
    }
    var main = prog(VS, FS), deep = prog(VD, FD);
    if (!main || !deep) return null;

    /* сетки: 9 чисел на вершину — точка, нормаль, развёртка + материал */
    function mesh(data, idx, dyn) {
      var o = { vao: gl.createVertexArray(), n: idx.length, buf: gl.createBuffer(), data: data };
      gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      for (var i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null); return o;
    }
    function card(m) { // лист картона: лицо, изнанка, торцы
      var n = m.v.length / 2, e = m.s.length / 2, d = new Float32Array((2 * n + 4 * e) * 9), ix = [], i, k;
      for (i = 0; i < n; i++) for (k = 0; k < 2; k++) { var o = (i + k * n) * 9; d[o + 6] = m.v[i * 2]; d[o + 7] = m.v[i * 2 + 1]; d[o + 8] = k; }
      for (i = 0; i < m.t.length; i += 3) { ix.push(m.t[i], m.t[i + 1], m.t[i + 2], n + m.t[i], n + m.t[i + 2], n + m.t[i + 1]); }
      for (i = 0; i < e; i++) { for (k = 0; k < 4; k++) { var j = m.s[i * 2 + (k & 1)], q = (2 * n + i * 4 + k) * 9; d[q + 6] = m.v[j * 2]; d[q + 7] = m.v[j * 2 + 1]; d[q + 8] = 2; } var b = 2 * n + i * 4; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      return { mesh: mesh(d, ix, true), m: m, n: n, top: new Float64Array(n * 3), bot: new Float64Array(n * 3) };
    }
    function put(c) { // точки → вершины с нормалями
      var d = c.mesh.data, n = c.n, t = c.top, b = c.bot, i, k, o;
      for (i = 0; i < n; i++) {
        var i3 = i * 3, nx = (t[i3] - b[i3]) / T, ny = (t[i3 + 1] - b[i3 + 1]) / T, nz = (t[i3 + 2] - b[i3 + 2]) / T;
        o = i * 9; d[o] = t[i3]; d[o + 1] = t[i3 + 1]; d[o + 2] = t[i3 + 2]; d[o + 3] = nx; d[o + 4] = ny; d[o + 5] = nz;
        o = (i + n) * 9; d[o] = b[i3]; d[o + 1] = b[i3 + 1]; d[o + 2] = b[i3 + 2]; d[o + 3] = -nx; d[o + 4] = -ny; d[o + 5] = -nz;
      }
      var s = c.m.s;
      for (i = 0; i < s.length / 2; i++) {
        var A = s[i * 2] * 3, B = s[i * 2 + 1] * 3, N = norm(cross([t[B] - t[A], t[B + 1] - t[A + 1], t[B + 2] - t[A + 2]], [t[A] - b[A], t[A + 1] - b[A + 1], t[A + 2] - b[A + 2]]));
        for (k = 0; k < 4; k++) { var P = k & 2 ? b : t, J = k & 1 ? B : A; o = (2 * n + i * 4 + k) * 9; d[o] = P[J]; d[o + 1] = P[J + 1]; d[o + 2] = P[J + 2]; d[o + 3] = N[0]; d[o + 4] = N[1]; d[o + 5] = N[2]; }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, c.mesh.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    }
    function reset(c) { for (var i = 0; i < c.n; i++) { c.top[i * 3] = c.bot[i * 3] = c.m.v[i * 2]; c.top[i * 3 + 1] = c.bot[i * 3 + 1] = c.m.v[i * 2 + 1]; c.top[i * 3 + 2] = 0; c.bot[i * 3 + 2] = -T; } }
    var sheet = card({ v: [-9.5, -10, 32, -10, 32, 27, -9.5, 27], t: [0, 1, 2, 0, 2, 3], s: [0, 1, 1, 2, 2, 3, 3, 0] }), blank = card(M.blank), waste = card(M.waste); reset(waste); put(waste); reset(sheet); put(sheet);
    var die = (function () { // ножи штанцформы
      var d = [], ix = [];
      function rule(p, z0, h, closed, mat) {
        var n = p.length, th = 0.035, nn = [], i, m = closed ? n : n - 1;
        for (i = 0; i < m; i++) { var a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); nn.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); }
        for (i = 0; i < m; i++) {
          var A = p[i], B = p[(i + 1) % n], N = nn[i], pr = closed || i ? nn[(i + m - 1) % m] : N, nx = closed || i < m - 1 ? nn[(i + 1) % m] : N;
          var sm = function (q) { return q[0] * N[0] + q[1] * N[1] > 0.8 ? norm([q[0] + N[0], q[1] + N[1], 0]) : [N[0], N[1], 0]; }, na = sm(pr), nb = sm(nx);
          [1, -1].forEach(function (s) {
            var o = d.length / 9;
            [[A, na, z0], [B, nb, z0], [A, na, z0 + h], [B, nb, z0 + h]].forEach(function (v) { d.push(v[0][0] + v[1][0] * th * s, v[0][1] + v[1][1] * th * s, v[2], v[1][0] * s, v[1][1] * s, 0, v[0][0], v[0][1], mat); });
            ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
          });
          var o = d.length / 9;
          [[A, na, 1], [B, nb, 1], [A, na, -1], [B, nb, -1]].forEach(function (v) { d.push(v[0][0] + v[1][0] * th * v[2], v[0][1] + v[1][1] * th * v[2], z0 + h, 0, 0, 1, v[0][0], v[0][1], mat); });
          ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
        }
      }
      rule(M.outline, 0, 2.3, true, 4);
      [[-DL, 0.7, H - 0.7], [0, 0, H], [XR, 0, H], [XB, 0, H]].forEach(function (r) { rule([[r[0], r[1]], [r[0], r[2]]], 0.1, 2.2, false, 5); });
      [0, H].forEach(function (y) { [[-DL + 0.15, -0.15], [XR + 0.15, XB - 0.15], [XB + 0.15, XB + W]].forEach(function (r) { rule([[r[0], y], [r[1], y]], 0.1, 2.2, false, 5); }); });
      return mesh(new Float32Array(d), ix);
    })();
    var z = -T - 0.01, S = 130, table = mesh(new Float32Array([-S, -S, z, 0, 0, 1, 0, 0, 3, S, -S, z, 0, 0, 1, 0, 0, 3, -S, S, z, 0, 0, 1, 0, 0, 3, S, S, z, 0, 0, 1, 0, 0, 3]), [0, 1, 2, 1, 3, 2]);

    /* текстуры */
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    function tex(unit, src, w, h) {
      var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !w); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (!w) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, fine ? 8 : 4);
    }
    var fine = !small || (window.devicePixelRatio || 1) > 2.5; // чёткие маски — компьютерам и телефонам с плотным экраном
    var TS = !small ? 4096 : fine ? 3072 : 2048, SM = small ? 1024 : 2048;
    tex(3, paper(), 256, 256);
    // карта теней
    var smap = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, smap);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SM, SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, smap, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    function pic(name) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = PWBox.src(name); }); }
    var loaded = false;
    var ready = Promise.all([pic(fine ? 'foil' : 'foil-s'), pic('emb')]).then(function (r) {
      tex(0, r[0]); tex(1, varnish(TS)); tex(2, r[1]); loaded = true;
    });

    /* состояние кадра */
    var focus = { x: 0, y: 0, w: 1 }; // где на холсте стоит «кадр» 5:4: центр и ширина в долях холста
    function light(c, at, sx, sy, e) { var zz = norm(sub(at, c)), x = norm(cross(zz, [0, 0, 1])), y = cross(x, zz); return { c: c, x: x.map(function (v) { return v * sx / 2; }), y: y.map(function (v) { return v * sy / 2; }), e: e, d: zz }; }

    function render(s) {
      if (!loaded || gl.isContextLost()) return;
      put(blank);
      var u, cw = canvas.width, ch = canvas.height, K = s.lights[0];
      // тень от главного софтбокса
      var sv = view(K.c, [8, 5, 3]), R = 34, n = 5, fr = 130, sh = new Float32Array(16), i, j;
      var od = [1 / R, 1 / R, -2 / (fr - n), -(fr + n) / (fr - n)];
      for (i = 0; i < 4; i++) { sh[i * 4] = sv[i * 4] * od[0]; sh[i * 4 + 1] = sv[i * 4 + 1] * od[1]; sh[i * 4 + 2] = sv[i * 4 + 2] * od[2] + (i === 3 ? od[3] : 0); sh[i * 4 + 3] = i === 3 ? 1 : 0; }
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(deep.p); gl.uniformMatrix4fv(deep.u.uSh, false, sh);
      function all(q, noDie) {
        gl.uniform3fv(q.uOff, [0, 0, 0]);
        if (s.whole) go(sheet.mesh); else go(blank.mesh); // до вырубки это один целый лист
        if (s.waste && !s.whole) { gl.uniform3fv(q.uOff, s.waste); go(waste.mesh); }
        if (s.die !== null && !noDie) { gl.uniform3fv(q.uOff, [0, 0, s.die]); go(die); }
      }
      function go(m) { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
      gl.activeTexture(gl.TEXTURE5); all(deep.u);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(main.p); u = main.u;
      ['tFoil', 'tUv', 'tEmb', 'tNoise', 'tSh'].forEach(function (t, k) { gl.uniform1i(u[t], k); });
      gl.uniformMatrix4fv(u.uV, false, view(s.eye, s.at)); gl.uniform3fv(u.uEye, s.eye);
      var fx = 2 * s.lens / 36 * focus.w; gl.uniform4f(u.uProj, fx, fx * cw / ch, focus.x, focus.y);
      gl.uniform2f(u.uClip, -(400 + 2) / (400 - 2), -2 * 400 * 2 / (400 - 2));
      var a = { c: [], x: [], y: [], e: [] }; s.lights.forEach(function (l) { for (j in a) a[j].push.apply(a[j], l[j]); });
      gl.uniform3fv(u.uLC, a.c); gl.uniform3fv(u.uLX, a.x); gl.uniform3fv(u.uLY, a.y); gl.uniform3fv(u.uLE, a.e);
      gl.uniformMatrix4fv(u.uSh, false, sh); gl.uniform1f(u.uShR, 1.5 / (2 * R)); gl.uniform1i(u.uTaps, small ? 14 : 26);
      gl.uniform4fv(u.uInk, s.ink); gl.uniform3fv(u.uFin, s.fin); gl.uniform1f(u.uClosed, s.closed); gl.uniform1f(u.uFade, 1); gl.uniform1f(u.uPool, s.pool || 1); gl.uniform4fv(u.uEdge, s.edge); gl.uniform2f(u.uRes, cw, ch); gl.uniform2f(u.uTexel, 1 / TS, 1.184 / TS);
      if (s.stand > 0.02) { // мягкое отражение коробки в столе
        gl.uniform1f(u.uMir, 1); gl.uniform1f(u.uFade, s.stand); gl.uniform3fv(u.uOff, [0, 0, 0]); go(blank.mesh); gl.uniform1f(u.uFade, 1); gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      gl.uniform1f(u.uMir, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform3fv(u.uOff, [0, 0, 0]); go(table); gl.depthMask(true); gl.disable(gl.BLEND);
      all(u);
    }
    function stand(st, yaw, dx, dy, lift) { // ставим коробку на стол и поворачиваем
      var cs = Math.cos(st), sn = Math.sin(st), cy = Math.cos(yaw), sy = Math.sin(yaw), lo = 1e9, i, k, q;
      for (k = 0; k < 2; k++) { q = k ? blank.bot : blank.top;
        for (i = 0; i < q.length; i += 3) {
          var x = q[i] - W / 2, a = q[i + 1] - H / 2, w = q[i + 2], y = a * cs - w * sn - D / 2 * sn, zz = a * sn + w * cs;
          q[i] = x * cy - y * sy + W / 2 + dx; q[i + 1] = x * sy + y * cy + H / 2 + dy; q[i + 2] = zz; if (zz < lo) lo = zz;
        } }
      var up = Math.max(0, -T - lo) + lift;
      if (up) for (k = 0; k < 2; k++) { q = k ? blank.bot : blank.top; for (i = 2; i < q.length; i += 3) q[i] += up; }
      return up;
    }
    function mix(a, b, m) { return a + (b - a) * m; }

    function draw(f) {
      reset(blank);
      var a = { left: ez(f, 80, 91), glue: ez(f, 79, 88), right: ez(f, 82, 94), back: ez(f, 85, 98), dust_b: ez(f, 91, 97), lid_b: ez(f, 94, 102), tuck_b: ez(f, 92, 100), dust_t: ez(f, 98, 106), lid_t: ez(f, 102, 113), tuck_t: ez(f, 100, 111) };
      fold(M.blank.v, blank.top, a); fold(M.blank.v, blank.bot, a);
      var sd = ez(f, 87, 105), yaw = -0.576 * ez(f, 85, 110), dx = 1.5 * ez(f, 85, 109), dy = -3 * ez(f, 85, 109);
      stand(sd * Math.PI / 2, yaw, dx, dy, 3.5 * ez(f, 74, 83) * (1 - ez(f, 103, 113)));
      var k = CAM.map(function (c) { return c(f); }), m = ez(f, 79, 95);
      if (m > 0) { // камера держит в центре лицевую сторону коробки
        var y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, v = M.blank.v;
        for (var i = 0; i < blank.n; i++) if (v[i * 2] > -0.01 && v[i * 2] < W + 0.01 && v[i * 2 + 1] > -0.01 && v[i * 2 + 1] < H + 0.01) { var y = blank.top[i * 3 + 1], zz = blank.top[i * 3 + 2]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, zz); z1 = Math.max(z1, zz); }
        k[3] = mix(k[3], W / 2 + dx + 0.9, m); k[4] = mix(k[4], (y0 + y1) / 2 + 1, m); k[5] = mix(k[5], (z0 + z1) / 2 + 0.2, m);
      }
      if (small) k[6] *= 1 + 0.22 * ez(f, 88, 112); // на телефоне готовую коробку показываем крупнее
      var kx = -38 + 30 * ez(f, 41, 60) - 30 * ez(f, 60, 73) + 14 * ez(f, 103, 119), g = ez(f, 82, 106);
      var de = 30 * (1 - ez(f, 60, 69)) + 26 * ez(f, 71, 79);
      // крупный план уходит под текст слева — там он плавно гаснет
      var near = ez(f, 36, 46) * (1 - ez(f, 69, 78)), full = small || !focus.x;
      render({
        edge: full ? [-0.02, -0.01, 0.001, 0.001] : [mix(0.24, 0.34, near), mix(0.35, 0.47, near), 0.12, 0.001],
        eye: [k[0], k[1], k[2]], at: [k[3], k[4], k[5]], lens: k[6],
        lights: [light([kx, -22, 52], [6, 6, 0], 34, 34, [5.6 * (1 - 0.42 * g), 5.3 * (1 - 0.42 * g), 4.9 * (1 - 0.42 * g)]), light([18, 58, 44], [6, 6, 4], 60, 16, [2.6, 2.75, 3]), light([-46, -20, 17], [7, 4, 8], 26, 40, [4.6 * g, 4.3 * g, 3.8 * g]), light([62, 2, 26], [8, 6, 6], 12, 44, [4.4, 3.8, 3.0])],
        ink: [lin(f, 6, 13), lin(f, 13.5, 20.5), lin(f, 21, 28), lin(f, 28.5, 35.5)], fin: [lin(f, 38, 45.5), ez(f, 45, 51), lin(f, 50, 57.5)],
        waste: f < 88 ? [-74 * Math.pow(ez(f, 75, 88), 1.2), -6 * ez(f, 75, 88), 0] : null, die: f > 60 && f < 79 ? de : null, whole: f < 68, closed: ez(f, 82, 100), stand: ez(f, 100, 112)
      });
    }
    function show(kind, l, turn) {
      reset(blank); var a = {}; ['left', 'glue', 'right', 'back', 'dust_b', 'lid_b', 'tuck_b', 'dust_t', 'lid_t', 'tuck_t'].forEach(function (n) { a[n] = 1; });
      fold(M.blank.v, blank.top, a); fold(M.blank.v, blank.bot, a);
      stand(Math.PI / 2, -0.30 + turn * 0.34, 0, 0, 0);
      var on = function (n) { return kind === n || kind === 'all' ? 1 : 0; };
      render({
        eye: [6, -42, 14], at: [6.4, 8, 8.3], lens: 74,
        lights: [light([6 + 46 * l, -40, 30], [6, 7, 9], 20, 26, [6.2, 5.9, 5.4]), light([18, 58, 44], [6, 6, 4], 60, 16, [2.4, 2.6, 3]), light([6 + 60 * l - 34, -24, 12], [6, 6, 9], 12, 44, [4.6, 4.3, 3.8]), light([6 + 60 * l + 40, -16, 16], [6, 6, 9], 9, 44, [4.4, 3.8, 3.0])],
        ink: [1, 1, 1, 1], fin: [on('foil'), on('emb'), on('uv')], waste: null, die: null, closed: 1, stand: 1, pool: 0.24, edge: [-0.01, 0.1, 0.12, 0.1]
      });
    }
    return { gl: gl, ready: ready, draw: draw, show: show, setFocus: function (x, y, w) { focus = { x: x, y: y, w: w }; } };
  }
  PWBox.curve = curve;
  PWBox.src = function (n) { return './img/box3d/' + n + '.webp'; };
  window.PWBox = PWBox;
})();
