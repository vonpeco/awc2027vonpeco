# Preview aislada del AWC 2027

La rama `feature/preview-demo-mode` prepara una vista de demostración separada de la integración real con MyAnimeList.

## Variables de entorno

- `VITE_AWC_DEMO_MODE=true`: activa una lista MAL ficticia, desactiva las consultas al Worker y la sincronización cifrada en la nube, y utiliza una clave de almacenamiento local exclusiva para la demo. También se activa automáticamente al abrir una build de producción alojada en un dominio `*.vercel.app`.
- `VITE_BASE_PATH=/`: sirve la app desde la raíz de un dominio personalizado. Vercel detecta su propio entorno y usa `/` automáticamente; en GitHub Pages se conserva `/awc2027vonpeco/`.
- `VITE_AWC_WORKER_URL`: permite cambiar el Worker para entornos controlados; nunca se coloca el secreto `MAL_CLIENT_ID` en el frontend.

La vista demo no accede a la lista real de VonPeco, no escribe en MAL, no consulta el Worker productivo y no comparte el almacenamiento local con la versión personal. Los cambios que se hagan en la demo quedan guardados solo en el navegador de prueba.

## Verificación

```bash
VITE_AWC_DEMO_MODE=true VITE_BASE_PATH=/ npm run build
npm test
```

El modo demo es solo para evaluación visual y funcional. No debe publicarse como versión personal ni reemplazar la rama `main`.
