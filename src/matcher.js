/**
 * Nookie — pure, unit-testable matching helpers (no DOM side effects).
 */
(function initNookieMatcher(global) {
  "use strict";

  var cfg = global.NookieConfig || {};
  var COOKIE_CONTEXT_TERMS = cfg.COOKIE_CONTEXT_TERMS || [];
  var REJECT_INTENT_PHRASES = cfg.REJECT_INTENT_PHRASES || [];
  var ACCEPT_BLOCK = cfg.ACCEPT_OR_SAFE_ACTION_BLOCKLIST || [];
  var AMBIGUOUS = cfg.AMBIGUOUS_UI_LABELS || [];
  var SETTINGS_STYLE = cfg.SETTINGS_STYLE_PHRASES || [];
  var CMP_SELECTORS = cfg.CMP_ROOT_SELECTORS || [];
  var UNSAFE_SELECTORS = cfg.UNSAFE_SELECTOR_DENYLIST || [];
  var STRONG_TERMS = cfg.STRONG_COOKIE_CONTEXT_TERMS || [];
  var FP_ROOT_HINTS = cfg.FALSE_POSITIVE_ROOT_HINTS || [];

  /**
   * @param {string|null|undefined} s
   * @returns {string}
   */
  function normalizeText(s) {
    if (s == null) return "";
    return String(s)
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  /**
   * @param {string} normalizedLabel
   * @param {string[]} phrases
   * @returns {boolean}
   */
  function containsAnyPhrase(normalizedLabel, phrases) {
    if (!normalizedLabel) return false;
    for (var i = 0; i < phrases.length; i++) {
      var p = normalizeText(phrases[i]);
      if (p && normalizedLabel.indexOf(p) !== -1) return true;
    }
    return false;
  }

  /**
   * @param {string} labelNorm
   * @returns {boolean}
   */
  function matchesRejectIntent(labelNorm) {
    return containsAnyPhrase(labelNorm, REJECT_INTENT_PHRASES);
  }

  /**
   * Whole-word / phrase boundary match to avoid "agree" in "disagree" or spurious short-token hits.
   * @param {string} labelNorm
   * @param {string} phraseNorm
   * @returns {boolean}
   */
  function phraseMatchesInLabel(labelNorm, phraseNorm) {
    if (!labelNorm || !phraseNorm) return false;
    if (labelNorm === phraseNorm) return true;
    if (labelNorm.indexOf(phraseNorm) === -1) return false;
    var escaped = phraseNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(^|\\s)" + escaped + "(\\s|$)").test(labelNorm);
  }

  /**
   * @param {string} labelNorm
   * @returns {boolean}
   */
  function matchesAcceptBlocklist(labelNorm) {
    if (!labelNorm) return false;
    for (var i = 0; i < ACCEPT_BLOCK.length; i++) {
      var p = normalizeText(ACCEPT_BLOCK[i]);
      if (!p) continue;
      if (phraseMatchesInLabel(labelNorm, p)) return true;
    }
    return false;
  }

  /**
   * @param {string} labelNorm
   * @returns {boolean}
   */
  function matchesAmbiguousClose(labelNorm) {
    if (!labelNorm) return true;
    for (var i = 0; i < AMBIGUOUS.length; i++) {
      var p = normalizeText(AMBIGUOUS[i]);
      if (!p) continue;
      if (labelNorm === p) return true;
    }
    return false;
  }

  /**
   * @param {string} labelNorm
   * @returns {boolean}
   */
  function matchesSettingsStyle(labelNorm) {
    return containsAnyPhrase(labelNorm, SETTINGS_STYLE);
  }

  /**
   * @param {string} blobNorm - normalized aggregate text
   * @returns {boolean}
   */
  function containerHasCookieContext(blobNorm) {
    if (!blobNorm) return false;
    for (var i = 0; i < COOKIE_CONTEXT_TERMS.length; i++) {
      var t = normalizeText(COOKIE_CONTEXT_TERMS[i]);
      if (t && blobNorm.indexOf(t) !== -1) return true;
    }
    return false;
  }

  /**
   * @param {string} blobNorm
   * @returns {boolean}
   */
  function containerHasStrongCookieContext(blobNorm) {
    return containsAnyPhrase(blobNorm, STRONG_TERMS);
  }

  /**
   * @param {Element} el
   * @returns {boolean}
   */
  function matchesFalsePositiveRootHint(el) {
    if (!el || !el.matches) return false;
    for (var i = 0; i < FP_ROOT_HINTS.length; i++) {
      try {
        if (el.matches(FP_ROOT_HINTS[i])) return true;
        if (el.closest && el.closest(FP_ROOT_HINTS[i])) return true;
      } catch (e) {
        /* ignore invalid selectors */
      }
    }
    return false;
  }

  /**
   * Collect accessible name–like strings for an element.
   * @param {Element} el
   * @returns {string}
   */
  function getClickableLabelRaw(el) {
    if (!el || el.nodeType !== 1) return "";
    var parts = [];
    var t = el.getAttribute && el.getAttribute("aria-label");
    if (t) parts.push(t);
    var lt = el.getAttribute && el.getAttribute("title");
    if (lt) parts.push(lt);
    var id = el.getAttribute && el.getAttribute("id");
    if (id && /reject|decline|deny|necessary|essential|refus|ablehn|afvis|avvis|rechazar|solo neces/i.test(id)) {
      parts.push(id);
    }
    var visibleText = "";
    try {
      visibleText = String(el.innerText || "")
        .replace(/\s+/g, " ")
        .trim();
    } catch (e) {
      visibleText = "";
    }
    if (visibleText) {
      parts.push(visibleText);
    } else if (el.textContent) {
      var tc = String(el.textContent)
        .replace(/\s+/g, " ")
        .trim();
      if (tc) parts.push(tc);
    }
    try {
      if (el.classList) {
        if (el.classList.contains("cmplz-deny")) parts.push("deny");
        if (el.classList.contains("cmplz-accept")) parts.push("accept");
        if (el.classList.contains("wpnordic-cookie-care-consent-button")) {
          if (el.classList.contains("necessary")) parts.push("kun nødvendige");
          if (el.classList.contains("all")) parts.push("accepter alle");
          if (el.classList.contains("selected")) parts.push("accepter valgte");
        }
      }
    } catch (e2) {
      /* ignore */
    }
    return parts.join(" ");
  }

  /**
   * @param {Element} el
   * @returns {string}
   */
  function getNormalizedClickableLabel(el) {
    return normalizeText(getClickableLabelRaw(el));
  }

  var SHADOW_WALK_BUDGET_START = 96;

  /**
   * Recursively collect text from open shadow roots (CMPs like Usercentrics render inside shadow DOM).
   * @param {Element} el
   * @param {string[]} chunks
   * @param {{ n: number }} budget
   */
  function appendTextFromOpenShadowTrees(el, chunks, budget) {
    if (!el || el.nodeType !== 1 || budget.n <= 0) return;
    try {
      if (el.shadowRoot) {
        budget.n--;
        try {
          var sr = el.shadowRoot;
          var st = sr.innerText || sr.textContent || "";
          if (st) chunks.push(st);
        } catch (e) {
          /* ignore */
        }
        try {
          var inner = el.shadowRoot.querySelectorAll("*");
          var cap = Math.min(inner.length, 450);
          for (var i = 0; i < cap && budget.n > 0; i++) {
            appendTextFromOpenShadowTrees(inner[i], chunks, budget);
          }
        } catch (e2) {
          /* ignore */
        }
      }
      var ch = el.children;
      for (var j = 0; j < ch.length && budget.n > 0; j++) {
        appendTextFromOpenShadowTrees(ch[j], chunks, budget);
      }
    } catch (e3) {
      /* ignore */
    }
  }

  /**
   * @param {Element} root
   * @returns {string}
   */
  function getContainerContextBlob(root) {
    if (!root || root.nodeType !== 1) return "";
    var chunks = [];
    var al = root.getAttribute && root.getAttribute("aria-label");
    if (al) chunks.push(al);
    var ar = root.getAttribute && root.getAttribute("aria-roledescription");
    if (ar) chunks.push(ar);
    var tit = root.getAttribute && root.getAttribute("title");
    if (tit) chunks.push(tit);
    try {
      if (root.innerText) chunks.push(root.innerText);
      else if (root.textContent) chunks.push(root.textContent);
    } catch (e) {
      /* cross-origin or detached */
    }
    try {
      appendTextFromOpenShadowTrees(root, chunks, { n: SHADOW_WALK_BUDGET_START });
    } catch (e2) {
      /* ignore */
    }
    return normalizeText(chunks.join(" "));
  }

  /**
   * Score reject candidates; higher = preferred. Non-reject intents return <= 0.
   * @param {string} labelNorm
   * @returns {number}
   */
  function scoreRejectCandidate(labelNorm) {
    if (!labelNorm || !matchesRejectIntent(labelNorm)) return 0;
    if (matchesAcceptBlocklist(labelNorm)) return -1;
    var score = 50;
    if (/\breject all\b|alle ablehnen|tout refuser|rechazar todo|afvis alle|avvis alle/.test(labelNorm)) {
      score += 40;
    }
    if (/necessary only|only necessary|nur notwendige|kun nødvendige|bare nødvendige|solo necesarias|essential only|only essential/.test(labelNorm)) {
      score += 25;
    }
    if (/decline|deny|ablehnen|refuser|afvis|avvis/.test(labelNorm)) score += 15;
    if (matchesSettingsStyle(labelNorm)) score -= 35;
    if (matchesAmbiguousClose(labelNorm) && !/reject|decline|deny|necessary|essential|refus|ablehn|notwendig|nødvendige/.test(labelNorm)) {
      return -1;
    }
    return score;
  }

  /**
   * @param {Element} el
   * @param {Document} doc
   * @returns {boolean}
   */
  function isUnsafeElement(el, doc) {
    if (!el || !doc) return true;
    try {
      for (var i = 0; i < UNSAFE_SELECTORS.length; i++) {
        try {
          if (el.matches && el.matches(UNSAFE_SELECTORS[i])) return true;
        } catch (e) {
          /* invalid selector in older engines */
        }
      }
      var form = el.closest && el.closest("form");
      if (form) {
        var act = (form.getAttribute("action") || "").toLowerCase();
        if (act.indexOf("delete") !== -1 || act.indexOf("remove") !== -1) return true;
      }
    } catch (e2) {
      return true;
    }
    return false;
  }

  /**
   * @param {Element} el
   * @returns {boolean}
   */
  /**
   * Complianz often fades buttons in (opacity 0) while the banner already has .cmplz-show.
   * @param {Element} el
   * @returns {boolean}
   */
  function isCmplzDenyInShownBanner(el) {
    try {
      return !!(
        el.matches &&
        el.matches(".cmplz-deny") &&
        el.closest &&
        el.closest(".cmplz-cookiebanner.cmplz-show, #cmplz-cookiebanner-container .cmplz-cookiebanner.cmplz-show")
      );
    } catch (e) {
      return false;
    }
  }

  function isProbablyVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      if (el.closest && el.closest("[hidden], [aria-hidden='true']")) {
        /* still might be visible; treat as weak signal */
      }
      var win =
        el.ownerDocument && el.ownerDocument.defaultView ? el.ownerDocument.defaultView : global;
      var st = win.getComputedStyle ? win.getComputedStyle(el) : null;
      var cmplzDenyShown = isCmplzDenyInShownBanner(el);
      if (st) {
        if (st.display === "none" || st.visibility === "hidden") return false;
        if (!cmplzDenyShown && Number(st.opacity) === 0) return false;
      }
      var r = el.getBoundingClientRect();
      if (r.width < 2 && r.height < 2) return false;
    } catch (e) {
      return true;
    }
    return true;
  }

  /**
   * Heuristic: fixed/sticky overlay likely to be a banner.
   * @param {Element} el
   * @returns {boolean}
   */
  function isFixedStickyOverlay(el) {
    if (!el || el.nodeType !== 1) return false;
    try {
      var win =
        el.ownerDocument && el.ownerDocument.defaultView ? el.ownerDocument.defaultView : global;
      var st = win.getComputedStyle ? win.getComputedStyle(el) : null;
      if (!st) return false;
      var pos = st.position;
      if (pos !== "fixed" && pos !== "sticky") return false;
      var z = parseInt(st.zIndex, 10);
      if (st.zIndex === "auto") z = 0;
      if (z < 100 && el.getBoundingClientRect().height < 40) return false;
      var rect = el.getBoundingClientRect();
      if (rect.height > win.innerHeight * 0.92 && rect.width > win.innerWidth * 0.92) {
        /* full-screen overlay — often cookie or modal; keep */
      }
      return rect.width > 100 && rect.height > 30;
    } catch (e) {
      return false;
    }
  }

  /**
   * @param {Document} doc
   * @returns {Element[]}
   */
  function queryCmpRoots(doc) {
    var out = [];
    if (!doc || !doc.querySelectorAll) return out;
    for (var i = 0; i < CMP_SELECTORS.length; i++) {
      try {
        var nodes = doc.querySelectorAll(CMP_SELECTORS[i]);
        for (var j = 0; j < nodes.length; j++) out.push(nodes[j]);
      } catch (e) {
        /* ignore bad selector */
      }
    }
    return out;
  }

  /**
   * @param {Document} doc
   * @returns {Element[]}
   */
  function findDialogLikeRoots(doc) {
    var out = [];
    if (!doc || !doc.querySelectorAll) return out;
    var sel = [
      'dialog[open]',
      '[role="dialog"]',
      '[role="alertdialog"]',
      '[aria-modal="true"]'
    ];
    for (var i = 0; i < sel.length; i++) {
      try {
        var nodes = doc.querySelectorAll(sel[i]);
        for (var j = 0; j < nodes.length; j++) out.push(nodes[j]);
      } catch (e) {
        /* ignore */
      }
    }
    return out;
  }

  /**
   * @param {Document} doc
   * @returns {Element[]}
   */
  function findFixedStickyCandidates(doc) {
    var out = [];
    if (!doc || !doc.body || !doc.body.querySelectorAll) return out;
    try {
      var all = doc.body.querySelectorAll("*");
      var max = Math.min(all.length, 2400);
      for (var i = 0; i < max; i++) {
        if (isFixedStickyOverlay(all[i])) out.push(all[i]);
      }
    } catch (e) {
      /* ignore */
    }
    return out;
  }

  /**
   * Dedupe and filter roots that have cookie context.
   * @param {Document} doc
   * @returns {{ roots: Element[], skippedFalsePositives: { reason: string, el: Element|null }[] }}
   */
  function findBannerContainers(doc) {
    var skipped = [];
    var merged = []
      .concat(queryCmpRoots(doc))
      .concat(findDialogLikeRoots(doc))
      .concat(findFixedStickyCandidates(doc));

    var seen = new WeakSet();
    var roots = [];
    for (var i = 0; i < merged.length; i++) {
      var el = merged[i];
      if (!el || seen.has(el)) continue;
      seen.add(el);
      var blob = getContainerContextBlob(el);
      if (!containerHasCookieContext(blob)) {
        skipped.push({ reason: "no_cookie_context", el: el });
        continue;
      }
      if (matchesFalsePositiveRootHint(el) && !containerHasStrongCookieContext(blob)) {
        skipped.push({ reason: "false_positive_hint_weak_context", el: el });
        continue;
      }
      roots.push(el);
    }
    return { roots: roots, skippedFalsePositives: skipped };
  }

  var CLICKABLE_SELECTOR =
    'button, [role="button"], a[href], input[type="button"], input[type="submit"], input[type="reset"]';

  /**
   * @param {Element} container
   * @param {Document} doc
   * @returns {Element[]}
   */
  function findCandidateClickables(container, doc) {
    var out = [];
    if (!container || !container.querySelectorAll) return out;
    var budget = { n: SHADOW_WALK_BUDGET_START };
    /**
     * @param {Document|ShadowRoot|Element} root
     */
    function visit(root) {
      if (!root || !root.querySelectorAll || budget.n <= 0) return;
      try {
        var nodes = root.querySelectorAll(CLICKABLE_SELECTOR);
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          if (!isProbablyVisible(n)) continue;
          if (isUnsafeElement(n, doc)) continue;
          out.push(n);
        }
        var stars = root.querySelectorAll("*");
        var cap = Math.min(stars.length, 450);
        for (var j = 0; j < cap && budget.n > 0; j++) {
          if (stars[j].shadowRoot) {
            budget.n--;
            visit(stars[j].shadowRoot);
          }
        }
      } catch (e) {
        /* ignore */
      }
    }
    try {
      visit(container);
      if (container.nodeType === 1 && container.shadowRoot) {
        visit(container.shadowRoot);
      }
    } catch (e2) {
      /* ignore */
    }
    return out;
  }

  /**
   * Pick best clickable under containers.
   * @param {Element[]} roots
   * @param {Document} doc
   * @returns {{ best: { el: Element, score: number, label: string }|null, candidates: { el: Element, score: number, label: string, skipReason?: string }[] }}
   */
  function pickBestRejectClick(roots, doc) {
    var candidates = [];
    var best = null;
    for (var r = 0; r < roots.length; r++) {
      var root = roots[r];
      var clickables = findCandidateClickables(root, doc);
      for (var c = 0; c < clickables.length; c++) {
        var el = clickables[c];
        var label = getNormalizedClickableLabel(el);
        var skipReason = undefined;
        try {
          if (el.matches && el.matches(".cmplz-accept, button.cmplz-accept")) {
            skipReason = "cmplz_accept_button";
          } else if (
            el.matches &&
            el.matches(
              "#wpnordic-cookie-care-consent-all-button, button.wpnordic-cookie-care-consent-button.all"
            )
          ) {
            skipReason = "wpnordic_accept_all";
          } else if (
            el.matches &&
            el.matches(
              "#wpnordic-cookie-care-consent-selected-button, button.wpnordic-cookie-care-consent-button.selected"
            )
          ) {
            skipReason = "wpnordic_accept_selected";
          }
        } catch (mc) {
          /* ignore */
        }
        if (!skipReason && matchesAcceptBlocklist(label)) {
          skipReason = "accept_blocklist";
        } else if (!skipReason && !matchesRejectIntent(label)) {
          skipReason = "no_reject_intent";
        } else if (!skipReason && matchesAmbiguousClose(label) && scoreRejectCandidate(label) <= 0) {
          skipReason = "ambiguous_close";
        }
        var sc = scoreRejectCandidate(label);
        try {
          if (
            el.matches &&
            (el.matches(".cmplz-deny") || el.matches("button.cmplz-deny")) &&
            sc > 0
          ) {
            sc += 120;
          }
          if (
            el.matches &&
            (el.matches(".cmplz-save-preferences") ||
              el.matches(".cmplz-view-preferences") ||
              el.matches(".cmplz-manage-options")) &&
            sc > 0
          ) {
            sc -= 80;
          }
          if (
            el.matches &&
            el.matches(
              "#wpnordic-cookie-care-consent-button, button.wpnordic-cookie-care-consent-button.necessary"
            ) &&
            sc > 0
          ) {
            sc += 100;
          }
        } catch (adj) {
          /* ignore */
        }
        if (skipReason) {
          candidates.push({ el: el, score: sc, label: label, skipReason: skipReason });
          continue;
        }
        if (sc <= 0) {
          candidates.push({ el: el, score: sc, label: label, skipReason: "low_or_blocked_score" });
          continue;
        }
        candidates.push({ el: el, score: sc, label: label });
        if (!best || sc > best.score) {
          best = { el: el, score: sc, label: label };
        }
      }
    }
    return { best: best, candidates: candidates };
  }

  var NookieMatcher = {
    normalizeText: normalizeText,
    phraseMatchesInLabel: phraseMatchesInLabel,
    containerHasCookieContext: containerHasCookieContext,
    containerHasStrongCookieContext: containerHasStrongCookieContext,
    matchesFalsePositiveRootHint: matchesFalsePositiveRootHint,
    matchesRejectIntent: matchesRejectIntent,
    matchesAcceptBlocklist: matchesAcceptBlocklist,
    matchesAmbiguousClose: matchesAmbiguousClose,
    matchesSettingsStyle: matchesSettingsStyle,
    scoreRejectCandidate: scoreRejectCandidate,
    getClickableLabelRaw: getClickableLabelRaw,
    getNormalizedClickableLabel: getNormalizedClickableLabel,
    getContainerContextBlob: getContainerContextBlob,
    isUnsafeElement: isUnsafeElement,
    isProbablyVisible: isProbablyVisible,
    isCmplzDenyInShownBanner: isCmplzDenyInShownBanner,
    isFixedStickyOverlay: isFixedStickyOverlay,
    findBannerContainers: findBannerContainers,
    findCandidateClickables: findCandidateClickables,
    pickBestRejectClick: pickBestRejectClick,
    queryCmpRoots: queryCmpRoots,
    findDialogLikeRoots: findDialogLikeRoots,
    findFixedStickyCandidates: findFixedStickyCandidates,
    appendTextFromOpenShadowTrees: appendTextFromOpenShadowTrees
  };

  global.NookieMatcher = NookieMatcher;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = NookieMatcher;
  }
})(typeof window !== "undefined" ? window : globalThis);
