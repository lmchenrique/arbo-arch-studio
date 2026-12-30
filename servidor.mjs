// Prévia local. A lista explícita evita servir a pesquisa, repositórios ou outros ativos.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {extname} from 'node:path'

const tipos={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript',
  '.css':'text/css','.glb':'model/gltf-binary','.json':'application/json'}
const rotas=new Map()
for(const nome of ['index.html','maquete.css','aplicacao.mjs','adaptador.mjs','geometria.mjs',
    'ponte.mjs','catalogo.mjs','planta.mjs','cena.mjs','ambiente.exemplo.json'])
  rotas.set('/'+nome,nome)
rotas.set('/','index.html')
for(const nome of ['manifest.json','models/mj-240.glb'])
  rotas.set('/acervo/'+nome,'../arbo-modelos-3d/'+nome)
for(const nome of ['build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js',
    'examples/jsm/geometries/RoundedBoxGeometry.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/utils/BufferGeometryUtils.js','examples/jsm/utils/SkeletonUtils.js'])
  rotas.set('/three/'+nome,'node_modules/three/'+nome)

export function servidor() {
  return createServer(async(req,res)=>{
    const destino=rotas.get(req.url.split('?')[0])
    if(!destino||!['GET','HEAD'].includes(req.method))return res.writeHead(404).end()
    try {
      const bytes=await readFile(new URL(destino,import.meta.url))
      res.writeHead(200,{'Content-Type':tipos[extname(destino)],'Cache-Control':'no-store',
        'Content-Length':bytes.length,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'self'; script-src 'self' 'nonce-mapa'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'"})
      res.end(bytes)
    } catch {res.writeHead(404).end()}
  })
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const app=servidor()
  app.listen(Number(process.env.PORT||8786),'127.0.0.1',()=>console.log('Arbo Arch em http://127.0.0.1:'+app.address().port+'/'))
}
