# Infraestructura y Entorno Local (`infra/`)

Este directorio contiene la configuración reproducible de desarrollo local bajo el principio de **cero dependencia propietaria (*Zero Vendor Lock-in*)**.

## Primer hito (Demo local de agenda)
* **`docker-compose.dev.yml`:**
  * `PostgreSQL 17` (`postgres:17-alpine`) escuchando solo en `127.0.0.1:5432` con zona horaria `America/Guatemala`.

### Comandos locales
```bash
docker compose -f infra/docker-compose.dev.yml up -d
```

Para detener sin borrar los datos:
```bash
docker compose -f infra/docker-compose.dev.yml down
```

## Componentes previstos para hitos posteriores
* `MinIO` (almacenamiento compatible S3 para documentos clínicos).
* `Mailpit` (SMTP local para OTP).
* `docker/` (`Dockerfile` multi-stage para despliegue en AWS / Hetzner).
