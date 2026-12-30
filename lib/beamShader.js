import { FRAG } from "@/lib/robotShader";

// ───────── 빔 화면 셰이더 ─────────
// Figma 636:1430: 반지름 329.5 원, 방사형 #B5A0EB→#B5ADCA→#D4D0DF, fill 0.74, blur 29.6
const SHARED = FRAG.slice(0, FRAG.indexOf("void main()"));

export const BEAM_FRAG = `${SHARED}
uniform float uWarm;  // 0 연보라 ~ 1 산호빛
uniform float uAlpha; // 전체 밝기
uniform vec4 uIcon;   // 흰 점: 중심 x,y(px), 점 반지름, 좌우 간격
uniform vec4 uIcon2;  // x: 기울기, y: 점의 움직임(0~1)

vec3 beamTint(vec3 c){
  return mix(c, vec3(1.,.70,.66), uWarm);
}

float erfApprox(float x){
  float s=x<0.?-1.:1.;
  float ax=abs(x);
  float t=1./(1.+.3275911*ax);
  float y=1.-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*exp(-ax*ax);
  return s*y;
}

void main(){
  float W=uRes.x,H=uRes.y;
  vec2 px=vec2(gl_FragCoord.x,H-gl_FragCoord.y);
  vec3 col=vec3(0.);

  float env=.5-.5*cos(6.2831853*uPulse.x);
  env=env*env*(3.-2.*env);

  // Figma 원: 가운데가 비치고 가장자리가 밝은 회색빛, 가우시안 블러
  float R=uBlob.z*W;
  vec2 c=vec2(uBlob.x*W, uBlob.y*H+R);
  float dist=length(px-c);
  float sigma=R*(29.6/329.5);
  float body=.5*(1.-erfApprox((dist-R)/max(sigma*1.41421356,.001)));
  float g=clamp(dist/max(R,1.),0.,1.);
  float t1=clamp((g-.0116469)/(.88227-.0116469),0.,1.);
  float t2=clamp((g-.88227)/(.972748-.88227),0.,1.);
  vec3 fill=mix(vec3(.710,.627,.922), vec3(.710,.678,.792), t1);
  fill=mix(fill, vec3(.831,.816,.875), t2);
  float op=mix(.30,.64,t1);
  op=mix(op,.94,t2);
  float a=op*.74*body*uRing.y*(.97+.03*env);
  col=beamTint(fill)*a;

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
    float da=smoothstep(1.4,-1.4,dd)*step(.001,uIcon2.y);
    col=mix(col,vec3(1.),da);
  }

  gl_FragColor=vec4(col*uAlpha,1.);
}`;
