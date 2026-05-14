/**
 * Nookie — content script: scan, observe, and safely trigger reject controls.
 */
(function nookieContentInit() {
  "use strict";

  var cfg = typeof NookieConfig !== "undefined" ? NookieConfig : {};
  var matcher = typeof NookieMatcher !== "undefined" ? NookieMatcher : null;
  var logger = typeof NookieLogger !== "undefined" ? NookieLogger : null;

  if (!matcher) return;

  var DEBOUNCE_MS = cfg.MUTATION_DEBOUNCE_MS || 120;
  var COOLDOWN_MS = cfg.CLICK_COOLDOWN_MS || 8000;
  var MAX_CLICKS = cfg.MAX_AUTO_CLICKS_PER_FRAME || 2;
  var DELAYS = [500, 1500, 3000];

  var state = {
    clicksPerformed: 0,
    lastClickAt: 0,
    completedSuccess: false,
    debounceTimer: null,
    observer: null
  };

  function isDebug() {
    try {
      return logger && logger.isDebugEnabled && logger.isDebugEnabled();
    } catch (e) {
      return false;
    }
  }

  function dbg() {
    if (!logger || !logger.debug) return;
    try {
      logger.debug.apply(logger, arguments);
    } catch (e) {
      /* ignore */
    }
  }

  function frameLabel() {
    try {
      return window.location.href || "";
    } catch (e) {
      return "(unknown-frame)";
    }
  }

  /**
   * Some CMPs only react to focus + trusted-like event dispatch chains.
   * @param {Element} el
   */
  function activateElement(el) {
    var win = window;
    try {
      win =
        el.ownerDocument && el.ownerDocument.defaultView ? el.ownerDocument.defaultView : window;
    } catch (e) {
      win = window;
    }
    try {
      if (typeof el.focus === "function") el.focus({ preventScroll: true });
    } catch (e2) {
      try {
        el.focus();
      } catch (e3) {
        /* ignore */
      }
    }
    try {
      el.click();
    } catch (e4) {
      /* ignore */
    }
    try {
      el.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, view: win })
      );
    } catch (e5) {
      /* ignore */
    }
  }

  /**
   * @param {string} reason
   */
  function attemptRejection(reason) {
    if (state.completedSuccess) return;
    if (state.clicksPerformed >= MAX_CLICKS) return;

    var now = Date.now();
    if (state.clicksPerformed > 0 && now - state.lastClickAt < COOLDOWN_MS) return;

    if (!document || !document.documentElement) return;

    try {
      var bannerResult = matcher.findBannerContainers(document);
      var roots = bannerResult.roots;

      if (isDebug()) {
        dbg("frame", frameLabel(), window.parent === window ? "top" : "subframe");
        dbg("scan", "reason:", reason, "bannerRoots:", roots.length);
        for (var i = 0; i < roots.length; i++) {
          var root = roots[i];
          var snippet = matcher.getContainerContextBlob(root);
          if (snippet.length > 280) snippet = snippet.slice(0, 280) + "…";
          dbg("banner", root, "context:", snippet);
        }
        var skipped = bannerResult.skippedFalsePositives || [];
        for (var s = 0; s < skipped.length; s++) {
          dbg("skip", skipped[s].reason, skipped[s].el);
        }
      }

      var pick = matcher.pickBestRejectClick(roots, document);
      if (isDebug()) {
        var cands = pick.candidates || [];
        for (var c = 0; c < cands.length; c++) {
          var cd = cands[c];
          if (cd.skipReason) {
            dbg("candidate", "skipped:", cd.skipReason, "label:", cd.label, "score:", cd.score, cd.el);
          } else {
            dbg("candidate", "ok", "label:", cd.label, "score:", cd.score, cd.el);
          }
        }
      }

      if (!pick.best || !pick.best.el) {
        if (isDebug()) dbg("action", "none", "(no qualifying reject control)");
        return;
      }

      var el = pick.best.el;
      if (isDebug()) {
        dbg("action", "chosen:", pick.best.label, "score:", pick.best.score, el);
      }

      try {
        var btnText = "";
        try {
          if (el.tagName === "INPUT") {
            btnText = el.value || el.getAttribute("aria-label") || el.title || "";
          } else {
            btnText = el.innerText || el.textContent || "";
          }
          btnText = String(btnText).replace(/\s+/g, " ").trim();
        } catch (textErr) {
          btnText = "";
        }
        console.log("[Nookie] Clicked button text:", btnText || "(empty)");

        activateElement(el);
      } catch (clickErr) {
        if (isDebug()) dbg("error", "click failed", clickErr);
        return;
      }

      state.clicksPerformed++;
      state.lastClickAt = Date.now();
      state.completedSuccess = true;
    } catch (err) {
      if (isDebug()) dbg("error", "scan failed", err);
    }
  }

  function scheduleDebounced(reason) {
    try {
      if (state.debounceTimer) clearTimeout(state.debounceTimer);
      state.debounceTimer = setTimeout(function () {
        attemptRejection(reason);
      }, DEBOUNCE_MS);
    } catch (e) {
      /* ignore */
    }
  }

  function startObserver() {
    try {
      var target = document.documentElement;
      if (!target) return;
      state.observer = new MutationObserver(function () {
        scheduleDebounced("mutation");
      });
      state.observer.observe(target, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "aria-hidden", "hidden"]
      });
    } catch (e) {
      if (isDebug()) dbg("error", "MutationObserver", e);
    }
  }

  function scheduleDelayPasses() {
    for (var i = 0; i < DELAYS.length; i++) {
      (function (ms) {
        try {
          setTimeout(function () {
            attemptRejection("delay_" + ms + "ms");
          }, ms);
        } catch (e) {
          /* ignore */
        }
      })(DELAYS[i]);
    }
  }

  try {
    attemptRejection("load");
    startObserver();
    scheduleDelayPasses();
  } catch (e) {
    if (isDebug()) dbg("error", "init", e);
  }
})();
