'use strict';
/* =========================================================================
 *  arreglahtml — instalador / conector de PaginaAuto
 *  --------------------------------------------------------------------------
 *  Este .exe NO arregla nada por sí mismo. Lo único que hace es CONECTAR la
 *  carpeta de una página web con PaginaAuto (backend + panel), para que sea
 *  ESA página la que detecte los errores y los repare siguiendo la base de datos.
 *
 *  Al ejecutarlo dentro de la carpeta de una web:
 *    1. Instala el cliente de captura (error_capture.js) y lo enchufa en el
 *       <head> de cada .html  →  los "event logs" del navegador (errores JS, de
 *       recursos, de CSS…) se envían al backend.
 *    2. Registra la carpeta en el backend (POST /sites)  →  el backend escanea
 *       su HTML contra el catálogo `error_catalog` y crea las "previews".
 *    3. Se queda vigilando: si añades o cambias un .html, vuelve a engancharle el
 *       cliente y pide al backend que re-escanee.
 *
 *  La DETECCIÓN y la REPARACIÓN ocurren en PaginaAuto:
 *    - Los errores aparecen en el panel.
 *    - Pulsas "Arreglar sin IA" (sustitución determinista del catálogo) o
 *      "Arreglar con IA"; el backend escribe el arreglo en esta carpeta.
 *
 *  Configuración (opcional) — variables de entorno o `arreglahtml.config.json`
 *  junto al .exe:
 *    BACKEND_URL    -> URL del backend de PaginaAuto (por defecto http://127.0.0.1:4000)
 *    SCAN_DIR       -> carpeta de la web (por defecto: la del .exe, o argv[2])
 *    APP_NAME       -> nombre del sitio en el panel (por defecto: nombre de la carpeta)
 *    INJECT_CAPTURE -> true (por defecto): engancha error_capture.js en los .html.
 *                      false: solo registra la carpeta, no toca el HTML.
 * ========================================================================= */

const fs = require('fs');
const path = require('path');

// ---------- configuración -------------------------------------------------
const EXE_DIR = path.dirname(process.execPath);
function loadConfigFile() {
  for (const name of ['arreglahtml.config.json', 'agente.config.json']) {
    try { const p = path.join(EXE_DIR, name); if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8')); } catch {}
  }
  return {};
}
const F = loadConfigFile();
const pick = (key, def) => (process.env[key] != null ? process.env[key] : (F[key] != null ? F[key] : def));
const falsy = v => v === false || /^(0|false|no?|off)$/i.test(String(v == null ? '' : v).trim());

const BACKEND = String(pick('BACKEND_URL', 'http://127.0.0.1:4000')).replace(/\/+$/, '');
const DIR = path.resolve(process.argv[2] || pick('SCAN_DIR', EXE_DIR));
const APP_NAME = String(pick('APP_NAME', path.basename(DIR) || 'web'));
const INJECT = !falsy(pick('INJECT_CAPTURE', true));

const IGNORE_DIRS = new Set(['node_modules', '.git', '.svn', '.hg', 'vendor', 'dist', 'build', '.next', '.cache', '.idea', '.vscode']);
const HTML_RE = /\.(html?|xhtml)$/i;
const log = (...a) => console.log(new Date().toLocaleTimeString(), '·', ...a);

// ---------- HTTP (fetch nativo de Node) -----------------------------------
async function http(method, url, body) {
  const r = await fetch(url, {
    method,
    headers: body != null ? { 'Content-Type': 'application/json' } : undefined,
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const txt = await r.text();
  let data; try { data = txt ? JSON.parse(txt) : {}; } catch { data = { raw: txt }; }
  if (!r.ok) { const e = new Error((data && data.error) || ('HTTP ' + r.status)); e.status = r.status; e.data = data; throw e; }
  return data;
}

// ---------- archivos ------------------------------------------------------
function listHtml(dir, out = []) {
  let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (!IGNORE_DIRS.has(e.name.toLowerCase())) listHtml(full, out); }
    else if (HTML_RE.test(e.name) && !/\.bak$/i.test(e.name)) out.push(full);
  }
  return out;
}
function rel(file) { return path.relative(DIR, file).replace(/\\/g, '/') || path.basename(file); }

// ---------- instalar error_capture.js -------------------------------------
async function installCaptureScript() {
  let js;
  try { const r = await fetch(BACKEND + '/cliente-escucha/error_capture.js'); if (!r.ok) throw new Error('HTTP ' + r.status); js = await r.text(); }
  catch (e) { log('aviso: no pude descargar error_capture.js del backend (' + e.message + '). Sigo sin instalar la captura del navegador.'); return false; }
  if (!js || js.length < 200) { log('aviso: error_capture.js descargado parece inválido; lo omito.'); return false; }
  try { fs.writeFileSync(path.join(DIR, 'error_capture.js'), js, 'utf8'); }
  catch (e) { log('aviso: no pude escribir error_capture.js:', e.message); return false; }
  return true;
}

const backedUp = new Set();
// Engancha el <script> de captura en el <head> del archivo (idempotente).
// Devuelve true si lo modificó.
function injectInto(file) {
  let html; try { html = fs.readFileSync(file, 'utf8'); } catch { return false; }
  if (/error_capture\.js/i.test(html)) return false;          // ya enganchado
  const relToCapture = path.relative(path.dirname(file), path.join(DIR, 'error_capture.js')).replace(/\\/g, '/') || 'error_capture.js';
  const block =
    '\n  <!-- PaginaAuto: captura de errores (instalado por arreglahtml) -->' +
    '\n  <script>window.APP_NAME=' + JSON.stringify(APP_NAME) + ';window.AVANTSERVICE_ENDPOINT=' + JSON.stringify(BACKEND) + ';</script>' +
    '\n  <script src="' + relToCapture + '" data-endpoint="' + BACKEND + '"></script>\n';
  let out;
  if (/<\/head\s*>/i.test(html)) out = html.replace(/<\/head\s*>/i, block + '</head>');
  else if (/<head\b[^>]*>/i.test(html)) out = html.replace(/(<head\b[^>]*>)/i, '$1' + block);
  else if (/<html\b[^>]*>/i.test(html)) out = html.replace(/(<html\b[^>]*>)/i, '$1' + block);
  else return false;                                          // sin <head>/<html>: no tocar
  if (out === html) return false;
  if (!backedUp.has(file)) { try { fs.copyFileSync(file, file + '.' + Date.now() + '.bak'); backedUp.add(file); } catch {} }
  try { fs.writeFileSync(file, out, 'utf8'); } catch (e) { log('no pude enganchar', rel(file), '—', e.message); return false; }
  return true;
}

// ---------- registro / re-escaneo en el backend ---------------------------
async function registerAndScan() {
  const res = await http('POST', BACKEND + '/sites', { name: APP_NAME, root: DIR });
  return res;
}
let rescanTimer = null;
function requestRescan() {
  if (rescanTimer) clearTimeout(rescanTimer);
  rescanTimer = setTimeout(async () => {
    try { const r = await http('POST', BACKEND + '/sites/' + encodeURIComponent(APP_NAME) + '/scan'); log('re-escaneo:', (r.scan && r.scan.created) || 0, 'preview(s) nueva(s).'); }
    catch (e) { log('no pude pedir re-escaneo:', e.message); }
  }, 600);
}
function hello() { http('POST', BACKEND + '/hello', { app: APP_NAME, url: 'file://' + DIR, user_agent: 'arreglahtml-installer' }).catch(() => {}); }

// ---------- main ----------------------------------------------------------
function pause(code) {
  console.error('');
  console.error('  Pulsa Intro para salir…');
  try { process.stdin.resume(); process.stdin.once('data', () => process.exit(code || 0)); }
  catch { process.exit(code || 0); }
}

(async () => {
  console.log('');
  console.log('  +----------------------------------------------------------+');
  console.log('  |   arreglahtml  -  conectar esta web a PaginaAuto          |');
  console.log('  +----------------------------------------------------------+');
  console.log('  Carpeta de la web : ' + DIR);
  console.log('  Backend PaginaAuto: ' + BACKEND);
  console.log('  Nombre del sitio  : ' + APP_NAME);
  console.log('');

  // 1) ¿backend vivo?
  try { await http('GET', BACKEND + '/health'); }
  catch (e) {
    console.error('  [ERROR] No llego al backend de PaginaAuto en ' + BACKEND + '  (' + e.message + ')');
    console.error('  Arranca el backend primero:');
    console.error('     cd C:\\Users\\Lenovo\\Desktop\\PaginaAuto\\paginaauto-backend\\backend');
    console.error('     npm start');
    return pause(1);
  }

  // 2) instalar cliente de captura + engancharlo en los .html
  if (INJECT) {
    const okJs = await installCaptureScript();
    if (okJs) {
      let n = 0;
      for (const f of listHtml(DIR)) if (injectInto(f)) { n++; log('enganchado error_capture.js en', rel(f)); }
      log('Cliente de captura instalado.', n, 'pagina(s) enganchada(s) (las que ya lo tenian se dejan igual).');
    }
  } else {
    log('INJECT_CAPTURE=false → no toco el HTML; solo registro la carpeta.');
  }

  // 3) registrar la carpeta en el backend (esto dispara el primer escaneo)
  let reg;
  try { reg = await registerAndScan(); }
  catch (e) {
    console.error('  [ERROR] El backend rechazó el registro de la carpeta: ' + e.message);
    return pause(1);
  }
  hello();
  const scanned = (reg.scan && reg.scan.files) || 0;
  const created = (reg.scan && reg.scan.created) || 0;
  console.log('');
  log('Carpeta registrada en PaginaAuto. HTML escaneado:', scanned, 'archivo(s).');
  if (created > 0) log(created + ' error(es) de HTML detectado(s) → revísalos en el panel.');
  else log('No se han detectado errores de HTML estático ahora mismo (la web parece limpia).');
  console.log('');
  console.log('  Abre el panel para ver y arreglar los errores:');
  console.log('     ' + BACKEND + '/panel        (o tu panel en Vercel)');
  console.log('');
  console.log('  Deja esta ventana abierta: si añades/editas un .html, lo engancho y aviso al backend.');
  console.log('  (Ctrl+C para salir.)');
  console.log('');

  // 4) vigilar la carpeta
  try {
    fs.watch(DIR, { recursive: true }, (_ev, name) => {
      if (!name || !HTML_RE.test(name) || /\.bak$/i.test(name)) return;
      if (String(name).toLowerCase().split(/[\\/]/).some(p => IGNORE_DIRS.has(p))) return;
      const file = path.join(DIR, name);
      setTimeout(() => {
        try { if (!fs.existsSync(file)) return; } catch { return; }
        if (INJECT && injectInto(file)) log('enganchado error_capture.js en', rel(file));
        requestRescan();
      }, 400);
    });
  } catch (e) {
    log('vigilancia recursiva no disponible (' + e.message + '); re-escaneo cada 30s.');
    setInterval(requestRescan, 30000);
  }
  setInterval(hello, 60000);

  process.on('SIGINT', () => { console.log('\n  Hasta luego.'); process.exit(0); });
})();
