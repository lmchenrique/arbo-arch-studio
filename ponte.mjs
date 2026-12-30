// Entrada do componente <arbo-planta>. Nunca substitui uma sala salva por conta própria.
import {validar} from './adaptador.mjs'
import {arquivoValido,identificador,positivo} from './catalogo.mjs'

function lerPlanta(p,modelo) {
  if(p?.formato!=='arbo-planta'||p.versao!==1||p.unidade!=='cm'||p.simulacao!==true||
    p.tipo_vinculo!=='referencia'||!identificador(p.modelo_id))throw Error('Formato de planta incompatível')
  const {largura:w,comprimento:h}=p.sala??{}
  const {dimensoes:d,posicao_centro:c,rotacao_graus:g,origem}=p.peca??{}
  const f=p.folga?.desejada
  if(![w,h].every(v=>positivo(v)&&v>=100&&v<=2000)||![0,90].includes(g)||
    !Number.isFinite(f)||f<0||f>300||![c?.x,c?.y].every(Number.isFinite)||
    origem!=='canto superior esquerdo da planta')throw Error('Confira sala, centro, origem, folga e rotação')
  if(p.modelo_id!==modelo.modelo_id||!arquivoValido(p.glb)||!p.glb.endsWith('/'+modelo.modelo_id+'.glb')||
    !['comprimento','largura','altura'].every(k=>d?.[k]===modelo.dimensoes_cm[k]))
    throw Error('O modelo, as medidas ou o GLB divergem do acervo')
  return {sala:[[0,0],[w,0],[w,h],[0,h]],mudanca:{posicao_cm:[c.x,c.y],rotacao_graus:g,folga_cm:f}}
}

// Cria um candidato para revisão. Portas, bases e iluminação desconhecidas não são inferidas.
export function dePlanta(projeto,buscarModelo,peDireitoCm) {
  const modelo=buscarModelo(projeto.modelo_id)
  const {sala,mudanca}=lerPlanta(projeto,modelo)
  return validar({
    versao:1,unidade:'cm',nome:'Estudo da planta',poligono_cm:sala,pe_direito_cm:peDireitoCm,
    portas:[],janelas:[],obstaculos:[],iluminacao:[],
    acabamentos:{piso:'a conferir',paredes:'a conferir',teto:'a conferir'},
    entrega:{estado:'a_conferir'},instancias:[{id:'movel-1',...modelo,...mudanca}]
  })
}

// Acompanha um móvel já modelado sem descartar câmera, vãos, obstáculos, outros itens ou SKU.
export function aplicarPlanta(app,id,projeto,previa=false) {
  const {documento}=app.ler()
  const item=documento.instancias.find(i=>i.id===id)
  if(!item)throw Error('Instância desconhecida')
  const {sala,mudanca}=lerPlanta(projeto,item)
  if(JSON.stringify(sala)!==JSON.stringify(documento.poligono_cm))
    throw Error('A sala mudou. Revise as aberturas e obstáculos antes de importar.')
  return app.alterar(id,mudanca,previa)
}
