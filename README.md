# AvantDefw1

Monorepo del sistema **AvantDefw1**: vigilancia de errores en webs de clientes, panel de control y reparación asistida (catálogo determinista + IA).

## Estructura

| Carpeta | Qué es |
| --- | --- |
| [`paginaauto-backend/`](paginaauto-backend) | API (Express) + pipeline de reparación + GitHub App. **Submódulo** → `AlumnoPracticas1/paginaauto-backend` |
| [`paginaauto-frontend/`](paginaauto-frontend) | Panel web estático (`index.html`). **Submódulo** → `AlumnoPracticas1/paginaauto-frontend` |
| [`agente-arregla-html/`](agente-arregla-html) | Agente CLI `arreglahtml.exe`: registra el sitio local del cliente y lo deja vigilado |
| [`comenzar-src/`](comenzar-src) | Lanzador `comenzar.exe` |
| `installer`, `howtoinstall` | Páginas de instalación para el cliente |

> Los binarios (`*.exe`, `*.blob`) y los `.env` no se versionan (ver [.gitignore](.gitignore)).

## Clonar

```bash
git clone --recurse-submodules https://github.com/<cuenta>/AvantDefw1.git
# o, si ya lo clonaste:
git submodule update --init --recursive
```
