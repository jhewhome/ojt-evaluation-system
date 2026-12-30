const PARTICLES = new Set(["de", "del", "dela", "delos", "da", "das", "dos", "van", "von", "y", "e"]);
const KEEP_UPPER = new Set(["ii", "iii", "iv", "vi", "vii", "viii", "ix"]);

function cap(word: string) {
  if (!word) return word;
  return word.charAt(0).toLocaleUpperCase("es-PH") + word.slice(1).toLocaleLowerCase("es-PH");
}

function formatToken(token: string, isFirst: boolean): string {
  if (token.includes("-")) {
    return token
      .split("-")
      .map((part, i) => formatToken(part, isFirst && i === 0))
      .join("-");
  }

  const lower = token.toLocaleLowerCase("es-PH");
  const bare = lower.replace(/\./g, "");

  if (KEEP_UPPER.has(bare)) return bare.toUpperCase();
  if (bare === "jr") return "Jr.";
  if (bare === "sr") return "Sr.";
  if (/^[a-z]\.?$/.test(lower)) return lower.endsWith(".") ? `${bare.toLocaleUpperCase("es-PH")}.` : bare.toLocaleUpperCase("es-PH");
  if (/^[a-z]{1,3}\.$/.test(lower)) return `${cap(bare)}.`;
  if (lower.includes("'")) return lower.split("'").map(cap).join("'");
  if (!isFirst && PARTICLES.has(lower)) return lower;
  return cap(lower);
}

/** True when the text has letters and they are all uppercase or all lowercase. */
export function needsPersonNameFormat(value: string) {
  const letters = value.replace(/[^A-Za-zÑñ]/g, "");
  if (!letters) return false;
  return letters === letters.toLocaleUpperCase("es-PH") || letters === letters.toLocaleLowerCase("es-PH");
}

/**
 * Turns ALL CAPS or all-lowercase names into normal capitalization.
 * Mixed-case names such as McDonald are left as entered.
 */
export function formatPersonName(value: string | null | undefined) {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text || !needsPersonNameFormat(text)) return text;
  return text
    .split(" ")
    .map((word, i) => formatToken(word, i === 0))
    .join(" ");
}

export function formatOptionalPersonName(value: string | null | undefined) {
  const formatted = formatPersonName(value);
  return formatted || null;
}
