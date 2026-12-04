# VonPeco Challenges

Aplicación personal para organizar desafíos de anime y seguir el progreso en MyAnimeList.

## Estado

La implementación nueva vive en `feature/react-foundation`; la arquitectura multidesafío se está desarrollando en `feature/multi-challenge-architecture` como una rama separada para revisión. No está publicada ni desplegada. La rama `main` y el Worker de producción no se modificaron.

La app incluye desafíos anuales y permanentes independientes, migración automática del espacio AWC 2027 existente, archivo e historial de desafíos, categorías y misiones por desafío, asignación manual, reglas automáticas/manuales/mixtas, grupos AND/OR, plantillas reutilizables, fechas editables, estadísticas, historial, respaldos, comandos rápidos y modo PWA/offline.

La sincronización entre dispositivos está preparada con cifrado AES-GCM, autorización HMAC y control de versiones sobre Cloudflare D1. Para habilitarla falta crear la base D1, aplicar la migración y configurar el binding `AWC_DB`; ver [la guía de D1](docs/CLOUDFLARE-D1-SETUP.md).

Las categorías y misiones oficiales se cargarán desde un paquete verificado cuando estén disponibles. No se inventan consignas oficiales.

## Desarrollo local

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev
```

## Verificaciones

```bash
npm test
npm run build
```

Las pruebas cubren el Worker de sincronización, el cifrado, el motor de reglas y la configuración PWA.

## Integraciones

- El frontend consulta el Worker existente en `https://mal-awc2027.madcapsoru.workers.dev`.
- El secreto `MAL_CLIENT_ID` permanece del lado del Worker y nunca debe incluirse en el frontend.
- La lista MAL se sincroniza en modo lectura. El acceso OAuth solo será necesario si se requiere leer listas privadas.
