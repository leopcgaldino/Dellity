'use strict';

/* =========================================================================
   CASTELO NOTIFY — NOTIFICAÇÕES LOCAIS (@capacitor/local-notifications)
   - Lembrete diário às 20:00 (recompensa diária/baú).
   - Lembrete do baú de ausência ~65 min depois que o app vai para segundo plano.
   - No navegador não há notificações nativas; a preferência fica salva no save.
   ========================================================================= */
(function () {
  const DAILY_ID = 41001;
  const OFFLINE_ID = 41002;
  const CHANNEL = 'castelo-meta';

  function plugin() {
    try { return window.CasteloLocalNotificationsPlugin || null; } catch (e) { return null; }
  }
  function nativePlatform() {
    try {
      const cap = window.Capacitor;
      return !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
    } catch (e) { return false; }
  }
  function supported() {
    const p = plugin();
    return !!(nativePlatform() && p && typeof p.schedule === 'function');
  }
  async function ensureChannel() {
    const p = plugin();
    if (!p || typeof p.createChannel !== 'function') return;
    try {
      await p.createChannel({ id: CHANNEL, name: 'Castelo Sombrio', description: 'Recompensas diárias e baú de ausência', importance: 3, visibility: 1, vibration: true });
    } catch (e) { /* canal já existe ou não suportado */ }
  }
  async function checkPermission() {
    if (!supported()) return false;
    try {
      const p = plugin();
      if (typeof p.checkPermissions !== 'function') return true;
      const res = await p.checkPermissions();
      return !!(res && res.display === 'granted');
    } catch (e) { return false; }
  }
  async function requestPermission() {
    if (!supported()) return false;
    try {
      const p = plugin();
      if (await checkPermission()) return true;
      if (typeof p.requestPermissions !== 'function') return true;
      const res = await p.requestPermissions();
      return !!(res && res.display === 'granted');
    } catch (e) { return false; }
  }
  async function cancelIds(ids) {
    if (!supported()) return;
    try { await plugin().cancel({ notifications: ids.map((id) => ({ id })) }); } catch (e) { /* ignora */ }
  }
  async function setEnabled(enabled) {
    if (!supported()) return { ok: false, reason: 'unsupported' };
    if (!enabled) {
      await cancelIds([DAILY_ID, OFFLINE_ID]);
      return { ok: true, enabled: false };
    }
    const granted = await requestPermission();
    if (!granted) return { ok: false, reason: 'permission' };
    await ensureChannel();
    await cancelIds([DAILY_ID]);
    try {
      await plugin().schedule({
        notifications: [{
          id: DAILY_ID,
          title: 'Castelo Sombrio',
          body: 'Sua recompensa diária e baú estão esperando. Volte para coletar!',
          schedule: { on: { hour: 20, minute: 0 }, repeats: true, allowWhileIdle: true },
          channelId: CHANNEL
        }]
      });
      return { ok: true, enabled: true };
    } catch (e) {
      console.warn('Notificações: falha ao agendar lembrete diário', e);
      return { ok: false, reason: 'error' };
    }
  }
  async function scheduleOfflineReminder() {
    if (!supported()) return false;
    if (!(await checkPermission())) return false;
    await ensureChannel();
    await cancelIds([OFFLINE_ID]);
    try {
      await plugin().schedule({
        notifications: [{
          id: OFFLINE_ID,
          title: 'Castelo Sombrio',
          body: 'Seu baú de ausência está cheio. Volte para coletar o ouro!',
          schedule: { at: new Date(Date.now() + 65 * 60 * 1000), allowWhileIdle: true },
          channelId: CHANNEL
        }]
      });
      return true;
    } catch (e) { return false; }
  }
  async function cancelOfflineReminder() {
    if (!supported()) return;
    await cancelIds([OFFLINE_ID]);
  }

  window.CasteloNotify = {
    isSupported: supported,
    checkPermission,
    requestPermission,
    setEnabled,
    scheduleOfflineReminder,
    cancelOfflineReminder
  };
})();
