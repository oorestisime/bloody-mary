// Draws the bar. Every picture is a path-traced plate from one camera; positions are on its image
// plane. The simulation decides, pixel by pixel, which plate of the drink shows through the glass.
const VERT = `#version 300 es
in vec2 at; out vec2 uv; void main(){ uv = at*.5+.5; gl_Position = vec4(at,0,1); }`

const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 color;
uniform sampler2D up, down, downTo, absinthe, champagne, opal, foam, dye, rest0, rest1, liftA, liftB, writing, marks;
uniform vec4 view;              // centre x, y, height, aspect
uniform float gone, gaze, swap, level, head, lamp, time, ink, rows, fear, still, dawn;
uniform vec4 box0, box1, boxA, boxB; // sprite windows: x0, y0, width, height
uniform vec4 poseA, poseB;      // mouth of the plate, cos and sin of what is left to turn
uniform vec2 mouth;             // where the mouth is now
uniform float lifted, between, restA, restC;
uniform vec4 stream;            // top, foot, thickness, side
uniform vec4 board;             // the written patch: x0, y0, width, height
const vec4 UP = vec4(-.47,-.3,.94,.56), DOWN = vec4(-.52,-1.,1.04,.98), BOWL = vec4(-.052,-.54,.104,.245);
const float EYE=.36, FLOOR=.036, DEPTH=.134, WIDE=.0295, FAR=.62;

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
vec2 into(vec4 w, vec2 p){ vec2 q=(p-w.xy)/w.zw; return vec2(q.x,1.-q.y); }
float inside(vec2 q, float soft){ vec2 a=smoothstep(vec2(0),vec2(soft),q)*smoothstep(vec2(0),vec2(soft),1.-q); return a.x*a.y; }

vec3 room(vec2 p){
  vec2 u=into(UP,p), d=into(DOWN,p);
  vec3 a=textureLod(up,clamp(u,.001,.999),(1.-gaze)*2.6).rgb*inside(u,.03);
  float lod=gaze*3.2;
  vec3 b=mix(textureLod(down,clamp(d,.001,.999),lod).rgb,textureLod(downTo,clamp(d,.001,.999),lod).rgb,swap);
  b*=smoothstep(0.,.03,d.x)*smoothstep(0.,.03,1.-d.x)*smoothstep(0.,.03,1.-d.y);
  return mix(b,a,max(smoothstep(-.1,-.03,p.y),gaze*smoothstep(-.29,-.23,p.y)));
}

float radius(float s){ float q=1.-clamp(s/.35,0.,1.), k=clamp((s-.35)/.65,0.,1.); return WIDE*sqrt(max(1.-q*q,0.))*(1.-.1*pow(k,1.5)); }
float yOf(float s){ return (FLOOR+s*DEPTH-EYE)/FAR; }
float sOf(float y){ return (y*FAR+EYE-FLOOR)/DEPTH; }

/** Plate i of a strip, bent so that its surface stands at s instead of where it was rendered. */
vec3 strip(sampler2D t, float i, vec2 p, float s){
  float from=i/12.*.98, ys=yOf(s), dy=ys-yOf(from);
  float b=p.y<ys ? smoothstep(yOf(0.)-.012,ys-.016,p.y) : 1.-smoothstep(ys+.018,yOf(1.)+.022,p.y);
  vec2 q=vec2(p.x,p.y-dy*b);
  float r0=radius(clamp(sOf(p.y),.02,1.)), r1=radius(clamp(sOf(q.y),.02,1.));
  q.x*=mix(1.,r1/r0,step(sOf(p.y),.4));
  vec2 u=clamp(into(BOWL,q),.004,.996);
  return texture(t,vec2((u.x+i)/13.,u.y)).rgb;
}
vec3 filled(sampler2D t, vec2 p, float s, vec3 under){
  float l=clamp(s/.98*12.,0.,12.), i=min(floor(l),11.), f=l-i;
  if(i<.5) return mix(under,strip(t,1.,p,s),smoothstep(0.,.5,f));
  return mix(strip(t,i,p,s),strip(t,i+1.,p,s),f);
}
vec3 drink(vec2 p, vec3 under){
  if(level<=.001 && head<=.001) return under;
  vec2 u=into(BOWL,p); float m=inside(u,.05); if(m<=0.) return under;
  float s=sOf(p.y), X=p.x*FAR/DEPTH;
  float wall=radius(clamp(s,.03,1.))/DEPTH-.014; X=clamp(X,-wall,wall);
  vec2 q=vec2(.5+X*220./96.,clamp(s,.03,max(level-.012,.03)));
  // Fine wisps the grid is too coarse to carry.
  vec2 w=vec2(fbm(p*90.+vec2(0,-time*.12)),fbm(p*90.+31.+vec2(0,time*.09)))-.47;
  vec2 d=texture(dye,q+w*vec2(.05,.022)).rg;
  vec3 c=filled(champagne,p,level,under);
  if(d.r>.004) c=mix(c,filled(absinthe,p,level,under),smoothstep(0.,1.,d.r));
  float cloud=clamp(d.g*(.86+.5*fbm(p*70.+w*2.)),0.,1.);
  // Thin cloud is blue-grey and lets the glass through; thick cloud is milk, greener where the absinthe is.
  if(cloud>.004){ vec3 o=filled(opal,p,level,under)*(1.12-.62*d.r)*(.86+.26*fbm(p*46.+w*3.+vec2(0,-time*.05)))*mix(vec3(.86,.98,1.08),vec3(1),cloud);
    c=mix(c,o,cloud*(.55+.45*cloud)); }
  float stand=head-level;
  if(stand>.002){
    float r=radius(clamp(level,.05,1.))/FAR, e=clamp(p.x/r,-1.,1.);
    float edge=yOf(level)-.0175*sqrt(1.-e*e)*min(r*21.,1.)+(noise(p*420.)-.5)*.004+(noise(p*130.+time*.3)-.5)*.004;
    vec3 f=filled(foam,p,head,under);
    f*=.93+.14*noise(p*900.)*(1.-smoothstep(0.,.3,stand));
    c=mix(c,f,smoothstep(edge-.0016,edge+.0016,p.y)*smoothstep(0.,.02,stand));
  }
  return mix(under,c,m);
}
vec3 etched(vec2 p, vec3 c){
  if(abs(p.x)>.06||p.y<-.56||p.y>-.28) return c;
  for(float m=1.;m<6.5;m++){
    float r=radius(m*.15)*1.+.0014, k=p.x*.595/r; if(k<.1||k>.93) continue;
    float y=(FLOOR+m*.15*DEPTH-EYE)/(FAR-r*sqrt(1.-k*k));
    float line=smoothstep(.0011,.0004,abs(p.y-y))*smoothstep(.2,.24,k)*smoothstep(.56,.52,k);
    vec2 n=vec2((asin(k)-.66)/.42,(p.y-y)/.013+.5);
    float glyph=n.x>0.&&n.x<1.&&n.y>0.&&n.y<1. ? texture(marks,vec2((n.x+m-1.)/6.,1.-n.y)).r : 0.;
    c+=vec3(1.,.88,.7)*max(line,glyph)*.3;
  }
  return c;
}

vec4 sprite(sampler2D t, vec4 w, vec2 p, float blur){
  if(blur<.0004){ vec2 u=into(w,p); return any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))?vec4(0):texture(t,u); }
  vec4 s=vec4(0); float lod=log2(max(blur*1600.*.35,1.));
  for(int i=0;i<16;i++){ float a=float(i)*2.4; vec2 u=into(w,p+blur*sqrt((float(i)+.5)/16.)*vec2(cos(a),sin(a)));
    if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))) s+=textureLod(t,u,lod); }
  return s/16.;
}
vec2 turned(vec4 pose, vec2 p){ vec2 v=p-mouth; return pose.xy+vec2(v.x*pose.z-v.y*pose.w,v.x*pose.w+v.y*pose.z); }

vec3 poured(vec2 p, vec3 c){
  if(stream.z<=0.) return c;
  float y0=yOf(stream.x), y1=yOf(stream.y); if(p.y>y0||p.y<y1-.002) return c;
  float fall=clamp((yOf(1.42)-p.y)/.24,0.,1.);
  float x=stream.w*mix(.0125,.0042,sqrt(fall))/FAR+.0007*sin(p.y*140.+time*21.)*fall;
  float w=(.0036*sqrt(stream.z)+.0007)*mix(1.,.62,sqrt(fall))*(1.+.16*sin(p.y*260.+time*46.)*fall);
  float u=(p.x-x)/w; if(abs(u)>1.) return c;
  // A rope of liquid is a lens: it shows the room behind it upside down and squeezed.
  vec3 through=room(vec2(p.x-u*.05,p.y+.02*u*u));
  vec3 tint=stream.w<0.?vec3(.78,1.,.5):vec3(1.,.9,.62);
  vec3 s=through*tint*1.25+tint*vec3(.13,.12,.09);
  s+=tint*(smoothstep(.22,0.,abs(u+.52))*.55+smoothstep(.12,0.,abs(u-.6))*.3)*(.7+.3*sin(p.y*190.+time*60.));
  s*=1.-.45*smoothstep(.7,1.,abs(u));
  return mix(c,s,smoothstep(1.,.82,abs(u)));
}

vec3 written(vec2 p, vec3 c){
  vec2 u=into(board,p); vec2 e=(u-.5)*2.;
  float n=fbm(p*26.+3.), patchy=smoothstep(1.35,.6,length(e*vec2(.8,.62))+(n-.5)*.9);
  if(patchy<=0.) return c;
  vec2 t=any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))?vec2(0):texture(writing,u).rg;
  float row=floor(u.y*rows), when=(row+u.x)/rows, shown=smoothstep(when-.04,when+.02,ink*1.08);
  // Each stroke lets go of a little water.
  float drip=0.; for(float k=1.;k<4.;k++){ vec2 q=u-vec2(0.,k*.045); drip+=texture(writing,q).r*step(.93,noise(vec2(u.x*170.,k*.1)))*(1.-k*.25); }
  float stroke=clamp(t.r+drip*.6,0.,1.)*shown, rim=clamp(t.g*1.8-t.r*1.6,0.,1.)*shown;
  float breath=patchy*(.5+.5*n)*(.82+.18*sin(time*.9));
  vec3 fog=mix(vec3(.46,.58,.55),vec3(.72,.58,.42),dawn)*(.8+.35*fbm(p*140.));
  c=mix(c,fog,breath*.74*(1.-stroke*.97));
  return c+vec3(.5,.6,.56)*rim*breath*.3;
}

void main(){
  vec2 p=view.xy+(uv-.5)*view.z*vec2(view.w,1.);
  if(fear>0.){ p=(p-vec2(-.03,.0))*(1.-.22*fear)+vec2(-.03,.0); if(still<.5) p+=vec2(noise(vec2(time*38.,1.))-.5,noise(vec2(3.,time*41.))-.5)*.035; }
  vec3 c=room(p);
  if(fear<=0.){
    if(gaze<.98) c=etched(p,drink(p,c));
    if(gaze>.02 && ink>0.) c=mix(c,written(p,c),smoothstep(.1,.7,gaze));
    float soft=gaze*.012, seen=smoothstep(.05,.5,gaze);
    if(seen>0. && dawn<.5){
      vec4 a=sprite(rest0,box0,p,soft)*restA*seen, b=sprite(rest1,box1,p,soft)*restC*seen;
      c=c*(1.-a.a)+a.rgb; c=c*(1.-b.a)+b.rgb;
    }
    c=poured(p,c);
    if(lifted>.0){
      vec4 s=mix(sprite(liftA,boxA,turned(poseA,p),soft),sprite(liftB,boxB,turned(poseB,p),soft),between)*lifted;
      c=c*(1.-s.a)+s.rgb;
    }
  }
  c*=1.+fear*.9;
  // Without the lamp there is only what comes through the door.
  float street=smoothstep(.02,.16,c.b-c.r)*.75;
  c*=mix(vec3(.012,.02,.021)+street,vec3(1),lamp);
  c*=1.-gone;
  vec2 v=uv-.5; c*=1.-dot(v,v)*.85;
  c+=(hash(uv*vec2(913.,517.)+fract(time*7.31))-.5)*.034*(1.-.4*c.g);
  color=vec4(c,1);
}`

const BEADS_VERT = `#version 300 es
in vec3 bead; in float show; uniform vec4 view; uniform float px; out float a;
void main(){ vec2 p=vec2(bead.x*.134/.62,(.036+bead.y*.134-.36)/.62);
  gl_Position=vec4((p-view.xy)/(view.z*vec2(view.w,1.))*2.,0,1); a=show;
  gl_PointSize=max(bead.z*.134/.62/view.z*px*2.,1.6); }`
const BEADS_FRAG = `#version 300 es
precision mediump float; in float a; out vec4 color; uniform float lamp;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.||a<=0.) discard;
  float ring=smoothstep(.45,.9,r)*smoothstep(1.,.92,r), spark=smoothstep(.5,0.,length(q-vec2(-.35,-.4)));
  color=vec4(vec3(1.,.9,.68)*(ring*.42+spark*.9)*a*lamp,0.); }`

export function stage(canvas, art) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
  if (!gl) throw new Error('This needs WebGL 2.')
  const program = (v, f) => {
    const p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o)
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o))
      gl.attachShader(p, o)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const at = {}
    return Object.assign(p, { u: n => at[n] ??= gl.getUniformLocation(p, n) })
  }
  const main = program(VERT, FRAG), dots = program(BEADS_VERT, BEADS_FRAG)
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(gl.getAttribLocation(main, 'at')); gl.vertexAttribPointer(gl.getAttribLocation(main, 'at'), 2, gl.FLOAT, false, 0, 0)
  const beads = gl.createVertexArray(), beadBuffer = gl.createBuffer(); gl.bindVertexArray(beads)
  gl.bindBuffer(gl.ARRAY_BUFFER, beadBuffer)
  gl.enableVertexAttribArray(gl.getAttribLocation(dots, 'bead')); gl.vertexAttribPointer(gl.getAttribLocation(dots, 'bead'), 3, gl.FLOAT, false, 16, 0)
  gl.enableVertexAttribArray(gl.getAttribLocation(dots, 'show')); gl.vertexAttribPointer(gl.getAttribLocation(dots, 'show'), 1, gl.FLOAT, false, 16, 12)

  const texture = (source, mips) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t)
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    if (source && mips) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const tex = {}
  for (const [name, image] of Object.entries(art)) { tex[name] = texture(image, !name.startsWith('bowl')); image.close?.() }
  tex.dye = texture(); tex.writing = texture(); tex.marks = texture()
  const units = ['up', 'down', 'downTo', 'absinthe', 'champagne', 'opal', 'foam', 'dye', 'rest0', 'rest1', 'liftA', 'liftB', 'writing', 'marks']
  gl.useProgram(main); units.forEach((n, i) => gl.uniform1i(main.u(n), i))

  return {
    gl,
    paint(name, source) { gl.bindTexture(gl.TEXTURE_2D, tex[name]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source) },
    dye(bytes, w, h) {
      gl.bindTexture(gl.TEXTURE_2D, tex.dye); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, w, h, 0, gl.RG, gl.UNSIGNED_BYTE, bytes)
    },
    draw(f, bubbles) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND)
      gl.useProgram(main); gl.bindVertexArray(quad)
      const pick = { up: f.up, down: f.down, downTo: f.downTo, absinthe: 'bowl-absinthe', champagne: 'bowl-champagne', opal: 'bowl-opal', foam: 'bowl-foam', dye: 'dye', rest0: 'lift-absinthe-0', rest1: 'lift-champagne-0', liftA: f.liftA, liftB: f.liftB, writing: 'writing', marks: 'marks' }
      units.forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[pick[n]]) })
      for (const [k, v] of Object.entries(f.set)) { const at = main.u(k); if (typeof v === 'number') gl.uniform1f(at, v); else if (v.length === 2) gl.uniform2fv(at, v); else gl.uniform4fv(at, v) }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (bubbles.length) {
        gl.useProgram(dots); gl.bindVertexArray(beads); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
        gl.uniform4fv(dots.u('view'), f.set.view); gl.uniform1f(dots.u('px'), canvas.height); gl.uniform1f(dots.u('lamp'), f.set.lamp)
        gl.bindBuffer(gl.ARRAY_BUFFER, beadBuffer); gl.bufferData(gl.ARRAY_BUFFER, bubbles, gl.DYNAMIC_DRAW)
        gl.drawArrays(gl.POINTS, 0, bubbles.length / 4)
      }
      gl.activeTexture(gl.TEXTURE0)
    },
  }
}
