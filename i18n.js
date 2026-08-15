(function () {
  'use strict';

  const LANGUAGES = ['en', 'es', 'fr', 'pt', 'it', 'de'];

  const I18N = {
    en: {
      appTitle: 'TapVpn', tagline: 'simulated tunnel, real control', credit: 'Built by Harley Vásquez',
      statusOn: 'PROTECTED', statusOff: 'OFFLINE', connect: '[ connect ]', disconnect: '[ disconnect ]',
      country: 'location:', session: 'session:', demoNote: 'simulation — no traffic is routed, proxied or encrypted',
      connectOk: 'ok: tunnel on (simulated)', connectErr: 'error: could not start session',
      disconnectOk: 'ok: tunnel off', sessionEmpty: '--:--:--',
    },
    es: {
      appTitle: 'TapVpn', tagline: 'túnel simulado, control real', credit: 'Creado por Harley Vásquez',
      statusOn: 'PROTEGIDO', statusOff: 'SIN CONEXIÓN', connect: '[ conectar ]', disconnect: '[ desconectar ]',
      country: 'ubicación:', session: 'sesión:', demoNote: 'simulación — ningún tráfico se enruta, proxya o cifra',
      connectOk: 'ok: túnel activo (simulado)', connectErr: 'error: no se pudo iniciar la sesión',
      disconnectOk: 'ok: túnel apagado', sessionEmpty: '--:--:--',
    },
    fr: {
      appTitle: 'TapVpn', tagline: 'tunnel simulé, contrôle réel', credit: 'Créé par Harley Vásquez',
      statusOn: 'PROTÉGÉ', statusOff: 'HORS LIGNE', connect: '[ connecter ]', disconnect: '[ déconnecter ]',
      country: 'emplacement :', session: 'session :', demoNote: 'simulation — aucun trafic n\'est routé, proxyfié ou chiffré',
      connectOk: 'ok : tunnel actif (simulé)', connectErr: 'erreur : session impossible à démarrer',
      disconnectOk: 'ok : tunnel coupé', sessionEmpty: '--:--:--',
    },
    pt: {
      appTitle: 'TapVpn', tagline: 'túnel simulado, controle real', credit: 'Criado por Harley Vásquez',
      statusOn: 'PROTEGIDO', statusOff: 'SEM CONEXÃO', connect: '[ conectar ]', disconnect: '[ desconectar ]',
      country: 'local:', session: 'sessão:', demoNote: 'simulação — nenhum tráfego é roteado, passado por proxy ou criptografado',
      connectOk: 'ok: túnel ativo (simulado)', connectErr: 'erro: não foi possível iniciar a sessão',
      disconnectOk: 'ok: túnel desligado', sessionEmpty: '--:--:--',
    },
    it: {
      appTitle: 'TapVpn', tagline: 'tunnel simulato, controllo reale', credit: 'Creato da Harley Vásquez',
      statusOn: 'PROTETTO', statusOff: 'OFFLINE', connect: '[ connetti ]', disconnect: '[ scollega ]',
      country: 'posizione:', session: 'sessione:', demoNote: 'simulazione — nessun traffico viene instradato, inoltrato o cifrato',
      connectOk: 'ok: tunnel attivo (simulato)', connectErr: 'errore: impossibile avviare la sessione',
      disconnectOk: 'ok: tunnel spento', sessionEmpty: '--:--:--',
    },
    de: {
      appTitle: 'TapVpn', tagline: 'simulierter Tunnel, echte Kontrolle', credit: 'Erstellt von Harley Vásquez',
      statusOn: 'GESCHÜTZT', statusOff: 'OFFLINE', connect: '[ verbinden ]', disconnect: '[ trennen ]',
      country: 'standort:', session: 'sitzung:', demoNote: 'simulation — kein Verkehr wird geroutet, weitergeleitet oder verschlüsselt',
      connectOk: 'ok: Tunnel an (simuliert)', connectErr: 'fehler: Sitzung konnte nicht gestartet werden',
      disconnectOk: 'ok: Tunnel aus', sessionEmpty: '--:--:--',
    },
  };

  const apply = (root) => {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (I18N[current][key] !== undefined) el.textContent = I18N[current][key];
    });
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
      const key = el.getAttribute('data-i18n-ph');
      if (I18N[current][key] !== undefined) el.placeholder = I18N[current][key];
    });
  };

  const getLang = () =>
    chrome.storage.local.get('tp:lang').then(({ 'tp:lang': lang }) => (LANGUAGES.includes(lang) ? lang : detect()));

  const setLang = (lang) => chrome.storage.local.set({ 'tp:lang': lang }).then(() => (LANGUAGES.includes(lang) ? lang : 'en'));

  const detect = () => {
    const nav = (navigator.language || 'en').toLowerCase().split('-')[0];
    return LANGUAGES.includes(nav) ? nav : 'en';
  };

  let current = 'en';

  window.TapVpnI18N = {
    apply,
    getLang,
    setLang,
    t: (key, lang) => (I18N[lang] || I18N.en)[key] !== undefined ? (I18N[lang] || I18N.en)[key] : key,
    get current() { return current; },
    set current(l) { current = l; },
  };
})();