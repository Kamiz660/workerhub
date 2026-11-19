/**
 * Centralized event name constants.
 * Use these instead of raw strings for CustomEvent dispatch/listen.
 */
export const EVENTS = {
  OPEN_ADD_WORKER_MODAL: "open-add-worker-modal",
  WORKER_ADDED: "worker-added",
} as const;

/**
 * Placeholder Google Form URL for mobile feedback touchpoints.
 * Replace with production Google Form URL when ready.
 */
export const GOOGLE_FORM_FEEDBACK_URL = "https://forms.gle/PLACEHOLDER_FEEDBACK";
