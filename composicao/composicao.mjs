import {buscar,lerLink,base,validar} from './motor.mjs'
const $=id=>document.getElementById(id)
const texto=(id,v)=>{$(id).textContent=v}
const reais=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const num=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:3})
const mobile=()=>matchMedia('(max-width:820px)').matches
let versao=0,p,dados,indice=0,vista,ultima,controlador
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
  forma('rect',{x,y,width:p.w*s,height:p.h*s,fill:'#f1eee6',stroke:'#23392b','stroke-width':3})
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
  label(320,480-23,'Intervalo de '+num(par.entre)+' cm')
  svg.setAttribute('aria-label','Planta de '+p.w+' por '+p.h+' cm. Intervalo de '+num(par.entre)+' cm entre os contornos.')
}
function ficha({r,m,glb,d,ref,preco},k){
  const f=$('ficha').content.cloneNode(true),get=q=>f.querySelector(q)
  get('img').src=r.foto_peca
  get('img').alt=r.nome+' · '+r.sku
  get('[data-nome]').textContent=(k?'B':'A')+' · '+r.nome
  get('[data-sku]').textContent=r.sku+' · Referência '+m.id
  get('[data-preco]').textContent=reais(preco)+' no Pix'
  get('[data-material]').textContent=[r.especie,r.acabamento].filter(Boolean).join(' · ')
  f.querySelectorAll('[data-medida]').forEach((td,j)=>{
    const i=Math.floor(j/3),dif=d[i]-ref[i]
    td.textContent=[num(ref[i]),num(d[i]),(dif>0?'+':'')+num(dif)][j%3]
  })
  get('[data-nota]').textContent='Diferença do estoque em relação ao estudo. '+(r.observacao_modelo||'Confira o contorno na foto da peça.')
  get('[data-link]').href=r.url
  get('[data-bloco]').href=m.url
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
  texto('indice',(i+1)+' de '+num(n))
  texto('copiar','Copiar link')
  texto('subtotal',reais(par.custo))
  texto('saldo',p.fixo?'O teto original não foi compartilhado.':'Sobram '+reais(p.teto-par.custo)+' do teto informado.')
  texto('encaixe',num(par.entre)+' cm entre as peças'+(p.c?' após a reserva':''))
  texto('motivo','Folga lateral de pelo menos '+num(par.lateral)+' cm. '+(p.c?'Tracejado de '+p.c+' cm para as cadeiras. ':'')+
    (p.estilo==='combinado'?['Espécies e acabamentos diferentes ou sem confirmação.',par.itens[0].r.especie&&par.itens[0].r.especie===par.itens[1].r.especie?'Mesma espécie.':'Mesmo acabamento.','Mesma espécie e acabamento.'][par.score]:
    p.estilo==='economia'?'Em ordem de preço.':par.score+' de 2 peças com o perfil desejado.'))
  texto('data','Preços Pix no Brasil em '+new Date(dados.data).toLocaleString('pt-BR')+'.')
  $('cotacao').href=base+'/internacional/#quote='+par.itens.map(i=>i.r.sku).join(',')
  $('pecas').replaceChildren(...par.itens.map(ficha))
  planta(par)
  $('resultado').hidden=false
  $('erro3d').hidden=true
  $('camera').disabled=true
  vista?.limpar()
  try{
    const {criarVista}=await import('arbo/vista')
    if(v!==versao)return
    vista??=criarVista($('cena'),falha3d)
    await vista.exibir(p,par)
    if(v===versao&&$('erro3d').hidden)$('camera').disabled=false
  }catch(e){if(v===versao)falha3d(e)}
}
function atualizar(){
  const jantar=$('ambiente').value==='jantar'
  $('reserva').hidden=!jantar
  $('cadeiras').disabled=!jantar
  texto('parametros',$('ambiente').value+' · '+$('largura').value+' × '+$('profundidade').value+' cm')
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
    c:$('cadeiras').disabled?0:valor('cadeiras'),teto:Math.round(valor('orcamento')*100),estilo:$('estilo').value}
  validar(p)
  return p
}
async function carregar(hash){
  limpar()
  ultima=hash
  const v=versao
  try{
    p=hash?lerLink(hash):entrada()
    if(hash){
      for(const [id,k] of Object.entries({ambiente:'ambiente',largura:'w',profundidade:'h',folga:'g',cadeiras:'c',estilo:'estilo'}))$(id).value=p[k]
      $('orcamento').value=''
      atualizar()
    }
  }catch(e){
    texto('estado',e.message+' Informe os dados para uma nova busca.')
    $('filtros').open=true
    return
  }
  texto('estado','Conferindo preços e medidas no catálogo…')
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
    dados=buscar(prod,mod,p)
    if(!dados.lista.length){
      texto('estado',hash?'O par do link não está mais disponível com essas referências e medidas. Faça uma nova busca.':
        dados.cabem?'Nenhum par cabe no orçamento. Revise o teto informado.':'Não encontramos um par para essas medidas e folgas no estoque atual.')
      $('filtros').open=true
      return
    }
    if(hash)$('orcamento').value=dados.lista[0].custo/100
    texto('estado',hash?'Par compartilhado com preços atuais. Para outra busca, ajuste o teto sugerido pelo subtotal.':
      num(dados.lista.length)+' combinações para '+num(p.w*p.h/10000)+' m². '+(p.ambiente==='jantar'?'Cadeiras não incluídas.':''))
    if(mobile())$('filtros').open=false
    await exibir(0)
  }catch(e){
    if(v!==versao)return
    texto('estado','Não foi possível confirmar o estoque e os preços agora.')
    $('repetir').hidden=false
  }
}
function exportar(){
  const a=dados.lista[indice]
  const obj={versao:1,fonte:a.link,gerado_em:dados.data,ambiente:p.ambiente,largura_cm:p.w,profundidade_cm:p.h,
    folga_cm:p.g,reserva_cadeiras_cm:p.c,intervalo_cm:a.entre,subtotal_pix_brl:a.custo/100,
    sistema:'Planta em cm a partir do canto superior esquerdo, X à direita e Z para baixo. Giro horário em graus. GLB em metros, Y para cima, sem escala.',
    limites:'Estudo de contornos retangulares. Confira circulação, acesso e disponibilidade. Sem frete e serviços.',
    pecas:a.itens.map(({r,m,glb,centro,rot,x,y})=>({sku:r.sku,url:r.url,valor_brl:r.preco_brl,foto:r.foto_peca,
      medidas_estoque_cm:r.medidas_cm,modelo_id:m.id,medidas_referencia_cm:m.medidas_cm,glb_referencia:glb,
      contorno_cm:[x,y],centro_cm:centro,rotacao_graus:rot}))}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
  link.download='projeto-arboreal.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('criterios').oninput=()=>{
  limpar()
  if(location.hash)history.replaceState(null,'',location.pathname)
  texto('estado','Busque de novo para aplicar as alterações.')
}
$('criterios').onsubmit=e=>{e.preventDefault();history.replaceState(null,'',location.pathname);carregar('')}
$('repetir').onclick=()=>carregar(ultima)
$('anterior').onclick=()=>exibir(indice-1)
$('proxima').onclick=()=>exibir(indice+1)
$('camera').onclick=()=>vista?.restaurar()
$('json').onclick=exportar
$('copiar').onclick=async()=>{
  const link=dados.lista[indice].link,v=versao
  try{await navigator.clipboard.writeText(link);if(v===versao)texto('copiar','Link copiado')}
  catch{if(v===versao)prompt('Copie o link da composição',link)}
}
window.addEventListener('hashchange',()=>carregar(location.hash))
window.addEventListener('pageshow',e=>{if(e.persisted)carregar(location.hash)})
carregar(location.hash)
