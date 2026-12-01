# Planificación: épicas, sprints e historias

Esta carpeta es **la fuente de verdad del plan mientras no exista el tablero de Notion**. Son CSV para que:
- Notion los importe directo (cada CSV se vuelve una base de datos).
- Cualquier LLM los lea y los edite sin ambigüedad.
- Git guarde la historia de cada cambio del plan.

El porqué de cada épica está en [`docs/07-roadmap-mvp-y-epicas.md`](../docs/07-roadmap-mvp-y-epicas.md).

## Archivos

| Archivo | Una fila es | Columnas clave |
| :--- | :--- | :--- |
| `epics.csv` | Una épica | `ID` (E01…), `Prioridad` (MVP / Nice to have / Post-MVP), `Estado` |
| `sprints.csv` | Un sprint de 2 semanas | `ID` (S01…), `Inicio`, `Fin` (AAAA-MM-DD), `Épicas`, `Objetivo` |
| `stories.csv` | Una historia, tarea, spike o bug | `ID` (ST-001…), `Épica`, `Sprint` (vacío = backlog), `Tipo`, `Puntos`, `Estado` |

Las relaciones van por ID: `stories.Épica` → `epics.ID`, `stories.Sprint` → `sprints.ID`. Si un campo tiene varios IDs, se separan con `; `.

## Valores permitidos

- **Estado de historia:** `Por hacer` · `En curso` · `En revisión` · `Hecho` · `Bloqueado`
- **Estado de sprint:** `Planeado` · `En curso` · `Cerrado`
- **Estado de épica:** `Sin empezar` · `En curso` · `Hecha`
- **Tipo:** `Historia` · `Tarea` · `Spike` · `Bug`
- **Puntos:** 1, 2, 3, 5, 8. Más de 8 se parte en dos.

## Cómo se trabaja

1. **Al planear un sprint:** se mueven historias del backlog (`Sprint` vacío) poniéndoles el ID del sprint, hasta llenar la capacidad (empieza con ~15 puntos por sprint y ajusta con lo que de verdad termines).
2. **Durante el sprint:** solo cambia la columna `Estado`.
3. **Al cerrar:** lo no terminado vuelve a backlog (`Sprint` vacío). El sprint pasa a `Cerrado`. No se mueven las fechas de los demás.
4. **Historias:** formato «Como… quiero… para…». Los criterios de aceptación en 2–3 frases cortas que se puedan comprobar.

## Migrar a Notion

**Opción A, a mano (5 minutos):** en Notion, *Import → CSV* con cada archivo. Quedan tres bases de datos. Después cambia el tipo de las columnas `Épica` y `Sprint` de texto a **Relation** apuntando a la base correspondiente, y `Inicio`/`Fin` a **Date**.

**Opción B, con un LLM que tenga el conector de Notion:** pásale este mensaje:

> Lee `planning/README.md` y los tres CSV. En Notion, crea una página «Sinapsa» con tres bases de datos: Épicas, Sprints e Historias, con las columnas y valores permitidos del README. `Épica` y `Sprint` deben ser relaciones, `Inicio`/`Fin` fechas, `Estado` y `Tipo` selects con esos valores. Importa todas las filas conservando los IDs y resuelve las relaciones por ID. Al terminar, dime cuántas filas creaste por base y si alguna relación no encontró su destino.

Después de migrar, **Notion pasa a ser la fuente de verdad** y esta carpeta queda como histórico (o se borra): no mantengas las dos a la vez.
