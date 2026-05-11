# Remory Modern Call Desk

This is the dedicated modernized surface for the `Hardik-S/remory` automation run.

## Legacy -> modern map

Old behavior preserved:
- `GET /sip` was used to retrieve `aor` and `endpoint` (legacy client).
- `POST /call` was used to start the call flow with `{ aor, name }`.

Modern surface improvements:
- Reworked control flow into a single dashboard with explicit action states.
- Added readable live state display (`idle`, `starting`, `live`, `failed`).
- Added endpoint/AOR copy action and event log for operational traceability.
- Added periodic health probe for `/sip` with status chips and warning/error messaging.
- Added safe fallback copy/paste workflow for operators who still use the legacy media client.

## What changed (this run)

- Added `modern/index.html` with structured call controls and status cards.
- Added `modern/styles.css` with responsive layout, improved contrast, and reduced-motion support.
- Added `modern/app.js` with:
  - robust `/sip` profile fetch and validation,
  - `/call` request dispatch and structured event logging,
  - periodic health probe timer and graceful failure states,
  - operator-friendly copy-to-clipboard and log-management actions.

## Rejected alternatives

- Rebuilding the legacy SIP signaling path in-browser was intentionally avoided to keep the modernization strictly additive and compatible with existing backend behavior without adding another runtime dependency layer.

## Preservation boundary

- Historical `client/` and `app/` directories were intentionally left untouched.
- No backend route changes were made in this run.

## Setup

This modern surface is static and can be served from the same repo checkout.

```bash
npm install
npm start
```

Then open `client/` with the legacy flow or `modern/index.html` from a static server for the updated operator surface.

## Next logical improvement

- Add a tiny “handoff” control that writes a plain summary event payload for support handover.
