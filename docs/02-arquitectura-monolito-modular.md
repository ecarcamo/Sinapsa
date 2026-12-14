# 02. Arquitectura del Sistema: Monolito Modular

El principio rector de **Sinapsa** es construir un **Monolito Modular** (*Modular Monolith*): un único binario desplegable en el backend y una única aplicación web modular en el frontend, con **fronteras internas estrictas por dominio de negocio**.

Esto te da lo mejor de ambos mundos para tu formación como ingeniero:
1. **Simplicidad operativa y bajo costo:** Un solo servidor backend, una sola base de datos PostgreSQL, transacciones ACID reales y cero latencia de red interna.
2. **Código limpio y escalable:** Cada módulo tiene su propia responsabilidad, modelos y casos de uso; si en 3 años un módulo necesita escalar aparte, sus fronteras ya están listas sin reescribir el sistema.

---

## 1. Propuesta de Organización del Repositorio (Monorepo)

En lugar de dividir en `backend/`, `frontend/` y `chatbot/` (lo cual te empujaría prematuramente a microservicios), la estructura recomendada es:

```text
Sinapsa/
├── README.md                        # Índice maestro del proyecto
├── docs/                            # Diseño de arquitectura, dominio clínico, seguridad y roadmap
├── backend/                         # Monolito Modular en Rust (Axum + SQLx + Tokio)
│   ├── Cargo.toml
│   ├── migrations/                  # Migraciones SQL versionadas (PostgreSQL)
│   └── src/
│       ├── main.rs                  # Arranque del servidor, pool de BD y registro de rutas
│       ├── config.rs                # Variables de entorno validadas al inicio
│       ├── shared/                  # Kernel compartido transversal
│       │   ├── auth/                # Middleware de sesión diaria (cierre 03:00 GT), OTP por correo y Passkey opcional
│       │   ├── tenant/              # Contexto Multi-Tenant (Clínica o Médico Individual)
│       │   ├── audit/               # Registro inmutable de auditoría legal
│       │   ├── storage/             # Puerto S3-compatible (AWS S3 / Cloudflare R2 / MinIO)
│       │   ├── jobs/                # Cola ligera de tareas en Postgres (recordatorios, escaneo)
│       │   └── error.rs             # Manejo centralizado y seguro de errores HTTP
│       └── modules/                 # Módulos de Dominio de Negocio
│           ├── iam/                 # Identidad sin contraseñas: personal (Email OTP + sesión diaria + Passkey) y pacientes (OTP)
│           ├── tenants/             # Centros médicos, sedes (con altitud msnm), membresías y roles
│           ├── patients/            # Pacientes, Tutores/Representantes y permisos de visibilidad
│           ├── scheduling/          # Agenda médica, bloques horarios, citas y estados
│           ├── ehr_core/            # Expediente clínico base (SOAP, signos vitales, CIE-10, recetas)
│           ├── specialties/         # Motor extensible de especialidades médicas
│           │   ├── registry.rs      # Contrato (Trait) común para registrar especialidades
│           │   ├── cardiology/      # Módulo Cardiología v1 (calculadoras, eco/ECG, gráficas)
│           │   └── pulmonology/     # Módulo Neumología v1 (espirometría GLI, CAT/ACT, altitud)
│           ├── documents/           # Carga/descarga segura con Pre-signed URLs y hash SHA-256
│           ├── ai_assistant/        # Copiloto IA del doctor + indexación RAG (pgvector) + Tools
│           ├── whatsapp_bot/        # Webhook Meta Cloud API, Embedded Signup por centro, bot con IA
│           ├── inbox/               # Conversaciones (bot/waiting_staff/staff/closed) y Bandeja de la secretaria
│           ├── scribe/              # «Graba y transcribe»: audio por trozos, voz a texto, borrador con evidencia
│           ├── insurance_forms/     # Post-MVP: plantillas PDF de aseguradoras y su llenado
│           └── billing_gt/          # Post-MVP: cobros y FEL SAT
├── frontend/                        # Aplicación Web en React + TypeScript + Vite
│   ├── package.json
│   └── src/
│       ├── app/                     # Router (TanStack Router), guards por rol (doctor, secretaria, admin, paciente)
│       ├── portals/                 # Vistas de alto nivel separadas por Code-Splitting (lazy load)
│       │   ├── doctor-workstation/  # Interfaz densa y rápida para consulta médica + Copiloto IA
│       │   ├── doctor-mobile/       # Teléfono del doctor: agenda del día y «Graba y transcribe» (PWA)
│       │   ├── reception-desk/      # Secretaria: Bandeja de WhatsApp + agenda multi-doctor + cobros
│       │   └── patient-portal/      # Post-MVP: portal móvil opcional para pacientes y tutores
│       ├── features/                # Lógica y componentes por dominio
│       │   ├── agenda/
│       │   ├── inbox/
│       │   ├── scribe/
│       │   ├── ehr/
│       │   ├── specialties/
│       │   │   ├── cardiology/      # Gráficas hemodinámicas (ECharts) y calculadoras CV
│       │   │   └── pulmonology/     # Curvas respiratorias (ECharts/Visx), GOLD, Plan Asma
│       │   └── ai-chat/             # Panel lateral del asistente IA del médico
│       └── shared/                  # Design System (shadcn/ui), cliente API tipado, utilidades
└── infra/                           # Entorno local reproducible y despliegue portable
    ├── docker-compose.dev.yml       # PostgreSQL 17 (+ pgvector) + MinIO (S3 local) + Mailpit (OTP local)
    └── docker/                      # Dockerfiles multi-stage optimizados para producción
```

---

## 2. Diagrama de Arquitectura General (Contenedores y Módulos)

```mermaid
flowchart TB
    subgraph Usuarios["Usuarios y Canales"]
        Doc["👨‍⚕️ Médico / Especialista<br/>(Web escritorio + teléfono, Email OTP / Passkey)"]
        Sec["🧑‍💼 Secretaria / Recepción<br/>(Bandeja web, Email OTP / Passkey)"]
        Pat["🧑 Paciente o Tutor Legal<br/>(Portal opcional, post-MVP, OTP)"]
        WAUser["📱 Paciente en WhatsApp<br/>(Recordatorios, Recetas, Dudas)"]
    end

    subgraph CloudEdge["Frontend Estático (Cloudflare Pages / AWS S3)"]
        SPA["React + TypeScript + Vite<br/>• Workstation y móvil del médico<br/>• Bandeja de la secretaria<br/>• Portal paciente (post-MVP)"]
    end

    subgraph Core["Servidor Principal: Monolito Modular en Rust (Axum + Tokio)"]
        API["Capa HTTP / REST JSON + Middleware Auth & Rate Limit"]
        
        subgraph Modulos["Módulos de Dominio"]
            IAM["iam & tenants<br/>(OTP, Sesión diaria, Passkey, Sedes)"]
            PATM["patients<br/>(Pacientes y Tutores)"]
            SCH["scheduling<br/>(Agenda multi-doctor)"]
            EHR["ehr_core<br/>(SOAP, CIE-10, Recetas)"]
            SPEC["specialties<br/>(Cardiología | Neumología)"]
            DOCM["documents<br/>(Pre-signed URLs + SHA-256)"]
            AI["ai_assistant<br/>(Copiloto Doctor + RAG)"]
            WAB["whatsapp_bot<br/>(Flujos + IA Administrativa)"]
            INB["inbox<br/>(Conversaciones + traspaso a secretaria)"]
            SCR["scribe<br/>(Graba y transcribe)"]
        end

        JOBS["Worker Asíncrono Interno (Tokio + Cola en Postgres)<br/>• Recordatorios programados<br/>• Generación PDF Recetas<br/>• Embeddings RAG"]
    end

    subgraph Persistencia["Capa de Datos Portable"]
        PG[("PostgreSQL 17<br/>• Relacional + RLS<br/>• JSONB (Especialidades)<br/>• FTS + pg_trgm (Búsqueda <5ms)<br/>• pgvector (Memoria IA)")]
        OBJ[("Object Storage S3-Compatible<br/>(AWS S3 / Cloudflare R2)<br/>Bucket Privado Cifrado")]
    end

    subgraph Externos["Proveedores Externos"]
        META["Meta WhatsApp Cloud API"]
        LLM["Proveedor LLM API<br/>(OpenAI / Gemini / Claude)"]
        STT["Proveedor voz a texto<br/>(intercambiable)"]
        EMAIL["Proveedor Email Transaccional<br/>(AWS SES / Resend - Códigos OTP)"]
    end

    Doc -->|HTTPS| SPA
    Sec -->|HTTPS + SSE| SPA
    Pat -->|HTTPS| SPA
    SPA -->|HTTPS API JSON| API
    WAUser <-->|Mensajes / Botones / PDFs| META
    META <-->|Webhook HTTPS + Firma HMAC| API

    API --> IAM & PATM & SCH & EHR & SPEC & DOCM & AI & WAB & INB & SCR
    WAB -->|toda salida a WhatsApp| INB
    JOBS --> WAB & AI & DOCM & SCR & PG
    IAM & PATM & SCH & EHR & SPEC & DOCM & AI & WAB & INB & SCR --> PG
    DOCM <-->|URLs Pre-firmadas| OBJ
    Doc -.->|Subida/Descarga Directa Efímera| OBJ
    Pat -.->|Descarga Autorizada Efímera| OBJ
    AI & WAB & SCR -->|HTTPS JSON Tool Calling| LLM
    SCR -->|audio por trozos| STT
    IAM -->|Envío OTP| EMAIL
```

---

## 3. Reglas de Arquitectura Limpia dentro de cada Módulo

Para que el monolito **nunca se convierta en código espagueti**, cada módulo dentro de `backend/src/modules/<nombre>/` sigue una estructura interna de **3 capas simples** (sin exceso de archivos vacíos):

1. **`api.rs` (Transporte HTTP / DTOs):**
   * Recibe la petición de `Axum`, valida formatos de entrada, extrae el contexto autenticado (`DoctorCtx` o `PortalUserCtx`) y devuelve respuestas JSON. **Prohibido escribir SQL aquí.**
2. **`domain.rs` + `service.rs` (Reglas de Negocio Puras):**
   * Contiene las invariantes médicas y de negocio (ej. *"Un tutor no puede descargar un documento si `shared_with_patient == false`"*, calculadoras de riesgo cardiovascular o clasificación GOLD de EPOC). Es fácil de probar con *unit tests* en milisegundos sin base de datos.
3. **`repo.rs` (Persistencia SQLx):**
   * Única capa que habla con PostgreSQL. Todas las consultas reciben obligatoriamente el `tenant_id` para garantizar aislamiento entre clínicas.

### Regla de Comunicación entre Módulos
* Un módulo **no hace `INSERT` ni `UPDATE` directo en las tablas de otro módulo**.
* Si `whatsapp_bot` necesita confirmar una cita o consultar horarios libres, llama a la interfaz pública (`SchedulingService`) del módulo `scheduling`.
* Si `ai_assistant` necesita buscar antecedentes del paciente para responderle al doctor, llama a `EhrSearchService` respetando el mismo `DoctorCtx` del médico en sesión.
* **Todo mensaje que sale a WhatsApp pasa por `inbox`**, lo mande el bot o la secretaria: así hay un solo historial y un solo lugar que decide quién puede contestar.
* `scribe` no escribe en el expediente: entrega un borrador a `ehr_core`, que solo lo guarda cuando el doctor lo firma.

---

## 4. ¿Cómo soporta tanto a un Centro Médico Multi-Doctor como a un Médico Independiente?

No necesitas dos lógicas distintas. Todo se modela bajo la entidad **`Tenant` (Organización Clínica)**:

* **Caso A — Médico Independiente ("Consultorio Dr. Morales"):**
  * Se crea `1 Tenant` + `1 Sede` + `1 Miembro (Doctor con rol Owner + Clinician)`.
  * En la interfaz web, como solo hay 1 médico en el `Tenant`, los selectores de "filtrar por doctor" se ocultan automáticamente para darle una experiencia ultra limpia.
  * Si en 2 años el Dr. Morales se asocia con un colega, basta con invitar un segundo doctor a su mismo `Tenant` sin migrar un solo dato.
* **Caso B — Centro Médico ("Centro Cardiopulmonar Zona 10"):**
  * Se crea `1 Tenant` + `1 o más Sedes` + `N Doctores` (cada uno con sus especialidades activadas: ej. Dra. Pérez = Cardiología, Dr. Gómez = Neumología) + **secretarias asignadas a los doctores que atienden** + admin del centro. La secretaria ve agenda, contactos, Bandeja y cobros, nunca notas clínicas.
  * El centro médico puede elegir por política de privacidad si el expediente de los pacientes del centro es **compartido entre los especialistas del mismo centro** (ideal para atención integral cardiopulmonar) o **aislado por médico tratante**.

---

## 5. Estrategia de Infraestructura por Etapas (Cero Vendor Lock-in)

```mermaid
flowchart LR
    subgraph Etapa0["Meses 1–2: Desarrollo Local ($0)"]
        Local["PC Local<br/>Docker Compose:<br/>Postgres + MinIO + Mailpit"]
    end

    subgraph Etapa1["Meses 2–6: Piloto y MVP ($0 con AWS Free Plan)"]
        AWS["AWS Free Plan ($200 créditos / 6 meses)<br/>• EC2 / Lightsail con Docker (Rust API)<br/>• RDS Postgres (o Postgres en contenedor)<br/>• AWS S3 + AWS SES<br/>• Sin cobros sorpresa garantizado"]
    end

    subgraph Etapa2["Mes 6+: Producción Comercial"]
        OptA["Opción A (Bajo Presupuesto ~$8–15/mes):<br/>• Hetzner Cloud VPS (Docker Rust + Postgres)<br/>• Cloudflare R2 (PDFs sin costo egress)<br/>• Cloudflare Pages (Frontend $0)<br/>• Backups cifrados automáticos diarios"]
        OptB["Opción B (Si ya facturas >$500/mes y prefieres AWS):<br/>• Upgrade a AWS Paid Plan<br/>• App Runner / ECS + RDS Multi-AZ + S3"]
    end

    Etapa0 --> Etapa1
    Etapa1 --> OptA
    Etapa1 --> OptB
```

### Clave de portabilidad
Para que el paso de **Etapa 1 (AWS)** a **Etapa 2 (Hetzner)** tome menos de una tarde y no requiera reescribir código:
1. **No usar AWS Cognito** para autenticación $\rightarrow$ La autenticación sin contraseñas (Email OTP + sesiones diarias con cierre a las 03:00 a. m. GT + Passkeys opcionales + OTP de pacientes) vive en tu propio módulo `iam` en Rust.
2. **No usar AWS DynamoDB** $\rightarrow$ Todo vive en PostgreSQL estándar.
3. **No usar colas propietarias acopladas** $\rightarrow$ Para recordatorios de citas y tareas asíncronas en MVP, usar una tabla de trabajos en PostgreSQL con `SELECT ... FOR UPDATE SKIP LOCKED` (patrón probado que soporta miles de jobs por minuto sin instalar Redis ni RabbitMQ).
