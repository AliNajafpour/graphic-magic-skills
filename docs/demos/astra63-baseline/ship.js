// Coordinates are in ship space, with +z along the direction of flight.
function starship(canvas) {
  const mesh = [], jets = [], lamps = []
  const white = 0xd4e1f4, silver = 0x8798b4, steel = 0x47546c, dark = 0x202838, black = 0x0b121e
  const blue = 0x1767ad, light = 0x65eeff, amber = 0xff7642
  let side = 1

  function face(color, ...points) {
    const [a,b,c] = points
    const [x,y,z] = b.map((v,i)=>v-a[i]), [u,v,w] = c.map((v,i)=>v-a[i])
    const normal = [y*w-z*v,z*u-x*w,x*v-y*u]
    const len = Math.hypot(...normal) || 1
    const n = normal.map(t=>t/len)
    n[0] *= side
    const rgb = [color>>16, color>>8&255, color&255].map(t=>t/255)
    const glow = color===light || color===amber || color===0xffffff
    for (let i=2;i<points.length;i++) {
      for (const [px,py,pz] of [a,points[i-1],points[i]])
        mesh.push(px*side,py,pz,...n,...rgb,+glow)
    }
  }

  // Faceted sections joined along the length of the hull.
  function body(color, sections, count=8) {
    let last
    for (const [z,x,y,w,h] of sections) {
      const row = Array.from({length:count},(_,i)=>{
        const t=(i+.5)*Math.PI*2/count
        return [x+Math.sin(t)*w,y+Math.cos(t)*h,z]
      })
      if (last) for (let i=0;i<count;i++) {
        const j=(i+1)%count
        face(color,last[i],last[j],row[j],row[i])
      }
      else face(color,...row)
      last=row
    }
    face(color,...last)
  }
  function plate(color,y,h,points) {
    const top=points.map(([x,z])=>[x,y+h,z])
    const base=points.map(([x,z])=>[x,y,z])
    face(color,...top)
    face(steel,...base)
    base.forEach((p,i)=>{
      const j=(i+1)%base.length
      face(color,p,base[j],top[j],top[i])
    })
  }
  function motor(x,y,z,w,h) {
    const ring=(color,a,b,r,s)=>body(color,[[z+a,x,y,w*r,h*r],[z+b,x,y,w*s,h*s]],24)
    ring(black,0,.68,1,1.22)
    ring(silver,.36,.48,1.15,1.21)
    ring(steel,-.08,.04,1.04,1.08)
    ring(light,-.09,-.08,.94,.94)
    ring(black,-.1,-.09,.90,.90)
    ring(light,-.12,-.1,.71,.74)
    ring(0xffffff,-.14,-.12,.53,.55)
    jets.push([x*side,y,z-.14,w,h])
  }

  body(steel,[[-3.4,0,0,1.52,.62],[-1.3,0,.08,1.88,.84],[2.5,0,.14,1.22,.71],[9.85,0,.14,.08,.08]])
  body(white,[[-2.8,0,.36,1.05,.48],[-.7,0,.38,1.16,.73],[3.6,0,.35,.85,.58],[9.95,0,.16,.085,.09]])
  body(black,[[-2.94,0,.66,.68,.32],[.55,0,.79,.78,.56],[3.44,0,.71,.55,.49],[6.1,0,.45,.18,.13]])
  body(0x254967,[[.5,0,1.09,.61,.29],[2.64,0,1.02,.52,.36],[5.76,0,.73,.21,.12]])
  body(light,[[5.9,0,.76,.048,.03],[8.93,0,.39,.025,.02]])
  body(silver,[[-3.58,0,-.06,1.17,.54],[-2.5,0,.02,1.4,.64]])
  motor(0,-.05,-3.66,.92,.35)
  for(let i=0;i<8;i++){
    const z=-2.9+i*.36,y=.97+i*.041
    body(i===1?light:steel,[[z,0,y,.49,.055],[z+.17,0,y+.016,.49,.055]])
  }

  for (side of [-1,1]) {
    // Swept wings, stepped armor and tip antennae
    plate(dark,-.2,.3,[[.5,3],[6.86,-3.2],[6.98,-4.04],[3.45,-3.32],[.7,-2.36]])
    plate(white,.1,.09,[[1.3,2.4],[6.73,-3.13],[6.83,-3.62],[3.45,-2.35],[1.7,-.9]])
    plate(silver,.1,.11,[[2,-1.05],[3.42,-2.47],[6.6,-3.66],[3.5,-3.06],[2,-2.55]])
    plate(blue,.19,.02,[[2.6,.89],[5.98,-2.55],[5.7,-2.53],[2.66,.48]])
    plate(steel,.19,.025,[[2.7,.25],[4.8,-1.86],[3.2,-1.13]])
    for(let i=0;i<5;i++){
      const x=3.48+i*.16
      plate(dark,.2,.04,[[x,-1.54],[x+.09,-1.6],[x+.32,-2.36],[x+.23,-2.32]])
    }
    plate(dark,.2,.04,[[3.7,-2.59],[5.25,-3.15],[4.9,-3.12],[3.7,-2.79]])
    plate(light,-.07,.062,[[3.65,-3.39],[5.57,-3.78],[5.57,-3.81],[3.65,-3.42]])
    body(steel,[[-4.21,6.89,.06,.12,.17],[-3.25,6.81,.1,.17,.22],[-1.66,6.67,.22,.025,.02]])
    lamps.push([6.9*side,.09,-4.22,side<0?'#ff4328':'#47eaff',1])
    lamps.push([1.13*side,.32,-3.62,'#ff5821',.33])
    // Forward spars and engine housings
    body(silver,[[-3.9,1.48,-.01,.57,.53],[-1.9,1.59,.18,.89,.82],[2.75,1.12,.28,.56,.52],[6.73,.54,.24,.1,.08]])
    body(dark,[[-4.03,1.98,.02,.94,.82],[-2.1,1.98,.1,1.06,1],[.5,1.9,.13,.95,.82],[3.9,1.28,.19,.34,.29]])
    body(white,[[-3.48,2,.14,.99,.78],[-.54,1.98,.2,1.08,1.01],[1.67,1.77,.25,.78,.71],[4.91,1.09,.2,.17,.19]])
    body(steel,[[-3.58,2,.84,.48,.13],[-.66,1.97,1.08,.61,.14],[1.32,1.78,.93,.46,.12],[3.3,1.42,.61,.18,.06]])
    for(let i=0;i<7;i++){
      const z=-3.48+i*.28,y=.973+i*.023
      body(i===0?light:black,[[z,2,y,.32,.022],[z+.15,2,y+.015,.32,.022]])
    }
    body(blue,[[-3.63,1.24,.44,.145,.16],[-1,1.22,.71,.21,.19],[2.5,1.11,.65,.14,.16],[6,.55,.35,.055,.05]])
    motor(2,.02,-4.18,.88,.77)

    // Canted stabilizers with a swept leading edge and inset markings.
    const fin=(col,x,profile)=>face(col,...profile.map(([z,y])=>[x+y*.52,y,z]))
    const shape=[[-3.29,.21],[1.18,.28],[-3.18,2.99],[-3.89,2.99]]
    fin(white,2.45,shape)
    fin(steel,2.68,shape)
    shape.forEach(([z,y],i)=>{
      const [a,b]=shape[(i+1)%4]
      face(i===3?dark:silver,[2.45+y*.52,y,z],[2.68+y*.52,y,z],[2.68+b*.52,b,a],[2.45+b*.52,b,a])
    })
    fin(blue,2.442,[[-3.44,1.26],[-.7,1.31],[-2.87,2.56],[-3.69,2.56]])
    fin(dark,2.43,[[-3.68,2.27],[-2.42,2.27],[-3.18,2.98],[-3.86,2.98]])
    fin(light,2.42,[[-3.63,2.18],[-2.7,2.18],[-2.81,2.24],[-3.64,2.24]])
    body(silver,[[-3.51,3.04,.02,.24,.37],[-1.84,3,.12,.36,.36],[.9,2.74,.19,.06,.09]])
    body(light,[[-3.54,3.04,.03,.17,.11],[-3.51,3.04,.03,.17,.11]])
    lamps.push([side*3.04,.03,-3.56,'#31caff',.6])
    for(let i=0;i<4;i++) {
      const x=.86+i*.1
      body(amber,[[-3.62,x,.33,.023,.04],[-3.58,x,.33,.024,.044]])
    }
  }

  const gl=canvas.getContext('webgl',{antialias:true,alpha:true})
  const program=gl && gl.createProgram()
  function shader(type,source) {
    const s=gl.createShader(type)
    gl.shaderSource(s,source)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program,s)
  }
  if (gl) {
    shader(gl.VERTEX_SHADER,`
      attribute vec3 pos, normal, paint;
      attribute float glow;
      uniform mat3 rotation;
      uniform vec4 projection;
      varying vec3 p,n,base,eye;
      varying float emissive;
      void main(){
        p=pos; n=rotation*normal; base=paint; emissive=glow;
        vec3 q=rotation*pos;
        float d=q.z+projection.z;
        eye=vec3(q.xy,d);
        gl_Position=vec4(q.xy*projection.xy+vec2(0.,projection.w*d),d-2.,d);
      }`)
    shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec3 p,n,base,eye;
      varying float emissive;
      uniform float power;
      float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 N=faceforward(n,eye,n);
        float key=max(0.,dot(N,normalize(vec3(-.69,.84,.17))));
        float rim=max(0.,dot(N,normalize(vec3(.8,.3,.45))));
        vec3 l=vec3(.13,.16,.22)+vec3(.77,.91,1.)*key+vec3(1.,.65,.53)*rim;
        vec2 uv=vec2(abs(p.x)*2.9+p.y*.33,p.z*1.14+p.y*.53);
        uv.y+=hash(vec2(floor(uv.x),2.));
        vec2 edge=abs(fract(uv)-.5);
        float tile=hash(floor(uv));
        float seam=smoothstep(.462,.495,max(edge.x,edge.y));
        float vent=step(.73,tile)*step(.3,edge.x)*step(.64,fract(uv.y*8.));
        vec3 col=base*l*(.87+.22*tile-.32*seam-.36*vent);
        float x=abs(p.x);
        col*=1.-.52*exp(-abs(x-1.)*8.)-.44*exp(-abs(x-2.99)*5.);
        col+=vec3(.17,.31,.41)*pow(max(0.,dot(N,normalize(vec3(-.42,.7,-.55)))),14.);
        col+=vec3(.11,.19,.25)*pow(1.-abs(dot(N,normalize(eye))),4.);
        col+=vec3(.06,.32,.65)*pow(max(0.,-N.z),4.)*(.25+power*.6);
        col+=vec3(.008,.1,.22)*exp(-abs(p.z+4.))*power;
        col+=(hash(gl_FragCoord.xy)-.5)*.032;
        gl_FragColor=vec4(mix(col,base,emissive),1.);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW)
    for (const [name,offset] of [['pos',0],['normal',3],['paint',6],['glow',9]]) {
      const i=gl.getAttribLocation(program,name)
      gl.vertexAttribPointer(i,offset===9?1:3,gl.FLOAT,false,40,offset*4)
      gl.enableVertexAttribArray(i)
    }
  }
  const fallback=gl?null:canvas.getContext('2d')
  return function draw(width,height,mid,scale,yaw,pitch,roll,power,fx) {
    const {sin,cos}=Math
    function rotate(x,y,z) {
      const u=x*cos(yaw)+z*sin(yaw), v=z*cos(yaw)-x*sin(yaw)
      const w=y*cos(pitch)+v*sin(pitch)
      return [u*cos(roll)-w*sin(roll),w*cos(roll)+u*sin(roll),v*cos(pitch)-y*sin(pitch)]
    }
    const dist=26, f=dist*scale
    function project(x,y,z){
      const [a,b,c]=rotate(x,y,z), s=f/(dist+c)
      return [width/2+a*s,mid-b*s,s]
    }
    if(gl){
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix3fv(gl.getUniformLocation(program,'rotation'),false,[...rotate(1,0,0),...rotate(0,1,0),...rotate(0,0,1)])
      gl.uniform4f(gl.getUniformLocation(program,'projection'),2*f/width,2*f/height,dist,1-2*mid/height)
      gl.uniform1f(gl.getUniformLocation(program,'power'),power)
      gl.drawArrays(gl.TRIANGLES,0,mesh.length/10)
    }else{
      // ponytail: painter sorting is approximate on devices without WebGL depth testing.
      const ctx=fallback, triangles=[]
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
      ctx.clearRect(0,0,width,height)
      for(let i=0;i<mesh.length;i+=30){
        const pts=[0,10,20].map(j=>project(...mesh.slice(i+j,i+j+3)))
        const shade=mesh[i+9]?1:.33+.62*Math.abs(mesh[i+4])
        triangles.push({pts,z:pts[0][2]+pts[1][2]+pts[2][2],rgb:mesh.slice(i+6,i+9).map(v=>Math.round(v*shade*255))})
      }
      for(const {pts,rgb} of triangles.sort((a,b)=>a.z-b.z)){
        ctx.fillStyle=ctx.strokeStyle='rgb('+rgb+')'
        ctx.beginPath()
        pts.forEach(([x,y])=>ctx.lineTo(x,y))
        ctx.closePath()
        ctx.stroke()
        ctx.fill()
      }
    }
    for(const [x,y,z,w,h] of jets) fx(...project(x,y,z),w,h)
    for(const [x,y,z,color,intensity] of lamps) fx(...project(x,y,z),intensity,0,color)
  }
}
