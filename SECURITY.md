# Security policy

## Scope and trust boundaries

The memory game runs in the player's browser. Review `index.html`,
`script1.js`, `style1.css`, the bundled images, and changes to the site
build or publishing configuration together. The repository contains no
account service, shared scoreboard, or API.

Players control their own clicks, timing, and browser state. Treat the DOM
and any future URL parameters, saved values, messages, or remote data as
untrusted. The assets to protect are the integrity of code and content
served to visitors and any data the page can access on its origin.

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

## Reporting and severity

Describe who controls the input, how it reaches a visitor, and the
resulting impact. Prioritize changes that allow code execution in another
visitor's browser, expose sensitive data, or compromise published assets.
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
