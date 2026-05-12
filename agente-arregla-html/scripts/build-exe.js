'use strict';
/* Reconstruye arreglahtml.exe (Node Single Executable Application).
 * Uso:  npm install && node scripts/build-exe.js
 * El agente solo usa módulos integrados (fs, path, fetch) → no hace falta empaquetar.
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const BUILD = path.join(ROOT, 'build');
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

// shell:true solo para .cmd (npx). Para node.exe no (su ruta lleva espacios).
function run(cmd, args, useShell) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT, shell: !!useShell && process.platform === 'win32' });
  if (r.status !== 0) { console.error('Falló:', cmd, args.join(' ')); process.exit(r.status || 1); }
}

fs.mkdirSync(BUILD, { recursive: true });

console.log('1/3  Generando blob SEA…');
fs.writeFileSync(path.join(BUILD, 'sea-config.json'), JSON.stringify({
  main: 'src/agente.js', output: 'build/sea-prep.blob',
  disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false,
}, null, 2));
run(process.execPath, ['--experimental-sea-config', path.join('build', 'sea-config.json')], false);

console.log('2/3  Copiando runtime de Node…');
const exePath = path.join(ROOT, 'arreglahtml.exe');
try { fs.rmSync(exePath, { force: true }); } catch {}
fs.copyFileSync(process.execPath, exePath);

console.log('3/3  Inyectando el blob con postject…');
run(npx, ['--yes', 'postject', 'arreglahtml.exe', 'NODE_SEA_BLOB', path.join('build', 'sea-prep.blob'), '--sentinel-fuse', FUSE], true);

console.log('\n✓ Listo:', exePath, '(' + (fs.statSync(exePath).size / 1048576).toFixed(0) + ' MB)');
console.log('  El aviso "signature seems corrupted" es normal: hemos modificado un binario firmado.');
