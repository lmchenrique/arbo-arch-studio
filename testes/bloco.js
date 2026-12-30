(() => {
  'use strict';
  if (customElements.get('arbo-planta')) return;
  const NS = 'http://www.w3.org/2000/svg';
  const HOSTS = ['www.arboreal.com.br', 'arboreal.com.br'];
  const CSS = `
:host{--tinta:#16241b;--tinta-2:#34463a;--tinta-3:#5a6d5f;--fundo:#eef1e9;--papel:#f8f8f4;--acento:#8a5a24;--erro:#9b2c1f;--linha:rgba(22,36,27,.12);
  --f-display:"Novecento Wide","Arial Narrow",Arial,sans-serif;--f-body:"Manrope",system-ui,-apple-system,"Segoe UI",sans-serif;
  display:block;color-scheme:light;color:var(--tinta);font:400 16px/1.55 var(--f-body)}
*{box-sizing:border-box}
section{background:rgba(250,252,247,.95);border:1px solid rgba(255,255,255,.72);border-radius:20px;padding:22px;box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 18px 44px -22px rgba(22,52,32,.35)}
@supports ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){section{background:rgba(250,252,247,.74);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35)}}
h2{font:300 clamp(1.25rem,3vw,1.8rem)/1.15 var(--f-display);text-transform:uppercase;text-wrap:balance;overflow-wrap:anywhere;margin:0 0 10px}
p{margin:0 0 12px;max-width:65ch;color:var(--tinta-2);font-variant-numeric:tabular-nums}
svg{display:block;width:100%;max-height:70vh;margin:16px 0;background:var(--papel);box-shadow:0 0 0 1px var(--linha);border-radius:16px}
.chao{fill:#fff;stroke:var(--tinta);stroke-width:3;vector-effect:non-scaling-stroke;cursor:pointer}
.livre{fill:none;stroke:var(--acento);stroke-width:2;stroke-dasharray:6 5;vector-effect:non-scaling-stroke;pointer-events:none}
.peca{fill:var(--acento);fill-opacity:.28;stroke:var(--acento);stroke-width:3;vector-effect:non-scaling-stroke;cursor:grab;touch-action:none}
.peca:active{cursor:grabbing}
.peca:focus-visible{outline:2px solid var(--acento);outline-offset:3px;stroke:var(--tinta);stroke-width:5}
.cota{stroke:var(--tinta);stroke-width:1.5;vector-effect:non-scaling-stroke;pointer-events:none}
text{fill:var(--tinta);font-weight:600;font-variant-numeric:tabular-nums;text-anchor:middle;dominant-baseline:central;pointer-events:none;user-select:none}
.campos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:12px;align-items:end}
label{display:grid;gap:6px;font-size:.88rem;font-weight:600}
input,button,a{font:inherit;color:var(--tinta);min-height:44px;border:1px solid var(--tinta-3)}
input{width:100%;font-size:16px;font-weight:500;font-variant-numeric:tabular-nums;border-radius:12px;padding:8px 14px;background:#fff}
input[aria-invalid=true]{border:2px solid var(--erro)}
#erro{margin:12px 0;padding:8px 12px;border-left:4px solid var(--erro);color:var(--erro);font-weight:600}
.acoes{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
button,a{display:inline-flex;align-items:center;justify-content:center;text-align:center;border-radius:999px;padding:.6em 1.2em;background:rgba(255,255,255,.6);cursor:pointer;font-size:.9rem;font-weight:600;line-height:1.2;text-decoration:none}
.principal{background:var(--tinta);border-color:var(--tinta);color:#f4f6f0}
@media(hover:hover){button:hover,a:hover{background:#fff;border-color:var(--tinta)}.principal:hover{background:var(--tinta-2);border-color:var(--tinta-2)}}
:is(input,button,a):focus-visible{outline:2px solid var(--acento);outline-offset:3px}
.estado{border-left:4px solid var(--tinta);padding:8px 12px}
.estado.alerta{border-left-color:var(--acento);color:var(--tinta);font-weight:600}
@media(max-width:520px){section{padding:16px;border-radius:18px}svg{max-height:60vh;margin:12px 0}.acoes>*{flex:1 1 140px}}
:host(:fullscreen){overflow:auto;background:var(--fundo);padding:max(16px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
[hidden]{display:none!important}`;
  const numero = (v, min, max) => {
    const n = Number(String(v ?? '').trim().replace(',', '.') || NaN);
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const cm = (n) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} cm`;
  const limitar = (v, meia, total) =>
    meia * 2 > total ? total / 2 : Math.min(Math.max(Math.round(v * 2) / 2, meia), total - meia);
  const urlGlb = (v) => {
    try {
      const u = new URL(v);
      const ok = u.protocol === 'https:' && HOSTS.includes(u.hostname) && !u.port && !u.username && !u.password
        && /^\/modelos\/[\w./-]+\.glb$/i.test(u.pathname);
      return ok ? u.origin + u.pathname : null;
    } catch { return null; }
  };
  const el = (tag, props = {}, filhos = []) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos);
    return e;
  };
  const forma = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    definir(e, attrs);
    return e;
  };
  const definir = (e, attrs) => { for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); };

  class ArboPlanta extends HTMLElement {
    static observedAttributes = ['modelo', 'comprimento', 'largura', 'altura', 'glb'];
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this.sala = { largura: 440, comprimento: 330 };
      this.folga = 90;
      this.pos = { x: 220, y: 165 };
      this.giro = 0;
    }
    connectedCallback() {
      if (!this.tela) this.montar();
      this.ler();
    }
    attributeChangedCallback() { if (this.tela && this.isConnected) this.ler(); }
    ler() {
      const id = (this.getAttribute('modelo') || '').trim();
      const comprimento = numero(this.getAttribute('comprimento'), 10, 1000);
      const largura = numero(this.getAttribute('largura'), 10, 1000);
      const altura = numero(this.getAttribute('altura'), 1, 400);
      const valido = /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id) && comprimento && largura && altura;
      this.modelo = valido ? { id, comprimento, largura, altura } : null;
      this.glb = urlGlb(this.getAttribute('glb'));
      this.corpo.hidden = !valido;
      this.falha.hidden = !!valido;
      this.link.hidden = !this.glb;
      if (this.glb) this.link.href = this.glb; else this.link.removeAttribute('href');
      if (valido) this.desenhar();
    }
    montar() {
      const raiz = this.shadowRoot;
      try {
        const folha = new CSSStyleSheet();
        folha.replaceSync(CSS);
        raiz.adoptedStyleSheets = [folha];
      } catch { raiz.append(el('style', { textContent: CSS })); }
      this.tela = forma('svg', { role: 'group', 'aria-label': 'Planta da sala vista de cima' });
      this.chao = forma('rect', { class: 'chao', x: 0, y: 0 });
      this.livre = forma('rect', { class: 'livre' });
      this.peca = forma('rect', { class: 'peca', tabindex: 0, role: 'button' });
      this.cotas = ['esquerda', 'direita', 'acima', 'abaixo'].map((lado) => ({
        lado, linha: forma('line', { class: 'cota' }), texto: forma('text', {}),
      }));
      this.rotuloLargura = forma('text', {});
      this.rotuloComprimento = forma('text', {});
      this.tela.append(this.chao, this.livre, this.peca, ...this.cotas.flatMap((c) => [c.linha, c.texto]),
        this.rotuloLargura, this.rotuloComprimento);
      this.medidas = el('p');
      this.estado = el('p', { className: 'estado' });
      this.estado.setAttribute('role', 'status');
      this.erro = el('p', { id: 'erro', hidden: true });
      this.erro.setAttribute('role', 'alert');
      this.falha = el('p', { hidden: true, textContent: 'Não foi possível montar a planta. Confira as medidas do modelo.' });
      const girar = el('button', { type: 'button', textContent: 'Girar 90°' });
      const centro = el('button', { type: 'button', textContent: 'Centralizar' });
      const baixar = el('button', { type: 'button', className: 'principal', textContent: 'Baixar projeto (JSON)' });
      this.link = el('a', { textContent: 'Baixar modelo 3D (GLB)', download: '', rel: 'noopener' });
      girar.addEventListener('click', () => this.girar());
      centro.addEventListener('click', () => this.mover(this.sala.largura / 2, this.sala.comprimento / 2));
      baixar.addEventListener('click', () => this.exportar());
      this.corpo = el('div', {}, [
        this.medidas,
        el('p', { textContent: 'Arraste a peça ou toque no piso para mudar o lugar. No teclado, use as setas para mover e Enter para girar.' }),
        el('div', { className: 'campos' }, [
          this.campo('Largura da sala (cm)', this.sala.largura, 100, 2000, (n) => { this.sala.largura = n; }),
          this.campo('Comprimento da sala (cm)', this.sala.comprimento, 100, 2000, (n) => { this.sala.comprimento = n; }),
          this.campo('Folga desejada (cm)', this.folga, 0, 300, (n) => { this.folga = n; }),
        ]),
        this.erro, this.tela, this.estado,
        el('div', { className: 'acoes' }, [girar, centro, baixar, this.link]),
        el('p', { textContent: 'Simulação ilustrativa. O cálculo só considera o retângulo livre entre a peça e as paredes. Cadeiras, portas, outros móveis e o caminho da entrega ficam de fora. Confira as medidas no local.' }),
      ]);
      raiz.append(el('section', {}, [el('h2', { textContent: 'Simule na sua sala' }), this.falha, this.corpo]));
      this.ligarPonteiro();
    }
    campo(nome, valor, min, max, aplicar) {
      const entrada = el('input', { type: 'number', inputMode: 'decimal', step: 'any', min, max, value: valor });
      entrada.setAttribute('aria-describedby', 'erro');
      entrada.addEventListener('input', () => {
        const n = numero(entrada.value, min, max);
        entrada.setAttribute('aria-invalid', String(n === null));
        this.erro.hidden = n !== null;
        this.erro.textContent = n === null ? `${nome}: use um valor de ${min} a ${max}. A planta mantém a última medida válida.` : '';
        if (n !== null) { aplicar(n); this.desenhar(); }
      });
      return el('label', {}, [nome, entrada]);
    }
    ligarPonteiro() {
      let pega = null;
      let arrastou = false;
      const ponto = (e) => {
        const m = this.tela.getScreenCTM();
        return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null;
      };
      this.peca.addEventListener('pointerdown', (e) => {
        const p = ponto(e);
        if (!p || !e.isPrimary || e.button !== 0) return;
        pega = { x: p.x - this.pos.x, y: p.y - this.pos.y };
        this.peca.setPointerCapture(e.pointerId);
      });
      this.peca.addEventListener('pointermove', (e) => {
        const p = pega && ponto(e);
        if (p) { arrastou = true; this.mover(p.x - pega.x, p.y - pega.y); }
      });
      const soltar = () => { pega = null; setTimeout(() => { arrastou = false; }, 0); };
      this.peca.addEventListener('pointerup', soltar);
      this.peca.addEventListener('pointercancel', soltar);
      this.chao.addEventListener('click', (e) => {
        const p = !arrastou && ponto(e);
        if (p) this.mover(p.x, p.y);
      });
      this.peca.addEventListener('keydown', (e) => {
        const passo = e.shiftKey ? 1 : 10;
        const d = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
        if (d) this.mover(this.pos.x + d[0], this.pos.y + d[1]);
        else if (e.key === 'Enter' || e.key === ' ') this.girar();
        else return;
        e.preventDefault();
      });
    }
    mover(x, y) { this.pos = { x, y }; this.desenhar(); }
    girar() { this.giro = this.giro ? 0 : 90; this.desenhar(); }
    calcular() {
      const { comprimento, largura } = this.modelo;
      const [w, h] = this.giro ? [largura, comprimento] : [comprimento, largura];
      const { largura: W, comprimento: H } = this.sala;
      this.pos = { x: limitar(this.pos.x, w / 2, W), y: limitar(this.pos.y, h / 2, H) };
      const x = this.pos.x - w / 2;
      const y = this.pos.y - h / 2;
      const folgas = { esquerda: x, direita: W - x - w, acima: y, abaixo: H - y - h };
      const cabe = w <= W && h <= H;
      return { x, y, w, h, W, H, folgas, cabe, suficiente: cabe && Object.values(folgas).every((f) => f >= this.folga) };
    }
    desenhar() {
      if (!this.modelo) return;
      const { x, y, w, h, W, H, folgas, cabe, suficiente } = this.calcular();
      const { id, comprimento, largura, altura } = this.modelo;
      const f = Math.max(W, H) / 22;
      const m = f * 2;
      definir(this.tela, { viewBox: `${-m} ${-m} ${W + 2 * m} ${H + 2 * m}`, 'font-size': f });
      definir(this.chao, { width: W, height: H });
      definir(this.peca, { x, y, width: w, height: h, 'aria-label': `Peça ${id}, ${cm(w)} por ${cm(h)} na planta. Setas movem, Enter gira.` });
      definir(this.livre, { x: x - this.folga, y: y - this.folga, width: w + 2 * this.folga, height: h + 2 * this.folga });
      const { x: cx, y: cy } = this.pos;
      const linhas = { esquerda: [0, cy, x, cy], direita: [x + w, cy, W, cy], acima: [cx, 0, cx, y], abaixo: [cx, y + h, cx, H] };
      for (const { lado, linha, texto } of this.cotas) {
        const [x1, y1, x2, y2] = linhas[lado];
        const deitada = y1 === y2;
        const visivel = folgas[lado] > 0;
        definir(linha, { x1, y1, x2, y2, visibility: visivel ? 'visible' : 'hidden' });
        definir(texto, {
          x: (x1 + x2) / 2 + (deitada ? 0 : f * 2.3), y: (y1 + y2) / 2 - (deitada ? f * 0.8 : 0),
          visibility: folgas[lado] >= f * (deitada ? 3.6 : 1.2) ? 'visible' : 'hidden',
        });
        texto.textContent = cm(folgas[lado]);
      }
      definir(this.rotuloLargura, { x: W / 2, y: -f });
      this.rotuloLargura.textContent = `Largura ${cm(W)}`;
      definir(this.rotuloComprimento, { x: -f, y: H / 2, transform: `rotate(-90 ${-f} ${H / 2})` });
      this.rotuloComprimento.textContent = `Comprimento ${cm(H)}`;
      this.medidas.textContent = `Modelo ${id}: ${cm(comprimento)} de comprimento, ${cm(largura)} de largura e ${cm(altura)} de altura.`;
      const lados = `Esquerda ${cm(folgas.esquerda)}, direita ${cm(folgas.direita)}, acima ${cm(folgas.acima)}, abaixo ${cm(folgas.abaixo)}.`;
      this.estado.classList.toggle('alerta', !suficiente);
      this.estado.textContent = !cabe ? 'Atenção: a peça não cabe na sala nesta posição. Gire a peça ou revise as medidas.'
        : suficiente ? `Folga de ${cm(this.folga)} atendida. ${lados}`
          : `Atenção: há lado com menos de ${cm(this.folga)} de folga. ${lados}`;
      this.dispatchEvent(new CustomEvent('arbo:mudou', { bubbles: true, composed: true, detail: this.projeto() }));
    }
    projeto() {
      if (!this.modelo) return null;
      const { folgas, cabe, suficiente } = this.calcular();
      const { id, comprimento, largura, altura } = this.modelo;
      return {
        formato: 'arbo-planta', versao: 1, unidade: 'cm', simulacao: true,
        modelo_id: id, tipo_vinculo: 'referencia', glb: this.glb,
        sala: { ...this.sala },
        peca: {
          dimensoes: { comprimento, largura, altura }, posicao_centro: { ...this.pos },
          origem: 'canto superior esquerdo da planta', rotacao_graus: this.giro,
        },
        folga: { desejada: this.folga, ...folgas, cabe, suficiente },
        aviso: 'Considera apenas o retângulo livre entre a peça e as paredes.',
      };
    }
    exportar() {
      const dados = this.projeto();
      if (!dados) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
      el('a', { href: url, download: `arbo-planta-${dados.modelo_id}.json` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  }
  customElements.define('arbo-planta', ArboPlanta);
})();
