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
