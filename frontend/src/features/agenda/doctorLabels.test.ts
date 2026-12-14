import { describe, expect, it } from "vitest";
import type { DoctorSummary } from "../../shared/api/appointments";
import { formatDoctorTabLabels } from "./doctorLabels";

function makeDoctor(
  id: string,
  full_name: string,
  specialty_label = "Medicina General",
): DoctorSummary {
  return {
    id,
    full_name,
    specialty_code: "general",
    specialty_label,
  };
}

describe("formatDoctorTabLabels", () => {
  it("handles zero doctors without errors", () => {
    expect(formatDoctorTabLabels([]).size).toBe(0);
  });

  it("formats standard clinical titles to compact readable names", () => {
    const labels = formatDoctorTabLabels([
      makeDoctor("1", "Dr. Alejandro Rodas", "Neumología"),
      makeDoctor("2", "Dra. Valeria Montes", "Cardiología"),
      makeDoctor("3", "Dra. Ana María de León", "Pediatría"),
    ]);

    expect(labels.get("1")).toBe("Dr. Rodas");
    expect(labels.get("2")).toBe("Dra. Montes");
    expect(labels.get("3")).toBe("Dra. de León");
  });

  it("disambiguates doctors sharing surname, initials, or full name", () => {
    const sameSurname = formatDoctorTabLabels([
      makeDoctor("1", "Dr. Alejandro Rodas", "Neumología"),
      makeDoctor("2", "Dr. Carlos Rodas", "Cardiología"),
    ]);
    expect(sameSurname.get("1")).toBe("Dr. A. Rodas");
    expect(sameSurname.get("2")).toBe("Dr. C. Rodas");

    const sameInitial = formatDoctorTabLabels([
      makeDoctor("1", "Dr. Alejandro Rodas", "Neumología"),
      makeDoctor("2", "Dr. Andrés Rodas", "Cardiología"),
    ]);
    expect(sameInitial.get("1")).toBe("Dr. Alejandro Rodas");
    expect(sameInitial.get("2")).toBe("Dr. Andrés Rodas");

    const sameFullNameDifferentSpec = formatDoctorTabLabels([
      makeDoctor("1", "Dr. Alejandro Rodas", "Neumología"),
      makeDoctor("2", "Dr. Alejandro Rodas", "Cardiología"),
    ]);
    expect(sameFullNameDifferentSpec.get("1")).toBe("Dr. Alejandro Rodas · Neumología");
    expect(sameFullNameDifferentSpec.get("2")).toBe("Dr. Alejandro Rodas · Cardiología");

    const identical = formatDoctorTabLabels([
      makeDoctor("1", "Dr. Alejandro Rodas", "Neumología"),
      makeDoctor("2", "Dr. Alejandro Rodas", "Neumología"),
    ]);
    expect(identical.get("1")).toBe("Dr. Alejandro Rodas · Neumología (1)");
    expect(identical.get("2")).toBe("Dr. Alejandro Rodas · Neumología (2)");
  });
});
