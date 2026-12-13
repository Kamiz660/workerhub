import type { Language } from "@/context/language-context";

export interface NearbyLocation {
  en: string;
  ml: string;
}

/**
 * Curated towns and panchayat centers within ~40 km of Koothattukulam
 * across Ernakulam, Kottayam, and Idukki districts for autofill suggestions.
 */
export const NEARBY_LOCATIONS_40KM: NearbyLocation[] = [
  { en: "Piravom", ml: "പിറവം" },
  { en: "Muvattupuzha", ml: "മൂവാറ്റുപുഴ" },
  { en: "Thodupuzha", ml: "തൊടുപുഴ" },
  { en: "Pala", ml: "പാലാ" },
  { en: "Kolenchery", ml: "കോലഞ്ചേരി" },
  { en: "Perumbavoor", ml: "പെരുമ്പാവൂർ" },
  { en: "Kothamangalam", ml: "കോതമംഗലം" },
  { en: "Thirumarady", ml: "തിരുമാറാടി" },
  { en: "Palakuzha", ml: "പാലക്കുഴ" },
  { en: "Elanji", ml: "ഇലഞ്ഞി" },
  { en: "Pampakuda", ml: "പാമ്പാക്കുട" },
  { en: "Ramamangalam", ml: "രാമമംഗലം" },
  { en: "Arakkuzha", ml: "അരക്കുഴ" },
  { en: "Vazhakulam", ml: "വാഴക്കുളം" },
  { en: "Kalloorkad", ml: "കല്ലൂർക്കാട്" },
  { en: "Chottanikkara", ml: "ചോറ്റാനിക്കര" },
  { en: "Mulanthuruthy", ml: "മുളന്തുരുത്തി" },
  { en: "Puthencruz", ml: "പുത്തൻകുരിശ്" },
  { en: "Kakkanad", ml: "കാക്കനാട്" },
  { en: "Monippally", ml: "മോനിപ്പള്ളി" },
  { en: "Uzhavoor", ml: "ഉഴവൂർ" },
  { en: "Kuruppanthara", ml: "കുറുപ്പന്തറ" },
  { en: "Kaduthuruthy", ml: "കടുത്തുരുത്തി" },
  { en: "Kuravilangad", ml: "കുറവിലങ്ങാട്" },
  { en: "Ettumanoor", ml: "ഏറ്റുമാനൂർ" },
  { en: "Kidangoor", ml: "കിടങ്ങൂർ" },
  { en: "Vaikom", ml: "വൈക്കം" },
  { en: "Bharananganam", ml: "ഭരണങ്ങാനം" },
  { en: "Kottayam", ml: "കോട്ടയം" },
  { en: "Changanassery", ml: "ചങ്ങനാശ്ശേരി" },
  { en: "Kodikulam", ml: "കോടിക്കുളം" },
  { en: "Muttom", ml: "മുട്ടം" },
  { en: "Karimannoor", ml: "കരിമണ്ണൂർ" },
  { en: "Vannappuram", ml: "വണ്ണപ്പുറം" },
];

/**
 * Return up to `limit` matching nearby locations once the user types >= 1 char.
 */
export function matchNearbyLocations(
  query: string,
  language: Language,
  limit = 5
): string[] {
  const normalized = query.normalize("NFC").trim().toLowerCase();
  if (!normalized) return [];

  const startsWithMatches: string[] = [];
  const containsMatches: string[] = [];

  for (const item of NEARBY_LOCATIONS_40KM) {
    const enLower = item.en.toLowerCase();
    const mlNorm = item.ml.normalize("NFC");
    const matchesEn = enLower.includes(normalized);
    const matchesMl = mlNorm.includes(normalized);

    if (!matchesEn && !matchesMl) continue;

    const display = language === "ml" ? item.ml : item.en;
    if (enLower.startsWith(normalized) || mlNorm.startsWith(normalized)) {
      startsWithMatches.push(display);
    } else {
      containsMatches.push(display);
    }
  }

  return [...startsWithMatches, ...containsMatches].slice(0, limit);
}
