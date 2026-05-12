'use strict';
/* Construye comenzar.exe (Node SEA) en la raíz del repo (..\comenzar.exe).
 * Uso:  node build.js          (necesita postject:  npx lo descarga solo)
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const HERE = __dirname;                                   // ...\PaginaAuto\comenzar-src
const REPO = path.resolve(HERE, '..');                    // ...\PaginaAuto
const EXE = path.join(REPO, 'comenzar.exe');
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function run(cmd, args, useShell) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: HERE, shell: !!useShell && process.platform === 'win32' });
  if (r.status !== 0) { console.error('Falló:', cmd, args.join(' ')); process.exit(r.status || 1); }
}

console.log('1/3  Generando blob SEA…');
fs.writeFileSync(path.join(HERE, 'sea-config.json'), JSON.stringify({
  main: 'comenzar.js', output: 'sea-prep.blob',
  disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false,
}, null, 2));
run(process.execPath, ['--experimental-sea-config', 'sea-config.json'], false);

console.log('2/3  Copiando runtime de Node…');
try { fs.rmSync(EXE, { force: true }); } catch {}
fs.copyFileSync(process.execPath, EXE);

console.log('3/3  Inyectando el blob con postject…');
run(npx, ['--yes', 'postject', EXE, 'NODE_SEA_BLOB', 'sea-prep.blob', '--sentinel-fuse', FUSE], true);

console.log('\n✓ Listo: ' + EXE + '  (' + (fs.statSync(EXE).size / 1048576).toFixed(0) + ' MB)');
console.log('  El aviso "signature seems corrupted" es normal.');
