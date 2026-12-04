# Almas Impuras

TCG do dono do repositório, inspirado em Legends of Runeterra. Responder em português.

## Fluxo de atualização
1. Alterar `src/` ou `assets/`.
2. Se mudou imagem: `python3 assets.py` (usa Pillow).
3. `node test.js`, depois `python3 build.py`.
4. Commit incluindo `docs/` (o GitHub Pages publica `main` / `/docs`).

`node simular.js` roda partidas entre jogadores automáticos simples (ritmo; só indício).
Ao mudar o formato do estado da partida, subir `v` em `createGame` e as checagens em `src/ui.js`.

Carta que cita, cria ou se transforma em outra: incluir em `RELATED` (`src/ui.js`) para aparecer ao deslizar na carta ampliada.

Sons, música e animações ficam em `src/fx.js` (campeão novo: incluir em `LEVEL`). Efeitos em `assets/sfx/*.mp3` (o build embute); músicas em `docs/audio/` (`menu.mp3`, `partida.mp3`).

## Regras definidas pelo dono
- 20 Pontos de Alma; baralho de 30; mão inicial 4 com uma troca; mana até 9, até 3 reservada para magias.
- Ficha de ataque alterna; ações alternadas com resposta; até 5 unidades por lado.
- Tipos: campeão, criatura, magia, equipamento. Velocidades de magia como no LoR.
- Até 3 cópias, até 6 campeões; mão máxima 9; comprar com baralho vazio é derrota.
- Cartas criadas por efeito e campeão de nível 2 não entram na montagem do baralho.
- Cópia de campeão em mãos vira a magia dele enquanto há um em campo.
- Barreira: vida temporária, não soma, vale a maior. Fúria: +1/+1 abaixo de metade da vida.
- Temporal: recupera a vida no início do turno. Poções somem ao usar; outros equipamentos persistem.
- Elementos: Ar, Fogo, Terra, Água, Eletricidade, Trevas, Criação, Maldição de Mana (sem elemento); cartas também usam Luz e Neutro.

## Ainda não implementado
- Equipamento permanente (só existe o consumível).
- Subida de nível e magia de campeão estão fixas no Baldric.
- Segundo baralho (ofensivo): o dono vai enviar as cartas; depois, escolha de baralho e simulação contra o de controle.

## Interpretações a confirmar com o dono
Estão na tela "Regras" do jogo, seção "Como o jogo interpreta as cartas".
