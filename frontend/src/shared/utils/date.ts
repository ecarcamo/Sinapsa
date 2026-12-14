export const GUATEMALA_TIMEZONE = "America/Guatemala";

export function guatemalaTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: GUATEMALA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatSpanishLongDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utcMidday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const formatted = new Intl.DateTimeFormat("es-GT", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(utcMidday);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatSpanishCompactDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utcMidday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const formatted = new Intl.DateTimeFormat("es-GT", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(utcMidday);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatGuatemalaTime(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  return new Intl.DateTimeFormat("es-GT", {
    timeZone: GUATEMALA_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
}

export function formatDurationMinutes(startsAt: string, endsAt: string): string {
  const diffMs = Date.parse(endsAt) - Date.parse(startsAt);
  const minutes = Math.max(1, Math.round(diffMs / 60_000));
  return `${minutes} min`;
}
