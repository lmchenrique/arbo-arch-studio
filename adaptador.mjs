import {projetar, verificar, testarOrientacoes, poligonoSimples, limites, meio} from './geometria.mjs'
import {lerOfertas, orcar, identificador, arquivoValido, dimensoesValidas, positivo, links} from './catalogo.mjs'
export {lerModelos, fontes} from './catalogo.mjs'
export {testarOrientacoes,verificarEntrega} from './geometria.mjs'

const par=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const angulo=g=>Number.isFinite(g)&&Math.abs(g)<=360
const pol=p=>Array.isArray(p)&&p.length>=3&&p.length<=256&&p.every(par)&&poligonoSimples(p)
const exigir=(ok,campo)=>{if(!ok)throw Error('Revise '+campo)}
function lista(arr,campo) {
  exigir(Array.isArray(arr)&&arr.every(x=>identificador(x?.id))&&new Set(arr.map(x=>x.id)).size===arr.length,campo)
  return arr
}
function semOferta(o) {
  if(!o||typeof o!=='object')return
  for(const [k,v] of Object.entries(o)) {
    exigir(!/pre[cç]o|estoque|disponibilidade|oferta|or[cç]amento|price|stock/i.test(k),'o documento. Dados comerciais ficam fora do projeto')
    semOferta(v)
  }
}

export function validar(doc) {
  exigir(doc?.versao===1&&doc.unidade==='cm','a versão e a unidade em cm')
  semOferta(doc)
  exigir(pol(doc.poligono_cm)&&positivo(doc.pe_direito_cm),'o polígono e o pé-direito')
  exigir(doc.acabamentos&&['piso','paredes','teto'].every(k=>typeof doc.acabamentos[k]==='string'),'os acabamentos')
  exigir(['a_conferir','conferida','impedida'].includes(doc.entrega?.estado),'a entrega')
  for(const p of lista(doc.portas,'as portas')) exigir(par(p.dobradica_cm)&&par(p.extremo_fechado_cm)&&
    p.dobradica_cm.some((v,k)=>v!==p.extremo_fechado_cm[k])&&positivo(p.abertura_graus)&&p.abertura_graus<=180&&
    positivo(p.altura_cm)&&p.altura_cm<=doc.pe_direito_cm&&['horario','anti-horario'].includes(p.sentido),p.id)
  exigir(doc.entrega.volume_cm==null||dimensoesValidas(doc.entrega.volume_cm),'o volume para entrega')
  for(const t of lista(doc.entrega.trechos??[],'o percurso de entrega')){
    exigir(t.porta_id!=null?doc.portas.some(p=>p.id===t.porta_id):
      positivo(t.largura_cm)&&positivo(t.altura_cm),t.id)
    exigir(t.profundidade_cm===undefined||positivo(t.profundidade_cm),t.id)
  }
  for(const j of lista(doc.janelas,'as janelas')) exigir(par(j.inicio_cm)&&par(j.fim_cm)&&positivo(j.altura_cm)&&
    Number.isFinite(j.peitoril_cm)&&j.peitoril_cm>=0&&j.altura_cm+j.peitoril_cm<=doc.pe_direito_cm,j.id)
  for(const o of lista(doc.obstaculos,'os obstáculos'))exigir(pol(o.poligono_cm),o.id)
  for(const l of lista(doc.iluminacao,'a iluminação'))exigir(par(l.posicao_cm)&&positivo(l.altura_cm)&&
    l.altura_cm<=doc.pe_direito_cm&&positivo(l.comprimento_cm)&&angulo(l.rotacao_graus),l.id)
  for(const i of lista(doc.instancias,'as instâncias')) {
    exigir(identificador(i.modelo_id)&&arquivoValido(i.arquivo)&&i.arquivo.endsWith('/'+i.modelo_id+'.glb'),i.id+' e o arquivo GLB')
    exigir((i.sku==null||identificador(i.sku))&&(i.tipo_vinculo==='referencia'||(i.tipo_vinculo==='exato'&&i.sku)),i.id+' e o SKU')
    exigir(par(i.posicao_cm)&&angulo(i.rotacao_graus)&&Number.isFinite(i.folga_cm)&&i.folga_cm>=0&&dimensoesValidas(i.dimensoes_cm),i.id+' e as medidas')
    const proj=i.projecao_cm
    if(proj)exigir(par(proj.min)&&par(proj.max)&&['comprimento','largura'].every((k,j)=>
      Math.abs(proj.max[j]-proj.min[j]-i.dimensoes_cm[k])<.01),i.id+' e a projeção')
    for(const a of lista(i.apoios_cm??[],'os apoios'))exigir(par(a.centro)&&par(a.tamanho)&&a.tamanho.every(positivo),a.id)
    for(const c of lista(i.cadeiras??[],'as cadeiras'))exigir(par(c.centro)&&par(c.tamanho)&&c.tamanho.every(positivo)&&
      positivo(c.altura_assento_cm)&&Number.isFinite(c.recuo_cm)&&positivo(i.espessura_cm)&&i.espessura_cm<i.dimensoes_cm.altura,c.id)
  }
  const cam=doc.showroom
  if(cam)exigir(typeof cam.ponto==='string'&&Array.isArray(cam.posicao_cm)&&cam.posicao_cm.length===3&&
    cam.posicao_cm.every(Number.isFinite)&&angulo(cam.yaw_graus)&&angulo(cam.pitch_graus)&&positivo(cam.fov_graus)&&cam.fov_graus<180,'a câmera do showroom')
  return doc
}

// Ponte para um grupo Three.js na escala original do GLB, sem tocar na câmera.
export function posicionar(grupo,transformacao) {
  grupo.position.set(...transformacao.posicao_m)
  grupo.rotation.set(0,transformacao.rotacao_y_rad,0)
  grupo.updateMatrixWorld(true)
  return grupo
}

export function abrirDoShowroom(camera,sku,destino,abrir) {
  exigir(['ficha','editor'].includes(destino)&&identificador(sku),'a peça e o destino')
  const retorno=structuredClone(camera)
  const url=links(sku)[destino]
  abrir(url,'_blank','noopener,noreferrer')
  return retorno
}

function calcular(doc,ofertas) {
  const cena=doc.instancias.map(projetar)
  const verificacoes=doc.instancias.map(i=>verificar(doc,i,cena))
  const itens=doc.instancias.map((i,k)=>({
    id:i.id,modelo_id:i.modelo_id,sku:i.sku??null,tipo_vinculo:i.tipo_vinculo,
    dimensoes_cm:i.dimensoes_cm,posicao_cm:i.posicao_cm,rotacao_graus:i.rotacao_graus,
    cabe:verificacoes[k].cabe
  }))
  return {documento:doc,cena,verificacoes,itens,orcamento:orcar(itens,ofertas)}
}
export function avaliar(documento,feed=null) {
  return calcular(validar(structuredClone(documento)),lerOfertas(feed))
}

// Uma alteração gera uma única leitura para todos os consumidores.
// Rascunhos de arraste não entram no histórico nem no armazenamento.
export function criarAdaptador(inicial,{salvar,aoMudar}={}) {
  let doc=validar(structuredClone(inicial)), ofertas=null
  const historico=[]
  const ler=()=>calcular(structuredClone(doc),ofertas)
  function emitir(estado) {aoMudar?.(estado); return estado}
  function gravar(novo,empilhar=true) {
    validar(novo)
    if(empilhar) {
      historico.push(doc)
      if(historico.length>50)historico.shift()
    }
    doc=novo
    salvar?.(JSON.stringify(doc))
    return emitir(ler())
  }
  function alterar(id,campos,previa=false) {
    const novo=structuredClone(doc),i=novo.instancias.find(o=>o.id===id)
    exigir(i,'o ID da instância')
    exigir(Object.keys(campos).every(k=>['posicao_cm','rotacao_graus','folga_cm','recuo_cm'].includes(k)),'a alteração')
    const {recuo_cm,...valores}=structuredClone(campos)
    Object.assign(i,valores)
    if(recuo_cm!==undefined)for(const c of i.cadeiras??[])c.recuo_cm=recuo_cm
    return previa?emitir(calcular(validar(novo),ofertas)):gravar(novo)
  }
  return {
    ler,alterar,
    centralizar:(id,g)=>alterar(id,{posicao_cm:meio(...limites(doc.poligono_cm)),rotacao_graus:g}),
    opcoes:id=>testarOrientacoes(doc,id),
    exportar:()=>JSON.stringify(doc,null,2),
    importar:json=>gravar(validar(JSON.parse(json))),
    podeDesfazer:()=>historico.length>0,
    desfazer:()=>historico.length?gravar(historico.pop(),false):ler(),
    consultar(feed) {
      ofertas=null
      try { ofertas=lerOfertas(structuredClone(feed)) }
      catch(e){emitir(ler());throw e}
      return emitir(ler())
    },
    escolher(id,sku) {
      const novo=structuredClone(doc), i=novo.instancias.find(o=>o.id===id)
      const o=ofertas?.itens.get(sku?.toLowerCase())
      exigir(i&&o&&o.modelo_id===i.modelo_id&&['referencia','exato'].includes(o.tipo_vinculo)&&
        ['em_estoque','sob_consulta'].includes(o.disponibilidade),'o vínculo com a oferta escolhida')
      i.sku=o.sku
      i.tipo_vinculo=o.tipo_vinculo
      return gravar(novo)
    }
  }
}
