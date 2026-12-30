import {validarSala,analisar,codificar,decodificar} from './geometria.mjs'
export const base='https://www.arboreal.com.br'
export const rota=base+'/modelos/composicao/'
const pares={jantar:['MJ','AP'],estar:['MC','PO'],hall:['AP','BA']}
const tipos={'Mesa de Jantar':'MJ',Aparador:'AP','Mesa de Centro':'MC',Poltrona:'PO',Banco:'BA'}
const estilos=['combinado','organico','retas','economia']
export const medidas=m=>['comprimento','largura','altura'].map(k=>m?.[k])
const inteiro=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const valido=s=>/^[A-Za-z0-9_-]{1,80}$/.test(s||'')
const id=s=>/^[a-z0-9-]{1,80}$/.test(s||'')
export function validar({ambiente,w,h,g,c,estilo,teto,exportacao}){
  if(!Object.hasOwn(pares,ambiente)||!estilos.includes(estilo)||!inteiro(w,100,3000)||
    !inteiro(h,100,3000)||!inteiro(g,1,500)||!inteiro(c,0,ambiente==='jantar'?150:0)||
    !inteiro(teto,exportacao?1:100,exportacao?1e14:1e9)) throw Error('Confira as medidas, o ambiente e o orçamento.')
}
// Entrada de uma categoria sem fixar peças, preço ou dimensões no link.
export function ambienteDaCategoria(hash){
  return /^#ambiente=(jantar|estar|hall)$/.exec(hash)?.[1] ?? null
}
export function lerLink(hash){
  if(!hash.startsWith('#v1=')||hash.length>900)throw Error('Link de composição inválido.')
  const partes=hash.slice(4).split(',')
  const [ambiente,w,h,g,c,estilo,a,m,b,n]=partes
  if(partes.length<10||![w,h,g,c].every(s=>/^\d{1,4}$/.test(s))||
    !valido(a)||!valido(b)||a===b||!id(m)||!id(n))throw Error('Link de composição inválido.')
  const p={ambiente,w:+w,h:+h,g:+g,c:+c,estilo,teto:1e9,fixo:[a,m,b,n]}
  if(partes.length>10){
    p.sala=decodificar(partes.slice(10),p.w,p.h)
    if(codificar(p.sala)!==','+partes.slice(10).join(','))throw Error('Planta inválida')
  }
  validar(p)
  return p
}
function conferir(r,modelos){
  const m=modelos.get(r.modelo_id), glb=r.arquivos?.glb
  if(!m||!valido(r.sku)||!id(m.id)||r.disponibilidade!=='em_estoque'||r.inclui_base===false||
    r.tipo_vinculo!=='referencia'||r.pendencia_altura||r.pendencia_medidas||r.revisao_dimensional||
    (r.tipo||tipos[r.categoria])!==m.tipo||!/^https:\/\/(img|www)\.arboreal\.com\.br\//.test(r.foto_peca)||
    r.url!==base+'/loja/'+r.sku||m.url!==base+'/modelos/'+m.id+'/'||
    glb!==m.arquivos?.glb||!/^https:\/\/www\.arboreal\.com\.br\/modelos\/arquivos\/(?:[a-z]+\/)?models\/[a-z0-9-]+\.glb$/.test(glb)||
    !glb.endsWith('/'+m.id+'.glb'))return
  const d=medidas(r.medidas_cm),ref=medidas(m.medidas_cm)
  if(![...d,...ref].every(v=>Number.isFinite(v)&&v>0)||
    medidas(r.medidas_referencia_cm).some((v,i)=>v!==ref[i]))return
  const preco=Math.round(r.preco_brl*100)
  if(!Number.isFinite(r.preco_brl)||!inteiro(preco,1,1e9)||Math.abs(preco-r.preco_brl*100)>1e-6)return
  const nome=[r.nome,r.caracteristica].join(' ').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  return {r,m,glb,ref,d,preco,nome,x:Math.max(d[0],ref[0]),y:Math.max(d[1],ref[1])}
}
function afinidade(a,b,estilo){
  if(estilo==='economia')return 0
  if(estilo==='combinado')return ['especie','acabamento'].filter(k=>a.r[k]&&a.r[k]===b.r[k]).length
  return [a,b].filter(i=>estilo==='organico'?i.nome.includes('organic')||i.m.padrao==='radicular':
    /borda (reta|clean)/.test(i.nome)).length
}
export function encaixe(a,b,{w,h,g,c}){
  const giro=b.m.id==='encosto-127'?90:0
  const [bx,by]=giro?[b.y,b.x]:[b.x,b.y]
  const ax=a.x+c*2,ay=a.y+c*2
  let melhor
  for(const [angulo,L,P] of [[0,w,h],[90,h,w]]){
    const lateral=(L-Math.max(ax,bx))/2,entre=(P-g-by-ay)/2
    const livre=Math.min(lateral,entre)
    if(livre<g||melhor&&melhor.livre>=livre)continue
    const itens=[[a,entre+ay/2,0],[b,P-g-by/2,giro]].map(([i,v,t])=>({
      ...i,centro:angulo?[w-v,L/2]:[L/2,v],rot:angulo+t
    }))
    melhor={lateral,entre,angulo,livre,itens}
  }
  return melhor
}
export function buscar(produtos,blocos,p,cotar){
  validar(p)
  if(!produtos.gerado_em||produtos.gerado_em!==blocos.gerado_em||produtos.moeda!=='BRL'||
     produtos.versao!==1||blocos.versao!==1||blocos.unidades?.glb!=='m')
    throw Error('Catálogo em atualização. Tente novamente.')
  const modelos=new Map(blocos.itens.map(m=>[m.id,m]))
  if(modelos.size!==blocos.itens.length||new Set(produtos.itens.map(i=>i.sku)).size!==produtos.itens.length)
    throw Error('Não foi possível confirmar os códigos do catálogo.')
  const [A,B]=pares[p.ambiente].map((tipo,k)=>produtos.itens.filter(r=>(r.tipo||tipos[r.categoria])===tipo&&
    (!p.fixo||r.sku===p.fixo[2*k]&&r.modelo_id===p.fixo[2*k+1])).map(r=>conferir(r,modelos)).filter(Boolean))
  if(p.exportacao){
    for(const item of [...A,...B]){
      const q=cotar(item.r.sku,item.preco)
      if(!q||q.currency!==p.exportacao||!inteiro(q.minor,1,1e14))throw Error('Preço de exportação indisponível')
      item.preco=q.minor
    }
  }
  if(p.sala)validarSala(p.sala,p.w,p.h)
  const plano=p.sala&&analisar(p.sala,p.g)
  const sufixo=codificar(p.sala),cache=new Map()
  function posicionar(a,b){
    if(!plano)return encaixe(a,b,p)
    const key=[a.x,a.y,b.x,b.y,b.m.id==='encosto-127'].join('/')
    if(cache.has(key)){
      const z=cache.get(key)
      return z&&{...z,itens:z.itens.map(({centro,rot},i)=>({...i?b:a,centro,rot}))}
    }
    let melhor
    for(const [x,X,y,Y] of plano.rects){
      const r=encaixe(a,b,{...p,w:X-x,h:Y-y})
      if(!r||melhor&&melhor.livre>=r.livre)continue
      for(const item of r.itens){item.centro[0]+=x;item.centro[1]+=y}
      const rotas=plano.rota(r.itens,p.c)
      if(rotas)melhor={...r,rotas}
    }
    cache.set(key,melhor)
    return melhor
  }
  let cabem=0
  const lista=[]
  for(const a of A)for(const b of B){
    const pose=posicionar(a,b)
    if(!pose)continue
    cabem++
    const custo=a.preco+b.preco
    if(custo>p.teto)continue
    const score=afinidade(a,b,p.estilo)
    const ordem=[-score,p.estilo==='economia'?custo:-a.d[0]*a.d[1],custo,a.r.sku,b.r.sku]
    const link=rota+'#v1='+[p.ambiente,p.w,p.h,p.g,p.c,p.estilo,a.r.sku,a.m.id,b.r.sku,b.m.id].join(',')+sufixo
    lista.push({...pose,custo,score,ordem,link})
  }
  lista.sort((a,b)=>{
    for(const [k,v] of a.ordem.entries())if(v!==b.ordem[k])return v<b.ordem[k]?-1:1
    return 0
  })
  return {lista,cabem,data:produtos.gerado_em}
}
