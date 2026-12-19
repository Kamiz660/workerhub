/**
 * Centralized event name constants.
 * Use these instead of raw strings for CustomEvent dispatch/listen.
 */
export const EVENTS = {
  OPEN_ADD_WORKER_MODAL: "open-add-worker-modal",
  WORKER_ADDED: "worker-added",
  WORKER_UPDATED: "worker-updated",
  RESET_HOME: "reset-home",
  AREA_REQUEST_SUBMITTED: "area-request-submitted",
} as const;

/**
 * Google Form URL for mobile feedback touchpoints.
 */
export const GOOGLE_FORM_FEEDBACK_URL = "https://forms.gle/nRf2zJcHXJi2dejn6";

/**
 * Public owner contact email displayed in the footer and Organization JSON-LD.
 */
export const SUPPORT_EMAIL = "official.kazeren@gmail.com";

/**
 * Active selectable towns shown in the homepage Location dropdown.
 * Ordered with Koothattukulam first (default), followed by nearby active towns.
 */
export const ACTIVE_TOWNS = [
  { id: "koothattukulam", value: "Koothattukulam", aliases: ["koothattukulam"] },
  { id: "erattupetta", value: "Erattupetta", aliases: ["erattupetta"] },
  { id: "pala", value: "Pala", aliases: ["pala", "paala"] },
  { id: "kakkanad", value: "Kakkanad", aliases: ["kakkanad"] },
  { id: "kochi", value: "Kochi", aliases: ["kochi", "ernakulam", "cochin"] },
  {
    id: "thiruvananthapuram",
    value: "Thiruvananthapuram",
    aliases: ["thiruvananthapuram", "trivandrum", "thiruvathapuram", "peyad"],
  },
] as const;

export function normalizeLocationQuery(rawLocation: string): string {
  const trimmed = rawLocation.trim();
  const lower = trimmed.toLowerCase();
  if (lower === "thiruvathapuram" || lower === "trivandrum") {
    return "Thiruvananthapuram";
  }
  return trimmed;
}

export function normalizeLocationText(location: string): string {
  return location
    .trim()
    .toLowerCase()
    .replace(/\b(thiruvathapuram|trivandrum)\b/g, "thiruvananthapuram");
}

export function matchesLocationFilter(
  workerLocation: string,
  locationQuery: string
): boolean {
  const normalizedQuery = normalizeLocationText(locationQuery);
  if (!normalizedQuery) return true;
  return normalizeLocationText(workerLocation).includes(normalizedQuery);
}

export function matchActiveTown(detectedCity: string): string | null {
  const normalized = detectedCity.trim().toLowerCase();
  if (!normalized) return null;
  for (const town of ACTIVE_TOWNS) {
    if (town.aliases.some((alias) => normalized.includes(alias))) {
      return town.value;
    }
  }
  return null;
}
