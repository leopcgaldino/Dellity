(() => {
  'use strict';

  /* =========================================================================
     CONTA — LOGIN GOOGLE E SAVE NA NUVEM
     - Convidado: o jogo continua usando o save local, sem depender de rede.
     - Login opcional: Firebase Auth + Firestore (compat SDK, carregado sob demanda).
     - Migração: o save local é enviado no primeiro login se a conta ainda não
       tiver um save na nuvem.
     - Exportar/importar JSON: ponte para levar o save antigo de file:// para o
       site publicado (origens diferentes não compartilham localStorage).
     ========================================================================= */

  const SAVE_KEY = window.CASTELO_SAVE_KEY || 'castelo_sombrio_save_v3';
  const LAST_UID_KEY = 'castelo_sombrio_last_uid';
  const IMPORT_KEY = 'castelo_sombrio_import_pending';
  const SDK = '10.12.2';
  // Versão fixa + SRI (sha384): se o CDN devolver outro conteúdo, o navegador
  // recusa o script em vez de executar código não verificado.
  const SDK_FILES = [
    {
      url: `https://www.gstatic.com/firebasejs/${SDK}/firebase-app-compat.js`,
      integrity: 'sha384-AQ3POAMqIhwS81FrUH95ekxqBZHeP5tG2JfEL3+7GuTtfRLWnrRh32UxwzM+//A9'
    },
    {
      url: `https://www.gstatic.com/firebasejs/${SDK}/firebase-auth-compat.js`,
      integrity: 'sha384-TnlRYaR4JYz/lpaGuaiU61PjNberSA4vjLjtF+oRC/IkohkJqnWxw5EmDSOt1vA1'
    },
    {
      url: `https://www.gstatic.com/firebasejs/${SDK}/firebase-firestore-compat.js`,
      integrity: 'sha384-qn4Jh88HhJA8dplNQyGjOh9OGI4izVhrfj/qIFgaKcdgOE06pXqIKGlsCILZcLAC'
    }
  ];

  const state = {
    user: null,
    fbAuth: null,
    fbDb: null,
    fbReady: false,
    fbLoading: null,
    fbInitPromise: null,
    loginBusy: false,
    syncTimer: 0,
    syncAttempts: 0,
    pendingSave: null,
    reconciling: null,
    reloading: false,
    statusText: 'Progresso salvo apenas neste dispositivo.',
    statusTone: '',
    focusBefore: null
  };

  const els = {
    chip: document.getElementById('account-chip'),
    chipAvatar: document.getElementById('account-chip-avatar'),
    chipName: document.getElementById('account-chip-name'),
    chipStatus: document.getElementById('account-chip-status'),
    sheet: document.getElementById('account-sheet'),
    close: document.getElementById('account-close'),
    profileAvatar: document.getElementById('account-profile-avatar'),
    profileName: document.getElementById('account-profile-name'),
    profileMail: document.getElementById('account-profile-mail'),
    desc: document.getElementById('account-desc'),
    sync: document.getElementById('account-sync'),
    login: document.getElementById('account-login'),
    logout: document.getElementById('account-logout'),
    exportBtn: document.getElementById('account-export'),
    importBtn: document.getElementById('account-import-btn'),
    importInput: document.getElementById('account-import'),
    foot: document.getElementById('account-foot')
  };

  if (!els.chip || !els.sheet) return;

  function config() { return window.FIREBASE_CONFIG || {}; }
  function isConfigured() {
    const c = config();
    return ['apiKey', 'authDomain', 'projectId', 'appId'].every((k) => typeof c[k] === 'string' && c[k].trim());
  }
  function secureHost() {
    return location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  }
  function initials(name, email) {
    const value = String(name || email || '').trim();
    if (!value) return '?';
    const parts = value.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[1][0] : '')).toUpperCase() || '?';
  }
  function guestAvatar() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-user"/></svg>';
  }
  function setAvatar(el, user) {
    if (!el) return;
    el.classList.remove('has-photo');
    el.style.backgroundImage = '';
    el.innerHTML = '';
    if (!user) { el.innerHTML = guestAvatar(); return; }
    if (user.photoURL) {
      el.classList.add('has-photo');
      el.style.backgroundImage = `url("${String(user.photoURL).replace(/"/g, '')}")`;
      return;
    }
    el.textContent = initials(user.displayName, user.email);
  }
  function setStatus(text, tone = '') {
    state.statusText = text;
    state.statusTone = tone;
    if (els.sync) {
      els.sync.textContent = text;
      els.sync.className = 'account-sync' + (tone ? ' ' + tone : '');
    }
    if (state.user && els.chipStatus) els.chipStatus.textContent = text;
  }
  function refreshUI() {
    const user = state.user;
    const configured = isConfigured();
    const secure = secureHost();
    els.chip.classList.toggle('online', !!user);
    els.chip.classList.toggle('guest', !user);
    setAvatar(els.chipAvatar, user);
    setAvatar(els.profileAvatar, user);
    if (user) {
      const name = user.displayName || (user.email ? user.email.split('@')[0] : 'Jogador');
      els.chipName.textContent = name;
      els.chipStatus.textContent = state.statusText || 'Conectado';
      els.profileName.textContent = name;
      els.profileMail.textContent = user.email || 'Conta Google conectada';
      els.desc.textContent = 'Sua jornada está vinculada à conta Google e é sincronizada entre aparelhos.';
      els.login.classList.add('hidden');
      els.logout.classList.remove('hidden');
      els.foot.classList.remove('warn');
      els.foot.textContent = 'Os dados da conta ficam salvos na nuvem. Ao sair, o save local é limpo.';
    } else {
      els.chipName.textContent = 'CONVIDADO';
      els.chipStatus.textContent = configured ? 'ENTRAR COM GOOGLE' : 'LOGIN NÃO CONFIGURADO';
      els.profileName.textContent = 'Convidado';
      els.profileMail.textContent = 'Sem conta conectada';
      els.desc.textContent = 'Entre com Google para salvar a jornada na nuvem e continuar em outro aparelho.';
      els.login.classList.remove('hidden');
      els.logout.classList.add('hidden');
      if (!configured) {
        els.foot.classList.add('warn');
        els.foot.textContent = 'Login Google ainda não configurado. Preencha firebase-config.js para ativar.';
      } else if (!secure) {
        els.foot.classList.add('warn');
        els.foot.textContent = 'O login precisa de HTTPS. Use EXPORTAR SAVE e importe no site publicado.';
      } else {
        els.foot.classList.remove('warn');
        els.foot.textContent = 'O login é opcional. Jogar como convidado mantém o progresso neste dispositivo.';
      }
      if (els.sync) {
        els.sync.textContent = state.statusText || 'Progresso salvo apenas neste dispositivo.';
        els.sync.className = 'account-sync' + (state.statusTone ? ' ' + state.statusTone : '');
      }
    }
  }
  function openSheet() {
    state.focusBefore = document.activeElement;
    els.sheet.classList.remove('hidden');
    document.body.classList.add('account-open');
    refreshUI();
    if (els.login && !state.user) {
      els.login.disabled = false;
      els.login.innerHTML = '<span class="google-g" aria-hidden="true">G</span> ENTRAR COM GOOGLE';
    }
    if (els.close) els.close.focus();
  }
  function closeSheet() {
    els.sheet.classList.add('hidden');
    document.body.classList.remove('account-open');
    // Devolve o foco ao chip que abriu o diálogo.
    const volta = state.focusBefore || els.chip;
    state.focusBefore = null;
    if (volta && volta.focus) volta.focus();
  }
  function readLocal() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function writeLocal(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      return true;
    } catch (e) { return false; }
  }
  function savedAtOf(save) {
    return save && Number.isFinite(Number(save.savedAt)) ? Number(save.savedAt) : 0;
  }
  // Recarrega sem deixar o jogo gravar por cima do save que acabou de ser aplicado.
  function hardReload() {
    state.reloading = true;
    window.CASTELO_SUPPRESS_SAVE = true;
    location.reload();
  }
  function profileOf(user) {
    return {
      uid: user.uid,
      name: user.displayName || '',
      email: user.email || '',
      photoURL: user.photoURL || '',
      provider: 'google'
    };
  }
  function userDoc() {
    return state.fbDb.collection('users').doc(state.user.uid);
  }
  function friendlyError(err) {
    const code = err && err.code;
    if (code === 'auth/popup-closed-by-user') return 'Login cancelado.';
    if (code === 'auth/popup-blocked') return 'O navegador bloqueou a janela de login. Tente novamente.';
    if (code === 'auth/unauthorized-domain') return 'Domínio não autorizado no Firebase. Adicione este domínio em Authentication > Authorized domains.';
    if (code === 'auth/operation-not-allowed') return 'Login Google desativado no Firebase. Ative em Authentication > Sign-in method.';
    if (code === 'auth/network-request-failed') return 'Sem conexão para entrar na conta. O jogo segue como convidado.';
    if (code === 'permission-denied') return 'Sem permissão para acessar o save na nuvem. Verifique as regras do Firestore.';
    return 'Não foi possível entrar agora. O jogo segue como convidado.';
  }
  function loadScript(entry) {
    const src = typeof entry === 'string' ? entry : entry.url;
    const integrity = typeof entry === 'string' ? '' : entry.integrity;
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      let settled = false;
      const finish = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(arg);
      };
      const timer = setTimeout(() => {
        finish(reject, new Error('Tempo esgotado ao carregar ' + src));
      }, 15000);
      if (integrity) {
        s.integrity = integrity;
        s.crossOrigin = 'anonymous';
      }
      s.src = src;
      s.async = true;
      s.onload = () => finish(resolve);
      s.onerror = () => finish(reject, new Error('Falha ao carregar ' + src));
      document.head.appendChild(s);
    });
  }
  function ensureFirebase() {
    if (state.fbLoading) return state.fbLoading;
    state.fbLoading = (async () => {
      if (typeof firebase === 'undefined') await loadScript(SDK_FILES[0]);
      if (typeof firebase === 'undefined') throw new Error('SDK do Firebase não carregou');
      if (typeof firebase.auth !== 'function') await loadScript(SDK_FILES[1]);
      if (typeof firebase.firestore !== 'function') await loadScript(SDK_FILES[2]);
      if (typeof firebase.auth !== 'function' || typeof firebase.firestore !== 'function') {
        throw new Error('Módulos do Firebase não carregaram');
      }
      if (!firebase.apps.length) firebase.initializeApp(config());
    })().catch((err) => {
      state.fbLoading = null;
      throw err;
    });
    return state.fbLoading;
  }
  async function initFirebase() {
    if (state.fbReady) return;
    if (state.fbInitPromise) return state.fbInitPromise;
    state.fbInitPromise = (async () => {
      await ensureFirebase();
      if (state.fbReady) return;
      state.fbAuth = firebase.auth();
      state.fbDb = firebase.firestore();
      state.fbReady = true;
      state.fbAuth.useDeviceLanguage();
      state.fbAuth.onAuthStateChanged((user) => {
        handleAuth(user).catch((err) => {
          console.warn('Falha ao reconciliar a conta:', err);
          setStatus(friendlyError(err), 'error');
        });
      });
      try {
        const redirect = await state.fbAuth.getRedirectResult();
        if (redirect && redirect.user) await handleAuth(redirect.user);
      } catch (err) {
        setStatus(friendlyError(err), 'error');
      }
    })();
    try {
      await state.fbInitPromise;
    } finally {
      state.fbInitPromise = null;
    }
  }
  async function handleAuth(user) {
    state.user = user || null;
    refreshUI();
    if (!user) {
      setStatus('Progresso salvo apenas neste dispositivo.', '');
      return;
    }
    let lastUid = null;
    try { lastUid = localStorage.getItem(LAST_UID_KEY); } catch (e) { /* sem localStorage */ }
    const switched = !!(lastUid && lastUid !== user.uid);
    // O UID só é gravado depois que o save da conta nova for lido com sucesso
    // (ver reconcileCloud). Se a leitura falhar, a conta antiga continua intacta.
    if (!state.fbDb) return;
    setStatus('Verificando save na nuvem...', 'syncing');
    if (state.reconciling === user.uid) return;
    state.reconciling = user.uid;
    try {
      await reconcileCloud(user, switched);
    } finally {
      state.reconciling = null;
    }
  }
  async function reconcileCloud(user, switched = false) {
    const ref = userDoc();
    const snap = await ref.get();
    if (state.user !== user) return;
    const cloud = snap.exists ? snap.data().save : null;
    const hasCloud = !!(cloud && typeof cloud === 'object' && cloud.version === 3);
    let local = readLocal();
    const imported = (() => {
      try { return localStorage.getItem(IMPORT_KEY) === '1'; } catch (e) { return false; }
    })();
    // O save local pertence à última conta usada: ao trocar de conta, ele não
    // pode ser enviado para a conta nova. Guarda uma cópia para restaurar caso o
    // carregamento da conta nova falhe, e só marca o UID no fim.
    let backup = null;
    if (switched && !imported) { backup = local; local = null; }
    const rememberUid = () => {
      try { localStorage.setItem(LAST_UID_KEY, user.uid); } catch (e) { /* ignore */ }
    };

    // Um save importado pelo jogador tem prioridade sobre o que está na nuvem.
    if (imported) {
      if (local) {
        const ok = await pushCloud(local, { force: true, silent: true });
        if (ok) {
          try { localStorage.removeItem(IMPORT_KEY); } catch (e) { /* ignore */ }
          rememberUid();
        }
        setStatus(ok ? 'Save importado enviado para a nuvem.' : 'Save importado. A nuvem será atualizada em breve.', ok ? 'online' : 'error');
        if (switched) hardReload();
        return;
      }
      try { localStorage.removeItem(IMPORT_KEY); } catch (e) { /* ignore */ }
    }

    // Se a conta já tem save na nuvem, ele é a fonte da verdade — exceto quando
    // o save local é claramente mais novo (jogou offline ou o envio atrasou).
    if (hasCloud) {
      const localAt = savedAtOf(local);
      const cloudAt = savedAtOf(cloud);
      if (local && localAt > cloudAt + 3000) {
        const ok = await pushCloud(local, { force: true, silent: true });
        if (ok) rememberUid();
        setStatus(ok ? 'Progresso mais recente deste dispositivo enviado para a nuvem.' : 'Há progresso local mais novo; a nuvem será atualizada em breve.', ok ? 'online' : 'error');
        return;
      }
      if (!local || JSON.stringify(local) !== JSON.stringify(cloud)) {
        if (!writeLocal(cloud)) {
          if (backup) writeLocal(backup);
          setStatus('Não foi possível carregar o save da nuvem neste dispositivo.', 'error');
          return;
        }
        rememberUid();
        setStatus('Save da nuvem carregado. Recarregando...', 'syncing');
        hardReload();
        return;
      }
      rememberUid();
      setStatus('Sincronizado com a nuvem.', 'online');
      await ref.set({ profile: profileOf(user), updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return;
    }

    // Conta sem save na nuvem: o progresso local (ou convidado) vira o inicial.
    if (local) {
      if (!savedAtOf(local)) { local.savedAt = Date.now(); writeLocal(local); }
      const ok = await pushCloud(local, { force: true, silent: true });
      if (ok) rememberUid();
      setStatus(ok ? 'Save local enviado para a nuvem.' : 'Save local pronto. A nuvem será atualizada em breve.', ok ? 'online' : 'error');
      if (switched) { state.reloading = true; location.reload(); }
    } else {
      await ref.set({ profile: profileOf(user), updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      rememberUid();
      if (switched) {
        setStatus('Conta conectada. Recarregando...', 'syncing');
        hardReload();
        return;
      }
      setStatus('Conta conectada. Comece sua jornada.', 'online');
    }
  }
  async function pushCloud(data, opts = {}) {
    if (!state.user || !state.fbDb || !data || state.reloading) return false;
    const user = state.user;
    let normalized;
    try { normalized = JSON.parse(JSON.stringify(data)); } catch (e) { return false; }
    const at = savedAtOf(normalized) || Date.now();
    normalized.savedAt = at;
    const ref = state.fbDb.collection('users').doc(user.uid);
    try {
      if (!opts.force) {
        const snap = await ref.get();
        if (state.user !== user) return false;
        const cloudAt = savedAtOf(snap.exists ? snap.data().save : null);
        if (cloudAt > at + 3000) {
          setStatus('Há um save mais novo na nuvem. Recarregue para carregar.', 'error');
          return false;
        }
      }
      await ref.set({
        profile: profileOf(user),
        save: normalized,
        savedAt: at,
        schema: 1,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      state.syncAttempts = 0;
      if (!opts.silent) {
        const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        setStatus('Salvo na nuvem · ' + time, 'online');
      }
      return true;
    } catch (err) {
      setStatus(friendlyError(err), 'error');
      // Erros permanentes (permissão/argumento) não melhoram repetindo; os
      // transitórios usam espera crescente e param depois de algumas tentativas.
      const code = (err && err.code) || '';
      const permanent = /permission-denied|invalid-argument|failed-precondition/.test(code);
      state.syncAttempts = permanent ? 99 : (state.syncAttempts || 0) + 1;
      if (state.pendingSave === null) state.pendingSave = normalized;
      if (!permanent && state.syncAttempts <= 6) {
        const delay = Math.min(120000, 12000 * Math.pow(2, state.syncAttempts - 1));
        clearTimeout(state.syncTimer);
        state.syncTimer = setTimeout(() => {
          const pending = state.pendingSave;
          state.pendingSave = null;
          if (pending) pushCloud(pending, { silent: false });
        }, delay);
      }
      return false;
    }
  }
  function queueCloudSave(data) {
    if (!state.user || !state.fbDb || !data || state.reloading) return;
    state.pendingSave = data;
    setStatus('Sincronizando...', 'syncing');
    clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(() => {
      const pending = state.pendingSave;
      state.pendingSave = null;
      if (pending) pushCloud(pending, { silent: false });
    }, 1400);
  }
  async function login() {
    if (state.loginBusy) return;
    if (!isConfigured()) {
      setStatus('Login Google ainda não configurado. Preencha firebase-config.js.', 'error');
      if (els.foot) { els.foot.classList.add('warn'); els.foot.textContent = 'Siga as instruções em firebase-config.js e publique em HTTPS.'; }
      return;
    }
    if (!secureHost()) {
      setStatus('O login precisa de HTTPS. Publique o jogo para entrar com Google.', 'error');
      return;
    }
    state.loginBusy = true;
    if (els.login) {
      els.login.disabled = true;
      els.login.innerHTML = '<span class="google-g" aria-hidden="true">G</span> CONECTANDO...';
    }
    try {
      if (typeof saveGame === 'function') saveGame();
      await initFirebase();
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const mobile = window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
      if (mobile) {
        await state.fbAuth.signInWithRedirect(provider);
      } else {
        try {
          await state.fbAuth.signInWithPopup(provider);
        } catch (err) {
          if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
            await state.fbAuth.signInWithRedirect(provider);
          } else throw err;
        }
      }
    } catch (err) {
      setStatus(friendlyError(err), 'error');
    } finally {
      state.loginBusy = false;
      if (els.login) {
        els.login.disabled = false;
        els.login.innerHTML = '<span class="google-g" aria-hidden="true">G</span> ENTRAR COM GOOGLE';
      }
      refreshUI();
    }
  }
  async function logout() {
    if (!state.user) return;
    const ok = confirm('Sair da conta?\n\nO progresso fica salvo na nuvem. O save local será limpo para não misturar contas.');
    if (!ok) return;
    // Garante que o progresso mais recente chegou à nuvem antes de apagar o
    // save local. Se o envio falhar, o logout é cancelado e nada é perdido.
    const progress = state.pendingSave || readLocal();
    if (progress) {
      setStatus('Enviando progresso para a nuvem...', 'syncing');
      const sent = await pushCloud(progress, { force: true, silent: true });
      if (!sent) {
        setStatus('Não foi possível salvar na nuvem. Você continua conectado; tente novamente.', 'error');
        return;
      }
    }
    try { if (state.fbAuth) await state.fbAuth.signOut(); } catch (e) { /* ignore */ }
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(LAST_UID_KEY);
      localStorage.removeItem(IMPORT_KEY);
    } catch (e) { /* ignore */ }
    hardReload();
  }
  function exportSave() {
    const data = readLocal();
    if (!data) {
      setStatus('Não há save local para exportar.', 'error');
      return;
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'castelo-sombrio-save.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('Save exportado.', 'online');
  }
  async function importSave(file) {
    if (!file) return;
    let text = '';
    try { text = await file.text(); } catch (e) { setStatus('Não foi possível ler o arquivo.', 'error'); return; }
    let data = null;
    try { data = JSON.parse(text); } catch (e) { setStatus('Arquivo de save inválido.', 'error'); return; }
    if (!data || typeof data !== 'object' || data.version !== 3
      || (!Array.isArray(data.team) && !Array.isArray(data.teamIds))
      || !Array.isArray(data.bag)) {
      setStatus('Este arquivo não é um save válido do Castelo Sombrio.', 'error');
      return;
    }
    if (!confirm('Importar este save? O progresso local atual será substituído.')) return;
    data.savedAt = Date.now();
    if (!writeLocal(data)) { setStatus('Não há espaço para importar o save.', 'error'); return; }
    // Garante que o save importado chegue à nuvem, mesmo com uma conta conectada.
    try { localStorage.setItem(IMPORT_KEY, '1'); } catch (e) { /* ignore */ }
    setStatus('Save importado. Recarregando...', 'syncing');
    hardReload();
  }
  function bindEvents() {
    els.chip.addEventListener('click', openSheet);
    if (els.close) els.close.addEventListener('click', closeSheet);
    els.sheet.addEventListener('click', (e) => { if (e.target === els.sheet) closeSheet(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.sheet.classList.contains('hidden')) {
        e.preventDefault();
        e.stopPropagation();   // não deixa o atalho do jogo abrir o menu atrás
        closeSheet();
      }
    });
    if (els.login) els.login.addEventListener('click', login);
    if (els.logout) els.logout.addEventListener('click', logout);
    if (els.exportBtn) els.exportBtn.addEventListener('click', exportSave);
    if (els.importBtn && els.importInput) {
      els.importBtn.addEventListener('click', () => els.importInput.click());
      els.importInput.addEventListener('change', () => {
        const file = els.importInput.files && els.importInput.files[0];
        els.importInput.value = '';
        if (file) importSave(file);
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.sheet.classList.contains('hidden')) {
        e.preventDefault();
        closeSheet();
      }
    });
    window.CASTELO_ON_SAVE = queueCloudSave;
  }
  function boot() {
    bindEvents();
    refreshUI();
    // PWA: o service worker fica só em produção (HTTPS); localhost continua sem cache.
    if ('serviceWorker' in navigator && secureHost() && !['localhost', '127.0.0.1'].includes(location.hostname)) {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* offline é opcional */ });
    }
    if (!isConfigured()) return;
    if (!secureHost()) {
      setStatus('O login precisa de HTTPS. O save local continua funcionando.', 'error');
      return;
    }
    setTimeout(() => {
      initFirebase().catch((err) => {
        setStatus('Login indisponível agora. O jogo segue como convidado.', 'error');
        console.warn('Firebase indisponível:', err);
      });
    }, 650);
  }
  window.CasteloAccount = {
    open: openSheet,
    close: closeSheet,
    isConfigured,
    exportSave,
    importSave,
    login,
    logout,
    getState: () => ({ user: state.user, ready: state.fbReady, status: state.statusText })
  };
  boot();
})();
