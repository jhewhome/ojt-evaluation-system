export type MoaFields = {
  moaStatus: string | null;
  dateNotarized: Date | null;
  moaValidity: string | null;
  moaExpiry: Date | null;
  moaLink: string | null;
  moaInactive: boolean;
};

export const MOA_STATUS_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "WITH_MOA", label: "With MOA" },
  { value: "WITHOUT_MOA", label: "Without MOA" },
  { value: "ON_PROCESS", label: "MOA on process" },
] as const;

export function dateInputValue(value: Date | null | undefined) {
  if (!value) return "";
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, "0");
  const d = String(value.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatMoaDate(value: Date | null | undefined) {
  if (!value) return "";
  return value.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Store calendar dates at UTC noon so the day does not shift between local time and Docker UTC. */
function localDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day, 12));
}

export function parseMoaDate(value: string | null | undefined) {
  const text = (value ?? "").trim();
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return localDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slash = text.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (slash) return localDate(Number(slash[3]), Number(slash[1]), Number(slash[2]));
  const yearOnly = text.match(/^(\d{4})$/);
  if (yearOnly) return localDate(Number(yearOnly[1]), 1, 1);
  const serial = text.match(/^(\d{5})$/);
  if (serial) {
    const n = Number(serial[1]);
    if (n > 20000 && n < 80000) {
      const utc = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
      return localDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
    }
  }
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return localDate(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate());
  return null;
}

export function normalizeMoaStatus(value: string | null | undefined) {
  const text = (value ?? "").trim().toLowerCase();
  if (!text) return null;
  if (text.includes("without") || text === "no moa") return "WITHOUT_MOA";
  if (text.includes("process") || text.includes("pending")) return "ON_PROCESS";
  if (text.includes("with") || text === "moa") return "WITH_MOA";
  return null;
}

function addYears(date: Date, years: number) {
  return localDate(date.getUTCFullYear() + years, date.getUTCMonth() + 1, date.getUTCDate());
}

export function resolveMoaExpiry(opts: {
  dateNotarized: Date | null;
  validity: string | null;
  expiryText: string | null;
}) {
  const expiryText = (opts.expiryText ?? "").trim();
  if (/^\d{4}$/.test(expiryText)) return localDate(Number(expiryText), 12, 31);
  const explicit = parseMoaDate(expiryText);
  if (explicit) return explicit;
  const validity = (opts.validity ?? "").trim();
  if (!validity) return null;
  const yearOnly = validity.match(/^(\d{4})$/);
  if (yearOnly) return localDate(Number(yearOnly[1]), 12, 31);
  const years = validity.match(/(\d+)\s*year/i) ?? (/^\d{1,2}$/.test(validity) ? [validity, validity] : null);
  if (years && opts.dateNotarized) return addYears(opts.dateNotarized, Number(years[1]));
  return parseMoaDate(validity);
}

export function startOfToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [year, month, day] = parts.split("-").map(Number);
  return localDate(year, month, day);
}

/** Active when the MOA is notarized, not marked inactive, and not past expiry. */
export function hteIsActive(hte: MoaFields, today = startOfToday()) {
  return !hteInactiveReason(hte, today);
}

export function hteInactiveReason(hte: MoaFields, today = startOfToday()) {
  if (hte.moaInactive) return "This HTE is marked inactive.";
  if (hte.moaStatus === "WITHOUT_MOA") return "This HTE has no MOA.";
  if (hte.moaStatus === "ON_PROCESS") return "This HTE’s MOA is still on process.";
  if (!hte.dateNotarized) return "This HTE has no MOA Date Notarized.";
  if (hte.moaExpiry && hte.moaExpiry < today) return "This HTE’s MOA has expired.";
  return null;
}

export function moaStatusLabel(status: string | null | undefined) {
  return MOA_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? "Not set";
}

/** Prefer the later notarized MOA, and fill any blank fields from the other record. */
export function mergeMoaFields(keep: MoaFields, incoming: MoaFields): MoaFields {
  const keepTime = keep.dateNotarized?.getTime() ?? 0;
  const incomingTime = incoming.dateNotarized?.getTime() ?? 0;
  const newer = incomingTime > keepTime ? incoming : keep;
  const older = newer === incoming ? keep : incoming;
  return {
    moaStatus: newer.moaStatus || older.moaStatus,
    dateNotarized: newer.dateNotarized || older.dateNotarized,
    moaValidity: newer.moaValidity || older.moaValidity,
    moaExpiry: newer.moaExpiry || older.moaExpiry,
    moaLink: newer.moaLink || older.moaLink,
    moaInactive: keep.moaInactive,
  };
}

export function moaFromForm(fd: FormData): MoaFields {
  const text = (key: string) => String(fd.get(key) ?? "").trim();
  const dateNotarized = parseMoaDate(text("dateNotarized"));
  const moaValidity = text("moaValidity") || null;
  const expiryText = text("moaExpiry") || null;
  return {
    moaStatus: normalizeMoaStatus(text("moaStatus")) ?? (text("moaStatus") || null),
    dateNotarized,
    moaValidity,
    moaExpiry: resolveMoaExpiry({ dateNotarized, validity: moaValidity, expiryText }),
    moaLink: text("moaLink") || null,
    moaInactive: fd.get("moaInactive") === "on",
  };
}
