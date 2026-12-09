# Chamseddine & Wiem — Wedding Invitation

Mobile-first, bilingual (**English** & **Arabic**) digital wedding invitation for **Chamseddine & Wiem** — Monday, 21 December 2026 at 18:00, Palais Kobbet Ennhas, La Manouba.

## Structure

- `index.html` — Main invitation page (wax-seal envelope reveal + single-card invitation)
- `css/styles.css` — Timeless Ivory & Champagne Gold theme, responsive layout, RTL/LTR rules, animations
- `js/app.js` — Privacy-first URL guest personalization (`?g=<base64url>`), EN/AR language switching, live countdown
- `assets/venue-qr.svg` — Scannable QR code pointing to Palais Kobbet Ennhas GPS coordinates

## Privacy

No guest list or email addresses are stored in this repository. Each invitation link personalizes the displayed guest name locally in the guest's browser from the URL parameter, with a graceful generic fallback on the base URL.
