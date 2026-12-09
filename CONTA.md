# Ligar o login (Google e e-mail)

O jogo roda em página estática, então as contas usam o Firebase (plano gratuito). Sem isto, tudo continua salvo só no aparelho.

1. Em console.firebase.google.com crie um projeto e adicione um app **Web** (ícone `</>`). Copie o objeto `firebaseConfig`.
2. **Authentication > Método de login**: ative **Google** e **E-mail/senha**.
3. **Authentication > Configurações > Domínios autorizados**: adicione o endereço do site no GitHub Pages (`usuario.github.io`).
4. **Firestore Database**: crie o banco e, em Regras, use:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{db}/documents {
       match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
     }
   }
   ```
5. Em `src/conta.js`, troque `const FIREBASE = null;` pelo `firebaseConfig` copiado. Depois `node test.js`, `python3 build.py` e commit com `docs/`.

Fica sincronizado: decks salvos, capas, herói da tela inicial, nome e deck atual. A chave da configuração pode ficar pública; quem protege os dados são as regras acima.

## Proteger a chave (alerta "chave do Google exposta" do GitHub)

A `apiKey` do Firebase vai no código do site de propósito: o navegador precisa dela para fazer login. Ela não dá acesso a nada sozinha; o que protege os dados são as regras do Firestore (acima) e as restrições da chave. Para fechar o alerta com segurança:

1. Em console.cloud.google.com, projeto **almas-impuras-tcg** > **APIs e serviços > Credenciais**, abra a chave "Browser key (auto created by Firebase)".
2. **Restrições de API**: marque "Restringir chave" e deixe só: Identity Toolkit API, Token Service API, Cloud Firestore API e Firebase Installations API. Salve.
3. (Opcional) **Restrições de aplicativo > Referenciadores HTTP**: `https://almasimpurasofc.github.io/*`, `https://localhost/*` (aplicativo Android) e `app://jogo/*` (aplicativo Windows). Depois de salvar, teste o login no site e nos dois aplicativos; se algum parar de entrar, volte esta parte para "Nenhuma".
4. Confira em **Firestore > Regras** que estão iguais às do passo 4 (cada jogador só lê e grava o próprio documento).
5. No GitHub, abra o alerta (Security > Secret scanning) e feche como **"False positive"** ou **"Won't fix"**, explicando que é a chave web pública do Firebase, restrita por API e protegida pelas regras.
