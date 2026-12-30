import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {posicionar} from './adaptador.mjs'

const cm=n=>n/100
const mat=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
function bloco(pai,m,x,y,z,l,h,w,r=0) {
  const b=new T.Mesh(r?new RoundedBoxGeometry(l,h,w,3,r):new T.BoxGeometry(l,h,w),m)
  b.position.set(x,y,z)
  b.castShadow=b.receiveShadow=true
  pai.add(b)
  return b
}
function tubo(pai,m,x,y,z,r,h) {
  const b=new T.Mesh(new T.CylinderGeometry(r,r,h,24),m)
  b.position.set(x,y,z)
  b.castShadow=b.receiveShadow=true
  pai.add(b)
  return b
}

function sala(cena,d) {
  const parede=mat(0xece4d3), pedra=mat(0xc8bba6), madeira=mat(0x926444)
  const metal=mat(0x392f27,.55,.2)
  const vidro=new T.MeshBasicMaterial({color:0xfff9e9})
  const h=cm(d.pe_direito_cm)
  // As duas paredes em primeiro plano são omitidas para observar o interior.
  const piso=bloco(cena,pedra,2.2,-.05,1.65,4.4,.1,3.3)
  piso.castShadow=false
  const j=d.janelas[0], a=cm(j.inicio_cm[0]), b=cm(j.fim_cm[0])
  const base=cm(j.peitoril_cm), vao=cm(j.altura_cm), topo=base+vao
  for(const [x,y,w,t] of [[a/2,h/2,a,h],[(4.4+b)/2,h/2,4.4-b,h],
    [(a+b)/2,base/2,b-a,base],[(a+b)/2,(h+topo)/2,b-a,h-topo]]) {
    bloco(cena,parede,x,y,-.055,w,t,.11)
  }
  bloco(cena,vidro,(a+b)/2,base+vao/2,-.1,b-a,vao,.01).castShadow=false
  for(const x of [a,(a+b)/2,b])bloco(cena,metal,x,base+vao/2,-.02,.025,vao,.08)
  for(const y of [base,topo])bloco(cena,madeira,(a+b)/2,y,0,b-a+.05,.035,.18)
  for(let y=topo-.05;y>topo-.4;y-=.033)
    bloco(cena,madeira,(a+b)/2,y,.056,b-a,.012,.041).rotation.x=-.45
  const porta=d.portas[0],p=cm(porta.dobradica_cm[1]),q=cm(porta.extremo_fechado_cm[1]),t=cm(porta.altura_cm)
  bloco(cena,parede,-.055,h/2,p/2,.11,h,p)
  bloco(cena,parede,-.055,h/2,(3.3+q)/2,.11,h,3.3-q)
  bloco(cena,parede,-.055,(h+t)/2,(p+q)/2,.11,h-t,q-p)
  bloco(cena,madeira,(q-p)/2,t/2,p,q-p,t,.036)
  bloco(cena,metal,q-p-.1,1,p+.04,.12,.025,.045)
  bloco(cena,madeira,2.2,.038,.008,4.4,.076,.022)
  bloco(cena,madeira,.008,.038,(q+3.3)/2,.022,.076,3.3-q)
  const l=d.iluminacao[0], [lx,lz]=l.posicao_cm.map(cm),ly=cm(l.altura_cm),w=cm(l.comprimento_cm)
  const lamp=new T.Group()
  lamp.position.set(lx,ly,lz)
  lamp.rotation.y=-l.rotacao_graus*Math.PI/180
  cena.add(lamp)
  const latao=mat(0xb1884f,.31,.52)
  bloco(lamp,latao,0,0,0,w,.041,.045)
  bloco(lamp,new T.MeshBasicMaterial({color:0xffeda1}),0,-.023,0,w-.01,.006,.04)
  for(const x of [-w/3,w/3])tubo(lamp,metal,x,(h-ly)/2,0,.0025,h-ly)
  const quente=new T.PointLight(0xffcf99,1.55,3,2)
  quente.position.set(lx,ly-.04,lz)
  cena.add(quente,new T.HemisphereLight(0xfff8ed,0xd8ccbc,1.9))
  const luz=new T.DirectionalLight(0xfff1d7,2.3)
  luz.position.set(3.9,5,-.4)
  luz.target.position.set(2.2,0,1.8)
  luz.castShadow=true
  luz.shadow.mapSize.set(2048,2048)
  Object.assign(luz.shadow.camera,{left:-3.4,right:3.4,top:3,bottom:-3,near:.2,far:11})
  luz.shadow.normalBias=.003
  luz.shadow.bias=-.00014
  luz.shadow.radius=3
  cena.add(luz,luz.target)
  const lateral=new T.DirectionalLight(0xffedda,.85)
  lateral.position.set(3,2,5)
  cena.add(lateral)
}

function cadeira(c) {
  const sinal=Math.sign(c.centro[1])||1
  const a=new T.Group(), [l,w]=c.tamanho.map(cm), y=cm(c.altura_assento_cm)
  const perfil=mat(0x3b3127,.6,.08), tecido=mat(0x768176), alerta=mat(0xc44e32)
  for(const x of [-1,1])for(const z of [-1,1]){
    const h=z===sinal ? .79 : y-.03
    tubo(a,perfil,x*(l/2-.027),h/2,z*(w/2-.023),.012,h)
  }
  const assento=bloco(a,tecido,0,y-.034,0,l,.068,w,.023)
  const encosto=bloco(a,tecido,0,.729,sinal*(w/2-.03),l,.208,.056,.024)
  return {grupo:a,atualizar(dados,conflito){
    a.position.set(cm(dados.pos[0]),0,cm(dados.pos[1]))
    assento.material=encosto.material=conflito?alerta:tecido
  }}
}

export async function criarCena(canvas,d,dadosGLB) {
  const render=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  render.shadowMap.enabled=true
  render.shadowMap.type=T.PCFShadowMap
  render.toneMapping=T.ACESFilmicToneMapping
  render.toneMappingExposure=1.05
  render.setPixelRatio(Math.min(2,devicePixelRatio))
  const cena=new T.Scene(),cam=new T.PerspectiveCamera(41,1,.02,35)
  cena.background=new T.Color(0xebe6db)
  const controle=new OrbitControls(cam,canvas)
  controle.target.set(2.2,.79,1.65)
  controle.enablePan=false
  controle.minDistance=1.6
  controle.maxDistance=6.1
  controle.maxPolarAngle=Math.PI*.485
  controle.minAzimuthAngle=-.48
  controle.maxAzimuthAngle=1.55
  function enquadrar() {
    cam.position.set(4.12,2.72,4.71)
    controle.update()
  }
  enquadrar()
  sala(cena,d)
  const i=d.instancias[0]
  let glb
  try {
    const loader=new GLTFLoader()
    glb=dadosGLB?await loader.parseAsync(Uint8Array.from(atob(dadosGLB),c=>c.charCodeAt(0)).buffer,''):
      await loader.loadAsync('/acervo/'+i.arquivo)
  } catch (e) {controle.dispose();render.dispose();throw e}
  const modelo=glb.scene
  const limites=new T.Box3().setFromObject(modelo,true)
  const medidas=limites.getSize(new T.Vector3())
  const dim=i.dimensoes_cm
  if(Math.abs(limites.min.y)>.001||Math.abs(medidas.x*100-dim.comprimento)>.1||
    Math.abs(medidas.z*100-dim.largura)>.1||Math.abs(medidas.y*100-dim.altura)>.1)throw Error('Dimensões divergentes no GLB')
  modelo.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  cena.add(modelo)
  const cadeiras=i.cadeiras.map(cadeira)
  for(const c of cadeiras)cena.add(c.grupo)
  const desenhar=()=>render.render(cena,cam)
  controle.addEventListener('change',desenhar)
  const ajustar=()=>{
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h)return
    render.setSize(w,h,false)
    cam.aspect=w/h
    cam.fov=cam.aspect<1.25?2*Math.atan(Math.tan(41*Math.PI/360)*1.25/cam.aspect)*180/Math.PI:41
    cam.updateProjectionMatrix()
    desenhar()
  }
  new ResizeObserver(ajustar).observe(canvas)
  ajustar()
  canvas.dataset.modelo=i.modelo_id
  return {enquadrar,atualizar(estado){
    const m=estado.cena[0],v=estado.verificacoes[0]
    posicionar(modelo,m)
    cadeiras.forEach((c,k)=>{
      c.grupo.rotation.y=m.rotacao_y_rad
      c.atualizar(m.cadeiras[k],!v.cadeiras[k].livre||v.portas.some(p=>p.conflitos.includes(m.cadeiras[k].id)))
    })
    canvas.dataset.posicao=JSON.stringify(modelo.position.toArray())
    canvas.dataset.giro=String(modelo.rotation.y)
    desenhar()
  },capturar(){
    const fator=render.getPixelRatio()
    render.setPixelRatio(Math.max(fator,1600/canvas.clientWidth))
    const saida=document.createElement('canvas')
    const w=saida.width=canvas.width,h=saida.height=canvas.height+64
    const ctx=saida.getContext('2d')
    desenhar()
    ctx.drawImage(canvas,0,0)
    render.setPixelRatio(fator)
    desenhar()
    ctx.fillStyle='#203c35';ctx.fillRect(0,h-64,w,64)
    ctx.fillStyle='white';ctx.font='19px sans-serif'
    ctx.fillText('ArboREAL · '+i.modelo_id+' · Render de referência',16,h-38,w-32)
    ctx.font='15px sans-serif';ctx.fillText(i.fonte,16,h-16,w-32)
    return new Promise(resolve=>saida.toBlob(resolve,'image/png'))
  }}
}
