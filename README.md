# Arbo Arch Studio

[Exemplo no site](https://www.arboreal.com.br/modelos/sala/) · [Catálogo e SDK](https://github.com/lmchenrique/arbo-arch-connect) · [Biblioteca](https://github.com/lmchenrique/arbo-modelos-3d)

Abra [Sala-de-jantar.html](Sala-de-jantar.html) no navegador. A prévia portátil reúne o código, o GLB da mesa e as licenças em um arquivo. Funciona sem rede. Arraste o tampo na planta ou use as setas com a planta em foco. Use R para girar. A vista 3D permite orbitar e aproximar a câmera. O botão Exportar oferece SVG cotado, PNG e JSON.

![Prévia da sala fictícia com planta e vista do modelo](exemplos/previa.jpg)

A sala é fictícia. A mesa é a referência ArboREAL [mj-240](https://www.arboreal.com.br/pecas/mesas-de-jantar), com 240 × 100 × 76 cm. As seis cadeiras são volumes ilustrativos. Não há SKU associado no exemplo. O valor fica a consultar.

| Mesa centralizada na sala de 440 × 330 cm | Esquerda e direita | Acima e abaixo | Folga solicitada de 95 cm |
| --- | ---: | ---: | --- |
| 0° | 100 cm | 115 cm | Atende |
| 90° | 170 cm | 45 cm | Insuficiente |

A 0°, sobram 79 cm entre a projeção das cadeiras recolhidas e a parede mais próxima. No controle de cadeiras, use −8 cm para ver as interferências de C1, C3, C4 e C6 com a base. O pendente fica 94 cm acima do tampo. A porta abre 90° para dentro. A entrega continua pendente de medição.

## Arquivos e escopo


| Caminho relativo à pasta maquete | Função |
| --- | --- |
| [ambiente.exemplo.json](ambiente.exemplo.json) | Documento único de ambiente, versão 1 |
| [adaptador.mjs](adaptador.mjs) | Validação, transações, histórico, transformação do GLB, câmera e destino para SKU |
| [geometria.mjs](geometria.mjs) | Projeção, circulação, porta, apoios, cadeiras, entrega e luz |
| [catalogo.mjs](catalogo.mjs) | Leitura dos dois formatos de modelos, ofertas separadas e orçamento indicativo |
| [ponte.mjs](ponte.mjs) | Entrada do evento ou JSON do componente `<arbo-planta>` |
| [aplicacao.mjs](aplicacao.mjs), [planta.mjs](planta.mjs), [cena.mjs](cena.mjs) | Prévia dedicada à sala de exemplo, com uma mesa |
| [exemplos/planta.svg](exemplos/planta.svg), [exemplos/render.png](exemplos/render.png), [exemplos/ambiente.json](exemplos/ambiente.json) | Exportações verificadas da posição inicial |
| [servidor.mjs](servidor.mjs), [portatil.mjs](portatil.mjs) | Servidor de desenvolvimento local e gerador do HTML portátil |

O manifesto e o modelo vêm de `../arbo-modelos-3d/manifest.json` e `../arbo-modelos-3d/models/mj-240.glb`. O campo `arquivo` local é relativo à raiz do acervo. Somente a prévia usa Three.js. A lógica de posicionamento funciona em módulos ES sem bibliotecas externas. Para uma instalação independente, mantenha a estrutura de diretórios ou adapte o carregador. Preserve o crédito da ArboREAL, o ID e a origem nos derivados conforme [RIGHTS.md](../arbo-modelos-3d/RIGHTS.md).

## Contrato de posicionamento

O polígono em centímetros usa pares `[x,z]`. X cresce para a direita e Z para baixo na planta. No exemplo, a origem é o canto superior esquerdo. A altura cresce em Y. A rotação positiva é horária em planta. Para Three.js, o adaptador converte cm em m, usa o piso em Y = 0 e inverte o sinal da rotação em radianos ao redor de Y. O grupo raiz deve estar em escala 1 e sob um pai sem transformação. O ponto guardado em `posicao_cm` é o centro da caixa que envolve a borda mais larga do tampo. Quando o arquivo tem pivô fora desse centro, a diferença local é girada e descontada antes de posicionar o GLB.

`projecao_cm` e `apoios_cm` estão no sistema local da peça. O teste confere os extremos da prancha e os apoios com os vértices do GLB. Sem projeção explícita, o adaptador usa as dimensões máximas da referência e assume o pivô central. Os apoios da mesa têm centro em X = ±76,32 cm e projeção de 11,6 × 69 cm. Os valores dos outros móveis precisam de conferência individual.

```js
import {criarAdaptador, posicionar} from './adaptador.mjs'
import {aplicarPlanta} from './ponte.mjs'

const app = criarAdaptador(documento, {
  salvar: json => localStorage.setItem('meu-estudo', json),
  aoMudar: estado => {
    posicionar(grupoDaMesa, estado.cena[0])
    atualizarPaineis(estado.itens, estado.verificacoes, estado.orcamento)
  }
})
const opcoes = app.opcoes('mesa-1')
app.centralizar('mesa-1', 0)
app.alterar('mesa-1', {posicao_cm: [230, 165], rotacao_graus: 90})
app.desfazer()
planta.addEventListener('arbo:mudou', e => aplicarPlanta(app, 'mesa-1', e.detail))
```

O código acima ilustra o encaixe no aplicativo hospedeiro. Ele fornece o documento, o grupo 3D, o elemento da planta e a função de atualização da interface. `app.ler()` devolve uma cópia do estado atual. `app.alterar(id, campos, true)` emite uma prévia de arraste. Ao soltar, omita o terceiro argumento para registrar uma única edição. O histórico mantém até 50 estados em memória. `app.exportar()` serializa o documento e `app.importar(json)` valida e permite desfazer. Na prévia, a posição, a rotação, a folga e o recuo são retomados pela chave local `arbo-arch:maquete:mj-240:v1`. O armazenamento de arquivos locais depende do navegador. Guarde o JSON para transportar o estudo.

O componente da cópia de trabalho usa X e Y no plano. A ponte interpreta `sala.largura` em X e `sala.comprimento` em Z. Mantém a folga escolhida na origem, cujo padrão é 90 cm. O exemplo aqui usa 95 cm. `aplicarPlanta` preserva as aberturas, o SKU e a câmera quando a sala e o modelo coincidem. Se a sala mudou, use `dePlanta(dados, lerModelos(catalogo), peDireitoCm)` para obter um novo candidato e rever os vãos antes de substituir um projeto. A prévia emite `arbo:ambiente` com o estado derivado. Somente `estado.documento` deve ser persistido.

## Catálogos e showroom

A função `lerModelos` recebe o manifesto do acervo ou o JSON da rota `/modelos/catalogo.json`. O adaptador não faz requisições por conta própria. A aplicação hospedeira injeta a leitura de `/catalogo-ia/catalogo.json` via `app.consultar(feed)`, escolhe um SKU explicitamente com `app.escolher(id, sku)` e chama `app.consultar(null)` se a consulta falhar. Um arquivo inválido limpa os valores e gera um erro. As URLs de referência estão em `fontes`.

- Preços e disponibilidade ficam no orçamento derivado. A soma considera somente ofertas em estoque, em BRL, com vínculo, data de geração e preço positivo. A estimativa não inclui frete. Um item pendente mantém o total em `null`, mesmo quando há subtotal.
- Uma referência vinculada pode ter medidas diferentes da peça física. O campo `conferir_medidas` sinaliza a divergência. A geometria permanece com as dimensões do bloco. Uma peça ausente ou indisponível gera `substituir` e pede outra escolha. Nenhuma troca automática. Para fechar uma oferta, atualizar o catálogo e confirmar preço, condições e estoque na ficha.
- `abrirDoShowroom(camera, sku, 'ficha', window.open.bind(window))` preserva uma cópia da posição, do ponto e dos ângulos e abre `/loja/{sku}` em outra aba. O destino `'editor'` usa `/3D?peca={sku}`. Executar no gesto do visitante, somente com SKU confirmado. O exemplo guarda uma câmera ilustrativa do primeiro salão, independente da câmera orbital da sala. O teste usou uma função de abertura simulada. O código não foi instalado em `/visita-loja/` nem em `/3D`.

## O que os cálculos cobrem

- O núcleo trata múltiplas instâncias e polígonos simples sem furos. Cada obstáculo tem `id` e `poligono_cm`. Para os dois testes centrais, usa-se o meio da caixa externa da sala. Em uma sala côncava, esse ponto pode ser inadequado. A rotina não busca a melhor posição possível.
- `lados_cm` mostra as distâncias à caixa externa na ordem esquerda, direita, acima, abaixo. `folga_minima_cm` considera o contorno efetivo, os obstáculos e outras peças. `cabe` avalia o retângulo máximo com a folga pedida e o pé-direito. O toque em obstáculos conta como interferência. Paredes em ângulo e bordas orgânicas podem ter mais espaço local. A demonstração visual foi desenhada especificamente para esta sala e esta mesa.
- Cadeiras e bases têm projeções retangulares simplificadas. Os apoios usam a envoltória máxima. A checagem de altura usa o assento e a face inferior do tampo. Não simula pernas, braços, ergonomia nem ocupantes. Um campo `base_verificada` falso indica falta de projeções ou de cadeiras. A porta considera a varredura no piso por setor circular aproximado por tangentes a cada 2° ou menos. Janelas de correr são informativas. A iluminação mostra alinhamento, altura e desvio do eixo, sem cálculo fotométrico.
- A entrega é independente. `entrega.volume_cm` pode receber comprimento, largura e altura do volume embalado na orientação de passagem. Um trecho usa `porta_id` para o vão nominal ou `largura_cm`, `altura_cm` e, se necessário, `profundidade_cm` para medidas úteis. Saldo negativo sinaliza impedimento naquela posição. Saldo positivo não aprova o percurso. Curvas, ferragens, escadas, elevador, manobras e desmontagem exigem conferência no local.
- No Blender use GLB ou BLEND. OBJ ou STL servem ao estudo de geometria no Claude 3D Builds. O acervo indica GLB e OBJ em metros com Y vertical, STL em milímetros com Z vertical. DXF contém vistas de referência e não serve para corte.

## Reprodução e evidências locais

A prévia portátil dispensa instalação. Para desenvolver e repetir os testes, use Node 20 ou mais recente, Chrome instalado e os arquivos irmãos da pesquisa. Esta execução usou Node 26.13.1. Dependências fixadas em package-lock.json. Os comandos são executados dentro de `maquete/`.

```sh
git clone https://github.com/lmchenrique/arbo-modelos-3d.git ../arbo-modelos-3d
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run test:browser
npm run portatil
npm start
```

O servidor local escuta em [127.0.0.1:8786](http://127.0.0.1:8786/). O teste cria e encerra seu próprio servidor de loopback. A rotina de navegador recompila o HTML e substitui apenas as demonstrações em `exemplos/`. Os testes de integração leem `../teste/public/modelos/catalogo.json`, `../teste/public/catalogo-ia/catalogo.json`, `../teste/public/modelos/planta.js`, `../teste/public/modelos/mj-240/index.html` e o acervo irmão. O manifesto é a origem dos arquivos. A lista de verificação fica em `../arbo-modelos-3d/SHA256SUMS`.


## Reutilização

A ArboREAL autoriza o uso e a adaptação deste exemplo de integração com o catálogo, inclusive para projetos comerciais, com crédito à ArboREAL. Os modelos seguem as [condições de uso do acervo](https://github.com/lmchenrique/arbo-modelos-3d/blob/main/RIGHTS.md). As dependências mantêm as respectivas licenças.

## Estudo de duas peças em estoque

[Compor um ambiente](https://www.arboreal.com.br/modelos/composicao/) consulta o estoque e as referências ao abrir ou pesquisar. Requer internet e o servidor da ArboREAL. Para gerar a página, execute `npm ci`, `npm test` e `node composicao/empacotar.mjs dist/modelos/composicao`. Publique o conteúdo da pasta na rota acima com os dois catálogos na mesma origem. O pacote inclui o Three.js e a licença. Gere um ZIP para implantação com `python3 composicao/distribuir.py composicao.zip`.

O orçamento no Brasil e a cotação internacional recebem a dupla escolhida e o estudo no fragmento da URL. A página de destino confere as referências e as medidas. O cliente escolhe se anexa a planta à mensagem. O teto de gasto fica fora do link.

A página principal e dez versões internacionais compartilham módulos JS e CSS com nomes derivados do conteúdo. Por exemplo, [japonês](https://www.arboreal.com.br/modelos/composicao/ja/) e [inglês](https://www.arboreal.com.br/modelos/composicao/en/). Cada versão inclui as instruções e os parâmetros no HTML. O seletor preserva a busca na mesma aba com uma passagem temporária pelo sessionStorage, válida por 30 segundos e removida na leitura. O link copiado contém os códigos e as dimensões, sem orçamento. A prévia de cotação abre no idioma escolhido. O link do bloco abre a ficha 3D no mesmo idioma quando o catálogo confirma a versão. As páginas compartilham os arquivos originais.

A função pura `buscar` em [motor.mjs](composicao/motor.mjs) recebe os dois catálogos e uma consulta. Use `{ambiente:'jantar',w:520,h:460,g:80,c:30,teto:1800000,estilo:'combinado'}` para uma área de 520 por 460 cm, folga de 80 cm e mais 30 cm de reserva para cadeiras por lado, com R$ 18 mil para os dois móveis. Neste módulo o teto vem em centavos. O [assistente MCP](https://github.com/lmchenrique/arbo-arch-connect/blob/main/docs/mcp.md) recebe reais.

O arquivo JSON da cena traz centros dos contornos em cm, a partir do canto superior esquerdo, com rotação horária. Para posicionar no Three.js, centralize a caixa do GLB em X e Z, apoie a menor coordenada Y no piso e gire em torno do eixo Y pelo negativo do ângulo em radianos. Divida as coordenadas por 100 para obter metros. Use as dimensões reais da peça para conferência. Os blocos são referências para visualização, sem autorização para fabricação.

### Abrir a composição no Blender

1. Na [página de composição](https://www.arboreal.com.br/modelos/composicao/), escolha o par e baixe a cena JSON.
2. Salve os dois GLBs oficiais numa pasta chamada `blocos`, mantendo os nomes, por exemplo `mj-300.glb` e `ap-180.glb`. Também é possível apontar para a raiz da [biblioteca de modelos](https://github.com/lmchenrique/arbo-modelos-3d).
3. Execute a partir da pasta deste projeto com o Blender no PATH. Escolha um nome de saída ainda não utilizado.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  --python composicao/blender.py -- projeto-arboreal.json blocos sala.blend
```

O [importador](composicao/blender.py) executa em uma cena nova, sem acesso à internet. Lê a versão 1 do JSON exportado pelo navegador. Confira a origem dos arquivos antes de importá-los. O comando não substitui uma cena existente. Testado com Blender 5.3.1. Para enquadrar o conjunto, use Home na vista 3D.

O piso é um plano em metros. O centro em centímetros (x, z) da planta vira (x/100, −z/100, 0) no Blender, com rotação negativa no eixo Z. Cada grupo mantém o SKU, endereço da peça e dimensões reais em suas propriedades. A geometria preserva as dimensões da referência. A cena não recalcula estoque, orçamento ou passagem. Reabra a prévia indicada em `fonte` no JSON para consultar a disponibilidade. Dê crédito à ArboREAL e consulte os [termos dos modelos](https://github.com/lmchenrique/arbo-modelos-3d/blob/main/RIGHTS.md).

### Entrar pelo tipo de ambiente

Use [jantar](https://www.arboreal.com.br/modelos/composicao/#ambiente=jantar), [estar](https://www.arboreal.com.br/modelos/composicao/#ambiente=estar) ou [hall](https://www.arboreal.com.br/modelos/composicao/#ambiente=hall) para iniciar uma pesquisa no estoque atual. Esses links definem o ambiente. O visitante pode ajustar as medidas e o orçamento de exemplo. Para compartilhar o par escolhido, use o link de projeto gerado pelo simulador.

### Desenhar uma sala e posicionar aberturas

Na composição em português, arraste uma alça ou desenhe o perímetro em um único gesto. Feche o traço e confira as duas dimensões em centímetros. A escala vem dos campos, não da tela. O editor admite um perímetro simples com até vinte paredes ortogonais e doze aberturas. As posições seguem a ordem das paredes na tela. O desenho fica no navegador até a pessoa compartilhar o link ou exportar o projeto.

A busca tenta encaixar as duas peças na mesma área retangular livre. Para uma porta abrindo para dentro, reserva o quadrado que contém o arco. A rota verde é um trajeto possível com as portas abertas. O cálculo usa a folga solicitada, desconta a reserva das cadeiras e informa se uma abertura é mais estreita que a folga desejada. Janelas são marcações sem peitoril informado. Confira interferências em altura e giros externos no local. Algumas disposições que aproveitariam dois braços de uma sala em L ficam fora da busca.

Os links anteriores continuam válidos. A extensão opcional depois de `,s,` contém os vértices e aberturas. O JSON inclui `sala_cm` e `rotas_cm`. O visualizador do navegador desenha o contorno. O script de importação para Blender continua posicionando apenas as peças. Rode `npm test` e `python3 composicao/distribuir.py /tmp/composicao.zip` para testar e gerar um pacote.
