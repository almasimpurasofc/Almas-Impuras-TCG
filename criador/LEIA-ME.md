# Forja de Cartas — Card Creator do Almas Impuras TCG

Editor de cartas próprio, separado do jogo. O site fica em `docs/criador/` e sai no GitHub Pages junto com o jogo:
**https://almasimpurasofc.github.io/Almas-Impuras-TCG/criador/**

Não usa servidor nem dependências: HTML, CSS e JavaScript puros, com Canvas 2D (mais leve que o Fabric.js para o que precisamos).
As cartas ficam no navegador (IndexedDB), com as artes na resolução original.

## Criar uma carta
1. **Informações**: tipo, elemento e região (a moldura certa entra sozinha); nome, mana, ataque, vida.
2. **Arte**: arraste a imagem (ou toque para escolher). Arraste na carta para posicionar; roda do mouse = tamanho.
3. Palavras-chave (toque para adicionar), habilidades, requisitos de evolução (campeões), frase e créditos.
4. **Exportação**: PNG/WebP (1500 × 2100 ou 3000 × 4200), JSON do projeto, dados para o jogo, Card Conjurer.

Tudo é salvo sozinho na **Biblioteca** (pesquisa, filtros, duplicar, excluir, exportar várias de uma vez em ZIP).

## Modos
- **Simples**: só escolher, preencher e exportar. Arrastar na carta move a arte.
- **Avançado**: aba Camadas (reordenar arrastando, ocultar, travar, duplicar, excluir, renomear, grupos), posição e tamanho de
  cada texto (arrastar na carta, alça no canto, ou números), fontes, cores, contorno, sombra, espaçamentos. Alt + arrastar move o grupo.
  Trocar de modo não perde nada. Desfazer/refazer: Ctrl+Z / Ctrl+Shift+Z.

## Campeões
"Criar forma evoluída" copia nome, números e palavras-chave; cada forma tem arte, números e habilidades próprios; tipo, elemento e
região são comuns. Botão ⇄ compara as duas. "Criar magia do campeão" cria a magia já vinculada (e o vínculo vai nos dados).

## Magias
Começam sem espada (ataque) e escudo (vida), na moldura de magia (caixa de texto maior). "Mostrar ataque e vida" liga os dois
em qualquer carta (a magia passa para a moldura normal).

## Textos
Códigos do Card Conjurer: `{bold}…{/bold}` (destaque vermelho, como palavra-chave), `{i}…{/i}`, `{2}` (número: "Barreira{2}" sai
"Barreira 2"), `{fontcolor#hex}`, `{fontsize+N}`, `{center}`/`{left}`/`{right}`, `{line}`, `{lns}`, `{year}`. Próprios: `{mana}`,
`{elemento:Fogo}`, `{regiao:Panko}`, `{kw}…{/kw}`. Os textos encolhem até caber; se nem no mínimo couber, aparece um aviso.

## Card Conjurer
- **Importar** (.json salvo pelo Card Conjurer): nome, custo (`{6}`), tipo, regras (palavras-chave, Subir de Nível, frase), ataque,
  vida, elemento e região (barras laterais do Angular), créditos e a arte com o mesmo enquadramento. A moldura do Card Conjurer vira
  a do Almas Impuras do mesmo elemento; o arquivo original fica guardado dentro do projeto.
- **Exportar em camadas**: arquivo no formato do Angular (o template das cartas atuais), com textos e arte editáveis. Se a carta veio
  do Card Conjurer, o original é atualizado (preserva tudo o que não existe aqui).
- **Exportar como imagem**: a carta inteira, como desenhada aqui, numa camada de imagem.
- Testado: importar o "Rüdiguer Beenfrost.json", exportar e importar de novo (campos iguais). Não foi possível abrir no site do
  Card Conjurer daqui (sem acesso a cardconjurer.com); o formato segue exatamente o do arquivo de exemplo.
- Incompatibilidades: as fontes Quango/Amanda/Palatino não existem aqui (usam Marcellus/Montserrat); as molduras do Angular não são
  usadas na pré-visualização; camadas extras do Card Conjurer só voltam na exportação. Templates .cct são só lidos (mostram o conteúdo).

## Molduras
Saem do desenho original (`molduras/molde.html`), por elemento, nas versões criatura, campeão e magia, mais as peças soltas
(espada, escudo, aro do brasão) e os brasões das regiões. Para refazer (ex.: depois de mudar o molde):

    python3 criador/gerar_molduras.py      # precisa de Node + Playwright e de Pillow; grava docs/criador/molduras/

São geradas em 2× (3000 × 4200) e convertidas para WebP. `molduras.json` diz onde fica cada peça solta.

## Arquivos
- `docs/criador/index.html`, `css/forja.css`
- `js/dados.js` (tipos, elementos, regiões, palavras-chave, layout e estilos padrão), `js/texto.js` (texto rico),
  `js/render.js` (modelo da carta e desenho), `js/editor.js` (interface), `js/armazem.js` (IndexedDB), `js/conjurer.js`,
  `js/zip.js`; `js/runas.js` e `js/icones.js` são cópias de `src/` (runas e brasões do jogo).
- `criador/gerar_molduras.js` + `.py` (geração das molduras).

## Testar localmente
    cd docs && python3 -m http.server 8766    # abrir http://localhost:8766/criador/
