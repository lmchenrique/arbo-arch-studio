// Centímetros, X para a direita e Y para baixo. Salas ortogonais, sentido horário.
export const retangulo=(w,h)=>({paredes:[[0,0],[w,0],[w,h],[0,h]],aberturas:[]})
export const area=P=>P.reduce((v,[x,y],i)=>v+x*P[(i+1)%P.length][1]-y*P[(i+1)%P.length][0],0)/2
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const faixa=(a,b)=>[Math.min(a,b),Math.max(a,b)]
const caixa=(a,b)=>[...faixa(a[0],b[0]),...faixa(a[1],b[1])]
const cruza=([a,b,c,d],[e,f,g,h])=>a<f&&b>e&&c<h&&d>g
const dentro=(p,x,y)=>p.filter(([u,v],i)=>(v>y)!==(p[(i+1)%p.length][1]>y)&&x<u).length%2===1
const limites=(P,k)=>[Math.min(...P.map(t=>t[k])),Math.max(...P.map(t=>t[k]))]
export function abertura(s,a){
  const P=s.paredes,[x,y]=P[a.parede],[u,v]=P[(a.parede+1)%P.length]
  const dx=Math.sign(u-x),dy=Math.sign(v-y)
  const ponto=(l,prof=0)=>[x+dx*(a.pos+l)-dy*prof,y+dy*(a.pos+l)+dx*prof]
  return {ponto,A:ponto(0),B:ponto(a.largura),n:[-dy,dx],L:dist([x,y],[u,v])}
}
export function validarSala(s,w,h){
  const P=s.paredes,N=P.length
  const erro=t=>{throw Error(t||'Confira o contorno. Desenhe paredes retas, sem cruzar o traço.')}
  if(N<4||N>20||s.aberturas.length>12||P.some(t=>t.length!==2||t.some(v=>!Number.isInteger(v)||v<0||v>3000)))erro()
  for(const [k,total] of [w,h].entries()){
    const [a,b]=limites(P,k)
    if(a!==0||b<100||total!=null&&b!==total)erro()
  }
  if(area(P)<=0)erro()
  const lados=P.map((a,i)=>caixa(a,P[(i+1)%N]))
  lados.forEach(([a,b,c,d],i)=>{
    if((a===b)===(c===d)||b-a+d-c<10||(a===b)===(lados[(i+1)%N][0]===lados[(i+1)%N][1]))erro()
    for(let j=i+2;j<N;j++){
      if(!i&&j===N-1)continue
      const [e,f,g,h]=lados[j]
      if(a<=f&&b>=e&&c<=h&&d>=g)erro()
    }
  })
  const giros=[]
  for(const [i,a] of s.aberturas.entries()){
    if(!['janela','vao','porta'].includes(a.tipo)||!['inicio','fim'].includes(a.lado)||!['dentro','fora'].includes(a.giro)||
      ![a.parede,a.pos,a.largura].every(v=>Number.isInteger(v)&&v>=0)||a.parede>=N||a.largura<30)erro()
    const {ponto,A,L}=abertura(s,a)
    if(a.pos+a.largura>L||s.aberturas.slice(0,i).some(b=>b.parede===a.parede&&a.pos<b.pos+b.largura&&b.pos<a.pos+a.largura))erro('Confira as aberturas dessa parede.')
    if(a.tipo==='porta'&&a.giro==='dentro'){
      const limite=caixa(A,ponto(a.largura,a.largura))
      if(lados.some(l=>cruza(l,limite))||giros.some(b=>cruza(b,limite)))erro('O espaço de giro coincide com outra porta ou parede. Ajuste a posição ou o sentido.')
      giros.push(limite)
    }
  }
}
export function tracar(pts,w,h){
  const erro=()=>{throw Error('Contorne a sala inteira e volte ao início. Marque os cantos em ângulo reto.')}
  if(pts.length<4||pts.length>16000)erro()
  const [x,X]=limites(pts,0),[y,Y]=limites(pts,1),D=Math.min(X-x,Y-y)
  if(D<20||dist(pts[0],pts.at(-1))>D*.36)erro()
  // Simplificar os dois arcos que ligam os pontos mais distantes.
  const longe=a=>pts.reduce((k,p,i)=>dist(a,p)>dist(a,pts[k])?i:k,0)
  const i=longe(pts[0]),j=longe(pts[i])
  function reduzir(ps,n=0){
    if(n>22)erro()
    const [u,v]=ps[0], [a,b]=ps.at(-1),l=dist(ps[0],ps.at(-1))
    let d=D*.055,m=0
    ps.forEach(([x,y],i)=>{const e=Math.abs((a-u)*(y-v)-(b-v)*(x-u))/l;if(e>d){d=e;m=i}})
    return m?[...reduzir(ps.slice(0,m+1),n+1),...reduzir(ps.slice(m),n+1)]:[ps[0]]
  }
  const arco=(a,b)=>a<b?pts.slice(a,b+1):pts.slice(a).concat(pts.slice(0,b+1))
  const Q=[...reduzir(arco(i,j)),...reduzir(arco(j,i))]
  const lines=[]
  for(let k=0;k<Q.length;k++){
    const a=Q[k],b=Q[(k+1)%Q.length],dx=Math.abs(b[0]-a[0]),dy=Math.abs(b[1]-a[1])
    if(Math.max(dx,dy)<.07*D)continue
    if(Math.min(dx,dy)>.44*Math.max(dx,dy))erro()
    const t=dx>dy?1:0,v=(a[t]+b[t])/2
    if(lines.at(-1)?.t===t)lines.at(-1).v=(lines.at(-1).v+v)/2
    else lines.push({t,v})
  }
  if(lines.length<4)erro()
  if(lines[0].t===lines.at(-1).t)lines.pop()
  const P=lines.map(({v,t},i)=>{const p=[];p[t]=v;p[1-t]=lines.at(i-1).v;return p})
  for(const [k,total] of [w,h].entries()){
    const [a,b]=limites(P,k)
    for(const p of P)p[k]=Math.round((p[k]-a)*total/(b-a))
  }
  const s={paredes:area(P)>0?P:P.reverse(),aberturas:[]}
  validarSala(s,w,h);return s
}
// Inscrição de retângulos máximos livres para as duas orientações dos móveis.
const unicos=a=>[...new Set(a)].sort((a,b)=>a-b)
export function analisar(s,g){
  const P=s.paredes
  const paredes=P.map((p,i)=>caixa(p,P[(i+1)%P.length]))
  const reservas=[],entradas=[]
  for(const a of s.aberturas){
    const {ponto,A}=abertura(s,a),r=a.largura
    if(a.tipo==='janela')continue
    const d=a.tipo==='porta'&&a.giro==='dentro'?r:0
    if(d)reservas.push(caixa(A,ponto(r,d)))
    entradas.push({centro:ponto(r/2),saida:ponto(r/2,g/2),largura:r})
  }
  const X=unicos([...P.map(p=>p[0]),...reservas.flatMap(b=>b.slice(0,2))])
  const Y=unicos([...P.map(p=>p[1]),...reservas.flatMap(b=>b.slice(2))])
  const rects=[]
  for(let i=0;i<X.length-1;i++)for(let j=X.length-1;j>i;j--){
    if(X[j]-X[i]<2*g)continue
    let inicio=0
    for(let k=0;k<Y.length;k++){
      const box=[X[i],X[j],Y[k],Y[k+1]]
      if(k+1<Y.length&&!paredes.some(b=>cruza(b,box))&&!reservas.some(b=>cruza(b,box))&&dentro(P,(X[i]+X[j])/2,(Y[k]+Y[k+1])/2))continue
      if(Y[k]-Y[inicio]>=2*g&&!rects.some(([a,b,c,d])=>a<=X[i]&&b>=X[j]&&c<=Y[inicio]&&d>=Y[k]))rects.push([X[i],X[j],Y[inicio],Y[k]])
      inicio=k+1
    }
  }
  // Caminhos de largura g com portas abertas. As paredes e os móveis são
  // obstáculos. Janelas não são entradas. Arcos de abertura reservados no encaixe.
  const r=g/2,eps=.00001
  function rota(itens,c){
    if(!entradas.length)return []
    const caixas=itens.map(({centro:[u,v],rot,x,y},i)=>{
      if(rot%180)[x,y]=[y,x]
      const folga=i?0:c
      return [u-x/2-folga,u+x/2+folga,v-y/2-folga,v+y/2+folga]
    })
    const obst=[...paredes,...caixas].map(([a,b,c,d])=>[a-r+eps,b+r-eps,c-r+eps,d+r-eps])
    const livre=(a,b)=>!obst.some(box=>cruza(box,caixa(a,b)))
    const nos=entradas.map(e=>e.saida)
    if(nos.some(p=>!dentro(P,...p)||!livre(p,p)))return null
    const [a,b,c0,d]=caixas[0]
    const alvos=[[(a+b)/2,c0-r],[(a+b)/2,d+r],[a-r,(c0+d)/2],[b+r,(c0+d)/2]].filter(p=>dentro(P,...p)&&livre(p,p))
    if(!alvos.length)return null
    const pontos=nos.concat(alvos)
    const xs=unicos([...pontos.map(p=>p[0]),...obst.flatMap(b=>b.slice(0,2))]),ys=unicos([...pontos.map(p=>p[1]),...obst.flatMap(b=>b.slice(2))])
    const idx=([x,y])=>ys.indexOf(y)*xs.length+xs.indexOf(x)
    const ponto=i=>[xs[i%xs.length],ys[Math.floor(i/xs.length)]]
    const fonte=idx(nos[0]),anterior=new Map([[fonte,-1]]),fila=[fonte]
    for(let k=0;k<fila.length;k++){
      const i=fila[k],x=i%xs.length
      for(const j of [x?i-1:-1,x+1<xs.length?i+1:-1,i-xs.length,i+xs.length]){
        if(j<0||j>=xs.length*ys.length||anterior.has(j)||!livre(ponto(i),ponto(j)))continue
        anterior.set(j,i);fila.push(j)
      }
    }
    const destino=alvos.find(p=>anterior.has(idx(p)))
    if(!destino||nos.some(p=>!anterior.has(idx(p))))return null
    return nos.slice(1).concat([destino]).map((p,i)=>{
      const path=i<nos.length-1?[entradas[i+1].centro]:[]
      for(let j=idx(p);j!==-1;j=anterior.get(j))path.push(ponto(j))
      return path.concat([entradas[0].centro]).reverse()
    })
  }
  return {rects,rota}
}
export function codificar(s){
  if(!s)return ''
  const P=s.paredes
  return ',s,'+[P.length,...P.flat(),...s.aberturas.flatMap(a=>[['porta','vao','janela'].indexOf(a.tipo),a.parede,a.pos,a.largura,+(a.lado==='fim'),+(a.giro==='fora')])].join(',')
}
export function decodificar(t,w,h){
  if(t.shift()!=='s'||t.some(v=>!/^\d{1,4}$/.test(v)))throw Error('Planta inválida')
  const q=t.map(Number),n=q.shift()
  if(!(n>=4&&n<=20)||q.length<2*n||(q.length-2*n)%6)throw Error('Planta inválida')
  const paredes=Array.from({length:n},()=>q.splice(0,2)),aberturas=[]
  while(q.length){
    const [tipo,parede,pos,largura,lado,giro]=q.splice(0,6)
    aberturas.push({tipo:['porta','vao','janela'][tipo],parede,pos,largura,lado:['inicio','fim'][lado],giro:['dentro','fora'][giro]})
  }
  const s={paredes,aberturas};validarSala(s,w,h);return s
}
