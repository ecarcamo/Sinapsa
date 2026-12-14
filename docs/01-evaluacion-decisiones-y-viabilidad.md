# 01. Evaluación de Decisiones Técnicas, Mitos y Viabilidad

Este documento responde de forma directa, técnica y sin filtros a cada una de las hipótesis planteadas para **Sinapsa**, distinguiendo qué decisiones son acertadas, cuáles parten de mitos comunes y cómo ajustar el diseño para que el proyecto sea realista, barato de operar y técnicamente impecable.

---

## Resumen Ejecutivo (Semáforo de Decisiones)

| Área | Tu idea inicial | Veredicto | Decisión arquitectónica recomendada |
| :--- | :--- | :--- | :--- |
| **Backend** | Rust (por RAM, costo, rapidez de búsqueda y seguridad anti-hackeo/malware) | **APROBADO CON MATICES IMPORTANTES** | **Rust (`Axum` + `SQLx` + `Tokio`)** es excelente por consumo de RAM (~30 MB) y tipado estricto, **pero** la rapidez de búsqueda la da PostgreSQL y la seguridad web/malware requiere controles adicionales (RLS, validación de archivos, OWASP). |
| **Estructura del repo** | `backend/`, `frontend/`, `chatbot/` | **RECHAZADO (`chatbot/` separado)** | **`backend/`, `frontend/`, `infra/`, `docs/`**. Separar `chatbot/` en otro lenguaje rompe tu meta de un **Monolito Modular** limpio y te obliga a mantener microservicios desde el día 1. |
| **Frontend** | Entre React o Vue (priorizando gráficas flexibles) | **CONFIRMADO: REACT** | **React + TypeScript + Vite** (SPA) con **Apache ECharts + Visx** para gráficas clínicas avanzadas y `shadcn/ui` + `TanStack Query/Router`. |
| **IA Integrada** | Python por ser el estándar de IA | **NEGADO PARA ESTE CASO** | Integrar el módulo `ai_assistant` **dentro del mismo monolito en Rust** consumiendo APIs de LLMs (Tool Calling + RAG con `pgvector` en PostgreSQL). Cero servidores extra en Python. |
| **Bot de WhatsApp** | Evaluar `n8n` | **NEGADO PARA EL CORE** | Módulo nativo `whatsapp_bot` en el monolito conectado directo a **Meta WhatsApp Cloud API**, combinando **flujos deterministas con botones (80%)** + **IA con guardrails (20%)**. |
| **Documentos (PDF/Word)** | ¿Bucket AWS o MongoDB? | **CONFIRMADO: BUCKET S3 (NEGADO MongoDB)** | **Almacenamiento de objetos S3-compatible** (AWS S3 en MVP; Cloudflare R2 al escalar por $0 de transferencia) + metadatos, permisos y hash `SHA-256` en **PostgreSQL**. |
| **Base de datos y búsqueda** | Rápida para expedientes viejos | **CONFIRMADO: POSTGRESQL ÚNICO** | **PostgreSQL** con `tsvector` (Full-Text Search), `pg_trgm` (búsqueda difusa instantánea), `JSONB` (especialidades) y `pgvector` (búsqueda semántica IA). |
| **Infraestructura** | AWS Free Plan 6 meses $\rightarrow$ AWS o Hetzner | **CONFIRMADO (SIN VENDOR LOCK-IN)** | Usar **AWS Free Plan** (hasta $200 USD por 6 meses sin riesgo de cobros accidentales) usando **solo Docker + Postgres + S3 estándar** para poder migrar a **Hetzner (~$6/mes)** en 1 hora si hace falta. |

---

## 1. Juicio Técnico Detallado: ¿Por qué sí o por qué no?

### 1.1 Rust en el Backend: Verdades vs. Mitos

Tu intuición de usar Rust tiene puntos muy fuertes para tu perfil como futuro ingeniero, pero es vital corregir **dos mitos técnicos** antes de escribir una sola línea de código:

#### ❌ Mito 1: *"Con Rust evitamos cualquier hackeo o malware en los documentos legales"*
* **La realidad:** Rust garantiza **seguridad de memoria** (*memory safety*: evita *buffer overflows*, *use-after-free* y *data races*). Eso evita vulnerabilidades de bajo nivel típicas de C o C++.
* **El peligro real en un SaaS médico:** El **99% de las brechas de seguridad en aplicaciones web** son fallos lógicos o de configuración (**OWASP Top 10**) frente a los cuales la seguridad de memoria no hace nada por sí sola:
  1. **Broken Access Control (IDOR):** Olvidar filtrar `WHERE tenant_id = $1` en una consulta y que el Doctor A descargue el expediente de la Clínica B.
  2. **Malware en archivos subidos:** Si alguien sube un archivo `.docx` con macros maliciosas o un PDF con exploit y el médico lo descarga en su PC con Windows, Rust solo habrá transportado esos bytes intactos de forma muy rápida y segura en memoria, pero el médico se infectará igual. Para evitar malware necesitas **validación de *magic bytes***, **almacenamiento aislado sin ejecución**, **conversión/sanitización** y **escaneo antivirus asíncrono (ej. ClamAV)**.
  3. **Prompt Injection en el Chatbot:** Que alguien por WhatsApp engañe al prompt de la IA para extraer horarios privados o información de otro paciente.
* **Dónde Rust SÍ te ayuda muchísimo en seguridad (si lo diseñas bien):** Su **sistema de tipos estricto**. En Rust podemos diseñar tipos como `AuthenticatedDoctor` o `TenantTx` de modo que **el código ni siquiera compile** si intentas consultar un expediente sin haber verificado antes el `tenant_id`, la sesión activa (OTP/Passkey) y haber registrado el evento de auditoría. Eso sí es seguridad por diseño.

#### ❌ Mito 2: *"Rust hará que buscar expedientes viejos sea rápido"*
* **La realidad:** Cuando un médico busca un expediente de hace 5 años entre 500,000 registros, el 99% del tiempo ocurre **dentro del motor de base de datos (PostgreSQL)** leyendo índices en disco/RAM, no en el lenguaje de tu API.
* Una mala consulta SQL sin índices tardará 3,000 ms en Rust, Go o Python. Una buena consulta en PostgreSQL con índices **GIN (`tsvector` + `pg_trgm`)** tardará **2 ms** en cualquiera de ellos. Lo que Rust aporta aquí es latencia ultra predecible (sin pausas de *Garbage Collector*) y serialización JSON rapidísima con `serde`.

#### ✅ Lo que SÍ es 100% cierto a favor de Rust
1. **Eficiencia brutal de RAM y dinero:** Tu monolito compilado en Rust (`Axum` + `Tokio` + `SQLx`) consumirá entre **20 MB y 50 MB de RAM** en reposo. Puedes alojar todo tu backend en el VPS más económico del mercado ($4.50–$6 USD/mes) sin que se caiga por falta de memoria.
2. **Mantenibilidad a largo plazo:** Con `SQLx`, el compilador verifica en tiempo de compilación que tus consultas SQL coincidan exactamente con las columnas y tipos de tu base de datos PostgreSQL. Si cambias una columna, el proyecto no compila hasta que corriges cada lugar afectado.
3. **Advertencia honesta de productividad (El riesgo real):** Aprender el *borrow checker* y programación asíncrona en Rust mientras construyes un sistema grande en solitario **va a ralentizarte las primeras 4 a 8 semanas**.
   * **Regla para no fracasar con Rust:** Escribir *"Rust aburrido y directo"*. Nada de sobre-ingeniería con *macros* propias ni *lifetimes* enredados; usar `Axum`, `SQLx`, estructuras simples con `Clone` donde convenga y mantener el código explícito.

---

### 1.2 ¿Por qué NO usar Python separado para el Chatbot (`chatbot/`)?

Es completamente normal pensar en Python cuando se escucha "Inteligencia Artificial", pero hay una diferencia clave en ingeniería:

1. **Entrenar IA vs. Construir Productos con IA:** Python es obligatorio si vas a entrenar modelos desde cero con PyTorch o hacer ciencia de datos pesada. Para un asistente clínico-administrativo moderno usarás **modelos fundacionales vía API** (OpenAI `gpt-4o-mini` / `gpt-4.1`, Anthropic Claude Haiku/Sonnet o Google Gemini Flash) mediante **Tool Calling (llamada a funciones)** y **RAG (búsqueda semántica)**. Eso es literalmente enviar y recibir JSON tipado por HTTPS.
2. **Separar `chatbot/` destruye tu Monolito Modular:**
   * Si el doctor le dice al chat: *"Agéndale control a Carlos Méndez en 15 días y mándale su receta por WhatsApp"*, el bot necesita ejecutar lógica de negocio transaccional (`scheduling`, `ehr_core`, `whatsapp_bot`, `audit_logs`).
   * Si el chatbot vive en un servidor Python separado, tendrás **dos despliegues**, **~300 MB extra de RAM**, duplicación de validaciones y permisos, y llamadas de red internas entre Python y Rust.
3. **Solución limpia:** El chatbot es un **módulo interno de Rust (`modules::ai_assistant`)**. Cuando el LLM decide invocar la herramienta `crear_cita`, Rust ejecuta directamente la función del servicio de dominio en memoria, respetando exactamente los mismos permisos (RBAC + sesión autenticada) del doctor conectado.

---

### 1.3 ¿Por qué NO usar `n8n` para el Chatbot de WhatsApp?

`n8n` es genial para automatizaciones internas de marketing o prototipos sin código, pero **es una mala pieza central para un SaaS médico multi-clínica auditado legalmente**:

1. **Problema Multi-Tenant:** Cuando tengas 30 clínicas (cada una con sus propios horarios, reglas de cancelación, especialidades y plantillas), mantener esa lógica en cajitas visuales de `n8n` se vuelve inmanejable y propenso a errores humanos.
2. **Riesgo de Auditoría Legal y Privacidad:** Cada mensaje de paciente, síntoma o PDF de receta quedaría guardado en el historial de ejecuciones de `n8n`, creando otro silo de datos médicos sensibles que proteger y auditar.
3. **Consumo de recursos:** Auto-alojar `n8n` consume fácilmente otros **300–500 MB de RAM**.
4. **La API oficial de Meta es muy simple:** Conectar directo con **WhatsApp Cloud API** desde tu backend en Rust requiere literalmente **un endpoint receptor (`POST /api/webhooks/whatsapp`)** y **un cliente HTTP (`POST graph.facebook.com/.../messages`)**. Todo queda versionado en Git, tipado, testeado y auditado en tu propia base de datos.
   *(Nota: Sí puedes usar `n8n` fuera del producto si un día quieres automatizar tu propio embudo de ventas con doctores interesados, pero nunca dentro del flujo clínico).*

---

### 1.4 Frontend: ¿Por qué React gana sobre Vue para Sinapsa?

Ambos son buenos frameworks, pero para **Sinapsa** la elección técnica objetiva es **React + TypeScript + Vite**:

1. **Visualización médica especializada:**
   * Usarás **Apache ECharts** para series de tiempo clínicas densas (presión arterial cruzada con medicamentos, evolución de espirometría con zoom temporal).
   * Usarás **Visx** (librería de primitivas D3 creada por Airbnb exclusivamente para React) cuando necesites dibujar gráficas clínicas no convencionales (bucles flujo-volumen respiratorios, curvas percentilares pediátricas OMS, mapas de riesgo cardiovascular). Vue no tiene un equivalente directo con el nivel de adopción de Visx.
2. **Velocidad para crear formularios complejos por especialidad:** La combinación de `React Hook Form` + `Zod` + `shadcn/ui` (accesibilidad de teclado crítica para que un doctor escriba rápido en consulta sin usar tanto el mouse) + `TanStack Query` es hoy el estándar más productivo de la industria.
3. **SPA con Vite en vez de Next.js:** Como la plataforma del doctor y el portal del paciente requieren inicio de sesión (no necesitan posicionamiento SEO en Google de datos privados), una **SPA estática compilada con Vite** es más simple, más rápida y cuesta **$0 USD/mes** alojarla en Cloudflare Pages o S3.

---

### 1.5 Documentos (PDFs, Word, Imágenes): ¿S3 o MongoDB?

* **Veredicto rotundo: Almacenamiento de Objetos compatible con S3 + Metadatos en PostgreSQL.**
* **Nunca guardes PDFs o Word dentro de MongoDB o PostgreSQL:**
  * Ensucia la memoria caché (RAM) de tu base de datos (que debe estar reservada para índices de búsqueda rápida).
  * Hace que las copias de seguridad (`backups`) pesen decenas de gigabytes y tarden horas en restaurarse ante una emergencia.
* **Estrategia de costo inteligente:**
  * En los primeros 6 meses: **AWS S3** cubierto por tus créditos gratuitos de AWS.
  * Al salir a producción pagada: **Cloudflare R2** (usa exactamente el mismo código y SDK de S3 en Rust con `aws-sdk-s3`, incluye 10 GB gratis y **cobra $0.00 por descarga/egress**, lo cual ahorra mucho dinero cuando los doctores y pacientes abren PDFs constantemente).

---

## 2. ¿Qué tan realista es este proyecto y cómo funcionan los números en Guatemala?

### 2.1 Realismo de Alcance (El mayor riesgo no es técnico, es querer hacer todo el mes 1)
Construir un **ECE + Agenda + WhatsApp con Bandeja de secretaria + IA (Copiloto y «Graba y transcribe») + Módulos de Cardiología y Neumología** es equivalente al trabajo de un equipo pequeño durante varios meses.
* **Es 100% realista** si lo construyes por **capas verticales incrementales** (primero 1 consultorio / centro pequeño con Cardiología y Neumología, luego escalar), apoyándote en un **Monolito Modular** donde no pierdas tiempo configurando microservicios, Kubernetes ni infraestructura compleja.

### 2.2 Economía Unitaria Real (Por qué «una secretaria que atiende a varios doctores» vende en Guatemala)

En Guatemala, contratar una secretaria de clínica a tiempo completo representa para un médico independiente o clínica pequeña entre **Q3,800 y Q5,500+ mensuales** (salario mínimo + bonificación incentivo + IGSS/prestaciones + espacio físico). Muchos médicos jóvenes o que pasan consulta privada por las tardes en torres médicas (Zona 10, Zona 14, Sixtino, Multimédica, Pradera Xela, etc.) **no pueden costear una secretaria propia** o comparten una recepcionista saturada que pierde llamadas. Sinapsa no la reemplaza: el bot absorbe lo repetitivo y la Bandeja le deja solo lo que necesita a una persona, así **una secretaria rinde para 3–4 doctores** y el doctor sin secretaria puede operar solo con el bot (doc 09).

Mira cuánto te cuesta operar tecnológicamente a **1 médico activo (400 citas al mes)** en tu plataforma:

| Componente de Costo Variable por Médico/Mes | Uso estimado (400 citas/mes) | Costo aprox. en USD | Costo aprox. en Quetzales (GTQ) |
| :--- | :--- | :--- | :--- |
| **Meta WhatsApp Cloud API** (referencia 2025: `$0.0113` por plantilla de utilidad; **Meta cambió las tarifas en oct-2026, confirmar en su página oficial antes de fijar precios**) | ~800 plantillas (recordatorios + envío de recetas PDF) + <1,000 respuestas dentro de ventana 24h | **~$9.04 USD** | **~Q70.50 GTQ** |
| **Tokens de IA (LLM API)** (ej. Gemini 2.5 Flash / GPT-4o-mini para dudas en WhatsApp y copiloto del doctor) | ~1,500 interacciones cortas con caché de contexto | **~$1.50 - $3.00 USD** | **~Q12 - Q24 GTQ** |
| **«Graba y transcribe»** (voz a texto + extracción con LLM, doc 09) | ~200 consultas grabadas de 15 min (la mitad de las citas) | **~$10 - $30 USD** | **~Q78 - Q234 GTQ** |
| **Almacenamiento S3 / R2** (PDFs de laboratorios, recetas, estudios) | ~2 GB acumulados de documentos | **~$0.03 - $0.05 USD** | **< Q0.50 GTQ** |
| **Infraestructura base compartida** (VPS Hetzner + Backups cuando salgas de AWS Free Plan, dividida entre ej. 20 médicos) | Fracción de servidor (Monolito Rust + Postgres) | **~$0.50 USD / médico** | **~Q4.00 GTQ** |
| **COSTO TOTAL OPERATIVO POR MÉDICO** | — | **~$11 - $13 USD / mes sin grabación; ~$21 - $43 con grabación** | **~Q87 - Q100 sin grabación; ~Q165 - Q335 con grabación** |

> [!TIP]
> **Conclusión de Negocio:** Si cobras una suscripción SaaS accesible para el mercado guatemalteco de **$49 a $79 USD/mes (Q380 a Q615/mes)** por médico (o planes por centro médico), al centro le cuesta mucho menos que **contratar una segunda secretaria**, y mantienes un **margen bruto de ~75%–80% sin grabación**. «Graba y transcribe» es el costo variable más alto: va con **cupo de minutos al mes** en el plan, o como complemento, para no comerse el margen.
