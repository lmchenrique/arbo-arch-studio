import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validarSala,tracar,codificar,decodificar,retangulo,area,analisar} from '../composicao/geometria.mjs'
import {lerLink} from '../composicao/motor.mjs'
test('sala em L nos dois sentidos e escala livre',()=>{
 const pts=[[14,9],[224,11],[225,197],[116,200],[113,105],[12,104],[12,16]]
 for(const p of [pts,pts.reverse()]){
  const s=tracar(p,600,500)
  assert.equal(s.paredes.length,6)
  assert.ok(Math.abs(area(s.paredes)-225000)<6500)
  assert.equal(analisar(s,80).rects.length,2)
 }
})
test('rejeita cruzamento e gesto aberto',()=>{
 assert.throws(()=>tracar([[0,0],[200,0],[200,200],[0,200]],400,500))
 assert.throws(()=>validarSala({paredes:[[0,0],[520,0],[520,460],[250,460],[250,0],[0,0]],aberturas:[]}))
})
test('aberturas no link e giro preservado no encaixe',()=>{
 const s=retangulo(520,460)
 const a={tipo:'porta',parede:0,pos:55,largura:80,lado:'fim',giro:'dentro'}
 s.aberturas.push(a,{...a,parede:2,tipo:'vao'},{...a,parede:1,tipo:'janela'})
 const raw='#v1=jantar,520,460,80,30,combinado,E1,mj,E2,ap'+codificar(s)
 assert.deepEqual(lerLink(raw).sala,s)
 const {rects,rota}=analisar(s,80)
 assert.ok(rects.every(([x,X,y])=>x>=135||y>=80))
 assert.equal(rota([{centro:[260,230],rot:0,x:180,y:90}],30).length,2)
 assert.equal(rota([{centro:[260,230],rot:0,x:500,y:90}],0),null)
 s.aberturas.push(a);assert.throws(()=>validarSala(s))
})
