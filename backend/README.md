# Backend — Monolito Modular (`Rust`)

Este directorio alojará el servidor principal de **Sinapsa**, construido como un **Monolito Modular** de bajo consumo de memoria y alta seguridad de tipos.

## Stack Base Planificado
* **Framework HTTP:** `Axum` + `Tower` (middlewares de autenticación, trazabilidad, CORS y *rate limiting*).
* **Runtime Asíncrono:** `Tokio`.
* **Acceso a Datos:** `SQLx` (consultas PostgreSQL verificadas en tiempo de compilación, sin magia de ORMs pesados).
* **Seguridad:** `argon2` (contraseñas), `totp-rs` / `webauthn-rs` (2FA médicos), `hmac` + `sha2` (OTP pacientes e integridad documental `SHA-256`).
* **Almacenamiento de Documentos:** `aws-sdk-s3` (compatible con AWS S3, Cloudflare R2 y MinIO).
* **IA y WhatsApp:** Módulos internos (`ai_assistant`, `whatsapp_bot`, `inbox` y `scribe`) comunicándose por HTTPS con proveedores LLM, de voz a texto y Meta WhatsApp Cloud API.

## Organización Interna Prevista (`src/`)
```text
src/
├── main.rs              # Punto de entrada único
├── config.rs            # Configuración tipada por entorno
├── shared/              # Auth, TenantContext (RLS), AuditLog, S3 Storage, Cola Postgres
└── modules/             # Dominios desacoplados (cada uno con api.rs, domain/service.rs, repo.rs)
    ├── iam/
    ├── tenants/
    ├── patients/
    ├── scheduling/
    ├── ehr_core/
    ├── specialties/     # cardiology, pulmonology, y futuras especialidades
    ├── documents/
    ├── ai_assistant/
    ├── whatsapp_bot/
    ├── inbox/           # Conversaciones y Bandeja de la secretaria
    ├── scribe/          # «Graba y transcribe»
    ├── insurance_forms/ # Post-MVP
    └── billing_gt/      # Post-MVP
```

Consulta el diseño detallado en [`../docs/02-arquitectura-monolito-modular.md`](../docs/02-arquitectura-monolito-modular.md).

## Demo local — Primer hito (Agenda de solo lectura)

### Requisitos previos
- Rust (`cargo` / `rustc`)
- PostgreSQL 17 local (por ejemplo con [`../infra/docker-compose.dev.yml`](../infra/docker-compose.dev.yml))

### Arranque paso a paso (solo loopback)
1. Levantar PostgreSQL local:
   ```bash
   docker compose -f infra/docker-compose.dev.yml up -d
   ```
2. Copiar variables de entorno locales en `backend/`:
   ```bash
   cp backend/.env.example backend/.env
   ```
3. Aplicar migraciones y cargar el *seed* ficticio reproducible (para dos doctores: Dra. Valeria Montes y Dr. Alejandro Rodas):
   ```bash
   cd backend
   cargo run --bin seed
   ```
   *(Alternativamente puedes aplicar `migrations/0001_initial_agenda.sql` y `seeds/demo_seed.sql` directamente con `psql "$DATABASE_URL"`.)*
4. Iniciar el servidor Axum en `127.0.0.1:8080`:
   ```bash
   cd backend
   cargo run --bin sinapsa-backend
   ```

### Endpoints disponibles (solo lectura)
- `GET /api/health`
- `GET /api/appointments?date=YYYY-MM-DD&doctor_id=<uuid>`
  - `date` es opcional (por defecto toma el día civil actual en `America/Guatemala`).
  - `doctor_id` es opcional; la respuesta incluye siempre `doctors` con todos los profesionales activos del centro configurado en `DEMO_TENANT_SLUG` (`clinica-la-reforma`), incluso si alguno no tiene citas en la fecha consultada.
  - Orden cronológico por `starts_at ASC, id ASC`.

### Datos de prueba incluidos en `seeds/demo_seed.sql`
- **Hoy (`America/Guatemala`)**: 6 citas repartidas entre ambos doctores y varios estados.
- **Mañana (`America/Guatemala`)**: 2 citas solo para Dr. Alejandro Rodas (útil para probar el filtro de Dra. Valeria Montes sin citas).
- **Ayer (`23:30–23:55 America/Guatemala`)**: 1 cita nocturna para comprobar el límite civil (`05:30–05:55 UTC` del día siguiente).
- **Fecha fija de ejemplo**: `2026-12-21` (`GET /api/appointments?date=2026-12-21`) con 3 citas vespertinas.

### Verificación
```bash
cd backend
cargo test
# Con PostgreSQL local encendido y DATABASE_URL configurado:
cargo test --test postgres_agenda -- --ignored
```
