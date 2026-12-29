import { FRAG } from "@/lib/robotShader";

// ───────── 빔 화면 셰이더 ─────────
// Figma 636:1430: 가운데 #B5A0EB에서 가장자리로 옅어지는 원, blur 29.6, 흰 점 세 개
const SHARED = FRAG.slice(0, FRAG.indexOf("void main()"));

export const BEAM_FRAG = `${SHARED}
uniform float uWarm;  // 0 연보라 ~ 1 산호빛
uniform float uAlpha; // 전체 밝기
uniform vec4 uIcon;   // 흰 점: 중심 x,y(px), 점 반지름, 좌우 간격
uniform vec4 uIcon2;  // x: 기울기, y: 점의 움직임(0~1)

vec3 beamTint(vec3 c){
  return mix(lin(c), lin(vec3(1.,.70,.66)), uWarm);
}

void main(){
  float W=uRes.x,H=uRes.y;
  vec2 px=vec2(gl_FragCoord.x,H-gl_FragCoord.y);
  vec3 col=vec3(0.);

  float env=.5-.5*cos(6.2831853*uPulse.x);
  env=env*env*(3.-2.*env);

  // uBlob: 중심과 반지름. Figma 원 반지름 329.5, 블러 29.6
  float R=uBlob.z*W;
  vec2 c=vec2(uBlob.x*W, uBlob.y*H+R);
  float dist=length(px-c);
  float sigma=R*(29.6/329.5)*(.85+.35*uSoft);
  float body=1.-smoothstep(R-sigma*1.15, R+sigma*2.35, dist);
  float g=clamp(dist/max(R,1.),0.,1.);
  vec3 fill=mix(vec3(.710,.627,.922), vec3(.780,.748,.860), smoothstep(.01,.92,g));
  col=beamTint(fill)*body*uRing.y*(.97+.03*env)*.38;

  // 흰 점: 가운데 점이 위로 올라간 Figma 배치. 고민 중에는 통통 튄다
  vec2 lp=px-uIcon.xy;
  float cs=cos(uIcon2.x),sn=sin(uIcon2.x);
  lp=mat2(cs,-sn,sn,cs)*lp;
  float rad=uIcon.z, gap=uIcon.w;
  for(int k=0;k<3;k++){
    float fk=float(k);
    float cycle=fract(uTime*1.35-fk*.18);
    float hop=cycle<.48?sin(cycle/.48*3.14159265):0.;
    hop*=hop;
    float lift=uIcon2.y*hop*rad*1.7;
    float oy=fk==1.?-rad*1.216:rad*.196;
    float dd=length(lp-vec2((fk-1.)*gap, oy-lift))-rad*(1.+uIcon2.y*hop*.12);
    float a=smoothstep(1.4,-1.4,dd)*step(.001,uIcon2.y);
    col=mix(col,lin(vec3(1.,1.,1.)),a);
  }

  col=srgb(col);
  gl_FragColor=vec4(col*uAlpha,1.);
}`;
