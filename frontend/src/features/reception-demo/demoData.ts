import type {
  AppointmentItem,
  CenterSummary,
  DoctorSummary,
} from "../../shared/api/appointments";
import {
  formatGuatemalaTime,
  guatemalaTodayIso,
  shiftIsoDate,
} from "../../shared/utils/date";

export interface DemoPatient {
  id: string;
  center_id: string;
  full_name: string;
  birth_date: string;
  phone_whatsapp: string;
  guardian_name?: string;
  admin_note?: string;
}

export interface ReceptionDemoState {
  center: CenterSummary;
  doctors: DoctorSummary[];
  patients: DemoPatient[];
  appointments: AppointmentItem[];
}

export interface SlotConflict {
  conflictingAppointment: AppointmentItem;
  message: string;
}

export const VISIT_TYPE_OPTIONS = [
  "Control programado",
  "Primera consulta",
  "Seguimiento",
  "Revisión de estudios",
  "Control pediátrico",
  "Evaluación respiratoria",
] as const;

export const DURATION_PRESETS = [15, 30, 45, 60] as const;

export function buildGuatemalaTimestamp(dateIso: string, timeHm: string): string {
  return `${dateIso}T${timeHm}:00-06:00`;
}

export function addMinutesToTime(
  timeHm: string,
  durationMinutes: number,
): string | null {
  const match = /^(\d{2}):(\d{2})$/.exec(timeHm);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59 || durationMinutes <= 0) {
    return null;
  }
  const totalMinutes = hours * 60 + minutes + durationMinutes;
  if (totalMinutes >= 24 * 60) {
    return null;
  }
  const nextHours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const nextMinutes = String(totalMinutes % 60).padStart(2, "0");
  return `${nextHours}:${nextMinutes}`;
}

export function diffMinutesFromTimes(startHm: string, endHm: string): number | null {
  const startMatch = /^(\d{2}):(\d{2})$/.exec(startHm);
  const endMatch = /^(\d{2}):(\d{2})$/.exec(endHm);
  if (!startMatch || !endMatch) {
    return null;
  }
  const startTotal = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const endTotal = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  return endTotal - startTotal;
}

export function sortAppointmentsChronologically(
  appointments: readonly AppointmentItem[],
): AppointmentItem[] {
  return [...appointments].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  );
}

export function findDoctorSlotConflict(params: {
  appointments: readonly AppointmentItem[];
  doctorId: string;
  startsAt: string;
  endsAt: string;
  excludeAppointmentId?: string;
}): SlotConflict | null {
  const newStart = Date.parse(params.startsAt);
  const newEnd = Date.parse(params.endsAt);

  if (Number.isNaN(newStart) || Number.isNaN(newEnd) || newEnd <= newStart) {
    return null;
  }

  for (const appointment of params.appointments) {
    if (appointment.id === params.excludeAppointmentId) {
      continue;
    }
    if (appointment.doctor_id !== params.doctorId) {
      continue;
    }
    if (appointment.status === "CANCELLED" || appointment.status === "NO_SHOW") {
      continue;
    }

    const existingStart = Date.parse(appointment.starts_at);
    const existingEnd = Date.parse(appointment.ends_at);
    if (newStart < existingEnd && existingStart < newEnd) {
      const startLabel = formatGuatemalaTime(appointment.starts_at);
      const endLabel = formatGuatemalaTime(appointment.ends_at);
      return {
        conflictingAppointment: appointment,
        message: `Horario ocupado: ${appointment.doctor_name} ya tiene una cita de ${startLabel} a ${endLabel} (${appointment.patient_name}).`,
      };
    }
  }

  return null;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function filterCenterPatients(
  patients: readonly DemoPatient[],
  centerId: string,
  query: string,
): DemoPatient[] {
  const normalizedQuery = normalizeSearchText(query);
  return patients.filter((patient) => {
    if (patient.center_id !== centerId) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return normalizeSearchText(patient.full_name).includes(normalizedQuery);
  });
}

export function getUpcomingPatientAppointments(
  appointments: readonly AppointmentItem[],
  patientId: string,
  fromDateIso: string,
): AppointmentItem[] {
  return sortAppointmentsChronologically(
    appointments.filter((appointment) => {
      if (appointment.patient_id !== patientId) {
        return false;
      }
      if (appointment.status === "CANCELLED" || appointment.status === "NO_SHOW") {
        return false;
      }
      const appointmentDate = guatemalaTodayIso(new Date(appointment.starts_at));
      return appointmentDate >= fromDateIso;
    }),
  );
}

export function createInitialReceptionDemoState(
  baseTodayIso: string = guatemalaTodayIso(),
): ReceptionDemoState {
  const center: CenterSummary = {
    id: "demo-center-1",
    slug: "clinica-la-reforma",
    name: "Clínica Médica La Reforma · Zona 10, Guatemala",
  };

  const doctors: DoctorSummary[] = [
    {
      id: "demo-doc-1",
      full_name: "Dra. Valeria Montes",
      specialty_code: "cardiology",
      specialty_label: "Cardiología",
    },
    {
      id: "demo-doc-2",
      full_name: "Dr. Alejandro Rodas",
      specialty_code: "pulmonology",
      specialty_label: "Neumología",
    },
  ];

  const patients: DemoPatient[] = [
    {
      id: "demo-pat-1",
      center_id: center.id,
      full_name: "María Elena Vásquez de León",
      birth_date: "1958-04-12",
      phone_whatsapp: "+502 5500-0101",
      admin_note: "Prefiere horario matutino",
    },
    {
      id: "demo-pat-2",
      center_id: center.id,
      full_name: "Carlos Roberto Méndez Choc",
      birth_date: "1972-09-23",
      phone_whatsapp: "+502 5500-0102",
      admin_note: "Seguro médico privado",
    },
    {
      id: "demo-pat-3",
      center_id: center.id,
      full_name: "Sofía Alejandra Morales Mérida",
      birth_date: "1989-11-05",
      phone_whatsapp: "+502 5500-0103",
    },
    {
      id: "demo-pat-4",
      center_id: center.id,
      full_name: "Jorge Luis Cabrera Ixchop",
      birth_date: "1964-02-18",
      phone_whatsapp: "+502 5500-0104",
      admin_note: "Confirmación por WhatsApp",
    },
    {
      id: "demo-pat-5",
      center_id: center.id,
      full_name: "Ana Lucía Herrera Xicará",
      birth_date: "1981-07-30",
      phone_whatsapp: "+502 5500-0105",
    },
    {
      id: "demo-pat-6",
      center_id: center.id,
      full_name: "Mateo Sebastián Castillo Pérez",
      birth_date: "2018-06-14",
      phone_whatsapp: "+502 5500-0106",
      guardian_name: "Claudia Pérez de Castillo",
      admin_note: "Paciente menor · acompaña su tutora",
    },
    {
      id: "demo-pat-7",
      center_id: center.id,
      full_name: "Diego Fernando Barrios Tucux",
      birth_date: "1994-03-09",
      phone_whatsapp: "+502 5500-0107",
    },
  ];

  const tomorrowIso = shiftIsoDate(baseTodayIso, 1);
  const dayAfterIso = shiftIsoDate(baseTodayIso, 2);

  const doctorById = new Map(doctors.map((d) => [d.id, d]));
  const patientById = new Map(patients.map((p) => [p.id, p]));

  const makeAppointment = (
    id: string,
    doctorId: string,
    patientId: string,
    dateIso: string,
    startHm: string,
    endHm: string,
    status: AppointmentItem["status"],
    visitType: string,
  ): AppointmentItem => {
    const doctor = doctorById.get(doctorId)!;
    const patient = patientById.get(patientId)!;
    return {
      id,
      doctor_id: doctor.id,
      doctor_name: doctor.full_name,
      doctor_specialty: doctor.specialty_label,
      patient_id: patient.id,
      patient_name: patient.full_name,
      starts_at: buildGuatemalaTimestamp(dateIso, startHm),
      ends_at: buildGuatemalaTimestamp(dateIso, endHm),
      status,
      visit_type: visitType,
    };
  };

  const appointments = sortAppointmentsChronologically([
    makeAppointment(
      "demo-apt-1",
      "demo-doc-1",
      "demo-pat-1",
      baseTodayIso,
      "08:00",
      "08:30",
      "CONFIRMED",
      "Control programado",
    ),
    makeAppointment(
      "demo-apt-2",
      "demo-doc-2",
      "demo-pat-2",
      baseTodayIso,
      "08:30",
      "09:00",
      "IN_PROGRESS",
      "Seguimiento",
    ),
    makeAppointment(
      "demo-apt-3",
      "demo-doc-1",
      "demo-pat-3",
      baseTodayIso,
      "09:00",
      "09:30",
      "CONFIRMED",
      "Primera consulta",
    ),
    makeAppointment(
      "demo-apt-4",
      "demo-doc-2",
      "demo-pat-6",
      baseTodayIso,
      "09:45",
      "10:15",
      "CONFIRMED",
      "Control pediátrico",
    ),
    makeAppointment(
      "demo-apt-5",
      "demo-doc-1",
      "demo-pat-4",
      baseTodayIso,
      "10:30",
      "11:00",
      "SCHEDULED",
      "Revisión de estudios",
    ),
    makeAppointment(
      "demo-apt-6",
      "demo-doc-2",
      "demo-pat-5",
      baseTodayIso,
      "11:15",
      "11:45",
      "CANCELLED",
      "Evaluación respiratoria",
    ),
    makeAppointment(
      "demo-apt-7",
      "demo-doc-2",
      "demo-pat-1",
      tomorrowIso,
      "09:00",
      "09:30",
      "CONFIRMED",
      "Control programado",
    ),
    makeAppointment(
      "demo-apt-8",
      "demo-doc-2",
      "demo-pat-4",
      tomorrowIso,
      "10:00",
      "10:30",
      "SCHEDULED",
      "Seguimiento",
    ),
    makeAppointment(
      "demo-apt-9",
      "demo-doc-1",
      "demo-pat-7",
      dayAfterIso,
      "14:00",
      "14:30",
      "CONFIRMED",
      "Primera consulta",
    ),
    makeAppointment(
      "demo-apt-10",
      "demo-doc-2",
      "demo-pat-5",
      dayAfterIso,
      "15:00",
      "15:30",
      "SCHEDULED",
      "Control programado",
    ),
  ]);

  return {
    center,
    doctors,
    patients,
    appointments,
  };
}
