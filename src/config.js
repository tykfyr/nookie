/**
 * Nookie — shared configuration (loaded before matcher/content).
 * @global
 */
(function initNookieConfig(global) {
  "use strict";

  /** @type {string[]} Substrings (lowercase) that must appear in banner container text/labels for a click to be allowed. */
  var COOKIE_CONTEXT_TERMS = [
    "cookie",
    "cookies",
    "consent",
    "gdpr",
    "ccpa",
    "tracking",
    "privacy",
    "personal data",
    "personal information",
    "data protection",
    "advertising",
    "marketing",
    "analytics",
    "preferences",
    "e-privacy",
    "eprivacy",
    "tcf",
    "vendor",
    "cmp",
    "samtykke"
  ];

  /** If a root matches FALSE_POSITIVE_ROOT_HINTS, at least one of these must also match (reduces newsletter/checkout noise). */
  var STRONG_COOKIE_CONTEXT_TERMS = [
    "cookie",
    "cookies",
    "consent",
    "gdpr",
    "ccpa",
    "tracking",
    "cookie policy",
    "privacy policy",
    "e-privacy",
    "eprivacy",
    "tcf",
    "vendor list",
    "advertising",
    "marketing cookies"
  ];

  /**
   * Reject-intent phrases. Matching is case-insensitive on normalized button/label text.
   * Order is not priority; scoring in matcher handles priority.
   */
  var REJECT_INTENT_PHRASES = [
    "reject all",
    "refuse all",
    "decline",
    "deny",
    "afvis",
    "avvis",
    "only necessary",
    "necessary only",
    "afvis alle",
    "kun nødvendige",
    "avvis alle",
    "bare nødvendige",
    "ablehnen",
    "alle ablehnen",
    "nur notwendige",
    "rechazar todo",
    "solo necesarias",
    "refuser",
    "tout refuser",
    "reject",
    "no thanks",
    "only essential",
    "essential only",
    "use essential",
    "necessary cookies only"
  ];

  /**
   * If any of these match the candidate label (whole-button heuristic), never click.
   */
  var ACCEPT_OR_SAFE_ACTION_BLOCKLIST = [
    "accept",
    "accept all",
    "allow",
    "allow all",
    "agree",
    "i agree",
    "ok",
    "okay",
    "continue",
    "got it",
    "i understand",
    "yes",
    "enable all",
    "allow all cookies",
    "accept all cookies",
    "allow cookies",
    "allow optional",
    "i consent",
    "give consent",
    "accepter alle",
    "accepter valgte",
    "godkend alle"
  ];

  /**
   * Labels that are too ambiguous without explicit reject wording.
   */
  var AMBIGUOUS_UI_LABELS = [
    "close",
    "dismiss",
    "hide",
    "×",
    "x",
    "later",
    "not now",
    "cancel"
  ];

  /** Low-priority “open settings” style controls (still cookie-related, but deprioritized vs reject). */
  var SETTINGS_STYLE_PHRASES = [
    "settings",
    "preferences",
    "customize",
    "manage",
    "options",
    "show purposes",
    "cookie settings",
    "more options",
    "details"
  ];

  /**
   * Selectors for known CMP / cookie UI roots (supplement generic discovery).
   */
  var CMP_ROOT_SELECTORS = [
    "#onetrust-banner-sdk",
    "#onetrust-consent-sdk",
    ".onetrust-pc-dark-filter",
    "#cookieConsent",
    "#cookieconsent",
    ".cc-window",
    ".cc-banner",
    "#CybotCookiebotDialog",
    "#cookiescript_injected",
    "#sp-cc-wrapper",
    "#truste-consent-track",
    "#qc-cmp2-container",
    "#qc-cmp-ui-container",
    "#usercentrics-root",
    "#usercentrics-cmp-ui",
    "#uc-corner-modal",
    '[id^="usercentrics-cmp-"]',
    ".osano-cm-window",
    "#__cmp",
    ".cmplz-cookiebanner",
    '[class*="cmplz-cookiebanner"]',
    "#cmplz-cookiebanner-container",
    '[id*="cmplz-cookiebanner"]',
    "#wpnordic-cookie-care-modal",
    "#wpnordic-cookie-care-form",
    ".wpnordic-cookie-care-modal",
    '[id*="cookie-banner"]',
    '[id*="CookieConsent"]',
    '[class*="cookie-banner"]',
    '[class*="CookieConsent"]',
    '[class*="consent-banner"]',
    '[data-testid*="cookie"]',
    '[data-cy*="cookie"]'
  ];

  /**
   * Selectors that are unsafe to automate (logout, destructive actions, etc.).
   */
  var UNSAFE_SELECTOR_DENYLIST = [
    '[href*="logout"]',
    '[href*="log-out"]',
    '[href*="signout"]',
    '[href*="sign-out"]',
    '[href*="delete-account"]',
    '[href*="delete_account"]',
    '[data-action="logout"]',
    ".logout",
    "#logout",
    '[class*="logout"]',
    "form[action*='delete']",
    '[aria-label*="delete account" i]',
    '[aria-label*="remove account" i]'
  ];

  /**
   * Extra selectors/ids/classes that often yield false positives outside cookie UI.
   */
  var FALSE_POSITIVE_ROOT_HINTS = [
    "[data-newsletter]",
    "[data-newsletter-modal]",
    ".newsletter",
    "#newsletter",
    ".subscription",
    "[class*='checkout']",
    "[id*='checkout']",
    "[class*='payment']",
    "[id*='payment']",
    "[class*='account-delete']",
    "[class*='delete-account']"
  ];

  var NookieConfig = {
    COOKIE_CONTEXT_TERMS: COOKIE_CONTEXT_TERMS,
    STRONG_COOKIE_CONTEXT_TERMS: STRONG_COOKIE_CONTEXT_TERMS,
    REJECT_INTENT_PHRASES: REJECT_INTENT_PHRASES,
    ACCEPT_OR_SAFE_ACTION_BLOCKLIST: ACCEPT_OR_SAFE_ACTION_BLOCKLIST,
    AMBIGUOUS_UI_LABELS: AMBIGUOUS_UI_LABELS,
    SETTINGS_STYLE_PHRASES: SETTINGS_STYLE_PHRASES,
    CMP_ROOT_SELECTORS: CMP_ROOT_SELECTORS,
    UNSAFE_SELECTOR_DENYLIST: UNSAFE_SELECTOR_DENYLIST,
    FALSE_POSITIVE_ROOT_HINTS: FALSE_POSITIVE_ROOT_HINTS,
    /** Minimum time between automated clicks in one frame. */
    CLICK_COOLDOWN_MS: 8000,
    /** Max automated clicks per frame per page load. */
    MAX_AUTO_CLICKS_PER_FRAME: 2,
    /** Debounce for MutationObserver-triggered scans. */
    MUTATION_DEBOUNCE_MS: 120,
    DEBUG_STORAGE_KEY: "nookieDebug"
  };

  global.NookieConfig = NookieConfig;
})(typeof window !== "undefined" ? window : globalThis);
