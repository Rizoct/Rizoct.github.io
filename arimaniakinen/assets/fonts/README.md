# Fonts

Place **Fontwork's UD Kakugo Large** here using one of these file names:

- `UDKakugo-Large.woff2` (preferred, smallest)
- `UDKakugo-Large.otf`
- `UDKakugo-Large.ttf`

The `@font-face` rule in `css/style.css` picks the file up automatically —
no other changes needed.

Notes:

- The rule also tries `local(...)` first, so the page uses the font on any
  machine where it is already installed.
- Without the file and without a local install, the site falls back to the
  system Japanese gothic stack (Hiragino / Yu Gothic / Meiryo).
- The face is a commercial Fontworks typeface — make sure you have the
  appropriate license for web use before publishing.
