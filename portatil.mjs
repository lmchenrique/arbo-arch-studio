// Empacota apenas a referência do exemplo, os módulos necessários e as licenças.
import {readFileSync, writeFileSync} from 'node:fs'
import {lerModelos,validar} from './adaptador.mjs'

const ler=f=>readFileSync(new URL(f,import.meta.url),'utf8')
const base=validar(JSON.parse(ler('ambiente.exemplo.json')))
const mf=JSON.parse(ler('../arbo-modelos-3d/manifest.json'))
const modelo=lerModelos(mf)('mj-240')
if(modelo.arquivo!==base.instancias[0].arquivo)throw Error('Revise o GLB selecionado')
const pacote={
  '/ambiente.exemplo.json':base,
  '/acervo/manifest.json':{...mf,models:mf.models.filter(m=>m.id===modelo.modelo_id)},
  glb:readFileSync(new URL('../arbo-modelos-3d/'+modelo.arquivo,import.meta.url),'base64'),
  licenca:ler('../arbo-modelos-3d/RIGHTS.md'),
  three:ler('node_modules/three/LICENSE')
}
const imports={}
function modulo(chave,arquivo) {
  const conteudo=ler(arquivo)
    .replaceAll('./three.core.min.js','three-core')
    .replaceAll('../utils/BufferGeometryUtils.js','three/addons/utils/BufferGeometryUtils.js')
    .replaceAll('../utils/SkeletonUtils.js','three/addons/utils/SkeletonUtils.js')
    .replace(/'\.\/([a-z]+)\.mjs'/g,"'maquete/$1'")
  imports[chave]='data:text/javascript;base64,'+Buffer.from(conteudo).toString('base64')
}
modulo('three-core','node_modules/three/build/three.core.min.js')
modulo('three','node_modules/three/build/three.module.min.js')
for(const m of ['controls/OrbitControls','loaders/GLTFLoader','geometries/RoundedBoxGeometry','utils/BufferGeometryUtils','utils/SkeletonUtils'])
  modulo('three/addons/'+m+'.js','node_modules/three/examples/jsm/'+m+'.js')
for(const m of ['adaptador','catalogo','geometria','aplicacao','cena','planta'])modulo('maquete/'+m,m+'.mjs')
const html=ler('index.html').replace(/<link rel="stylesheet"[\s\S]+?<\/head>/,()=>[
  '<style>'+ler('maquete.css')+'</style>',
  '<script type="importmap">'+JSON.stringify({imports})+'</script>',
  '<script type="application/json" id="pacote">'+JSON.stringify(pacote).replaceAll('<','\\u003c')+'</script>',
  '<script type="module">import "maquete/aplicacao"</script>',
  '</head>'
].join('\n'))
writeFileSync(new URL('Sala-de-jantar.html',import.meta.url),html)
console.log('Sala-de-jantar.html · '+(Buffer.byteLength(html)/1e6).toFixed(2)+' MB')
