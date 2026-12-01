# Infraestructura y Entorno Local (`infra/`)

Este directorio contendrá la configuración reproducible de desarrollo y despliegue bajo el principio de **cero dependencia propietaria (*Zero Vendor Lock-in*)**.

## Componentes Previstos
* **`docker-compose.dev.yml`:**
  * `PostgreSQL 17` con extensiones `pgvector`, `pg_trgm` y `unaccent` listas para búsquedas rápidas y RAG.
  * `MinIO` (compatible 100% con AWS S3 / Cloudflare R2 para probar carga segura de PDFs y URLs pre-firmadas sin internet ni costos).
  * `Mailpit` (bandeja SMTP local para probar el inicio de sesión con códigos OTP de pacientes y tutores en desarrollo).
* **`docker/`:** `Dockerfile` multi-stage para compilar el binario estático de Rust en una imagen mínima (`debian-slim` / `distroless` de ~30 MB de consumo RAM) desplegable por igual en **AWS Free Plan** durante los primeros 6 meses o en **Hetzner Cloud** en producción comercial.
