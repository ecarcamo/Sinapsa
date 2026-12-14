import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyAgendaResponse } from "../../shared/api/appointments";
import * as dateUtils from "../../shared/utils/date";
import { AgendaPage } from "./AgendaPage";

const DOCTORS = [
  {
    id: "33333333-3333-4333-8333-333333333302",
    full_name: "Dr. Alejandro Rodas",
    specialty_code: "pulmonology",
    specialty_label: "Neumología",
  },
  {
    id: "33333333-3333-4333-8333-333333333301",
    full_name: "Dra. Valeria Montes",
    specialty_code: "cardiology",
    specialty_label: "Cardiología",
  },
];

function makeAgendaResponse(
  overrides: Partial<DailyAgendaResponse> = {},
): DailyAgendaResponse {
  return {
    date: "2026-12-13",
    timezone: "America/Guatemala",
    center: {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "clinica-la-reforma",
      name: "Clínica Médica La Reforma · Zona 10, Guatemala",
    },
    doctors: DOCTORS,
    appointments: [
      {
        id: "55555555-5555-4555-8555-555555555501",
        doctor_id: DOCTORS[1].id,
        doctor_name: DOCTORS[1].full_name,
        doctor_specialty: DOCTORS[1].specialty_label,
        patient_id: "44444444-4444-4444-8444-444444444401",
        patient_name: "María Elena Vásquez de León",
        starts_at: "2026-12-13T08:00:00-06:00",
        ends_at: "2026-12-13T08:30:00-06:00",
        status: "CONFIRMED",
        visit_type: "Control programado",
      },
      {
        id: "55555555-5555-4555-8555-555555555502",
        doctor_id: DOCTORS[0].id,
        doctor_name: DOCTORS[0].full_name,
        doctor_specialty: DOCTORS[0].specialty_label,
        patient_id: "44444444-4444-4444-8444-444444444402",
        patient_name: "Carlos Roberto Méndez Choc",
        starts_at: "2026-12-13T09:15:00-06:00",
        ends_at: "2026-12-13T09:45:00-06:00",
        status: "IN_PROGRESS",
        visit_type: "Seguimiento",
      },
    ],
    ...overrides,
  };
}

describe("AgendaPage", () => {
  beforeEach(() => {
    vi.spyOn(dateUtils, "guatemalaTodayIso").mockReturnValue("2026-12-13");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders Variant C header, horizontal doctor tabs with counts, and no brand/redundant header chrome", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => makeAgendaResponse(),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(<AgendaPage />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Cargando citas del día",
    );

    expect(
      await screen.findByText("María Elena Vásquez de León"),
    ).toBeInTheDocument();
    expect(screen.getByText("Carlos Roberto Méndez Choc")).toBeInTheDocument();

    // Header: discrete center name + Agenda title, localized date trigger, no Hoy when already on today
    expect(
      screen.getByText("Clínica Médica La Reforma · Zona 10, Guatemala"),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Agenda" })).toBeInTheDocument();
    expect(screen.getByText("Bienvenida, Ana")).toBeInTheDocument();
    expect(screen.getByText("Dom, 13 dic 2026")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Seleccionar fecha (Domingo, 13 de diciembre de 2026)"),
    ).toHaveValue("2026-12-13");
    expect(screen.queryByRole("button", { name: "Hoy" })).not.toBeInTheDocument();

    // Removed elements & brand absence
    expect(screen.queryByText(/sinapsa/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Citas del día")).not.toBeInTheDocument();
    expect(screen.queryByText("Solo lectura")).not.toBeInTheDocument();
    expect(screen.queryByText("2 citas")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Hora local · America/Guatemala"),
    ).not.toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/sinapsa/i);

    // Horizontal tab strip with real day counts
    const tablist = screen.getByRole("tablist", { name: "Filtrar por profesional" });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveTextContent("Todos 2");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveTextContent("Dr. Rodas 1");
    expect(tabs[2]).toHaveTextContent("Dra. Montes 1");

    expect(screen.getByText("08:00 – 08:30")).toBeInTheDocument();
    expect(screen.getByText("Confirmada")).toBeInTheDocument();
    expect(screen.getByText("En consulta")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/appointments",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("filters appointments in memory with stable counts and updates counts when changing day", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("date=2026-12-14")) {
        return {
          ok: true,
          json: async () =>
            makeAgendaResponse({
              date: "2026-12-14",
              appointments: [
                {
                  id: "55555555-5555-4555-8555-555555555509",
                  doctor_id: DOCTORS[1].id,
                  doctor_name: DOCTORS[1].full_name,
                  doctor_specialty: DOCTORS[1].specialty_label,
                  patient_id: "44444444-4444-4444-8444-444444444409",
                  patient_name: "Ana Lucía Estrada",
                  starts_at: "2026-12-14T10:00:00-06:00",
                  ends_at: "2026-12-14T10:30:00-06:00",
                  status: "SCHEDULED",
                  visit_type: "Primera vez",
                },
              ],
            }),
        };
      }
      if (url.includes("date=2026-12-21")) {
        return {
          ok: true,
          json: async () =>
            makeAgendaResponse({
              date: "2026-12-21",
              appointments: [],
            }),
        };
      }
      return {
        ok: true,
        json: async () => makeAgendaResponse(),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AgendaPage />);
    await screen.findByText("María Elena Vásquez de León");

    // Switch tab to Dr. Rodas: filters in memory without calling fetch again, counts remain stable
    const rodasTab = screen.getByRole("tab", { name: /Dr\. Rodas/i });
    fireEvent.click(rodasTab);

    expect(rodasTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Carlos Roberto Méndez Choc")).toBeInTheDocument();
    expect(
      screen.queryByText("María Elena Vásquez de León"),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent("Todos 2");
    expect(screen.getByRole("tab", { name: /Dra\. Montes/i })).toHaveTextContent(
      "Dra. Montes 1",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Navigate to next day (2026-12-14): Dr. Rodas has 0 appointments, Dra. Montes has 1
    fireEvent.click(screen.getByRole("button", { name: "Día siguiente" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/appointments?date=2026-12-14",
        expect.anything(),
      );
    });

    expect(
      await screen.findByText("Sin citas para esta fecha"),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Todos/i })).toHaveTextContent("Todos 1");
    expect(screen.getByRole("tab", { name: /Dr\. Rodas/i })).toHaveTextContent(
      "Dr. Rodas 0",
    );
    expect(screen.getByRole("tab", { name: /Dra\. Montes/i })).toHaveTextContent(
      "Dra. Montes 1",
    );

    // Compact Hoy button is now visible in header; clear doctor filter shows day appointment
    expect(screen.getByRole("button", { name: "Hoy" })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Ver todos los médicos" }),
    );
    expect(screen.getByText("Ana Lucía Estrada")).toBeInTheDocument();

    // Pick a date via native date input
    const dateInput = screen.getByLabelText(/Seleccionar fecha/i);
    fireEvent.change(dateInput, { target: { value: "2026-12-21" } });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/appointments?date=2026-12-21",
        expect.anything(),
      );
    });
    expect(
      await screen.findByRole("tab", { name: /Todos 0/i }),
    ).toBeInTheDocument();

    // Return to today via compact Hoy action
    fireEvent.click(screen.getByRole("button", { name: "Hoy" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/appointments?date=2026-12-13",
        expect.anything(),
      );
    });
    expect(
      await screen.findByText("María Elena Vásquez de León"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hoy" })).not.toBeInTheDocument();
  });

  it("handles zero doctors and repeated doctor names dynamically", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () =>
          makeAgendaResponse({
            doctors: [],
            appointments: [],
          }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () =>
          makeAgendaResponse({
            date: "2026-12-14",
            doctors: [
              {
                id: "doc-1",
                full_name: "Dr. Alejandro Rodas",
                specialty_code: "pulmonology",
                specialty_label: "Neumología",
              },
              {
                id: "doc-2",
                full_name: "Dr. Carlos Rodas",
                specialty_code: "cardiology",
                specialty_label: "Cardiología",
              },
            ],
            appointments: [],
          }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<AgendaPage />);
    expect(await screen.findByRole("tab", { name: /Todos 0/i })).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Día siguiente" }));
    expect(
      await screen.findByRole("tab", { name: /Dr\. A\. Rodas 0/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /Dr\. C\. Rodas 0/i }),
    ).toBeInTheDocument();
  });

  it("displays accessible error banner without brand names and retries on failure", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error(""))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => makeAgendaResponse(),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<AgendaPage />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No se pudo conectar con el servidor local.");
    expect(alert.textContent).not.toMatch(/sinapsa/i);

    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(
      await screen.findByText("María Elena Vásquez de León"),
    ).toBeInTheDocument();
  });

  it("keeps demo/read-only context and Guatemala time in the bottom-left profile panel", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => makeAgendaResponse(),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AgendaPage />);
    await screen.findByText("María Elena Vásquez de León");

    const profileBtn = screen.getByRole("button", { name: "Perfil" });
    expect(profileBtn).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("dialog", { name: "Perfil de demostración" }),
    ).not.toBeInTheDocument();

    fireEvent.click(profileBtn);
    expect(profileBtn).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("dialog", { name: "Perfil de demostración" });
    expect(panel).toHaveTextContent("Ana");
    expect(panel).toHaveTextContent("Recepción · Modo demo · Solo lectura");
    expect(panel).toHaveTextContent(
      "Clínica Médica La Reforma · Zona 10, Guatemala",
    );
    expect(panel).toHaveTextContent("Hora local · America/Guatemala");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(profileBtn).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("dialog", { name: "Perfil de demostración" }),
    ).not.toBeInTheDocument();
  });

  it("opens administrative appointment detail without extra fetch, restores focus on Escape, and preserves doctor filter and scroll (ST-007)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => makeAgendaResponse(),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(<AgendaPage />);
    await screen.findByText("María Elena Vásquez de León");

    // Apply doctor filter before opening detail
    const rodasTab = screen.getByRole("tab", { name: /Dr\. Rodas/i });
    fireEvent.click(rodasTab);
    expect(rodasTab).toHaveAttribute("aria-selected", "true");

    const tableWrap = container.querySelector(".table-wrap") as HTMLElement;
    tableWrap.scrollTop = 120;

    const triggerBtn = screen.getByRole("button", {
      name: /Ver detalle de Carlos Roberto Méndez Choc, 09:15 a 09:45/i,
    });
    triggerBtn.focus();
    fireEvent.click(triggerBtn);

    const dialog = screen.getByRole("dialog", { name: "Detalle de cita" });
    expect(dialog).toHaveTextContent("Carlos Roberto Méndez Choc");
    expect(dialog).toHaveTextContent("Dr. Alejandro Rodas");
    expect(dialog).toHaveTextContent("Neumología");
    expect(dialog).toHaveTextContent("Domingo, 13 de diciembre de 2026");
    expect(dialog).toHaveTextContent("09:15 – 09:45 (30 min)");
    expect(dialog).toHaveTextContent("En consulta");
    expect(dialog).toHaveTextContent("Seguimiento");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Detalle de cita" }),
    ).not.toBeInTheDocument();
    expect(triggerBtn).toHaveFocus();
    expect(rodasTab).toHaveAttribute("aria-selected", "true");
    expect(tableWrap.scrollTop).toBe(120);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("exposes a discrete link to /demo/recepcion inside the profile panel", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => makeAgendaResponse(),
    });
    vi.stubGlobal("fetch", fetchMock);
    const onOpenDemo = vi.fn();

    render(<AgendaPage onOpenReceptionDemo={onOpenDemo} />);
    await screen.findByText("María Elena Vásquez de León");

    fireEvent.click(screen.getByRole("button", { name: "Perfil" }));
    const demoLink = screen.getByRole("link", {
      name: /Probar demo interactiva de recepción/i,
    });
    expect(demoLink).toHaveAttribute("href", "/demo/recepcion");

    fireEvent.click(demoLink);
    expect(onOpenDemo).toHaveBeenCalledTimes(1);
  });
});
