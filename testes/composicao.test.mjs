import test from 'node:test'
import assert from 'node:assert/strict'
import {base,buscar,lerLink,validar,ambienteDaCategoria} from '../composicao/motor.mjs'

function exemplo(){
  const produtos={versao:1,gerado_em:'2026-01-01T00:00:00Z',moeda:'BRL',itens:[]}
  const blocos={versao:1,gerado_em:produtos.gerado_em,unidades:{glb:'m'},itens:[]}
  for(const [sku,tipo,comprimento,largura,ref,preco_brl,especie] of [
    ['D01','MJ',200,95,105,2000.10,'Ipê'],['A01','AP',140,35,32,900.05,'Ipê'],['A02','AP',130,35,32,700,'Pequiá']
  ]){
    const id=sku.toLowerCase(),arquivos={glb:base+'/modelos/arquivos/models/'+id+'.glb'}
    const medidas_cm={comprimento,largura,altura:78},medidas_referencia_cm={...medidas_cm,largura:ref}
    blocos.itens.push({id,tipo,medidas_cm:medidas_referencia_cm,arquivos,url:base+'/modelos/'+id+'/'})
    produtos.itens.push({sku,tipo,modelo_id:id,medidas_cm,medidas_referencia_cm,arquivos,preco_brl,especie,
      acabamento:'Óleo natural',foto_peca:base+'/teste.jpg',disponibilidade:'em_estoque',tipo_vinculo:'referencia',url:base+'/loja/'+sku})
  }
  const p={ambiente:'jantar',w:380,h:395,g:75,c:15,teto:290015,estilo:'combinado'}
  return {produtos,blocos,p,calcular:(args={})=>buscar(produtos,blocos,{...p,...args}).lista}
}
test('Limites físicos e financeiros, giro, desempate e reserva opcional',()=>{
  const {calcular}=exemplo()
  const [a,b]=calcular()
  assert.equal(a.custo,290015)
  assert.equal(a.entre,75)
  assert.equal(a.itens[0].y,105)
  assert.equal(b.custo,270010)
  assert.equal(calcular({w:395,h:380})[0].angulo,90)
  assert.equal(calcular({h:394}).length,0)
  assert.equal(calcular({w:379}).length,0)
  assert.equal(calcular({teto:290014}).length,1)
  assert.equal(calcular({estilo:'economia'})[0].custo,b.custo)
  assert.equal(calcular({w:379,c:0}).length,2)
})
test('Link sem teto, preserva peças, reconfere preços, nunca substitui SKU ou bloco',()=>{
  const {produtos,calcular}=exemplo()
  const {link}=calcular()[0]
  assert(!link.includes('2900'))
  const pedido=lerLink(new URL(link).hash)
  produtos.itens[1].preco_brl=1200
  assert.equal(calcular(pedido)[0].custo,320010)
  produtos.itens[1].disponibilidade='vendida'
  assert.equal(calcular(pedido).length,0)
  assert.equal(calcular().length,1)
  assert.throws(()=>lerLink('#v1=jantar,520,460,80,30,combinado,D01,../d01,A01,a01'))
  assert.throws(()=>lerLink('#v1=jantar,520,460,80,30,combinado,D01,d01,A01,a01,extra'))
})
test('Rejeita arquivos externos, medidas pendentes e versões desencontradas',()=>{
  const {p,produtos,blocos,calcular}=exemplo()
  assert.throws(()=>validar({...p,ambiente:'estar'}))
  assert.throws(()=>validar({...p,w:Infinity}))
  produtos.itens[0].pendencia_altura=true
  assert.equal(calcular().length,0)
  produtos.itens[0].pendencia_altura=false
  blocos.itens[0].arquivos.glb='https://other.example/models/d01.glb'
  assert.equal(calcular().length,0)
  blocos.gerado_em='2026-01-01T01:00:00Z'
  assert.throws(()=>calcular())
})

test('Revisão dimensional em A ou B impede o par, reabre só após liberação e não consulta cotação',()=>{
  const revisao='Cadastro e inspeção divergem na largura.'
  const skus=pares=>pares.map(par=>par.itens.map(i=>i.r.sku).join('+')).sort()
  for(const [indice,restantes,cotados] of [[0,[],['A01','A02']],[1,['D01+A02'],['A02','D01']]]){
    const {p,produtos,blocos,calcular}=exemplo()
    const pedido=lerLink(new URL(calcular()[0].link).hash)
    assert.deepEqual(pedido.fixo,['D01','d01','A01','a01'])
    assert.equal(calcular(pedido).length,1)
    const peca=produtos.itens[indice]
    peca.revisao_dimensional=revisao
    for(const estilo of ['combinado','organico','retas','economia'])
      assert.deepEqual(skus(calcular({estilo})),restantes)
    assert.equal(calcular(pedido).length,0)
    const consultas=[]
    const cotar=sku=>{consultas.push(sku);return {currency:'JPY',minor:20000}}
    const exportacao={...p,teto:1e9,exportacao:'JPY'}
    assert.deepEqual(skus(buscar(produtos,blocos,exportacao,cotar).lista),restantes)
    assert.deepEqual(consultas.sort(),cotados)
    consultas.length=0
    assert.equal(buscar(produtos,blocos,{...exportacao,...pedido},cotar).lista.length,0)
    assert(!consultas.includes(peca.sku))
    for(const liberada of ['',undefined]){
      peca.revisao_dimensional=liberada
      assert.deepEqual(skus(calcular()),['D01+A01','D01+A02'])
      assert.equal(calcular(pedido).length,1)
      assert.equal(buscar(produtos,blocos,exportacao,cotar).lista.length,2)
    }
  }
})

test('Entrada da categoria abre o ambiente sem travar um par de peças',()=>{
  for(const tipo of ['jantar','estar','hall']){
    const hash='#ambiente='+tipo
    assert.equal(ambienteDaCategoria(hash),tipo)
    assert.throws(()=>lerLink(hash))
  }
  for(const hash of ['','#v1=jantar','#ambiente=',' #ambiente=hall','#ambiente=estar&sku=E1','#ambiente=__proto__','#ambiente=%65star'])
    assert.equal(ambienteDaCategoria(hash),null)
})

test('Preço por SKU na unidade mínima da moeda, sem conversão duplicada ou alteração da loja',()=>{
  const {produtos,blocos,p}=exemplo()
  const cotar=sku=>({currency:'JPY',minor:{D01:60003,A01:20001,A02:21000}[sku]})
  const filtros={...p,teto:80004,exportacao:'JPY'}
  const pares=buscar(produtos,blocos,filtros,cotar).lista
  assert.equal(pares.length,1)
  assert.equal(pares[0].custo,80004)
  assert.equal(buscar(produtos,blocos,{...filtros,teto:80003},cotar).lista.length,0)
  assert.throws(()=>buscar(produtos,blocos,filtros,()=>null))
  assert.throws(()=>buscar(produtos,blocos,{...filtros,exportacao:'EUR'},cotar))
  assert.equal(buscar(produtos,blocos,p).lista[0].custo,290015)
})
