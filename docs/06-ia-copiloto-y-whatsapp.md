# 06. Arquitectura del Chatbot de IA y Automatización en WhatsApp

Para que **la secretaria solo atienda lo que de verdad necesita a una persona** (y el doctor sin secretaria pueda operar solo), el sistema automatiza dos frentes muy distintos. Un error grave de arquitectura sería usar "el mismo prompt y los mismos permisos" para ambos.

En **Sinapsa**, diseñamos **dos asistentes estrictamente separados en permisos**, pero construidos sobre el mismo motor limpio dentro del monolito en Rust:

1. **Kura — Asistente Contextual Interno (`ai_assistant`):** Vive integrado en toda la aplicación (ventana flotante redondeada, abierta por clic — `⌘K` queda reservado para búsquedas) y conoce el contexto de la pantalla actual, **estrictamente acotado por el rol autenticado** (`DoctorCtx`, `ReceptionCtx` o `AdminCtx`). Ayuda por texto o voz a consultar, crear y operar la plataforma siempre con confirmación humana para acciones de escritura.
2. **Recepcionista Virtual en WhatsApp (`whatsapp_bot`):** Privilegio mínimo y aislado hacia el exterior. Atiende pacientes 24/7 en **el número de WhatsApp de cada centro** para citas, recordatorios, horarios y entrega de recetas autorizadas, y **pasa la conversación a la secretaria** cuando hace falta.

Un tercer uso de IA, **«Graba y transcribe»** (`scribe`), convierte la consulta grabada en el teléfono del doctor en un borrador de la ficha. Su diseño completo está en el [doc 09](./09-ajustes-secretaria-whatsapp-y-graba-transcribe.md#3-graba-y-transcribe-desde-el-teléfono-del-doctor).

---

## 1. Kura — Asistente Contextual Interno (`modules::ai_assistant`)

Vive como una ventana flotante redondeada accesible por clic desde cualquier pantalla (sin competir con `⌘K`, que queda reservado para búsquedas). Kura conoce el contexto de lo que el usuario está viendo (agenda del día, paciente o expediente abierto) y sirve para **preguntar, crear y ejecutar acciones**; para **documentar la consulta** está «Graba y transcribe».

### Separación estricta por rol (*Tool Calling* con Confirmación Humana)
El LLM no toca la base de datos libremente: solo puede invocar **herramientas tipadas en Rust** permitidas para la sesión autenticada y el `tenant_id` activo:

* **En sesión de Médico (`DoctorCtx`) — Herramientas de Solo Lectura (Ejecución inmediata):**
  * `search_patient_records(patient_id, query)` $\rightarrow$ Usa búsqueda híbrida (`tsvector` + `pgvector` RAG) para responder con citas exactas: *"¿Cuándo le subimos la dosis de Losartán a Don Pedro y qué creatinina tenía?"* (mostrando enlace directo a la nota de aquella fecha para que el médico verifique).
  * `get_schedule_summary(date_range)` $\rightarrow$ *"¿Qué pacientes tengo mañana por la tarde y quiénes faltan por confirmar?"*
  * `extract_lab_or_spirometry_pdf(document_id)` $\rightarrow$ Lee con visión multimodal un PDF de laboratorio externo o reporte de espirómetro y pre-llena los valores numéricos en borrador para que el médico solo revise y acepte.
* **En sesión de Recepción / Secretaría (`ReceptionCtx`) — Solo herramientas administrativas (cero acceso clínico):**
  * Buscar huecos disponibles entre varios doctores, proponer citas nuevas o reprogramaciones, redactar respuestas o seleccionar plantillas de WhatsApp, reenviar recetas ya firmadas y resolver dudas de uso. Las herramientas de expediente clínico ni siquiera se registran en su sesión.
* **En sesión de Admin (`AdminCtx`) — Operación del centro:**
  * Consultar consumo de WhatsApp/usuarios, buscar eventos en la bitácora de auditoría y apoyar configuración operativa (sin acceso clínico).
* **Herramientas de Escritura / Acción (Patrón *Human-in-the-Loop*, obligatorio en todos los roles):**
  * `propose_appointment_change(...)`, `draft_prescription(...)`, `queue_whatsapp_reminder(...)`.
  * **Seguridad crítica:** Cuando el doctor dice *"Muévele la cita a Ana para el viernes a las 11 y avísale por WhatsApp"* (o la secretaria pide agendar una cita), Kura **prepara la acción y muestra una tarjeta de confirmación de 1 clic (`[Confirmar]`)**. Así un malentendido del modelo jamás cancela la cita equivocada ni envía una receta errónea sin el visto bueno final de una persona.

---

## 2. Recepcionista Virtual en WhatsApp (`modules::whatsapp_bot`)

### ¿Por qué una Arquitectura Híbrida (80% Reglas + 20% IA) en vez de 100% IA?
Si pasas cada mensaje de WhatsApp por un LLM:
1. Gastas tokens innecesariamente cuando el paciente solo quería tocar un botón de *"Confirmar cita"*.
2. Corres el riesgo de que alguien intente hacer *Prompt Injection* o que el bot invente políticas de la clínica.

Por eso implementamos un **Enrutador Híbrido sobre Meta WhatsApp Cloud API**:

```mermaid
sequenceDiagram
    actor Pac as Paciente en WhatsApp
    participant Meta as Meta Cloud API
    participant Rust as Módulo whatsapp_bot (Rust)
    participant DB as PostgreSQL
    participant LLM as LLM Rápido (Gemini Flash / GPT-4o-mini)

    Pac->>Meta: Envía mensaje o toca botón interactivo
    Meta->>Rust: POST /api/webhooks/whatsapp (Validado con firma X-Hub-Signature-256)
    Rust->>DB: Identifica Clínica (phone_number_id) y conversación activa

    alt Caso A (80%): Respuesta a Botón Interactivo o Comando Exacto
        Note over Rust,DB: Cero costo de IA - Respuesta en <50ms
        Rust->>DB: Confirma cita / Muestra selector de horarios disponibles (WhatsApp List/Flows)
        Rust->>Meta: Envía confirmación estructurada
    else Caso B (20%): Texto Libre (ej. "¿Atienden sábado? ¿Dónde parqueo?")
        Rust->>Rust: Filtro de Seguridad: ¿Contiene síntomas de urgencia médica?
        alt Síntoma de Alarma ("dolor de pecho", "me ahogo", "desmayo")
            Rust->>Meta: Respuesta inmediata de protocolo de emergencia + teléfono urgencias
            Rust->>DB: Marca la conversación urgente en la Bandeja + alerta al médico
        else Pide humano, tema clínico, queja o el bot no entiende dos veces
            Rust->>DB: Estado WAITING_STAFF + resumen para la secretaria
            Rust->>Meta: «Le comunico con recepción, en breve le atienden»
        else Consulta Administrativa / Horarios / Reagendar
            Rust->>DB: Carga SOLO contexto público de esa clínica (horarios, precios, dirección, slots libres)
            Rust->>LLM: Prompt restringido + Tools administrativas del paciente actual
            LLM-->>Rust: Respuesta breve y amable o acción de agenda
            Rust->>Meta: Responde al paciente en WhatsApp
        end
    end
```

> Si la conversación está en `STAFF` (la atiende una secretaria), el bot no responde: el mensaje solo se guarda y aparece en la Bandeja. Estados y reglas de traspaso: [doc 09, sección 2](./09-ajustes-secretaria-whatsapp-y-graba-transcribe.md#2-whatsapp-por-centro-médico-con-traspaso-a-la-secretaria).

### Funciones Clave del Bot de WhatsApp que le Quitan Trabajo a la Secretaria

1. **Recordatorios Automáticos Inteligentes (24h y 3h antes):**
   * Envía plantilla aprobada (*Utility Template*; confirmar tarifa vigente de Meta para Guatemala) con fecha, doctor, link de **Waze** y 3 botones interactivos:
     * `[✅ Confirmar asistencia]` $\rightarrow$ Marca la cita como confirmada en tiempo real en la agenda del doctor.
     * `[🔄 Cambiar horario]` $\rightarrow$ Despliega automáticamente los próximos 5 espacios libres del doctor en una lista nativa de WhatsApp para elegir sin intervención humana.
     * `[❌ Cancelar]` $\rightarrow$ Libera el espacio inmediatamente para otro paciente.
2. **Envío de Recetas e Indicaciones Post-Consulta:**
   * Al firmar la consulta en Sinapsa, el médico marca *"Enviar receta e indicaciones por WhatsApp"*. El paciente recibe el PDF oficial membretado con código QR y horarios de toma claros.
3. **Respuestas Automáticas 24/7 a Preguntas Frecuentes:**
   * Horarios de atención, costo de primera consulta vs. reconsulta, qué aseguradoras acepta el médico, ubicación exacta, parqueo y preparación previa (ej. *"Recuerde no usar su inhalador broncodilatador X horas antes si su médico indicó espirometría basal"*).
4. **Auto-Agendamiento Guiado:**
   * Pacientes nuevos o recurrentes pueden escribir al número de WhatsApp de la clínica, elegir especialidad/doctor, seleccionar horario disponible y quedar registrados en la agenda con estado `PENDIENTE_CONFIRMACION` o `CONFIRMADA`.

---

## 3. Reglas Estrictas de Seguridad para la IA (`Guardrails`)

Para pasar cualquier revisión ética o auditoría legal:

1. **Cero Diagnóstico o Prescripción Autónoma al Paciente:** El bot de WhatsApp tiene prohibido por sistema interpretar laboratorios, recomendar medicamentos o modificar dosis. Si un paciente pregunta *"Me dio tos con la pastilla, ¿la dejo de tomar?"*, el bot responde que no puede dar indicaciones médicas, **pasa la conversación a la secretaria** con motivo *clínico* (ella decide si se la lleva al doctor) y le avisa al paciente que el equipo del doctor le contestará.
2. **Aislamiento Estricto de Contexto en el Prompt:** Cuando un paciente escribe desde el número `+502 5555-1234`, el backend en Rust solo inyecta en las herramientas del LLM las citas vinculadas a ese teléfono verificado (o tras validar un PIN/fecha de nacimiento antes de reenviar una receta). El LLM **no tiene ninguna herramienta capaz de consultar otros pacientes**, por lo que incluso un ataque sofisticado de *Prompt Injection* no puede extraer expedientes ajenos.
3. **Minimización de Datos Enviados a Proveedores de IA:**
   * Usar únicamente las **APIs empresariales/desarrollador** de OpenAI, Google Vertex/Gemini API o Anthropic (que por contrato **no entrenan sus modelos con los datos enviados por API**).
   * Antes de enviar notas clínicas al Copiloto para resumir o indexar, puedes pseudonimizar identificadores directos innecesarios (como DPI o NIT, que la IA no necesita conocer para resumir la evolución clínica de una hipertensión).
