# 07. Roadmap, épicas y calendario de sprints

Construir un SaaS médico mientras estudias ingeniería y aprendes Rust exige **recortar el alcance sin piedad**. El plan aprovecha los 6 meses del AWS Free Plan para llegar a un **MVP que un centro piloto use de verdad**, por cortes verticales: cada sprint deja algo que funciona de punta a punta, no «todo el backend» primero.

> Las fechas, épicas y sprints de este documento también están en [`planning/`](../planning/README.md) como CSV, listos para importarse a Notion. **Si cambias el plan, cambia los dos.**

---

## 1. Fases

```mermaid
flowchart TD
    F0["🧱 Fase 0 · Sprints 1–2<br/>Cimientos: monolito Rust + Postgres RLS + React + identidad<br/>(doctor, secretaria y admin sin contraseñas: Email OTP + sesión diaria)"]
    F1["📅 Fase 1 · Sprints 3–6<br/>Centro médico funcional<br/>Pacientes/tutores + agenda multi-doctor + expediente SOAP + receta PDF + documentos"]
    F2["💬 Fase 2 · Sprints 7–8<br/>WhatsApp por centro + Bandeja de la secretaria<br/>Recordatorios, bot con IA y traspaso bot → secretaria"]
    F3["🫀🫁 Fase 3 · Sprints 9–10<br/>Cardiología v1 y Neumología v1"]
    F4["🎙️🤖 Fase 4 · Sprints 11–12<br/>«Graba y transcribe» (SOAP) + Copiloto IA v1 + piloto real"]
    F5["🇬🇹 Fase 5 · Sprints 13+ (post-MVP)<br/>Formularios de aseguradoras · cobros y FEL · portal del paciente · crecimiento"]
    F0 --> F1 --> F2 --> F3 --> F4 --> F5
```

**Por qué este orden:**
- La **Bandeja** va en la misma fase que el bot: un bot sin traspaso a una persona es un riesgo con pacientes reales.
- **«Graba y transcribe»** va después de las especialidades porque extrae datos hacia sus fichas. Su primera versión llena solo el SOAP general.
- El **portal del paciente** baja a post-MVP: el paciente vive en WhatsApp (doc 09).
- Los **formularios de aseguradoras** son un *nice to have* de alto impacto en ventas: primera épica después del MVP.

---

## 2. Épicas

| ID | Épica | Módulos | Fase | Prioridad |
| :--- | :--- | :--- | :--- | :--- |
| E01 | Fundaciones, multi-tenancy e identidad | `iam`, `tenants`, `shared` | 0 | MVP |
| E02 | Pacientes, tutores y consentimientos | `patients` | 1 | MVP |
| E03 | Agenda multi-doctor | `scheduling` | 1 | MVP |
| E04 | Expediente base y recetario | `ehr_core` | 1 | MVP |
| E05 | Bóveda de documentos | `documents` | 1 | MVP |
| E06 | WhatsApp por centro y bot | `whatsapp_bot` | 2 | MVP |
| E07 | Bandeja de la secretaria | `inbox` | 2 | MVP |
| E08 | Cardiología v1 | `specialties::cardiology` | 3 | MVP |
| E09 | Neumología v1 | `specialties::pulmonology` | 3 | MVP |
| E10 | «Graba y transcribe» | `scribe` | 4 | MVP |
| E11 | Kura (asistente IA contextual) | `ai_assistant` | 4 | MVP |
| E12 | Formularios de aseguradoras | `insurance_forms` | 5 | Nice to have |
| E13 | Cobros y facturación FEL | `billing_gt` | 5 | Post-MVP |
| E14 | Portal del paciente y tutor | `patient-portal` | 5 | Post-MVP |
| E15 | Crecimiento: lista de espera, recall, telemonitoreo, interconsulta | varios | 5 | Post-MVP |

### E01 — Fundaciones, multi-tenancy e identidad
- Tenant en modo consultorio independiente o centro médico, con sedes (altitud y enlace Waze).
- Roles **doctor, secretaria y admin del centro** (multi-organización: un usuario puede pertenecer a varias clínicas), con acceso sin contraseñas mediante **código OTP al correo** (5 min, máx. 3 intentos, hash HMAC-SHA256), **sesión diaria con cierre automático a las 03:00 a. m. hora Guatemala** (revocable desde servidor), alerta por correo en dispositivo nuevo y **Passkey** opcional para entrar en un toque.
- La secretaria se asigna a los doctores que atiende y **no lee notas clínicas** (permiso por rol + RLS).
- Aislamiento por `tenant_id` con Row-Level Security y bitácora `audit_logs` de solo inserción.

### E02 — Pacientes, tutores y consentimientos
- Ficha de paciente para Guatemala: CUI/DPI opcional en menores, NIT o CF, WhatsApp, alergias, antecedentes.
- Buscador tolerante a errores y tildes (`pg_trgm` + `unaccent`).
- Tutores (`MINOR_GUARDIAN`, `ELDERLY_CAREGIVER`…) ligados al **teléfono de WhatsApp** del tutor; consentimiento digital de datos, WhatsApp y grabación de consultas.

### E03 — Agenda multi-doctor
- Horarios por doctor y sede, tipos de cita con duración, bloqueos.
- **Vista de la secretaria con varios doctores lado a lado** y vista personal del doctor.
- Estados: `Agendada`, `Confirmada por WA`, `En sala`, `Atendida`, `Reprogramada`, `No asistió`.

### E04 — Expediente base y recetario
- Nota SOAP, signos vitales, CIE-10, notas privadas separadas del resumen compartible.
- Firma con sello `SHA-256` (`SIGNED_LOCKED`) y adendas (`AMENDED`).
- Receta PDF con colegiado activo, QR verificable y alerta de medicamentos controlados.

### E05 — Bóveda de documentos
- Subida directa a S3/R2 con URLs prefirmadas, validación de *magic bytes*, hash `SHA-256`, texto indexado.
- Visor con URLs de 60 s y permiso por documento para compartir con el paciente.

### E06 — WhatsApp por centro y bot
- Alta como Tech Provider de Meta; cada centro conecta su número con Embedded Signup v4 (con coexistencia si ya usa WhatsApp Business).
- Webhook validado por firma, recordatorios con botones (confirmar, reprogramar, cancelar), envío de recetas firmadas.
- Bot híbrido (botones + IA con límites, doc 06) que **pasa a la secretaria** según las reglas del doc 09.

### E07 — Bandeja de la secretaria
- Estados de conversación `bot` / `waiting_staff` / `staff` / `closed` con una sola dueña a la vez.
- Cola por urgencia, resumen automático al traspaso, ficha lateral sin datos clínicos, acciones de un clic, respuestas sugeridas editables.
- Tiempo real por SSE; plantillas fuera de la ventana de 24 h.

### E08 — Cardiología v1
- Calculadoras: SCORE2/ASCVD, CHA₂DS₂-VASc, HAS-BLED, NYHA, QTc, CKD-EPI.
- Ecocardiograma (FEVI, PSAP, TAPSE), ECG, Holter/MAPA.
- Gráfica de presión arterial y frecuencia cardiaca sincronizada con la línea de tiempo de medicamentos.

### E09 — Neumología v1
- Espirometría pre/post con predichos GLI; mMRC, CAT, GOLD ABE, ACT, GINA, STOP-BANG/Epworth; oximetría ajustada por altitud.
- Plan de acción de asma en semáforo (PDF) y alertas cruzadas cardiopulmonares.

### E10 — «Graba y transcribe»
- Grabación desde el teléfono del doctor, ligada a la cita, con consentimiento registrado.
- Audio por trozos guardados en el teléfono; voz a texto con diarización; extracción a SOAP con evidencia por dato.
- Borrado del audio al firmar. **Prueba en iPhone real en el primer sprint de la épica.**
- v2 (post-MVP): extracción a los campos de cardiología y neumología.

### E11 — Kura (Asistente contextual interno)
- Ventana flotante redondeada accesible por clic en toda la app (`⌘K` queda para búsquedas), consciente de la pantalla actual y estrictamente acotada por rol (médico: búsqueda `pgvector` en expedientes, agenda y extracción de PDFs; recepción: huecos multi-doctor, citas y WhatsApp sin datos clínicos; admin: operación y auditoría).
- Acciones de escritura siempre con tarjeta de confirmación de 1 clic (*Human-in-the-Loop*).

### E12 — Formularios de aseguradoras *(nice to have)*
- **Plantillas por aseguradora** (El Roble, G&T, PALIG, Aseguradora General, Universales): el PDF oficial de cada una con un mapa de qué dato de Sinapsa va en qué campo (nombre, CIE-10, fecha de inicio de síntomas, evolución, estudios, colegiado).
- Botón **«Generar formulario de aseguradora»** al cerrar la consulta: rellena el PDF con los datos ya firmados, el doctor revisa y firma, y se manda al paciente por WhatsApp junto con la receta.
- La aseguradora del paciente queda en su ficha, para proponer la plantilla correcta.
- Empezar por la **aseguradora más común entre los pacientes del piloto**; cada plantilla nueva es configuración (PDF + mapa de campos), no código nuevo.
- Riesgo: las aseguradoras cambian sus formularios sin avisar. Cada plantilla lleva versión y fecha de vigencia.

### E13 — Cobros y facturación FEL
- Link de pago local, lectura de boletas de transferencia con IA y **confirmación por la secretaria**, emisión FEL con certificador guatemalteco.

### E14 — Portal del paciente y tutor
- Opcional para quien lo quiera: historial, descarga de documentos autorizados, OTP por WhatsApp o correo.

### E15 — Crecimiento
- Lista de espera que rescata citas canceladas, recall de crónicos, telemonitoreo de presión y oximetría por WhatsApp, pase de interconsulta entre doctores.

---

## 3. Calendario de sprints

Sprints de **2 semanas**, de lunes a viernes. Se pausan en **vacaciones de fin de año** (21-dic-2026 a 1-ene-2027) y **Semana Santa** (22 al 26-mar-2027). La fecha de inicio es una propuesta: si cambia, se recorren todas.

| Sprint | Fechas | Épicas | Objetivo del sprint |
| :--- | :--- | :--- | :--- |
| S01 | 7-dic → 18-dic-2026 | E01, E02, E03 | Agenda de lectura y detalle (ST-006–007). Demo visual de reserva, reprogramación, llegada y pacientes (ST-008–010). |
| — | 21-dic → 1-ene | — | Pausa |
| S02 | 4-ene → 15-ene-2027 | E01 | Tenants (multi-organización), roles (doctor/secretaria/admin), login sin contraseña (Email OTP + cierre diario 03:00 GT), RLS, `audit_logs` |
| S03 | 18-ene → 29-ene | E02 | Pacientes, tutores, buscador, consentimientos |
| S04 | 1-feb → 12-feb | E03 | Agenda: horarios, citas, vista multi-doctor de la secretaria |
| S05 | 15-feb → 26-feb | E04 | Consulta SOAP, CIE-10, firma con sello, receta PDF |
| S06 | 1-mar → 12-mar | E05 | Documentos en S3, visor, compartir con paciente. **Hito: centro funcional sin WhatsApp** |
| S07 | 15-mar → 2-abr (pausa 22–26 mar) | E06 | Tech Provider + Embedded Signup, webhook, recordatorios con botones |
| S08 | 5-abr → 16-abr | E06, E07 | Bot con IA y límites, traspaso, Bandeja de la secretaria |
| S09 | 19-abr → 30-abr | E08 | Cardiología v1 |
| S10 | 3-may → 14-may | E09 | Neumología v1 |
| S11 | 17-may → 28-may | E10 | «Graba y transcribe» → SOAP (prueba en iPhone el primer día) |
| S12 | 31-may → 11-jun | E11 | Copiloto IA v1, ajustes del piloto, decisión de infraestructura. **Hito: MVP en piloto** |
| S13 | 14-jun → 25-jun | E12 | Plantillas de aseguradoras: motor de llenado + primera aseguradora |
| S14 | 28-jun → 9-jul | E12, E13 | Segunda y tercera aseguradora; inicio de cobros |
| S15+ | desde 12-jul | E13–E15 | Según lo que pida el piloto |

**Reglas para que el calendario sirva:**
- Cada sprint empieza con un **objetivo de una línea** (columna de arriba) y termina con una demo, aunque sea grabada para ti mismo.
- Si un sprint no se termina, **lo que falta vuelve al backlog**: no se estira el sprint ni se empujan las fechas de los demás.
- El riesgo más grande del calendario es S01–S02 (Rust nuevo). Si se atrasan, se recorta alcance de la Fase 1, no la Bandeja ni el traspaso.

---

## 4. Antes de escribir código

1. **Valida con un cardiólogo, un neumólogo y una secretaria** (20 min cada uno): fichas del doc 05, Bandeja del doc 09, y **qué aseguradoras usan más sus pacientes** (define el orden de E12).
2. **Primer corte aprobado de S01 (13-dic-2026).** Recepción consulta en React las citas de dos doctores de un centro ficticio. Axum lee los datos de PostgreSQL. Se comprobarán el día en hora de Guatemala, el filtro por doctor y un día vacío. El alcance es una demo local de lectura. La reserva y reprogramación de citas quedan para una decisión posterior.

## 5. Próxima iteración visual de recepción

Bloque visual aprobado para S01. El encabezado de Agenda usa el centro activo, un saludo con el nombre del perfil, una sola fecha y pestañas por profesional. El menú permanece centrado a la izquierda y el perfil tiene su propio botón inferior.

| Orden | Entrega | Qué probar con recepción |
| --- | --- | --- |
| ST-007 | Detalle administrativo de cita | Abrir una cita, comprobar quién viene y a qué hora, y volver al mismo lugar. |
| ST-008 | Nueva cita | Reservar a un paciente ficticio. Intentar reservar al mismo doctor en un horario ocupado y corregirlo sin rellenar todo de nuevo. |
| ST-009 | Reprogramar y marcar llegada | Mover la cita de día y marcar al paciente «En sala». Revisar qué entiende recepción al ver el cambio. |
| ST-010 | Pacientes | Buscar un paciente, consultar sus próximas citas y volver a la agenda del doctor. |

ST-007 usa los datos de la cita ya cargada. ST-008 a ST-010 comparten un prototipo local separado, con pacientes y citas ficticios en memoria que se reinician al recargar. Esto permite evaluar juntas las tres interacciones antes de decidir persistencia, permisos y escrituras en PostgreSQL. La revisión de código se solicita tras la aprobación visual.
