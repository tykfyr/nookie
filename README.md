# Nookie

Browser extension that picks **“reject”** or **“only necessary”** on cookie banners when the UI looks like consent and the button text matches—**not** “accept all.” Works in **Chrome** and **Firefox** (Manifest V3, plain JavaScript, no build step).

It can’t read every site perfectly; on odd layouts it may do nothing rather than guess wrong.

---

## Install (unpacked)

**Chrome**

1. `chrome://extensions` → turn on **Developer mode**
2. **Load unpacked** → select this folder (the one with `manifest.json`)

**Firefox**

1. `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…**
2. Choose `manifest.json` here

Temporary loads in Firefox go away when you quit the browser; keep a copy of the folder to load again, or ship a signed add-on for something permanent.

---

## Debug

On the site you’re testing: DevTools → Console →

```js
localStorage.setItem("nookieDebug", "1");
```

Reload the page. You’ll get detailed logs (banners found, candidates, skips, chosen action). Set to `"0"` or remove the key to turn off.

---

## How it behaves (short)

- Runs after the page is idle, on all URLs, including **iframes** when the banner lives there.
- Watches the DOM and retries a few times (including short delays) so late banners still get a chance.
- Limits how often it can click so it doesn’t hammer the same page.

---

## Repo layout

| Path | Purpose |
|------|---------|
| `manifest.json` | Extension manifest |
| `src/config.js` | Phrases, CMP hints, safety lists, timing |
| `src/matcher.js` | Matching / scoring (testable helpers) |
| `src/logger.js` | Debug logging |
| `src/content.js` | Observer, scheduling, clicks |

**Tests (Node):** load `src/config.js` first so `NookieConfig` exists, then `require('./src/matcher.js')`.

---

## License

Use and change it however you like inside your org or project.
