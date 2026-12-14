# 10. Mapa de Flujos UI, Pantallas Oficiales y Navegación

Referencia oficial de las **32 pantallas del MVP** diseñadas en Google Stitch (escritorio `1440px` y móvil `390px`), sus rutas previstas en React y el mapa exacto de navegación por rol.

> **Regla de diseño vigente:** sistema white-label cálido (`#FFFFFF`, `#FAF2EF`, `#F4ECEA`, texto `#1E1B1A`/`#504440`, acento café expreso `#432A1E`, estados salvia/verde/terracota), tipografía **Alata** + **Instrument Sans** (`tabular-nums`), diseño plano. Única excepción de elevación/difuminado: modales y la ventana flotante redondeada de **Kura** (`backdrop-blur-sm`).

---

## 1. Reglas Globales de Navegación y Permisos

| Elemento global | Qué hace | Dónde aparece |
| :--- | :--- | :--- |
| **Selector de organización (arriba izquierda)** | Cambia de clínica activa (multi-tenant) y permite aceptar/rechazar invitaciones pendientes. Al cambiar, recarga agenda, pacientes, módulos y permisos del nuevo `tenant_id`. | Todas las pantallas autenticadas (desktop: popover; móvil: bottom sheet). |
| **Menú lateral izquierdo (cápsula flotante)** | Cambia de sección según el rol autenticado. | **Recepción:** `Agenda`, `Pacientes`, `WhatsApp`.<br/>**Médico:** `Agenda`, `Pacientes`, `WhatsApp` *(si atiende sin secretaria o consulta)*, `Expediente`.<br/>**Admin:** `Agenda`, `Pacientes`, `WhatsApp`, `Administración`. *(Nunca `Expediente`)*. |
| **Avatar inferior izquierdo** | Abre opciones de cuenta: `Vincular Passkey`, `Cerrar otras sesiones` y `Cerrar sesión`. | Todas las pantallas autenticadas. |
| **Atajo `⌘K` / `Ctrl+K`** | Reservado exclusivamente para **búsqueda rápida** (cambiar de paciente o buscar en la clínica). | Toda la aplicación. |
| **Botón flotante de Kura (abajo derecha)** | Abre por **clic** la ventana flotante redondeada de **Kura** (mascota cofia 3D: [`frontend/src/assets/kura-mascot.jpg`](../frontend/src/assets/kura-mascot.jpg)) con el contexto de la pantalla actual y acotado estrictamente al rol. | Todas las pantallas autenticadas (desktop y móvil). |

---

## 2. Flujo 1 — Acceso sin Contraseñas y Multi-Clínica (`E01`)

```mermaid
flowchart LR
    L1["Iniciar sesión · Correo"] -->|Enviar código| L2["Verificar OTP 6 dígitos (5 min)"]
    L1 -->|Dispositivo vinculado| P["Entrar con Passkey"]
    L2 -->|Válido · sesión hasta 03:00 GT| C{"¿Cuántas clínicas o invitaciones?"}
    P -->|Válido · sesión hasta 03:00 GT| C
    C -->|1 clínica activa| H["Pantalla inicial según rol"]
    C -->|2+ clínicas o invitación pendiente| S["Selector de clínica post-login"]
    S -->|Entrar / Aceptar invitación| H
    H -->|Cambio de organización arriba izq.| S2["Popover / Sheet de Organizaciones"]
    S2 -->|Seleccionar otra clínica| H
```

- **Sesión diaria:** expira automáticamente a las **03:00 a. m. hora de Guatemala**; al vencer vuelve a `Iniciar sesión`.
- **Pantallas Stitch:** `iniciar_sesi_n_otp_por_correo`, `iniciar_sesi_n_m_vil_otp_por_correo`, `selector_de_cl_nica_post_login`, `selector_de_cl_nica_post_login_m_vil`.

---

## 3. Flujo 2 — Operación Diaria de Recepción (`E02`, `E03`, `E07`)

> **Candado de privacidad:** Recepción **nunca** accede a `Expediente`, alergias clínicas, diagnósticos ni resultados.

```mermaid
flowchart TD
    AG["Agenda (Lista / Multi-doctor)"] -->|Clic en cita| DET["Modal Resumen de cita"]
    DET -->|Marcar en sala / Reprogramar / Cancelar| AG
    AG -->|"+ Nueva cita"| NC["Modal Nueva cita (valida conflicto)"]
    NC -->|Guardar| AG

    AG <--> PAC["Pacientes (Vista administrativa)"]
    PAC -->|"+ Nuevo paciente"| NP["Modal Nuevo paciente GT (DPI, NIT, Seguro, Tutor)"]
    PAC -->|Ver ficha| FA["Ficha administrativa (contacto, tutores, consentimientos, citas)"]
    FA -->|Ir a cita| AG

    AG <--> WA["Bandeja de WhatsApp (Atención / IA / Todos)"]
    WA -->|Tomar / Responder / Devolver a IA / Plantilla >24h| WA
    WA -->|Panel derecho| FAD["Ficha administrativa lateral (sin datos clínicos)"]
    WA -->|Configurar asistente IA| BOT["Configuración Bot WhatsApp (herramientas, base, guardrails)"]

    AG -.->|Clic en píldora Kura| KR["Kura flotante (Modo administrativo)"]
    WA -.->|Clic en píldora Kura| KR
    KR -->|Confirmar acción 1 clic| AG
```

- **Pantallas Stitch:** `agenda_cl_nica_m_dica_la_reforma`, `pacientes_directorio_y_expediente_compartido`, `mensajes_whatsapp_recepci_n_e_ia`, `configuraci_n_asistente_ia_herramientas_y_guardrails`, `kura_estado_cerrado_sobre_agenda`, `kura_abierto_en_recepci_n`.

---

## 4. Flujo 3 — Consulta Médica, Especialidades, Documentos y «Graba y transcribe» (`E04`, `E05`, `E08`–`E11`)

```mermaid
flowchart TD
    AGD["Agenda del médico"] -->|Seleccionar paciente| EXP["Expediente unificado · Opción A"]
    PACD["Pacientes (vista médico)"] -->|Abrir expediente| EXP

    EXP <-->|Filtro especialidad / Completo| NEUMO["Neumología (GLI, 6MWT, altitud, GOLD, ACT, STOP-BANG, biomasa)"]
    EXP <-->|Filtro especialidad / Completo| CARDIO["Cardiología (PA/FC + fármacos, ECG, Eco, Holter/MAPA, calculadoras)"]

    EXP -->|Documentar consulta| SOAP["Nota SOAP + CIE-10 + Nota privada"]
    SOAP -->|Firmar y cerrar| LOCK["Firmada y bloqueada (SHA-256)"]
    LOCK -->|Corregir sin borrar| AD["Modal Adenda (Fe de erratas)"]

    EXP -->|Generar receta| REC["Constructor y vista previa Receta PDF + QR + alerta MSPAS"]
    REC -->|Firmar y enviar WhatsApp| EXP

    NEUMO -->|Plan respiratorio| ASMA["Generador Plan de Asma en semáforo (PDF + WhatsApp)"]
    ASMA -->|Enviar por WhatsApp| NEUMO

    EXP <--> BOV["Bóveda de documentos y estudios"]
    BOV -->|Ver archivo| VIS["Visor + SHA-256 + Compartir paciente + Extraer con IA"]

    EXP -.->|Clic en píldora Kura| KM["Kura flotante (Modo clínico · citas RAG + confirmación 1 clic)"]

    subgraph Movil["Flujo móvil del doctor (PWA)"]
        AGM["Agenda móvil"] -->|Tocar cita| GR["Graba y transcribe (consentimiento verbal + trozos)"]
        GR -->|Terminar y procesar| REV["Revisión borrador con evidencia y datos dudosos"]
        REV -->|Aprobar, firmar y borrar audio| LOCK
    end
```

- **Pantallas Stitch (Desktop):** `opci_n_a_expediente_con_filtro_de_especialidad`, `m_dulo_de_cardiolog_a_expediente_unificado`, `constructor_y_vista_previa_de_receta_pdf`, `plan_de_acci_n_de_asma_en_sem_foro_pdf`, `b_veda_de_documentos_y_estudios_del_paciente`, `revisi_n_de_borrador_de_audio_con_evidencia`, `kura_abierto_en_consulta_expediente`.
- **Pantallas Stitch (Móvil):** `agenda_m_vil_doctores`, `pacientes_m_vil_doctores`, `opci_n_a_m_vil_expediente_unificado`, `b_veda_de_documentos_y_estudios_m_vil`, `graba_y_transcribe_grabadora_m_vil_del_doctor`, `revisi_n_de_borrador_de_audio_m_vil`, `mensajes_whatsapp_m_vil`, `configuraci_n_asistente_ia_m_vil`, `kura_m_vil_ventana_flotante`.

---

## 5. Flujo 4 — Administración del Centro y Backoffice SaaS (`E01`, `E03`, `E06`)

> **Candado de privacidad:** el Administrador del centro tampoco ve expedientes clínicos (`folder_open` oculto en su barra lateral).

```mermaid
flowchart LR
    ADM["Admin Organización (Usuarios, Módulos, Roles, Plan y Consumo)"]
    ADM <--> SED["Sedes (Altitud msnm + enlace Waze)"]
    ADM <--> HOR["Horarios, tipos de cita, bloqueos y secretarias → doctores"]
    ADM <--> WAM["WhatsApp del centro (Meta Cloud API, coexistencia y plantillas)"]
    ADM <--> AUD["Bitácora de auditoría legal (audit_logs · solo lectura · CSV)"]
    SAAS["Panel SaaS Super-Admin (Organizaciones y facturación a clínicas)"] -.->|Entrar a la clínica| ADM
```

- **Pantallas Stitch:** `administraci_n_de_organizaci_n_solo_admin`, `administraci_n_sedes_de_la_cl_nica_altitud_y_waze`, `administraci_n_horarios_y_recepci_n`, `administraci_n_whatsapp_del_centro_y_plantillas_meta`, `administraci_n_bit_cora_de_auditor_a_legal`, `facturaci_n_saas_cobros_y_facturas_a_cl_nicas`.

---

## 6. Inventario de Pantallas Stitch (32 Oficiales · 6 Descartadas)

### Pantallas exploratorias a eliminar del proyecto Stitch (ya reemplazadas)
1. `propuesta_de_paleta_c_lida_y_tipograf_a`
2. `opci_n_b_panel_master_detail_de_especialidad`
3. `expediente_cl_nico_multi_especialidad` *(reemplazada por `opci_n_a_expediente_con_filtro_de_especialidad`)*
4. `expediente_m_vil_doctores` *(reemplazada por `opci_n_a_m_vil_expediente_unificado`)*
5. `m_dulo_por_especialidad_neumolog_a_y_cat_logo` *(integrada en Opción A + Admin > Módulos)*
6. `m_dulo_por_especialidad_m_vil` *(reemplazada por `opci_n_a_m_vil_expediente_unificado`)*

### Orden recomendado de filas en el canvas de Stitch (32 oficiales)
- **Fila 01 · Acceso (4):** `iniciar_sesi_n_otp_por_correo`, `selector_de_cl_nica_post_login`, `iniciar_sesi_n_m_vil_otp_por_correo`, `selector_de_cl_nica_post_login_m_vil`
- **Fila 02 · Operación Recepción (4):** `agenda_cl_nica_m_dica_la_reforma`, `pacientes_directorio_y_expediente_compartido`, `mensajes_whatsapp_recepci_n_e_ia`, `configuraci_n_asistente_ia_herramientas_y_guardrails`
- **Fila 03 · Consulta y Especialidades (5):** `opci_n_a_expediente_con_filtro_de_especialidad`, `m_dulo_de_cardiolog_a_expediente_unificado`, `constructor_y_vista_previa_de_receta_pdf`, `plan_de_acci_n_de_asma_en_sem_foro_pdf`, `b_veda_de_documentos_y_estudios_del_paciente`
- **Fila 04 · IA del Equipo (7):** `graba_y_transcribe_grabadora_m_vil_del_doctor`, `revisi_n_de_borrador_de_audio_con_evidencia`, `revisi_n_de_borrador_de_audio_m_vil`, `kura_estado_cerrado_sobre_agenda`, `kura_abierto_en_recepci_n`, `kura_abierto_en_consulta_expediente`, `kura_m_vil_ventana_flotante`
- **Fila 05 · Administración y SaaS (6):** `administraci_n_de_organizaci_n_solo_admin`, `administraci_n_sedes_de_la_cl_nica_altitud_y_waze`, `administraci_n_horarios_y_recepci_n`, `administraci_n_whatsapp_del_centro_y_plantillas_meta`, `administraci_n_bit_cora_de_auditor_a_legal`, `facturaci_n_saas_cobros_y_facturas_a_cl_nicas`
- **Fila 06 · Resto Móvil (6):** `agenda_m_vil_doctores`, `pacientes_m_vil_doctores`, `opci_n_a_m_vil_expediente_unificado`, `b_veda_de_documentos_y_estudios_m_vil`, `mensajes_whatsapp_m_vil`, `configuraci_n_asistente_ia_m_vil`
