/**
 * Debug logging gated by page localStorage.nookieDebug === "1".
 */
(function initNookieLogger(global) {
  "use strict";

  var cfg = global.NookieConfig || {};
  var key = cfg.DEBUG_STORAGE_KEY || "nookieDebug";

  function isDebugEnabled() {
    try {
      if (typeof global.localStorage === "undefined") return false;
      return String(global.localStorage.getItem(key)) === "1";
    } catch (e) {
      return false;
    }
  }

  /**
   * @param {string} category
   * @param {...*} args
   */
  function debug(category, args) {
    if (!isDebugEnabled()) return;
    var rest = Array.prototype.slice.call(arguments, 1);
    try {
      // eslint-disable-next-line no-console
      console.log.apply(console, ["[Nookie/" + category + "]"].concat(rest));
    } catch (e) {
      /* ignore */
    }
  }

  global.NookieLogger = {
    isDebugEnabled: isDebugEnabled,
    debug: debug
  };
})(typeof window !== "undefined" ? window : globalThis);
