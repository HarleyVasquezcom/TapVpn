(function () {
  'use strict';

  const els = {
    stateLed: document.getElementById('stateLed'),
    toggleBtn: document.getElementById('toggleBtn'),
    out: document.getElementById('out'),
    countrySel: document.getElementById('countrySel'),
    sessionTime: document.getElementById('sessionTime'),
    langSel: document.getElementById('langSel'),
  };

  let timer = null;
  let lastStartedAt = 0;

  const pad = (n) => String(n).padStart(2, '0');
  const fmtElapsed = (startedAt) => {
    if (!startedAt) return TapVpnI18N.t('sessionEmpty', els.langSel.value);
    const s = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
  };

  const render = (state) => {
    const on = state.on === true;
    els.stateLed.dataset.state = on ? 'on' : 'off';
    els.stateLed.querySelector('span').textContent = TapVpnI18N.t(on ? 'statusOn' : 'statusOff', els.langSel.value);
    els.toggleBtn.textContent = TapVpnI18N.t(on ? 'disconnect' : 'connect', els.langSel.value);
    els.toggleBtn.classList.toggle('on', on);
    els.countrySel.value = state.country || 'us';
    lastStartedAt = state.startedAt;
    els.sessionTime.textContent = fmtElapsed(state.startedAt);
  };

  const loadState = () =>
    chrome.storage.local.get(['tp:on', 'tp:country', 'tp:startedAt']).then((stored) => ({
      on: stored['tp:on'] === true,
      country: stored['tp:country'] || 'us',
      startedAt: stored['tp:startedAt'] || 0,
    }));

  const refresh = () => loadState().then(render);

  els.toggleBtn.addEventListener('click', async () => {
    const state = await loadState();
    const nextOn = !state.on;
    try {
      await chrome.storage.local.set({
        'tp:on': nextOn,
        'tp:startedAt': nextOn ? Date.now() : 0,
      });
      const msg = nextOn ? 'connectOk' : 'disconnectOk';
      els.out.textContent = TapVpnI18N.t(msg, els.langSel.value);
      els.out.classList.toggle('ok', true);
      els.out.classList.remove('error');
    } catch (error) {
      els.out.textContent = TapVpnI18N.t('connectErr', els.langSel.value);
      els.out.classList.toggle('error', true);
    }
    refresh();
  });

  els.countrySel.addEventListener('change', () => {
    chrome.storage.local.set({ 'tp:country': els.countrySel.value });
  });

  els.langSel.addEventListener('change', async () => {
    const lang = await TapVpnI18N.setLang(els.langSel.value);
    TapVpnI18N.current = lang;
    TapVpnI18N.apply(document);
    const state = await loadState();
    render(state);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes['tp:on'] || changes['tp:country'] || changes['tp:startedAt']) refresh();
  });

  (async () => {
    const lang = await TapVpnI18N.getLang();
    els.langSel.value = lang;
    TapVpnI18N.current = lang;
    TapVpnI18N.apply(document);
    const state = await loadState();
    render(state);
    timer = setInterval(() => {
      if (lastStartedAt) els.sessionTime.textContent = fmtElapsed(lastStartedAt);
    }, 1000);
  })();
})();