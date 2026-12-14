import { type ReactNode, useEffect, useRef } from "react";
import type { AppointmentItem } from "../../shared/api/appointments";
import {
  formatDurationMinutes,
  formatGuatemalaTime,
  formatSpanishLongDate,
  guatemalaTodayIso,
} from "../../shared/utils/date";
import { getStatusPresentation } from "./statusLabels";

interface AppointmentDetailDrawerProps {
  appointment: AppointmentItem | null;
  onClose: () => void;
  restoreFocusTo?: HTMLElement | null;
  actions?: ReactNode;
  children?: ReactNode;
}

export function AppointmentDetailDrawer({
  appointment,
  onClose,
  restoreFocusTo,
  actions,
  children,
}: AppointmentDetailDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousAppointmentIdRef = useRef<string | null>(null);
  const restoreTargetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!appointment) {
      if (previousAppointmentIdRef.current !== null) {
        const target = restoreTargetRef.current;
        previousAppointmentIdRef.current = null;
        restoreTargetRef.current = null;
        if (target && target.isConnected) {
          target.focus();
        }
      }
      return;
    }

    if (previousAppointmentIdRef.current === null) {
      restoreTargetRef.current =
        restoreFocusTo ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      closeButtonRef.current?.focus();
    } else if (restoreFocusTo) {
      restoreTargetRef.current = restoreFocusTo;
    }
    previousAppointmentIdRef.current = appointment.id;
  }, [appointment, restoreFocusTo]);

  useEffect(() => {
    if (!appointment) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [appointment, onClose]);

  if (!appointment) {
    return null;
  }

  const statusInfo = getStatusPresentation(appointment.status);
  const appointmentDateIso = guatemalaTodayIso(new Date(appointment.starts_at));
  const formattedDate = formatSpanishLongDate(appointmentDateIso);
  const startLabel = formatGuatemalaTime(appointment.starts_at);
  const endLabel = formatGuatemalaTime(appointment.ends_at);
  const durationLabel = formatDurationMinutes(
    appointment.starts_at,
    appointment.ends_at,
  );

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="detail-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="appointment-detail-title"
      >
        <div className="drawer-header">
          <div className="drawer-header-text">
            <p className="drawer-eyebrow">Cita administrativa</p>
            <h2 id="appointment-detail-title" className="drawer-title">
              Detalle de cita
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="drawer-close-btn"
            aria-label="Cerrar detalle de cita"
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6L18 18M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="drawer-body">
          <div className="detail-summary-bar">
            <span className={`status-tag ${statusInfo.className}`}>
              {statusInfo.label}
            </span>
            <span className="detail-time-pill">
              {startLabel} – {endLabel} · {durationLabel}
            </span>
          </div>

          <dl className="detail-list">
            <div className="detail-item">
              <dt>Paciente</dt>
              <dd className="detail-value-strong">{appointment.patient_name}</dd>
            </div>
            <div className="detail-item">
              <dt>Tipo de consulta</dt>
              <dd>{appointment.visit_type}</dd>
            </div>
            <div className="detail-item">
              <dt>Profesional</dt>
              <dd>
                <span>{appointment.doctor_name}</span>
                <span className="detail-sub">{appointment.doctor_specialty}</span>
              </dd>
            </div>
            <div className="detail-item">
              <dt>Fecha</dt>
              <dd>{formattedDate}</dd>
            </div>
            <div className="detail-item">
              <dt>Horario</dt>
              <dd className="detail-mono">
                {startLabel} – {endLabel} ({durationLabel})
              </dd>
            </div>
            <div className="detail-item">
              <dt>Estado</dt>
              <dd>{statusInfo.label}</dd>
            </div>
          </dl>

          {children}
        </div>

        <div className="drawer-footer">
          {actions}
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </section>
    </div>
  );
}
