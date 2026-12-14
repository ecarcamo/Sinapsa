export type AppointmentStatus =
  | "SCHEDULED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export interface CenterSummary {
  id: string;
  slug: string;
  name: string;
}

export interface DoctorSummary {
  id: string;
  full_name: string;
  specialty_code: string;
  specialty_label: string;
}

export interface AppointmentItem {
  id: string;
  doctor_id: string;
  doctor_name: string;
  doctor_specialty: string;
  patient_id: string;
  patient_name: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  visit_type: string;
}

export interface DailyAgendaResponse {
  date: string;
  timezone: string;
  center: CenterSummary;
  doctors: DoctorSummary[];
  appointments: AppointmentItem[];
}

interface ApiErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
  };
}

export async function fetchDailyAgenda(
  params: { date?: string; doctorId?: string | null },
  signal?: AbortSignal,
): Promise<DailyAgendaResponse> {
  const search = new URLSearchParams();
  if (params.date) {
    search.set("date", params.date);
  }
  if (params.doctorId) {
    search.set("doctor_id", params.doctorId);
  }

  const query = search.toString();
  const url = query ? `/api/appointments?${query}` : "/api/appointments";

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    let message = "No se pudo cargar la agenda del centro.";
    try {
      const payload = (await response.json()) as ApiErrorEnvelope;
      if (payload.error?.message) {
        message = payload.error.message;
      }
    } catch {
      // Fallback to generic message if response body is not JSON
    }
    throw new Error(message);
  }

  return (await response.json()) as DailyAgendaResponse;
}
