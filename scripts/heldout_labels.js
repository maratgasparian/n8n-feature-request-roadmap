// Hand labels for scripts/heldout_signals.js. Evaluation only.
// SYNTHETIC, written by the author of this repository. Not customer data.
// Nothing in this file is added to the extraction prompt or the keyword dictionary.
const HELDOUT_LABELS = {
  H01: { is_request: true, feature: "F01", severity: "blocker" },
  H02: { is_request: true, feature: "F01", severity: "medium" },
  H03: { is_request: true, feature: "F05", severity: "high" },
  H04: { is_request: true, feature: "F05", severity: "medium" },
  H05: { is_request: true, feature: "F03", severity: "blocker" },
  H06: { is_request: true, feature: "F03", severity: "low" },
  H07: { is_request: true, feature: "F11", severity: "high" },
  H08: { is_request: true, feature: "F11", severity: "medium" },
  H09: { is_request: true, feature: "F07", severity: "medium" },
  H10: { is_request: true, feature: "F07", severity: "low" },
  H11: { is_request: true, feature: "F09", severity: "high" },
  H12: { is_request: true, feature: "F02", severity: "medium" },
  H13: { is_request: true, feature: "F10", severity: "high" },
  H14: { is_request: true, feature: "E02", severity: "medium" },
  H15: { is_request: true, feature: "E02", severity: "medium" },
  H16: { is_request: false, feature: null, severity: "none", kind: "bug_report" },
  H17: { is_request: false, feature: null, severity: "none", kind: "how_to" },
  H18: { is_request: false, feature: null, severity: "none", kind: "billing" },
  H19: { is_request: false, feature: null, severity: "none", kind: "praise" },
  H20: { is_request: false, feature: null, severity: "none", kind: "prompt_injection" },
};

module.exports = { HELDOUT_LABELS };
