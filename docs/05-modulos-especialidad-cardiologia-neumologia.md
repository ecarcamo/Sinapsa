# 05. Módulos Clínicos por Especialidad: Cardiología y Neumología

Uno de los dos diferenciadores centrales de **Sinapsa** es que no trata el expediente médico como un simple bloc de notas de texto libre con PDFs adjuntos, sino que **habilita herramientas visuales, calculadoras clínicas y gráficas longitudinales específicas según la especialidad del médico**.

Como punto de partida construiremos **Cardiología (`cardiology`)** y **Neumología (`pulmonology`)** sobre un motor extensible para sumar después Pediatría, Gastroenterología, Oncología, Endocrinología, etc.

---

## 1. Arquitectura del Motor Extensible de Especialidades ("Plugin Pattern")

Para agregar nuevas especialidades en el futuro **sin modificar las tablas centrales ni llenar la base de datos de columnas vacías**, cada especialidad se compone de 4 piezas estandarizadas:

```mermaid
flowchart LR
    subgraph CoreEHR["Expediente Base Universal (ehr_core)"]
        SOAP["Nota SOAP + CIE-10"]
        VIT["Signos Vitales Base<br/>(PA, FC, FR, SpO2, Peso, Talla)"]
        MED["Medicación Activa y Alergias"]
    end

    subgraph Engine["Contrato de Especialidad (SpecialtyModule)"]
        SCHEMA["1. Esquema Estructurado<br/>(Struct Rust + Zod Frontend)"]
        CALC["2. Calculadoras Clínicas Puras<br/>(Funciones deterministas)"]
        CHARTS["3. Definición de Series Temporales<br/>(Métricas en clinical_observations)"]
        RULES["4. Reglas de Alerta Clínica<br/>(Interacciones y banderas rojas)"]
    end

    subgraph Iniciales["Especialidades Fase Inicial"]
        CARD["🫀 Cardiología v1"]
        PULM["🫁 Neumología v1"]
    end

    subgraph Futuras["Expansión Bajo Demanda"]
        PED["👶 Pediatría (Curvas OMS, Vacunas)"]
        GAS["🩺 Gastroenterología (Endoscopía, Bristol/Child-Pugh)"]
        ONC["🎗️ Oncología (ECOG, Ciclos Quimio, TNM)"]
    end

    CoreEHR <--> Engine
    Engine --> CARD & PULM
    Engine -.-> PED & GAS & ONC
```

> [!IMPORTANT]
> **Regla de Oro Médico-Legal para las Calculadoras:** Las calculadoras clínicas (riesgo cardiovascular, espirometría predicha, escalas de EPOC) **NUNCA deben ser calculadas por el LLM (IA generativa)** porque los modelos de lenguaje pueden equivocarse en aritmética. Todas las fórmulas clínicas se programan como **funciones matemáticas deterministas en Rust y TypeScript con pruebas unitarias estrictas**.

---

## 2. Investigación Clínica: Módulo de Cardiología (`cardiology`)

### ¿Qué necesita ver y medir realmente un Cardiólogo en consulta externa?
Un cardiólogo maneja pacientes crónicos (hipertensión arterial, insuficiencia cardíaca, cardiopatía isquémica, arritmias como fibrilación auricular y dislipidemias). Su mayor frustración con los expedientes genéricos es tener que abrir 6 PDFs viejos de ecocardiogramas y laboratorios para saber si el corazón del paciente está mejorando o empeorando con el tratamiento actual.

### 2.1 Gráficas Interactivas del Módulo (Apache ECharts)
1. **Gráfica Maestra Hemodinámica + Línea de Tiempo Farmacológica (La joya visual):**
   * **Eje superior:** Evolución temporal de **Presión Sistólica (PAS)**, **Presión Diastólica (PAD)**, **Presión Arterial Media ($\text{PAM} = \text{PAD} + \frac{\text{PAS}-\text{PAD}}{3}$)** y **Frecuencia Cardíaca (FC)**, diferenciando con íconos las tomas hechas en clínica vs. tomas en casa (**AMPA** subidas por el paciente desde su portal o WhatsApp).
   * **Eje inferior sincronizado:** Barras horizontales que muestran qué medicamentos tomaba el paciente en cada período (ej. *Losartán 50mg $\rightarrow$ cambio a Valsartán/Amlodipino*). El cardiólogo ve en **2 segundos** cómo respondió la presión arterial a cada ajuste de dosis.
2. **Tendencia de Función Ventricular y Biomarcadores:**
   * Evolución de la **FEVI (%)** (*Fracción de Eyección del Ventrículo Izquierdo*: porcentaje de sangre que bombea el corazón en cada latido; normal $\ge 50\%$, reducida $\le 40\%$), **Colesterol LDL** (con línea de meta según riesgo: $<70$ o $<55\text{ mg/dL}$) y **NT-proBNP / Creatinina / Potasio**.

### 2.2 Calculadoras Clínicas Integradas (Auto-alimentadas del expediente)
| Calculadora / Escala | ¿Para qué le sirve al Cardiólogo? | Datos que toma automáticamente |
| :--- | :--- | :--- |
| **ASCVD / SCORE2** | Estima el riesgo a 10 años de infarto o evento cerebrovascular para decidir intensidad de estatinas y metas de presión. | Edad, sexo, PAS, Colesterol Total, HDL, tabaquismo, diabetes. |
| **$\text{CHA}_2\text{DS}_2\text{-VASc}$ + $\text{HAS-BLED}$** | En pacientes con **Fibrilación Auricular**, balancea el riesgo de embolia cerebral (cuándo anticoagular) frente al riesgo de sangrado. | Edad, sexo, HTA, insuficiencia cardíaca, diabetes, ACV previo, función renal/hepática. |
| **Clasificación NYHA (I–IV) y AHA/ACC (A–D)** | Clasifica la severidad funcional de la **Insuficiencia Cardíaca** según qué tanta actividad física provoca falta de aire o fatiga. | Selección rápida de síntomas en consulta. |
| **QTc Corregido (Fórmulas de Fridericia y Bazett)** | Calcula si el intervalo QT del electrocardiograma está peligrosamente prolongado por medicamentos antiarrítmicos o psicotrópicos. | Intervalo QT (ms) y Frecuencia Cardíaca (lpm). |
| **TFG (CKD-EPI 2021)** | Función renal estimada; crítica antes de subir dosis de diuréticos, IECA/ARA-II, ARNI o inhibidores SGLT2. | Creatinina sérica, edad y sexo. |

### 2.3 Plantillas Estructuradas de Estudios Cardiológicos
En lugar de dejar solo el PDF adjunto, el módulo ofrece captura rápida de campos clave para graficarlos:
* **Ecocardiograma Transtorácico:** `FEVI (%)`, `TAPSE (mm)`, `PSAP (mmHg)` (presión pulmonar — punto clave de conexión con Neumología), diámetros ventriculares, valvulopatías (estenosis/insuficiencia mitral o aórtica) + visor PDF/imagen al lado.
* **Electrocardiograma (ECG 12 derivaciones):** Ritmo (sinusal, FA, flutter, marcapasos), eje eléctrico, PR, QRS, QT/QTc, cambios del segmento ST/onda T + imagen del trazo.
* **Holter 24–48h y MAPA (Monitoreo Ambulatorio de PA):** Carga de extrasístoles/arritmias, pausas, y patrón nocturno de presión arterial (*Dipper*, *Non-dipper*, *Riser*).

---

## 3. Investigación Clínica: Módulo de Neumología (`pulmonology`)

### ¿Qué necesita ver y medir realmente un Neumólogo en consulta externa?
El neumólogo atiende **Asma, EPOC (Enfermedad Pulmonar Obstructiva Crónica), Fibrosis/Enfermedad Pulmonar Intersticial, Apnea Obstructiva del Sueño (SAOS), Hipertensión Pulmonar, Bronquiectasias y Tos Crónica**. Su trabajo gira alrededor de **pruebas de función pulmonar (espirometría)**, **escalas de control de síntomas**, **oximetría** y **técnica de uso de inhaladores**.

### 3.1 Gráficas Interactivas del Módulo (Apache ECharts + Visx)
1. **Curva Longitudinal de Función Pulmonar (Espirometría en el tiempo):**
   * Grafica a través de meses y años el **$\text{FEV}_1$** (*Volumen Espiratorio Forzado en el primer segundo*, en litros y en `% del predicho`), la **$\text{FVC}$** (*Capacidad Vital Forzada*) y el cociente **$\text{FEV}_1/\text{FVC}$**, comparando valores **Pre-Broncodilatador vs. Post-Broncodilatador**.
   * Permite visualizar si un paciente con EPOC o fibrosis pulmonar está perdiendo capacidad pulmonar rápido o si el tratamiento inhalado estabilizó su función.
2. **Visor Comparativo Pre/Post Broncodilatador y Flujo-Volumen:**
   * Tabla y gráfico de barras comparativo con cálculo automático de **respuesta broncodilatadora** ($\Delta\text{FEV}_1$ y $\Delta\text{FVC}$ en mL y porcentaje respecto al predicho según criterios ATS/ERS) + visor lado a lado de la curva flujo-volumen subida desde el espirómetro (con extracción asistida por IA de los números impresos en el reporte PDF del espirómetro).
3. **Tendencia de Oximetría ($\text{SpO}_2$) Contextualizada por Altitud de Guatemala + Exacerbaciones:**
   * Grafica $\text{SpO}_2$ en reposo y tras caminata (ej. Prueba de Caminata de 6 Minutos - `6MWT` en metros recorridos y desaturación mínima), marcando en rojo los episodios de crisis/exacerbaciones o uso de esteroides sistémicos.

### 3.2 Calculadoras y Cuestionarios Respiratorios Integrados
*(Tip de UX: Los cuestionarios **CAT**, **ACT** y **Epworth** pueden enviarse por link al celular del paciente 15 minutos antes de entrar a consulta para que ya aparezcan calificados en la pantalla del neumólogo).*

| Calculadora / Escala | ¿Para qué le sirve al Neumólogo? | Resultado Automático |
| :--- | :--- | :--- |
| **Predichos Espirométricos GLI (Global Lung Function Initiative)** | Calcula el valor esperado normal, límite inferior de la normalidad (`LLN`) y `Z-score` de $\text{FEV}_1$, $\text{FVC}$ y $\text{FEV}_1/\text{FVC}$. | Clasifica patrón: Normal, Obstructivo, Posible Restrictivo o Mixto, y grado de severidad. |
| **Escala mMRC (0–4) + Test CAT (0–40) $\rightarrow$ Clasificación GOLD ABE** | Estándar mundial para clasificar **EPOC** combinando disnea, impacto en vida diaria y número de exacerbaciones/hospitalizaciones en el último año. | Asigna grupo **GOLD A, B o E** y grado de obstrucción **GOLD 1 a 4**. |
| **ACT (Asthma Control Test, 5–25) + Escalón GINA (1–5)** | Mide objetivamente si el **Asma** está bien controlada ($\ge 20$), parcialmente controlada ($16-19$) o mal controlada ($\le 15$). | Alerta de control y generador de **Plan de Acción de Asma en Semáforo (PDF)**. |
| **STOP-BANG + Escala de Somnolencia de Epworth** | Tamizaje y seguimiento de **Apnea Obstructiva del Sueño (SAOS)** + registro de adherencia a **CPAP/BiPAP** (`IAH residual`, horas de uso por noche, fugas). | Riesgo Bajo / Intermedio / Alto de SAOS y alerta de adherencia $< 4\text{ h/noche}$. |
| **Ajuste de $\text{SpO}_2$ y Presión Inspirada de $\text{O}_2$ por Altitud Local** | Ajusta rangos de referencia según los metros sobre el nivel del mar de la sede clínica en Guatemala (ej. Guatemala ~1,500m vs. Quetzaltenango ~2,330m). | Evita falsas alarmas o subdiagnóstico de hipoxemia crónica de altura. |
| **Índice Paquetes-Año (Tabaquismo) e Exposición a Humo de Leña** | En Guatemala, la **exposición a biomasa (humo de leña en cocina)** es una causa frecuentísima de EPOC en mujeres no fumadoras. | Calcula `Paquetes-Año` ($\frac{\text{cigarros/día}}{20} \times \text{años}$) e `Índice Horas-Año de Biomasa`. |

### 3.3 Generador de "Plan de Acción Respiratorio" para el Paciente/Tutor
En Neumología (especialmente en niños y adultos mayores con asma o EPOC), los pacientes confunden el **inhalador de mantenimiento diario** con el **inhalador de rescate**.
* Con 1 clic al emitir la receta, Sinapsa genera un PDF visual en colores (**🟢 Zona Verde: Bien / 🟡 Zona Amarilla: Alerta / 🔴 Zona Roja: Emergencia**) indicando qué puff usar, cuántos disparos y si requiere aerocámara/espaciador, enviándolo directo al WhatsApp del paciente o tutor.

---

## 4. Sinergia Clínica "Sinapsa": Cuando Cardiología y Neumología Coexisten

Corazón y pulmón funcionan como un solo sistema cardiopulmonar (muchos pacientes tienen simultáneamente **Insuficiencia Cardíaca + EPOC**, **Hipertensión Pulmonar**, o consulta por **disnea de origen mixto**).

Si un centro médico tiene ambos especialistas usando Sinapsa (con expediente compartido autorizado), el motor de reglas clínicas dispara alertas de alto valor médico:

1. **Alerta Farmacológica Cruzada (Betabloqueadores en Asma/EPOC reactivo):**
   * Si Cardiología prescribe un betabloqueador *no cardioselectivo* (ej. Propranolol o Carvedilol) en un paciente con diagnóstico activo de **Asma** registrado por Neumología, el sistema muestra una advertencia inmediata sugiriendo evaluar riesgo de broncoespasmo o alternativa cardioselectiva según criterio médico.
2. **Alerta de Hipokalemia / Arritmias por Broncodilatadores + Diuréticos:**
   * Uso combinado de dosis altas de agonistas beta-2 inhalados + esteroides + diuréticos de asa (Furosemida) que pueden bajar el potasio y favorecer arritmias.
3. **Visión Compartida de Hipertensión Pulmonar (`PSAP` en Ecocardiograma $\leftrightarrow$ `6MWT` y `SpO2` en Neumología):**
   * Ambos especialistas ven la evolución integrada sin repetir interrogatorios ni duplicar laboratorios recientes del paciente.
