# 03. Modelo de Datos, Búsqueda Ultrarrápida y Gestión de Documentos

Este documento define cómo estructurar la base de datos en **PostgreSQL 17+** para cumplir tres objetivos simultáneos:
1. Soportar múltiples clínicas, especialidades dinámicas y la relación **Paciente $\leftrightarrow$ Tutor/Representante**.
2. Responder búsquedas sobre **expedientes antiguos en menos de 5 milisegundos**.
3. Almacenar y servir documentos médicos (PDF, Word, imágenes) con **validez de auditoría legal**.

---

## 1. Diagrama Entidad-Relación Principal (Núcleo del Dominio)

```mermaid
erDiagram
    TENANTS ||--o{ CLINIC_LOCATIONS : "tiene sedes"
    TENANTS ||--o{ DOCTOR_MEMBERSHIPS : "integra"
    USERS_STAFF ||--o{ DOCTOR_MEMBERSHIPS : "pertenece"
    DOCTOR_MEMBERSHIPS ||--o{ DOCTOR_SPECIALTIES : "habilita modulos"

    TENANTS ||--o{ PATIENTS : "registra"
    PORTAL_ACCOUNTS ||--o{ PATIENT_ACCESS_GRANTS : "accede como"
    PATIENTS ||--o{ PATIENT_ACCESS_GRANTS : "representado por"

    PATIENTS ||--o{ APPOINTMENTS : "agenda"
    DOCTOR_MEMBERSHIPS ||--o{ APPOINTMENTS : "atiende"

    PATIENTS ||--o{ CLINICAL_ENCOUNTERS : "historial"
    DOCTOR_MEMBERSHIPS ||--o{ CLINICAL_ENCOUNTERS : "firma"
    CLINICAL_ENCOUNTERS ||--o{ CLINICAL_OBSERVATIONS : "registra metricas"
    CLINICAL_ENCOUNTERS ||--o{ SPECIALTY_ASSESSMENTS : "datos modulo"
    CLINICAL_ENCOUNTERS ||--o{ PRESCRIPTIONS : "emite"
    PATIENTS ||--o{ MEDICAL_DOCUMENTS : "adjunta"

    TENANTS {
        uuid id PK
        string slug UK
        string name
        string mode "SOLO_PRACTICE | MEDICAL_CENTER"
        boolean shared_records_within_center
        timestamptz created_at
    }

    CLINIC_LOCATIONS {
        uuid id PK
        uuid tenant_id FK
        string name
        string department_gt
        int altitude_meters "Clave para Neumologia (ej. 1500 GT, 2330 Xela)"
        string address_waze_url
    }

    USERS_STAFF {
        uuid id PK
        string email UK
        string password_hash "Argon2id"
        string role "DOCTOR | RECEPTIONIST | CENTER_ADMIN"
        string totp_secret_enc "2FA obligatorio para todo el personal"
        string colegiado_activo "COLMEDEGUA, solo doctores"
        boolean is_active
    }

    PORTAL_ACCOUNTS {
        uuid id PK
        string phone_e164 UK "Identidad principal: WhatsApp"
        string email "Opcional"
        string full_name
        timestamptz last_otp_login_at
    }

    PATIENT_ACCESS_GRANTS {
        uuid id PK
        uuid portal_account_id FK
        uuid patient_id FK
        string relationship "SELF | MINOR_GUARDIAN | ELDERLY_CAREGIVER | LEGAL_TUTOR"
        boolean can_book_appointments
        boolean can_view_shared_records
        date valid_until "Ej. mayoria de edad 18 anos"
        uuid granted_by_doctor_id FK
    }

    PATIENTS {
        uuid id PK
        uuid tenant_id FK
        string cui_dpi "13 digitos RENAP opcional en menores"
        string nit_billing "Para FEL o CF"
        string full_name
        date birth_date
        string biological_sex
        string phone_whatsapp
        jsonb critical_allergies
        jsonb chronic_conditions
        tsvector search_vector "Indice instantaneo"
    }

    CLINICAL_ENCOUNTERS {
        uuid id PK
        uuid tenant_id FK
        uuid patient_id FK
        uuid doctor_membership_id FK
        uuid appointment_id FK
        string status "DRAFT | SIGNED_LOCKED | AMENDED"
        text subjective_notes
        text objective_notes
        text private_clinical_reasoning "Solo visible al medico"
        text patient_shared_summary "Visible al paciente/tutor si se autoriza"
        boolean share_summary_with_patient
        jsonb cie10_diagnoses
        string integrity_sha256 "Sello al cerrar consulta"
        tsvector search_vector
        timestamptz encounter_at
    }

    CLINICAL_OBSERVATIONS {
        uuid id PK
        uuid tenant_id FK
        uuid patient_id FK
        uuid encounter_id FK
        string metric_code "Ej. bp_systolic, spo2, fev1_pre_l, lvef_pct"
        numeric value_num
        string unit
        string source "IN_CLINIC | PATIENT_HOME | AI_EXTRACTED | AI_SCRIBE"
        timestamptz observed_at
    }

    SPECIALTY_ASSESSMENTS {
        uuid id PK
        uuid tenant_id FK
        uuid encounter_id FK
        string specialty_code "cardiology | pulmonology"
        int schema_version
        jsonb structured_payload "Validado por struct de Rust"
        jsonb computed_scores "Ej. score2, cha2ds2_vasc, gold_group, cat_score"
    }

    MEDICAL_DOCUMENTS {
        uuid id PK
        uuid tenant_id FK
        uuid patient_id FK
        uuid encounter_id FK
        string category "LAB | IMAGING | SPIROMETRY | ECG | PRESCRIPTION | EXTERNAL"
        string s3_object_key
        string mime_type
        bigint size_bytes
        string sha256_hash "Prueba de integridad legal"
        string scan_status "PENDING_SCAN | CLEAN | QUARANTINED"
        boolean shared_with_patient "Control explicito del doctor"
        text extracted_text "Texto indexado para busqueda rapida"
        timestamptz created_at
    }
```

### 1.1 Tablas de la secretaria, WhatsApp y «Graba y transcribe» (doc 09)

```mermaid
erDiagram
    USERS_STAFF ||--o{ RECEPTIONIST_ASSIGNMENTS : "secretaria"
    DOCTOR_MEMBERSHIPS ||--o{ RECEPTIONIST_ASSIGNMENTS : "atendido por"

    TENANTS ||--o{ WA_CHANNELS : "conecta su numero"
    WA_CHANNELS ||--o{ CONVERSATIONS : "recibe"
    PATIENTS |o--o{ CONVERSATIONS : "identificado como"
    CONVERSATIONS ||--o{ MESSAGES : "contiene"
    USERS_STAFF |o--o{ CONVERSATIONS : "duena actual"

    APPOINTMENTS ||--o{ SCRIBE_SESSIONS : "grabada en"
    SCRIBE_SESSIONS ||--o{ SCRIBE_CHUNKS : "audio por trozos"
    SCRIBE_SESSIONS |o--|| CLINICAL_ENCOUNTERS : "borrador de"

    WA_CHANNELS {
        uuid id PK
        uuid tenant_id FK
        string phone_number_id UK "De Meta"
        string waba_id
        boolean coexistence "Sigue usando la app Business"
        string access_token_enc
    }

    CONVERSATIONS {
        uuid id PK
        uuid tenant_id FK
        uuid channel_id FK
        string patient_phone_e164
        uuid patient_id FK "Null si no se identifico"
        string state "BOT | WAITING_STAFF | STAFF | CLOSED"
        uuid owner_staff_id FK "Solo en STAFF"
        string handoff_reason "ASKED_HUMAN | CLINICAL | COMPLAINT | URGENT | NOT_UNDERSTOOD"
        text handoff_summary "Resumen de IA para la secretaria"
        boolean urgent
        timestamptz last_patient_message_at "Ventana de 24 h"
    }

    MESSAGES {
        uuid id PK
        uuid tenant_id FK
        uuid conversation_id FK
        string direction "IN | OUT"
        string author "PATIENT | BOT | STAFF"
        uuid staff_id FK
        string wa_message_id UK "Idempotencia del webhook"
        text body
        string template_name
        uuid document_id FK
        timestamptz created_at
    }

    SCRIBE_SESSIONS {
        uuid id PK
        uuid tenant_id FK
        uuid appointment_id FK
        uuid encounter_id FK
        string status "RECORDING | PROCESSING | DRAFT_READY | SIGNED | FAILED"
        timestamptz consent_recorded_at
        jsonb transcript "Texto con hablante y segundos"
        jsonb extraction "Campos propuestos con evidencia"
        timestamptz audio_deleted_at
    }

    SCRIBE_CHUNKS {
        uuid id PK
        uuid session_id FK
        int seq
        string s3_object_key
        timestamptz uploaded_at
    }
```

- **`MESSAGES.wa_message_id` es único:** Meta puede reenviar el mismo webhook; así un mensaje nunca se guarda dos veces.
- **`CONVERSATIONS.state` se cambia con `UPDATE … WHERE state = <esperado>`:** si dos secretarias tocan «Tomar» a la vez, solo una gana.
- **Los trozos de audio se borran** al firmar la consulta; queda `audio_deleted_at` como prueba para auditoría.
- **El paciente se identifica por teléfono:** un número sin paciente vinculado queda con `patient_id` nulo y el bot no le da datos de nadie hasta que la secretaria lo vincule o el paciente se valide.

---

## 2. Cómo Funciona el Modelo Paciente + Tutor (Sin Duplicar Cuentas)

Uno de los puntos más valiosos de tu diseño de negocio es contemplar niños, adultos mayores o pacientes incapacitados:

1. **Separación entre Identidad de Acceso (`portal_accounts`) y Sujeto Clínico (`patients`):**
   * Un bebé de 2 años o un abuelo de 88 años **es un registro en `patients`**, pero no necesita correo electrónico propio.
   * La hija adulta (ej. *María López*) tiene **una sola cuenta en `portal_accounts`** ligada a **su número de WhatsApp** (el correo es opcional). Cuando escribe al WhatsApp del centro, el bot sabe por quién puede preguntar.
   * Mediante `patient_access_grants`, María tiene acceso autorizado a:
     * Su propio expediente (`relationship = SELF`)
     * Su hijo menor (`relationship = MINOR_GUARDIAN`)
     * Su padre adulto mayor (`relationship = ELDERLY_CAREGIVER`)
2. **Experiencia del tutor (WhatsApp primero; portal post-MVP):**
   * En WhatsApp, el bot le pregunta *«¿La cita es para usted, para Mateo o para Don Jorge?»*.
   * En el portal opcional, María entra con un código OTP por WhatsApp o correo (cero contraseñas que recordar).
   * Arriba en la pantalla ve un selector claro: **`👤 Viendo perfil de: Don Jorge López (Tutor autorizado)`**.
3. **Privacidad controlada por el Médico:**
   * Por defecto, nada sensible se expone al portal sin autorización.
   * Al cerrar la consulta, el doctor tiene un interruptor claro:
     * ✅ *Compartir receta e indicaciones post-consulta con paciente/tutor* (por defecto activado).
     * ⬜ *Compartir resumen de consulta / documentos adjuntos específicos* (decisión explícita por documento con `shared_with_patient`).
     * 🔒 *Notas clínicas privadas (`private_clinical_reasoning`)*: **jamás** viajan al API del portal del paciente bajo ninguna circunstancia.

---

## 3. Arquitectura de Búsqueda Ultrarrápida en Expedientes Viejos

Para que un doctor encuentre en **milisegundos** un expediente o nota clínica de hace 8 años sin pagar motores externos caros como Elasticsearch:

### Nivel 1: Búsqueda de Pacientes Tolerante a Errores Ortográficos (`pg_trgm` + `unaccent`)
En Guatemala es común buscar apellidos compuestos, tildes omitidas o números parciales de DPI/teléfono (*"Pérez" vs "Perez"*, *"Xicará"*, *"Ixchop"*).
* Activamos las extensiones nativas de PostgreSQL `unaccent` y `pg_trgm` (trigramas) con un índice **GIN** filtrado por `tenant_id`.
* Resultado: Buscar `"juan peres 4521"` entre 200,000 pacientes responde en **~1 a 3 ms** mientras el doctor escribe.

### Nivel 2: Búsqueda Exacta y Clínica en Consultas y Documentos Antiguos (`tsvector`)
* Tanto `clinical_encounters` como `medical_documents` mantienen una columna generada `search_vector` (`tsvector` con diccionario `spanish` + `unaccent`) que indexa:
  * Motivo de consulta, notas subjetivas/objetivas, diagnósticos CIE-10, medicamentos recetados y el texto extraído de PDFs de laboratorio.
* Índice compuesto **GIN** sobre `(tenant_id, search_vector)` + índice **B-Tree** sobre `(tenant_id, patient_id, encounter_at DESC)` para cargar la línea de tiempo cronológica de un paciente al instante.

### Nivel 3: Búsqueda Semántica por Significado Médico (`pgvector` para el Chatbot del Doctor)
* Un doctor puede preguntarle a su asistente IA: *"¿Alguna vez este paciente tuvo intolerancia a estatinas o tos por enalapril?"* aunque en la nota vieja de hace 4 años el doctor haya escrito *"presentó mialgias con atorvastatina"*.
* La tabla `encounter_embeddings` (usando la extensión **`pgvector`** dentro del mismo PostgreSQL con índice **HNSW**) encuentra la relación semántica entre *"intolerancia a estatinas"* y *"mialgias con atorvastatina"* en milisegundos.

---

## 4. Flujo Seguro de Documentos (PDFs, Word, Imágenes) en Bucket S3/R2

Guardar documentos médicos auditables requiere que tu servidor en Rust **no se sature pasando archivos grandes por memoria**, pero mantenga **control total de seguridad y trazabilidad**:

```mermaid
sequenceDiagram
    actor U as Médico / Paciente Autorizado
    participant API as Backend Rust (Axum)
    participant DB as PostgreSQL (Metadatos + Audit)
    participant S3 as Bucket Privado (AWS S3 / R2)
    participant Worker as Worker Interno (Validación)

    Note over U,S3: 1. SUBIDA DE DOCUMENTO (Ej. PDF de Laboratorio o Word)
    U->>API: POST /api/documents/upload-intent (nombre, tamaño, paciente_id)
    API->>API: Verifica JWT + 2FA + Permiso en Tenant + Límite de tamaño
    API->>S3: Genera Pre-signed PUT URL (válida por 120 seg, ruta aislada en cuarentena)
    API-->>U: Devuelve { upload_url, document_id }
    U->>S3: PUT binario directo por HTTPS (no consume RAM del backend Rust)
    U->>API: POST /api/documents/{id}/confirm
    API->>Worker: Encola verificación de archivo
    Worker->>S3: Lee cabecera (magic bytes), calcula hash SHA-256, escanea malware y extrae texto
    Worker->>DB: Guarda SHA-256, cambia estado a CLEAN e indexa texto para búsqueda

    Note over U,S3: 2. CONSULTA / DESCARGA AUDITADA LEGALMENTE
    U->>API: GET /api/documents/{id}/view
    API->>DB: Verifica rol (Doctor del Tenant o Paciente/Tutor con shared_with_patient = true)
    API->>DB: INSERT en audit_logs (usuario, rol, IP, document_id, sha256, timestamp)
    API->>S3: Genera Pre-signed GET URL efímera (válida por 60 segundos)
    API-->>U: Devuelve URL temporal firmada
    U->>S3: Visualiza documento en visor seguro
```

### ¿Qué hacer específicamente con archivos Word (`.docx`)?
* Los médicos a veces tienen informes antiguos en Word.
* **Recomendación de seguridad e inmutabilidad legal:** Permitir subir `.docx`, validarlo en cuarentena y **generar automáticamente una copia de visualización en PDF** (o extraer su contenido estructurado), conservando el archivo original con su hash `SHA-256` solo para respaldo. Así el médico siempre visualiza PDFs rápidos e inmutables en el navegador sin descargar archivos de Office potencialmente peligrosos a su computadora.
