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

## Demo local — Primer hito (Agenda de solo lectura)

### Arranque local (solo loopback)
Con el backend corriendo en `http://127.0.0.1:8080`:

```bash
cd frontend
npm install
npm run dev
```

Abre `http://127.0.0.1:5173` en el navegador. El servidor de Vite escucha solo en `127.0.0.1:5173` y redirige `/api/*` al backend local (`http://127.0.0.1:8080`).

### Qué probar de inmediato
- **Al abrir hoy**: muestra las citas del día actual en `America/Guatemala` para el centro configurado en el servidor (`Clínica Médica La Reforma · Zona 10, Guatemala`), sin selector de centro en el navegador.
- **Filtro por profesional**: permite alternar entre `Todos`, `Dra. Valeria Montes` y `Dr. Alejandro Rodas` (el listado de doctores se conserva incluso en días sin citas).
- **Navegación de fecha y fecha fija de ejemplo**: botones `Día anterior`, `Hoy`, `Día siguiente` y selector de fecha (por ejemplo, `2026-12-21`).
- **Estados accesibles**: carga (`role="status"`), error con reintento (`role="alert"`) y estado vacío contextual.

### Verificación
```bash
cd frontend
npm run build
npm test
```
