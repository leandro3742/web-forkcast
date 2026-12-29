# Blog automático de forkcast.tech

Scripts que escriben y publican las notas del blog. Viven en este repo desde el 29/12/2026
para poder correr en la nube (tarea programada de Claude Code) sin depender de la Mac.
`.vercelignore` deja `scripts/` fuera del deploy: no se publican en la web.

- `generate-claude.mjs`: elige el próximo tema de `topics.mjs` (solo Argentina, primero los `priority`),
  investiga fuentes, escribe y audita la nota con Claude (`claude -p`).
- `build-index.mjs`, `update-sitemap.mjs`: rehacen `blog/index.html` y `sitemap.xml`.
- `relink.mjs`: reparte "Más artículos" y pone primero la página comercial del tema.
- `failed-topics.json`: temas sin fuentes suficientes, se saltean 14 días.
- `daily-publish.sh`: el runner de la Mac (launchd). Usa rutas de la Mac; en la nube no se usa.

Rutas: sin `LANDING_DIR`, los scripts trabajan sobre la raíz de este repo.

Reglas que siguen valiendo: dos fuentes confiables por dato, sin precios ni datos fiscales inventados,
publicación lunes, miércoles y viernes.
