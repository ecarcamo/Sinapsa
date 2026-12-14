# Sinapsa

Plataforma SaaS clínica integral para **centros médicos y consultorios independientes en Guatemala**, diseñada para que **una secretaria atienda a varios doctores y el doctor independiente pueda operar solo**, mediante **automatización inteligente (Copiloto IA + bot de WhatsApp por centro con traspaso a recepción + «Graba y transcribe»)**, **módulos clínicos profundos por especialidad** (iniciando con **Cardiología** y **Neumología**) y atención al paciente **principalmente por WhatsApp** (el portal web sin contraseñas queda como opción).

---

## Estructura Principal del Monorepo (Monolito Modular)

En lugar de fragmentar prematuramente el sistema en microservicios (ej. separar `chatbot/` en otro servidor), **Sinapsa** sigue una arquitectura de **Monolito Modular** limpia, barata de operar y fácil de escalar:

```text
Sinapsa/
├── AGENTS.md      # Contexto corto para asistentes de IA (CLAUDE.md apunta aquí)
├── docs/          # Diseño completo de arquitectura, negocio, clínica, seguridad y roadmap
├── planning/      # Épicas, sprints e historias en CSV, listos para importar a Notion
├── backend/       # Monolito Modular en Rust (Axum + SQLx + Tokio) — IA, WhatsApp, Bandeja y «Graba y transcribe» como módulos
├── frontend/      # Aplicación Web en React + TypeScript + Vite (doctor escritorio y móvil + secretaria; portal paciente post-MVP)
└── infra/         # Entorno Docker local (PostgreSQL + pgvector, MinIO S3) y scripts portables
```

---

## Documentación de Arquitectura (`docs/`)

Lee los documentos en orden para recorrer desde las decisiones técnicas hasta el plan de ejecución:

1. [**01. Evaluación de Decisiones Técnicas, Mitos y Viabilidad**](./docs/01-evaluacion-decisiones-y-viabilidad.md) — Análisis honesto de Rust, React vs. Vue, por qué integrar el chatbot sin Python ni `n8n`, S3 vs. MongoDB, AWS Free Plan vs. Hetzner y economía unitaria en Quetzales (GTQ).
2. [**02. Arquitectura del Sistema: Monolito Modular**](./docs/02-arquitectura-monolito-modular.md) — Diagramas de arquitectura, fronteras de módulos, capas internas limpias (`api`, `domain/service`, `repo`) y portabilidad multi-cloud.
3. [**03. Modelo de Datos, Búsqueda Ultrarrápida y Documentos**](./docs/03-modelo-datos-busqueda-y-documentos.md) — Esquema Entidad-Relación en PostgreSQL, modelo Paciente $\leftrightarrow$ Tutor, búsqueda en `<5 ms` (`tsvector` + `pg_trgm` + `pgvector`) y bóveda de documentos en S3/R2 con hash `SHA-256`.
4. [**04. Seguridad Grado Médico, Auditoría Legal y Mercado de Guatemala**](./docs/04-seguridad-cumplimiento-y-mercado-guatemala.md) — Acceso sin contraseñas para el personal (OTP por correo + sesión diaria hasta las 03:00 a. m. GT + Passkey opcional; secretaria sin acceso clínico), grabaciones de consulta, OTP para pacientes, Row-Level Security (RLS), Decreto 90-97 (Código de Salud) y diferenciadores locales (**Formularios de Aseguradoras GT**, **FEL SAT**, **QR Farmacias**, **Altitud**). Incluye las tablas de WhatsApp y «Graba y transcribe» en el doc 03.
5. [**05. Módulos por Especialidad: Cardiología y Neumología**](./docs/05-modulos-especialidad-cardiologia-neumologia.md) — Investigación médica detallada: calculadoras deterministas, escalas clínicas (SCORE2, $\text{CHA}_2\text{DS}_2\text{-VASc}$, NYHA, Espirometría GLI, GOLD ABE, ACT/GINA), gráficas longitudinales y alertas cardiopulmonares cruzadas.
6. [**06. Kura (Asistente Contextual) y Recepcionista Virtual en WhatsApp**](./docs/06-ia-copiloto-y-whatsapp.md) — Separación de privilegios entre **Kura** (*Tool Calling* por rol con confirmación humana) y el Bot híbrido en el WhatsApp de cada centro (80% botones + 20% IA con *guardrails*) que pasa a la secretaria cuando hace falta.
7. [**07. Roadmap, Épicas y Calendario de Sprints**](./docs/07-roadmap-mvp-y-epicas.md) — 6 fases, 15 épicas (aseguradoras como *nice to have*) y sprints de 2 semanas desde el 7-dic-2026. Copia importable a Notion en [`planning/`](./planning/README.md).
8. [**08. Análisis de Mercado (Guatemala/LatAm) y Mejoras de Producto**](./docs/08-analisis-mercado-y-mejoras-producto.md) — Mapa real de competidores y precios, puntos ciegos corregidos y 8 mejoras estratégicas de producto.
9. [**09. Ajustes: la secretaria se queda, WhatsApp por centro y «Graba y transcribe»**](./docs/09-ajustes-secretaria-whatsapp-y-graba-transcribe.md) — Registro de las decisiones del 30-nov-2026 (ya aplicadas en 01–08). Roles y bandeja de la secretaria, traspaso bot → humano, grabación desde el teléfono del doctor y extracción a la ficha.
10. [**10. Mapa de Flujos UI, Pantallas Oficiales y Navegación**](./docs/10-mapa-de-flujos-ui.md) — Inventario de las 32 pantallas oficiales de Stitch, diagramas de flujo con flechas por rol (Acceso, Recepción, Médico, Admin y Móvil) y reglas de navegación y privacidad.

> ¿Vas a trabajar con un asistente de IA? Empieza por [`AGENTS.md`](./AGENTS.md).
