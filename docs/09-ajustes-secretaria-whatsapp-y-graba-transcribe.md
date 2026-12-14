# 09. Ajustes de producto: la secretaria se queda, WhatsApp por centro y «Graba y transcribe»

> Registro de tres decisiones del 30-nov-2026. Los documentos 01–08 ya se ajustaron a ellas; si aun así algo choca, manda este. Las decisiones:
> 1. Sinapsa **ya no promete quitar a la secretaria**: le quita casi todo el trabajo repetitivo.
> 2. El paciente vive en **WhatsApp**, con un bot de IA por centro médico y **traspaso a la secretaria** cuando hace falta.
> 3. El doctor dicta o graba la consulta **desde su teléfono** («Graba y transcribe») y la IA separa lo que sirve para la ficha de lo que no.

---

## 1. Nuevo posicionamiento: «la secretaria que vale por tres»

**Por qué el cambio es correcto:**
- En Guatemala casi todo centro médico ya tiene secretaria o recepcionista. Venderle a un centro que despida a alguien es venta difícil, y la secretaria es quien más usa el software: si ella lo rechaza, el centro lo deja.
- Las tareas físicas no desaparecen: recibir al paciente, cobrar, emitir la factura FEL, atender al que llega sin cita. El punto ciego 3 del doc 08 se resuelve con ella, no contra ella.
- **Nuevo argumento de venta:** *una secretaria con Sinapsa atiende a 3–4 doctores en vez de a 1*, y el doctor independiente sin secretaria puede seguir funcionando solo con el bot. Las dos cosas son ciertas a la vez.

**Qué le quitamos a la secretaria (lo hace el bot o el sistema):** confirmar citas, recordar, reagendar, contestar horarios, precios, dirección y aseguradoras, mandar recetas e indicaciones, perseguir a los que faltan y llenar huecos con la lista de espera.

**Qué le queda (y le facilitamos):** las conversaciones que el bot no debe resolver, la recepción y el cobro, y las excepciones de agenda.

### Roles (mínimo privilegio)

| Rol | Ve | No ve | Acceso |
| :--- | :--- | :--- | :--- |
| **Doctor** | Todo lo de sus pacientes, incluido el expediente clínico | Expedientes de otros doctores (salvo que se compartan) | Email OTP (sesión diaria) / Passkey |
| **Secretaria / recepción** | Agenda de los doctores que atiende, datos de contacto y demográficos, bandeja de WhatsApp, cobros | **Notas clínicas, diagnósticos, resultados** | Email OTP (sesión diaria) / Passkey |
| **Admin del centro** | Configuración, usuarios, facturación del plan | Expedientes clínicos | Email OTP (sesión diaria) / Passkey |
| **Paciente / tutor** | Su propia información vía WhatsApp (y el portal, opcional) | Todo lo demás | OTP |

La secretaria **no** debe poder leer el expediente: se aplica en el backend (permiso por rol + Row-Level Security), no solo ocultándolo en la UI.

---

## 2. WhatsApp por centro médico, con traspaso a la secretaria

### 2.1 Un número por centro

- Cada centro conecta **su propio número** de WhatsApp a Sinapsa. El paciente le escribe «a la clínica», no a Sinapsa.
- Sinapsa se registra como **Tech Provider de Meta** y cada centro se conecta en minutos con **Embedded Signup** (el botón «Conectar WhatsApp» de Meta, dentro de nuestro panel). Usar la versión 4: Meta deprecará la v2 el 15-oct-2026.
- **Coexistencia:** si el centro ya usa *WhatsApp Business* (la app) en ese número, Meta permite conectarlo a la API **sin perder la app ni el historial**. La secretaria podría seguir con el teléfono de la clínica mientras se acostumbra a la bandeja de Sinapsa. Condiciones: el número debe venir de la app Business (no de otra API) y hay límites por portafolio; confirmarlo en el piloto.
- **Plan B si coexistencia no funciona para un centro:** número nuevo dedicado a la API, y el número viejo responde con un mensaje automático que redirige.

### 2.2 Estado de cada conversación

Cada conversación (centro + teléfono del paciente) está en **uno** de estos estados. Es lo que evita que el bot y la secretaria contesten a la vez:

```mermaid
stateDiagram-v2
    [*] --> bot
    bot --> waiting_staff: el bot pide humano
    waiting_staff --> staff: una secretaria la toma
    bot --> staff: la secretaria interviene sola
    staff --> bot: la secretaria la devuelve o pasan N horas sin actividad
    staff --> closed: resuelta
    bot --> closed: resuelta
    closed --> bot: el paciente vuelve a escribir
```

- **`bot`**: responde la IA (con las reglas y límites del doc 06).
- **`waiting_staff`**: el bot dejó de contestar, le dijo al paciente *«Le comunico con recepción, en breve le atienden»* y la conversación sube a la cola de la secretaria.
- **`staff`**: la conversación tiene **dueña** (una secretaria concreta). El bot está en silencio. Si otra secretaria la abre, la ve en solo lectura con el nombre de quien la lleva.
- **`closed`**: resuelta; si el paciente escribe de nuevo, vuelve al bot.

### 2.3 Cuándo el bot pasa a la secretaria

| Disparador | Ejemplo |
| :--- | :--- |
| El paciente lo pide | «quiero hablar con alguien», botón `[Hablar con recepción]` |
| Tema que el bot no debe tocar | pregunta clínica, queja, cobro disputado, cambio de aseguradora |
| El bot no entiende dos veces seguidas | respuestas confusas, audio que no se pudo transcribir |
| Paciente no identificado quiere algo sensible | pide receta o resultados sin validar identidad |
| Fuera de lo que el bot sabe del centro | pregunta que no está en la información del centro |

**Urgencias** (dolor de pecho, falta de aire, desmayo): el bot responde **primero** el protocolo de emergencia (doc 06) y **además** marca la conversación como urgente para la secretaria y el doctor. No espera a que alguien la tome.

**Fuera de horario de recepción:** el bot avisa *«recepción le contesta mañana desde las 8:00»*, deja la conversación en `waiting_staff` y sigue resolviendo lo automático (citas, horarios).

### 2.4 Módulo de la secretaria: «Bandeja»

Una pantalla, pensada para estar abierta todo el día:

1. **Cola de conversaciones**, ordenada por urgencia y tiempo de espera, con etiqueta de motivo (*receta*, *queja*, *cobro*, *urgente*…).
2. **Resumen automático al traspaso:** la secretaria no lee 40 mensajes; arriba ve *«Doña Ana quiere mover su cita del viernes con el Dr. López, pregunta si aceptan El Roble»*.
3. **Ficha lateral del paciente:** próximas citas, saldo pendiente, tutor, doctor tratante. **Sin datos clínicos.**
4. **Acciones de un clic dentro del chat:** agendar o mover cita, mandar link de pago, reenviar receta ya firmada por el doctor, adjuntar archivo.
5. **Respuestas sugeridas** por la IA que la secretaria edita antes de mandar. Nunca se envían solas.
6. **Botón «Devolver al bot»** y **botón «Tomar conversación»** en cualquier chat que esté con el bot.
7. **Escribir primero** al paciente: dentro de las 24 h desde su último mensaje se manda texto libre; fuera de esa ventana WhatsApp exige una **plantilla aprobada** (la UI lo explica y ofrece plantillas, no deja fallar el envío).
8. **Notificaciones** en el navegador y un indicador en la pestaña cuando entra algo a la cola.

**Técnicamente** (sin salir del monolito): el webhook de Meta guarda cada mensaje en PostgreSQL; la bandeja recibe los mensajes nuevos en tiempo real por **SSE** o WebSocket desde Axum. Al principio basta `LISTEN/NOTIFY` de PostgreSQL para avisar al proceso; nada de colas externas hasta que haga falta.

### 2.5 Costos de WhatsApp a revisar

Las tarifas de Meta cambiaron varias veces entre 2025 y 2026, y en lo que encontramos las fuentes se contradicen sobre si responder dentro de la ventana de 24 h sigue siendo gratis. **Antes de fijar precios del plan, confirmar en la página oficial de precios de Meta** la tarifa para Guatemala de: plantillas de *utility* (recordatorios), mensajes de servicio y plantillas dentro de la ventana. Diseñar el plan con un **cupo de mensajes incluido** y cobro por excedente, para no comernos el margen si Meta sube precios.

---

## 3. «Graba y transcribe» desde el teléfono del doctor

### 3.1 El problema real

El doctor se mueve, examina, y muchas veces usa una computadora que no es suya. Así que **el teléfono del doctor es el micrófono**, y la computadora (si hay) solo sirve para revisar y firmar.

### 3.2 Flujo

1. El doctor abre Sinapsa en su teléfono (web instalable, PWA). Entra con **código OTP al correo** (sesión diaria hasta las 03:00 a. m. GT) y opcionalmente vincula una **passkey** (Face ID / huella) para entrar en un toque sin abrir su correo.
2. Ve **su agenda de hoy** y toca la cita: así la grabación queda pegada al paciente correcto. Si el paciente llegó sin cita, crea una consulta rápida.
3. Antes de grabar, la app recuerda pedir el **consentimiento verbal del paciente** y lo registra (quién, cuándo).
4. Botón grande **● Grabar / ⏸ Pausar / ■ Terminar**. Pausar sirve para lo que no debe quedar ni en el audio.
5. Al terminar, el audio se procesa y en 1–2 minutos aparece el **borrador** en el teléfono y en cualquier computadora donde el doctor tenga Sinapsa abierto.
6. El doctor revisa, corrige y **firma**. Nada entra al expediente sin su firma.

### 3.3 Cómo la IA separa lo útil de la plática

El proceso tiene dos pasos, y conviene que sean separados:

**Paso 1, voz a texto (STT) con diarización:** convierte el audio a texto e identifica **quién habla** (doctor / paciente / acompañante), con marcas de tiempo. Se le da una lista de vocabulario médico y de medicamentos comunes en Guatemala para que no escriba mal «losartán» o «salbutamol».

**Paso 2, LLM que clasifica y extrae:** recibe la transcripción y el **esquema de la ficha** del módulo de especialidad (cardiología, neumología…) y devuelve JSON con tres bloques:

| Bloque | Qué es | Ejemplo | Destino |
| :--- | :--- | :--- | :--- |
| **Datos de ficha** | Valores concretos que llenan campos | «presión 150/95», «alérgico a penicilina», «toma metformina 850 c/12h» | Campos estructurados del módulo, en borrador |
| **Clínicamente relevante** | Lo que sirve para el diagnóstico aunque no sea un campo | «la falta de aire empeora al subir gradas desde hace un mes» | Subjetivo / Objetivo / Análisis / Plan (SOAP) |
| **Plática** | Saludos, fútbol, tráfico | «¿y cómo le fue con el tráfico de la Roosevelt?» | Se descarta |

**Reglas para que el doctor confíe en el borrador:**
- **Cada dato lleva su evidencia:** la frase exacta y el segundo del audio de donde salió. Tocarlo la muestra. Si no hay frase que lo respalde, el dato no se propone.
- **Lo dudoso se marca como dudoso** (en otro color), no se adivina. Ej.: «¿presión 150/95 o 115/95?».
- **La IA no diagnostica:** puede proponer el borrador de análisis y códigos CIE-10, pero marcados como sugerencia que el doctor acepta o borra.
- **Lo que dice el paciente y lo que dice el doctor no se mezclan:** «me duele el pecho» (paciente, subjetivo) no es lo mismo que «soplo sistólico II/VI» (doctor, objetivo). La diarización del paso 1 es la que permite esto.

### 3.4 Decisiones técnicas

- **Grabar y procesar al terminar, no en vivo.** En vivo (streaming) es más caro y más complejo; el doctor no necesita ver texto mientras examina. Se puede agregar después.
- **El audio se sube por trozos (cada ~15 s)** mientras graba, y cada trozo se guarda primero en el teléfono (IndexedDB). Si se cae la señal en el consultorio, no se pierde la consulta: se sube cuando vuelve la conexión.
- **Problema conocido de iPhone:** Safari **corta el micrófono si se bloquea la pantalla o el doctor cambia de app**. Mitigaciones: mantener la pantalla encendida durante la grabación (Screen Wake Lock API), avisar en pantalla «no bloquees el teléfono», y si el micrófono se corta, detectarlo al volver y reanudar en un trozo nuevo. **Esto hay que probarlo en un iPhone real en el primer sprint del módulo.** Si resulta inaceptable, la salida es una app nativa mínima (solo grabadora) más adelante; no empezar por ahí.
- **Proveedor de STT intercambiable** detrás de una interfaz (`trait Transcriber` en Rust). Candidatos: OpenAI (gpt-4o-transcribe), Deepgram, Google. Elegir con una prueba de **10 audios reales en español guatemalteco**, midiendo errores en nombres de medicamentos, no por el precio de lista.
- **Costo estimado:** del orden de **US$0.05–0.15 por consulta de 15 min** (STT + LLM) a precios de 2025–2026. Barato frente al valor, pero hay que meterlo en el precio del plan (o un cupo de minutos al mes).
- **Retención del audio:** el audio se borra automáticamente **cuando el doctor firma** la nota (o a los 7 días si nunca la firma). Se guarda el texto aprobado, no la grabación. Menos datos sensibles guardados = menos riesgo legal.
- Todo el pipeline vive en el monolito Rust como un módulo más (`modules::scribe`), con trabajos en segundo plano. Sin servicio en Python.

---

## 4. Cambios en la arquitectura y el roadmap

**Módulos nuevos en el monolito** (se suman a los del doc 02):

| Módulo | Responsabilidad |
| :--- | :--- |
| `inbox` | Conversaciones de WhatsApp, estados `bot`/`waiting_staff`/`staff`/`closed`, asignación a secretaria, tiempo real (SSE) |
| `scribe` | Grabación por trozos, STT, extracción a la ficha, borrador con evidencia, borrado del audio |
| `staff` (dentro de `identity`) | Rol secretaria / recepción y qué doctores atiende |

`whatsapp_bot` deja de mandar mensajes directo: **toda salida a WhatsApp pasa por `inbox`**, sea del bot o de la secretaria. Así hay un solo historial y un solo lugar donde se decide quién puede contestar.

**Roadmap:** ya integrado en el [doc 07](./07-roadmap-mvp-y-epicas.md): Bandeja junto al bot (Fase 2), «Graba y transcribe» después de las especialidades (Fase 4) y portal del paciente en post-MVP.

---

## 5. Preguntas abiertas para el piloto

1. ¿Las secretarias de los centros piloto aceptan pasar del teléfono de la clínica a la bandeja web? (coexistencia ayuda a la transición)
2. ¿Cuántos doctores atiende normalmente una secretaria en un centro mediano?
3. ¿Los doctores aceptan grabar? ¿Los pacientes dan el consentimiento sin problema?
4. ¿Qué tan buena es la transcripción en consultorios con ruido y con acentos de distintas regiones?
