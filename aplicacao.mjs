import {criarAdaptador,lerModelos,validar} from './adaptador.mjs'
import {planta} from './planta.mjs'

const $=id=>document.getElementById(id)
const chave='arbo-arch:maquete:mj-240:v1'
const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1})
const pacote=JSON.parse($('pacote')?.textContent??'null')
const ler=async url=>{
  if(pacote)return pacote[url]
  const resp=await fetch(url)
  if(!resp.ok)throw Error('Arquivo local indisponível')
  return resp.json()
}
function baixar(nome,blob) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=nome
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  document.querySelector('details').open=false
}
function mostrar(id,texto,critico=false){
  $(id).textContent=texto
  $(id).classList.toggle('aviso',critico)
}
async function iniciar(){
  const [base,manifesto]=await Promise.all([ler('/ambiente.exemplo.json'),ler('/acervo/manifest.json')])
  const ref=lerModelos(manifesto)('mj-240'),id=base.instancias[0].id
  const inicial=base.instancias[0]
  if(ref.arquivo!==inicial.arquivo||['comprimento','largura','altura'].some(k=>ref.dimensoes_cm[k]!==inicial.dimensoes_cm[k]))
    throw Error('O GLB do exemplo mudou. Confira o acervo.')
  let anterior=null
  try {
    const salvo=localStorage.getItem(chave)
    if(salvo){
      const doc=validar(JSON.parse(salvo)),i=doc.instancias[0]
      // Este visor demonstra somente a sala fixa de exemplo. Recupera apenas os controles editáveis.
      if(i.id!==id||i.modelo_id!==ref.modelo_id||![0,90].includes(i.rotacao_graus))throw Error()
      anterior={posicao_cm:i.posicao_cm,rotacao_graus:i.rotacao_graus,folga_cm:i.folga_cm,recuo_cm:i.cadeiras[0].recuo_cm}
    }
  } catch {mostrar('status','Estudo local indisponível')}
  let vista,estado,arraste
  function salvar(json){
    try {localStorage.setItem(chave,json);mostrar('status','Salvo neste navegador')}
    catch{mostrar('status','Sem armazenamento');mostrar('erro','Alterações apenas nesta aba. Exporte o JSON para guardá-las.')}
  }
  function atualizar(e) {
    estado=e
    const i=e.documento.instancias[0],v=e.verificacoes[0],o=e.orcamento.itens[0]
    const [x,z]=i.posicao_cm
    $('planta').innerHTML=planta(e)
    $('desfazer').disabled=!app.podeDesfazer()
    $('x').value=x
    $('z').value=z
    $('folga').value=i.folga_cm
    $('recuo').value=i.cadeiras[0].recuo_cm
    $('recuoValor').value=$('recuo').value+' cm'
    const d=i.dimensoes_cm
    mostrar('medida','Mesa de jantar · '+d.comprimento+' × '+d.largura+' × '+d.altura+' cm')
    mostrar('onde','Centro em X '+fmt(x)+' e Z '+fmt(z)+' cm · Giro de '+i.rotacao_graus+'°')
    const menor=v.folga_minima_cm
    mostrar('folgas',menor===null?'O tampo ultrapassa o limite da sala.':
      'Menor folga de '+fmt(menor)+' cm. '+(v.cabe?'Atende aos ':'Abaixo dos ')+i.folga_cm+' cm desejados.',!v.cabe)
    const conflito=v.cadeiras.filter(c=>!c.livre),livres=v.cadeiras.map(c=>c.parede_cm??0)
    const pes=conflito.filter(c=>c.apoios.length)
    mostrar('cadeiras',pes.length?'Interferência na base em '+pes.map(c=>c.id).join(', ')+'.':
      conflito.length?'Cadeira no limite da sala ou em conflito.':
      'Cadeiras sem conflito com a base. Menor distância à parede de '+fmt(Math.min(...livres))+' cm.',!!conflito.length)
    const porta=v.portas[0].conflitos
    mostrar('portas',porta.length?'A porta atinge '+porta.join(', ')+'.':'A porta abre sem atingir o conjunto.',!!porta.length)
    const luz=v.luzes[0]
    mostrar('luz','Pendente a '+luz.acima_cm+' cm do tampo. '+(luz.desvio_cm||luz.diferenca_graus?
      'Desvio de '+fmt(luz.desvio_cm)+' cm e '+luz.diferenca_graus+'°.':'Eixo alinhado.'),!!(luz.desvio_cm||luz.diferenca_graus))
    const vao=v.trechos[0]
    mostrar('entrega','Porta de '+fmt(vao.largura_cm)+' × '+fmt(vao.altura_cm)+' cm. Entrega a conferir.')
    const item=e.itens[0]
    mostrar('item','1 × '+item.modelo_id+' · '+item.rotacao_graus+'° · '+(item.sku??'Sem SKU'))
    mostrar('valor',o.preco_brl===null?'Valor a consultar':o.preco_brl.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}))
    mostrar('aviso',o.aviso)
    for(const b of $('opcoes').children){
      b.setAttribute('aria-pressed',String(+b.dataset.g===i.rotacao_graus&&x===220&&z===165))
    }
    vista?.atualizar(e)
    document.dispatchEvent(new CustomEvent('arbo:ambiente',{detail:structuredClone(e)}))
  }
  if(anterior) {
    const i=structuredClone(base)
    const {recuo_cm,...props}=anterior
    Object.assign(i.instancias[0],props)
    i.instancias[0].cadeiras.forEach(c=>c.recuo_cm=recuo_cm)
    if(recuo_cm>=-12&&recuo_cm<=50&&props.folga_cm<=500){
      // Restauração não conta como ação do usuário.
      Object.assign(base.instancias[0],i.instancias[0])
    }
  }
  const app=criarAdaptador(base,{salvar,aoMudar:atualizar})
  function mover(mudanca,previa=false){
    const i=estado.documento.instancias[0]
    const ang=mudanca.rotacao_graus??i.rotacao_graus
    const [a,b]=ang===90?[50,120]:[120,50]
    const [x,z]=mudanca.posicao_cm??i.posicao_cm
    const limitar=(v,min,max)=>Math.max(min,Math.min(max,Math.round(v)))
    app.alterar(id,{...mudanca,posicao_cm:[limitar(x,a,440-a),limitar(z,b,330-b)]},previa)
  }
  for(const op of app.opcoes(id)) {
    const b=document.createElement('button')
    b.dataset.g=op.rotacao_graus
    b.textContent=op.rotacao_graus+'° · '+op.lados_cm[0]+' e '+op.lados_cm[2]+' cm'
    b.onclick=()=>app.centralizar(id,op.rotacao_graus)
    $('opcoes').append(b)
  }
  atualizar(app.ler())
  $('desfazer').onclick=()=>app.desfazer()
  $('centrar').onclick=()=>app.centralizar(id,estado.itens[0].rotacao_graus)
  $('girar').onclick=()=>mover({rotacao_graus:estado.itens[0].rotacao_graus===0?90:0})
  for(const campo of ['x','z','folga'])$(campo).onchange=()=>{
    if(!$(campo).value||!$(campo).checkValidity()){atualizar(app.ler());return}
    mover({posicao_cm:[+$('x').value,+$('z').value],folga_cm:+$('folga').value})
  }
  $('recuo').oninput=()=>app.alterar(id,{recuo_cm:+$('recuo').value},true)
  $('recuo').onchange=()=>app.alterar(id,{recuo_cm:+$('recuo').value})
  const plano=$('planta')
  function ponto(e){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(plano.firstElementChild.getScreenCTM().inverse())
    return [p.x,p.y]
  }
  plano.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||!e.target.closest('svg'))return
    const p=ponto(e)
    if(p[0]<0||p[0]>440||p[1]<0||p[1]>330)return
    const [x,z]=estado.itens[0].posicao_cm
    arraste=e.target.closest('[data-mesa]')?[p[0]-x,p[1]-z]:[0,0]
    plano.setPointerCapture(e.pointerId)
  }
  function deslocar(e,previa) {
    if(!arraste||!e.isPrimary)return
    const [x,z]=ponto(e)
    mover({posicao_cm:[x-arraste[0],z-arraste[1]]},previa)
    if(!previa)arraste=null
  }
  plano.onpointermove=e=>deslocar(e,true)
  plano.onpointerup=e=>deslocar(e,false)
  plano.onpointercancel=()=>{arraste=null;atualizar(app.ler())}
  plano.onkeydown=e=>{
    const v={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(e.key.toLowerCase()==='r')$('girar').click()
    if(v){e.preventDefault();mover({posicao_cm:estado.itens[0].posicao_cm.map((n,k)=>n+(e.shiftKey?10:1)*v[k])})}
  }
  $('json').onclick=()=>baixar('ambiente.json',new Blob([app.exportar()],{type:'application/json'}))
  $('svg').onclick=()=>baixar('planta.svg',new Blob([planta(app.ler(),true)],{type:'image/svg+xml'}))
  document.addEventListener('click',e=>{if(!e.target.closest('details'))document.querySelector('details').open=false})
  try {
    const {criarCena}=await import('./cena.mjs')
    vista=await criarCena($('cena'),base,pacote?.glb)
    vista.atualizar(estado)
    $('aguarde').hidden=true
    $('png').disabled=$('enquadrar').disabled=false
    $('enquadrar').onclick=vista.enquadrar
    $('png').onclick=async()=>baixar('render.png',await vista.capturar())
  } catch(e) {
    $('cena').hidden=true
    mostrar('aguarde','Vista 3D indisponível. Confira o GLB e o suporte a WebGL 2. A planta e o JSON continuam disponíveis.')
    console.warn(e.message)
  }
}
iniciar().catch(e=>mostrar('erro',e.message))
