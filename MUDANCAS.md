# Registro de mudanças (para as duas contas do Claude)

O dono usa duas contas do Claude neste projeto (TCG e APP). Toda mudança feita
no TCG ou no APP é anotada aqui, a mais nova no topo, para a outra conta saber
o que mudou sem ler o histórico inteiro do git.

O APP (`almasimpurasofc/Almas-Impuras-APP`) tem um arquivo `MUDANCAS.md` igual.
A mudança vai para o arquivo do repositório que foi alterado. Se mexer nos dois, anote nos dois.

## Como anotar
- Data (AAAA-MM-DD), conta/sessão e branch.
- O que mudou e por quê, em poucas linhas, com os arquivos principais.
- O que ficou pendente ou a confirmar com o dono.
- Ao começar, leia as entradas desde a sua última anotação.

---

## 2026-12-12 · Claude (conta Pro) · direto no `main` · revisão 5
- `src/conta.js`: a gravação na nuvem agora usa `{merge:true}`. O APP da Ficha (0.2.0) usa a mesma conta Firebase e guarda o campo `ficha`
  no mesmo documento `users/{uid}`; sem o merge, cada salvamento do TCG apagava as fichas da nuvem.
- `REVISAO` 4 → 5 no `build.py` (os apps instalados oferecem a atualização). `node test.js` ok (87 testes, 2000 partidas).

## 2026-12-12 · Claude (conta Pro) · branch `claude/fervent-maxwell-m8e15q`
- Criado este arquivo e a seção "Registro entre contas" no `CLAUDE.md`.
- Nenhuma mudança no jogo. Li o `CLAUDE.md`, o motor (`src/engine.js`), as cartas e as telas
  (início, Jogar › Bot, mesa) para me situar. Versão atual: Alpha 0.1.8, revisão 4.
