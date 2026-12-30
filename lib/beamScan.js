// ───────── 텍스트 빔 스캔: 예시 포스트잇 스캔의 박스·격자·스캔 선 ─────────
// 박스는 화면 짧은 변의 비율. 스캔은 흐릿한 외곽까지, 프레임은 네 모서리까지 잘리지 않게 둔다
export const SCAN_SIZE = 0.72;
export const FRAME_SIZE = 0.59;
export const SCAN_T = { appear: 0.5, scanStart: 0.35, scanDur: 2.1, textDelay: 0.4, textDur: 1.3, colorHold: 1.2, whiteDur: 1.6 };
export const BEAM_LOOKS = [
  { id: "1", label: "스타일 1" },
  { id: "2", label: "스타일 2" },
  { id: "3", label: "스타일 3" },
];

const LOOK_KEY = (room) => `beam-look:${room}`;
export function cleanBeamLook(v) {
  if (v === "2" || v === "frame") return "2";
  if (v === "3") return "3";
  return "1";
}
export function loadBeamLook(room) {
  try { return cleanBeamLook(localStorage.getItem(LOOK_KEY(room))); } catch { return "scan"; }
}
export function saveBeamLook(room, v) {
  try { localStorage.setItem(LOOK_KEY(room), cleanBeamLook(v)); } catch {}
}
export function scanBoxSize(look) {
  return cleanBeamLook(look) === "2" ? FRAME_SIZE : SCAN_SIZE;
}

const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `precision highp float;
uniform vec2 R,C;uniform float H,t,scan,base,after,mode,amp,white;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
vec3 hx(float r,float g,float b){return vec3(r,g,b)/255.;}
vec3 st(vec3 c,vec3 n,float a,float b,float u){return mix(c,n,clamp((u-a)/(b-a),0.,1.));}
vec3 pal(float u){u=fract(u);
 vec3 a=vec3(1.);a=st(a,hx(143.,192.,255.),0.,.14,u);a=st(a,hx(79.,134.,255.),.14,.28,u);a=st(a,hx(199.,155.,255.),.28,.42,u);
 a=st(a,hx(255.,179.,207.),.42,.54,u);a=st(a,hx(255.,210.,176.),.54,.64,u);a=st(a,vec3(1.),.64,.74,u);a=st(a,hx(143.,192.,255.),.74,.88,u);a=st(a,vec3(1.),.88,1.,u);
 vec3 b=vec3(1.);b=st(b,hx(255.,201.,168.),0.,.14,u);b=st(b,hx(255.,122.,92.),.14,.28,u);b=st(b,hx(255.,74.,85.),.28,.42,u);
 b=st(b,hx(255.,134.,176.),.42,.54,u);b=st(b,hx(183.,155.,255.),.54,.64,u);b=st(b,vec3(1.),.64,.74,u);b=st(b,hx(255.,177.,153.),.74,.88,u);b=st(b,vec3(1.),.88,1.,u);
 return mix(a,b,mode);}
void main(){
 vec2 p=(gl_FragCoord.xy-C)/H;
 vec2 q=p*p;q*=q;q*=q;
 float d=pow(dot(q,vec2(1.))+1e-6,.125)-1.;
 float m=smoothstep(.30,-.34,d); m*=m*(3.-2.*m);
 float x=p.x-scan, back=max(-x,0.), passed=smoothstep(.01,-.03,x);
 const float N=22.; float px=N/H;
 vec2 g=(p*.5+.5)*N*2., id=floor(g), f=abs(fract(g+.5)-.5);
 vec2 w=vec2(max(.06,px*.62));
 vec2 l=1.-smoothstep(w*.5,w*1.5,f);
 float line=max(l.x,l.y), node=l.x*l.y;
 float gl0=exp(-f.x*f.x*90.)+exp(-f.y*f.y*90.);
 vec2 bk=floor(id/2.); float cx=((bk.x*2.+1.)/N)-1., since=scan-cx, r=h(bk+3.7);
 float cell=step(0.,since)*exp(-max(since-r*.35,0.)*(2.6+r*2.))*smoothstep(-.02,.10,since-r*.35)*step(.35,r);
 vec2 e=abs(fract(g)-.5); float inner=smoothstep(.47,.36,max(e.x,e.y));
 float core=exp(-abs(x)*60.), halo=x>0.?exp(-x*x*90.):exp(-back*4.2);
 float tail=passed*exp(-back*1.5);
 float br=.88+.12*sin(t*1.7);
 float v=.035*base*m;
 v+=m*amp*(core*2.6+halo*.42+cell*inner*.62+line*tail*1.25+node*tail*1.5);
 v+=m*passed*amp*exp(-back*.9)*(line*.5+gl0*.06+node*.5);
 v+=m*exp(-x*x*22.)*line*amp*.8;
 vec3 col=pal(.40+(p.x+1.)/6.+p.y*.03-t*.28); col*=col;
 vec3 c=col*v*1.25+vec3(1.)*m*amp*core*1.6;
 float mg=smoothstep(.42,-.62,d); mg=mg*mg*(3.-2.*mg);
 vec3 gc=pal(.40+(p.x+1.)/6.+p.y*.03+.03*sin(p.y*2.2+t*.8)-t*.28);
 gc=mix(gc,gc*gc,.55); gc=mix(gc,vec3(1.9),white);
 mg*=mix(1.,.22+.78*exp(-dot(p,p)*1.5),white);
 c+=gc*mg*after*smoothstep(.05,-.45,x)*1.15*br;
 c=1.-exp(-c*1.7); c=pow(c,vec3(.92));
 c*=base; c=max(c-.006,0.);
 c+=(h(gl_FragCoord.xy+fract(t))-.5)/255.*step(.004,max(c.r,max(c.g,c.b)));
 gl_FragColor=vec4(c,1.);}`;

const FRAG_FRAME = `precision highp float;
uniform vec2 R,C;uniform float H,t,scan,base,after,mode,amp,white,fr,vert;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
vec3 hx(float r,float g,float b){return vec3(r,g,b)/255.;}
vec3 st(vec3 c,vec3 n,float a,float b,float u){return mix(c,n,clamp((u-a)/(b-a),0.,1.));}
vec3 pal(float u){u=fract(u);
 vec3 a=vec3(1.);a=st(a,hx(143.,192.,255.),0.,.14,u);a=st(a,hx(79.,134.,255.),.14,.28,u);a=st(a,hx(199.,155.,255.),.28,.42,u);
 a=st(a,hx(255.,179.,207.),.42,.54,u);a=st(a,hx(255.,210.,176.),.54,.64,u);a=st(a,vec3(1.),.64,.74,u);a=st(a,hx(143.,192.,255.),.74,.88,u);a=st(a,vec3(1.),.88,1.,u);
 vec3 b=vec3(1.);b=st(b,hx(255.,201.,168.),0.,.14,u);b=st(b,hx(255.,122.,92.),.14,.28,u);b=st(b,hx(255.,74.,85.),.28,.42,u);
 b=st(b,hx(255.,134.,176.),.42,.54,u);b=st(b,hx(183.,155.,255.),.54,.64,u);b=st(b,vec3(1.),.64,.74,u);b=st(b,hx(255.,177.,153.),.74,.88,u);b=st(b,vec3(1.),.88,1.,u);
 return mix(a,b,mode);}
float fbm(vec2 p){return n(p)*.55+n(p*2.1+3.7)*.3+n(p*4.3+9.2)*.15;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
void main(){
 vec2 p=(gl_FragCoord.xy-C)/H;
 vec2 q=p*p;q*=q;q*=q;
 float d=pow(dot(q,vec2(1.))+1e-6,.125)-1.;
 float m=smoothstep(.30,-.34,d); m*=m*(3.-2.*m);
 float sp=mix(p.x,-p.y,vert);
 float x=sp-scan, back=max(-x,0.), passed=smoothstep(.01,-.02,x);
 const float N=17.; float px=N/H;
 vec2 g=(p*.5+.5)*N*2., id=floor(g), f=fract(g)-.5; vec2 cc=(id+.5)/N-1.;
 vec2 ed=.5-abs(f); float lw=max(.055,px*.55);
 float line=1.-smoothstep(lw,lw+max(.05,px*.8),min(ed.x,ed.y));
 float cs=mix(cc.x,-cc.y,vert), age=max(scan-cs,0.);
 float fld=fbm(cc*1.55+vec2(2.3,t*.10))+.10*(h(id)-.5);
 float on=step(.475,fld);
 float hole=step(.70,n(cc*7.+vec2(4.,t*.5)))*step(.35,h(id+5.5));
 float nearEdge=step(.405,fld)*(1.-on);
 float stray=step(.93,h(id+floor(t*7.)*.13))*step(age,.5)*(1.-on);
 on=max(on*(1.-hole),stray);
 float er=clamp((age-.35-.7*h(id+2.2))*1.3,0.,1.);
 float aa=max(.06,px*.9);
 float blk=smoothstep(.17+er*.62-aa*.5,.17+er*.62+aa*.5,length(f));
 float hatch=1.-smoothstep(.10,.10+aa*1.4,abs(fract((g.x+g.y)*.5)-.5)*1.41);
 float core=exp(-abs(x)*60.), halo=x>0.?exp(-x*x*90.):exp(-back*5.);
 float br=.88+.12*sin(t*1.7);
 float v=.03*base*m;
 v+=m*amp*(core*2.8+halo*.30);
 v+=m*amp*passed*(on*blk*1.9+nearEdge*hatch*.6*exp(-age*1.1)+line*(1.-on)*.34*exp(-back*.45));
 v+=m*amp*exp(-x*x*26.)*line*.7;
 vec3 col=pal(.40+(p.x+1.)/6.+p.y*.03-t*.28); col=mix(vec3(1.),col*col,.30+.70*smoothstep(.1,1.2,back));
 vec3 c=col*v*1.25+vec3(1.)*m*amp*core*1.6;
 float mg=smoothstep(.42,-.62,d); mg=mg*mg*(3.-2.*mg);
 vec3 gc=pal(.40+(p.x+1.)/6.+p.y*.03+.03*sin(p.y*2.2+t*.8)-t*.28);
 gc=mix(gc,gc*gc,.55); gc=mix(gc,vec3(1.9),white);
 mg*=mix(1.,.22+.78*exp(-dot(p,p)*1.5),white);
 c+=gc*mg*after*smoothstep(.05,-.45,x)*1.15*br;
 vec2 aq=abs(p); float ov=1.-fr, hs=1.14+.42*ov*ov*(1.-1.9*ov*(1.-ov)), arm=.24;
 float fd=min(seg(aq,vec2(hs),vec2(hs-arm,hs)),seg(aq,vec2(hs),vec2(hs,hs-arm)));
 float th=max(.012,1.1/H);
 float fl=1.-smoothstep(th*.6,th*1.5,fd), fg=exp(-fd*22.)*.38+exp(-fd*7.)*.10;
 vec3 fc=mix(pal(.40+(p.x+1.)/6.-t*.28),vec3(1.),max(white,.25));
 c+=fc*(fl*2.2+fg)*smoothstep(0.,.35,fr);
 c=1.-exp(-c*1.7); c=pow(c,vec3(.92));
 c*=base; c=max(c-.006,0.);
 c+=(h(gl_FragCoord.xy+fract(t))-.5)/255.*step(.004,max(c.r,max(c.g,c.b)));
 gl_FragColor=vec4(c,1.);}`;

const clamp = (v) => Math.min(1, Math.max(0, v));
const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
const io = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

export const SCAN_GRAD = [
  "linear-gradient(100deg,#fff 0%,#8fc0ff 14%,#4f86ff 28%,#c79bff 42%,#ffb3cf 54%,#ffd2b0 64%,#fff 74%,#8fc0ff 88%,#fff 100%)",
  "linear-gradient(100deg,#fff 0%,#ffc9a8 14%,#ff7a5c 28%,#ff4a55 42%,#ff86b0 54%,#b79bff 64%,#fff 74%,#ffb199 88%,#fff 100%)",
];

export function scanWordLook(e, mode, alpha) {
  const tEnd = SCAN_T.scanStart + SCAN_T.scanDur;
  const q = (e - tEnd - SCAN_T.textDelay) / SCAN_T.textDur;
  const r = out(q);
  const white = mode === 1 ? 0 : io((e - tEnd - SCAN_T.textDelay - SCAN_T.textDur - SCAN_T.colorHold) / SCAN_T.whiteDur);
  return {
    show: q > 0 && alpha > 0.02,
    opacity: clamp(q * 3) * alpha,
    blur: r < 1 ? (1 - r) * 0.14 : 0,
    shift: 0.6 + (1 - r) * 0.35,
    mask: `${100 - r * 100}% 0`,
    flow: `${150 - ((e * 42) % 150)}% 0`,
    white,
  };
}

export function mountBeamScan(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) { console.error("WebGL을 쓸 수 없습니다."); return { draw() {}, stop() {} }; }
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const make = (frag, names) => {
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(prog));
    const loc = {};
    for (const n of names) loc[n] = gl.getUniformLocation(prog, n);
    return { prog, loc, attr: gl.getAttribLocation(prog, "a") };
  };
  const scanProg = make(FRAG, ["R", "C", "H", "t", "scan", "base", "after", "mode", "amp", "white"]);
  const frameProg = make(FRAG_FRAME, ["R", "C", "H", "t", "scan", "base", "after", "mode", "amp", "white", "fr", "vert"]);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const resize = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * d)), h = Math.max(1, Math.round(canvas.clientHeight * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    return d;
  };

  const draw = (state) => {
    const d = resize();
    const W = canvas.clientWidth, Hh = canvas.clientHeight, u = Math.min(W, Hh);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (!state || state.alpha <= 0.001) {
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      canvas.dataset.scan = "";
      return;
    }
    const e = state.t;
    const look = cleanBeamLook(state.look);
    const framed = look === "2";
    const cur = framed ? frameProg : scanProg;
    const loc = cur.loc;
    gl.useProgram(cur.prog);
    gl.enableVertexAttribArray(cur.attr);
    gl.vertexAttribPointer(cur.attr, 2, gl.FLOAT, false, 0, 0);
    const tEnd = SCAN_T.scanStart + SCAN_T.scanDur;
    const base = out(e / SCAN_T.appear) * state.alpha;
    const sp = io((e - SCAN_T.scanStart) / SCAN_T.scanDur);
    const after = framed
      ? clamp((e - SCAN_T.scanStart - SCAN_T.scanDur * 0.62) / (SCAN_T.scanDur * 0.55))
      : clamp((e - SCAN_T.scanStart - SCAN_T.scanDur * 0.35) / (SCAN_T.scanDur * 0.8));
    const white = state.mode === 1 ? 0 : io((e - tEnd - SCAN_T.textDelay - SCAN_T.textDur - SCAN_T.colorHold) / SCAN_T.whiteDur);
    gl.uniform2f(loc.R, canvas.width, canvas.height);
    gl.uniform2f(loc.C, 0.5 * W * d, 0.5 * Hh * d);
    gl.uniform1f(loc.H, scanBoxSize(look) * u * 0.5 * d);
    gl.uniform1f(loc.t, e % 600);
    gl.uniform1f(loc.scan, -1.55 + sp * 3.3);
    gl.uniform1f(loc.base, base);
    gl.uniform1f(loc.after, after);
    gl.uniform1f(loc.mode, state.mode);
    gl.uniform1f(loc.amp, 1 - io((e - tEnd + 0.25) / 0.9));
    gl.uniform1f(loc.white, white);
    if (framed) {
      gl.uniform1f(loc.fr, out((e - tEnd - SCAN_T.textDelay + 0.1) / 0.75));
      gl.uniform1f(loc.vert, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.dataset.scan = e < tEnd ? "scan" : "hold";
    canvas.dataset.look = look;
  };

  return {
    draw,
    stop() { gl.deleteProgram(scanProg.prog); gl.deleteProgram(frameProg.prog); },
  };
}
