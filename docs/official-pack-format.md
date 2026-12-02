# Formato de paquete oficial AWC 2027

La aplicación no precarga categorías ni misiones oficiales hasta contar con la publicación definitiva. Para incorporarlas se puede importar un archivo JSON con este esquema:

```json
{
  "format": "awc2027-official-pack",
  "version": 1,
  "categories": [
    {
      "id": "official-category-id",
      "name": "Nombre oficial publicado",
      "description": "Descripción publicada (opcional)",
      "order": 0
    }
  ],
  "missions": [
    {
      "id": "official-mission-id",
      "categoryId": "official-category-id",
      "title": "Consigna oficial publicada",
      "description": "Descripción oficial (opcional)",
      "order": 0,
      "requirements": []
    }
  ]
}
```

## Reglas

Las validaciones pueden ser `manual`, `automatic` o `mixed`. Las automáticas admiten grupos anidados `AND` / `OR` y estos campos:

- `title`: título del anime.
- `malId`: ID de MyAnimeList.
- `malStatus`: estado de la lista MAL.
- `malScore`: puntaje asignado en MAL.
- `episodesWatched`: episodios vistos.
- `startDate` y `finishDate`: fechas de inicio y finalización; se evalúan usando la fecha editada si existe y, en caso contrario, la fecha original de MAL.

Operadores: `equals`, `not_equals`, `contains`, `greater_than`, `less_than`, `after`, `before` e `is_present`, según el tipo de campo.

- Los IDs deben ser únicos y estables entre versiones del paquete.
- Cada misión debe apuntar a una categoría incluida.
- `requirements` debe ser un array con las validaciones de la misión.
- No incluir asignaciones personales de anime en el paquete.
- Al importar una actualización, la app reemplaza la estructura oficial anterior y conserva las asignaciones e historial de misiones cuyos IDs coincidan.
- Cada misión oficial guarda una copia original. El usuario puede editar sus datos y requisitos y restaurar esa copia después.
- Las categorías oficiales quedan protegidas contra renombrado y eliminación desde la interfaz.
- Las categorías y misiones personalizadas del usuario no se modifican al importar un paquete oficial.

No completar este archivo con reglas hipotéticas: los datos deben proceder de la publicación oficial de AWC 2027.
