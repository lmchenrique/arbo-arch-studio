// Planta viva: paredes arrastáveis, traço livre e aberturas. Tudo em cm inteiros, x para a direita e y para baixo.
const NS='http://www.w3.org/2000/svg'
const NOMES={porta:'Porta',janela:'Janela',vao:'Vão'}
const LARGURAS={porta:80,janela:120,vao:90}
const SETAS={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[1,-1],ArrowDown:[1,1]}
const num=(v,casas=0)=>v.toLocaleString('pt-BR',{maximumFractionDigits:casas})
const limitar=(v,a,b)=>Math.max(a,Math.min(b,v))
const cinco=v=>Math.round(v/5)*5
const copia=s=>({paredes:s.paredes.map(p=>[...p]),aberturas:(s.aberturas||[]).map(a=>({...a}))})
const retangulo=(w=520,h=460)=>({paredes:[[0,0],[w,0],[w,h],[0,h]],aberturas:[]})
const tamanho=s=>[0,1].map(k=>Math.max(...s.paredes.map(p=>p[k]))-Math.min(...s.paredes.map(p=>p[k])))
// d: sentido da parede; n: normal para dentro do ambiente (polígono horário na tela)
function parede(s,i){
  const a=s.paredes[i],b=s.paredes[(i+1)%s.paredes.length],dx=b[0]-a[0],dy=b[1]-a[1]
  const d=[Math.sign(dx),Math.sign(dy)]
  return {a,b,d,n:[-d[1],d[0]],L:Math.abs(dx)+Math.abs(dy)}
}
function nomeParede(s,i){
  const {n}=parede(s,i)
  return `Parede ${i+1}, ${n[1]>0?'em cima':n[1]<0?'embaixo':n[0]>0?'à esquerda':'à direita'}`
}
function normalizar(s){
  const m=[0,1].map(k=>Math.min(...s.paredes.map(p=>p[k])))
  s.paredes.forEach(p=>{p[0]-=m[0];p[1]-=m[1]})
  return m
}
// Move pontos e mantém cada abertura no mesmo lugar físico, mesmo quando o início da parede muda.
function deslocar(base,fn){
  const s=copia(base)
  s.paredes=base.paredes.map((p,i)=>fn([...p],i))
  base.paredes.forEach((_,i)=>{
    if(String(parede(base,i).d)!==String(parede(s,i).d))throw Error('Uma parede não pode atravessar a outra.')
  })
  s.aberturas.forEach(a=>{
    const v=parede(base,a.parede),p=parede(s,a.parede)
    const pos=a.pos+(v.a[0]-p.a[0])*v.d[0]+(v.a[1]-p.a[1])*v.d[1]
    a.pos=limitar(pos,0,Math.max(0,p.L-a.largura))
  })
  return s
}
function moverParede(base,i,v){
  const eixo=parede(base,i).d[0]?1:0,j=(i+1)%base.paredes.length
  return deslocar(base,(p,k)=>{if(k===i||k===j)p[eixo]+=v;return p})
}
const livreEm=(s,i,pos,larg,fora)=>!s.aberturas.some((a,k)=>k!==fora&&a.parede===i&&pos<a.pos+a.largura&&pos+larg>a.pos)
// Lugar livre mais próximo do centro pedido, seguindo a ordem das paredes.
function encaixar(s,larg,ordem,centro,fora){
  for(const i of ordem){
    const max=parede(s,i).L-larg
    if(max>=0){
      const alvo=limitar(Math.round((centro??(max+larg)/2)-larg/2),0,max)
      for(let k=0;k<=max+5;k+=5)for(const q of [alvo+k,alvo-k]){
        const pos=limitar(q,0,max)
        if(livreEm(s,i,pos,larg,fora))return {parede:i,pos}
      }
    }
    centro=null
  }
}
const HTML=`
<div class="ed-topo">
  <div class="ed-nome"><h2>Planta do ambiente</h2><p class="ed-area"></p></div>
  <div class="ed-medidas"></div>
</div>
<div class="ed-corpo">
  <div class="ed-quadro">
    <svg class="ed-svg" role="group" aria-label="Planta editável"></svg>
    <div class="ed-barra" role="group" aria-label="Ferramentas da planta">
      <button type="button" data-a="livre" aria-pressed="false">Desenhar à mão</button>
      <button type="button" data-a="desfazer">Desfazer</button>
      <button type="button" data-a="reiniciar">Recomeçar</button>
    </div>
  </div>
  <div class="ed-lado">
    <p class="rotulo ed-passo"></p>
    <h3 class="ed-pergunta" tabindex="-1"></h3>
    <p class="ed-ajuda"></p>
    <label class="campo ed-comp"><span></span><input type="number" inputmode="numeric" min="10" max="3000" step="1" data-c="comp"></label>
    <div class="ed-tipos" role="group" aria-label="Adicionar abertura">
      <button type="button" data-novo="porta">+ Porta</button><button type="button" data-novo="janela">+ Janela</button><button type="button" data-novo="vao">+ Vão</button>
    </div>
    <ul class="ed-lista" aria-label="Aberturas na planta"></ul>
    <div class="ed-ficha" role="group">
      <label class="campo ed-toda">Parede<select data-c="parede"></select></label>
      <label class="campo">Largura (cm)<input type="number" inputmode="numeric" min="30" max="3000" step="1" data-c="largura"></label>
      <label class="campo">Distância do canto (cm)<input type="number" inputmode="numeric" min="0" max="3000" step="1" data-c="pos"></label>
      <p class="ed-giro ed-toda"></p>
      <div class="acoes ed-toda">
        <button type="button" data-a="lado">Inverter lado</button><button type="button" data-a="giro">Inverter giro</button>
        <button type="button" data-a="remover" class="ed-remover">Remover</button><button type="button" data-a="pronto">Pronto</button>
      </div>
    </div>
    <p class="ed-aviso" role="status"></p>
    <div class="acoes ed-fim">
      <button type="button" class="principal" data-a="confirmar">Confirmar medidas</button>
      <button type="button" data-a="paredes">Editar paredes</button>
      <button type="button" data-a="buscar">Buscar combinações</button>
    </div>
  </div>
</div>`

export function montar({largura,profundidade,aoMudar,tracar,validar}){
  const filtros=document.getElementById('filtros'),raiz=document.createElement('section')
  raiz.className='painel ed'
  raiz.setAttribute('aria-label','Planta do ambiente')
  raiz.innerHTML=HTML
  const $=q=>raiz.querySelector(q),acao=k=>$(`[data-a="${k}"]`),campo=k=>$(`[data-c="${k}"]`)
  for(const c of [largura,profundidade]){
    c.setAttribute('form','criterios')
    $('.ed-medidas').append(c.closest('.campo')||c)
  }
  filtros.before(raiz)
  const svg=$('.ed-svg')
  let sala=retangulo(),passo=1,sel=null,livre=false,arrasto=null,historico=[],ultimaTecla={}
  let vista={s:1,x:0,y:0},W=640,H=420,toque=null,chaveLista=''
  const no=(tipo,props,pai,texto)=>{
    const el=document.createElementNS(NS,tipo)
    for(const [k,v] of Object.entries(props))el.setAttribute(k,v)
    if(texto!=null)el.textContent=texto
    pai.append(el)
    return el
  }
  const desenho=no('g',{'aria-hidden':'true'},svg),alvos=no('g',{},svg)
  const abertura=()=>sel?.t==='a'?sala.aberturas[sel.i]:null

  function avisar(texto,erro=false){
    const el=$('.ed-aviso')
    el.textContent=texto||''
    el.classList.toggle('ed-erro',erro)
  }
  function conferir(s){
    const [w,h]=tamanho(s)
    if([w,h].some(v=>v<100||v>3000))throw Error('O ambiente precisa ter de 100 a 3.000 cm em cada lado.')
    s.paredes.forEach((_,i)=>{if(parede(s,i).L<10)throw Error('Cada parede precisa ter pelo menos 10 cm.')})
    s.aberturas.forEach((a,k)=>{
      if(a.largura<30)throw Error('A abertura precisa ter pelo menos 30 cm.')
      if(a.pos<0||a.pos+a.largura>parede(s,a.parede).L)throw Error(`${NOMES[a.tipo]} não cabe nessa parede.`)
      if(!livreEm(s,a.parede,a.pos,a.largura,k))throw Error('Já existe outra abertura nesse trecho.')
    })
    validar?.(copia(s))
  }
  function guardar(s,chave){
    const agora=Date.now()
    // Setas repetidas viram um só passo do Desfazer.
    if(!chave||ultimaTecla.chave!==chave||agora-ultimaTecla.t>900)historico=[...historico.slice(-49),copia(s)]
    ultimaTecla={chave,t:agora}
  }
  const emitir=()=>aoMudar?.(copia(sala))
  function mudar(criar,msg,chave){
    let nova
    try{nova=copia(criar());normalizar(nova);conferir(nova)}
    catch(e){avisar(e.message,true);pintar();return false}
    const mudou=JSON.stringify(nova)!==JSON.stringify(sala)
    if(mudou){guardar(sala,chave);sala=nova}
    avisar(msg)
    pintar()
    if(mudou)emitir()
    return true
  }
  const editar=(i,dados,msg,chave)=>mudar(()=>{
    const s=copia(sala),a=Object.assign(s.aberturas[i],dados)
    if(!('pos' in dados))a.pos=limitar(a.pos,0,Math.max(0,parede(s,a.parede).L-a.largura))
    return s
  },msg,chave)

  // ---------- desenho ----------
  const px=(x,y)=>[vista.x+x*vista.s,vista.y+y*vista.s]
  function ajustar(){
    const r=svg.getBoundingClientRect()
    if(r.width){W=r.width;H=r.height}
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`)
    const [w,h]=tamanho(sala),m=W<480?46:60
    const fora=2*Math.max(0,...sala.aberturas.filter(a=>a.tipo==='porta'&&a.giro==='fora').map(a=>a.largura))
    const s=Math.min((W-2*m)/w,(H-2*m)/h,(W-20)/(w+fora),(H-20)/(h+fora))
    vista={s,x:(W-w*s)/2,y:(H-h*s)/2}
  }
  const linha=(a,b,classe,pai=desenho)=>no('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:classe},pai)
  const soma=(p,v,k)=>[p[0]+v[0]*k,p[1]+v[1]*k]
  const meio=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
  function cota(a,b,n,off,valor,classe){
    const p=soma(a,n,off),q=soma(b,n,off),m=meio(p,q)
    linha(p,q,'ed-cota '+classe)
    for(const t of [p,q])linha(soma(t,n,-5),soma(t,n,5),'ed-cota '+classe)
    const giro=n[0]?` rotate(-90)`:''
    no('text',{transform:`translate(${m[0]} ${m[1]})${giro}`,class:'ed-numero '+classe},desenho,num(valor))
  }
  // Lado da cota: vai para dentro quando uma porta abre para fora naquela parede.
  const ladoCota=i=>sala.aberturas.some(a=>a.parede===i&&a.tipo==='porta'&&a.giro==='fora')?1:-1
  function comCota(i){
    const {n}=parede(sala,i)
    return sala.paredes.length>4||n[0]>0||n[1]>0||sel?.t==='p'&&sel.i===i
  }
  // Ponto mais folgado do ambiente, para a área não cair fora de uma sala em L.
  function centro(){
    const [w,h]=tamanho(sala),ps=sala.paredes.map((_,i)=>parede(sala,i))
    let melhor={r:0,p:[w/2,h/2]}
    for(let i=1;i<12;i++)for(let j=1;j<12;j++){
      const x=w*i/12,y=h*j/12
      let dentro=false,r=1e9
      for(const {a,b} of ps){
        if((a[1]>y)!==(b[1]>y)&&x<a[0])dentro=!dentro
        r=Math.min(r,Math.hypot(x-limitar(x,Math.min(a[0],b[0]),Math.max(a[0],b[0])),y-limitar(y,Math.min(a[1],b[1]),Math.max(a[1],b[1]))))
      }
      if(dentro&&r>melhor.r+1)melhor={r,p:[x,y]}
    }
    return px(...melhor.p)
  }
  const area=()=>num(Math.abs(sala.paredes.reduce((t,_,i)=>{const {a,b}=parede(sala,i);return t+a[0]*b[1]-b[0]*a[1]},0))/20000,1)+' m²'
  function desenharAbertura(a,i){
    const p=parede(sala,a.parede),g=no('g',{class:`ed-abertura ed-${a.tipo}${sel?.t==='a'&&sel.i===i?' ed-sel':''}`},desenho)
    const A=px(...soma(p.a,p.d,a.pos)),B=px(...soma(p.a,p.d,a.pos+a.largura))
    linha(A,B,'ed-corte',g)
    for(const t of [A,B])linha(soma(t,p.n,-6),soma(t,p.n,6),'ed-traco',g)
    if(a.tipo==='porta'){
      const [e,o]=a.lado==='fim'?[B,A]:[A,B],r=a.largura*vista.s,t=soma(e,p.n,a.giro==='fora'?-r:r)
      const horario=(t[0]-e[0])*(o[1]-e[1])-(t[1]-e[1])*(o[0]-e[0])>0?1:0
      no('path',{d:`M${e}L${t}A${r} ${r} 0 0 ${horario} ${o}Z`,class:'ed-varre'},g)
      linha(e,t,'ed-folha',g)
    }else if(a.tipo==='janela')for(const k of [-3,3])linha(soma(A,p.n,k),soma(B,p.n,k),'ed-traco',g)
    else linha(A,B,'ed-traco ed-pontilhado',g)
    if(!g.classList.contains('ed-sel'))return
    const n=p.n.map(v=>-v*ladoCota(a.parede)),ini=px(...p.a),fim=px(...p.b)
    if(a.pos*vista.s>26)cota(ini,A,n,18,a.pos,'ed-menor')
    if((p.L-a.pos-a.largura)*vista.s>26)cota(B,fim,n,18,p.L-a.pos-a.largura,'ed-menor')
  }
  function desenhar(){
    desenho.replaceChildren()
    desenho.classList.toggle('ed-apagado',livre)
    no('polygon',{points:sala.paredes.map(p=>px(...p)).join(' '),class:'ed-piso'},desenho)
    sala.paredes.forEach((_,i)=>{
      const p=parede(sala,i),a=px(...p.a),b=px(...p.b)
      if(sel?.t==='p'&&sel.i===i)linha(a,b,'ed-ativa')
      if(comCota(i))cota(a,b,p.n,26*ladoCota(i),p.L,'')
    })
    sala.aberturas.forEach(desenharAbertura)
    if(passo===1&&!livre)sala.paredes.forEach((_,i)=>{
      const p=parede(sala,i),m=meio(px(...p.a),px(...p.b))
      no('circle',{cx:m[0],cy:m[1],r:10,class:'ed-alca'},desenho)
      for(const k of [-3,3])linha(soma(soma(m,p.n,k),p.d,-4),soma(soma(m,p.n,k),p.d,4),'ed-pega')
    })
    const c=centro()
    no('text',{x:c[0],y:c[1],class:'ed-centro'},desenho,area())
    if(arrasto?.pts)no('polyline',{points:arrasto.pts.join(' '),class:'ed-risco'},desenho)
  }
  // Áreas de toque invisíveis. Não são refeitas durante o arrasto, para o gesto não se perder.
  function refazerAlvos(){
    const foco=alvos.contains(document.activeElement)?document.activeElement.dataset.k:null
    alvos.replaceChildren()
    if(!livre){
      sala.paredes.forEach((_,i)=>{
        const p=parede(sala,i),a=px(...p.a),b=px(...p.b),m=meio(a,b)
        const ajuda=passo===1?'Setas movem 1 cm; com Shift, 10 cm.':abertura()?'Enter traz a abertura selecionada para cá.':'Enter escolhe esta parede.'
        const g=no('g',{'data-k':'p'+i,tabindex:0,role:'button',class:'ed-alvo'+(p.d[0]?' ed-vert':' ed-horiz'),
          'aria-pressed':sel?.t==='p'&&sel.i===i,'aria-label':`${nomeParede(sala,i)}, ${num(p.L)} cm. ${ajuda}`},alvos)
        linha(a,b,'ed-faixa',g)
        if(passo!==1)return
        no('circle',{cx:m[0],cy:m[1],r:22},g)
        if(comCota(i)){
          const c=soma(m,p.n,28*ladoCota(i)),[w,h]=p.d[0]?[60,30]:[30,60]
          no('rect',{x:c[0]-w/2,y:c[1]-h/2,width:w,height:h,'data-cota':''},g)
        }
      })
      if(passo===2)sala.aberturas.forEach((a,i)=>{
        const p=parede(sala,a.parede)
        const g=no('g',{'data-k':'a'+i,tabindex:0,role:'button',class:'ed-alvo ed-solta','aria-pressed':sel?.t==='a'&&sel.i===i,
          'aria-label':`${NOMES[a.tipo]} de ${num(a.largura)} cm, a ${num(a.pos)} cm do canto. ${nomeParede(sala,a.parede)}. Setas deslizam; Delete remove.`},alvos)
        linha(px(...soma(p.a,p.d,a.pos)),px(...soma(p.a,p.d,a.pos+a.largura)),'ed-faixa ed-larga',g)
      })
    }
    if(foco)alvos.querySelector(`[data-k="${foco}"]`)?.focus({preventScroll:true})
  }
  function painel(){
    const [w,h]=tamanho(sala),a=abertura(),mostrar=(el,sim)=>{el.hidden=!sim}
    largura.value=w
    profundidade.value=h
    $('.ed-area').textContent=`${num(w)} × ${num(h)} cm · ${area()}`
    svg.classList.toggle('ed-livre',livre)
    acao('livre').setAttribute('aria-pressed',livre)
    acao('livre').textContent=livre?'Cancelar desenho':'Desenhar à mão'
    acao('desfazer').disabled=!historico.length
    $('.ed-passo').textContent=`Passo ${passo} de 2`
    $('.ed-pergunta').textContent=livre?'Desenhe o contorno':passo===1?'As medidas estão certas?':'Onde ficam portas, janelas e vãos?'
    $('.ed-ajuda').textContent=livre?'Contorne o ambiente com o dedo ou o mouse, em um só traço. As paredes são endireitadas quando você soltar.':
      passo===1?'Arraste uma parede ou toque em uma medida para digitar.':
      a?'Deslize na planta ou toque em outra parede para mudar de lugar.':'Escolha o que adicionar. Se não houver, busque as combinações.'
    mostrar($('.ed-comp'),passo===1&&!livre&&sel?.t==='p')
    if(sel?.t==='p'){
      $('.ed-comp span').textContent=nomeParede(sala,sel.i)+' (cm)'
      campo('comp').value=parede(sala,sel.i).L
    }
    mostrar($('.ed-tipos'),passo===2&&!livre)
    mostrar($('.ed-lista'),passo===2&&!livre&&sala.aberturas.length>0)
    mostrar($('.ed-ficha'),passo===2&&!livre&&!!a)
    const itens=sala.aberturas.map((b,i)=>[`${NOMES[b.tipo]} · ${num(b.largura)} cm`,sel?.t==='a'&&sel.i===i])
    if(chaveLista!==JSON.stringify(itens)){
      chaveLista=JSON.stringify(itens)
      const foco=$('.ed-lista').contains(document.activeElement)?document.activeElement.dataset.item:null
      $('.ed-lista').replaceChildren(...itens.map(([texto,ativo],i)=>{
        const li=document.createElement('li'),b=document.createElement('button')
        Object.assign(b,{type:'button',textContent:texto})
        b.dataset.item=i
        b.setAttribute('aria-pressed',ativo)
        li.append(b)
        return li
      }))
      if(foco!=null)$(`[data-item="${foco}"]`)?.focus({preventScroll:true})
    }
    if(a){
      $('.ed-ficha').setAttribute('aria-label',`${NOMES[a.tipo]} selecionada`)
      const opcoes=sala.paredes.map((_,i)=>`${nomeParede(sala,i)} · ${num(parede(sala,i).L)} cm`),s=campo('parede')
      if([...s.options].map(o=>o.text).join()!==opcoes.join())s.replaceChildren(...opcoes.map((t,i)=>new Option(t,i)))
      s.value=a.parede
      campo('largura').value=a.largura
      campo('pos').value=a.pos
      const porta=a.tipo==='porta'
      for(const el of [acao('lado'),acao('giro'),$('.ed-giro')])mostrar(el,porta)
      if(porta)$('.ed-giro').textContent=`Abre para ${a.giro}, com a dobradiça no ${a.lado==='fim'?'fim':'início'} do trecho.`
    }
    mostrar(acao('confirmar'),passo===1&&!livre)
    mostrar(acao('paredes'),passo===2&&!livre)
    mostrar(acao('buscar'),!livre)
    acao('buscar').classList.toggle('principal',passo===2)
  }
  function pintar(){
    if(!arrasto)ajustar()
    desenhar()
    if(!arrasto)refazerAlvos()
    painel()
  }

  // ---------- gestos ----------
  const tela=e=>{const r=svg.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
  const emCm=(q,v)=>[(q[0]-v.x)/v.s,(q[1]-v.y)/v.s]
  const aoLongo=(p,q)=>(q[0]-p.a[0])*p.d[0]+(q[1]-p.a[1])*p.d[1]
  // iOS: impede a rolagem só quando o dedo começa em uma alça ou no modo de desenho.
  svg.addEventListener('touchstart',e=>{if(livre||e.target.closest('[data-k]'))e.preventDefault()},{passive:false})
  svg.addEventListener('pointerdown',e=>{
    if(arrasto||!e.isPrimary||e.button>0)return
    const g=e.target.closest('[data-k]')
    if(!livre&&!g)return
    const q=tela(e)
    arrasto={id:e.pointerId,q,base:copia(sala),vista:{...vista},d:0,mexeu:false}
    if(livre)arrasto.pts=[q]
    else Object.assign(arrasto,{t:g.dataset.k[0],i:+g.dataset.k.slice(1),cota:e.target.hasAttribute('data-cota')})
    svg.setPointerCapture(e.pointerId)
  })
  function arrastarParede(q){
    const a=arrasto,eixo=parede(a.base,a.i).d[0]?1:0,ini=a.base.paredes[a.i][eixo]
    const alvo=cinco(ini+(q[eixo]-a.q[eixo])/a.vista.s)-ini
    let falha=''
    while(a.d!==alvo){
      const d=a.d+Math.sign(alvo-a.d)*Math.min(5,Math.abs(alvo-a.d))
      try{
        const nova=moverParede(a.base,a.i,d),m=normalizar(nova)
        conferir(nova)
        a.d=d;sala=nova
        vista={s:a.vista.s,x:a.vista.x+m[0]*a.vista.s,y:a.vista.y+m[1]*a.vista.s}
      }catch(e){falha=e.message;break}
    }
    avisar(falha,!!falha)
  }
  function arrastarAbertura(q){
    const a=arrasto,atual=a.base.aberturas[a.i],c=emCm(q,a.vista)
    a.pega??=aoLongo(parede(a.base,atual.parede),emCm(a.q,a.vista))-atual.pos-atual.largura/2
    let melhor
    a.base.paredes.forEach((_,i)=>{
      const p=parede(a.base,i)
      if(p.L<atual.largura)return
      const t=aoLongo(p,c),pe=soma(p.a,p.d,limitar(t,0,p.L)),r=Math.hypot(c[0]-pe[0],c[1]-pe[1])
      if(!melhor||r<melhor.r)melhor={r,i,t,p}
    })
    if(!melhor)return
    const pega=melhor.i===atual.parede?a.pega:0
    const pos=limitar(cinco(melhor.t-pega-atual.largura/2),0,melhor.p.L-atual.largura)
    const nova=copia(a.base)
    Object.assign(nova.aberturas[a.i],{parede:melhor.i,pos})
    try{conferir(nova);sala=nova;avisar('')}catch(e){avisar(e.message,true)}
  }
  svg.addEventListener('pointermove',e=>{
    const a=arrasto
    if(!a||e.pointerId!==a.id)return
    const q=tela(e)
    if(a.pts){
      const u=a.pts.at(-1)
      if(Math.hypot(q[0]-u[0],q[1]-u[1])<3)return
      a.pts.push(q)
      return desenhar()
    }
    if(!a.mexeu&&Math.hypot(q[0]-a.q[0],q[1]-a.q[1])<5)return
    if(a.t==='p'&&passo!==1)return
    a.mexeu=true
    sel={t:a.t,i:a.i}
    if(a.t==='p')arrastarParede(q)
    else arrastarAbertura(q)
    pintar()
  })
  svg.addEventListener('pointerup',e=>{
    const a=arrasto
    if(!a||e.pointerId!==a.id)return
    arrasto=null
    if(a.pts)return fecharTraco(a.pts)
    if(!a.mexeu)return tocar(a,emCm(tela(e),a.vista))
    const mudou=JSON.stringify(sala)!==JSON.stringify(a.base)
    if(mudou)guardar(a.base)
    pintar()
    if(mudou)emitir()
  })
  svg.addEventListener('pointercancel',e=>{
    if(arrasto?.id!==e.pointerId)return
    sala=arrasto.base
    arrasto=null
    pintar()
  })
  function fecharTraco(pts){
    const lado=k=>Math.max(...pts.map(p=>p[k]))-Math.min(...pts.map(p=>p[k]))
    if(pts.length<8||lado(0)<40||lado(1)<40){avisar('O traço ficou pequeno. Contorne o ambiente inteiro.',true);return pintar()}
    const ok=mudar(()=>tracar(pts,...tamanho(sala)),'Traço endireitado. Confira as medidas.')
    if(ok){livre=false;passo=1;sel=null;pintar()}
  }
  function levar(i,centroCm){
    const a=abertura(),lugar=encaixar(sala,a.largura,[i],centroCm,sel.i)
    if(!lugar)return avisar(`${NOMES[a.tipo]} não cabe nessa parede.`,true),pintar()
    editar(sel.i,lugar,`${NOMES[a.tipo]} na ${nomeParede(sala,i).toLowerCase()}.`)
  }
  function tocar({t,i,cota},c){
    avisar('')
    if(t==='p'&&passo===2){
      const ao=c&&aoLongo(parede(sala,i),c)
      if(abertura())return levar(i,ao)
      toque=ao??null
    }
    sel={t,i}
    pintar()
    if(cota){campo('comp').focus();campo('comp').select()}
  }
  function adicionar(tipo){
    const larg=LARGURAS[tipo],pref=sel?.t==='p'?sel.i:null
    const ordem=sala.paredes.map((_,i)=>i).sort((a,b)=>(b===pref)-(a===pref)||parede(sala,b).L-parede(sala,a).L)
    const lugar=encaixar(sala,larg,ordem,pref===null?null:toque)
    if(!lugar)return avisar('Não há espaço livre nas paredes para essa abertura.',true)
    const antes=sel
    sel={t:'a',i:sala.aberturas.length}
    const ok=mudar(()=>{
      const s=copia(sala)
      s.aberturas.push({tipo,...lugar,largura:larg,lado:'inicio',giro:'dentro'})
      return s
    },`${NOMES[tipo]} adicionada. Deslize ou toque em outra parede.`.replace('Vão adicionada','Vão adicionado'))
    if(!ok){sel=antes;pintar()}
  }
  function remover(){
    const i=sel.i,nome=NOMES[sala.aberturas[i].tipo]
    sel=null
    mudar(()=>{const s=copia(sala);s.aberturas.splice(i,1);return s},`${nome}: abertura removida.`)
    $('[data-novo]').focus({preventScroll:true})
  }

  // ---------- teclado, campos e botões ----------
  svg.addEventListener('keydown',e=>{
    const k=e.target.closest?.('[data-k]')?.dataset.k
    if(!k||arrasto)return
    const t=k[0],i=+k.slice(1),seta=SETAS[e.key]
    if(e.key==='Enter'||e.key===' '){e.preventDefault();return tocar({t,i})}
    if(t==='a'&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();sel={t,i};return remover()}
    if(!seta||t==='p'&&passo!==1)return
    const p=parede(sala,t==='p'?i:sala.aberturas[i].parede),v=seta[1]*(e.shiftKey?10:1)
    if(seta[0]!==(t==='p'?p.d[0]?1:0:p.d[0]?0:1))return
    e.preventDefault()
    sel={t,i}
    if(t==='p')return mudar(()=>moverParede(sala,i,v),'',k)
    const a=sala.aberturas[i]
    editar(i,{pos:limitar(a.pos+v*p.d[seta[0]],0,p.L-a.largura)},'',k)
  })
  raiz.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||arrasto||!livre&&!sel)return
    livre=false;sel=null
    avisar('')
    pintar()
  })
  const inteiro=(el,min,max)=>{
    const v=el.valueAsNumber
    if(Number.isInteger(v)&&v>=min&&v<=max)return v
    avisar(`Digite um número inteiro de ${num(min)} a ${num(max)} cm.`,true)
    pintar()
  }
  ;[largura,profundidade].forEach((c,eixo)=>c.addEventListener('change',()=>{
    const v=inteiro(c,100,3000)
    if(v===undefined)return
    const total=tamanho(sala)[eixo]
    mudar(()=>deslocar(sala,p=>{if(p[eixo]===total)p[eixo]=v;return p}))
  }))
  raiz.addEventListener('change',e=>{
    const c=e.target.dataset.c
    if(!c||!sel)return
    if(c==='comp'){
      const v=inteiro(e.target,10,3000),p=parede(sala,sel.i)
      if(v!==undefined)mudar(()=>moverParede(sala,(sel.i+1)%sala.paredes.length,(v-p.L)*(p.d[0]||p.d[1])))
    }else if(c==='parede')levar(+e.target.value)
    else{
      const v=inteiro(e.target,c==='pos'?0:30,3000)
      if(v!==undefined)editar(sel.i,{[c]:v})
    }
  })
  const acoes={
    livre(){livre=!livre;sel=null;avisar('');pintar()},
    desfazer(){
      if(!historico.length)return
      sala=historico.pop();sel=null;livre=false;ultimaTecla={}
      avisar('Última alteração desfeita.');pintar();emitir()
    },
    reiniciar(){livre=false;passo=1;sel=null;mudar(()=>retangulo(),'Planta reiniciada. Use Desfazer para voltar.')},
    confirmar(){passo=2;sel=null;toque=null;avisar('');pintar();$('.ed-pergunta').focus()},
    paredes(){passo=1;sel=null;avisar('');pintar();$('.ed-pergunta').focus()},
    lado(){editar(sel.i,{lado:abertura().lado==='fim'?'inicio':'fim'})},
    giro(){editar(sel.i,{giro:abertura().giro==='fora'?'dentro':'fora'})},
    remover,
    pronto(){sel=null;avisar('');pintar();$('[data-novo]').focus({preventScroll:true})},
    buscar(){
      const f=document.getElementById('criterios')
      if(!f.checkValidity())filtros.open=true // o navegador precisa do campo visível para apontar o erro
      f.requestSubmit()
    }
  }
  raiz.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.novo)adicionar(b.dataset.novo)
    else if(b.dataset.item!=null){sel={t:'a',i:+b.dataset.item};avisar('');pintar()}
    else acoes[b.dataset.a]?.()
  })
  new ResizeObserver(()=>{
    const r=svg.getBoundingClientRect()
    if(!arrasto&&r.width&&(Math.abs(r.width-W)>1||Math.abs(r.height-H)>1))pintar()
  }).observe(svg)
  pintar()
  return {
    ler:()=>copia(sala),
    // Troca vinda de fora (link, histórico): atualiza os campos e não chama aoMudar.
    definir(nova){
      const s=copia(nova)
      normalizar(s)
      conferir(s)
      sala=s;sel=null;livre=false;arrasto=null;historico=[];toque=null
      passo=s.aberturas.length?2:1
      avisar('')
      pintar()
    }
  }
}
