import {readFileSync,writeFileSync} from 'node:fs'
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const imports={}
function modulo(nome,arquivo){
  const fonte=ler(arquivo).replaceAll('./three.core.min.js','three-core')
    .replaceAll('../utils/BufferGeometryUtils.js','three/addons/utils/BufferGeometryUtils.js')
    .replaceAll('../utils/SkeletonUtils.js','three/addons/utils/SkeletonUtils.js')
    .replace(/'\.\/([a-z]+)\.mjs'/g,"'arbo/$1'")
  imports[nome]='data:text/javascript;base64,'+Buffer.from(fonte).toString('base64')
}
for(const [nome,f] of [['three-core','core'],['three','module']])modulo(nome,'../node_modules/three/build/three.'+f+'.min.js')
for(const m of ['controls/OrbitControls','loaders/GLTFLoader','utils/BufferGeometryUtils','utils/SkeletonUtils'])
  modulo('three/addons/'+m+'.js','../node_modules/three/examples/jsm/'+m+'.js')
for(const m of ['motor','composicao','vista'])modulo('arbo/'+m,m+'.mjs')
const html=ler('composicao.html').replace(/<link rel="stylesheet" href="composicao.css">[\s\S]*?<\/script>/,()=>[
  '<!-- Three.js\n'+ler('../node_modules/three/LICENSE')+'-->',
  '<style>'+ler('composicao.css')+'</style>',
  '<script type="importmap">'+JSON.stringify({imports})+'</script>',
  '<script type="module">import "arbo/composicao"</script>'
].join('\n'))
writeFileSync(process.argv[2]||'composicao.html',html)
