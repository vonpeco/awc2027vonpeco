# Auditoría inicial — AWC 2027

**Fecha:** 2026-12-01  
**Repositorio:** `vonpeco/awc2027vonpeco`  
**Rama principal:** `main`  
**Punto de restauración:** `backup/pre-migration-2026-12-01`  
**Commit auditado:** `738f32545d9116813673067c8d70dedb40848030`

## 1. Estado confirmado

- El repositorio es público y la rama principal es `main`.
- El frontend actual está implementado en un único `index.html` con HTML, CSS y JavaScript nativo.
- No se encontró `package.json`, `vite.config.ts`, `src/main.ts`, `README.md`, `wrangler.toml`, `wrangler.jsonc` ni un workflow `.github/workflows/deploy.yml` en las rutas raíz consultadas.
- El frontend usa el usuario MAL `VonPeco` por defecto y el Worker `https://mal-awc2027.madcapsoru.workers.dev`.
- El frontend consulta la lista MAL con paginación, consulta fichas por ID o búsqueda, y guarda caché en `localStorage` (lista durante 10 minutos; fichas individuales sin vencimiento).
- La interfaz actual renderiza una galería por secciones configuradas manualmente. La configuración de ejemplo contiene los IDs 5114 y 9253.

## 2. Worker actual

El archivo `worker.js` contiene un Cloudflare Worker que:

- Usa `env.MAL_CLIENT_ID` como secreto del entorno.
- Expone GET para `/api/animelist`, `/api/anime/:id` y `/api/search?q=`.
- Reenvía las solicitudes a la API v2 de MyAnimeList.
- Configura CORS para el origen de GitHub Pages `https://vonpeco.github.io`.
- No escribe ni modifica datos de MAL: es un proxy de lectura.

No se inspeccionó el panel de Cloudflare ni el valor/configuración del secreto; no se debe copiar ni exponer ese secreto.

## 3. Hallazgos y mejoras necesarias

1. **La aplicación todavía no es el administrador AWC.** Es una galería de progreso de ejemplo.
2. **No hay estructura de compilación frontend.** React, TypeScript y Vite aún no están configurados.
3. **No hay persistencia propia de misiones.** La caché de MAL en `localStorage` no equivale a guardar categorías, reglas, asignaciones o validaciones.
4. **La búsqueda del Worker devuelve un solo resultado.** El endpoint fija `limit=1`; habrá que ampliarlo para el selector y los filtros previstos.
5. **La caché de fichas individuales no expira.** Hace falta una política de caducidad e invalidación.
6. **Faltan controles de robustez en el proxy.** Antes de ampliar el uso conviene agregar límites de entrada, manejo explícito de errores y respuestas de MAL, protección frente a consultas excesivas y observabilidad sin registrar secretos.
7. **No se verificó la configuración de publicación de GitHub Pages ni la configuración activa del Worker en Cloudflare.** Deben revisarse desde sus respectivos paneles.
8. **No se pudo hacer una comprobación HTTP en vivo desde este entorno.** La lectura del repositorio sí fue posible; el estado operativo actual de la web y del Worker queda pendiente de prueba desde un navegador.

## 4. Respaldo

Se creó la rama `backup/pre-migration-2026-12-01` desde el commit auditado. Es un punto de restauración del código anterior a la migración.

## 5. Decisiones para la siguiente etapa

- No reemplazar el frontend actual hasta que exista una nueva versión que compile y haya sido probada.
- Mantener el Worker y sus secretos fuera del frontend.
- Migrar gradualmente a React + TypeScript + Vite.
- Conservar la integración MAL existente como contrato inicial y mejorarla de forma compatible.
- Diseñar primero el modelo de datos para categorías, misiones, asignaciones y validaciones.
- Mantener todas las asignaciones de anime bajo control manual; no implementar asignación automática.
- No activar D1, R2 ni OAuth hasta que el alcance de la primera versión y sus necesidades reales estén definidos.

## 6. Próximo paso recomendado

Preparar la nueva estructura frontend en una rama de desarrollo, sin tocar `main`, y comprobar primero que una versión mínima de React + TypeScript + Vite puede publicarse correctamente en GitHub Pages y seguir consultando el Worker actual.
