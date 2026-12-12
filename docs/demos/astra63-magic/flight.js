'use strict'
const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
async function start(){
 const renderer = new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.05
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.05,160)
 const [sky,model]=await Promise.all([new T.TextureLoader().loadAsync(skyURL),new T.GLTFLoader().loadAsync(hullURL)])

 const pmrem=new T.PMREMGenerator(renderer), room=new T.RoomEnvironment()
 scene.environment=pmrem.fromScene(room,.04).texture
 room.dispose()
 pmrem.dispose()
 scene.environmentIntensity=.55
 scene.fog=new T.FogExp2(0x0b1628,.006)
 const key=new T.DirectionalLight('#c3ddff',2.45),rim=new T.DirectionalLight('#ffbb93',2.6)
 key.position.set(-5,7,-4)
 rim.position.set(6,3,-7)
 key.castShadow=true
 key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.1,far:23})
 key.shadow.normalBias=.018
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 const ship=model.scene.getObjectByName('Vessel'),canopy=model.scene.getObjectByName('Canopy')
 scene.add(key,rim,ship,camera)
 camera.add(canopy)
 canopy.visible=false
 const grain=new Uint8Array(128*128*4)
 T.MathUtils.seededRandom(29)
 for(let i=0;i<grain.length;i++)grain[i]=155+T.MathUtils.seededRandom()*100
 const rough=new T.DataTexture(grain,128,128)
 rough.wrapS=rough.wrapT=T.RepeatWrapping
 rough.needsUpdate=true
 scene.traverse(o=>{
   if(!o.isMesh)return
   o.castShadow=o.receiveShadow=true
   const m=o.material
   if(m.name==='shell'||m.name==='alloy'){
     m.roughness=.54
     m.roughnessMap=rough
     m.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vRoughnessMapUv=position.xz*1.7;')
     }
   }
   if(['ice','plasma','lamp'].includes(m.name)){
     m.emissive.set(m.name==='lamp'?'#ff3208':'#1185ff')
     m.color.set('#040911')
     m.emissiveIntensity=m.name==='plasma'?.92:1.75
   }
 })
 // A full-screen sky behind perspective-projected stellar trails.
 const space=new T.Scene()
 const fx={map:{value:sky},size:{value:new T.Vector2()},pan:{value:new T.Vector2()},time:{value:0},travel:{value:0},warp:{value:0},focus:{value:.22}}
 const screenVertex=`varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy*2.,1.,1.);}`
 const backdrop=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({
  uniforms:fx,depthWrite:false,vertexShader:screenVertex,fragmentShader:`
  uniform sampler2D map;
  uniform vec2 size,pan;
  uniform float warp,focus,time;
  varying vec2 vUv;
  void main(){
   float a=size.x/size.y, ratio=1.777;
   vec2 p=vUv-.5;
   vec2 d=(p-vec2(0.,focus*.5))*vec2(a,1.);
   float r=length(d);
   float limit=smoothstep(.71,1.,warp);
   vec2 uv0=.5+pan+p*min(vec2(1.),vec2(a/ratio,ratio/a))*(.96-.1*warp);
   vec2 v=d*vec2(1./ratio,1.);
   vec3 neb=texture2D(map,uv0).rgb;
   if(warp>.01){
    vec3 blur=vec3(0.);
    for(int i=1;i<=6;i++)blur+=texture2D(map,uv0-v*(float(i)*.08*warp)).rgb;
    neb=mix(neb,blur/6.,warp);
   }
   vec3 c=pow(max(neb,vec3(0.)),vec3(1.63))*.49;
   c*=mix(vec3(1.),vec3(.25,.55,1.3),warp)*(1.-limit*.65);
   c+=limit*vec3(.016,.09,.26)*exp(-r*4.);
   c+=vec3(.3,.69,1.)*(limit*limit*limit)*.00055/(.00028+r*r);
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   c*=1.-.52*smoothstep(.1,.8,length(p));
   gl_FragColor=vec4(c+.0009+grain*.0008,1.);
  }`}))
 backdrop.frustumCulled=false
 space.add(backdrop)
 const quad=new T.PlaneGeometry(),stars=new T.InstancedBufferGeometry()
 stars.index=quad.index
 stars.attributes=quad.attributes
 const random=()=>T.MathUtils.seededRandom()
 T.MathUtils.seededRandom(531)
 const seeds=new Float32Array(4000*4)
 for(let i=0;i<seeds.length;i++)seeds[i]=random()
 stars.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
 const field=new T.Mesh(stars,new T.ShaderMaterial({
  uniforms:fx,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`
  uniform float travel,warp,focus,time;
  uniform vec2 size,pan;
  attribute vec4 seed;
  varying vec2 vUv;
  varying vec3 tint;
  void main(){
   vUv=uv;
   float z=1.-fract(seed.z+travel*(.67+seed.w*.4));
   float angle=seed.x*6.2831853;
   vec2 dir=vec2(cos(angle),sin(angle));
   float radius=(.014+seed.y*1.25)/(z+.02);
   float power=pow(max(seed.w,1e-5),4.);
   float stretch=warp*warp;
   float wide=(.64+power*1.17+stretch*.48)*max(.8,size.y/950.);
   float len=wide+size.y*radius*min(.92,(.016+stretch*.49)*(.34+seed.w)/(z+.27));
   vec2 pos=dir*(radius*size.y+len*(position.x-.32))+vec2(-dir.y,dir.x)*position.y*wide*2.;
   gl_Position=vec4(pos*2./size+vec2(0.,focus),.999,1.);
   float shift=warp*(1.-smoothstep(.26,.86,radius));
   vec3 col=mix(vec3(.58,.8,1.),vec3(1.,.76,.54),step(.84,fract(seed.w*278.)));
   col=mix(col,mix(vec3(1.,.32,.16),vec3(.12,.49,1.),smoothstep(.04,.5,shift)),warp);
   tint=col*(.046+power*.78)*(1.-smoothstep(.68,1.,z))*smoothstep(0.,.09,z)*(.76+stretch*1.15);
  }`,
  fragmentShader:`
   varying vec2 vUv;
   varying vec3 tint;
   void main(){
    float dy=vUv.y-.5;
    float core=exp(-19.*dy*dy);
    vec3 outCol=tint*core*pow(max(vUv.x,1e-5),.8)*smoothstep(0.,.13,1.-vUv.x);
    gl_FragColor=vec4(clamp(outCol,0.,12.),1.);
   }`}))
 field.frustumCulled=false
 space.add(field)
 // Project engine flares from their physical nozzle centers.
 const plumes=new T.Group()
 ship.add(plumes)
 for(const x of [-1.84,0,1.84]){
  const jet=new T.Mesh(quad,new T.ShaderMaterial({
   uniforms:fx,transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
   vertexShader:`
    varying vec2 vUv;
    uniform float warp;
    void main(){
     vUv=vec2(uv.x-.5,.82-uv.y);
     vec4 origin=modelViewMatrix*vec4(0.,0.,0.,1.);
     vec4 axis=modelViewMatrix*vec4(0.,0.,1.,0.);
     float oz=abs(origin.z)<1e-4?-1e-4:origin.z;
     vec2 rawAlong=axis.xy-origin.xy*(axis.z/oz);
     float rawLen=length(rawAlong);
     vec2 along=rawLen>1e-4?rawAlong/rawLen:vec2(0.,-1.);
     vec2 offset=(vec2(-along.y,along.x)*vUv.x*7.+along*vUv.y*(10.+warp*15.))*length(axis.xyz);
     gl_Position=projectionMatrix*(origin+vec4(offset,0.,0.));
    }`,
   fragmentShader:`
    varying vec2 vUv;
    uniform float time,warp;
    void main(){
     float x=vUv.x*7.,y=vUv.y*(10.+warp*15.);
     float d=length(vec2(x,y));
     float flame=max(0.,vUv.y)*(.8+.2*sin(y*8.-time*20.));
     float w=.38+flame*.63+warp*.13;
     float jet=exp(-abs(x)/w*2.35-max(0.,vUv.y)*(12.-8.*warp))*smoothstep(-.4,.15,y);
     float ring=exp(-abs(d-.43)*28.);
     float flare=exp(-abs(y)*20.-abs(x)*1.25);
     float halo=exp(-d*1.84);
     vec3 blue=vec3(.012,.29,1.);
     float core=exp(-d*d*13.);
     vec3 glow=blue*(halo*.54+ring*.7+flare*1.25+jet*1.6)+vec3(.26,.86,1.)*(jet*1.15+core*3.1);
     vec3 finalGlow=glow*(1.+warp*.63+.04*sin(time*31.))*(1.-smoothstep(.58,.82,vUv.y));
     gl_FragColor=vec4(clamp(finalGlow,0.,12.),1.);
    }`
  }))
  jet.position.set(x,0,x?2.71:2.94)
  jet.scale.setScalar(x?.86:1)
  jet.renderOrder=10
  plumes.add(jet)
 }
 const composer=new T.EffectComposer(renderer)
 composer.addPass(new T.RenderPass(space,camera))
 const hullPass=new T.RenderPass(scene,camera)
 hullPass.clear=false
 composer.addPass(hullPass)
 const ao=new T.SSAOPass(scene,camera,512,512,12)
 ao.kernelRadius=.43
 ao.minDistance=.00012
 ao.maxDistance=.015
 const bloom=new T.UnrealBloomPass(new T.Vector2(512,512),.33,.45,.9)
 composer.addPass(ao)
 composer.addPass(bloom)
 composer.addPass(new T.OutputPass())
 const rail=new T.CatmullRomCurve3([new T.Vector3(1.6,10.2,23.5),new T.Vector3(-.72,8.4,22),new T.Vector3(0,5.6,19.5)])
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const throttle=$('throttle'), jump=$('jump'), marks=document.querySelectorAll('[data-v]')
 const pointer=new T.Vector2(), drift=new T.Vector2()
 let inside=false,time=0,travel=0,velocity=100,target=100,from=100
 let elapsed=0,duration=0,automatic=false,frozen=false,quality=1
 let last=performance.now(),frames=0,total=0
 const ease=p=>p*p*(3-2*p)
 const clamp=T.MathUtils.clamp
 function resize(){
  camera.aspect=innerWidth/innerHeight
  const ratio=Math.min(devicePixelRatio,2,Math.sqrt(2300000/(innerWidth*innerHeight)))*quality
  renderer.setPixelRatio(ratio)
  renderer.setSize(innerWidth,innerHeight,false)
  renderer.getDrawingBufferSize(fx.size.value)
  composer.setSize(fx.size.value.x,fx.size.value.y)
  ao.setSize(Math.ceil(fx.size.value.x*.6),Math.ceil(fx.size.value.y*.6))
  bloom.setSize(fx.size.value.x*.65,fx.size.value.y*.65)
  draw()
 }
 function hud(){
  const n=velocity===1000?1000:Math.min(999,Math.round(velocity))
  const v=n/1000
  $('velocity').value=v.toFixed(3)
  $('lorentz').value=n===1000?'∞':(1/Math.sqrt(1-v*v)).toFixed(3)
  const status=n===1000?'Light speed':target<velocity?'Braking':n===100?'Cruise':n>800?'Warp':'Sublight'
  if($('mode').textContent!==status)$('mode').textContent=status
  const level=automatic?n:target
  throttle.value=level
  throttle.setAttribute('aria-valuetext',(level/1000).toFixed(3)+' c')
  $('drive').style.setProperty('--level',(level-100)/9+'%')
  marks.forEach(b=>b.classList.toggle('active',+b.dataset.v===level))
  const action=target!==1000?'Jump':velocity===1000?'Exit':'Abort'
  if(jump.querySelector('span').textContent!==action){
    jump.querySelector('span').textContent=action
    jump.title=action==='Jump'?'Jump to light speed (Space)':'Return to cruise (Space)'
    jump.classList.toggle('return',target===1000)
  }
 }
 function draw(){
  const a=camera.aspect,speed=(velocity-100)/900
  const moving=!reduced.matches
  const t=moving?time:0
  fx.time.value=t
  fx.travel.value=moving?travel:0
  fx.warp.value=speed
  fx.focus.value=innerHeight<=550?.32:.22
  fx.pan.value.set(.006*Math.sin(t*.14)+drift.x*.012,.004*Math.sin(t*.33)+drift.y*.009)
  ship.visible=!inside
  canopy.visible=inside
  ao.enabled=!inside&&quality>=.8
  bloom.enabled=quality>=.62
  const push=moving?speed:0
  camera.fov=inside?71+push*18:48+push*17
  canopy.scale.x=a*.795
  canopy.scale.y=(a<.83?.74:.89)+push*.09
  rail.getPoint(push,camera.position).multiplyScalar(Math.max(1,1.01/a))
  camera.position.x+=drift.x*3.1+.36*Math.sin(t*.55)
  camera.position.y+=drift.y*1.6+.16*Math.sin(t*.74)
  camera.lookAt(0,1.3,0)
  camera.rotateZ(.02*Math.sin(t*.6)+drift.x*.085)
  camera.updateProjectionMatrix()
  if(audio){
    for(const [i,osc] of tones.entries())osc.frequency.setTargetAtTime((39+speed*63)*[1,1.022,2.01][i],audio.currentTime,.11)
  }
  composer.render()
 }
 function setSpeed(n,auto=false,manual=false){
  frozen=false
  automatic=auto
  from=velocity
  target=n
  elapsed=0
  duration=reduced.matches?0:manual?.29:auto?(from>=800?1.95:4.7):Math.max(.26,Math.sqrt(Math.abs(n-from)/900)*1.8)
  if(!duration)velocity=n
  hud()
  if(reduced.matches)draw()
 }
 // The automatic jump briefly holds 0.8c before the final burn.
 function burn(p,start){
  if(start>=800)return start+(1000-start)*ease(p)
  if(p<.5)return start+(800-start)*ease(p/.5)
  return 800+200*ease(Math.max(0,(p-.59)/.41))
 }
 throttle.oninput=()=>setSpeed(+throttle.value,false,true)
 for(const mark of marks)mark.onclick=()=>setSpeed(+mark.dataset.v)
 jump.onclick=()=>target===1000?setSpeed(100):setSpeed(1000,true)
 function view(cockpit){
  inside=cockpit
  $('chase').setAttribute('aria-pressed',!inside)
  $('cockpit').setAttribute('aria-pressed',inside)
  if(!reduced.matches&&!frozen)canvas.animate([{opacity:.42},{opacity:1}],{duration:240,easing:'ease-out'})
  draw()
 }
 $('cockpit').onclick=()=>view(true)
 $('chase').onclick=()=>view(false)
 canvas.onpointermove=e=>pointer.set(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)
 canvas.onpointerleave=canvas.onpointerup=()=>pointer.set(0,0)
 const tones=[]
 let audio,gain,sound=false
 $('sound').onclick=async()=>{
  if(!audio){
   audio=new AudioContext()
   gain=audio.createGain()
   gain.gain.value=0
   gain.connect(audio.destination)
   for(let i=0;i<3;i++){
    const osc=audio.createOscillator()
    osc.type=i===2?'sine':'triangle'
    osc.frequency.value=40
    osc.connect(gain)
    osc.start()
    tones.push(osc)
   }
  }
  await audio.resume()
  sound=!sound
  gain.gain.setTargetAtTime(sound?.035:0,audio.currentTime,.07)
  $('sound').setAttribute('aria-pressed',sound)
  if(reduced.matches||frozen)draw()
 }
 $('screen').hidden=!document.fullscreenEnabled
 $('screen').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
 }
 document.onfullscreenchange=()=>$('screen').setAttribute('aria-pressed',!!document.fullscreenElement)
 document.addEventListener('click',e=>{
  if(e.detail&&e.target.closest('button'))e.target.closest('button').blur()
 })
 addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(e.code==='Space'&&e.target.tagName==='BUTTON')return
  const button={Space:'jump',KeyC:inside?'chase':'cockpit',KeyF:'screen',KeyM:'sound'}[e.code]
  if(button){e.preventDefault();$(button).click()}
 })
 reduced.onchange=()=>{
  drift.set(0,0)
  setSpeed(target)
 }
 window.renderAt=p=>{
  frozen=true
  automatic=false
  p=clamp(p,0,1)
  velocity=target=burn(p,100)
  time=p*4.7
  travel=p*(.1+p*1.22)
  drift.set(0,0)
  hud()
  draw()
 }
 function animate(now){
  requestAnimationFrame(animate)
  const dt=Math.min(.25,Math.max(0,(now-last)/1000))
  last=now
  if(frozen||reduced.matches||document.hidden)return
  if(velocity!==target){
   elapsed+=dt
   const p=Math.min(1,elapsed/duration)
   velocity=p===1?target:automatic?burn(p,from):from+(target-from)*ease(p)
   hud()
  }
  time+=Math.min(.1,dt)
  travel+=Math.min(.1,dt)*(.045+.68*(velocity/1000)**3)
  drift.lerp(pointer,1-Math.exp(-4.2*dt))
  // Lower GPU load when sustained frame times miss the display budget.
  total+=Math.min(.06,dt)
  if(++frames===45){
   if(total>1.04&&quality>.56){
    quality=Math.max(.56,quality*.81)
    frames=total=0
    return resize()
   }
   frames=total=0
  }
  draw()
 }
 hud()
 resize()
 addEventListener('resize',resize)
 requestAnimationFrame(animate)
 $('message').hidden=true
 window.ready=true
}
start().catch(e=>{console.error(e);$('message').textContent='Flight unavailable. Enable WebGL 2 and reload.'})
