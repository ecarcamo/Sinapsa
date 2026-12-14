import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import * as dateUtils from "../../shared/utils/date";
import { ReceptionDemoPage } from "./ReceptionDemoPage";

describe("ReceptionDemoPage (ST-008, ST-009, ST-010)", () => {
  beforeEach(() => {
    vi.spyOn(dateUtils, "guatemalaTodayIso").mockImplementation((now?: Date) => {
      if (!now) {
        return "2026-12-13";
      }
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: dateUtils.GUATEMALA_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(now);
    });
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders directly at /demo/recepcion with Header C, rail, zero network calls, and zero internal brand", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    window.history.replaceState(null, "", "/demo/recepcion");

    const { container } = render(<App />);

    expect(
      screen.getByText("Clínica Médica La Reforma · Zona 10, Guatemala"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Agenda" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Bienvenida, Ana")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Nueva cita" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pacientes" }),
    ).not.toHaveAttribute("aria-disabled");

    expect(container.innerHTML).not.toMatch(/sinapsa/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("books a new appointment, rejects same-doctor overlap preserving form inputs, and allows contiguous & cross-doctor slots (ST-008)", () => {
    render(<ReceptionDemoPage />);

    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent(
      "Todos 6",
    );
    expect(screen.getByRole("tab", { name: /Dra\. Montes/i })).toHaveTextContent(
      "Dra. Montes 3",
    );
    expect(screen.getByRole("tab", { name: /Dr\. Rodas/i })).toHaveTextContent(
      "Dr. Rodas 3",
    );

    // Open booking form
    fireEvent.click(screen.getByRole("button", { name: "Nueva cita" }));
    const dialog = screen.getByRole("dialog", { name: "Nueva cita" });

    // Choose patient Diego Fernando Barrios Tucux and overlapping slot 08:15-08:45 with Dra. Montes (occupied 08:00-08:30)
    fireEvent.change(within(dialog).getByLabelText("Paciente"), {
      target: { value: "demo-pat-7" },
    });
    fireEvent.change(within(dialog).getByLabelText("Profesional"), {
      target: { value: "demo-doc-1" },
    });
    fireEvent.change(within(dialog).getByLabelText("Hora de inicio"), {
      target: { value: "08:15" },
    });
    fireEvent.change(within(dialog).getByLabelText("Tipo de consulta"), {
      target: { value: "Seguimiento" },
    });

    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar cita" }));

    // Conflict alert shown, dialog stays open, and all form values are preserved
    const alert = within(dialog).getByRole("alert");
    expect(alert).toHaveTextContent(/Horario ocupado: Dra\. Valeria Montes/i);
    expect(within(dialog).getByLabelText("Paciente")).toHaveValue("demo-pat-7");
    expect(within(dialog).getByLabelText("Profesional")).toHaveValue(
      "demo-doc-1",
    );
    expect(within(dialog).getByLabelText("Hora de inicio")).toHaveValue("08:15");
    expect(within(dialog).getByLabelText("Hora de fin")).toHaveValue("08:45");
    expect(within(dialog).getByLabelText("Tipo de consulta")).toHaveValue(
      "Seguimiento",
    );

    // Change to contiguous slot 08:30 - 09:00 for Dra. Montes (adjacent to 08:00-08:30 and 09:00-09:30)
    fireEvent.change(within(dialog).getByLabelText("Hora de inicio"), {
      target: { value: "08:30" },
    });
    expect(within(dialog).getByLabelText("Hora de fin")).toHaveValue("09:00");

    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar cita" }));

    // Form closes, appointment appears, and counts update
    expect(
      screen.queryByRole("dialog", { name: "Nueva cita" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Diego Fernando Barrios Tucux")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent(
      "Todos 7",
    );
    expect(screen.getByRole("tab", { name: /Dra\. Montes/i })).toHaveTextContent(
      "Dra. Montes 4",
    );

    // Same 08:00-08:30 slot IS allowed for Dr. Alejandro Rodas (different doctor)
    fireEvent.click(screen.getByRole("button", { name: "Nueva cita" }));
    const dialog2 = screen.getByRole("dialog", { name: "Nueva cita" });
    fireEvent.change(within(dialog2).getByLabelText("Paciente"), {
      target: { value: "demo-pat-5" },
    });
    fireEvent.change(within(dialog2).getByLabelText("Profesional"), {
      target: { value: "demo-doc-2" },
    });
    fireEvent.change(within(dialog2).getByLabelText("Hora de inicio"), {
      target: { value: "08:00" },
    });
    fireEvent.click(within(dialog2).getByRole("button", { name: "30 min" }));
    fireEvent.click(within(dialog2).getByRole("button", { name: "Confirmar cita" }));

    expect(
      screen.queryByRole("dialog", { name: "Nueva cita" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent(
      "Todos 8",
    );
    expect(screen.getByRole("tab", { name: /Dr\. Rodas/i })).toHaveTextContent(
      "Dr. Rodas 4",
    );
  });

  it("reschedules an appointment validating collisions excluding self, marks En sala preserving time, and updates day counts (ST-009)", () => {
    render(<ReceptionDemoPage />);

    // Open Jorge Luis Cabrera Ixchop's 10:30-11:00 appointment with Dra. Montes
    fireEvent.click(
      screen.getByRole("button", {
        name: /Ver detalle de Jorge Luis Cabrera Ixchop, 10:30 a 11:00/i,
      }),
    );

    const detailDialog = screen.getByRole("dialog", { name: "Detalle de cita" });
    fireEvent.click(
      within(detailDialog).getByRole("button", { name: "Marcar en sala" }),
    );

    // Status changes to "En sala" and time stays 10:30 – 11:00
    expect(detailDialog).toHaveTextContent("En sala");
    expect(detailDialog).toHaveTextContent("10:30 – 11:00 (30 min)");

    // Open Reprogramar from detail drawer
    fireEvent.click(
      within(detailDialog).getByRole("button", { name: "Reprogramar" }),
    );

    const rescheduleDialog = screen.getByRole("dialog", {
      name: "Reprogramar cita",
    });

    // Self-overlap: moving 10:30-11:00 to 10:45-11:15 on same doctor must SUCCEED (excludes self)
    // First test conflict with Dra. Montes's 09:00-09:30 appointment
    fireEvent.change(
      within(rescheduleDialog).getByLabelText("Hora de inicio"),
      { target: { value: "09:15" } },
    );
    fireEvent.click(
      within(rescheduleDialog).getByRole("button", {
        name: "Guardar reprogramación",
      }),
    );
    expect(within(rescheduleDialog).getByRole("alert")).toHaveTextContent(
      /Horario ocupado: Dra\. Valeria Montes/i,
    );
    expect(within(rescheduleDialog).getByLabelText("Hora de inicio")).toHaveValue(
      "09:15",
    );

    // Self-overlap check: 10:45-11:15 on same day & doctor should work cleanly
    fireEvent.change(
      within(rescheduleDialog).getByLabelText("Hora de inicio"),
      { target: { value: "10:45" } },
    );
    fireEvent.click(
      within(rescheduleDialog).getByRole("button", {
        name: "Guardar reprogramación",
      }),
    );
    expect(
      screen.queryByRole("dialog", { name: "Reprogramar cita" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("10:45 – 11:15")).toBeInTheDocument();

    // Now move that same appointment to tomorrow (2026-12-14) at 11:00-11:30
    fireEvent.click(
      screen.getByRole("button", {
        name: /Ver detalle de Jorge Luis Cabrera Ixchop, 10:45 a 11:15/i,
      }),
    );
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Detalle de cita" })).getByRole(
        "button",
        { name: "Reprogramar" },
      ),
    );
    const rescheduleDialog2 = screen.getByRole("dialog", {
      name: "Reprogramar cita",
    });
    fireEvent.change(within(rescheduleDialog2).getByLabelText("Fecha"), {
      target: { value: "2026-12-14" },
    });
    fireEvent.change(
      within(rescheduleDialog2).getByLabelText("Hora de inicio"),
      { target: { value: "11:00" } },
    );
    fireEvent.click(
      within(rescheduleDialog2).getByRole("button", {
        name: "Guardar reprogramación",
      }),
    );

    // Old day (2026-12-13) now has 5 appointments (Dra. Montes dropped from 3 to 2)
    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent(
      "Todos 5",
    );
    expect(screen.getByRole("tab", { name: /Dra\. Montes/i })).toHaveTextContent(
      "Dra. Montes 2",
    );
    expect(
      screen.queryByText("Jorge Luis Cabrera Ixchop"),
    ).not.toBeInTheDocument();

    // Jump to new day (2026-12-14) via status banner action
    fireEvent.click(screen.getByRole("button", { name: "Ver en esa fecha" }));
    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent(
      "Todos 3",
    );
    expect(screen.getByRole("tab", { name: /Dra\. Montes/i })).toHaveTextContent(
      "Dra. Montes 1",
    );
    expect(screen.getByText("Jorge Luis Cabrera Ixchop")).toBeInTheDocument();
    expect(screen.getByText("11:00 – 11:30")).toBeInTheDocument();
    expect(screen.getByText("En sala")).toBeInTheDocument();
  });

  it("searches fictional patients, displays upcoming appointments, jumps to exact agenda date & doctor, and resets state on remount (ST-010)", () => {
    const firstRender = render(<ReceptionDemoPage />);

    // Create a new appointment for Mateo on 2026-12-15 with Dra. Montes to verify shared demo state
    fireEvent.click(screen.getByRole("button", { name: "Nueva cita" }));
    const createDialog = screen.getByRole("dialog", { name: "Nueva cita" });
    fireEvent.change(within(createDialog).getByLabelText("Paciente"), {
      target: { value: "demo-pat-6" },
    });
    fireEvent.change(within(createDialog).getByLabelText("Profesional"), {
      target: { value: "demo-doc-1" },
    });
    fireEvent.change(within(createDialog).getByLabelText("Fecha"), {
      target: { value: "2026-12-15" },
    });
    fireEvent.change(within(createDialog).getByLabelText("Hora de inicio"), {
      target: { value: "16:00" },
    });
    fireEvent.click(
      within(createDialog).getByRole("button", { name: "Confirmar cita" }),
    );

    // Navigate to Pacientes via left NavigationRail
    fireEvent.click(screen.getByRole("button", { name: "Pacientes" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Pacientes" }),
    ).toBeInTheDocument();

    // Accent-insensitive search for "vasquez" -> María Elena Vásquez de León
    const searchInput = screen.getByLabelText("Buscar paciente por nombre");
    fireEvent.change(searchInput, { target: { value: "vasquez" } });
    expect(screen.getByText("1 paciente")).toBeInTheDocument();
    const patientList = screen.getByRole("list", {
      name: "Listado de pacientes",
    });
    expect(
      within(patientList).getByText("María Elena Vásquez de León"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "María Elena Vásquez de León",
      }),
    ).toBeInTheDocument();

    // Clear search and select Mateo Sebastián Castillo Pérez
    fireEvent.click(screen.getByRole("button", { name: "Limpiar" }));
    expect(screen.getByText("7 pacientes")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Mateo Sebastián Castillo Pérez/i,
      }),
    );

    const patientCard = screen.getByRole("article", {
      name: /Ficha administrativa de Mateo Sebastián Castillo Pérez/i,
    });
    expect(patientCard).toHaveTextContent("Tutor: Claudia Pérez de Castillo");
    expect(patientCard).toHaveTextContent("Próximas citas (2)");
    expect(patientCard).toHaveTextContent("16:00 – 16:30");

    // Jump from the newly created 2026-12-15 appointment back to Agenda
    const jumpButtons = within(patientCard).getAllByRole("button", {
      name: "Ver en agenda",
    });
    fireEvent.click(jumpButtons[1]);

    expect(
      screen.getByRole("heading", { level: 1, name: "Agenda" }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Seleccionar fecha/i),
    ).toHaveValue("2026-12-15");
    expect(
      screen.getByRole("tab", { name: /Dra\. Montes/i }),
    ).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText("Mateo Sebastián Castillo Pérez"),
    ).toBeInTheDocument();
    expect(screen.getByText("16:00 – 16:30")).toBeInTheDocument();

    // Unmount and remount simulates full reload -> in-memory state resets cleanly
    firstRender.unmount();
    render(<ReceptionDemoPage />);
    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent(
      "Todos 6",
    );
    fireEvent.change(screen.getByLabelText(/Seleccionar fecha/i), {
      target: { value: "2026-12-15" },
    });
    expect(
      screen.queryByText("Mateo Sebastián Castillo Pérez"),
    ).not.toBeInTheDocument();
  });

  it("navigates from real agenda profile link to /demo/recepcion and restores focus on Escape in booking modal", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        date: "2026-12-13",
        timezone: "America/Guatemala",
        center: {
          id: "11111111-1111-4111-8111-111111111111",
          slug: "clinica-la-reforma",
          name: "Clínica Médica La Reforma · Zona 10, Guatemala",
        },
        doctors: [],
        appointments: [],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await screen.findByText("Sin citas para esta fecha");

    fireEvent.click(screen.getByRole("button", { name: "Perfil" }));
    fireEvent.click(
      screen.getByRole("link", {
        name: /Probar demo interactiva de recepción/i,
      }),
    );

    expect(window.location.pathname).toBe("/demo/recepcion");
    const newBtn = screen.getByRole("button", { name: "Nueva cita" });
    newBtn.focus();
    fireEvent.click(newBtn);
    expect(
      screen.getByRole("dialog", { name: "Nueva cita" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Nueva cita" }),
    ).not.toBeInTheDocument();
    expect(newBtn).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Perfil" }));
    fireEvent.click(
      screen.getByRole("link", { name: /Volver a agenda de lectura/i }),
    );
    expect(window.location.pathname).toBe("/");
    expect(
      await screen.findByText("Sin citas para esta fecha"),
    ).toBeInTheDocument();
  });
});
