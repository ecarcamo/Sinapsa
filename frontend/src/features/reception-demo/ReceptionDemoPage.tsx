import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import type { AppointmentItem } from "../../shared/api/appointments";
import {
  formatDurationMinutes,
  formatGuatemalaTime,
  formatSpanishCompactDate,
  formatSpanishLongDate,
  guatemalaTodayIso,
  shiftIsoDate,
} from "../../shared/utils/date";
import { AppointmentDetailDrawer } from "../agenda/AppointmentDetailDrawer";
import { formatDoctorTabLabels } from "../agenda/doctorLabels";
import {
  DEMO_RECEPTION_USER,
  NavigationRail,
  type RailSection,
} from "../agenda/NavigationRail";
import { getStatusPresentation } from "../agenda/statusLabels";
import {
  type AppointmentBookingPayload,
  AppointmentFormDrawer,
  type AppointmentReschedulePayload,
} from "./AppointmentFormDrawer";
import {
  createInitialReceptionDemoState,
  type ReceptionDemoState,
  sortAppointmentsChronologically,
} from "./demoData";
import { PatientsDirectoryView } from "./PatientsDirectoryView";

interface ReceptionDemoPageProps {
  onExitDemo?: () => void;
}

interface StatusBanner {
  message: string;
  jumpTarget?: {
    dateIso: string;
    doctorId: string | null;
    label: string;
  };
}

export function ReceptionDemoPage({ onExitDemo }: ReceptionDemoPageProps = {}) {
  const todayIso = guatemalaTodayIso();
  const [demoState, setDemoState] = useState<ReceptionDemoState>(() =>
    createInitialReceptionDemoState(todayIso),
  );
  const [activeSection, setActiveSection] = useState<RailSection>("agenda");
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(
    null,
  );
  const [highlightedAppointmentId, setHighlightedAppointmentId] = useState<
    string | null
  >(null);
  const [statusBanner, setStatusBanner] = useState<StatusBanner | null>(null);

  const [formModal, setFormModal] = useState<
    | { isOpen: false }
    | {
        isOpen: true;
        mode: "create";
        initialPatientId?: string | null;
        restoreFocusTo: HTMLElement | null;
      }
    | {
        isOpen: true;
        mode: "reschedule";
        appointment: AppointmentItem;
        restoreFocusTo: HTMLElement | null;
      }
  >({ isOpen: false });

  const nextIdCounterRef = useRef(100);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const rowTriggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const detailTriggerRef = useRef<HTMLElement | null>(null);
  const newAppointmentBtnRef = useRef<HTMLButtonElement | null>(null);

  const { center, doctors, patients, appointments } = demoState;

  const doctorTabLabels = useMemo(
    () => formatDoctorTabLabels(doctors),
    [doctors],
  );

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) ?? null,
    [doctors, selectedDoctorId],
  );

  const dayAppointments = useMemo(
    () =>
      sortAppointmentsChronologically(
        appointments.filter(
          (appointment) =>
            guatemalaTodayIso(new Date(appointment.starts_at)) === selectedDate,
        ),
      ),
    [appointments, selectedDate],
  );

  const appointmentCountsByDoctor = useMemo(() => {
    const counts = new Map<string, number>();
    for (const appointment of dayAppointments) {
      counts.set(
        appointment.doctor_id,
        (counts.get(appointment.doctor_id) ?? 0) + 1,
      );
    }
    return counts;
  }, [dayAppointments]);

  const visibleAppointments = useMemo(() => {
    if (!selectedDoctorId) {
      return dayAppointments;
    }
    return dayAppointments.filter(
      (appointment) => appointment.doctor_id === selectedDoctorId,
    );
  }, [dayAppointments, selectedDoctorId]);

  const selectedAppointment = useMemo(
    () =>
      selectedAppointmentId
        ? visibleAppointments.find(
            (appointment) => appointment.id === selectedAppointmentId,
          ) ?? null
        : null,
    [selectedAppointmentId, visibleAppointments],
  );

  const handleSelectSection = useCallback((section: RailSection) => {
    setSelectedAppointmentId(null);
    setActiveSection(section);
  }, []);

  const handleSelectDoctor = useCallback((doctorId: string | null) => {
    setSelectedAppointmentId(null);
    setHighlightedAppointmentId(null);
    setSelectedDoctorId(doctorId);
  }, []);

  const handlePrevDay = useCallback(() => {
    setSelectedAppointmentId(null);
    setHighlightedAppointmentId(null);
    setSelectedDate((current) => shiftIsoDate(current, -1));
  }, []);

  const handleNextDay = useCallback(() => {
    setSelectedAppointmentId(null);
    setHighlightedAppointmentId(null);
    setSelectedDate((current) => shiftIsoDate(current, 1));
  }, []);

  const handleToday = useCallback(() => {
    setSelectedAppointmentId(null);
    setHighlightedAppointmentId(null);
    setSelectedDate(guatemalaTodayIso());
  }, []);

  const handleTabListKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const tabIds: Array<string | null> = [null, ...doctors.map((d) => d.id)];
      if (tabIds.length <= 1) {
        return;
      }

      const currentIndex = Math.max(0, tabIds.indexOf(selectedDoctorId));
      let nextIndex: number | null = null;

      if (event.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % tabIds.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + tabIds.length) % tabIds.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabIds.length - 1;
      }

      if (nextIndex === null) {
        return;
      }

      event.preventDefault();
      handleSelectDoctor(tabIds[nextIndex]);
      const tabButtons =
        tabListRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      tabButtons?.[nextIndex]?.focus();
    },
    [doctors, handleSelectDoctor, selectedDoctorId],
  );

  const openNativeDatePicker = useCallback((input: HTMLInputElement) => {
    try {
      input.showPicker?.();
    } catch {
      // Fall back to browser's native input interaction when showPicker is unsupported
    }
  }, []);

  const handleOpenAppointment = useCallback(
    (appointmentId: string, triggerEl: HTMLElement | null) => {
      detailTriggerRef.current = triggerEl;
      setHighlightedAppointmentId(null);
      setSelectedAppointmentId(appointmentId);
    },
    [],
  );

  const handleCloseAppointment = useCallback(() => {
    setSelectedAppointmentId(null);
  }, []);

  const handleOpenCreateForm = useCallback(
    (options?: {
      patientId?: string | null;
      restoreFocusTo?: HTMLElement | null;
    }) => {
      setSelectedAppointmentId(null);
      setFormModal({
        isOpen: true,
        mode: "create",
        initialPatientId: options?.patientId ?? null,
        restoreFocusTo:
          options?.restoreFocusTo ??
          (document.activeElement instanceof HTMLElement
            ? document.activeElement
            : newAppointmentBtnRef.current),
      });
    },
    [],
  );

  const handleOpenRescheduleForm = useCallback((appointment: AppointmentItem) => {
    const rowTrigger =
      rowTriggerRefs.current.get(appointment.id) ?? detailTriggerRef.current;
    setSelectedAppointmentId(null);
    setFormModal({
      isOpen: true,
      mode: "reschedule",
      appointment,
      restoreFocusTo: rowTrigger,
    });
  }, []);

  const handleCreateAppointment = useCallback(
    (payload: AppointmentBookingPayload) => {
      const patient = patients.find((p) => p.id === payload.patientId);
      const doctor = doctors.find((d) => d.id === payload.doctorId);
      if (!patient || !doctor) {
        return;
      }

      nextIdCounterRef.current += 1;
      const newId = `demo-apt-${nextIdCounterRef.current}`;
      const newAppointment: AppointmentItem = {
        id: newId,
        doctor_id: doctor.id,
        doctor_name: doctor.full_name,
        doctor_specialty: doctor.specialty_label,
        patient_id: patient.id,
        patient_name: patient.full_name,
        starts_at: payload.startsAt,
        ends_at: payload.endsAt,
        status: "SCHEDULED",
        visit_type: payload.visitType,
      };

      setDemoState((prev) => ({
        ...prev,
        appointments: sortAppointmentsChronologically([
          ...prev.appointments,
          newAppointment,
        ]),
      }));

      const bookedDateIso = guatemalaTodayIso(new Date(payload.startsAt));
      setActiveSection("agenda");
      setSelectedDate(bookedDateIso);
      setSelectedDoctorId((current) =>
        current !== null && current !== doctor.id ? doctor.id : current,
      );
      setHighlightedAppointmentId(newId);
      setFormModal({ isOpen: false });
      setStatusBanner({
        message: `Cita reservada para ${patient.full_name} con ${doctor.full_name} (${formatSpanishCompactDate(bookedDateIso)}, ${formatGuatemalaTime(payload.startsAt)} – ${formatGuatemalaTime(payload.endsAt)}).`,
      });
    },
    [doctors, patients],
  );

  const handleRescheduleAppointment = useCallback(
    (payload: AppointmentReschedulePayload) => {
      const doctor = doctors.find((d) => d.id === payload.doctorId);
      if (!doctor) {
        return;
      }

      let movedPatientName = "";
      setDemoState((prev) => ({
        ...prev,
        appointments: sortAppointmentsChronologically(
          prev.appointments.map((appointment) => {
            if (appointment.id !== payload.appointmentId) {
              return appointment;
            }
            movedPatientName = appointment.patient_name;
            return {
              ...appointment,
              doctor_id: doctor.id,
              doctor_name: doctor.full_name,
              doctor_specialty: doctor.specialty_label,
              starts_at: payload.startsAt,
              ends_at: payload.endsAt,
            };
          }),
        ),
      }));

      const newDateIso = guatemalaTodayIso(new Date(payload.startsAt));
      const newDateLabel = formatSpanishCompactDate(newDateIso);
      const timeRange = `${formatGuatemalaTime(payload.startsAt)} – ${formatGuatemalaTime(payload.endsAt)}`;
      const movedToOtherView =
        newDateIso !== selectedDate ||
        (selectedDoctorId !== null && selectedDoctorId !== doctor.id);

      setFormModal({ isOpen: false });
      setHighlightedAppointmentId(
        movedToOtherView ? null : payload.appointmentId,
      );
      setStatusBanner({
        message: `Cita de ${movedPatientName || "paciente"} reprogramada para ${newDateLabel} (${timeRange}) con ${doctor.full_name}.`,
        jumpTarget: movedToOtherView
          ? {
              dateIso: newDateIso,
              doctorId: doctor.id,
              label: "Ver en esa fecha",
            }
          : undefined,
      });
    },
    [doctors, selectedDate, selectedDoctorId],
  );

  const handleMarkInRoom = useCallback((appointmentId: string) => {
    let targetName = "";
    let timeRange = "";
    setDemoState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((appointment) => {
        if (appointment.id !== appointmentId) {
          return appointment;
        }
        targetName = appointment.patient_name;
        timeRange = `${formatGuatemalaTime(appointment.starts_at)} – ${formatGuatemalaTime(appointment.ends_at)}`;
        return {
          ...appointment,
          status: "CHECKED_IN",
        };
      }),
    }));

    setStatusBanner({
      message: `${targetName || "Paciente"} marcada en sala (${timeRange}).`,
    });
  }, []);

  const handleJumpToAppointment = useCallback(
    (appointment: AppointmentItem) => {
      const targetDateIso = guatemalaTodayIso(new Date(appointment.starts_at));
      setActiveSection("agenda");
      setSelectedDate(targetDateIso);
      setSelectedDoctorId(appointment.doctor_id);
      setSelectedAppointmentId(null);
      setHighlightedAppointmentId(appointment.id);
      setStatusBanner(null);
    },
    [],
  );

  const profileExitLink = useMemo(
    () => ({
      label: "Volver a agenda de lectura",
      href: "/",
      onClick: () => {
        if (onExitDemo) {
          onExitDemo();
        } else {
          window.location.assign("/");
        }
      },
    }),
    [onExitDemo],
  );

  const isToday = selectedDate === todayIso;
  const compactDateLabel = formatSpanishCompactDate(selectedDate);
  const longDateLabel = formatSpanishLongDate(selectedDate);

  const canMarkInRoom =
    selectedAppointment !== null &&
    (selectedAppointment.status === "SCHEDULED" ||
      selectedAppointment.status === "CONFIRMED");
  const canReschedule =
    selectedAppointment !== null &&
    selectedAppointment.status !== "CANCELLED" &&
    selectedAppointment.status !== "COMPLETED" &&
    selectedAppointment.status !== "NO_SHOW";

  return (
    <div className="app-shell">
      <NavigationRail
        centerName={center.name}
        userName={DEMO_RECEPTION_USER.name}
        userInitial={DEMO_RECEPTION_USER.initial}
        userRole={DEMO_RECEPTION_USER.role}
        activeSection={activeSection}
        patientsEnabled={true}
        onSelectSection={handleSelectSection}
        profileModeLabel="Demo interactiva en memoria"
        profileNote="Datos ficticios locales sin guardado en servidor. Al recargar se reinician."
        profileLink={profileExitLink}
      />

      <main className="workspace">
        <header className="topbar">
          <div className="header-identity">
            <p className="clinic-name">{center.name}</p>
            <h1 className="page-title" id="demo-page-title">
              {activeSection === "agenda" ? "Agenda" : "Pacientes"}
            </h1>
            <p className="header-greeting">
              Bienvenida, {DEMO_RECEPTION_USER.name}
            </p>
          </div>

          <div className="date-toolbar">
            {activeSection === "agenda" && (
              <>
                {!isToday && (
                  <button
                    type="button"
                    className="today-btn"
                    onClick={handleToday}
                    title="Volver a hoy"
                  >
                    Hoy
                  </button>
                )}

                <div
                  className="date-stepper"
                  role="group"
                  aria-label="Navegación de fecha"
                >
                  <button
                    type="button"
                    className="date-step-btn"
                    onClick={handlePrevDay}
                    aria-label="Día anterior"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M15 6L9 12L15 18" />
                    </svg>
                  </button>

                  <div className="date-picker-trigger">
                    <span className="date-picker-display" aria-hidden="true">
                      <svg
                        className="date-calendar-icon"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
                        <path d="M8 3.2V6.4M16 3.2V6.4M3.5 9.8H20.5" />
                      </svg>
                      <span>{compactDateLabel}</span>
                    </span>
                    <input
                      type="date"
                      className="date-native-input"
                      value={selectedDate}
                      aria-label={`Seleccionar fecha (${longDateLabel})`}
                      onClick={(event) =>
                        openNativeDatePicker(event.currentTarget)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          openNativeDatePicker(event.currentTarget);
                        }
                      }}
                      onChange={(event) => {
                        if (event.target.value) {
                          setSelectedAppointmentId(null);
                          setHighlightedAppointmentId(null);
                          setSelectedDate(event.target.value);
                        }
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    className="date-step-btn"
                    onClick={handleNextDay}
                    aria-label="Día siguiente"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9 6L15 12L9 18" />
                    </svg>
                  </button>
                </div>
              </>
            )}

            <button
              ref={newAppointmentBtnRef}
              type="button"
              className="btn-primary"
              onClick={() =>
                handleOpenCreateForm({
                  restoreFocusTo: newAppointmentBtnRef.current,
                })
              }
            >
              Nueva cita
            </button>
          </div>
        </header>

        {statusBanner && (
          <div className="demo-status-banner" role="status">
            <span>{statusBanner.message}</span>
            <div className="demo-status-actions">
              {statusBanner.jumpTarget && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const target = statusBanner.jumpTarget!;
                    setActiveSection("agenda");
                    setSelectedDate(target.dateIso);
                    setSelectedDoctorId(target.doctorId);
                    setStatusBanner(null);
                  }}
                >
                  {statusBanner.jumpTarget.label}
                </button>
              )}
              <button
                type="button"
                className="banner-dismiss-btn"
                aria-label="Cerrar aviso"
                onClick={() => setStatusBanner(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {activeSection === "agenda" ? (
          <>
            <div
              ref={tabListRef}
              className="doctor-tabs"
              role="tablist"
              aria-label="Filtrar por profesional"
              onKeyDown={handleTabListKeyDown}
            >
              <button
                type="button"
                role="tab"
                className="doctor-tab"
                aria-selected={selectedDoctorId === null}
                aria-controls="demo-agenda-panel"
                tabIndex={selectedDoctorId === null ? 0 : -1}
                onClick={() => handleSelectDoctor(null)}
              >
                <span className="doctor-tab-label">Todos</span>{" "}
                <span className="doctor-tab-count">
                  {dayAppointments.length}
                </span>
              </button>

              {doctors.map((doctor) => {
                const isSelected = selectedDoctorId === doctor.id;
                const tabLabel =
                  doctorTabLabels.get(doctor.id) ?? doctor.full_name;
                const count = appointmentCountsByDoctor.get(doctor.id) ?? 0;

                return (
                  <button
                    key={doctor.id}
                    type="button"
                    role="tab"
                    className="doctor-tab"
                    aria-selected={isSelected}
                    aria-controls="demo-agenda-panel"
                    tabIndex={isSelected ? 0 : -1}
                    title={`${doctor.full_name} · ${doctor.specialty_label}`}
                    onClick={() => handleSelectDoctor(doctor.id)}
                  >
                    <span className="doctor-tab-label">{tabLabel}</span>{" "}
                    <span className="doctor-tab-count">{count}</span>
                  </button>
                );
              })}
            </div>

            <section
              id="demo-agenda-panel"
              className="schedule-panel"
              aria-labelledby="demo-page-title"
            >
              {visibleAppointments.length === 0 ? (
                <div className="empty-state" role="status">
                  <h2 className="empty-title">Sin citas para esta fecha</h2>
                  <p className="empty-desc">
                    {selectedDoctor
                      ? `${selectedDoctor.full_name} no tiene citas programadas para el ${longDateLabel.toLowerCase()}.`
                      : `No hay citas registradas para el ${longDateLabel.toLowerCase()}.`}
                  </p>
                  <div className="empty-actions">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => handleOpenCreateForm()}
                    >
                      Nueva cita
                    </button>
                    {selectedDoctor !== null && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleSelectDoctor(null)}
                      >
                        Ver todos los médicos
                      </button>
                    )}
                    {!isToday && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleToday}
                      >
                        Ir a hoy
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="agenda-table">
                    <caption className="sr-only">
                      Agenda de demostración del {longDateLabel}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col" className="col-time">
                          Horario
                        </th>
                        <th scope="col">Paciente</th>
                        <th scope="col">Profesional</th>
                        <th scope="col" className="col-status">
                          Estado
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleAppointments.map((appointment) => {
                        const statusInfo = getStatusPresentation(
                          appointment.status,
                        );
                        const isCancelled = appointment.status === "CANCELLED";
                        const isRowSelected =
                          selectedAppointmentId === appointment.id;
                        const isRowHighlighted =
                          highlightedAppointmentId === appointment.id;
                        const startLabel = formatGuatemalaTime(
                          appointment.starts_at,
                        );
                        const endLabel = formatGuatemalaTime(
                          appointment.ends_at,
                        );
                        const durationLabel = formatDurationMinutes(
                          appointment.starts_at,
                          appointment.ends_at,
                        );

                        return (
                          <tr
                            key={appointment.id}
                            className={`agenda-row is-clickable${isCancelled ? " is-cancelled" : ""}${isRowSelected ? " is-selected" : ""}${isRowHighlighted ? " is-highlighted" : ""}`}
                            onClick={() =>
                              handleOpenAppointment(
                                appointment.id,
                                rowTriggerRefs.current.get(appointment.id) ??
                                  null,
                              )
                            }
                          >
                            <td className="cell-time">
                              <span>
                                {startLabel} – {endLabel}
                              </span>
                              <span className="time-duration">
                                {durationLabel}
                              </span>
                            </td>
                            <td className="cell-patient">
                              <button
                                ref={(el) => {
                                  if (el) {
                                    rowTriggerRefs.current.set(
                                      appointment.id,
                                      el,
                                    );
                                  } else {
                                    rowTriggerRefs.current.delete(
                                      appointment.id,
                                    );
                                  }
                                }}
                                type="button"
                                className="row-select-btn"
                                aria-haspopup="dialog"
                                aria-expanded={isRowSelected}
                                aria-label={`Ver detalle de ${appointment.patient_name}, ${startLabel} a ${endLabel}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleOpenAppointment(
                                    appointment.id,
                                    event.currentTarget,
                                  );
                                }}
                              >
                                <span className="patient-name">
                                  {appointment.patient_name}
                                </span>
                                <span className="patient-sub">
                                  {appointment.visit_type}
                                </span>
                              </button>
                            </td>
                            <td className="cell-doctor">
                              <span>{appointment.doctor_name}</span>
                              <span className="doctor-spec">
                                {appointment.doctor_specialty}
                              </span>
                            </td>
                            <td className="cell-status">
                              <span
                                className={`status-tag ${statusInfo.className}`}
                              >
                                {statusInfo.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : (
          <PatientsDirectoryView
            centerId={center.id}
            patients={patients}
            appointments={appointments}
            todayIso={todayIso}
            onJumpToAppointment={handleJumpToAppointment}
            onBookForPatient={(patientId) =>
              handleOpenCreateForm({ patientId })
            }
          />
        )}
      </main>

      <AppointmentDetailDrawer
        appointment={selectedAppointment}
        onClose={handleCloseAppointment}
        restoreFocusTo={detailTriggerRef.current}
        actions={
          selectedAppointment && (
            <>
              {canMarkInRoom && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleMarkInRoom(selectedAppointment.id)}
                >
                  Marcar en sala
                </button>
              )}
              {canReschedule && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    handleOpenRescheduleForm(selectedAppointment)
                  }
                >
                  Reprogramar
                </button>
              )}
            </>
          )
        }
      />

      <AppointmentFormDrawer
        mode={formModal.isOpen ? formModal.mode : "create"}
        isOpen={formModal.isOpen}
        doctors={doctors}
        patients={patients}
        appointments={appointments}
        initialDate={selectedDate}
        initialDoctorId={selectedDoctorId}
        initialPatientId={
          formModal.isOpen && formModal.mode === "create"
            ? formModal.initialPatientId
            : null
        }
        targetAppointment={
          formModal.isOpen && formModal.mode === "reschedule"
            ? formModal.appointment
            : null
        }
        restoreFocusTo={formModal.isOpen ? formModal.restoreFocusTo : null}
        onClose={() => setFormModal({ isOpen: false })}
        onCreateAppointment={handleCreateAppointment}
        onRescheduleAppointment={handleRescheduleAppointment}
      />
    </div>
  );
}
