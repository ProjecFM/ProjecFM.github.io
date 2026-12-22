// Camera faces +Z toward the viewer. Work in radius units in the planet's equatorial frame.
const vertex = `attribute vec2 a;
varying vec2 pixel;
uniform vec4 frame;
void main(){ pixel = a * frame.xy + frame.zw; gl_Position = vec4(a,0.,1.); }`;
const fragment = `precision highp float;
uniform sampler2D clouds;
uniform float spin;
varying vec2 pixel;
const float tilt=.213;
const float pole=.97705;
const float cs=.8660254;
const float sn=.50;
const vec3 sunlight=vec3(-.421,.829,-.368);
float band(float x,float a,float b,float w){
  return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
}
float density(float r){
  float d=.21*band(r,1.22,1.46,.023)+.77*band(r,1.48,1.85,.006)+.60*band(r,1.89,2.13,.009);
  d+=.15*band(r,1.42,1.75,.08)+.31*band(r,1.80,1.85,.01)+.27*band(r,1.91,2.02,.019);
  d+=.35*band(r,2.176,2.185,.002)+.13*band(r,2.20,2.29,.04);
  d*=1.-.78*band(r,2.065,2.073,.003)-.54*band(r,1.70,1.718,.003)-.68*band(r,1.586,1.595,.003);
  float lines=.104*sin(122.3*r+.7*sin(50.*r))+.085*sin(309.2*r)+.10*sin(574.9*r)+.051*sin(852.*r);
  return clamp(d*(.87+lines),0.,1.);
}
void main(){
 vec2 p=mat2(cs,-sn,sn,cs)*pixel;
 float r=length(p);
 float z=sqrt(max(0.,1.-r*r));
 vec3 n=vec3(p,z);
 float facing=clamp(dot(normalize(n),sunlight),0.,1.);
 float edge=abs(r-1.);
 vec3 blue=vec3(.23,.53,1.);
 float lit=pow(facing,1.2);
 vec3 glow=blue*(.2*exp(-edge*5.)+.51*exp(-edge*32.)+1.2*exp(-edge*160.))*lit;
 vec4 outc=vec4(glow,glow.b);
 if(r<=1.){
    vec3 surface=vec3(p.x,pole*p.y+tilt*z,pole*z-tilt*p.y);
    vec2 uv=vec2(atan(surface.x,surface.z)/6.283185+.5+spin, .5-asin(clamp(surface.y,-1.,1.))/3.141593);
    vec3 tex=texture2D(clouds,uv).rgb;
    tex=clamp((tex-.46)*1.28+.46,0.,1.);
    float t=-surface.y/(sunlight.y*pole+sunlight.z*tilt);
    float shadow=t>0.?density(length(n+sunlight*t)):0.;
    float light=pow(facing,.8)*(1.-.76*shadow);
    vec3 base=vec3(.009,.019,.042)+tex*vec3(.018,.041,.064)*(.2+.8*z);
    vec3 color=base+tex*vec3(.87,.98,1.13)*light;
    color+=vec3(.23,.45,.88)*pow(1.-z,2.)*lit+glow;
    color+=vec3(.79,.90,1.)*lit*exp(-edge*77.);
    color+=vec3(.04,.08,.15)*pow(1.-z,2.);
    outc=vec4(color,1.);
 }
 vec3 point=vec3(p,-p.y*pole/tilt);
 float rad=length(point);
 if(rad<2.32 && rad>1.18 && (r>1. || point.z>z)){
   float depth=dot(point,sunlight);
   float penumbra=depth>0.?1.:smoothstep(.97,1.04,length(point-sunlight*depth));
   float d=density(rad);
   float angle=atan(point.z,point.x)+spin*3.;
   float grain=fract(sin(dot(vec2(rad,angle),vec2(155.2,227.1)))*361.2);
   vec3 dust=mix(vec3(.70,.80,.97),vec3(1.,.91,.77),smoothstep(1.35,1.91,rad));
   dust*= (.68+.31*d+.13*grain)*(.074+.926*penumbra);
   outc=vec4(dust*d+outc.rgb*(1.-d),d+(1.-d)*outc.a);
 }
 // A glint of sunlight grazing the atmosphere.
 vec2 delta=p-vec2(-.454,.894);
 float flare=length(delta);
 vec3 shine=vec3(.54,.79,1.)*(.23*exp(-flare*6.)+.47*exp(-flare*19.)+1.3*exp(-flare*78.));
 outc.rgb+=shine;
 outc.a=clamp(outc.a+shine.b,0.,1.);
 gl_FragColor=outc*(1.-smoothstep(1.20,1.279,abs(pixel.y)));
}`;

export function renderPlanet(canvas,still=false){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,preserveDrawingBuffer:still});
 if(!gl)return;
 const prog=gl.createProgram();
 for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,src);
   gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(prog,shader);
 }
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(prog,'a');
 gl.enableVertexAttribArray(a);
 gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const spin=gl.getUniformLocation(prog,'spin'),frame=gl.getUniformLocation(prog,'frame');
 const tex=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const img=new Image();
 img.onload=()=>{
   // A narrow crossfade across the meridian keeps the atlas seamless.
   const map=document.createElement('canvas');
   map.width=2048;map.height=1024;
   const cx=map.getContext('2d');
   cx.drawImage(img,0,0,2144,1024);
   for(let x=0;x<96;x++){
     cx.globalAlpha=1-x/96;
     cx.drawImage(img,(2048+x)/2144*img.width,0,img.width/2144,img.height,x,0,1,1024);
   }
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
   const reduce=matchMedia('(prefers-reduced-motion: reduce)');
   let rotation=.0,last=0,timer;
   function draw(){
     if(gl.isContextLost())return;
     const t=performance.now();
     if(!reduce.matches && last)rotation+=Math.min(t-last,200)*.000006;
     last=t;
     gl.uniform1f(spin,rotation%1);
     gl.drawArrays(gl.TRIANGLES,0,3);
     canvas.classList.add('rendered');
   }
   function fit(){
     // Render just the visible slice of the sphere and rings.
     const rect=canvas.parentElement.getBoundingClientRect();
     const w=rect.width,h=rect.height;
     const cut=still?1:Math.max(.1,Math.min(1,(innerWidth-rect.left)/w+.01));
     const k=still?1:Math.min(devicePixelRatio,1.6,1400/h);
     canvas.width=Math.round(w*k*cut);
     canvas.height=Math.round(h*k);
     canvas.style.width=cut*100+'%';
     gl.viewport(0,0,canvas.width,canvas.height);
     gl.uniform4f(frame,2.32*cut,1.28,2.32*(cut-1),0);
     draw();
   }
   function run(){
     clearInterval(timer);
     if(!document.hidden && !still && !reduce.matches)timer=setInterval(draw,65);
   }
   canvas.addEventListener('webglcontextlost',()=>{canvas.classList.remove('rendered');clearInterval(timer)});
   new ResizeObserver(fit).observe(canvas.parentElement);
   document.addEventListener('visibilitychange',run);
   reduce.addEventListener('change',run);
   fit();run();
 };
 img.src='./assets/clouds.webp';
}

export function sky(settings){
 const planet=document.querySelector('.planet'),sky=document.querySelector('.sky');
 if(settings.background)sky.style.backgroundImage='url("'+settings.background+'")';
 if(settings.planet){
   try{renderPlanet(planet.firstElementChild)}catch(err){console.warn(err)}
 }else planet.hidden=true;
 if(!settings.stars)return;
 const stars=document.querySelector('.stars');
 for(let i=0;i<95;i++){
   const s=document.createElement('i');
   s.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;animation-delay:-'+Math.random()*10+'s;animation-duration:'+(3+Math.random()*6)+'s';
   stars.append(s);
 }
 const meteor=document.createElement('b');
 stars.append(meteor);
 function shoot(){
   if(!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches){
     meteor.style.cssText='left:'+(26+Math.random()*60)+'%;top:'+Math.random()*39+'%';
     meteor.animate([{transform:'rotate(-32deg)',opacity:0},{opacity:.95,offset:.23},{transform:'rotate(-32deg) translateX(-36vw)',opacity:0}],{duration:1450,easing:'ease-out'});
   }
   setTimeout(shoot,9000+Math.random()*13000);
 }
 setTimeout(shoot,4200);
}
