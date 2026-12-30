import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'

test('Localized pages reference one shared asset set and the corresponding quote catalogue',t=>{
  const dir=mkdtempSync(join(tmpdir(),'arbo-locale-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  execFileSync(process.execPath,['composicao/empacotar.mjs',dir])
  const origin='https://www.arboreal.com.br/modelos/composicao/'
  let common
  for(const k of ['pt-BR','en','es','de','de-AT','de-CH','fr','ru','nl','da','ja']){
    const relative=k==='pt-BR'?'':k.toLowerCase()+'/'
    const html=readFileSync(join(dir,relative,'index.html'),'utf8')
    assert(html.includes('<html lang="'+k+'">'))
    assert(html.includes('rel="canonical" href="'+origin+relative+'"'))
    assert(html.includes('href="/internacional/'+relative+'"'))
    assert.equal(html.split('href="/modelos/'+relative+'" hreflang="'+k+'"').length-1,3)
    assert.equal(html.match(/<link rel="alternate" hreflang=/g).length,12)
    assert(!html.includes('{{'))
    assert.equal(html.match(/ selected>/g).length,3)
    const data=JSON.parse(html.match(/id="idioma-dados">(.+?)<\/script>/)[1])
    assert.equal(data.lang,k)
    assert(data.labels.data.includes('{0}'))
    const imports=JSON.parse(html.match(/type="importmap">(.+?)<\/script>/)[1]).imports
    common??=imports
    assert.deepEqual(imports,common)
    for(const file of Object.values(imports)){
      const bytes=readFileSync(join(dir,file.split('/').at(-1)))
      assert(file.endsWith('-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.js'))
    }
  }
})
