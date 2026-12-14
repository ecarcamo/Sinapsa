import type { DoctorSummary } from "../../shared/api/appointments";

const TITLE_REGEX = /^(dr|dra|lic|licda|prof|profa|ing|msc|mgtr)\.?$/i;
const SURNAME_PARTICLES = new Set([
  "de",
  "del",
  "la",
  "las",
  "los",
  "y",
  "san",
  "santa",
]);

interface ParsedDoctorName {
  doctor: DoctorSummary;
  fullName: string;
  compactLabel: string;
  initialLabel: string;
}

function parseDoctorName(doctor: DoctorSummary): ParsedDoctorName {
  const fullName = doctor.full_name.trim() || "Profesional";
  const tokens = fullName.split(/\s+/);

  const hasTitle = tokens.length > 1 && TITLE_REGEX.test(tokens[0]);
  const title = hasTitle ? tokens[0] : null;
  const nameTokens = hasTitle ? tokens.slice(1) : tokens;

  if (nameTokens.length <= 1) {
    return {
      doctor,
      fullName,
      compactLabel: fullName,
      initialLabel: fullName,
    };
  }

  let surnameStart = nameTokens.length - 1;
  while (
    surnameStart > 1 &&
    SURNAME_PARTICLES.has(nameTokens[surnameStart - 1].toLowerCase())
  ) {
    surnameStart -= 1;
  }

  const givenTokens = nameTokens.slice(0, surnameStart);
  const surname = nameTokens.slice(surnameStart).join(" ");
  const firstName = givenTokens[0] ?? "";
  const firstInitial = firstName.charAt(0).toUpperCase();

  if (title) {
    return {
      doctor,
      fullName,
      compactLabel: `${title} ${surname}`,
      initialLabel: firstInitial ? `${title} ${firstInitial}. ${surname}` : fullName,
    };
  }

  const compactNoTitle =
    nameTokens.length >= 3 && firstName ? `${firstName} ${surname}` : fullName;

  return {
    doctor,
    fullName,
    compactLabel: compactNoTitle,
    initialLabel: fullName,
  };
}

function countBy<T>(items: T[], getKey: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = getKey(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/**
 * Builds readable, collision-free tab labels for an arbitrary list of doctors.
 * Uses compact "Título Apellido" labels by default and progressively expands
 * colliding names (initial -> full name -> specialty -> ordinal) without hardcoding.
 */
export function formatDoctorTabLabels(
  doctors: readonly DoctorSummary[],
): Map<string, string> {
  const labels = new Map<string, string>();
  if (doctors.length === 0) {
    return labels;
  }

  const parsed = doctors.map(parseDoctorName);
  const compactCounts = countBy(parsed, (item) => item.compactLabel);

  const afterInitial = parsed.map((item) => ({
    ...item,
    candidate:
      (compactCounts.get(item.compactLabel) ?? 0) > 1
        ? item.initialLabel
        : item.compactLabel,
  }));
  const initialCounts = countBy(afterInitial, (item) => item.candidate);

  const afterFull = afterInitial.map((item) => ({
    ...item,
    candidate:
      (initialCounts.get(item.candidate) ?? 0) > 1
        ? item.fullName
        : item.candidate,
  }));
  const fullCounts = countBy(afterFull, (item) => item.candidate);

  const afterSpecialty = afterFull.map((item) => {
    if ((fullCounts.get(item.candidate) ?? 0) <= 1) {
      return item;
    }
    const specialty = item.doctor.specialty_label.trim();
    return {
      ...item,
      candidate: specialty ? `${item.fullName} · ${specialty}` : item.fullName,
    };
  });
  const finalCounts = countBy(afterSpecialty, (item) => item.candidate);
  const seenDuplicates = new Map<string, number>();

  for (const item of afterSpecialty) {
    if ((finalCounts.get(item.candidate) ?? 0) > 1) {
      const nextIndex = (seenDuplicates.get(item.candidate) ?? 0) + 1;
      seenDuplicates.set(item.candidate, nextIndex);
      labels.set(item.doctor.id, `${item.candidate} (${nextIndex})`);
    } else {
      labels.set(item.doctor.id, item.candidate);
    }
  }

  return labels;
}
