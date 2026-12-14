# 04. Seguridad Grado Médico, Auditoría Legal y Mercado de Guatemala

Dado que **Sinapsa** manejará información clínica confidencial y documentos con implicaciones médico-legales, la seguridad no puede ser un "parche al final": debe formar parte de los cimientos de la arquitectura. Además, este documento aterriza las regulaciones locales y las funcionalidades extra diseñadas específicamente para **ganar en el mercado médico de Guatemala**.

---

## 1. Arquitectura de Seguridad y Protección ante Auditorías Legales

### 1.1 Autenticación Diferenciada por Perfil de Riesgo

| Actor | Método de Acceso | Detalles Técnicos de Seguridad |
| :--- | :--- | :--- |
| **Personal del centro: doctores, secretarias y administradores** | **Sin contraseñas: OTP por correo + sesión diaria hasta las 03:00 a. m. GT (+ Passkey opcional)** | • **Acceso principal por correo (Email OTP):** código numérico criptográficamente aleatorio de **6 dígitos**, vigencia corta (**5 minutos**), máximo **3 intentos**, almacenado solo como hash **HMAC-SHA256** con *rate limiting* por IP y por correo.<br/>• **Sesión diaria con cierre de madrugada:** cookie `HttpOnly; Secure; SameSite=Lax` ligada a tabla `sessions` en PostgreSQL cuyo `expires_at` se fija a la próxima **03:00 a. m. hora de Guatemala (`America/Guatemala`)** (si inicia entre 01:00 y 03:00 a. m., vence al corte del día siguiente). Así nunca corta en media consulta diurna ni durante firmas nocturnas, y es revocable desde servidor («Cerrar sesión en otros dispositivos»).<br/>• **Alerta automática por dispositivo nuevo:** notificación por correo con botón de revocación inmediata cuando se detecta un acceso desde un navegador/dispositivo nuevo, más registro en `audit_logs`.<br/>• **Passkeys (WebAuthn) opcionales:** huella/Face ID/Windows Hello para entrar en un toque desde la laptop del consultorio o **desde el teléfono del doctor** («Graba y transcribe»).<br/>• **La secretaria y el admin del centro no tienen permiso de leer notas clínicas, diagnósticos ni resultados**: lo bloquean el rol en Rust y las políticas RLS, no solo la interfaz. |
| **Pacientes y Tutores Legales** | **WhatsApp primero; portal opcional con código OTP** (sin contraseña) | • Código numérico criptográficamente aleatorio de **6 dígitos**, con vigencia corta (**5 a 10 minutos**) y máximo **3 intentos** antes de invalidarse.<br/>• Se guarda únicamente el **hash HMAC-SHA256** del OTP en base de datos, nunca el código en texto plano.<br/>• *Rate limiting* por IP y por correo/teléfono para evitar bombardeo de correos o fuerza bruta.<br/>• **Adaptación clave para Guatemala:** Permitir envío del OTP por **Correo Electrónico** y opcionalmente por **plantilla de autenticación de WhatsApp** (muchos pacientes mayores o del interior del país usan WhatsApp a diario pero rara vez abren su correo). |

### 1.2 Defensa en Profundidad contra Fugas entre Clínicas (Multi-Tenant Isolation)
Para garantizar que el Doctor de la Clínica A **jamás** pueda ver un paciente de la Clínica B ni siquiera por un bug humano en una consulta SQL:
1. **Nivel Aplicación (Rust):** El `tenant_id` nunca se lee del JSON que envía el navegador; se extrae únicamente de la sesión/token firmado en el servidor.
2. **Nivel Base de Datos (PostgreSQL Row-Level Security - RLS):** Activamos políticas `ENABLE ROW LEVEL SECURITY` en todas las tablas clínicas (`patients`, `clinical_encounters`, `medical_documents`, `prescriptions`). Al iniciar cada transacción en Rust, se fija `SET LOCAL app.current_tenant_id = '<uuid>'`. Si una consulta olvida el filtro, PostgreSQL devuelve cero filas automáticamente.

### 1.3 Inmutabilidad Clínica y Bitácora de Auditoría Legal (`audit_logs`)
En una auditoría médico-legal (por ejemplo, una disputa sobre qué se recetó o qué decía una nota de evolución en cierta fecha), **un expediente médico firmado NO puede editarse ni borrarse silenciosamente**:

1. **Ciclo de vida del encuentro clínico** (un borrador de «Graba y transcribe» entra como `DRAFT` y nunca se firma solo):
   * `DRAFT` (en borrador durante la consulta).
   * `SIGNED_LOCKED` (al finalizar la consulta: se calcula un sello criptográfico **`SHA-256`** sobre el contenido + fecha + ID del médico y el registro queda bloqueado contra `UPDATE`/`DELETE` mediante *triggers* en PostgreSQL).
   * `AMENDED` (Fe de erratas / Nota aclaratoria): Si el médico necesita corregir o ampliar algo horas o días después, el sistema crea una **adenda vinculada** con fecha y motivo, conservando intacta la versión original firmada (exactamente como exige la praxis médico-legal).
2. **Tabla `audit_logs` *Append-Only*:**
   * Registra quién (`actor_id`, `actor_type`: doctor, paciente, tutor, asistente IA), desde qué IP/dispositivo, en qué segundo exacto leyó, creó, exportó o compartió un expediente o documento.
   * El usuario de base de datos de la aplicación solo tiene permisos `INSERT` y `SELECT` sobre `audit_logs` (tiene prohibido `UPDATE` y `DELETE` a nivel motor PostgreSQL).

### 1.4 Grabaciones de consulta («Graba y transcribe»)
* **Consentimiento verbal del paciente** antes de cada grabación, registrado con quién y cuándo (`scribe_sessions.consent_recorded_at`). Se suma al consentimiento digital de la sección 2, punto 4.
* **El audio es temporal:** se borra al firmar la consulta (o a los 7 días si no se firma). Se guarda el texto aprobado por el doctor.
* El proveedor de voz a texto se contrata por **API empresarial sin entrenamiento con los datos** y, si lo ofrece, con retención cero.
* La bitácora registra quién grabó, quién escuchó o leyó la transcripción y cuándo se borró el audio.

### 1.5 Cifrado de Datos
* **En tránsito:** TLS 1.3 obligatorio en todas las conexiones.
* **En reposo:** Discos de base de datos y buckets S3 cifrados con `AES-256`, más **cifrado a nivel de aplicación (`AES-256-GCM`)** para secretos críticos guardados en BD (como tokens de integración de WhatsApp/FEL y claves externas).

---

## 2. Marco Normativo Aplicable en Guatemala

Aunque Guatemala no tiene una ley idéntica a HIPAA (EE. UU.), tu plataforma debe alinearse desde el día 1 con cuatro pilares legales vigentes en el país:

1. **Código de Salud (Decreto 90-97 del Congreso) y Regulación del MSPAS (DRVCS):**
   * Exige custodia confidencial de los registros clínicos en establecimientos privados y trazabilidad del acto médico.
   * **Diferenciación crítica en Recetas Médicas:**
     * **Recetas ordinarias (antihipertensivos, inhaladores, antibióticos comunes, etc.):** Pueden generarse digitalmente en PDF membretado con nombre completo del médico, especialidad, dirección/teléfono de sede, **número de Colegiado Activo (COLMEDEGUA)**, fecha, datos del paciente y **código QR de verificación de autenticidad**.
     * **Medicamentos controlados (Estupefacientes y Psicotrópicos):** La normativa del MSPAS exige formularios/recetas especiales controladas. El sistema debe detectar principios activos controlados en el catálogo y mostrar una alerta al médico indicando que requiere el talonario/formato oficial del MSPAS, registrando el número de folio en el expediente.
2. **Secreto Profesional (Código de Ética del Colegio de Médicos y Cirujanos de Guatemala - COLMEDEGUA):**
   * Respalda arquitectónicamente tu decisión de que el paciente o tutor solo vea en su portal **lo que el médico autoriza compartir** y que el bot de WhatsApp no revele diagnósticos sensibles a terceros no verificados.
3. **Ley para el Reconocimiento de las Comunicaciones y Firmas Electrónicas (Decreto 47-2008):**
   * Otorga validez jurídica a los documentos electrónicos e integridad de mensajes de datos en Guatemala. Diseñar el módulo de documentos para soportar en el futuro **Firma Electrónica Avanzada** (certificados emitidos por prestadores acreditados en el Registro de Prestadores de Servicios de Certificación del MINECO) pondrá a Sinapsa un paso adelante en auditorías formales.
4. **Protección de Datos y *Habeas Data* (Art. 31 de la Constitución Política de la República):**
   * Registrar en la primera atención un **Consentimiento Informado Digital** claro (se puede aceptar con un botón en WhatsApp) que autorice el tratamiento del expediente electrónico, el envío de recordatorios y recetas por WhatsApp o correo, y la **grabación de consultas** para su transcripción.

---

## 3. Diferenciadores "Killer" para Competir y Ganar en Guatemala

Competidores regionales que operan en Guatemala (como *HuliPractice* o *Nimbo*) son buenos sistemas generales, pero suelen fallar o quedarse cortos en las fricciones cotidianas específicas del médico guatemalteco. Agregar estos módulos (de forma progresiva en el roadmap) convertirá a **Sinapsa** en una herramienta difícil de igualar localmente:

### 🏆 Diferenciador 1: Autollenado en 1 Clic de Formularios de Aseguradoras Guatemaltecas *(nice to have, épica E12, primera después del MVP)*
* **El dolor real:** En clínicas privadas de Guatemala (Zona 10, Zona 14, Carretera a El Salvador, Xela, Antigua), una enorme proporción de pacientes de cardiología y neumología usan seguros médicos por **reembolso o red** (*Seguros El Roble / RobleMed*, *Seguros G&T*, *Aseguradora General / RPN*, *Pan-American Life - PALIG*, *Seguros Universales*). El médico pierde de **5 a 8 minutos al final de cada consulta** volviendo a escribir a mano en el PDF de la aseguradora la fecha de inicio de síntomas, el diagnóstico CIE-10, la evolución, los estudios solicitados y su número de colegiado.
* **La solución en Sinapsa:** Como el doctor ya llenó la consulta en Sinapsa, un botón **`📄 Generar Formulario Aseguradora (El Roble / G&T / PALIG)`** estampa automáticamente esos datos sobre la plantilla PDF oficial de la aseguradora lista para firmar y enviar al paciente por WhatsApp junto con su receta. **Solo esta función puede convencer a un especialista de cambiarse a tu plataforma.** Cada aseguradora es una **plantilla** (PDF oficial + mapa de campos + versión), así que sumar una nueva es configuración, no código. Diseño en el doc 07, épica E12.

### 🏆 Diferenciador 2: Conciliación Asistida de Pagos Locales + Emisión FEL (SAT) en 1 Clic
* **El dolor real:** ¿Quién cobra y quién hace la factura de la SAT sin que la secretaria vuelva a teclear todo? En Guatemala los médicos están obligados al régimen **FEL (Factura Electrónica en Línea)**, y los pacientes pagan con transferencia bancaria (*Banco Industrial, Banrural, BAC, BAM*) enviando captura de pantalla de la boleta por WhatsApp, con link de tarjeta (*Visanet / NeoNet / Recurrente*) o en efectivo.
* **La solución en Sinapsa (Fase 2/3):**
  1. El paciente envía la foto de la boleta de transferencia de Banco Industrial/Banrural al WhatsApp del bot.
  2. La IA multimodal extrae banco, monto, fecha y número de referencia y le muestra **a la secretaria en la Bandeja** (o al doctor, si trabaja solo) una notificación limpia: *"Pago detectado Q500.00 (Ref. BI #893412) — [Confirmar y Emitir FEL]"*.
  3. Al tocar un botón, el módulo `billing_gt` valida el **NIT** (o CUI/CF) ante un certificador FEL guatemalteco (*Infile, Digifact o Megaprint*), emite el DTE y el bot le manda el PDF de la factura FEL al paciente por WhatsApp automáticamente. **Cero doble digitación en el portal de la SAT.**

### 🏆 Diferenciador 3: Receta Digital con Código QR Verificable para Farmacias y Enlace de Entrega
* Cada receta PDF enviada por WhatsApp incluye un **código QR único** (`sinapsa.gt/verificar/<token>`). Cuando el paciente muestra su celular o reenvía el PDF al WhatsApp de domicilio de *Farmacias Meykos, Galeno, Cruz Verde o Batres*, el dependiente puede escanear el QR y comprobar que la receta es auténtica, vigente, emitida por un médico con Colegiado Activo y que la dosis no fue alterada en Photoshop por el paciente.

### 🏆 Diferenciador 4: Parametrización Clínica por Altitud de Guatemala y Ubicación Waze
* **Clínico:** Ajustar valores esperados de oximetría ($\text{SpO}_2$) y gasometría según la altitud real de la clínica (1,500 msnm en Ciudad de Guatemala vs. 2,330 msnm en Quetzaltenango vs. nivel del mar en Escuintla).
* **Operativo:** En Guatemala el tráfico es crítico; los recordatorios automáticos de WhatsApp incluyen botón directo de **Waze / Google Maps**, torre, nivel, número de clínica e instrucciones de parqueo para reducir llegadas tarde e inasistencias.
