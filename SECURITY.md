# Security policy

## Scope and trust boundaries

The memory game runs in a browser and in an offline Android System WebView.
Both use `index.html`, `script1.js`, `style1.css`, and the bundled images.
Review these files together with the site publishing configuration and
the Android manifest, `MainActivity.java`, Gradle asset packaging, and
APKs under `android/`. The repository contains no account service,
shared scoreboard, or API.

Players control their own clicks, timing, and local state. Treat the DOM,
saved scores and preferences, and any future URL parameters, messages,
or remote data as untrusted. Protect the integrity of published and
packaged content, browser origin data, and private Android app data.

## Security requirements

- Load scripts, styles, and game images from the reviewed site assets.
  Keep the page's Content Security Policy compatible with external script
  files and registered event listeners. Avoid inline code and dynamic
  evaluation.
- Render scores, timers, and messages as text. Select images from the
  bundled deck. Player input must never become executable markup, code,
  or an arbitrary resource URL.
- Keep secrets out of published files. Keep round state local. If a
  shared score or reward service is introduced, it must independently
  validate results and authorize updates.

## Android security requirements

- Other apps can launch the exported `MainActivity`. Treat incoming intents
  as untrusted. Always open the bundled `index.html`. Intent data and extras
  must never select a URL, asset path, or script.
- Serve only approved APK assets through local GET requests to
  `https://appassets.androidplatform.net/` with the expected MIME type.
  Reject missing or unsupported requests without network fallback.
  Block navigation away from the game and disable WebView network loads,
  file access, and content provider access.
- Keep the offline app free of requested permissions, including `INTERNET`.
  Review any new permissions or exported components against a documented
  need and limit access to the callers that need it.
- Keep JavaScript confined to the bundled game. Expose no native bridge.
  Use fixed scripts for Back and pause callbacks. Never interpolate
  untrusted values into `evaluateJavascript`.
- Keep scores and preferences in app-private WebView storage. Validate
  them on read and use safe defaults for invalid or unavailable values.
  Keep app data excluded from backups and device transfers.
- Keep the `bundleGame` asset list and WebView request handler in sync.
  Verify packaged game assets against the reviewed source. Keep secrets,
  signing keys, and developer files out of APKs.

## Reporting and severity

Describe who controls the input, how it reaches the browser or installed
app, and the resulting impact. Prioritize changes that let an attacker
execute code in a player's browser or WebView, access private data,
invoke privileged native operations, or compromise distributed assets.
Assess severity using actual reachability, affected users, and privileges.
Distinguish local gameplay errors from effects on other users or services.
Reassess that distinction if scores gain shared or financial consequences.

## Deployment assumptions

`_config.yml` selects a Jekyll theme. The production host, other apps on
the same origin, and response headers are unverified. Confirm these
before relying on origin isolation or server protections. The page's
meta policy cannot enforce framing restrictions. Check the deployed
response headers if framing matters to the deployment.

No exclusions or accepted risks have been confirmed.
