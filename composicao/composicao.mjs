import {buscar,lerLink,base,validar,ambienteDaCategoria} from './motor.mjs'
import {montar} from './editor.mjs'
import {retangulo,area,validarSala,tracar,abertura} from './geometria.mjs'
let editor
const $=id=>document.getElementById(id)
const texto=(id,v)=>{$(id).textContent=v}
const {lang,labels,types,finishes,locales}=JSON.parse($('idioma-dados').textContent)
const tr=(k,...args)=>labels[k].replace(/\{(\d+)\}/g,(_,n)=>args[n])
const pathFor=code=>'/modelos/composicao/'+(code==='pt-BR'?'':code.toLowerCase()+'/')
const catalogo=base+'/internacional/'+(lang==='pt-BR'?'':lang.toLowerCase()+'/')
const moedaLink=()=>mercado&&/^[A-Z]{3}$/.test(mercado.value)?'?moeda='+mercado.value:''
const compartilhar=(par,code=lang)=>base+pathFor(code)+moedaLink()+new URL(par.link).hash
const moeda=new Intl.NumberFormat(lang,{style:'currency',currency:'BRL',currencyDisplay:lang==='pt-BR'?'symbol':'code'})
const mercado=document.querySelector('select[data-moeda]')
const casas=JSON.parse($('divisas')?.textContent||'{}')
const moedaAtual=()=>mercado?.value||'nacional'
const maximo=1e14
let escala=100, codigo=''
const reais=n=>mercado?window.arboExport.format(n):moeda.format(n/100)
async function preparar(){
  if(!mercado)return
  await window.arboExport.refresh()
  const k=mercado.value
  if(!k||mercado.closest('[hidden]')||!Object.hasOwn(casas,k))throw Error('Moeda indisponível')
  const campo=$('orcamento')
  if(codigo!==k){
    codigo=k
    escala=10**casas[k]
    campo.step=String(1/escala)
    campo.max=String(maximo/escala)
    campo.value=''
  }
}
const num=v=>v.toLocaleString(lang,{maximumFractionDigits:3})
function nomePeca({r,m,d}){
  return lang==='pt-BR'?r.nome:[types[m.tipo],num(d[0])+' × '+num(d[1])+' cm',r.especie].filter(Boolean).join(' · ')
}
function urlPeca(r){
  const link=catalogo+'p/'+r.sku+'/'
  return lang!=='pt-BR'&&r.fichas_por_idioma?.[lang]===link?link+moedaLink():r.url
}
const mobile=()=>matchMedia('(max-width:820px)').matches
let versao=0,p,dados,indice=0,vista,ultima,controlador
// O orçamento do Brasil só existe em português: nos outros idiomas fica oculto e sem texto.
if(lang==='pt-BR')texto('brasil','Orçamento no Brasil')
function planta(par){
  const svg=$('planta')
  svg.replaceChildren()
  const s=Math.min(532/p.w,384/p.h),x=(640-p.w*s)/2,y=(480-p.h*s)/2
  function forma(tipo,props,valor){
    const el=document.createElementNS(svg.namespaceURI,tipo)
    for(const [k,v] of Object.entries(props))el.setAttribute(k,v)
    if(valor)el.textContent=valor
    svg.append(el)
  }
  const label=(a,b,t,fill='#23392b')=>forma('text',{x:a,y:b,fill,'font-size':21,'font-weight':600,
    'text-anchor':'middle','dominant-baseline':'central'},t)
  if(p.sala){
    const pts=arr=>arr.map(([u,v])=>[x+u*s,y+v*s].join(',')).join(' ')
    const line=(arr,color,width=3,dash='')=>forma('polyline',{points:pts(arr),fill:'none',stroke:color,'stroke-width':width,'stroke-dasharray':dash})
    forma('polygon',{points:pts(p.sala.paredes),fill:'#f1eee6',stroke:'#23392b','stroke-width':4})
    for(const a of p.sala.aberturas){
      const {A,B,ponto}=abertura(p.sala,a)
      line([A,B],'#fff',6)
      if(a.tipo==='janela')line([A,B],'#368598',3)
      if(a.tipo==='porta'){
        const z=a.lado==='fim',r=a.largura*(a.giro==='fora'?-1:1)
        const arc=Array.from({length:21},(_,k)=>ponto(a.largura*(z?1-Math.cos(k*Math.PI/40):Math.cos(k*Math.PI/40)),r*Math.sin(k*Math.PI/40)))
        line([z?B:A,arc.at(-1)],'#90552a')
        line(arc,'#90552a',1.8,'4 3')
      }
    }
    for(const caminho of par.rotas)line(caminho,'#28775c',3,'7 5')
  }else forma('rect',{x,y,width:p.w*s,height:p.h*s,fill:'#f1eee6',stroke:'#23392b','stroke-width':3})
  label(320,y-22,num(p.w))
  label(x-27,240,num(p.h))
  par.itens.forEach(({centro:[u,v],rot,x:w,y:h},i)=>{
    if(rot%180)[w,h]=[h,w]
    const a=x+u*s,b=y+v*s
    if(!i&&p.c)forma('rect',{x:a-(w/2+p.c)*s,y:b-(h/2+p.c)*s,width:(w+2*p.c)*s,height:(h+2*p.c)*s,
      fill:'#ece0ce',stroke:'#98642b','stroke-width':2,'stroke-dasharray':'6 6'})
    forma('rect',{x:a-w*s/2,y:b-h*s/2,width:w*s,height:h*s,fill:i?'#925d2e':'#324e3a',rx:3})
    if(Math.min(w,h)*s<28)forma('circle',{cx:a,cy:b,r:15,fill:i?'#925d2e':'#324e3a'})
    label(a,b,i?'B':'A','#fff')
  })
  label(320,480-23,tr('gap',num(par.entre)))
  svg.setAttribute('aria-label',tr('area',num(p.w),num(p.h),num(par.entre)))
}
function ficha(item,k){
  const {r,m,glb,d,ref,preco}=item
  const f=$('ficha').content.cloneNode(true),get=q=>f.querySelector(q)
  const nome=nomePeca(item)
  get('img').src=r.foto_peca
  get('img').alt=nome+' · '+r.sku
  get('[data-nome]').textContent=(k?'B':'A')+' · '+nome
  get('[data-sku]').textContent=r.sku+' · '+tr('modelo',m.id)
  get('[data-preco]').textContent=tr('pix',reais(preco))
  get('[data-material]').textContent=[r.especie,finishes[r.acabamento]||r.acabamento].filter(Boolean).join(' · ')
  f.querySelectorAll('[data-medida]').forEach((td,j)=>{
    const i=Math.floor(j/3),dif=d[i]-ref[i]
    td.textContent=[num(ref[i]),num(d[i]),(dif>0?'+':'')+num(dif)][j%3]
  })
  get('[data-nota]').textContent=tr('nota')+(lang==='pt-BR'&&r.observacao_modelo?' '+r.observacao_modelo:'')
  get('[data-link]').href=urlPeca(r)
  get('[data-link]').hreflang=urlPeca(r)===r.url?'pt-BR':lang
  const local=base+'/modelos/'+lang.toLowerCase()+'/'+m.id+'/'
  const localized=lang!=='pt-BR' && m.paginas_por_idioma?.[lang]===local
  get('[data-bloco]').hreflang=localized?lang:'pt-BR'
  get('[data-bloco]').href=localized?local:m.url
  get('[data-glb]').href=glb
  return f
}
function falha3d(e){
  $('erro3d').hidden=false
  $('camera').disabled=true
  if(e)console.warn('Vista 3D indisponível',String(e).slice(0,120))
}
async function exibir(i){
  const v=++versao
  indice=i
  const par=dados.lista[i],n=dados.lista.length
  $('anterior').disabled=i===0
  $('proxima').disabled=i===n-1
  texto('indice',tr('indice',num(i+1),num(n)))
  texto('copiar',tr('copiar'))
  texto('subtotal',reais(par.custo))
  texto('saldo',p.fixo?tr('oculto'):tr('livre',reais(p.teto-par.custo)))
  texto('encaixe',tr(p.c?'reserva':'entre',num(par.entre)))
  const mesma=par.itens[0].r.especie&&par.itens[0].r.especie===par.itens[1].r.especie
  const criterio=p.estilo==='combinado'?tr(['diferente',mesma?'especie':'acabamento','ambos'][par.score]):
    p.estilo==='economia'?tr('economia'):tr('perfil',num(par.score))
  texto('motivo',[tr('lado',num(par.lateral)),p.c?tr('faixa',num(p.c)):'',criterio].filter(Boolean).join(' '))
  if(p.sala&&lang==='pt-BR'){
    const vaos=p.sala.aberturas.filter(a=>a.tipo!=='janela')
    const aviso=vaos.some(a=>a.largura<p.g)?' Há uma abertura mais estreita que a folga escolhida.':''
    texto('motivo',$('motivo').textContent+(vaos.length?' Tracejado verde indica trajetos com as portas abertas. Menor passagem nas aberturas de '+num(Math.min(...vaos.map(a=>a.largura)))+' cm.'+aviso:'')+' A simulação reserva a área de giro para dentro. Confira alturas de janelas e interferências no local.')
  }
  texto('data',tr('data',new Date(dados.data).toLocaleString(lang)))
  const ids=par.itens.map(i=>i.r.sku).join(','),raw=new URL(par.link).hash.slice('#v1='.length)
  $('cotacao').href=catalogo+moedaLink()+'#quote='+ids+'&scene='+raw
  if(lang==='pt-BR'){
    $('brasil').href=base+'/catalogo-ia/orcamento/#pecas='+ids+'&scene='+raw
    $('brasil').hidden=false
  }
  $('pecas').replaceChildren(...par.itens.map(ficha))
  planta(par)
  $('resultado').hidden=false
  $('erro3d').hidden=true
  $('camera').disabled=true
  vista?.limpar()
  try{
    const {criarVista}=await import('arbo/vista')
    if(v!==versao)return
    vista??=criarVista($('cena'),falha3d,tr('teclas'))
    await vista.exibir(p,par)
    if(v===versao&&$('erro3d').hidden)$('camera').disabled=false
  }catch(e){if(v===versao)falha3d(e)}
}
function atualizar(){
  const jantar=$('ambiente').value==='jantar'
  $('reserva').hidden=!jantar
  $('cadeiras').disabled=!jantar
  texto('parametros',tr($('ambiente').value)+' · '+$('largura').value+' × '+$('profundidade').value+' cm')
}
function limpar(){
  versao++;controlador?.abort();vista?.limpar()
  $('resultado').hidden=true
  $('repetir').hidden=true
  dados=null
  atualizar()
}
function entrada(){
  const valor=id=>$(id).valueAsNumber
  const p={ambiente:$('ambiente').value,w:valor('largura'),h:valor('profundidade'),g:valor('folga'),
    c:$('cadeiras').disabled?0:valor('cadeiras'),exportacao:codigo,teto:mercado&&!$('orcamento').value?maximo:Math.round(valor('orcamento')*escala),estilo:$('estilo').value}
  if(editor){
    const s=editor.ler()
    validarSala(s,p.w,p.h)
    if(s.aberturas.length||s.paredes.length!==4)p.sala=s
  }
  validar(p)
  return p
}
// Only an explicit switch on the same tab can carry a search budget.
// The shared URL always describes one fixed pair without a budget.
const memo='arbo-composicao:troca:v1'
function retomar(hash){
  try{
    const raw=sessionStorage.getItem(memo)
    sessionStorage.removeItem(memo)
    if(!raw||!hash)return
    const troca=JSON.parse(raw)
    if(troca.moeda===moedaAtual()&&troca.dest===location.href&&troca.expira>Date.now()&&Number.isInteger(troca.teto)&&
       troca.teto>=1&&troca.teto<=(mercado?maximo:1e9))return troca.teto
  }catch{}
}
async function carregar(hash){
  limpar()
  const categoria=ambienteDaCategoria(hash)
  if(categoria){
    $('ambiente').value=categoria
    if(!$('orcamento').value)$('orcamento').value=$('orcamento').defaultValue
    atualizar()
    history.replaceState(history.state,'',location.pathname+location.search)
    hash=''
  }
  ultima=hash
  const v=versao
  if(mercado){
    texto('estado',tr('consulta'))
    try{await preparar()}catch{
      if(v===versao){texto('estado',tr('falha'));$('repetir').hidden=false}
      return
    }
    if(v!==versao)return
  }
  const teto=retomar(hash)
  try{
    p=hash?lerLink(hash):entrada()
    if(hash){
      if(mercado){p.exportacao=codigo;p.teto=maximo}
      for(const [id,k] of Object.entries({ambiente:'ambiente',largura:'w',profundidade:'h',folga:'g',cadeiras:'c',estilo:'estilo'}))$(id).value=p[k]
      editor?.definir(p.sala||retangulo(p.w,p.h))
      $('orcamento').value=''
      atualizar()
    }
  }catch(e){
    texto('estado',tr(hash?'invalido':'erro'))
    $('filtros').open=true
    return
  }
  texto('estado',tr('consulta'))
  controlador=new AbortController()
  try{
    const signal=AbortSignal.any([controlador.signal,AbortSignal.timeout(20000)])
    const [prod,mod]=await Promise.all(['catalogo-ia','modelos'].map(async k=>{
      const r=await fetch('/'+k+'/catalogo.json',{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal})
      if(!r.ok)throw Error('Catálogo indisponível')
      return r.json()
    }))
    if(v!==versao)return
    const idade=Date.now()-Date.parse(prod.gerado_em)
    if(!Number.isFinite(idade)||idade>3600000||idade< -300000)throw Error('Dados desatualizados')
    let mostrar=0
    if(teto&&p.fixo){
      const filtros={...p,fixo:undefined,teto}
      const todos=buscar(prod,mod,filtros,window.arboExport?.quote)
      const pos=todos.lista.findIndex(par=>new URL(par.link).hash===hash)
      if(pos>=0){
        p=filtros;dados=todos;mostrar=pos
        $('orcamento').value=teto/escala
        history.replaceState(history.state,'',location.pathname+location.search)
        hash=''
      }
    }
    dados??=buscar(prod,mod,p,window.arboExport?.quote)
    if(!dados.lista.length){
      texto('estado',tr(hash?'vendido':dados.cabem?'teto':'sem'))
      $('filtros').open=true
      return
    }
    // Without a budget, suggest the subtotal of the first fitting pair.
    if(mercado&&!hash&&!$('orcamento').value){
      p.teto=dados.lista[0].custo
      dados.lista=dados.lista.filter(pair=>pair.custo<=p.teto)
      $('orcamento').value=p.teto/escala
    }
    if(hash)$('orcamento').value=dados.lista[0].custo/escala
    texto('estado',hash?tr('par'):tr('total',num(dados.lista.length),num((p.sala?area(p.sala.paredes):p.w*p.h)/10000))+
      (p.ambiente==='jantar'?' '+tr('cadeiras'):''))
    if(mobile()||editor)$('filtros').open=false
    await exibir(mostrar)
  }catch(e){
    if(v!==versao)return
    texto('estado',tr('falha'))
    $('repetir').hidden=false
  }
}
function exportar(){
  const a=dados.lista[indice]
  const obj={versao:1,fonte:compartilhar(a),idioma:lang,gerado_em:dados.data,ambiente:p.ambiente,largura_cm:p.w,profundidade_cm:p.h,
    folga_cm:p.g,reserva_cadeiras_cm:p.c,intervalo_cm:a.entre,...(mercado?{moeda:codigo,subtotal_exportacao:a.custo/escala}:{subtotal_pix_brl:a.custo/100}),
    ...(p.sala?{sala_cm:p.sala,rotas_cm:a.rotas}:{}),sistema:tr('sistema'),limites:tr('limites'),
    pecas:a.itens.map(({r,m,glb,centro,rot,x,y,preco})=>({sku:r.sku,url:r.url,ficha:urlPeca(r),...(mercado?{valor_exportacao:preco/escala}:{valor_brl:r.preco_brl}),foto:r.foto_peca,
      medidas_estoque_cm:r.medidas_cm,modelo_id:m.id,medidas_referencia_cm:m.medidas_cm,glb_referencia:glb,
      contorno_cm:[x,y],centro_cm:centro,rotacao_graus:rot}))}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
  link.download='projeto-arboreal.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
document.addEventListener('arbo:moeda',()=>{
  if(!mercado)return
  const par=dados?.lista[indice]
  carregar(par?new URL(par.link).hash:location.hash)
})
$('criterios').oninput=e=>{
  if(e.target===mercado)return
  limpar()
  if(location.hash)history.replaceState(history.state,'',location.pathname+location.search)
  texto('estado',tr('alterado'))
}
$('criterios').onsubmit=async e=>{
  e.preventDefault();history.replaceState(history.state,'',location.pathname+location.search)
  await carregar('')
  if(editor)($('resultado').hidden?$('estado'):$('resultado')).scrollIntoView({block:'start'})
}
$('repetir').onclick=()=>carregar(ultima)
$('anterior').onclick=()=>exibir(indice-1)
$('proxima').onclick=()=>exibir(indice+1)
$('camera').onclick=()=>vista?.restaurar()
$('json').onclick=exportar
$('copiar').onclick=async()=>{
  const link=compartilhar(dados.lista[indice]),v=versao
  try{await navigator.clipboard.writeText(link);if(v===versao)texto('copiar',tr('copiado'))}
  catch{if(v===versao)prompt(tr('link'),link)}
}
$('lingua').onchange=()=>{
  const code=$('lingua').value
  if(!locales.includes(code)||code===lang)return
  const atual=dados?.lista[indice]
  const dest=atual?compartilhar(atual,code):base+pathFor(code)+moedaLink()+location.hash
  try{
    if(atual&&!p.fixo)sessionStorage.setItem(memo,JSON.stringify({dest,expira:Date.now()+30000,teto:p.teto,moeda:moedaAtual()}))
  }catch{}
  location.assign(dest)
}
if(lang==='pt-BR'){
  editor=montar({largura:$('largura'),profundidade:$('profundidade'),tracar,validar:validarSala,aoMudar:()=>{
    limpar();ultima='';texto('estado',tr('alterado'))
    if(location.hash)history.replaceState(history.state,'',location.pathname+location.search)
  }})
  $('filtros').open=false
}
window.addEventListener('hashchange',()=>carregar(location.hash))
window.addEventListener('pageshow',e=>{if(e.persisted){$('lingua').value=lang;carregar(location.hash)}})
carregar(location.hash)
