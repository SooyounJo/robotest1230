// ───────── 포스트잇용 빔 그림 ─────────
// read: 빛이 포스트잇을 왼쪽에서 오른쪽으로 읽고 지나가면, 지나간 자리에서 망점이 피어나 일렁인다
// 글씨는 포스트잇 옆 여백에 둔다 (T로 위쪽 여백으로 옮길 수 있다)
// 검은색은 빛이 없는 곳이다. 빛은 물결치는 둥근 덩어리 안에서만 살아서 네모난 끝이 보이지 않는다
// 길이 단위는 화면 높이(1 = 화면 세로)

export const LOOKS = ["read"];
const ASPECT = 16 / 9;
const NOTE = 0.86;

export const defaultPlace = () => ({ x: 0.55, y: 0.5, size: NOTE, text: "right", sat: 0.58, dot: 1, sheen: 1 });

const KEY = (room, look) => `beam-look:${room || "-"}:${look}`;
export function loadPlace(room, look) {
  const d = defaultPlace(look);
  try {
    const v = JSON.parse(localStorage.getItem(KEY(room, look)) || "null");
    if (v && [v.x, v.y, v.size].every(Number.isFinite)) return { ...d, ...v };
  } catch { /* 저장값이 없으면 기본 자리 */ }
  return d;
}
export function savePlace(room, look, p) {
  try { localStorage.setItem(KEY(room, look), JSON.stringify(p)); } catch { /* 저장 못 해도 그린다 */ }
}

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
uniform vec2 uRes; uniform float uT, uSettle, uAlpha; uniform vec3 uNote; uniform vec4 uTxt; uniform float uTxtOn; uniform vec3 uTune; // 채도, 점 크기, 윤기
// 프로젝터에서는 옅은 색이 흰빛으로 날아간다. 한두 채널만 끝까지 쓰는 진한 색으로 둔다
const vec3 VIOLET=vec3(.36,.02,1.), MAGENTA=vec3(1.,.0,.58), BLUE=vec3(.02,.22,1.), MINT=vec3(.0,1.,.56), AQUA=vec3(.0,.72,.82), DEEP=vec3(.0,.30,.36);
const float START=-.22, DUR=2.15, REACH=.66;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.62+noise(p*2.03+7.1)*.27+noise(p*4.1+3.7)*.11;}
float sat(float x){return clamp(x,0.,1.);}
float gs(float d,float w){return exp(-d*d/(w*w));}
// 빛이 사는 둥근 덩어리: 가운데 1, 바깥으로 아주 길게 풀린다. 화면 끝에 닿기 전에 0이 된다
float body(vec2 q){
  float a=uRes.x/uRes.y;
  vec2 w=q+.030*vec2(sin(q.y*6.3+uT*.9)+.6*sin(q.y*11.-uT*.6),sin(q.x*5.7-uT*.8)+.6*sin(q.x*9.7+uT*.5));
  vec2 r=vec2(uNote.z*.72,uNote.z*.63);
  float l=pow(pow(abs(w.x)/r.x,2.1)+pow(abs(w.y)/r.y,2.1),1./2.1);
  float m=1.-smoothstep(.26,1.04,l); m=m*m*(3.-2.*m)*.6+m*.4;
  vec2 p=q+uNote.xy;
  float e=min(min(p.y,1.-p.y),min(p.x,a-p.x));
  return m*smoothstep(.0,.13,e);
}
vec3 flow(vec2 q){
  vec2 w=q+.14*vec2(sin(q.y*4.+uT*1.1)+.5*sin(q.y*7.-uT*.8),cos(q.x*4.2-uT*.95)+.5*cos(q.x*6.5+uT*.7));
  vec2 a=w-.34*vec2(cos(uT*.70),sin(uT*.90)), b=w-.36*vec2(cos(uT*.55+2.1),sin(uT*.75+1.4)), c=w-.34*vec2(cos(uT*.62+4.2),sin(uT*.50+3.3)), d=w-.30*vec2(sin(uT*.48),cos(uT*.66+1.));
  // 민트 · 파랑 · 보라가 비슷하게 나눠 갖고 마젠타는 작은 포인트
  vec4 k=vec4(exp(-8.*dot(a,a)),exp(-8.*dot(b,b))*1.1,exp(-8.*dot(c,c)),exp(-20.*dot(d,d))*.62);
  k=k*k+.0008;
  return (VIOLET*k.x+MINT*k.y+BLUE*1.05*k.z+MAGENTA*k.w)/(k.x+k.y+k.z+k.w);
}
// 이 자리를 빛이 지나간 뒤 흐른 시간(초). 음수면 아직
float since(vec2 q){
  float x=sat((q.x+REACH)/(2.*REACH));
  return uT-START-DUR*acos(clamp(1.-2.*x,-1.,1.))/3.14159265;
}
// 윤기: 비단이 접히며 흐르는 빛결. 흐름이 흐름을 한 번 더 밀어서 굵기와 방향이 계속 바뀐다
float sheen(vec2 q){
  vec2 a=vec2(noise(q*2.3+vec2(uT*.42,-uT*.17)),noise(q*2.3+vec2(-uT*.23,uT*.36)+19.3))-.5;
  vec2 b=vec2(noise(q*2.9+a*2.2+vec2(-uT*.31,uT*.27)+5.1),noise(q*2.9+a*2.2+vec2(uT*.26,uT*.38)+37.))-.5;
  vec2 w=q+a*.34+b*.26;
  float v=noise(w*vec2(3.6,2.5)+vec2(-uT*.62,uT*.21));
  // 접힌 능선은 밝고 양옆은 길게 풀린다. 능선마다 세기가 다르다
  float r1=1.-abs(v-.5)*2.; float r2=1.-abs(noise(w*4.7+vec2(uT*.44,-uT*.35)+11.)-.5)*2.;
  float body_=smoothstep(.25,.8,noise(q*1.9+b+vec2(uT*.3,uT*.15)+61.));
  return (pow(r1,3.6)*.68+pow(r2,6.)*.30)*(.35+.65*body_);
}
// 고운 결: 진주 가루처럼 아주 잘고, 켜졌다 꺼지지 않고 천천히 숨 쉰다
float grain(vec2 q){
  vec2 g=q*360.; float w=.5+.5*sin(uT*1.6);
  return mix(noise(g),noise(g*.93+41.),w)*.65+noise(g*.47+vec2(uT*.7,17.))*.35;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes.y;
  vec2 q=p-uNote.xy; vec3 col=vec3(0.);
  float M=body(q);
  float k=sat((uT-START)/DUR);
  float bx=-REACH*cos(3.14159265*k);
  float d=q.x-bx;
  float on=smoothstep(.10,.24,k)*(1.-smoothstep(.80,1.,k));

  // 1. 읽는 빛. 폭이 두 배씩 넓어지는 여덟 겹을 이어 하나의 빛으로 퍼뜨린다. 앞은 짧고 뒤는 길다
  if(on>.0005){
    float breathe=1.;
    float w=.0035, amp=1.; vec3 L=vec3(0.);
    for(int i=0;i<8;i++){
      float fi=float(i);
      float ww=w*breathe*(d<0.?1.+fi*.34:1.);
      float t=fi/7.;
      vec3 tint=mix(vec3(.82,1.,.93),mix(MINT,mix(AQUA,DEEP,smoothstep(.55,1.,t)),smoothstep(.25,.70,t)),smoothstep(.0,.30,t));
      // 층마다 중심이 조금씩 뒤로 밀려 색이 번진다
      // 좁은 빛은 길게 뻗고, 넓은 빛은 둥글게 풀린다
      L+=tint*gs(d+w*.45,ww)*amp*pow(M,.55+t*.85);
      w*=1.95; amp*=.735;
    }
    // 결: 빛 안에서 흐르는 아주 옅은 안개
    float mist=.72+.56*fbm(vec2(q.x*3.+uT*.7,q.y*4.6-uT*.35));
    col+=L*mist*on*1.25;
  }
  // 지나간 자리에 남은 빛이 민트에서 깊은 청록으로 식으며 망점에게 자리를 넘긴다
  float ag=since(q);
  if(ag>0.){
    float cool=smoothstep(0.,1.3,ag);
    vec3 e=mix(mix(MINT,AQUA,smoothstep(0.,.5,cool)),DEEP,smoothstep(.4,1.,cool));
    float v=.62+.76*fbm(q*3.1+vec2(-uT*.5,uT*.4));
    col+=e*v*M*smoothstep(0.,.22,ag)*(exp(-ag/.50)*.30+exp(-ag/1.4)*.13)*(1.-uSettle);
  }

  // 2. 윤기. 빛이 있는 곳에서만, 빛결이 지나갈 때만 고운 결이 살짝 드러난다
  float sh=sheen(q)*uTune.z;
  col*=.90+sh*(.40+.20*grain(q));
  col+=vec3(.75,1.,.92)*sh*dot(col,vec3(.2,.5,.3))*.16;

  // 3. 망점. 빛이 지나간 자리에서 하나씩 피어난다
  // 엇갈린 배열은 비늘처럼 보여서 곧은 바둑판으로 둔다. 점끼리는 늘 떨어져 있다
  float c=.0215; vec2 id=floor(p/c), ctr=(id+.5)*c;
  vec2 cq=ctr-uNote.xy; float h=hash(id);
  float ts=since(cq)-h*.05;
  // 스캔과 망점은 같은 빛이다. 빔이 닿는 순간 점이 가장 커지고, 빛의 꼬리를 따라 줄어들며 일렁임으로 넘어간다
  float hit=smoothstep(-.07,.05,ts)*exp(-max(ts-.04,0.)/.42);
  // 스캔이 끝난 뒤에도 같은 모양의 빛이 망점 위를 부드럽게 다시 지나간다
  float ec=(uT-2.25)/2.5, ex=mix(-REACH-.08,REACH+.75,fract(ec));
  float ed=ex-cq.x-.11*(noise(vec2(cq.y*2.6,uT*.5))-.5)-.05*cq.y;
  float echo=step(0.,ec)*smoothstep(-.07,.05,ed)*exp(-max(ed-.04,0.)/.24)*(1.-smoothstep(0.,.3,uSettle));
  float bloom=smoothstep(-.09,.05,ts);
  float n=noise(cq*2.1+vec2(uT*.34,-uT*.22)+.7*noise(cq*1.5-uT*.2));
  float wave=.5+.5*sin(length(cq-vec2(.12*sin(uT*.6),.1*cos(uT*.5)))*8.-uT*2.4);
  float f=smoothstep(.12,.92,n*.74+wave*.26);
  f=mix(f*(.45+.55*smoothstep(0.,.8,ts)),1.,max(hit*.95,echo*.55));
  // 사라질 때도 스캔처럼 왼쪽에서 오른쪽으로 풀린다
  float keep=smoothstep(0.,.55,cq.x+.10*(noise(vec2(cq.y*3.,uT*.4))-.5)+REACH+.55-uSettle*(2.*REACH+.45));
  float cm=body(cq);
  float rad=c*min(.36*uTune.y,.48)*(.16+.84*f)*pow(cm,.85)*bloom*keep;
  float aa=1.3/uRes.y, dd=length(p-ctr);
  float dt=smoothstep(rad+aa,rad-aa,dd)*smoothstep(aa*.35,aa*1.8,rad);
  // 망점 뒤에 까는 부드러운 색. 망점보다 넓고 느리게, 어둡게 두어 점이 뜨게 한다
  float under=smoothstep(.2,1.5,since(q)-.15)*smoothstep(0.,.7,q.x+REACH+.70-uSettle*(2.*REACH+.70));
  float haze=.60+.40*sin(q.x*3.4-uT*.8+1.4*sin(q.y*3.+uT*.55));
  col+=flow(q*.82+vec2(.07,-.05))*M*M*haze*under*(.36+.62*sh);
  vec3 dc=mix(mix(MINT,AQUA,.25),flow(cq),smoothstep(.25,1.5,ts));
  dc=mix(dc,mix(MINT,AQUA,.35),echo*.50);
  dc=mix(dc,vec3(.62,1.,.90),hit*.70);
  float gl=sheen(cq)*uTune.z;
  // 점도 하나씩 번쩍이지 않고 빛결을 따라 차례로 밝아진다
  dc=mix(dc*(.84+.36*gl),vec3(1.),gl*.16);
  col=col*(1.-dt*.35)+dc*dt*1.15*smoothstep(0.,.25,cm);

  // 글씨 둘레는 빛을 비운다
  vec2 tq=max(abs(p-uTxt.xy)-uTxt.zw,0.);
  col*=1.-uTxtOn*.94*exp(-dot(tq,tq)/.0016);
  float lum=dot(col,vec3(.3,.5,.2));
  col=max(mix(vec3(lum),col,uTune.x),0.);
  col*=1.45;
  // 밝은 곳이 뚝 잘리지 않게 둥글게 누르고, 어두운 쪽은 더 어둡게 해서 대비를 세운다
  col=1.-exp(-col*1.75);
  col=mix(col,col*col*(3.-2.*col),.55);
  float n1=hash(gl_FragCoord.xy+fract(uT)*61.), n2=hash(gl_FragCoord.yx+fract(uT)*37.);
  col+=(n1-n2)/255.*step(.002,max(col.r,max(col.g,col.b)));
  gl_FragColor=vec4(max(col,0.)*uAlpha,1.);
}`;

const SHEER = 0.52; // 흐르는 구간이 얼마나 투명해지는지 (0~1)
const LOOP = 2800; // Thinking에서 한 번 흐르는 시간(ms)
const span = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
// 이미 그린 글씨 위로 스캔처럼 왼쪽에서 오른쪽으로 지나가는 스윕
//   0~760 드러남(앞머리는 민트) · 300~2500 밝은 글씨 위로 반투명한 구간이 천천히 흘러감 · 2160~2810 지워짐
// t가 음수면 생각 중(Thinking): 같은 흐름이 loop(ms)에 맞춰 되풀이된다
function sweepText(g, t, x, base, w, fs, loop) {
  const soft = fs * 0.9, slant = fs * 0.28, y = base - fs * 0.35;
  const paint = (op, from, to, stops) => {
    const n = Math.hypot(1, slant / fs), k = 1 / (n * n), d = to - from;
    // 살짝 기운 그라디언트: 진행 방향에 직각인 띠가 글씨 기울기만큼 눕는다
    const gr = g.createLinearGradient(from, y, from + d * k, y + d * k * (slant / fs));
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.globalCompositeOperation = op;
    g.fillStyle = gr;
    g.fillRect(x - fs, base - fs * 1.6, w + fs * 2, fs * 2.6);
  };
  const run = (u) => x - soft + (w + soft * 2) * u;
  // 반투명한 구간: 넓고 완만하다. 가장 옅은 곳도 절반쯤은 남아서 글씨가 끊겨 보이지 않는다
  const shimmer = (u) => {
    const h = fs * 1.7, c = x - h + (w + h * 2) * u, stops = [];
    for (let i = 0; i <= 12; i++) {
      const k = 0.5 + 0.5 * Math.cos((i / 6 - 1) * Math.PI);
      stops.push([i / 12, `rgba(0,0,0,${(1 - SHEER * k).toFixed(3)})`]);
    }
    paint("destination-in", c - h, c + h, stops);
  };
  if (loop != null) { shimmer((loop % LOOP) / LOOP); g.globalCompositeOperation = "source-over"; return; }
  if (t < 780) {
    const c = run(span(t, 0, 760));
    paint("source-atop", c - soft * 1.8, c + soft, [[0, "rgba(70,255,190,0)"], [0.6, "rgba(70,255,190,1)"], [1, "rgba(70,255,190,1)"]]);
    paint("destination-in", c - soft * 0.5, c + soft * 0.5, [[0, "rgba(0,0,0,1)"], [0.5, "rgba(0,0,0,.45)"], [1, "rgba(0,0,0,0)"]]);
  }
  if (t > 300 && t < 2500) shimmer((t - 300) / 2200);
  if (t > 2140) {
    const c = run(span(t, 2160, 2810));
    paint("destination-in", c - soft * 0.6, c + soft * 0.6, [[0, "rgba(0,0,0,0)"], [0.5, "rgba(0,0,0,.45)"], [1, "rgba(0,0,0,1)"]]);
  }
  g.globalCompositeOperation = "source-over";
}

const FONT = (px) => `500 ${px}px "Wanted Sans", "WantedSans", system-ui, sans-serif`;

// getView() → { t(켜진 뒤 ms), alpha(들어오는 밝기), settle(0~1 풀리는 정도), text, hop, textAlpha, textT } 또는 null
export function mountLook(canvas, textCanvas, getView, getPlace) {
  const gl = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: true });
  if (!gl) { console.error("WebGL을 쓸 수 없습니다."); return () => {}; }
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const loc = {};
  for (const n of ["uRes", "uT", "uSettle", "uAlpha", "uNote", "uTxt", "uTxtOn", "uTune"]) loc[n] = gl.getUniformLocation(prog, n);
  const g = textCanvas.getContext("2d");

  const fit = () => {
    const d = Math.min(globalThis.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * d)), h = Math.max(1, Math.round(canvas.clientHeight * d));
    for (const c of [canvas, textCanvas]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    gl.viewport(0, 0, w, h);
    return [w, h];
  };

  // 글씨 자리: 옆이면 남은 여백에 맞춰 크기를 줄이고, 위면 포스트잇 접착면 높이에 둔다
  const layout = (text, place, W, H) => {
    const A = W / H, half = place.size / 2;
    g.font = FONT(100);
    const per = g.measureText(text || "Thinking").width / 100;
    if (place.text === "top") {
      const fs = place.size * 0.098;
      return { fs, w: per * fs, x: place.x - (per * fs) / 2, y: Math.max(fs * 0.9, place.y - half + place.size * 0.105) };
    }
    const gap = 0.075, edge = 0.06;
    const room = place.text === "right" ? A - edge - (place.x + half + gap) : place.x - half - gap - edge;
    const ref = g.measureText("Thinking").width / 100; // 문구가 바뀌어도 크기는 그대로
    const fs = Math.max(0.05, Math.min(0.17, room / ref));
    return { fs, w: per * fs, x: place.text === "right" ? place.x + half + gap : place.x - half - gap - per * fs, y: place.y };
  };

  const draw = () => {
    const [W, H] = fit();
    const place = getPlace();
    const v = getView();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!v) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const s = v.t / 1000;
    const L = layout(v.text, place, W, H);
    // 글씨는 빛이 거의 다 지나간 다음에 뜬다
    const wait = v.hop ? Math.min(1, Math.max(0, (s - 1.5) / 0.5)) : 1;
    // 결과 문구(Check 등)는 투명도 대신 스윕으로 나타나고 사라진다. textT는 문구가 켜진 뒤 ms
    const swept = v.text && v.textT >= 0;
    const ta = swept ? 1 : (v.text ? v.textAlpha : 0) * wait;
    gl.uniform2f(loc.uRes, W, H);
    gl.uniform1f(loc.uT, s);
    gl.uniform1f(loc.uSettle, v.settle);
    gl.uniform1f(loc.uAlpha, v.alpha);
    gl.uniform3f(loc.uNote, place.x, place.y, place.size);
    gl.uniform4f(loc.uTxt, L.x + L.w / 2, L.y, L.w / 2, L.fs * 0.46);
    gl.uniform1f(loc.uTxtOn, ta);
    gl.uniform3f(loc.uTune, place.sat, place.dot, place.sheen);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (ta < 0.004) return;
    g.font = FONT(L.fs * H);
    g.textBaseline = "alphabetic";
    let x = L.x * H;
    const base = (L.y + L.fs * 0.35) * H;
    g.fillStyle = "#ffffff";
    [...v.text].forEach((ch, i) => {
      const w = g.measureText(ch).width;
      const u = ((s * 1000) / 1500 - i * 0.075) % 1;
      const lift = v.hop && u > 0 && u < 0.45 ? Math.sin((u / 0.45) * Math.PI) ** 2 : 0;
      g.globalAlpha = ta;
      g.fillText(ch, x, base - lift * L.fs * H * 0.10);
      x += w;
    });
    g.globalAlpha = 1;
    if (swept) sweepText(g, v.textT, L.x * H, base, L.w * H, L.fs * H);
    else if (v.hop) sweepText(g, 0, L.x * H, base, L.w * H, L.fs * H, Math.max(0, v.t - 1350));
  };
  let raf = 0;
  const loop = () => { draw(); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  const stop = () => { cancelAnimationFrame(raf); gl.deleteProgram(prog); };
  stop.draw = draw;
  return stop;
}

// 키보드로 자리 맞추기. 처리했으면 true
export function nudgePlace(e, look, place) {
  const s = e.shiftKey ? 0.03 : 0.005;
  const p = { ...place };
  if (e.key === "ArrowLeft") p.x -= s;
  else if (e.key === "ArrowRight") p.x += s;
  else if (e.key === "ArrowUp") p.y -= s;
  else if (e.key === "ArrowDown") p.y += s;
  else if (e.key === "[") p.size = Math.max(0.3, p.size - 0.01);
  else if (e.key === "]") p.size = Math.min(1.2, p.size + 0.01);
  else if (e.key === ",") p.sat = Math.max(0, p.sat - 0.05);
  else if (e.key === ".") p.sat = Math.min(2, p.sat + 0.05);
  else if (e.key === "t" || e.key === "T") {
    const next = { right: "left", left: "top", top: "right" }[p.text];
    p.text = next;
    p.x = next === "right" ? 0.55 : next === "left" ? ASPECT - 0.55 : ASPECT / 2;
  } else if (e.key === "r" || e.key === "R") return defaultPlace();
  else return null;
  return p;
}
