# agente-arregla-html — conector `arreglahtml.exe`

Ejecutable autónomo (no necesita Node instalado) que **conecta la carpeta de una
página web con PaginaAuto**. No arregla nada por sí mismo: lo que hace es

1. instalar `error_capture.js` en la carpeta y engancharlo en el `<head>` de cada
   `.html` (con `.bak` previo) → los "event logs" del navegador (errores JS, de
   recursos, de CSS) se envían al backend;
2. registrar la carpeta en el backend (`POST /sites`) → el backend escanea su HTML
   estático contra el catálogo `error_catalog` y crea las "previews";
3. quedarse vigilando: si añades/editas un `.html`, lo engancha y pide al backend
   que re-escanee.

La **detección** y la **reparación** ocurren en PaginaAuto: los errores salen en
el panel, y con "Arreglar sin IA" / "Arreglar con IA" el backend escribe el arreglo
en la carpeta (siguiendo la base de datos).

- **Instalarlo en otra web:** ver [`installer`](../installer) en la raíz del repo.
- **Reconstruir el .exe:** `npm install && npm run build:exe` (Node SEA + postject; no hace falta empaquetar nada porque el agente solo usa módulos integrados).
- **Probarlo sin compilar:** `npm start -- C:\ruta\a\la\web`  (necesita el backend corriendo).
- **Config opcional:** copia `arreglahtml.config.json.example` → `arreglahtml.config.json` junto al .exe (`BACKEND_URL`, `SCAN_DIR`, `APP_NAME`, `INJECT_CAPTURE`).

Requisitos en la máquina donde corre el backend: WAMP/MySQL con la base `paginaauto`
(`npm run init-db` en `paginaauto-backend/backend`) y el backend arrancado (`npm start`).
