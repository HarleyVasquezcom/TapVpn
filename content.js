(function () {
  'use strict';

  const BANNER_ID = 'tp-banner';

  const geo = window.TapVpnGeo;

  const pad = (n) => String(n).padStart(2, '0');
  const fmtElapsed = (startedAt) => {
    const s = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
  };

  const build = (state) => {
    const country = geo.countries[state.country] || geo.countries.us;
    const host = document.createElement('div');
    host.id = BANNER_ID;
    host.style.cssText =
      'position:fixed;top:0;left:0;right:0;z-index:2147483646;' +
      'background:#0b1220;color:#7dd3fc;font:12px/1.5 Consolas,"Courier New",monospace;' +
      'padding:4px 10px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;' +
      'border-bottom:1px solid #38bdf8;box-shadow:0 1px 6px rgba(0,0,0,.45);';
    const led = document.createElement('span');
    led.style.cssText = 'display:inline-block;width:8px;height:8px;border-radius:50%;background:#22d3ee;box-shadow:0 0 6px #22d3ee;';
    const label = document.createElement('span');
    label.textContent = 'tapvpn — SIMULATED';
    label.style.cssText = 'letter-spacing:1px;color:#e2e8f0;font-weight:bold;';
    const loc = document.createElement('span');
    loc.id = 'tp-banner-country';
    loc.textContent = country.name;
    const ip = document.createElement('span');
    ip.id = 'tp-banner-ip';
    ip.textContent = country.shown;
    const time = document.createElement('span');
    time.id = 'tp-banner-session';
    time.textContent = fmtElapsed(state.startedAt || 0);
    host.appendChild(led);
    host.appendChild(label);
    host.appendChild(loc);
    host.appendChild(ip);
    host.appendChild(time);
    const note = document.createElement('span');
    note.id = 'tp-banner-note';
    note.textContent = 'demo — no real routing';
    note.style.cssText = 'color:#64748b;margin-left:auto;';
    host.appendChild(note);
    document.documentElement.appendChild(host);
    document.body.style.marginTop = '28px';
    return host;
  };

  const refresh = () => {
    const existing = document.getElementById(BANNER_ID);
    chrome.storage.local.get(['tp:on', 'tp:country', 'tp:startedAt'], (stored) => {
      const on = stored['tp:on'] === true;
      if (!on) {
        if (existing) existing.remove();
        document.body.style.marginTop = '';
        return;
      }
      const country = stored['tp:country'] || 'us';
      const startedAt = stored['tp:startedAt'] || 0;
      const host = existing || build({ country, startedAt });
      const c = geo.countries[country] || geo.countries.us;
      const locEl = host.querySelector('#tp-banner-country');
      const ipEl = host.querySelector('#tp-banner-ip');
      const timeEl = host.querySelector('#tp-banner-session');
      if (locEl) locEl.textContent = c.name;
      if (ipEl) ipEl.textContent = c.shown;
      if (timeEl) timeEl.textContent = fmtElapsed(startedAt);
    });
  };

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes['tp:on'] || changes['tp:country'] || changes['tp:startedAt']) refresh();
  });

  setInterval(refresh, 1000);

  refresh();
})();