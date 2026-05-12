# comenzar-src — fuente de `comenzar.exe`

`comenzar.exe` (en la raíz del repo, `C:\Users\Lenovo\Desktop\PaginaAuto\comenzar.exe`)
arranca PaginaAuto: prepara la base de datos (`init-db`, idempotente), levanta el
backend (`paginaauto-backend/backend → node src/server.js`) y abre el panel
(`http://127.0.0.1:4000/panel`). Si ya estaba en marcha, solo abre el panel.

Requisitos en la máquina: Node.js instalado (el backend se ejecuta con el `node`
del sistema) y WAMP/MySQL arrancado.

- **Reconstruir el .exe:** `node build.js`  (Node SEA + `npx postject`; el script no
  usa dependencias externas, solo módulos integrados, así que no hace falta empaquetar).
- **Probarlo sin compilar:** `node comenzar.js`
