# Salud

App web instalable (PWA) que propone cada día una tabla de ejercicios para casa, con figuras esquemáticas.

**Este repositorio solo contiene código.** El perfil, el plan y el historial se guardan únicamente en cada dispositivo.
No envía notificaciones, no tiene tareas programadas y funciona sin conexión.

| Archivo | Contenido |
|---|---|
| `ejercicios.js` | Catálogo de ejercicios, posturas y escaleras de progresión |
| `figuras.js` | Dibujo y animación de las figuras a partir de las posturas |
| `motor.js` | Generador del plan semanal y ajuste según lo que se marca |
| `app.js`, `styles.css` | Interfaz |
| `sw.js` | Uso sin conexión. Al publicar cambios hay que subir la versión de `CACHE` |

## Instalar

- **Android (Chrome):** menú ⋮ → *Instalar aplicación*.
- **iPad (Safari):** Compartir → *Añadir a pantalla de inicio*.

Tipografía: Barlow (licencia SIL OFL, en `fonts/LICENSE`).
