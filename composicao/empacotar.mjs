import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const out=resolve(process.argv[2]||'dist/modelos/composicao')
const root='/modelos/composicao/'
const base='https://www.arboreal.com.br'+root
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const dados=f=>JSON.parse(ler(f))
const terms=dados('termos.json')
const originales=dados('idiomas/pt-BR.json')
const locales=['pt-BR','en','es','de','de-CH','de-AT','fr','ru','nl','da','ja']
const region=['pt_BR','en_US','es_ES','de_DE','de_CH','de_AT','fr_FR','ru_RU','nl_NL','da_DK','ja_JP']
const slug=k=>k==='pt-BR'?'':k.toLowerCase()+'/'
const save=(name,data)=>{
  const filename=join(out,name)
  mkdirSync(dirname(filename),{recursive:true})
  writeFileSync(filename,data)
}
const json=data=>JSON.stringify(data).replaceAll('<','\\u003c')
const html=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const markers=s=>(s.match(/\{\d+\}/g)||[]).sort()
const imports={}
function asset(name,source,ext='js'){
  const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
  const filename=name+'-'+hash+'.'+ext
  save(filename,source)
  return root+filename
}
function modulo(nome,arquivo){
  // O orçamento importa o motor fora da página com importmap.
  const fonte=ler(arquivo).replace(/^import .* from '.\/geometria.mjs'$/m,()=>ler('geometria.mjs')).replaceAll('./three.core.min.js','three-core')
    .replaceAll('../utils/BufferGeometryUtils.js','three/addons/utils/BufferGeometryUtils.js')
    .replaceAll('../utils/SkeletonUtils.js','three/addons/utils/SkeletonUtils.js')
    .replace(/'\.\/([a-z]+)\.mjs'/g,"'arbo/$1'")
  const lic=nome.startsWith('three')?'/*\n'+ler('../node_modules/three/LICENSE')+'*/\n':''
  imports[nome]=asset(nome.split('/').at(-1).replace('.js',''),lic+fonte)
}
for(const [nome,f] of [['three-core','core'],['three','module']])modulo(nome,'../node_modules/three/build/three.'+f+'.min.js')
for(const m of ['controls/OrbitControls','loaders/GLTFLoader','utils/BufferGeometryUtils','utils/SkeletonUtils'])
  modulo('three/addons/'+m+'.js','../node_modules/three/examples/jsm/'+m+'.js')
for(const m of ['motor','composicao','vista','editor'])modulo('arbo/'+m,m+'.mjs')
const style=asset('composicao',ler('composicao.css')+'\n'+ler('editor.css'),'css')
const template=ler('composicao.html')
const alternates=locales.concat('x-default').map(k=>'<link rel="alternate" hreflang="'+k+
  '" href="'+base+slug(k==='x-default'?'en':k)+'">').join('\n')
for(const [idx,lang] of locales.entries()){
  const t=dados('idiomas/'+lang+'.json')
  assert.deepEqual(Object.keys(t).sort(),Object.keys(originales).sort(),lang)
  for(const [key,value] of Object.entries(t)){
    assert.equal(typeof value,'string')
    assert(value.trim().length&&!/[<>]/.test(value),lang+': '+key)
    assert.deepEqual(markers(value),markers(originales[key]),lang+': '+key)
  }
  assert.deepEqual(Object.keys(terms[lang].types).sort(),['AP','BA','MC','MJ','PO'])
  const labels=Object.fromEntries(Object.entries(t).filter(([k])=>!/^h\d+$/.test(k)))
  const url=base+slug(lang)
  const page=template.replace(/\{\{(\w+)\}\}/g,(_,key)=>html(t[key]))
    .replace('<html lang="pt-BR">','<html lang="'+lang+'">')
    .replaceAll('href="/modelos/" hreflang="pt-BR"', 'href="/modelos/'+slug(lang)+'" hreflang="'+lang+'"')
    .replaceAll('href="/internacional/"','href="/internacional/'+slug(lang)+'"')
    .replace('content="pt_BR"','content="'+region[idx]+'"')
    .replaceAll(base+'"',url+'"')
    .replace('</title>','</title>\n'+alternates)
    .replace('lang="pt-BR" selected>','lang="pt-BR">')
    .replace('value="'+lang+'" lang="'+lang+'">','value="'+lang+'" lang="'+lang+'" selected>')
    .replace(/<link rel="stylesheet" href="composicao.css">[\s\S]*?<\/script>/,()=>[
      '<link rel="stylesheet" href="'+style+'">',
      '<script type="application/json" id="idioma-dados">'+json({lang,labels,...terms[lang],locales})+'</script>',
      '<script type="importmap">'+json({imports})+'</script>',
      '<script type="module">import "arbo/composicao"</script>'
    ].join('\n'))
  assert(!page.includes('{{')&&page.includes('lang="'+lang+'" selected>')&&page.includes('rel="canonical" href="'+url+'"'))
  save(slug(lang)+'index.html',page)
}
console.log(locales.length+' páginas e '+(Object.keys(imports).length+1)+' recursos compartilhados.')
