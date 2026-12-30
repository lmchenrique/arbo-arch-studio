// Nenhum acesso à rede. A aplicação injeta novas leituras quando disponíveis.
const site='https://www.arboreal.com.br'
export const fontes={modelos:site+'/modelos/catalogo.json',ofertas:site+'/catalogo-ia/catalogo.json'}
export const identificador=s=>typeof s==='string' && /^[a-z0-9_-][a-z0-9_.-]{0,79}$/i.test(s)
export const positivo=n=>Number.isFinite(n)&&n>0
export const dimensoesValidas=d=>[d?.comprimento,d?.largura,d?.altura].every(positivo)

export function links(sku) {
  if(sku==null) return null
  if(!identificador(sku)) throw Error('SKU inválido')
  return {ficha:site+'/loja/'+sku, editor:site+'/3D?peca='+encodeURIComponent(sku)}
}

function indexar(linhas,chave) {
  if(!Array.isArray(linhas)) throw Error('Lista inválida')
  const mapa=new Map()
  for(const linha of linhas) {
    if(!identificador(linha?.[chave]))throw Error('Identificador inválido')
    const k=linha[chave].toLowerCase()
    if(mapa.has(k))throw Error('Identificador duplicado')
    mapa.set(k,linha)
  }
  return mapa
}

export function lerModelos(fonte) {
  const local=fonte?.version===1
  if(local && (fonte.units?.glb!=='m'||fonte.up_axis?.glb!=='Y'||fonte.origin!=='floor_center'))
    throw Error('Confira a unidade, o eixo e o pivô do GLB')
  if(!local&&(fonte?.versao!==1||(fonte.unidades?.glb && fonte.unidades.glb!=='m'))) throw Error('Versão de modelos incompatível')
  const modelos=indexar(local?fonte.models:fonte.itens,'id')
  return id=>{
    const m=modelos.get(id.toLowerCase())
    if(!m)throw Error('Modelo ausente no acervo')
    const d=m.dimensions_cm
    const dimensoes_cm=local?{comprimento:d.length,largura:d.width,altura:d.height}:m.medidas_cm
    const arquivo=local?m.files?.glb:m.arquivos?.glb
    if(!dimensoesValidas(dimensoes_cm)||!arquivoValido(arquivo)||!arquivo.endsWith('/'+m.id+'.glb')) throw Error('Medidas ou GLB ausentes')
    const origem=m.source_url??m.compra??m.url??fontes.modelos
    return {modelo_id:m.id,arquivo,dimensoes_cm,marca:'ArboREAL',fonte:origem,
      tipo_vinculo:'referencia',sku:null}
  }
}

export function arquivoValido(arq) {
  return typeof arq==='string' && /^(?:(?:https:\/\/www\.arboreal\.com\.br)?\/modelos\/arquivos\/)?models\/[a-zA-Z0-9_-]+\.glb$/.test(arq)
}

export function lerOfertas(feed) {
  if(feed==null)return null
  if(feed.versao!==1||feed.moeda!=='BRL')throw Error('Ofertas exigem versão 1 e BRL')
  return {itens:indexar(feed.itens,'sku'),gerado_em:feed.gerado_em??null}
}

function linha(i,ofertas) {
  const oferta=ofertas?.itens.get(i.sku?.toLowerCase())
  const base={id:i.id,sku:i.sku??null,modelo_id:i.modelo_id,links:links(i.sku),preco_brl:null}
  if(!i.sku) return {...base,estado:'sem_sku',aviso:'Referência de projeto. Escolha a peça física para cotar.'}
  if(!ofertas) return {...base,estado:'sem_consulta',aviso:'Consulte a ficha antes de cotar.'}
  if(!oferta||oferta.disponibilidade==='indisponivel')
    return {...base,estado:'substituir',aviso:'Peça indisponível ou ausente. Escolha outra peça. Mantivemos o modelo.'}
  if(oferta.modelo_id!==i.modelo_id||oferta.tipo_vinculo!==i.tipo_vinculo)
    return {...base,estado:'rever_vinculo',aviso:'Confira o vínculo da peça com o modelo.'}
  const conferir_medidas=!!oferta.revisao_dimensional||!dimensoesValidas(oferta.medidas_cm)||
    ['comprimento','largura','altura'].some(k=>oferta.medidas_cm[k]!==i.dimensoes_cm[k])
  if(oferta.disponibilidade!=='em_estoque'||!positivo(oferta.preco_brl)||typeof ofertas.gerado_em!=='string'||!Number.isFinite(Date.parse(ofertas.gerado_em)))
    return {...base,estado:'sob_consulta',aviso:'Confira preço, data e disponibilidade na ficha.'}
  return {...base,estado:'estimativa',preco_brl:oferta.preco_brl,conferir_medidas,
    aviso:oferta.revisao_dimensional?'Medidas em revisão. Confirme as dimensões antes de planejar ou fechar.':conferir_medidas?'Medidas diferentes ou incompletas. Refaça o estudo antes de fechar.':'Confirme medidas, preço e estoque na ficha.'}
}

export function orcar(instancias,ofertas) {
  const itens=instancias.map(i=>linha(i,ofertas))
  const comValor=itens.filter(i=>i.preco_brl!==null)
  const subtotal=comValor.reduce((s,i)=>s+Math.round(i.preco_brl*100),0)/100
  return {moeda:'BRL',gerado_em:ofertas?.gerado_em??null,itens,
    subtotal_brl:comValor.length?subtotal:null,
    total_brl:comValor.length&&comValor.length===itens.length?subtotal:null,
    pendentes:itens.length-comValor.length,frete:'a_confirmar',confirmar_na_ficha:true}
}
