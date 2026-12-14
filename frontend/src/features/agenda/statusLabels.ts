import type { AppointmentStatus } from "../../shared/api/appointments";

export interface StatusPresentation {
  label: string;
  className: string;
}

const STATUS_MAP: Record<AppointmentStatus, StatusPresentation> = {
  SCHEDULED: {
    label: "Programada",
    className: "status-pendiente",
  },
  CONFIRMED: {
    label: "Confirmada",
    className: "status-confirmada",
  },
  CHECKED_IN: {
    label: "En sala",
    className: "status-en-sala",
  },
  IN_PROGRESS: {
    label: "En consulta",
    className: "status-en-consulta",
  },
  COMPLETED: {
    label: "Finalizada",
    className: "status-finalizada",
  },
  CANCELLED: {
    label: "Cancelada",
    className: "status-cancelada",
  },
  NO_SHOW: {
    label: "No asistió",
    className: "status-cancelada",
  },
};

export function getStatusPresentation(status: AppointmentStatus): StatusPresentation {
  return STATUS_MAP[status];
}
