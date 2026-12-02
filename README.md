# AWC 2027 — VonPeco

La rama `feature/react-foundation` contiene la primera base de React + TypeScript + Vite. La rama `main` conserva la versión anterior.

## Desarrollo local

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev
```

Para compilar: `npm run build`.

El frontend consulta el Worker existente en `https://mal-awc2027.madcapsoru.workers.dev`. El secreto `MAL_CLIENT_ID` permanece del lado del Worker y nunca debe incluirse en el frontend.

La asignación de anime del challenge será manual.
