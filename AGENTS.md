# Sinapsa: contexto para asistentes de IA

SaaS clínico para centros médicos y consultorios independientes de **Guatemala**. Hoy el proyecto está en **diseño**: todavía no hay código, solo los documentos de `docs/`.

## Qué es el producto (en 5 líneas)
1. Agenda, pacientes (con tutores), expediente clínico y documentos para doctores y su equipo.
2. **Módulos por especialidad** con calculadoras, escalas y gráficas: primero cardiología y neumología.
3. **Bot de IA en el WhatsApp de cada centro** que confirma, reagenda y responde; **traspasa a la secretaria** (módulo «Bandeja») cuando hace falta.
4. **Kura (asistente IA contextual interno)** en toda la app (acotado por rol: médico, secretaria y admin) y **«Graba y transcribe»** desde el teléfono del doctor: la IA llena el borrador de la ficha y el doctor revisa y firma.
5. La secretaria **no se elimina**: se le quita el trabajo repetitivo y puede atender a varios doctores.

## Decisiones vigentes
- **Si dos documentos se contradicen, manda el de número más alto.** El `docs/09-…` registra las decisiones del 30-nov-2026, ya aplicadas en 01–08.
- Backend: **monolito modular en Rust** (Axum + SQLx + Tokio). La IA y WhatsApp son módulos del monolito, sin servicio en Python ni n8n.
- Frontend: React + TypeScript + Vite.
- Datos: PostgreSQL (+ pgvector); archivos en almacenamiento tipo S3.
- Doctores, secretarias y admins entran sin contraseña con **código OTP al correo** (sesión diaria con cierre automático a las 03:00 a. m. hora Guatemala + alerta en dispositivo nuevo + Passkey opcional); pacientes vía WhatsApp (y portal opcional con OTP). La secretaria **nunca** ve notas clínicas.
- La IA nunca diagnostica ni receta sola; toda acción de escritura la confirma una persona.

## Reglas de trabajo
- Identificadores del código en **inglés**; texto de la interfaz en **español**.
- «Sinapsa» es el nombre provisional interno. En las pantallas de trabajo, usa el nombre del centro activo cuando haga falta identificar la clínica, también en instalaciones dedicadas.
- Código limpio y mínimo: lo justo para la historia de usuario en curso.

## Planificación
- Épicas, sprints e historias viven en `planning/*.csv` hasta que se migren a Notion; el formato y los valores permitidos están en `planning/README.md`. Si cambias el plan, actualiza también `docs/07`.

## Dónde leer más
`README.md` lista los documentos en orden. Para una tarea concreta, lee solo el documento del área que toca y el `09`.
