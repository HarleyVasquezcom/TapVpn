# TapVpn

**SIMULATED** VPN console for Chromium (MV3). One-tap tunnel toggle, ten demo locations, and a status banner that paints itself over the active page with your demo location, a masked address and a ticking session timer.

> Honesty first: TapVpn is a UX demo of a VPN control plane. It does **not** route, proxy, encrypt or anonymize any traffic. Demo addresses use the reserved documentation ranges (198.51.100.0/24, 203.0.113.0/24).

---

**Español:** Consola VPN **SIMULADA** para Chromium (MV3). Túnel de un toque, diez ubicaciones demo y un banner de estado que se pinta sobre la página activa con tu ubicación demo, una dirección enmascarada y un temporizador de sesión.

> Honestidad ante todo: TapVpn es una demo de UX de un panel de control VPN. **No** enruta, proxya, cifra ni anonimiza ningún tráfico. Las direcciones demo usan los rangos reservados de documentación (198.51.100.0/24, 203.0.113.0/24).

## Features / Funciones

- Toggle persist: tunnel state + `startedAt` survive popup reloads (typed under `tp:*`). Estado persistente: el túnel y `startedAt` sobreviven recargas del popup (claves `tp:*`).
- Banner live: demo location, masked address and session timer, updated via `chrome.storage.onChanged`. Banner en vivo: ubicación, dirección enmascarada y temporizador vía `chrome.storage.onChanged`.
- Location swap: 10 countries with per-country demo addresses. Cambio de ubicación: 10 países con direcciones demo propias.
- 6 languages / 6 idiomas.

### Permission / Permiso

- `storage` only — the banner lives in the content script on `http`/`https`. Solo `storage` — el banner vive en el content script de `http`/`https`. No `<all_urls>`, no `tabs`, no network.

## Install / Instalación

1. Download `tapvpn.zip` from the [landing page](https://tapvpn.vercel.app) (or generate it: `npm run zip`).
2. Open `chrome://extensions`, enable **Developer mode / Modo desarrollador**.
3. Unzip and click **Load unpacked / Cargar descomprimida**, select the folder.

## Development / Desarrollo

```bash
npm.cmd install        # local deps (puppeteer, archiver) — no global installs
npm run gen-icons      # regenerate PNG icons (pure node)
npm run zip            # reproducible dist/tapvpn.zip + landing/tapvpn.zip copy
npm run probe          # hermetic probe: defaults -> connect -> banner -> location swap -> persist -> disconnect -> frozen -> i18n -> landing -> zip
```

Environment / Entorno: `PROBE_CHROME` (optional) and `TAPVPN_DEPLOY_URL` (optional — verifies the deployed ZIP is byte-identical).

The probe is fully local: fixture server on `127.0.0.1`, headless Chrome with and without the extension. Network only when `TAPVPN_DEPLOY_URL` is set.

## Layout / Estructura

```
manifest.json        MV3 manifest (1 permission, popup, icons)
background.js        storage init: tp:on / tp:country / tp:startedAt pinned on install/startup
geo.js               demo locations + masked addresses (documentation ranges only)
content.js           status banner: inject/update/remove on storage changes
i18n.js              TapVpnI18N dictionary (6 languages)
popup.html/.css/.js  mission console: toggle, locations, session timer, demo note
landing/index.html   bilingual landing (6 languages, zip download CTA)
tests/probe.mjs      hermetic end-to-end probe
tools/zip.mjs        reproducible ZIP (fixed timestamps) via archiver
tools/gen-icons.mjs  PNG icon generator (crc32 + zlib, no native deps)
```

Built by [Harley Vásquez](https://www.linkedin.com/in/harleyvasquez/). / Creado por [Harley Vásquez](https://www.linkedin.com/in/harleyvasquez/).