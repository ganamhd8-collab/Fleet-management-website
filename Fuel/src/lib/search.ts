/**
 * One search rule for every search box on the dashboard.
 *
 * - Arabic and English, upper or lower case; Arabic-Indic digits (١٣٧٥) match typed digits (1375);
 *   أ/إ/آ = ا, ى = ي, ة = ه, diacritics and tatweel are ignored, extra spaces too.
 * - Arabic names can be typed in English letters: "jumbo" / "gambo" finds "جامبو", "nabil" / "nabeel"
 *   finds "نبيل", "abdelaal" finds "عبد العال" (both are compared by their consonants).
 * - A vehicle can be found by its plate, its driver ("نبيل") or its device number, whatever the
 *   table shows: the names come from the vehicle register (loaded with the live data).
 * - Every word counts, in any order: "جامبو 1375" finds "١٣٧٥ جامبو".
 */
const aliases = new Map<string, string>();
/** vehicles for the search boxes' drop-down: normalized plate -> what to show / what it is also known by */
const vehicles = new Map<string, { label: string; names: Set<string> }>();
const listeners = new Set<() => void>();

export function normalizeSearch(
  text: string | number | null | undefined,
): string {
  return String(text ?? "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Arabic letters -> the Latin consonant people type for them ('' = a vowel / not written in English)
const AR_TO_LATIN: Record<string, string> = {
  ا: "",
  و: "",
  ي: "",
  ء: "",
  ئ: "",
  ؤ: "",
  ع: "",
  ب: "b",
  ت: "t",
  ث: "s",
  ج: "g",
  ح: "h",
  خ: "k",
  د: "d",
  ذ: "z",
  ر: "r",
  ز: "z",
  س: "s",
  ش: "s",
  ص: "s",
  ض: "d",
  ط: "t",
  ظ: "z",
  غ: "g",
  ف: "f",
  ق: "k",
  ك: "k",
  ل: "l",
  م: "m",
  ن: "n",
  ه: "h",
};

/** The consonants of a word as typed in English letters, so Arabic and English spellings meet. */
function consonants(text: string): string {
  return normalizeSearch(text)
    .replace(/[ء-ي]/g, (c) => AR_TO_LATIN[c] ?? "")
    .replace(/sh|ch/g, "s")
    .replace(/kh/g, "k")
    .replace(/th/g, "t")
    .replace(/[aeiouwy'`\s-]/g, "")
    .replace(/j/g, "g")
    .replace(/[qc]/g, "k")
    .replace(/v/g, "f")
    .replace(/p/g, "b")
    .replace(/(.)\1+/g, "$1");
}

function notify() {
  listeners.forEach((fn) => fn());
}

/** Remember what else a vehicle is known by (driver, device numbers, its other name). */
export function registerVehicleAliases(
  vehicleNo: string,
  ...other: (string | null | undefined)[]
) {
  const key = normalizeSearch(vehicleNo);
  if (!key) return;
  const add = (k: string, words: string[]) => {
    // (a set: the names are registered again on every data reload)
    const all = new Set(
      [...(aliases.get(k) ?? "").split("|"), ...words].filter(Boolean),
    );
    aliases.set(k, Array.from(all).join("|"));
  };
  const names = other.map(normalizeSearch).filter(Boolean);
  add(key, names);
  // the other way round too: a row that shows the driver's name is found by the plate
  names.filter((n) => n.length > 2).forEach((n) => add(n, [key]));

  const entry = vehicles.get(key) ?? {
    label: vehicleNo,
    names: new Set<string>(),
  };
  const before = entry.names.size;
  other.forEach(
    (o) => o && String(o).trim() && entry.names.add(String(o).trim()),
  );
  if (!vehicles.has(key) || entry.names.size !== before) {
    vehicles.set(key, entry);
    notify();
  }
}

/**
 * True when the query is empty or every word of it is found in the texts (or in what they are also known
 * by), in Arabic, digits or English letters.
 */
export function matchesSearch(
  query: string,
  ...texts: (string | number | null | undefined)[]
): boolean {
  const words = normalizeSearch(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const hay = texts
    .map((t) => {
      const n = normalizeSearch(t);
      return n + " " + (aliases.get(n) ?? "").replace(/\|/g, " ");
    })
    .join(" ");
  const flat = hay.replace(/ /g, "");
  if (words.every((w) => hay.includes(w)) || flat.includes(words.join("")))
    return true;
  // English letters for Arabic names: each typed word (2+ consonants) found among the names' consonants
  if (!/[a-z]/.test(words.join(""))) return false;
  const hayWords = hay.split(" ").filter(Boolean).map(consonants);
  const hayFlat = hayWords.join("");
  // (short words like "el" / "al" are skipped when other words are typed)
  const typedWords = words
    .map((w) => ({ w, c: consonants(w) }))
    .filter(
      (x, _, all) =>
        all.length === 1 || x.c.length >= 2 || /^[0-9]+$/.test(x.w),
    );
  return (
    typedWords.length > 0 &&
    typedWords.every(({ w, c }) => {
      if (/^[0-9]+$/.test(w)) return hay.includes(w);
      return (
        c.length >= 2 &&
        (hayWords.some((h) => h.startsWith(c)) || hayFlat.includes(c))
      );
    })
  );
}

export interface VehicleSuggestion {
  label: string;
  detail: string;
}

/** The known vehicles that match what was typed (all of them when nothing is typed), for a drop-down. */
export function vehicleSuggestions(
  query: string,
  limit = 8,
): VehicleSuggestion[] {
  const out: VehicleSuggestion[] = [];
  vehicles.forEach((v) => {
    if (out.length < limit && matchesSearch(query, v.label)) {
      out.push({
        label: v.label,
        detail: Array.from(v.names)
          .filter((n) => !/^\d{8,}$/.test(n) && !/^[A-Z]{2,4}-\d+$/.test(n))
          .join(" · "),
      });
    }
  });
  return out;
}

/** Called when the list of known vehicles changes (returns the function that stops it). */
export function onVehiclesChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
