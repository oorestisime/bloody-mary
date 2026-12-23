// Draws the bar at the screen's own resolution: drops are splatted into a smooth field, and one
// full-screen pass turns that field, and the distance to each vessel, into liquid and glass.
const FULL = `#version 300 es
void main(){ vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(q*2.-1.,0,1); }`

const DROP = `#version 300 es
layout(location=0) in vec4 at; layout(location=1) in float red; layout(location=2) in uint home;
uniform vec4 view; uniform float size, lying; out vec2 q; flat out vec4 what;
void main(){
  q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float fast=length(at.zw), pull=home==3u?min(fast*.9,1.6):home==0u?clamp((fast-.45)*4.,0.,2.2):0.;
  vec2 along=fast>.01?at.zw/fast:vec2(1,0), off=q*size*vec2(1.+pull,1.-.22*pull);
  vec2 p=at.xy+along*off.x+vec2(-along.y,along.x)*off.y;
  // Loose and held, and how much of each is tomato. The widest layer has what is on the bar instead of held.
  float a=home==3u?1.:0., b=lying>.5?(home==5u?1.:0.):(home<3u?1.:0.); what=vec4(a,b,a*red,b*red);
  gl_Position=home==4u?vec4(2,2,2,1):vec4((p-view.xy)/(view.z*vec2(view.w,1.))*2.,0,1);
}`
const SPLAT = `#version 300 es
precision highp float; in vec2 q; flat in vec4 what; out vec4 o;
void main(){ float r=dot(q,q); if(r>1.) discard; float w=(1.-r)*(1.-r); o=what*w; }`

const SCENE = `#version 300 es
precision highp float; precision highp sampler2DArray;
out vec4 color;
uniform sampler2D sharp, soft, wide, print, turned; uniform sampler2DArray shape;
uniform vec4 view; uniform vec2 res; uniform float hold, time; uniform vec2 hand;
uniform vec4 pose[3];   // x, z, sin, cos
uniform vec4 span[3];   // height covered, lip, radius at the lip, which label
uniform vec2 fill[3];   // how full, how much of it from the right-hand bottle
uniform vec2 base[3];   // floor of the inside, radius of the foot
uniform vec3 tint[2], body[2], glow[2]; uniform vec2 murk, fizz; uniform float cloud; // the two liquids
const float R=.056, BASE=-.012, BACK=.030;

vec2 screen(vec2 p){ return (p-view.xy)/(view.z*vec2(view.w,1.))+.5; }
// Each layer reads about 1 deep inside a drink.
vec4 S(vec2 p){ return textureLod(sharp,screen(p),0.)/4.2; }
vec4 B(vec2 p){ return textureLod(soft,screen(p),0.)/21.; }
vec4 W(vec2 p){ return textureLod(wide,screen(p),0.)/128.; }

float hash(float n){ return fract(sin(n*91.7)*4375.5); }
float wave(float x){ float i=floor(x),f=fract(x); return mix(hash(i),hash(i+1.),f*f*(3.-2.*f)); }
float speck(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float smoke(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(speck(i),speck(i+vec2(1,0)),f.x),mix(speck(i+vec2(0,1)),speck(i+1.),f.x),f.y); }
// Where two drinks meet they fold into each other in threads finer than the drops that carry them.
vec2 folds(vec2 p){
  vec2 a=p*vec2(150.,105.)+vec2(0.,time*.22), w=vec2(smoke(a),smoke(a+41.3))-.5;
  vec2 b=p*vec2(420.,300.)+w*3.2-vec2(time*.10,-time*.31); w+=.55*(vec2(smoke(b),smoke(b+17.7))-.5);
  vec2 c=p*vec2(1150.,820.)+w*5.; return w+.26*(vec2(smoke(c),smoke(c+9.1))-.5);
}
// Beer's law for the tint; a little of a strong colour goes a long way.
vec3 through(float r, float thick){ return exp(mix(log(tint[0]),log(tint[1]),pow(r,.7))*thick); }
float dense(float r){ return clamp(mix(murk.x,murk.y,smoothstep(.10,.95,r))+cloud*smoothstep(0.,.5,4.*r*(1.-r)),0.,1.); }
vec3 own(float r){ return mix(body[0],body[1],smoothstep(0.,.35,r)); }
vec3 shine(float r){ return mix(glow[0],glow[1],smoothstep(0.,.35,r)); }
vec3 thrown(float r){ vec3 g=shine(r); return g*g*.2; }
// Strings of bubbles, each climbing its own line.
float bubbles(vec2 l, float px){
  float sum=0.;
  for(int i=0;i<2;i++){
    float wide=i==0?.0034:.0052; vec2 g=vec2(l.x/wide+float(i)*.37,0.); float col=floor(g.x), seed=speck(vec2(col,float(i)*7.+3.));
    float y=l.y/.0075-time*(3.+3.*seed)*(i==0?1.:1.35)+seed*40., row=floor(y), n=speck(vec2(col*3.1,row));
    if(n<.35) continue;
    vec2 q=vec2((fract(g.x)-.5-(n-.65)*.5)*wide,(fract(y)-.5)*.0075); float r=.00022+.00038*n*n, d=length(q);
    sum+=smoothstep(r+px,r-px*.3,d)*(.25+.75*smoothstep(r*.35,r,d))+.9*smoothstep(r*.45+px,0.,length(q-vec2(-.35,.35)*r));
  }
  return sum;
}
float bell(float x){ return exp(-x*x); }

// What is behind everything: cold light through smoke.
vec3 backdrop(vec2 p){
  vec2 g=(p-vec2(-.07,.20))*vec2(2.9,4.1);
  float shaft=bell((p.x+.13-(p.y-.2)*.42)*6.5)*smoothstep(-.06,.34,p.y);
  return vec3(.0010,.0018,.0021)+vec3(.0050,.0142,.0152)*exp(-dot(g,g))+vec3(.0052,.0126,.0138)*shaft;
}

// And in front, where only reflections see it: a tall window to the left, a thin strip to the
// right, a warm lamp low down.
vec3 room(vec3 d){
  float y=d.y+.18*d.x;
  float tall=smoothstep(.40,.47,-d.x)*smoothstep(.83,.74,-d.x)*smoothstep(-.55,.1,y)*smoothstep(.97,.80,y);
  tall*=1.-.85*smoothstep(.022,.010,abs(d.x+.60));
  float strip=smoothstep(.84,.87,d.x)*smoothstep(.96,.93,d.x)*smoothstep(-.8,-.2,y);
  float low=smoothstep(-.25,-.95,d.y);
  return vec3(.92,1.,.98)*tall*1.5+vec3(1.,.62,.36)*strip*.75+vec3(.30,.10,.05)*low*.4;
}
float fresnel(float c){ return .035+.965*pow(1.-clamp(c,0.,1.),5.); }

float skin(float s, float b){ return (s*.35+b*.65)/.45; }
float thread(float s, float b){ return s/.13*(1.-smoothstep(.10,.30,b)); }
float standing(vec2 p){ return skin(S(p).y,B(p).y); }

// What is spilt lies in a thin sheet: x is how far inside the sheet this point is, y how red.
vec2 pool(vec2 p){
  vec4 w=W(vec2(p.x,.002));
  float deep=.021*smoothstep(.004,.15,w.y)*(.72+.5*wave(p.x*17.+3.));
  return vec2(deep*(p.y>0.?.62:1.)-abs(p.y),clamp(w.w/max(w.y,.0001),0.,1.));
}

vec3 scene(vec2 p, float px){
  vec3 c=backdrop(p);
  if(p.y<BACK){
    float h=clamp(p.y/BACK,0.,1.);
    c=backdrop(vec2(p.x,BACK*2.-p.y))*(.30+.35*h)+vec3(.0012,.0018,.0020);
    c+=vec3(.30,.50,.52)*smoothstep(px*1.6,0.,abs(p.y-BACK))*.10*bell(p.x*2.6+.2);
    vec2 l=pool(p); float a=smoothstep(-px,px,l.x);
    c=mix(c,mix(c*.8*through(l.y,.6),own(l.y)*.3,dense(l.y)),a);
    c+=shine(l.y)*shine(l.y)*.5*a*smoothstep(.0022,0.,l.x)*.35;
  }
  float held=0., off=0.;
  for(int k=0;k<3;k++){
    vec2 d=p-pose[k].xy; float s=pose[k].z, co=pose[k].w;
    vec2 l=vec2(d.x*co-d.y*s,d.x*s+d.y*co);
    if(abs(l.x)>R||l.y<BASE||l.y>BASE+span[k].x) continue;
    vec2 uv=vec2(abs(l.x)/R,(l.y-BASE)/span[k].x), e=vec2(1./160.,1./480.);
    vec4 f=textureLod(shape,vec3(uv,k),0.);
    vec4 turn=textureLod(turned,vec2(uv.y,(float(k)+.5)/3.),0.);
    float side=l.x<0.?-1.:1.;
    float lip=span[k].y, aa=px*.75;
    float body=smoothstep(aa,-aa,f.z), inner=smoothstep(aa,-aa,f.y)*smoothstep(lip+aa,lip-aa,l.y);
    float rin=max(turn.x,.001), rout=max(turn.y,.001);
    float u=clamp(l.x/rin,-1.,1.), uo=clamp(l.x/rout,-1.,1.);
    vec2 across=vec2(co,-s), up=vec2(s,co);

    // Empty glass bends what is behind it only at its edges.
    if(body>0.&&p.y>=0.){ vec2 q=p-across*uo*uo*uo*.10; q.y=max(q.y,BACK); c=mix(c,backdrop(q)*(p.y<BACK?.7:1.),body*.8*smoothstep(.3,.9,abs(uo))); }

    if(inner>0.){
      // Near the wall, read the field a little further in: the drops stop short of the glass.
      vec2 g=vec2(textureLod(shape,vec3(uv+vec2(e.x,0),k),0.).y-textureLod(shape,vec3(uv-vec2(e.x,0),k),0.).y,(textureLod(shape,vec3(uv+vec2(0,e.y),k),0.).y-textureLod(shape,vec3(uv-vec2(0,e.y),k),0.).y)*(R/160.)/(span[k].x/480.));
      g/=max(length(g),1e-4); g.x*=side;
      vec2 at=l-g*max(f.y+min(.0085,rin*.7),0.);
      vec2 q=pose[k].xy+across*at.x+up*at.y;
      float bend=sqrt(max(1.-u*u,0.));
      // You look down on it slightly: the near edge of the surface sits lower than the far one.
      float dip=min(rin,.04)*.10*bend*abs(co);
      float near=standing(q+vec2(0,dip)), far=standing(q-vec2(0,dip));
      // A gap between drops with drink above and below it is not a surface.
      if(min(near,far)<1.1){ float shut=max(min(standing(q+vec2(0,.0055)),standing(q-vec2(0,l.y-base[k].x<.010?0.:.0055))),min(standing(q+vec2(0,.004)),l.y-base[k].x<.010?2.:standing(q-vec2(0,.005)))); if(shut>1.){ near=max(near,1.4); far=max(far,1.4); } }
      float w=max(fwidth(near),.02);
      float front=smoothstep(1.-w,1.+w,near), top=smoothstep(1.-w,1.+w,far)*(1.-front);
      if(front+top>0.){
        vec4 a0=S(q), b0=B(q);
        float red=clamp((a0.w*.6+b0.w*.4)/max(a0.y*.6+b0.y*.4,.001),0.,1.), blend=4.*red*(1.-red);
        if(blend>.02){
          vec2 fold=q+folds(l)*.0105*sqrt(blend); vec4 a1=S(fold), b1=B(fold);
          red=clamp((a1.w*.75+b1.w*.25)/max(a1.y*.75+b1.y*.25,.001),0.,1.); q=mix(q,fold,.8);
        }
        // Streaks have relief: light rakes across the changes in colour.
        vec2 o=vec2(.0016,0); vec4 a=S(q+o.xy),b=S(q-o.xy),t=S(q+o.yx),m=S(q-o.yx);
        vec2 relief=vec2(a.w/max(a.y,.01)-b.w/max(b.y,.01),t.w/max(t.y,.01)-m.w/max(m.y,.01));
        vec3 n=normalize(vec3(across*u*.97+up*turn.z*.6-relief*1.2,bend+.08));
        float key=max(dot(n,normalize(vec3(-.70,.34,.55))),0.);
                // Light comes in from the left and dies on the way across.
        float reach=exp(-(u+1.)*(1.1+1.5*red))*1.15+.10;
        vec3 solid=own(red)*(.03+pow(key,1.9)*1.25)+shine(red)*shine(red)*vec3(.8,.9,1.)*pow(max(u,0.),8.)*.18;
        // Coloured drink lights up from inside; clear drink only bends what is behind it.
        vec3 pass=through(red,.35+bend*.9); float strong=1.-min(pass.r,min(pass.g,pass.b));
        vec3 lit=pass*pass*(reach*.42+.03)*strong*mix(.22+1.15*pow(abs(u),3.5)+.25*smoothstep(.1,.5,u)*smoothstep(.8,.5,u),1.,dense(red));
        // Spirit is a lens: what is behind it is upside down and squeezed towards the edges.
        vec2 inv=pose[k].xy+across*(-l.x*2.1-sign(u)*pow(abs(u),6.)*.12)+up*l.y; inv.y=max(inv.y,BACK*.5);
        vec3 spirit=backdrop(inv)*1.7+vec3(.45,.62,.63)*bell((abs(u)-.93)/.030)*(u<0.?.20:.10)*(.5+.5*wave(l.y*34.))
          -backdrop(p)*.5*bell((abs(u)-.80)/.10);
        spirit=max(spirit,0.);
        vec3 drink=mix(spirit*pass+lit,solid,dense(red));
        vec3 lid=mix((backdrop(p)*1.3+vec3(.010,.016,.017))*through(red,.7)+pass*strong*.05,own(red),dense(red))*(1.1-.5*u)+room(normalize(vec3(-.52+.55*u,.6,.5)))*.10;
        // Where the drink climbs the glass it catches one hard line of light.
        float line=smoothstep(w*2.2,0.,abs(near-1.-w))*(.25+.75*smoothstep(.9,-.9,u));
        c=mix(c,drink,front*inner); c=mix(c,lid,top*inner);
        c+=shine(red)*line*inner*.72;
        float gas=mix(fizz.x,fizz.y,red);
        if(gas>.05) c+=mix(vec3(.8,.9,.8),shine(red),.5)*bubbles(l,px)*front*inner*gas*bend*(.12+.30*smoothstep(1.,-.8,u));
      }
    }

    held=max(held,body*smoothstep(lip+aa,lip-aa,l.y));
    // The one-drop film that creeps up a wall is too thin to see.
    off=max(off,smoothstep(.0016,.0036,-f.y));
    if(body>0.){
      float bo=sqrt(max(1.-uo*uo,0.));
      vec3 n=normalize(vec3(across*uo*.985+up*turn.w*.8,bo+.01));
      float solid=smoothstep(aa,-aa,f.x);
      vec3 mirror=room(reflect(vec3(0,0,-1),n));
      c=c*(1.-solid*.35)+mirror*(fresnel(n.z)*.9+.045)*body;
      // Light trapped in the thickness of the wall: a white thread and an orange one, never quite
      // straight, brighter where the glass turns.
      float in_=clamp(-f.z/.0032,0.,1.), sway=wave(l.y*31.+float(k)*7.)-.5, lit=l.x<0.?1.:.45;
      float bright=(.30+.95*pow(wave(l.y*23.+float(k)*5.+(l.x<0.?0.:9.)),2.)+2.2*abs(turn.w)*bo)*smoothstep(lip+.002,lip-.004,l.y);
      float wall=solid*smoothstep(.0,.0006,-f.z)*smoothstep(.014,.020,l.y)*(base[k].y>0.&&l.y<base[k].x?.55:1.);
      c+=vec3(.86,1.,.97)*bell((in_-.30-.22*sway)/.11)*wall*bright*lit*.62;
      c+=vec3(1.,.38,.12)*bell((in_-.72+.20*sway)/.09)*wall*bright*(1.45-lit)*.26;
      // The floor of it is thick, and holds the drink's colour.
      float foot=body*smoothstep(base[k].x+.0025,base[k].x,l.y)*(base[k].y>0.?smoothstep(base[k].x-.014,base[k].x,l.y):1.), plain=base[k].y>0.?0.:foot;
      vec3 stain=thrown(fill[k].y)*.8*min(fill[k].x*4.,1.);
      c+=foot*bo*stain*(.4+.8*smoothstep(-1.,.6,uo));
      c+=plain*(vec3(.80,.98,.95)*bell((l.y-.0045-.0030*bo)/.00055)*.30*smoothstep(.95,-.5,uo)+vec3(1.,.42,.16)*bell((l.y-.0100-.0016*bo)/.0005)*.16*smoothstep(-.6,.9,uo)+vec3(.5,.6,.6)*bell((l.y-.0022)/.0007)*.10);
      if(span[k].w>=0.){
        // Printed on the bottle, so it turns and foreshortens with it.
        float w=asin(clamp(uo,-1.,1.))*rout;
        vec2 t=vec2(w/.064+.5,(l.y-.045)/.064);
        if(t.x>.01&&t.x<.99&&t.y>.01&&t.y<.99){
          float ink=texture(print,vec2((t.x+span[k].w)*.5,1.-t.y)).r;
          vec2 m=smoothstep(vec2(.01),vec2(.05),min(t,1.-t));
          c=mix(c,vec3(.74,.73,.68)*(.12+.88*smoothstep(.95,-.6,uo)),ink*.95*m.x*m.y);
        }
      }
    }
    if(base[k].y>0.){ // A foot is a disc, seen from a little above.
      float r=base[k].y, flatf=max(r*.085*abs(co),.0003); vec2 q=vec2(l.x,l.y-flatf-.0006); float e0=length(q/vec2(r,flatf));
      float d0=abs(e0-1.)/max(length(q/vec2(r*r,flatf*flatf)),1e-3)*e0;
      c+=vec3(.80,.98,.95)*smoothstep(.0006+px,.0001,d0)*(.10+.55*pow(smoothstep(.7,-1.,q.x/r),2.)+.25*smoothstep(.6,1.,q.x/r))*smoothstep(.2,.7,co)*smoothstep(r+.0012,r+.0003,abs(q.x));
      c+=thrown(fill[k].y)*min(fill[k].x*2.,1.)*smoothstep(1.,.2,e0)*.5;
    }
    // The rim is a ring.
    float flat_=max(span[k].z*.105*max(co,0.),.0003), rr=span[k].z+.0011;
    vec2 ring=vec2(l.x,l.y-lip+.0008);
    float el=abs(length(ring/vec2(rr,flat_))-1.)/max(length(ring/vec2(rr*rr,flat_*flat_)),1e-3)*length(ring/vec2(rr,flat_));
    c+=vec3(.90,1.,.98)*smoothstep(.0008+px,.0001,el)*(.12+.95*pow(smoothstep(.6,-1.,ring.x/rr),2.)+.35*smoothstep(.7,1.,ring.x/rr))*smoothstep(.1,.5,co)*smoothstep(rr+.0012,rr+.0003,abs(ring.x));
  }

  // Loose drink: in the air, on the rim, and drops of it inside a glass. What is just leaving a
  // vessel still counts as in it, so it is drawn wherever there is no glass.
  vec4 f=S(p), fb=B(p); float out_=1.-held;
  float body=max(max(skin(f.x+f.y*out_,fb.x+fb.y*out_),thread(f.x+f.y*out_,fb.x+fb.y*out_)),thread(f.y,fb.y)*.8*held*off);
  float w=max(fwidth(body),.03), a=smoothstep(1.-w,1.+w,body);
  if(a>0.){
    // Three scales of roundness, so a drop, a thread and a great swinging mass all look full.
    vec2 o=vec2(.0012,0), oo=vec2(.003,0), ooo=vec2(.007,0);
    #define SOFT(t,q) (1.-exp(-(t(q).x+t(q).y)*2.2))
    #define FAR(q) (1.-exp(-W(q).x*2.2))
    vec2 g=vec2(SOFT(S,p+o.xy)-SOFT(S,p-o.xy),SOFT(S,p+o.yx)-SOFT(S,p-o.yx))/.0024*.0016
          +vec2(SOFT(B,p+oo.xy)-SOFT(B,p-oo.xy),SOFT(B,p+oo.yx)-SOFT(B,p-oo.yx))/.006*.0065
          +vec2(FAR(p+ooo.xy)-FAR(p-ooo.xy),FAR(p+ooo.yx)-FAR(p-ooo.yx))/.014*.034;
    vec3 n=normalize(vec3(-g,.62));
    float red=clamp((f.z+f.w)/max(f.x+f.y,.001),0.,1.);
    float key=max(dot(n,normalize(vec3(-.50,.62,.60))),0.), rim=pow(1.-n.z,2.);
    vec3 r=reflect(vec3(0,0,-1),n);
    vec3 pass=through(red,.55), solid=own(red)*1.65*(.02+pow(key,1.9)*1.15)+shine(red)*shine(red)*1.2*rim*(.08+.5*smoothstep(.2,-1.,n.y));
    vec3 clear=backdrop(p-n.xy*.16)*1.25*pass+shine(red)*.30*rim*rim+pass*(1.-min(pass.r,min(pass.g,pass.b)))*(.05+.12*key);
    vec3 wet=mix(clear,solid,1.-exp(-dense(red)*7.))+room(r)*(.12+fresnel(n.z)*.8)+vec3(.95,1.,.98)*pow(key,120.)*2.6;
    c=mix(c,wet,a);
  }
  return c;
}

void main(){
  vec2 p=view.xy+(gl_FragCoord.xy/res-.5)*view.z*vec2(view.w,1.);
  float px=view.z/res.y;
  vec3 c;
  if(p.y>=0.) c=scene(p,px);
  else {
    // The bar is black and polished.
    float d=-p.y; vec2 l=pool(p); float a=smoothstep(-px,px,l.x);
    c=scene(vec2(p.x,d*1.02),px*(1.+min(d*30.*(1.-.8*a),2.)))*(.20+.16*a)*exp(-d*(22.-10.*a))+backdrop(vec2(p.x,.12+d))*.16*exp(-d*9.)+vec3(.0010,.0016,.0018);
    // Light that has been through a drink lands on the bar in its colour.
    for(int k=0;k<3;k++) if(fill[k].x>.02){
      float x=(p.x-pose[k].x-.010-d*.42)/(.024+d*.12), dark=max(1.-pose[k].y*14.,0.);
      c+=thrown(fill[k].y)*bell(x)*(.55+.9*bell((x-.25)*3.5))*exp(-d*26.)*min(fill[k].x*2.5,1.)*dark*(1.-a*.7);
    }
    c=mix(c,c*.75*through(l.y,.6)+own(l.y)*.26*dense(l.y),a);
    c+=shine(l.y)*shine(l.y)*.6*a*smoothstep(.0026,0.,l.x)*(.12+.5*wave(p.x*23.));
  }
  // Your hand, when it is in the drink.
  c+=vec3(.8,.9,.88)*hold*smoothstep(px*1.6,0.,abs(length(p-hand)-.009))*.3;
  color=vec4(max(c,0.),1);
}`

// Highlights spill a little into what is around them, redder the further they get, as on film.
const FILM = `#version 300 es
precision highp float; out vec4 color; uniform sampler2D light; uniform vec2 res;
vec3 blur(vec2 uv, float lod){
  vec2 o=exp2(lod)/res*.75;
  return .25*(textureLod(light,uv+o*vec2(1,.4),lod)+textureLod(light,uv+o*vec2(-.4,1),lod)+textureLod(light,uv+o*vec2(-1,-.4),lod)+textureLod(light,uv+o*vec2(.4,-1),lod)).rgb;
}
void main(){
  vec2 uv=gl_FragCoord.xy/res; float s=log2(res.y/2160.);
  vec3 c=texelFetch(light,ivec2(gl_FragCoord.xy),0).rgb;
  c+=blur(uv,3.+s)*.050+blur(uv,4.5+s)*vec3(.050,.040,.036)+blur(uv,6.+s)*vec3(.060,.034,.028)+blur(uv,7.3+s)*vec3(.050,.026,.022);
  c*=1.45; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  color=vec4(c,1);
}`

export function stage(canvas, { sr, sz }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' })
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('This needs a browser with WebGL2.')
  const program = (v, f) => {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const at = {}; return { use: () => gl.useProgram(p), at: n => at[n] ??= gl.getUniformLocation(p, n) }
  }
  const splat = program(DROP, SPLAT), scene = program(FULL, SCENE), film = program(FULL, FILM)
  const texture = (unit, kind = gl.TEXTURE_2D, min = gl.LINEAR) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, k, v)
    return t
  }
  const layer = unit => { const t = texture(unit), f = gl.createFramebuffer(); return { unit, t, f, w: 0, h: 0 } }
  const sharp = layer(0), soft = layer(1), wide = layer(4), light = layer(6)
  gl.bindTexture(gl.TEXTURE_2D, light.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  texture(2, gl.TEXTURE_2D_ARRAY)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, sr, sz, 3)
  texture(3, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR)
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  texture(5)

  let spans = [], bases = [], drink = null
  function set(vessels, next, label) {
    drink = next; spans = vessels.map(({ shape: [tall, lip, r], label }) => [tall, lip, r, label]); bases = vessels.map(({ shape }) => [shape[4], shape[5]])
    gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, label); gl.generateMipmap(gl.TEXTURE_2D)
    // Inside and outside radius at each height, and how steeply each is changing.
    const rows = new Float32Array(vessels.length * sz * 4)
    vessels.forEach(({ field, shape: [tall] }, k) => {
      gl.activeTexture(gl.TEXTURE2); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, sr, sz, 1, gl.RGBA, gl.FLOAT, field)
      const at = (j, c) => { let r = 0; for (let i = 1; i < sr; i++) { const a = field[(j * sr + i - 1) * 4 + c], b = field[(j * sr + i) * 4 + c]; if (a < 0 && b >= 0) r = (i - .5 + a / (a - b)) / sr * .056 } return r }
      for (let j = 0; j < sz; j++) { rows[(k * sz + j) * 4] = at(j, 1); rows[(k * sz + j) * 4 + 1] = at(j, 2) }
      for (const c of [0, 1]) for (let j = 4; j < sz - 4; j++) {
        const a = rows[(k * sz + j - 4) * 4 + c], b = rows[(k * sz + j + 4) * 4 + c]
        rows[(k * sz + j) * 4 + 2 + c] = a && b ? Math.max(-1, Math.min(1, (a - b) / (8 * tall / sz))) : 0
      }
    })
    gl.activeTexture(gl.TEXTURE5); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, sz, vessels.length, 0, gl.RGBA, gl.FLOAT, rows)
  }

  const empty = gl.createVertexArray(), drops = gl.createVertexArray(), buffer = gl.createBuffer()
  gl.bindVertexArray(drops); gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (const i of [0, 1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1) }
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 48, 16); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_INT, 48, 20)

  const fit = (l, w, h) => {
    if (l.w === w && l.h === h) return
    l.w = w; l.h = h; gl.activeTexture(gl.TEXTURE0 + l.unit)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, l.t, 0)
  }
  const draw = (data, count, s) => {
    const { width: w, height: h } = canvas
    fit(sharp, w >> 1, h >> 1); fit(soft, w >> 2, h >> 2); fit(wide, w >> 3, h >> 3); fit(light, w, h)
    gl.bindVertexArray(drops); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
    splat.use(); gl.uniform4fv(splat.at('view'), s.view)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    for (const [l, size] of [[sharp, .0056], [soft, .0125], [wide, .031]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.viewport(0, 0, l.w, l.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(splat.at('size'), size); gl.uniform1f(splat.at('lying'), l === wide ? 1 : 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, light.f); gl.viewport(0, 0, w, h)
    gl.bindVertexArray(empty); scene.use()
    gl.uniform1i(scene.at('sharp'), 0); gl.uniform1i(scene.at('soft'), 1); gl.uniform1i(scene.at('shape'), 2); gl.uniform1i(scene.at('print'), 3); gl.uniform1i(scene.at('wide'), 4); gl.uniform1i(scene.at('turned'), 5)
    gl.uniform4fv(scene.at('view'), s.view); gl.uniform2f(scene.at('res'), w, h)
    gl.uniform4fv(scene.at('pose'), s.pose); gl.uniform4fv(scene.at('span'), spans.flat())
    const { left, right } = drink; for (const n of ['tint', 'body', 'glow']) gl.uniform3fv(scene.at(n), [...left[n], ...right[n]])
    gl.uniform2f(scene.at('murk'), left.murk, right.murk); gl.uniform2f(scene.at('fizz'), left.fizz, right.fizz); gl.uniform1f(scene.at('cloud'), drink.cloud); gl.uniform2fv(scene.at('base'), bases.flat())
    gl.uniform2fv(scene.at('fill'), s.fill); gl.uniform2fv(scene.at('hand'), s.hand); gl.uniform1f(scene.at('hold'), s.hold); gl.uniform1f(scene.at('time'), s.time)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.activeTexture(gl.TEXTURE6); gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); film.use(); gl.uniform1i(film.at('light'), 6); gl.uniform2f(film.at('res'), w, h)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return Object.assign(draw, { set })
}
