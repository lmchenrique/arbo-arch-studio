import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Group} from 'three'
import {avaliar,criarAdaptador,validar,lerModelos,posicionar,abrirDoShowroom} from '../adaptador.mjs'
import {distancia,retangulo,varredura} from '../geometria.mjs'
import {links} from '../catalogo.mjs'

const arquivo=nome=>readFileSync(new URL(nome,import.meta.url))
const doc=JSON.parse(arquivo('../ambiente.exemplo.json'))
const mf=JSON.parse(arquivo('../../arbo-modelos-3d/manifest.json'))
const mesa=doc.instancias[0],id=mesa.id
const clonar=()=>structuredClone(doc)
const estado=d=>avaliar(d).verificacoes[0]
const feed=(...itens)=>({versao:1,moeda:'BRL',gerado_em:'2026-01-01T00:00:00Z',itens})
const sim={sku:'FICTICIA-01',modelo_id:mesa.modelo_id,tipo_vinculo:'referencia',disponibilidade:'em_estoque',preco_brl:1000,medidas_cm:mesa.dimensoes_cm}

test('A referência existe no manifesto e todos os GLBs conferem com o acervo',()=>{
  const buscar=lerModelos(mf)
  const modelo=buscar(mesa.modelo_id)
  for(const k of Object.keys(modelo))assert.deepEqual(modelo[k],mesa[k])
  const sums=arquivo('../../arbo-modelos-3d/SHA256SUMS').toString()
  for(const row of mf.models) {
    const m=buscar(row.id)
    const glb=arquivo('../../arbo-modelos-3d/'+m.arquivo)
    const sha=createHash('sha256').update(glb).digest('hex')
    assert.ok(sums.includes(sha+'  '+m.arquivo))
    assert.equal(glb.readUInt32LE(0),0x46546c67)
    assert.equal(glb.readUInt32LE(4),2)
    assert.equal(glb.readUInt32LE(8),glb.length)
  }
  assert.throws(()=>lerModelos({...mf,origin:'top'}))
})
test('Projeção máxima, altura e os dois pés vêm dos vértices do GLB em metros',()=>{
  const b=arquivo('../../arbo-modelos-3d/'+mesa.arquivo)
  const n=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+n))
  function caixa(no) {
    assert.ok(!no.rotation&&!no.matrix&&!no.scale)
    const a=g.accessors[g.meshes[no.mesh].primitives[0].attributes.POSITION]
    assert.equal(a.componentType,5126)
    const v=g.bufferViews[a.bufferView]
    const ini=28+n+(v.byteOffset||0)+(a.byteOffset||0)
    return [0,1,2].map(k=>{
      const vs=Array.from({length:a.count},(_,j)=>
        100*(b.readFloatLE(ini+j*(v.byteStride||12)+k*4)+(no.translation?.[k]??0)))
      const arred=x=>Math.round(x*1000)/1000
      return [arred(Math.min(...vs)),arred(Math.max(...vs))]
    })
  }
  const [x,y,z]=caixa(g.nodes.find(no=>no.name==='Prancha'))
  assert.deepEqual(mesa.projecao_cm,{min:[x[0],z[0]],max:[x[1],z[1]]})
  assert.equal(mesa.dimensoes_cm.altura,y[1])
  assert.equal(mesa.espessura_cm,y[1]-y[0])
  const pes=g.nodes.filter(no=>no.name.startsWith('Apoio')).map(caixa)
  assert.equal(pes.length,mesa.apoios_cm.length)
  pes.forEach(([x,y,z],k)=>{
    const a=mesa.apoios_cm[k]
    assert.equal(y[0],0)
    assert.deepEqual(a.centro,[(x[0]+x[1])/2,(z[0]+z[1])/2])
    assert.deepEqual(a.tamanho,[x[1]-x[0],z[1]-z[0]].map(n=>Math.round(n*1000)/1000))
  })
})
test('Medidas na planta e folga de 95 cm nas duas orientações',()=>{
  const a=criarAdaptador(doc)
  const [normal,girada]=a.opcoes(id)
  assert.deepEqual(normal.lados_cm,[100,100,115,115])
  assert.deepEqual(girada.lados_cm,[170,170,45,45])
  assert.equal(normal.cabe,true);assert.equal(girada.cabe,false)
  assert.deepEqual(normal.luzes[0],{id:'L1',desvio_cm:0,acima_cm:94,diferenca_graus:0})
  assert.equal(girada.luzes[0].diferenca_graus,90)
  assert.equal(normal.entrega,'a_conferir')
  assert.ok(normal.cadeiras.every(c=>c.livre&&c.parede_cm===79))
  assert.deepEqual(normal.portas[0].conflitos,[])
  const b=a.alterar(id,{recuo_cm:-8})
  assert.equal(b.verificacoes[0].cadeiras.filter(c=>c.apoios.length).length,4)
  assert.equal(b.verificacoes[0].cabe,true)
  assert.ok(a.alterar(id,{recuo_cm:81}).verificacoes[0].cadeiras.every(c=>!c.livre))
})
test('Compensação de pivô assimétrico, giro horário, altura de piso e unidade em metros',()=>{
  const d=clonar()
  d.instancias[0].projecao_cm={min:[-120,-45],max:[120,55]}
  const a=criarAdaptador(d)
  const obj=new Group()
  posicionar(obj,a.ler().cena[0])
  assert.deepEqual(obj.position.toArray(),[2.2,0,1.6])
  posicionar(obj,a.centralizar(id,90).cena[0])
  assert.deepEqual(obj.position.toArray(),[2.25,0,1.65])
  assert.equal(obj.rotation.y,-Math.PI/2)
  assert.deepEqual(obj.scale.toArray(),[1,1,1])
})
test('Parede fora da caixa, sala côncava, pé-direito e pilar interno',()=>{
  const d=clonar()
  d.poligono_cm=[[0,0],[210,0],[210,125],[240,125],[240,0],[440,0],[440,330],[0,330]]
  assert.equal(estado(d).cabe,false)
  d.poligono_cm=doc.poligono_cm
  d.obstaculos=[{id:'pilar',poligono_cm:retangulo([200,180],[5,10])}]
  assert.equal(estado(d).obstaculos[0].distancia_cm,0)
  assert.equal(estado(d).cabe,false)
  d.obstaculos[0].poligono_cm=retangulo([410,160],[10,10])
  assert.equal(estado(d).folga_minima_cm,65)
  d.obstaculos=[]
  d.instancias[0].dimensoes_cm.altura=281
  assert.equal(estado(d).cabe,false)
  d.instancias[0].posicao_cm=[20,20]
  assert.equal(estado(d).folga_minima_cm,null)
})
test('Porta considera o arco, o lado da dobradiça e as cadeiras separadamente',()=>{
  const d=clonar(),p=d.portas[0],quadro=retangulo([45,50],[4,4])
  assert.equal(distancia(varredura(p),quadro),0)
  p.sentido='horario'
  assert.ok(distancia(varredura(p),quadro)>0)
  p.sentido='anti-horario'
  p.extremo_fechado_cm=[0,175]
  const r=estado(d)
  assert.ok(r.portas[0].conflitos.includes('C1'))
  assert.ok(r.portas[0].conflitos.includes(id))
  assert.equal(r.cabe,true)
})
test('Arrastar, girar, salvar, reabrir, desfazer e manter câmera e medidas',()=>{
  const saves=[],eventos=[]
  const a=criarAdaptador(doc,{salvar:s=>saves.push(s),aoMudar:e=>eventos.push(e)})
  a.alterar(id,{posicao_cm:[140,220]},true)
  assert.equal(saves.length,0);assert.equal(a.podeDesfazer(),false)
  const r=a.alterar(id,{posicao_cm:[140,220],rotacao_graus:90})
  assert.deepEqual(r.cena[0].posicao_m,[1.4,0,2.2])
  assert.equal(r.itens[0].rotacao_graus,r.cena[0].rotacao_graus)
  assert.equal(r.orcamento.itens[0].id,r.cena[0].id)
  assert.deepEqual(eventos.at(-1),r)
  assert.deepEqual(criarAdaptador(JSON.parse(saves[0])).ler(),r)
  assert.deepEqual(a.desfazer().documento,doc)
  assert.deepEqual(a.importar(saves[0]).documento,r.documento)
  assert.deepEqual(JSON.parse(a.exportar()).showroom,doc.showroom)
  let args
  const retorno=abrirDoShowroom(doc.showroom,sim.sku,'editor',(...val)=>args=val)
  assert.deepEqual(retorno,doc.showroom)
  assert.equal(args[0],'https://www.arboreal.com.br/3D?peca=FICTICIA-01')
  assert.equal(args[1],'_blank')
  assert.equal(links(sim.sku).ficha,'https://www.arboreal.com.br/loja/FICTICIA-01')
  assert.throws(()=>links('..'))
  assert.equal(links(null),null)
})
test('Modelo sem SKU, oferta fictícia, venda e substituição explícita',()=>{
  const a=criarAdaptador(doc)
  const outra={...sim,sku:'FICTICIA-02'}
  assert.equal(a.consultar(feed(sim)).orcamento.total_brl,null)
  a.escolher(id,sim.sku)
  const antes=a.exportar()
  assert.equal(a.alterar(id,{rotacao_graus:90}).orcamento.total_brl,1000)
  a.desfazer()
  assert.doesNotMatch(antes,/preco_brl|estoque|disponibilidade|orcamento/)
  const venda=a.consultar(feed({...sim,disponibilidade:'indisponivel'},outra))
  assert.equal(venda.orcamento.itens[0].estado,'substituir')
  assert.equal(venda.orcamento.total_brl,null)
  assert.equal(a.exportar(),antes)
  assert.throws(()=>a.escolher(id,sim.sku))
  assert.equal(a.escolher(id,outra.sku).itens[0].sku,outra.sku)
  a.consultar(null)
  assert.equal(a.ler().orcamento.total_brl,null)
  assert.equal(a.desfazer().orcamento.total_brl,null)
})
test('Amostras comerciais incompletas, divergentes ou inválidas não viram cotação',()=>{
  const d=clonar();d.instancias[0].sku=sim.sku
  const a=criarAdaptador(d)
  for(const dados of [{preco_brl:null},{modelo_id:'mc-95'},{disponibilidade:'sob_consulta'}])
    assert.equal(a.consultar(feed({...sim,...dados})).orcamento.total_brl,null)
  assert.ok(a.consultar(feed({...sim,medidas_cm:{}})).orcamento.itens[0].conferir_medidas)
  assert.equal(a.consultar({...feed(sim),gerado_em:'inválida'}).orcamento.total_brl,null)
  assert.throws(()=>a.consultar({...feed(sim),moeda:'USD'}))
  assert.equal(a.ler().orcamento.total_brl,null)
  assert.throws(()=>a.consultar(feed(sim,sim)))
  assert.equal(a.consultar(feed()).orcamento.itens[0].estado,'substituir')
})
test('Mais de uma instância, colisão e orçamento parcial',()=>{
  const d=clonar();d.instancias.push({...structuredClone(mesa),id:'outra',sku:sim.sku})
  const r=avaliar(d,feed(sim))
  assert.equal(r.cena.length,2)
  assert.equal(r.verificacoes[0].cabe,false)
  assert.equal(r.orcamento.subtotal_brl,1000)
  assert.equal(r.orcamento.total_brl,null)
})
test('Recusa versão desconhecida, dimensões inválidas, autointerseção e dados comerciais',()=>{
  const d=clonar()
  for(const patch of [{versao:2},{unidade:'m'},{poligono_cm:[[0,0],[4,5],[4,0],[0,4]]},{instancias:[mesa,mesa]}])
    assert.throws(()=>validar({...doc,...patch}))
  for(const patch of [{arquivo:'../teste.glb'},{sku:'xx?x'},{folga_cm:NaN},{posicao_cm:['2',3]},{preco_brl:10},{rotacao_graus:Infinity}])
    assert.throws(()=>validar({...d,instancias:[{...mesa,...patch}]}))
})

test('A rota usa a embalagem medida, sem prometer passagem por portas e curvas',()=>{
  const d=clonar()
  const r=estado(d)
  assert.equal(r.trechos[0].largura_cm,85)
  assert.equal(r.trechos[0].saldo_cm,null)
  d.entrega.volume_cm={comprimento:244,largura:103,altura:20}
  assert.equal(estado(d).entrega,'impedida')
  assert.equal(estado(d).cabe,true)
  d.entrega.volume_cm={comprimento:244,largura:20,altura:103}
  assert.equal(estado(d).entrega,'a_conferir')
  d.entrega.trechos.push({id:'elevador',largura_cm:115,altura_cm:220,profundidade_cm:205})
  assert.equal(estado(d).trechos[1].saldo_cm,-39)
  assert.equal(estado(d).entrega,'impedida')
  d.entrega.trechos[0].porta_id='ausente'
  assert.throws(()=>validar(d))
})
