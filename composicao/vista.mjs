import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

function liberar(root){
  root.traverse(obj=>{
    obj.geometry?.dispose()
    for(const m of [obj.material].flat().filter(Boolean)){
      for(const tex of Object.values(m))if(tex?.isTexture){tex.dispose();tex.image?.close?.()}
      m.dispose()
    }
    obj.shadow?.dispose()
  })
}
async function ler(item,signal){
  const res=await fetch(item.glb,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(25000)])})
  if(!res.ok||Number(res.headers.get('content-length'))>32e6)throw Error('GLB')
  const buf=await res.arrayBuffer(),v=new DataView(buf)
  if(buf.byteLength>32e6||v.getUint32(0,true)!==0x46546c67||v.getUint32(16,true)!==0x4e4f534a)throw Error('Formato')
  const spec=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,v.getUint32(12,true))))
  if([...(spec.images||[]),...(spec.buffers||[])].some(f=>f.uri))throw Error('Recurso externo')
  const manager=new T.LoadingManager()
  manager.setURLModifier(url=>{if(!url.startsWith('blob:'))throw Error('Recurso externo');return url})
  const {scene}=await new GLTFLoader(manager).parseAsync(buf,'')
  const bounds=new T.Box3().setFromObject(scene,true),size=bounds.getSize(new T.Vector3())
  if([size.x,size.z,size.y].some((v,i)=>!Number.isFinite(v)||v<=0||v*100>item.ref[i]+0.5)){
    liberar(scene);throw Error('Dimensões do GLB divergentes '+item.m.id+' '+size.toArray().join(','))
  }
  const center=bounds.getCenter(new T.Vector3())
  const group=new T.Group(),pivot=new T.Group()
  pivot.add(scene)
  pivot.position.set(-center.x,-bounds.min.y,-center.z)
  // Apenas na prévia do SKU. O arquivo de referência continua em sua escala original.
  if(item.medidasPeca){
    const medidas=item.medidasPeca
    if(medidas.length!==3||!medidas.every(v=>Number.isFinite(v)&&v>0&&v<=2500)){
      liberar(scene);throw Error('Medidas inválidas')
    }
    const [x,z,y]=medidas
    group.scale.set(x/(100*size.x),y/(100*size.y),z/(100*size.z))
  }
  group.add(pivot)
  group.rotation.y=-T.MathUtils.degToRad(item.rot)
  group.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  return group
}
export function criarVista(el,erro,teclas){
  const r=new T.WebGLRenderer({antialias:true,alpha:false})
  r.setPixelRatio(Math.min(2,devicePixelRatio))
  r.shadowMap.enabled=true
  r.shadowMap.type=T.PCFShadowMap
  r.toneMapping=T.ACESFilmicToneMapping
  r.toneMappingExposure=1.06
  const canvas=r.domElement
  el.replaceChildren(canvas)
  canvas.tabIndex=0
  canvas.setAttribute('aria-label',teclas)
  const cam=new T.PerspectiveCamera(38,1,.01,300)
  const orbit=new OrbitControls(cam,canvas)
  orbit.enablePan=false
  orbit.maxPolarAngle=Math.PI*.485
  let scene,ctl,raio,direcao
  function render(){if(scene)r.render(scene,cam)}
  function restaurar(){
    if(!scene)return
    const fov=T.MathUtils.degToRad(cam.fov/2)
    const dist=raio/Math.sin(Math.min(fov,Math.atan(Math.tan(fov)*cam.aspect)))
    cam.position.copy(direcao).multiplyScalar(dist).add(orbit.target)
    orbit.maxDistance=dist*2
    orbit.update()
    render()
  }
  function ajustar(){
    const {clientWidth:w,clientHeight:h}=el
    if(!w||!h||!scene)return
    r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
    restaurar()
  }
  orbit.addEventListener('change',render)
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','+','-','='].includes(e.key))return
    e.preventDefault()
    const s=new T.Spherical().setFromVector3(cam.position.clone().sub(orbit.target))
    s.theta+=e.key==='ArrowRight'?.14:e.key==='ArrowLeft'?-.14:0
    s.phi=T.MathUtils.clamp(s.phi+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),.01,orbit.maxPolarAngle)
    s.radius*=e.key==='-'?1.15:['+','='].includes(e.key)?.87:1
    cam.position.setFromSpherical(s).add(orbit.target)
    orbit.update()
  })
  new ResizeObserver(ajustar).observe(el)
  function limpar(){
    ctl?.abort()
    if(scene)liberar(scene)
    scene=null
    canvas.hidden=true
    delete canvas.dataset.pecas
    r.renderLists.dispose()
  }
  canvas.addEventListener('webglcontextlost',()=>{limpar();erro()})
  async function exibir(p,par){
    limpar()
    ctl=new AbortController()
    const signal=ctl.signal
    const res=await Promise.allSettled(par.itens.map(i=>ler(i,signal)))
    if(signal.aborted||res.some(v=>v.status==='rejected')){
      for(const v of res)if(v.value)liberar(v.value)
      if(!signal.aborted)erro(res.find(v=>v.reason)?.reason)
      return
    }
    const w=p.w/100,h=p.h/100
    scene=new T.Scene()
    scene.background=new T.Color(0xf8f8f4)
    const shape=new T.Shape()
    if(p.sala){
      const P=p.sala.paredes
      P.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x/100-w/2,h/2-y/100))
      shape.closePath()
      for(const [i,[x,y]] of P.entries()){
        const [X,Y]=P[(i+1)%P.length],dx=Math.sign(X-x),dy=Math.sign(Y-y)
        const parede=(a,b,altura,cor)=>{
          if(b<=a)return
          const geo=new T.BoxGeometry(dx?(b-a)/100:.05,altura,dy?(b-a)/100:.05)
          const o=new T.Mesh(geo,new T.MeshStandardMaterial({color:cor,roughness:.9}))
          o.position.set((x+dx*(a+b)/2)/100-w/2,altura/2,(y+dy*(a+b)/2)/100-h/2)
          scene.add(o)
        }
        let pos=0
        for(const a of p.sala.aberturas.filter(a=>a.parede===i).sort((a,b)=>a.pos-b.pos)){
          parede(pos,a.pos,.17,0x617364)
          if(a.tipo==='janela')parede(a.pos,a.pos+a.largura,.095,0x55a9b8)
          pos=a.pos+a.largura
        }
        parede(pos,Math.hypot(X-x,Y-y),.17,0x617364)
      }
    }
    const piso=new T.Mesh(p.sala?new T.ShapeGeometry(shape).rotateX(-Math.PI/2):new T.BoxGeometry(w,.07,h),new T.MeshStandardMaterial({color:0xe4d8c6,roughness:.95}))
    piso.position.y=p.sala?-.001:-.036
    piso.receiveShadow=true
    scene.add(piso)
    // O retângulo da visita é só o trecho livre. Marcar as faixas reservadas sem inventar paredes.
    if(p.faixas){
      const [sofa,passagem]=p.faixas.map(cm=>cm/100)
      function faixa(z,prof,cor){
        if(!(prof>0))return
        const mesh=new T.Mesh(new T.PlaneGeometry(w,prof).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:cor,roughness:1}))
        mesh.position.set(0,-.0005,z)
        mesh.receiveShadow=true
        scene.add(mesh)
      }
      faixa((sofa-h)/2,sofa,0xb4c3ad)
      faixa((h-passagem)/2,passagem,0xcad7d6)
    }
    for(const [k,{value:o}] of res.entries()){
      const [x,z]=par.itens[k].centro
      o.position.set(x/100-w/2,0,z/100-h/2)
      scene.add(o)
    }
    scene.add(new T.HemisphereLight(0xfff9ed,0xb9ae96,1.6))
    const sol=new T.DirectionalLight(0xfff1da,2.15)
    const d=Math.max(w,h)
    sol.position.set(-d,1.65*d,.75*d)
    sol.castShadow=true
    sol.shadow.mapSize.set(2048,2048)
    Object.assign(sol.shadow.camera,{left:-d,right:d,bottom:-d,top:d,near:.05,far:4*d})
    sol.shadow.camera.updateProjectionMatrix()
    sol.shadow.normalBias=.002;sol.shadow.bias=-.00008;sol.shadow.radius=3
    scene.add(sol)
    const altura=par.itens[0]?.medidasPeca?.[2]
    orbit.target.set(0,altura?altura/200:.28,0)
    orbit.minDistance=.6
    direcao=(par.angulo?new T.Vector3(.78,1,.9):new T.Vector3(.52,1,1)).normalize()
    raio=altura?Math.hypot(w,h,altura/100)*.52:Math.hypot(w,h)*.456
    canvas.hidden=false
    canvas.dataset.pecas=par.itens.map(i=>i.r.sku).join(',')
    ajustar()
  }
  return {exibir,limpar,restaurar}
}
