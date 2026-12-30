import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {criarAdaptador,lerModelos} from '../adaptador.mjs'
import {lerOfertas} from '../catalogo.mjs'
import {dePlanta,aplicarPlanta} from '../ponte.mjs'
const json=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)))
const ambiente=json('../ambiente.exemplo.json')
const mf=json('../../arbo-modelos-3d/manifest.json')
const modelos={versao:1,unidades:{glb:'m'},itens:mf.models.map(row=>({
 id:row.id,medidas_cm:{comprimento:row.dimensions_cm.length,largura:row.dimensions_cm.width,altura:row.dimensions_cm.height},
 arquivos:{glb:'https://www.arboreal.com.br/modelos/arquivos/'+row.files.glb}
}))}
const ofertas={versao:1,gerado_em:'2026-12-30T00:00:00Z',moeda:'BRL',itens:[{sku:'DEMO1',modelo_id:'mj-240',tipo_vinculo:'referencia',
 url:'https://www.arboreal.com.br/loja/DEMO1',arbo_arch:'https://www.arboreal.com.br/3D?peca=DEMO1',disponibilidade:'em_estoque',
 nome:'Exemplo sem oferta real',preco_brl:4000,medidas_cm:{comprimento:240,largura:100,altura:76}}]}
const buscar=lerModelos(modelos)
const m=buscar('mj-240')
const visao={
  formato:'arbo-planta',versao:1,unidade:'cm',simulacao:true,
  modelo_id:m.modelo_id,tipo_vinculo:'referencia',glb:m.arquivo,
  sala:{largura:440,comprimento:330},
  peca:{dimensoes:m.dimensoes_cm,posicao_centro:{x:230,y:162.5},rotacao_graus:90,origem:'canto superior esquerdo da planta'},
  folga:{desejada:90}
}

test('Catálogos locais de trabalho, sem requisição ao site',t=>{
  const local=lerModelos(mf),catalogo=lerOfertas(ofertas)
  for(const row of modelos.itens) {
    const a=local(row.id),b=buscar(row.id)
    assert.deepEqual(a.dimensoes_cm,b.dimensoes_cm)
    assert.ok(b.arquivo.endsWith('/'+a.arquivo))
  }
  const vinculadas=ofertas.itens.filter(o=>o.modelo_id&&o.tipo_vinculo)
  for(const o of vinculadas)assert.equal(buscar(o.modelo_id).modelo_id,o.modelo_id)
  const o=vinculadas.find(v=>v.disponibilidade==='em_estoque'&&v.preco_brl>0&&v.modelo_id.startsWith('mj-'))
  assert.ok(o)
  const ref=buscar(o.modelo_id)
  const app=criarAdaptador(dePlanta({...visao,modelo_id:o.modelo_id,glb:ref.arquivo,
    peca:{...visao.peca,dimensoes:ref.dimensoes_cm}},buscar,280))
  app.consultar(ofertas)
  const res=app.escolher('movel-1',o.sku)
  assert.equal(res.orcamento.itens[0].links.ficha,o.url)
  assert.equal(res.orcamento.itens[0].links.editor,o.arbo_arch)
  assert.equal(res.orcamento.total_brl,o.preco_brl)
  assert.deepEqual(res.itens[0].dimensoes_cm,ref.dimensoes_cm)
  assert.doesNotMatch(app.exportar(),/preco_brl|estoque|disponibilidade/)
  t.diagnostic(JSON.stringify({manifesto:mf.models.length,modelos:modelos.itens.length,ofertas:catalogo.itens.size,
    vinculadas:vinculadas.length,referencias_mj240:vinculadas.filter(r=>r.modelo_id==='mj-240').length,gerado_em:catalogo.gerado_em}))
})
test('Entrada do componente preserva posição, giro e medidas sem inventar a planta física',()=>{
  const candidato=dePlanta(visao,buscar,280)
  assert.equal(candidato.instancias[0].sku,null)
  assert.deepEqual(candidato.instancias[0].posicao_cm,[230,162.5])
  assert.deepEqual(candidato.portas,[])
  assert.deepEqual(candidato.poligono_cm,ambiente.poligono_cm)
  const app=criarAdaptador(ambiente)
  const r=aplicarPlanta(app,'mesa-1',visao)
  assert.deepEqual(r.cena[0].posicao_m,[2.3,0,1.625])
  assert.equal(r.cena[0].rotacao_y_rad,-Math.PI/2)
  assert.deepEqual(r.documento.portas,ambiente.portas)
  assert.deepEqual(r.documento.showroom,ambiente.showroom)
  assert.deepEqual(r.verificacoes[0].lados_cm,[180,160,42.5,47.5])
  assert.equal(r.verificacoes[0].cabe,false)
  assert.deepEqual(app.desfazer().documento,ambiente)
})
test('Recusa troca implícita de sala e dados divergentes do acervo',()=>{
  const app=criarAdaptador(ambiente)
  for(const p of [{versao:2},{glb:'https://example.org/models/mj-240.glb'},{modelo_id:'mj-275'},
    {peca:{...visao.peca,dimensoes:{comprimento:1,largura:1,altura:1}}},{sala:{largura:400,comprimento:500}}])
    assert.throws(()=>aplicarPlanta(app,'mesa-1',{...visao,...p}))
  assert.equal(app.podeDesfazer(),false)
  assert.deepEqual(app.ler().documento,ambiente)
  const novo=dePlanta({...visao,sala:{largura:400,comprimento:500},folga:{desejada:0}},buscar,290)
  assert.deepEqual(novo.poligono_cm[2],[400,500])
  assert.equal(novo.instancias[0].folga_cm,0)
})


test('Preço manual permanece disponível durante a conferência de medidas iguais ao modelo',async()=>{
  const {orcar,lerOfertas}=await import('../catalogo.mjs')
  const item={sku:'A01',modelo_id:'ap-120',tipo_vinculo:'referencia',
    medidas_cm:{comprimento:120,largura:45,altura:90},preco_brl:1610,disponibilidade:'em_estoque'}
  const oferta={versao:1,moeda:'BRL',gerado_em:'2026-12-30T16:45:00Z',itens:[item]}
  const referencia={id:'mesa-1',sku:item.sku,modelo_id:item.modelo_id,tipo_vinculo:'referencia',dimensoes_cm:{...item.medidas_cm}}
  assert.equal(orcar([referencia],lerOfertas(oferta)).itens[0].conferir_medidas,false)
  item.revisao_dimensional='Revisão da fábrica.'
  const r=orcar([referencia],lerOfertas(oferta))
  assert.equal(r.itens[0].conferir_medidas,true)
  assert.match(r.itens[0].aviso,/revisão/)
  assert.equal(r.total_brl,item.preco_brl)
})
