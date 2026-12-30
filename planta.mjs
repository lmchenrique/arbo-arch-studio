import {limites,varredura,giro,soma} from './geometria.mjs'

const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:1})
const pontos=p=>p.map(([x,y])=>x+','+y).join(' ')
const pol=(p,attrs)=>'<polygon points="'+pontos(p)+'" '+attrs+'/>'
const linha=(p,q,attrs='')=>'<line x1="'+p[0]+'" y1="'+p[1]+'" x2="'+q[0]+'" y2="'+q[1]+'" '+attrs+'/>'
const circulo=([x,y],r,attrs)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" '+attrs+'/>'
const tinta='#24443e', cobre='#a55124', erro='#ad3932'
function cota(x,z,tamanho,vertical=false,externa=false,critica=false) {
  const cor=critica?erro:tinta, valor=fmt(tamanho)+(externa?' cm':'')
  const w=valor.length*6.6+10
  return '<g transform="translate('+x+' '+z+') rotate('+(vertical?90:0)+')" stroke="'+cor+'" stroke-width="0.9">'+
    linha([0,0],[tamanho,0])+linha([-3,3],[3,-3])+linha([tamanho-3,3],[tamanho+3,-3])+
    '<g transform="translate('+(tamanho/2)+' 0) rotate('+(vertical?-90:0)+')">'+
    '<rect x="'+(-w/2)+'" y="-9" width="'+w+'" height="18" rx="3" fill="#faf9f4" stroke="none"/>'+
    '<text text-anchor="middle" fill="'+cor+'" y="4" font-size="12" stroke="none" font-weight="600">'+valor+'</text></g></g>'
}

// A demonstração apresenta a planta retangular da sala de exemplo.
export function planta(estado,exportar=false) {
  const {documento:d,cena:[m],verificacoes:[v]}=estado, i=d.instancias[0]
  const [[x,z],[X,Z]]=limites(m.poligono)
  const [esq,dir,cima,baixo]=v.lados_cm
  const [cx,cz]=m.centro, vertical=cx+(m.rotacao_graus%180===0?35:0)
  const emConflito=v.portas.flatMap(p=>p.conflitos)
  const porta=d.portas[0], janela=d.janelas[0], setor=varredura(porta)
  const luz=d.iluminacao[0], eixo=sinal=>soma(luz.posicao_cm,giro([sinal*luz.comprimento_cm/2,0],luz.rotacao_graus))
  let s='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Planta cotada da sala de jantar" viewBox="-50 -45 522 '+(exportar?428:403)+'" font-family="Arial,sans-serif">'
  s+='<title>ArboREAL · mj-240 · Sala de jantar em centímetros</title>'+
    '<defs><pattern id="grade" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20 V0 H20" stroke="#e0e4db" fill="none" stroke-width="0.8"/></pattern></defs>'+
    '<rect x="-50" y="-45" width="522" height="428" fill="#faf9f4"/>'
  s+=cota(0,-25,440,false,true)+cota(-31,0,330,true,true)
  s+=pol(d.poligono_cm,'fill="url(#grade)" stroke="#364842" stroke-width="4"')
  s+=linha(janela.inicio_cm,janela.fim_cm,'stroke="#faf9f4" stroke-width="6"')
  s+=linha(janela.inicio_cm,janela.fim_cm,'stroke="#769caa" stroke-width="3"')
  s+=linha(porta.dobradica_cm,porta.extremo_fechado_cm,'stroke="#faf9f4" stroke-width="6"')
  s+=pol(setor,'stroke="'+(emConflito.length?erro:'#89948a')+'" stroke-width="1" stroke-dasharray="4 3" fill="'+(emConflito.length?'#f5d7cd':'#f2f2e9')+'"')
  s+=linha(setor[0],setor.at(-1),'stroke="#364842" stroke-width="3"')
  for(const o of d.obstaculos)s+=pol(o.poligono_cm,'fill="#646b60"')
  s+='<g data-mesa="1">'
  for(const [k,c] of m.cadeiras.entries()){
    const fail=!v.cadeiras[k].livre||emConflito.includes(c.id)
    s+=pol(c.poligono,'fill="'+(fail?'#f7c7b8':'#dce5dd')+'" stroke="'+(fail?erro:'#698278')+'" stroke-width="1.5" stroke-linejoin="round"')
    const j=c.sinal<0?0:2
    s+=linha(c.poligono[j],c.poligono[j+1],'stroke="'+(fail?erro:'#567369')+'" stroke-width="4"')
  }
  s+=pol(m.poligono,'fill="#e9c79d" fill-opacity=".87" stroke="'+(v.cabe&&!emConflito.includes(i.id)?'#975326':erro)+'" stroke-width="2"')
  for(const a of m.apoios){
    const fail=v.cadeiras.some(c=>c.apoios.includes(a.id))
    s+=pol(a.poligono,'fill="'+(fail?erro:'#8a674c')+'" fill-opacity="0.85"')
  }
  s+='<g fill="#432e20" text-anchor="middle" transform="translate('+cx+' '+cz+') rotate('+m.rotacao_graus+')">'+
    '<text font-weight="600" font-size="13" y="-13">240 × 100</text><text y="21" font-size="11">mj-240</text></g></g>'
  s+=linha(eixo(-1),eixo(1),'stroke="'+cobre+'" stroke-width="2.5" stroke-dasharray="6 3"')
  s+=circulo(luz.posicao_cm,4,'fill="#faf9f4" stroke="'+cobre+'" stroke-width="2"')
  s+=cota(0,cz,esq,false,false,esq<i.folga_cm)+cota(X,cz,dir,false,false,dir<i.folga_cm)
  s+=cota(vertical,0,cima,true,false,cima<i.folga_cm)+cota(vertical,Z,baixo,true,false,baixo<i.folga_cm)
  if(exportar)s+='<text x="0" y="351" font-size="10" fill="#26473f">ArboREAL · mj-240 · Estudo em cm · eixo do pendente em tracejado</text>'+
    '<text x="0" y="368" font-size="10" fill="#26473f">https://www.arboreal.com.br/pecas/mesas-de-jantar</text>'
  return s+'</svg>'
}
