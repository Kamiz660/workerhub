/**
 * Centralized event name constants.
 * Use these instead of raw strings for CustomEvent dispatch/listen.
 */
export const EVENTS = {
  OPEN_ADD_WORKER_MODAL: "open-add-worker-modal",
  WORKER_ADDED: "worker-added",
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
