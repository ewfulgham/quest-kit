# Quest Kit (working title)

A small web app for a family tabletop game, built on the working parts of
Songbird Agent Kit. In progress.

- `dm-tutorial.html`: practice lessons for a first-time game master.
- `player-tutorial.html`: practice lessons for the players. Open either one
  straight from the folder; it needs no server and no sign-in.

Shared pieces copied from Songbird: `js/core.js` (storage, dice, helpers),
`css/app.css`, `css/fonts.css`.

Rules content from the System Reference Document 5.1 by Wizards of the Coast
LLC, licensed under CC-BY-4.0. Fonts embedded in `css/fonts.css` under the SIL Open Font
License 1.1 and Apache 2.0 (see `FONTS-NOTICE.txt`). Firebase SDK under the
Apache-2.0 licence (see `js/vendor/FIREBASE-NOTICE.txt`).

Live at https://dnd.niteckihq.com (GitHub Pages; `CNAME` sets the domain).
`sw.js` only exists to switch off the old Songbird app's offline helper on
devices that visited this address before.
