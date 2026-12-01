# 08. Análisis de Mercado (Guatemala/LatAm) y Mejoras de Producto

Este documento evalúa críticamente la idea de negocio de **Sinapsa** frente a la realidad del mercado médico privado en Guatemala y Latinoamérica, identifica los **puntos ciegos** que hacen fracasar a otros softwares clínicos y propone **8 mejoras de producto de alto impacto**.

---

## 1. Diagnóstico Honesto de tu Idea: Lo Brillante vs. Los Puntos Ciegos

### ✅ Donde le diste exactamente al clavo
1. **Vendes ahorro y dinero, no "digitalización":** Al médico privado no le duele usar papel o Word; le duele pagar **Q3,800 a Q5,500+/mes por cada secretaria** (especialmente especialistas jóvenes que pasan consulta solo por las tardes al salir del hospital público/IGSS), tener una recepcionista saturada que pierde mensajes, y perder **15% a 30% de sus citas por inasistencias (*no-shows*)**.
2. **Verticalización por Especialidad (Cardiología y Neumología):** El mercado está lleno de expedientes genéricos de "cajas de texto". Un especialista crónico necesita ver tendencias fisiológicas cruzadas con medicamentos; cuando tiene sus datos históricos graficados ahí, el costo de cambiarse a otro software es altísimo (*retención >95%*).
3. **Modelo Tutor/Representante:** En cardiología geriátrica y neumología pediátrica/adulto mayor, quien agenda, paga y administra recetas es el hijo o los padres, no el paciente.

### ⚠️ Los 3 Puntos Ciegos de la Idea Original (Que debemos corregir)

1. **Punto Ciego 1 — El médico ODIA teclear durante la consulta:**
   * Si el módulo de especialidad tiene 30 campos y el chatbot requiere escribir comandos, el doctor sentirá que trabaja para el software y pierde contacto visual con el paciente.
   * **Corrección:** **«Graba y transcribe» desde el teléfono del doctor** (doc 09): el doctor se mueve y a veces usa computadoras ajenas, así que el teléfono es el micrófono y la IA separa los datos de la ficha de la plática.
2. **Punto Ciego 2 — En Guatemala casi ningún paciente abre portales web por iniciativa propia:**
   * Obligar a un paciente o tutor a ir a un navegador, escribir su correo, abrir su bandeja de entrada, copiar un OTP y volver a la web reduce la adopción a menos del 15%. En Guatemala **WhatsApp es el sistema operativo diario**.
   * **Corrección (aplicada en el doc 09):** el paciente vive en **el WhatsApp de su centro**, con el bot de IA y **traspaso a la secretaria** cuando hace falta. El portal web queda como opción post-MVP.
3. **Punto Ciego 3 — "Quitar a la secretaria" dejaba 3 tareas huérfanas en el consultorio físico** (por eso el doc 09 la mantiene y le quita lo repetitivo):
   * ¿Quién le avisa al doctor (que está encerrado examinando a alguien) que ya llegó el siguiente paciente a la sala de espera?
   * ¿Quién cobra y hace la factura FEL de la SAT sin que el doctor pase la incomodidad de cobrar dinero en efectivo o revisar boletas falsas?
   * ¿Quién rellena el hueco cuando alguien cancela a las 2:00 pm por el tráfico de la Roosevelt o Carretera a El Salvador?

---

## 2. Mapa Real de Competencia en Guatemala

| Plataforma | Origen | Precio Aprox. | Fortaleza Principal | Debilidad frente a Sinapsa en Guatemala |
| :--- | :--- | :--- | :--- | :--- |
| **HuliPractice** | Costa Rica | Desde **$55 USD + IVA/mes** (sube con extras) | Buena UX, agenda sólida y directorio *HuliHealth*. | Costos extra por módulos/recordatorios; módulo financiero básico; plantillas clínicas genéricas sin profundidad cardiopulmonar. |
| **Nimbo** | México | **~$75 USD/mes** (*Pro Bundle*) | Interfaz moderna e incluye *Nimbo Scribe* (voz IA). | Pensado para normativa y ecosistema mexicano; no resuelve formularios de aseguradoras guatemaltecas ni flujos bancarios locales. |
| **Medilink** | Chile | Cotización oculta (alto) | Muy completo para grandes clínicas multi-sede e inventarios. | Pesado y costoso para médicos independientes o centros pequeños; más orientado a odontología/estética que a medicina interna compleja. |
| **Doctoralia Pro** | Global | Suscripción mensual media-alta | Excelente vitrina en Google para captar pacientes nuevos. | Es principalmente un directorio + agenda; su expediente clínico es muy básico para especialistas. |
| **Locales GT** (*Medicaby, Asiste Médicos, Toscana, MediCloud*) | Guatemala / Región | Desde **Q99/mes** hasta planes empresariales | Soporte local en Guatemala e integración con **FEL (SAT)**. | Son **generalistas horizontales**: carecen de calculadoras médicas reales, curvas de espirometría/hemodinamia, bot híbrido autónomo y efecto red entre especialistas. |

### Conclusión del Mercado ("El Océano Azul" de Sinapsa)
No intentes competir contra *Toscana* por ser "el recetario de Q99" ni contra *Doctoralia* por ser "las páginas amarillas médicas". Tu espacio ganador es posicionarte como **El Consultorio Autónomo Inteligente para Especialistas en Guatemala ($49–$69 USD/mes todo incluido)**: más barato que *Nimbo/Huli* con todos sus extras, 10 veces más profundo clínicamente que los softwares locales, y diseñado para que **una secretaria atienda a varios doctores** (o el doctor trabaje solo).

---

## 3. Las 8 Mejoras de Producto Recomendadas para Sinapsa

### Bloque A: Para quitarle a la secretaria el trabajo repetitivo
1. **Check-in con QR en Sala de Espera + Pre-Consulta Automática:**
   * Un pequeño acrílico en la sala de espera con un QR. Cuando el paciente llega y lo escanea desde su celular:
     1. El médico y la secretaria ven un indicador discreto en pantalla: `🟢 Paciente de las 4:00 pm en sala`.
     2. El celular invita al paciente a confirmar su NIT para la factura FEL y responder en 2 minutos la escala clínica previa (ej. cuestionario **CAT** de EPOC o **ACT** de Asma).
2. **Cobro Digital sin Fricción (Integración con *Recurrente* + Visión IA de Boletas + FEL):**
   * En Guatemala muchos médicos detestan cobrar personalmente tras dar un diagnóstico serio, y la secretaria pierde tiempo revisando capturas de transferencias. El bot de WhatsApp puede enviar un link de pago local (ej. **Recurrente** / Visanet / NeoNet) o recibir la captura de transferencia (*Banco Industrial, Banrural, BAC*), leer monto y referencia con IA, y dejar listo un botón de 1 clic para emitir la **Factura FEL (SAT)** y enviarla al WhatsApp del paciente.
3. **Lista de Espera Inteligente "Anti-Tráfico" (Rescate de Citas Canceladas):**
   * Si un paciente cancela en el recordatorio matutino, Sinapsa ofrece automáticamente por WhatsApp ese espacio a pacientes en lista de espera para adelantar cita. **Rescatar 1 sola consulta perdida al mes (Q400–Q600) paga el 100% de la mensualidad de Sinapsa.**

### Bloque B: Para enamorar clínicamente al Especialista y Retener Pacientes
4. **«Graba y transcribe» (Escriba Médico con IA de Voz, épica E10):**
   * El médico graba desde su teléfono mientras conversa mirando al paciente; al terminar, el audio se transforma en el borrador SOAP con la evidencia de cada dato, y después llena los campos de Cardiología/Neumología y sugiere CIE-10. Diseño en el doc 09.
5. **Tele-Monitoreo Crónico por WhatsApp entre Consultas (AMPA y Síntomas):**
   * El paciente hipertenso o respiratorio no descarga nada: el bot le pregunta por WhatsApp *"¿Cuánto tuvo de presión hoy en la mañana?"*, el paciente escribe *"132/84"* (o manda foto de la pantalla de su tensiómetro/oxímetro) y ese punto aparece directo en la gráfica de ECharts del cardiólogo o neumólogo, alertando solo si supera umbrales de peligro.
6. **Motor de "Recall" Automático para Pacientes Crónicos:**
   * Cardiología y Neumología dependen de reconsultas cada 3 a 6 meses. El sistema detecta pacientes crónicos que llevan >4–6 meses sin control y les escribe automáticamente por WhatsApp en nombre del doctor para agendar seguimiento, aumentando los ingresos recurrentes de la clínica.

### Bloque C: Ventaja Local y Crecimiento Viral (Product-Led Growth)
7. **Autollenado en 1 Clic de Reclamos de Aseguradoras Guatemaltecas (*El Roble, G&T, PALIG, RPN*), épica E12:**
   * Elimina los 5–8 minutos de volver a llenar a mano el formulario PDF del seguro médico para reembolso al final de cada consulta. *Nice to have*: primera épica después del MVP (sprints S13–S14), con plantillas por aseguradora.
8. **Pase de Interconsulta Digital "Sinapsa" (Tu motor de ventas gratis entre doctores):**
   * Cuando un Neumólogo en Sinapsa refiere un paciente a un Cardiólogo externo (o viceversa, ej. para una evaluación cardiovascular preoperatoria o disnea en estudio), le genera un enlace seguro de interconsulta con resumen clínico, gráficas y estudios. El médico receptor ve una herramienta muy superior a un papel arrugado y tiene un botón directo para crear su propia cuenta en Sinapsa.
