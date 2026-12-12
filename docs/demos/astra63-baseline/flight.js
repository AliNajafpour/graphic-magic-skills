'use strict'
const get=id=>document.getElementById(id)
const {sin,cos,PI,exp,min,max,abs}=Math
const clamp=(v,a=0,b=1)=>max(a,min(v,b))
const smooth=t=>t*t*(3-2*t)
const field=get('stars').getContext('2d'), fx=get('plasma').getContext('2d')
const renderShip=starship(get('ship'))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const stages=[.1,.8,1], names=['Sublight cruise','High sublight','Light speed']
const labels=[...document.querySelectorAll('.labels button')]
let stage=0, speed=.1, start=.1, elapsed=0, duration=0, inside=false
let width,height,unit,portrait,drag,panX=0,panY=0,yaw=0,tilt=0
let sound, oscillator, engine, filter
function gamma(beta){return 1/Math.sqrt(1-beta*beta)}
function select(next) {
  if(stage===next)return
  stage=next
  elapsed=0
  start=speed
  duration=reduced.matches ? .35 : 1.15+abs(stages[stage]-start)*2.65
  get('lever').value=stage
  get('lever').setAttribute('aria-valuetext',labels[stage].textContent)
  labels.forEach((b,i)=>b.setAttribute('aria-pressed',i===stage))
  get('jump').classList.toggle('brake',stage===2)
  get('jump').lastElementChild.textContent=stage===2?'Exit':'Jump'
  get('state').textContent=stages[stage]>speed?'Accelerating':'Decelerating'
}
function jump(){select(stage===2?0:2)}
get('lever').oninput=e=>select(+e.target.value)
labels.forEach((b,i)=>b.onclick=()=>select(i))
get('jump').onclick=jump
function view(cockpit) {
  inside=cockpit
  get('chase').setAttribute('aria-pressed',!inside)
  get('cockpit').setAttribute('aria-pressed',inside)
  get('ship').hidden=inside
}
get('chase').onclick=()=>view(false)
get('cockpit').onclick=()=>view(true)
function fullscreen(){
  const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  action.catch(()=>get('full').hidden=true)
}
get('full').onclick=fullscreen
if(!document.fullscreenEnabled)get('full').style.display='none'
document.onfullscreenchange=()=>get('full').setAttribute('aria-pressed',!!document.fullscreenElement)
function audio(){
  if(!sound){
    sound=new AudioContext()
    engine=sound.createGain()
    engine.gain.value=0
    engine.connect(sound.destination)
    oscillator=sound.createOscillator()
    oscillator.type='triangle'
    oscillator.connect(engine)
    oscillator.start()
    const source=sound.createBufferSource()
    source.buffer=sound.createBuffer(1,2*sound.sampleRate,sound.sampleRate)
    const data=source.buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    filter=sound.createBiquadFilter()
    filter.type='lowpass'
    source.connect(filter).connect(engine)
    source.loop=true
    source.start()
  }
  sound.resume()
  const enabled=get('audio').getAttribute('aria-pressed')!=='true'
  get('audio').setAttribute('aria-pressed',enabled)
  engine.gain.setTargetAtTime(enabled?.135:0,sound.currentTime,.08)
}
get('audio').onclick=audio
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  switch(e.code){
    case 'Space':
      if(e.target.tagName==='BUTTON')return
      e.preventDefault()
      jump()
      break
    case 'Digit1':case 'Digit2':case 'Digit3':select(+e.code.at(-1)-1);break
    case 'KeyC':view(!inside);break
    case 'KeyF':if(document.fullscreenEnabled)fullscreen();break
    case 'KeyM':audio();break
    case 'ArrowUp':case 'ArrowRight':
      e.preventDefault();select(min(stage+1,2));break
    case 'ArrowDown':case 'ArrowLeft':
      e.preventDefault();select(max(0,stage-1));break
  }
})
const space=get('space')
space.onpointerdown=e=>{
  space.setPointerCapture(e.pointerId)
  drag=[e.clientX,e.clientY]
}
space.onpointermove=e=>{
  if(!drag)return
  panX=clamp((e.clientX-drag[0])*2/width,-1,1)
  panY=clamp((e.clientY-drag[1])*2/height,-1,1)
}
space.onlostpointercapture=()=>{drag=null;panX=panY=0}
for(let i=-6;i<=6;i++){
  const mark=document.createElement('span')
  mark.textContent=String((360+5*i)%360).padStart(3,'0')
  get('scale').append(mark)
}

function resize(){
  width=innerWidth
  height=innerHeight
  portrait=width<=760&&width<height
  unit=min(width,1.74*height)
  const density=min(devicePixelRatio,2,2200/max(width,height))
  for (const canvas of document.querySelectorAll('canvas')) {
    canvas.width=Math.round(width*density)
    canvas.height=Math.round(height*density)
  }
  for(const ctx of [fx,field])ctx.setTransform(density,0,0,density,0,0)
}
window.onresize=resize
resize()

// Artistic visible spectrum, indexed by apparent Doppler shift.
const spectrum=Array.from({length:101},(_,i)=>{
  const ramp=[[255,109,66],[255,184,144],[244,248,255],[123,219,255],[61,137,255]]
  const j=min(3,Math.floor(i/25)), t=i/25-j
  return '#'+ramp[j].map((c,k)=>Math.round(c+(ramp[j+1][k]-c)*t).toString(16).padStart(2,'0')).join('')
})
// Perspective projection of particles traveling past the camera along z.
const stars=Array.from({length:2650},()=>{
  const angle=Math.random()*2*PI, r=Math.sqrt(Math.random())*.67
  return {x:r*cos(angle),y:r*sin(angle),z:Math.random(),size:Math.random()**3,heat:Math.random()}
})
function glow(ctx,x,y,w,h,color,alpha=1) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(w,h)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(.24,color+'8a')
  g.addColorStop(.57,color+'2a')
  g.addColorStop(1,color+'00')
  ctx.globalAlpha=clamp(alpha)
  ctx.fillStyle=g
  ctx.fillRect(-1,-1,2,2)
  ctx.restore()
}
function fly(dt,cx,cy,power,warp,boost){
  const ctx=field
  ctx.clearRect(0,0,width,height)
  ctx.globalCompositeOperation='lighter'
  const focal=max(width,height)*(.87-.29*power-.12*boost)
  const trail=.0025+.09*power**3+.46*warp
  const motion=dt*(.038+.18*power**2+.58*warp)
  // Keep the visual shift finite at the fictional endpoint.
  const beta=.88*power, inverseGamma=Math.sqrt(1-beta*beta)
  const count=1400+1250*power
  const beam=1+.8*power+warp
  glow(ctx,cx,cy,unit*.22*beam,unit*.15*beam,'#247fff',.14+.24*power)
  glow(ctx,cx,cy,unit*.15,unit*.08,'#7cdaff',.18+.75*warp)
  glow(ctx,cx,cy,unit*.043,unit*.04,'#b3edff',.26+.73*warp)
  glow(ctx,cx,cy,unit*.2,1.2,'#90ddff',.48)
  for(let i=0;i<count;i++){
    const s=stars[i]
    s.z-=motion
    if(s.z<0)s.z+=1
    const z=max(.001,s.z)
    const x=s.x*focal/z, y=s.y*focal/z
    const a=cx+x,b=cy+y
    if(a< -width*.4||a>width*1.4||b< -height*.4||b>height*1.4)continue
    const radius=Math.sqrt(x*x+y*y)/focal
    const size=.32+s.size*1.36
    const doppler=inverseGamma/(1-beta/Math.sqrt(1+radius*radius))
    const color=spectrum[Math.round(100*clamp(.55+(s.heat-.5)*(.49+.48*power)+.44*Math.log(doppler)))]
    const opacity=clamp((1-z)*12)*clamp(z*18)*(.19+s.size*.73)
    const tail=z/(z+trail*(.25+.92*s.size))
    ctx.globalAlpha=opacity
    ctx.strokeStyle=color
    ctx.lineWidth=size*(.87+.28*warp)
    ctx.lineCap='round'
    ctx.beginPath()
    ctx.moveTo(a,b)
    ctx.lineTo(cx+x*tail,cy+y*tail)
    ctx.stroke()
    if(s.size>.8){
      if(power>.5){
        ctx.globalAlpha=opacity*.13
        ctx.lineWidth=size*3.2
        ctx.stroke()
      }
      glow(ctx,a,b,6*size,6*size,color,opacity*.62)
      if(s.size>.986&&power<.6)glow(ctx,a,b,17,1.1,color,.7)
    }
  }
  ctx.globalAlpha=1
}

function plasma(x,y,s,w,h,color,power,boost,time,roll){
  if(!h){
    glow(fx,x,y,s*.7,s*.65,color,.84*w)
    glow(fx,x,y,s*.15,s*.14,'#ffffff')
    glow(fx,x,y,s*1.55,1,color,.8)
    return
  }
  fx.save()
  fx.translate(x,y)
  fx.rotate(-roll)
  const r=s*w, v=s*h, intensity=.91+.075*sin(time*35+x*.06)+boost*.4
  fx.globalCompositeOperation='lighter'
  const len=1.9+power*3.5+boost*2.7
  const spread=x-width/2
  fx.save()
  fx.transform(1,0,spread/unit*1.7-yaw*1.38,1,0,0)
  fx.beginPath()
  fx.rect(-3*r,0,6*r,s*len*1.4)
  fx.clip()
  glow(fx,0,s*len*.21,r*1.46,s*len*.96,'#146aff',.59+.36*power)
  for(let i=0;i<5;i++){
    const k=i/5, flicker=sin(time*29+i*6.9+x*.04)
    glow(fx,0,k*s*len*.64,r*(.96-.55*k),s*len*(.35+.06*flicker),
      i===0?'#29edff':'#157aff',(.85-.86*k)*(.8+.55*power))
  }
  glow(fx,0,s*.12,r*.52,s*len*.51,'#67faff',.65+power*.35)
  fx.restore()
  glow(fx,0,0,r*(2.5+power),v*2.7,'#0064ff',intensity*.89)
  glow(fx,0,0,r*1.12,v*1.11,'#02dbff',intensity)
  glow(fx,0,0,r*.74,v*.68,'#d7ffff',1)
  glow(fx,0,0,r*(4+power),s*.086,'#46bcff',.86)
  fx.restore()
}

function canopy(cx,cy,power){
  const ctx=fx
  ctx.save()
  ctx.scale(width/1200,height/750)
  // Layered canopy spars and the illuminated forward instrument hood.
  for(const side of [1,-1]){
    ctx.save()
    if(side<0){ctx.translate(1200,0);ctx.scale(-1,1)}
    for(const [color,line] of [['#86bde1',58],['#27384d',55],['#090e19',47],['#172436',29],['#060b15',25]]){
      ctx.beginPath()
      ctx.moveTo(-22,590)
      ctx.lineTo(153,456)
      ctx.lineTo(44,196)
      ctx.lineTo(327,-40)
      ctx.lineWidth=line
      ctx.strokeStyle=color
      ctx.stroke()
    }
    ctx.lineWidth=2
    ctx.strokeStyle='#52d4ff'
    ctx.beginPath()
    ctx.moveTo(112,298)
    ctx.lineTo(156,403)
    ctx.stroke()
    ctx.restore()
  }
  const hood=new Path2D('M-10 445 L200 535 L340 521 L435 485 H765 L860 521 L1000 535 L1210 445 V760 H-10Z')
  for(const [color,line] of [['#7db7d0',14],['#253448',12],['#070e1b',5]]){
    ctx.lineWidth=line
    ctx.strokeStyle=color
    ctx.stroke(hood)
  }
  ctx.fillStyle='#070e1b'
  ctx.fill(hood)
  ctx.strokeStyle='#273954'
  ctx.lineWidth=3
  ctx.stroke(new Path2D('M0 487 L198 562 L329 550 L360 569 H840 L871 550 L1002 562 L1200 487 M446 501 H754 L796 544 H404Z'))
  for(let i=-19;i<=19;i++){
    ctx.fillStyle=abs(i)<3+16*power?'#64eeff':'#234865'
    ctx.fillRect(598+i*7,518,4,abs(i)%4?8:14)
  }
  ctx.restore()
  ctx.save()
  ctx.translate(cx,cy)
  ctx.strokeStyle='#8feaffaa'
  const r=unit*.124
  for(const side of [-1,1]){
    for(let i=-9;i<=9;i++){
      const a=i*.058+(side<0?PI:0)
      ctx.beginPath()
      ctx.moveTo(r*cos(a),r*sin(a))
      ctx.lineTo((r+(i%3?5:12))*cos(a),(r+(i%3?5:12))*sin(a))
      ctx.stroke()
    }
  }
  ctx.restore()
}

let last=performance.now(),time=0
function frame(now){
  const dt=clamp((now-last)/1000,0,.15)
  last=now
  time+=reduced.matches?0:dt
  if(elapsed<duration){
    elapsed=min(duration,elapsed+dt)
    speed=start+(stages[stage]-start)*smooth(elapsed/duration)
    if(elapsed===duration){
      speed=stages[stage]
      get('state').textContent=names[stage]
    }
  }
  const power=(speed-.1)/.9,warp=smooth(clamp((speed-.8)/.2))
  const boost=elapsed<duration&&!reduced.matches?sin(PI*elapsed/duration):0
  const shake=boost*.003+warp*.00085
  yaw+=(panX*.54-yaw)*(1-exp(-dt*6))
  tilt+=(panY*.19-tilt)*(1-exp(-dt*6))
  const angle=yaw+.027*sin(time*.65)
  const roll=-.13*yaw+.024*sin(time*.75)+shake*sin(time*22)
  const cx=width*(.5-angle*.18+shake*sin(time*46))
  const cy=height*((inside?.406:.33)+tilt*.18+.004*sin(time*.66)+shake*cos(time*38))
  const skyScale=1.18-.1*power-.02*boost
  get('sky').style.transform='translate(-50%,-50%) translate('+(cx-width/2)*.33+'px,'+tilt*height*.08+'px) scale('+skyScale+')'
  get('sky').style.opacity=1-.7*warp
  get('planet').style.transform='translate(-50%,-50%) translate('+((cx-width/2)*.65-power*width*.11)+'px,'+((tilt*.23+.004*cos(time*.7)+power*.055)*height)+'px)'
  get('planet').style.opacity=1-.9*warp
  get('sight').style.left=cx+'px'
  get('sight').style.top=cy+'px'
  get('scale').style.transform='translateX(calc(-50% + '+angle*230+'px))'
  const marks=get('scale').children
  for(let i=0;i<marks.length;i++)marks[i].classList.toggle('center',i===6-Math.round(angle*230/70))
  fly(reduced.matches?0:dt,cx,cy,power,warp,boost)
  fx.clearRect(0,0,width,height)
  if(inside)canopy(cx,cy,power)
  else {
    const mid=height*((portrait?.493:.523)+.009*sin(time*1.17)+.018*boost-.067*tilt)
    const scale=unit*(portrait?.051:.029)* (1-.15*power-.1*boost)
    renderShip(width,height,mid,scale,angle,.43+tilt+.015*cos(time*.98),roll,power,
      (x,y,s,w,h,color)=>plasma(x,y,s,w,h,color,power,boost,time,roll))
  }
  const factor=gamma(speed)
  get('velocity').textContent=speed===1?'1.00':min(.99,speed).toFixed(2)
  get('gamma').textContent=speed===1?'∞':factor.toFixed(factor>=10?1:3)
  get('speedBar').style.setProperty('--value',speed*100+'%')
  get('gammaBar').style.setProperty('--value',100*(1-1/factor**.55)*.95+5+'%')
  const lever=speed<=.8?(speed-.1)/.7:1+(speed-.8)/.2
  get('drive').style.setProperty('--speed',lever*50+'%')
  if(sound){
    oscillator.frequency.setTargetAtTime(54+power*72+boost*70,sound.currentTime,.07)
    filter.frequency.setTargetAtTime(270+power*720+boost*2200,sound.currentTime,.06)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if(location.hash==='#check'){
  console.assert(gamma(0)===1 && gamma(.1).toFixed(3)==='1.005' &&
    gamma(.8).toFixed(3)==='1.667' && gamma(1)===Infinity,'Lorentz factor')
  console.assert(smooth(0)===0 && smooth(.5)===.5 && smooth(1)===1,'Throttle easing')
}
