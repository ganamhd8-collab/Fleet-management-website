/**
 * One search rule for every search box on the dashboard.
 *
 * - Arabic and English, upper or lower case; Arabic-Indic digits (١٣٧٥) match typed digits (1375);
 *   أ/إ/آ = ا, ى = ي, ة = ه, diacritics and tatweel are ignored, extra spaces too.
 * - A vehicle can be found by its plate, its driver ("نبيل") or its device number, whatever the
 *   table shows: the aliases come from the vehicle register (loaded with the live data).
 */
const aliases = new Map<string, string>();

export function normalizeSearch(text: string | number | null | undefined): string {
  return String(text ?? '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Remember what else a vehicle is known by (driver, device numbers, its other name). */
export function registerVehicleAliases(vehicleNo: string, ...other: (string | null | undefined)[]) {
  const key = normalizeSearch(vehicleNo);
  if (!key) return;
  const add = (k: string, words: string[]) => {
    // (a set: the names are registered again on every data reload)
    const all = new Set([...(aliases.get(k) ?? '').split('|'), ...words].filter(Boolean));
    aliases.set(k, Array.from(all).join('|'));
  };
  const names = other.map(normalizeSearch).filter(Boolean);
  add(key, names);
  // the other way round too: a row that shows the driver's name is found by the plate
  names.filter((n) => n.length > 2).forEach((n) => add(n, [key]));
}

/**
 * True when the query is empty or every word of it is found in the texts (or in what they are also known
 * by): "جامبو 1375" finds "١٣٧٥ جامبو", "عبدالعال" finds "عبد العال".
 */
export function matchesSearch(query: string, ...texts: (string | number | null | undefined)[]): boolean {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const hay = texts
    .map((t) => {
      const n = normalizeSearch(t);
      return n + ' ' + (aliases.get(n) ?? '').replace(/\|/g, ' ');
    })
    .join(' ');
  const flat = hay.replace(/ /g, '');
  return words.every((w) => hay.includes(w)) || flat.includes(words.join(''));
}
