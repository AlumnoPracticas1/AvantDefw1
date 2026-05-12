'use strict';
/* =========================================================================
 *  comenzar.exe — arranca PaginaAuto
 *  --------------------------------------------------------------------------
 *  Se coloca en C:\Users\Lenovo\Desktop\PaginaAuto  y al hacer doble clic:
 *    1. Comprueba si PaginaAuto ya está corriendo (puerto 4000). Si sí, solo
 *       abre el panel y termina.
 *    2. Si no: prepara la base de datos (init-db, idempotente) y arranca el
 *       backend (paginaauto-backend/backend  →  node src/server.js).
 *    3. Abre el panel (http://127.0.0.1:4000/panel) en el navegador.
 *
 *  Esta ventana se queda con los logs del backend. Ciérrala (o Ctrl+C) para parar.
 *
 *  No necesita Node instalado para arrancar ESTE .exe, pero el backend SÍ se
 *  ejecuta con el Node del sistema (busca node.exe en el PATH o en
 *  "C:\Program Files\nodejs\node.exe"). Y necesita WAMP/MySQL arrancado.
 * ========================================================================= */

const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const EXE_DIR = path.dirname(process.execPath);
const PANEL_URL  = 'http://127.0.0.1:4000/panel';
const HEALTH_URL = 'http://127.0.0.1:4000/health';

// --- localizar la raíz del repo (la que contiene paginaauto-backend) ---
function findRepoRoot() {
  let d = EXE_DIR;
  for (let i = 0; i < 5; i++) {
    if (fs.existsSync(path.join(d, 'paginaauto-backend', 'backend', 'src', 'server.js'))) return d;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  const fixed = 'C:\\Users\\Lenovo\\Desktop\\PaginaAuto';
  if (fs.existsSync(path.join(fixed, 'paginaauto-backend', 'backend', 'src', 'server.js'))) return fixed;
  return null;
}

// --- localizar node.exe del sistema ---
function findNode() {
  const cands = [
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'nodejs', 'node.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'nodejs', 'node.exe'),
    'C:\\Program Files\\nodejs\\node.exe',
  ];
  for (const c of cands) { try { if (c && fs.existsSync(c)) return c; } catch {} }
  // Último recurso: 'node' (resuelto vía PATH por el sistema operativo).
  try {
    const r = spawnSync('where.exe', ['node'], { encoding: 'utf8' });
    if (r.status === 0) {
      const first = String(r.stdout || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0];
      if (first && fs.existsSync(first)) return first;
    }
  } catch {}
  return null;
}

function get(url, timeoutMs) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode || 0); });
    req.on('error', () => resolve(0));
    req.setTimeout(timeoutMs || 1500, () => { req.destroy(); resolve(0); });
  });
}
function openBrowser(url) {
  try { spawn('explorer', [url], { detached: true, stdio: 'ignore' }).unref(); }
  catch { try { spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref(); } catch {} }
}
async function waitThenOpen(tries) {
  for (let i = 0; i < (tries || 25); i++) {
    await new Promise(r => setTimeout(r, 1000));
    if (await get(HEALTH_URL, 1200) === 200) { openBrowser(PANEL_URL); return; }
  }
}
function pause(code) {
  console.error('');
  console.error('  Pulsa Intro para salir...');
  try { process.stdin.resume(); process.stdin.once('data', () => process.exit(code || 0)); }
  catch { process.exit(code || 0); }
}

(async () => {
  console.log('');
  console.log('  ============================================');
  console.log('     COMENZAR  -  arrancando PaginaAuto');
  console.log('  ============================================');

  // ¿ya está en marcha?
  if (await get(HEALTH_URL, 1200) === 200) {
    console.log('  PaginaAuto ya estaba en marcha. Abro el panel.');
    openBrowser(PANEL_URL);
    return pause(0);
  }

  const root = findRepoRoot();
  if (!root) {
    console.error('  [ERROR] No encuentro "paginaauto-backend".');
    console.error('          Pon comenzar.exe en C:\\Users\\Lenovo\\Desktop\\PaginaAuto');
    return pause(1);
  }
  const backendDir = path.join(root, 'paginaauto-backend', 'backend');
  const node = findNode();
  if (!node) {
    console.error('  [ERROR] No encuentro node.exe. Instala Node.js (o añádelo al PATH).');
    return pause(1);
  }
  console.log('  Repo : ' + root);
  console.log('  Node : ' + node);
  console.log('');

  // 1) base de datos (idempotente)
  console.log('  [1/2] Preparando la base de datos (init-db)...');
  const initR = spawnSync(node, [path.join('src', 'init-db.js')], { cwd: backendDir, stdio: 'inherit' });
  if (initR.status !== 0) {
    console.error('');
    console.error('  [ERROR] No se pudo preparar la base de datos.');
    console.error('          ¿Está WAMP/MySQL arrancado? Mira el error de arriba.');
    return pause(1);
  }

  // 2) backend (se queda corriendo en esta ventana)
  console.log('');
  console.log('  [2/2] Arrancando el backend... (deja esta ventana abierta; Ctrl+C para parar)');
  console.log('        Panel: ' + PANEL_URL);
  console.log('');
  waitThenOpen(25);
  const srv = spawn(node, [path.join('src', 'server.js')], { cwd: backendDir, stdio: 'inherit' });
  srv.on('error', e => { console.error('  [ERROR] No se pudo arrancar el backend: ' + e.message); pause(1); });
  srv.on('exit', code => { console.log('\n  El backend se detuvo (code ' + code + ').'); pause(code || 0); });
  process.on('SIGINT', () => { try { srv.kill(); } catch {} process.exit(0); });
})();
