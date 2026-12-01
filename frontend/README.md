# Frontend — Aplicación Web (`React + TypeScript + Vite`)

Este directorio alojará la interfaz web de **Sinapsa**, estructurada por dominios (*Feature-Sliced*) y dividida mediante *code-splitting* (`React.lazy`) en experiencias optimizadas según el usuario:

1. **Workstation del Médico (`/doctor/*`):** Optimizada para escritorio y tablet en consulta externa, navegación rápida con teclado, gráficas clínicas interactivas y panel lateral del Copiloto IA.
2. **Móvil del Médico (`/m/*`, PWA):** agenda del día y «Graba y transcribe», con entrada por passkey.
3. **Recepción (`/recepcion/*`):** Bandeja de WhatsApp en tiempo real, agenda multi-doctor y cobros. Sin acceso a datos clínicos.
4. **Portal del Paciente y Tutor (`/portal/*`, post-MVP):** Optimizada para teléfono móvil (*mobile-first*), acceso rápido con OTP sin contraseña y selector de perfil representado (paciente titular, menor de edad o adulto mayor).

## Stack Base Planificado
* **Core:** `React` + `TypeScript` estricto + `Vite`.
* **Ruteo y Estado Remoto:** `TanStack Router` + `TanStack Query`.
* **Formularios y Validación:** `React Hook Form` + `Zod`.
* **UI y Accesibilidad:** `Tailwind CSS` + `shadcn/ui` (Radix Primitives).
* **Visualización Médica:**
  * `Apache ECharts` para series temporales clínicas densas (presión arterial cruzada con fármacos, tendencias de FEVI, FEV1 y oximetría).
  * `Visx` para gráficas clínicas especializadas a medida (curvas flujo-volumen, escalas visuales y curvas percentilares futuras).

Consulta el diseño clínico y visual en [`../docs/05-modulos-especialidad-cardiologia-neumologia.md`](../docs/05-modulos-especialidad-cardiologia-neumologia.md).
