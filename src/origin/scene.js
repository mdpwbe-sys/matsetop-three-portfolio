import {makeMatte,accents,choreography,smooth} from './layers.js'

const quad=`
vec2 corner(){
  return vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1);
}
`
const spaceVS=quad+`
out vec2 uv;
void main(){
  uv=corner();
  gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`
const spaceFS=`
in vec2 uv;
uniform vec2 size;
uniform sampler2D dust;
uniform float height,phase,light;
out vec4 colour;
float cloud(vec2 p){
  mat2 r=mat2(1.63,-1.23,1.23,1.63);
  float v=0.;
  float a=.55;
  for(int i=0;i<5;i++){
    v+=a*texture(dust,p/256.).r;
    p=r*p+11.7;
    a*=.5;
  }
  return v;
}
void main(){
  vec2 p=(uv-.5)*size/size.y;
  vec2 q=vec2(abs(p.x),p.y);
  float f=cloud(p*5.7+vec2(7.21,17.)+phase*vec2(.11,-.03));
  float mist=cloud(p*16.+f*4.+vec2(109.,71.));
  float arch=exp(-pow(abs(q.y-.31+q.x*.63+(f-.5)*.4),2.)*13.);
  float halo=exp(-dot(p,p)*3.);
  float veil=(.26+.74*arch)*mist*mist*(.23+1.6*f)*smoothstep(.1,.55,q.x);
  float aperture=1.-.72*smoothstep(.35,1.24,length(p));
  float shade=1.-smoothstep(height-.03,height+.12,uv.y);
  vec3 c=vec3(1.,4.,10.)+aperture*(vec3(1.,10.,17.)*halo+vec3(4.,25.,44.)*veil+vec3(0.,6.,11.)*arch);
  c=mix(vec3(1.,4.,10.),c,shade*light);
  float grain=texelFetch(dust,ivec2(gl_FragCoord.xy)&255,0).r-.5;
  colour=vec4((c+grain*1.65)/255.,1.);
}`
const starVS=`
layout(location=0) in vec4 seed;
uniform float dpr,phase,elapsed,light,horizon,portrait;
uniform vec2 size,drift;
out vec3 tint;
out float flare;
out float motes;
void main(){
  vec2 pt=seed.xy;
  float depth=seed.z;
  motes=step(.73,seed.w);
  vec2 flow=vec2(sin(elapsed*.21+seed.x*415.),cos(elapsed*.14+seed.y*131.));
  pt+=flow*(.002+motes*.012)*depth;
  pt=(pt-.5)*(1.+phase*(.22+.66*motes)*depth)+.5+(drift*(.003+motes*.011)+vec2(0.,-.024)*phase)*depth;
  vec2 axis=(pt-.5)*size/size.y;
  float outside=smoothstep(.25,.57,length(axis)*mix(1.,1.4,portrait));
  float intensity=mix(.17,.95,outside)*(.64+.32*sin(elapsed*(.26+depth*.46)+seed.w*6.28));
  intensity*=1.-smoothstep(horizon-.025,horizon+.07,pt.y);
  flare=smoothstep(.974,1.,depth);
  float radius=(1.05+depth*depth*2.15+flare*10.+motes*depth*3.2)*dpr;
  gl_PointSize=radius;
  gl_Position=vec4(pt*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  tint=mix(vec3(.33,.64,1.),vec3(.96,.96,1.),seed.w)*intensity*light;
}`
const starFS=`
in vec3 tint;
in float flare;
in float motes;
out vec4 colour;
void main(){
  vec2 q=abs(gl_PointCoord*2.-1.);
  float r=dot(q,q);
  float star=exp(-r*(4.+flare*78.))+.18*flare*exp(-r*3.);
  star+=.45*flare*exp(-20.*min(q.x,q.y))*max(0.,1.-length(q));
  colour=vec4(tint*star*(1.-motes*.43),0.);
}`

// Perspective projection of individual planes about their own source pivots.
// The P recedes along camera Z, while the other letters tilt towards the eye.
const layerVS=quad+`
uniform vec4 rect,pose;
uniform vec3 move;
uniform vec2 screen,tilt,pivot;
uniform float roll;
out vec2 pixel;
void main(){
  pixel=rect.xy+rect.zw*corner();
  vec2 q=pixel-pivot;
  vec2 cs=cos(tilt), sn=sin(tilt);
  vec3 v=vec3(q.x*cs.y+q.y*sn.x*sn.y,q.y*cs.x,q.y*sn.x*cs.y-q.x*sn.y);
  v.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*v.xy;
  v+=move;
  float w=1.-v.z/1120.;
  vec2 pos=(pose.xy-screen*.5+(pivot-vec2(768.,pose.w))*pose.z)*w+v.xy*pose.z;
  gl_Position=vec4(pos*vec2(2.,-2.)/screen,0.,w);
}`
const layerFS=`
in vec2 pixel;
uniform sampler2D source,matte,wordmark;
uniform float opacity,elapsed,shine,travel;
uniform vec2 orbitShift,coreShift,shutter;
uniform float orbitRoll,polish,ground;
uniform vec3 copyEdge;
uniform int part;
out vec4 colour;
void main(){
  const vec2 texels=vec2(1536.,1024.);
  const vec2 masks=vec2(1536.,1440.);
  vec2 sampleAt=pixel;
  float gold=0.;
  float coverage=1.;
  if(part==2){
    // Sample the original plate at different depths. The optical axis is
    // shared; a neutral pointer at the end of the entrance is the master.
    vec3 fields=texture(matte,(pixel+vec2(0.,720.))/masks).rgb;
    vec2 local=pixel-vec2(768.,374.);
    float rim=smoothstep(247.,290.,length(local*vec2(1.,1.1)))*fields.r;
    vec2 turned=mat2(cos(orbitRoll),-sin(orbitRoll),sin(orbitRoll),cos(orbitRoll))*local;
    sampleAt+=rim*(turned-local-orbitShift)-coreShift*fields.g;
    // Suppress any crossed pixels where the source ring is occluded.
    vec3 visible=texture(matte,(sampleAt+vec2(0.,720.))/masks).rgb;
    coverage=1.-rim*(1.-visible.r);
    gold=fields.b;
  }
  vec3 c=mix(vec3(.006,.03,.056),texture(source,sampleAt/texels,-.42).rgb,coverage);
  float x=pixel.x-768., y=pixel.y;
  if(part==6 && abs(x)<404.){
    c=texture(wordmark,(pixel-vec2(368.,709.))/vec2(800.,102.),-.35).rgb;
  }
  float mask=1.;
  float l=max(c.r,max(c.b,c.g));
  if(part==0){
    // Only the camera rolls. Coordinates within the original horizon
    // remain rigid, preserving the profile and all city lights.
    float skyline=y-x*x*.00026;
    mask=smoothstep(851.,875.,skyline)*(1.-smoothstep(1005.,1024.,y));
    mask*=1.-smoothstep(678.,768.,abs(x));
    float band=exp(-abs(y-885.-x*x*.00026)*.095);
    float pulse=sin(elapsed*.67+x*.006);
    c*=1.+band*(pulse*.05+travel*.105);
    colour=vec4(c*opacity*mask,mask*opacity);
    return;
  }
  // Dissolve travelling metal into the sky before it crosses the copy.
  vec2 room=smoothstep(vec2(0.),vec2(copyEdge.z),gl_FragCoord.xy-copyEdge.xy);
  float clearance=room.x*room.y;
  if(part==1 || part==2){
    mask*=1.-smoothstep(708.,715.,y);
    if(part==1){
      mask*=texture(matte,(pixel+vec2(0.,720.))/vec2(1536.,1440.)).r;
      float radius=length(vec2(x,(y-374.)*1.12));
      mask*=mix(smoothstep(248.,290.,radius),1.,travel);
    }
    float wave=sin(elapsed*.61+.008*x+.012*y);
    float blue=smoothstep(.08,.38,c.b-c.r);
    c+=c*blue*wave*.095;
    c+=vec3(.22,.62,1.)*blue*max(0.,1.-abs(x-shine*740.)/98.)*.34;
  } else if(part>=3 && part<=5) {
    vec3 channel=texture(matte,pixel/masks).rgb;
    mask=part==3?channel.r:part==4?channel.g:channel.b;
    if(dot(shutter,shutter)>.02){
      // Five exposure taps, pre-multiplied by the silhouette so no
      // neighbouring piece leaks through a D counter during travel.
      vec3 weights=part==3?vec3(1.,0.,0.):part==4?vec3(0.,1.,0.):vec3(0.,0.,1.);
      vec3 exposed=c*mask*3.;
      float total=mask*3.;
      for(int k=-2;k<=2;k++){
        if(k==0)continue;
        vec2 tap=pixel+shutter*float(k);
        float weight=dot(texture(matte,tap/masks).rgb,weights);
        exposed+=weight*texture(source,tap/texels).rgb;
        total+=weight;
      }
      mask=total/7.;
      c=exposed/max(total,.001);
    }
    if(part==3 && y>450.)mask*=smoothstep(ground,ground+42.,gl_FragCoord.y);
    c*=1.-travel*.13;
  } else if(part==6){
    mask=smoothstep(709.,717.,y)*(1.-smoothstep(798.,811.,y));
  } else if(part==7){
    mask=smoothstep(813.,823.,y)*(1.-smoothstep(849.,855.,y));
  }
  // Fade into the night along dark pixels, keeping original metal opaque.
  float visibility=smoothstep(.062,.21,l);
  float edge=smoothstep(.099,.2,l);
  if(part==2){
    // At rest let even the dark reflections through, softening the four
    // boundaries in the sky instead of keying out the black metal.
    float region=(1.-smoothstep(357.,507.,abs(x)))*smoothstep(0.,55.,y)*(1.-smoothstep(648.,710.,y));
    edge=max(edge,region);
  }
  if(part==8) mask*=1.-texture(matte,pixel/vec2(1536.,1440.)).r;
  if(part==1 || part==2) mask*=smoothstep(0.,24.,y);
  float line=abs(x+.34*(y-400.)-shine*740.);
  float bevel=smoothstep(.017,.19,fwidth(l));
  float glint=(1.-smoothstep(0.,116.,line))*.27+(1.-smoothstep(0.,25.,line))*(.08+bevel*.62);
  c+=mix(vec3(.23,.36,.48),vec3(.47,.37,.22),smoothstep(.42,.88,c.r))*visibility*glint*polish;
  if(part==8 && y<300.)gold=1.;
  float sparkle=pow(max(0.,cos(elapsed*1.61+x*.012)),14.);
  c+=gold*vec3(.40,.27,.12)*visibility*(.12+sparkle);
  float gain=mask*opacity*clearance;
  colour=vec4(c*gain*edge,gain*edge);
}`

function program(gl,vertex,fragment) {
  const p=gl.createProgram()
  for(const [type,body] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+body)
    gl.compileShader(sh)
    gl.attachShader(p,sh)
    gl.deleteShader(sh)
  }
  gl.linkProgram(p)
  return p
}

function uniforms(gl,p){
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) {
    const log=gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join(' ')
    throw Error(log+gl.getProgramInfoLog(p))
  }
  const u={}
  const count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
  for(let i=0;i<count;i++){
    const name=gl.getActiveUniform(p,i).name
    u[name]=gl.getUniformLocation(p,name)
  }
  return {p,u}
}

// One lettering master for the poster and the lit, animated nameplate.
function makeWordmark(){
  const svg=document.getElementById('matsetop')
  const canvas=document.createElement('canvas')
  canvas.width=1600
  canvas.height=204
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.scale(2,2)
  const gradient=ctx.createLinearGradient(0,8,0,99)
  for(const stop of svg.querySelectorAll('stop'))
    gradient.addColorStop(stop.offset.baseVal,stop.getAttribute('stop-color'))
  const group=svg.querySelector('g')
  ctx.fillStyle=gradient
  ctx.strokeStyle=group.getAttribute('stroke')
  ctx.lineWidth=Number(group.getAttribute('stroke-width'))
  ctx.lineJoin='round'
  for(const glyph of group.querySelectorAll('path')){
    const shape=new Path2D(glyph.getAttribute('d'))
    ctx.fill(shape,'evenodd')
    ctx.stroke(shape)
  }
  return canvas
}

/**
 * @param {WebGL2RenderingContext} gl
 * @param {HTMLImageElement} source
 * @param {HTMLImageElement} starsImage
 */
export async function createScene(gl,source,starsImage){
  // Rasterize the canvas sources before issuing GPU shader work. Some
  // drivers otherwise wait for pending links on the first 2D canvas fill.
  // Composite once at the native resolution. The stars then follow the
  // same accent masks and specular pass as the rest of the original crest.
  const plate=document.createElement('canvas')
  plate.width=source.naturalWidth
  plate.height=source.naturalHeight
  const ctx=plate.getContext('2d',{alpha:false})
  ctx.drawImage(source,0,0)
  ctx.drawImage(starsImage,0,0)
  const matte=makeMatte()
  const wordmark=makeWordmark()
  const parallel=gl.getExtension('KHR_parallel_shader_compile')
  // Submit every link before querying results to avoid serial compilation.
  const programs=[
    program(gl,spaceVS,spaceFS),
    program(gl,starVS,starFS),
    program(gl,layerVS,layerFS)
  ]
  gl.flush()
  const textures=[]
  function upload(unit,image){
    const tex=gl.createTexture()
    textures.push(tex)
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,tex)
    for(const dir of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,dir,unit===2?gl.REPEAT:gl.CLAMP_TO_EDGE)
    if(unit===2){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,image)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    }else{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    }
  }
  let seed=317831
  function random(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296 }
  upload(0,plate)
  upload(1,matte)
  const noise=new Uint8Array(256*256)
  for(let i=0;i<noise.length;i++)noise[i]=random()*256
  upload(2,noise)
  upload(3,wordmark)
  const seeds=new Float32Array(4*3200)
  for(let i=0;i<seeds.length;i++)seeds[i]=random()
  const vbo=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
  gl.bufferData(gl.ARRAY_BUFFER,seeds,gl.STATIC_DRAW)
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0)
  gl.enableVertexAttribArray(0)
  gl.disable(gl.DEPTH_TEST)
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  function dispose(){
    for(const t of textures)gl.deleteTexture(t)
    for(const p of programs)gl.deleteProgram(p)
    gl.deleteBuffer(vbo)
  }
  let linked
  try{
    if(parallel){
      // A broken completion hint must never leave the intro waiting forever.
      const pending=p=>!gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)
      for(let i=0;i<120 && !gl.isContextLost() && programs.some(pending);i++){
        await new Promise(resolve=>setTimeout(resolve,8))
      }
    }
    if(gl.isContextLost())throw Error('WebGL context lost')
    linked=programs.map(p=>uniforms(gl,p))
  }catch(error){
    dispose()
    throw error
  }
  const [space,stars,layers]=linked
  // The hero grid supplies the same anchor to the poster and the GPU.
  // Only the emblem moves to that anchor. Earth keeps its original projection.
  function draw({w,h,dpr,intro,scroll,elapsed,drift,centerX,centerY,scale,horizon,stacked,copyEdge,offset}){
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    if(gl.canvas.width!==width||gl.canvas.height!==height){
      gl.canvas.width=width
      gl.canvas.height=height
    }
    gl.viewport(0,0,width,height)
    function quad(){
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    gl.disable(gl.BLEND)
    const low=h<550 && w>h
    const earthScale=Math.max(w*1.065/1536,h*(low?1.12:1.28)/1536)
    if(stacked)centerY-=offset*.58
    const markY=centerY-76*scale
    const typeY=centerY+253*scale
    const state=choreography(intro,scroll)
    const {exit,retreat,lock,rings,stars:accentsAlpha,title,strap,earth,pieces}=state
    const settle=(1-intro)**3*(1-smooth(0,.52,scroll))
    const phase=scroll+settle*.27
    const light=1-smooth(.5,.96,scroll)*.5
    const altitude=horizon+h*(settle*.024+Math.sin(elapsed*.34)*.0013-scroll*(.25+.62*scroll))
    gl.useProgram(space.p)
    gl.uniform2f(space.u.size,w,h)
    gl.uniform1i(space.u.dust,2)
    gl.uniform1f(space.u.phase,phase)
    gl.uniform1f(space.u.light,light)
    gl.uniform1f(space.u.height,altitude/h+(1-altitude/h)*smooth(.585,.825,scroll))
    quad()
    gl.enable(gl.BLEND)
    gl.useProgram(stars.p)
    gl.uniform2f(stars.u.size,w,h)
    gl.uniform2f(stars.u.drift,drift[0],drift[1])
    gl.uniform1f(stars.u.phase,phase)
    gl.uniform1f(stars.u.light,light)
    gl.uniform1f(stars.u.dpr,dpr)
    gl.uniform1f(stars.u.elapsed,elapsed)
    gl.uniform1f(stars.u.portrait,1-smooth(.55,1,w/h))
    gl.uniform1f(stars.u.horizon,altitude/h+(1-altitude/h)*smooth(.585,.825,scroll))
    const points=Math.min(3200,Math.round(w*h/1170)+140)
    gl.drawArrays(gl.POINTS,0,points)
    const {u}=layers
    gl.useProgram(layers.p)
    gl.uniform2f(u.screen,w,h)
    gl.uniform1i(u.source,0)
    gl.uniform1i(u.matte,1)
    gl.uniform1i(u.wordmark,3)
    gl.uniform1f(u.elapsed,elapsed)
    const fade=stacked ? Math.min(20,scale*56) : scale*260
    const edgeX=stacked ? -fade : copyEdge-fade*(.73+.43*exit)
    const edgeY=stacked ? h-copyEdge+offset : -fade
    gl.uniform3f(u.copyEdge,edgeX*dpr,edgeY*dpr,fade*dpr)
    gl.uniform1f(u.ground,(h-altitude-12*earthScale)*dpr)
    const time=Math.max(0,elapsed-2.4)
    const contact=1-smooth(0,.19,exit)
    const sweep=smooth(2.1,5.7,time%9)
    const shine=intro<1 ? 2.4*smooth(.31,.935,intro)-1.2 : 1.2-sweep*2.4+drift[0]*.37
    const lean=[-drift[1]*.134*contact,drift[0]*.152*contact]
    const orbitRoll=.012*Math.sin(time*.28)
    const earthRoll=.0026*Math.sin(time*.16)
    const orbitShift=drift.map(t=>t*8*contact)
    const coreShift=drift.map(t=>t*6.8*contact)
    gl.uniform2f(u.orbitShift,...orbitShift)
    gl.uniform2f(u.coreShift,...coreShift)
    gl.uniform1f(u.orbitRoll,orbitRoll)
    gl.uniform1f(u.shine,shine)
    gl.uniform1f(u.polish,intro<1?1.26:1.)
    const mag=scale*(1-.087*settle)
    const mx=centerX+drift[0]*12*scale*contact,my=markY+drift[1]*12*scale*contact
    const stack=[mx,my,mag,374]
    function layer(part,rect,opacity,pose=stack,move=[0,0,0],pivot=[768,374],tilt=[0,0],travel=0,roll=0){
      if(opacity<.0005)return
      gl.uniform1i(u.part,part)
      gl.uniform4f(u.rect,...rect)
      gl.uniform4f(u.pose,...pose)
      gl.uniform2f(u.pivot,...pivot)
      gl.uniform3f(u.move,...move)
      gl.uniform2f(u.tilt,...tilt)
      gl.uniform1f(u.travel,travel)
      gl.uniform1f(u.roll,roll)
      const blur=part===3||part===4?smooth(.09,.68,exit)*2.1:0
      gl.uniform2f(u.shutter,part===4?blur:0,part===3?blur:0)
      gl.uniform1f(u.opacity,opacity)
      quad()
    }
    const crest=[260,0,1016,716]
    if(lock<1){
      const orbit=[mx,my,mag*(1+.31*(1-smooth(.01,.7,intro))+.75*retreat),374]
      const interior=smooth(.51,.68,intro)*(1-smooth(.015,.285,exit))
      layer(1,crest,rings,orbit,[...orbitShift,0],undefined,lean,interior,orbitRoll)
      for(const box of accents)layer(8,box,accentsAlpha,orbit,undefined,undefined,lean)
      for(const [i,g] of pieces.entries()){
        const [px,py]=i===4?coreShift:[0,0]
        const z=g.z+(g.pivot[1]-374)*lean[0]-(g.pivot[0]-768)*lean[1]
        layer(i<2?3:i<4?4:5,g.box,g.alpha,stack,[g.x+px,g.y+py,z],g.pivot,[g.rx+lean[0],g.ry+lean[1]],Math.abs(g.z)/2750)
      }
    }
    layer(2,crest,lock,stack,undefined,undefined,lean)
    layer(6,[185,709,1166,102],title,[centerX,typeY+scale*27*(1-title),scale*(1+.105*retreat),703])
    layer(7,[282,813,972,42],strap,[centerX,typeY+scale*26*(1-strap),scale*(1+.14*retreat),703])
    layer(0,[0,851,1536,173],earth,[w/2,altitude,earthScale*(1-.027*settle+.027*scroll),885],undefined,[768,885],undefined,exit,earthRoll)
  }
  return {draw,dispose}
}
