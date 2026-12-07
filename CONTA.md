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
