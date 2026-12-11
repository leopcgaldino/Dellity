/* =========================================================================
   FIREBASE — LOGIN GOOGLE E SAVE NA NUVEM

   1. Crie um projeto em https://console.firebase.google.com
   2. Adicione um app Web e copie o objeto de configuração para cá.
   3. Ative Authentication > Sign-in method > Google.
   4. Crie o Firestore e publique as regras de firestore.rules.
   5. Em Authentication > Settings > Authorized domains, adicione o domínio
      onde o jogo será publicado (ex.: leopcgaldino.github.io).
   6. O login só funciona em HTTPS (ou localhost/127.0.0.1 para testes).

   Enquanto os campos estiverem vazios, o jogo continua funcionando como
   convidado e o botão de login mostra o aviso de configuração.
   ========================================================================= */
window.FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
