# Almas Impuras

TCG jogado no navegador: no mesmo aparelho ou online, entre dois aparelhos, por código de sala.

## Como jogar online
1. Os dois abrem o endereço do jogo (GitHub Pages).
2. Um toca em **Criar sala** e envia o link ou o código.
3. O outro abre o link, ou digita o código e toca em **Entrar na sala**.

Quem cria a sala guarda a partida: se a página dele fechar, ele volta por **Voltar à sala**.

## Aplicativos (Android e Windows)
A cada atualização do `main`, o GitHub monta o jogo como aplicativo e publica em **Releases**:
- `Almas-Impuras.apk` (Android): baixe no celular e instale (permita "apps desconhecidos").
- `Almas-Impuras-Setup.exe` (Windows, instalador) e `Almas-Impuras-Portatil.exe` (sem instalar).

O app avisa ao abrir quando há versão nova. A versão (hoje **Alpha 0.1.0**) fica no `build.py`.

## Publicação
GitHub: Settings > Pages > *Deploy from a branch* > `main` / `/docs`.

## Onde mexer
| Arquivo | Conteúdo |
|---|---|
| `src/engine.js` | regras e cartas |
| `src/ui.js`, `src/style.css` | telas |
| `src/net.js` | conexão online |
| `src/fx.js` | sons, música e animações |
| `assets/sfx/`, `docs/audio/` | efeitos e músicas |
| `assets/cartas/<id>.jpg` | imagem de cada carta |

Depois de alterar: `python3 assets.py` (só se mudou imagem), `node test.js`, `python3 build.py`, e envie para o GitHub (incluindo `docs/`).

## Créditos de áudio
- Menu: "Dark Fantasy Main Menu Theme", Zac Ivand.
- Partida: "The Long Duel", Cindermoor.
- Efeitos: pacote de sons do Cockatrice.
