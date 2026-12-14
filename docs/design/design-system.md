---
name: "Clínica Médica — Minimalismo Clínico"
description: "Sistema de diseño white-label de alta precisión para gestión clínica en Guatemala, inspirado en la calma visual de Linear y la legibilidad del NHS Design System."
---

## Overview

Sistema de diseño funcional, silencioso y de alta precisión pensado para operaciones clínicas diarias en centros médicos de Guatemala. Prioriza la legibilidad inmediata, el orden tipográfico y la ausencia de ruido visual para que el personal de recepción y administración trabaje con claridad y sin fatiga visual.

El estilo combina el **minimalismo funcional** de herramientas modernas (jerarquía limpia, números tabulares, amplio espacio negativo) con la **claridad clínica** del NHS Design System (contraste alto, lenguaje directo en español, estados inequívocos). Es estrictamente **white-label**: no exhibe logotipos ni nombres de proveedor de software; la única identidad visible es el nombre discreto de la clínica activa.

## Colors

La interfaz vive sobre un lienzo blanco puro (`#FFFFFF`) continuo. Las superficies secundarias utilizan tonos arena y crema suaves (`#F4ECEA` y `#FAF2EF`) sin bordes pesados ni sombras. El texto principal usa expreso oscuro (`#1E1B1A`) y la información secundaria usa café grisáceo (`#504440`).

El acento principal —**café expreso (`#432A1E`)** y **café tostado (`#5C4033`)**— se reserva para la acción principal y el estado activo de navegación o selección. Como complemento clínico natural para estados, se usa **salvia profundo** (`En sala`), verde clínico (`Confirmada`) y **terracota** (`Pendiente`).

```yaml
colors:
  primary: "#432A1E"
  on-primary: "#FFFFFF"
  primary-soft: "#F4ECEA"
  on-primary-soft: "#432A1E"
  surface: "#FFFFFF"
  on-surface: "#1E1B1A"
  on-surface-muted: "#504440"
  surface-neutral: "#F4ECEA"
  on-surface-neutral: "#1E1B1A"
  surface-nav: "#F4ECEA"
  on-surface-nav: "#432A1E"
  surface-hover: "#FAF2EF"
  outline-subtle: "#E9E1DE"
  outline-strong: "#D4C3BD"
  status-in-room: "#CCE8E7"
  on-status-in-room: "#1B3434"
  status-confirmed: "#ECFDF5"
  on-status-confirmed: "#065F46"
  status-pending: "#FFEDE8"
  on-status-pending: "#AC3400"
  status-attended: "#F4ECEA"
  on-status-attended: "#504440"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-soft: "#FFEDEA"
  on-error-soft: "#93000A"
```

## Typography

Se utiliza una dupla de fuentes de Google Fonts pensada para centros médicos: **Alata** en titulares (`headline-*`) por su geometría cálida y limpia, e **Instrument Sans** en títulos secundarios, tablas, formularios y etiquetas por su legibilidad de alta precisión y números tabulares (`tabular-nums`).

```yaml
typography:
  headline-lg:
    fontFamily: "Alata"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Alata"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Diseño adaptable multi-dispositivo: escritorio (`1440px`) para recepción y secretaría, móvil (`390px`) para doctores en movimiento, y tableta responsiva. Vive sobre un lienzo blanco continuo sin contenedores centrados. La navegación lateral izquierda flota sobre el mismo fondo blanco sin línea divisoria vertical. Los resúmenes de cita y formularios de nueva cita se abren en modales centrados con difuminado suave de fondo (`backdrop-blur-sm`), cerrados por defecto al entrar.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 40px
```

## Elevation & Depth

Diseño completamente plano y sereno. **Cero sombras pesadas (`drop-shadow`)**, cero gradientes y cero efectos de desenfoque o brillo. La separación entre elementos se logra mediante:

-   **Espacio negativo generoso** entre bloques funcionales.
-   **Diferencia tonal sutil** (`#FFFFFF` frente a `#F4F4F5` y `#F3F4F6`).
-   **Líneas divisorias horizontales muy sutiles** (`1px` en `#E5E7EB`) únicamente para estructurar filas de tabla y pestañas, nunca alrededor de la navegación lateral.

## Shapes

Geometría limpia y contenida: cápsulas (`full`) para la barra de navegación flotante izquierda, el avatar circular y los indicadores de estado tipo pill; radios discretos (`6px`–`8px`) para botones, selectores y filas activas; y `12px` para el panel lateral o popovers.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transiciones breves y silenciosas enfocadas en confirmar la acción del usuario sin distraer. Ningún elemento anima de forma continua ni decorativa. Se respeta `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

-   **Tono:** Claro, sereno, respetuoso y administrativo. En español neutro apropiado para Guatemala.
-   **Capitalización:** Tipo oración (*sentence case*) en encabezados, botones, pestañas y etiquetas (`Nueva cita`, `Marcar en sala`, `Consulta de control`).
-   **Terminología:** Usar *Paciente*, *Profesional*, *Agenda*, *Motivo administrativo*, *En sala*, *Confirmada*, *Pendiente*, *Atendida*. Nunca mostrar notas clínicas ni diagnósticos en la agenda.
-   **Fechas y horas:** Formato 24 horas con números tabulares (`08:30 – 09:00`). Fecha en lenguaje natural (`Lunes 14 de diciembre`) sin repetirla ni añadir badges técnicos de zona horaria.
-   **Teléfonos:** Formato guatemalteco discreto de 8 dígitos (`+502 5512-3489`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`

## Do's and Don'ts

-   **Sí:** Usar exclusivamente el acento café expreso (`#432A1E`) para el botón primario y los estados activos.
-   **Sí:** Mantener el lienzo blanco continuo sin borde vertical entre la cápsula de navegación izquierda y el contenido.
-   **Sí:** Mantener el panel lateral derecho limpio y sin backdrop oscuro que opaque toda la pantalla.
-   **No:** Incluir logotipos, nombres de software SaaS, gradientes, brillos morados/neón, tarjetas recargadas, sombras `drop-shadow` ni pie de página (`footer`).
-   **No:** Mostrar notas clínicas en la tabla o en el resumen administrativo.
-   **No:** Repetir la fecha del día fuera del selector único ni mostrar etiquetas de zona horaria.
