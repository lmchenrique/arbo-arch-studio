// Coordenadas em (X, Z) de planta, com Z para baixo e giro horário positivo.
export const rad = graus => graus * Math.PI / 180
export const soma = ([x,z],[u,v]) => [x+u,z+v]
export const sub = ([x,z],[u,v]) => [x-u,z-v]
export const meio = (a,b) => soma(a,b).map(v=>v/2)
export const giro = ([x,z],graus) => {
  const c=Math.cos(rad(graus)), s=Math.sin(rad(graus))
  return [x*c-z*s, x*s+z*c]
}
export const medida = n => Math.round(n*1000)/1000
export const limites = pontos => [Math.min,Math.max].map(fn=>
  [0,1].map(i=>fn(...pontos.map(p=>p[i]))))
export const lados = pol => pol.map((a,i)=>[a,pol[(i+1)%pol.length]])
export function retangulo(centro, [l,w], graus=0) {
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>soma(centro,giro([x*l/2,z*w/2],graus)))
}

const eps=1e-7
const dot = ([x,z],[u,v]) => x*u+z*v
const cross = ([x,z],[u,v]) => x*v-z*u
const dist = (p,a,b) => {
  const v=sub(b,a), w=sub(p,a)
  const t=Math.max(0,Math.min(1,dot(w,v)/(dot(v,v)||1)))
  return Math.hypot(w[0]-v[0]*t,w[1]-v[1]*t)
}
function separacao(a,b,c,d) {
  const sinal=(p,q,r)=>cross(sub(q,p),sub(r,p))
  if(sinal(a,b,c)*sinal(a,b,d)<0 && sinal(c,d,a)*sinal(c,d,b)<0) return 0
  return Math.min(dist(a,c,d),dist(b,c,d),dist(c,a,b),dist(d,a,b))
}
export function poligonoSimples(pol) {
  const arestas=lados(pol)
  if(Math.abs(arestas.reduce((s,[p,q])=>s+cross(p,q),0))<eps) return false
  return arestas.every(([a,b],i)=>{
    const c=arestas[(i+1)%pol.length][1]
    if(dist(a,b,b)<eps || dist(c,a,b)<eps || dist(a,b,c)<eps) return false
    return arestas.every(([u,v],j)=>j<=i+1 || (!i && j===pol.length-1) || separacao(a,b,u,v)>eps)
  })
}
function dentro(p,pol) {
  let ok=false
  for(const [a,b] of lados(pol)) {
    if(dist(p,a,b)<eps) return true
    if((a[1]>p[1])!==(b[1]>p[1]) &&
      p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])) ok=!ok
  }
  return ok
}
function bordas(a,b) {
  const arestas=lados(b)
  return Math.min(...lados(a).map(([p,q])=>Math.min(...arestas.map(([u,v])=>separacao(p,q,u,v)))))
}
export function distancia(a,b) {
  if(dentro(a[0],b)||dentro(b[0],a))return 0
  return bordas(a,b)
}
// Nos recortes côncavos, um lado do tampo pode sair da sala mesmo com os quatro cantos dentro.
function ateParede(pol,sala) {
  if(!pol.every(p=>dentro(p,sala))) return null
  const separacao=bordas(pol,sala)
  if(separacao>eps)return separacao
  for(const [a,b] of lados(pol)) {
    const v=sub(b,a), cortes=[0,1]
    for(const [c,d] of lados(sala)){
      const u=sub(d,c), den=cross(v,u)
      if(Math.abs(den)<eps)continue
      const t=cross(sub(c,a),u)/den, f=cross(sub(c,a),v)/den
      if(t>0 && t<1 && f>=0 && f<=1)cortes.push(t)
    }
    cortes.sort((x,y)=>x-y)
    for(let k=1;k<cortes.length;k++){
      const t=(cortes[k]+cortes[k-1])/2
      if(!dentro(soma(a,[t*v[0],t*v[1]]),sala))return null
    }
  }
  return 0
}

// Setor circular externo. As tangentes evitam ignorar uma quina entre duas
// amostras do arco. Em um vão de 85 cm o excesso máximo é inferior a 0,014 cm.
export function varredura(porta) {
  const {dobradica_cm:a,extremo_fechado_cm:b,abertura_graus:g,sentido}=porta
  const n=Math.ceil(g/2), passo=g/n*(sentido==='horario'?1:-1), v=sub(b,a)
  const raio=v.map(x=>x/Math.cos(rad(passo/2)))
  return [a,b,...Array.from({length:n},(_,i)=>soma(a,giro(raio,(i+.5)*passo))),soma(a,giro(v,g*passo/Math.abs(passo)))]
}

// A posição representa o centro da projeção máxima. O pivô do arquivo pode estar deslocado.
export function projetar(item) {
  const {comprimento:l,largura:w,altura:h}=item.dimensoes_cm
  const {posicao_cm:centro,rotacao_graus:g}=item
  const offset=item.projecao_cm?meio(item.projecao_cm.min,item.projecao_cm.max):[0,0]
  const pivo=sub(centro,giro(offset,g))
  const local=p=>soma(pivo,giro(p,g))
  const apoios=(item.apoios_cm??[]).map(a=>({id:a.id,poligono:retangulo(local(a.centro),a.tamanho,g)}))
  const cadeiras=(item.cadeiras??[]).map(c=>{
    const sinal=Math.sign(c.centro[1])||1
    const pos=local(soma(c.centro,[0,sinal*c.recuo_cm]))
    return {...c, pos, sinal, poligono:retangulo(pos,c.tamanho,g)}
  })
  return {id:item.id,centro,rotacao_graus:g,altura_cm:h,apoios,cadeiras,
    poligono:retangulo(centro,[l,w],g),
    posicao_m:[pivo[0]/100,0,pivo[1]/100],rotacao_y_rad:-rad(g)}
}

// O volume considera a orientação indicada pela equipe de entrega. Jamais
// inferir as medidas da embalagem a partir do móvel montado ou de um GLB.
export function verificarEntrega(doc) {
  const {volume_cm:volume,trechos=[],estado}=doc.entrega
  const resultado=trechos.map(t=>{
    const porta=doc.portas.find(p=>p.id===t.porta_id)
    const largura=porta?Math.hypot(...sub(porta.extremo_fechado_cm,porta.dobradica_cm)):t.largura_cm
    const altura=porta?porta.altura_cm:t.altura_cm
    const menor=volume?Math.min(largura-volume.largura,altura-volume.altura,
      t.profundidade_cm===undefined?Infinity:t.profundidade_cm-volume.comprimento):null
    return {id:t.id,largura_cm:medida(largura),altura_cm:altura,
      saldo_cm:menor===null?null:medida(menor),bloqueio:menor!==null&&menor<0}
  })
  const impedida=resultado.some(t=>t.bloqueio)
  return {estado:impedida?'impedida':estado,trechos:resultado}
}

export function verificar(doc,item,projecoes=doc.instancias.map(projetar)) {
  const cena=projecoes.find(p=>p.id===item.id), pol=cena.poligono
  const outros=projecoes.filter(p=>p.id!==item.id)
  const fixos=doc.obstaculos.map(o=>({id:o.id,poligono:o.poligono_cm})).concat(outros)
  const vizinhas=outros.flatMap(m=>m.cadeiras.map(c=>({...c,id:m.id+'/'+c.id})))
  const [min,max]=limites(doc.poligono_cm), [a,b]=limites(pol)
  const lados_cm=[a[0]-min[0],max[0]-b[0],a[1]-min[1],max[1]-b[1]].map(medida)
  const parede=ateParede(pol,doc.poligono_cm)
  const obstaculos=fixos.map(o=>({id:o.id,distancia_cm:medida(distancia(pol,o.poligono))}))
  const minimo=parede===null?null:Math.min(parede,...fixos.map(o=>distancia(pol,o.poligono)))
  const cadeiras=cena.cadeiras.map(c=>{
    const livre=ateParede(c.poligono,doc.poligono_cm)
    const conflitos=[...fixos,...vizinhas,...cena.cadeiras.filter(v=>v.id!==c.id)]
      .filter(o=>distancia(o.poligono,c.poligono)<eps).map(o=>o.id)
    const apoios=cena.apoios.filter(o=>distancia(o.poligono,c.poligono)<eps).map(o=>o.id)
    const tampo=distancia(c.poligono,pol)<eps &&
      c.altura_assento_cm>=cena.altura_cm-(item.espessura_cm??0)
    return {id:c.id,parede_cm:livre===null?null:medida(livre),conflitos,apoios,tampo,
      livre:livre>eps&&!conflitos.length&&!apoios.length&&!tampo}
  })
  const portas=doc.portas.map(p=>{
    const setor=varredura(p)
    const conflitos=[cena,...cena.cadeiras,...doc.obstaculos.map(o=>({id:o.id,poligono:o.poligono_cm}))]
      .filter(o=>distancia(setor,o.poligono)<eps).map(o=>o.id)
    return {id:p.id,conflitos}
  })
  const luzes=doc.iluminacao.map(l=>({
    id:l.id,desvio_cm:medida(Math.hypot(...sub(l.posicao_cm,cena.centro))),
    acima_cm:medida(l.altura_cm-cena.altura_cm),
    diferenca_graus:medida(Math.abs(((l.rotacao_graus-item.rotacao_graus)%180+270)%180-90))
  }))
  const acesso=verificarEntrega(doc)
  return {id:item.id,rotacao_graus:item.rotacao_graus,lados_cm,
    folga_minima_cm:minimo===null?null:medida(minimo),
    cabe:minimo!==null && minimo+eps>=item.folga_cm && obstaculos.every(o=>o.distancia_cm>0) && cena.altura_cm<=doc.pe_direito_cm,
    obstaculos,portas,cadeiras,luzes,entrega:acesso.estado,trechos:acesso.trechos,
    base_verificada:!!cena.apoios.length && !!cadeiras.length}
}

export function testarOrientacoes(doc,id) {
  const item=doc.instancias.find(i=>i.id===id)
  if(!item)throw Error('Instância ausente')
  const centro=meio(...limites(doc.poligono_cm))
  return [0,90].map(rotacao_graus=>{
    const movel={...item,posicao_cm:centro,rotacao_graus}
    const instancias=doc.instancias.map(i=>i.id===id?movel:i)
    return {...verificar({...doc,instancias},movel),posicao_cm:centro}
  })
}
