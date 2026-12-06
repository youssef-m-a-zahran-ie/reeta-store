# Reeta brand identity v2 (December 2026)

Source: `Reeta.pdf`, 18 pages, 1920×1434, sent by the owner on 2026-12-06. The PDF is 43 MB, so it is not in git. Every page is saved as an image in `pages/`, and the logo and pattern are extracted from the PDF's vectors into `logo/` and `patterns/`.

This replaces the v1 guidelines, which used Cormorant/Jost, the circular R badge, cocoa, toffee, sage and rose. Where v1 and v2 disagree, v2 wins.

## Pages

| Page | Content |
|---|---|
| 01 | Cover: blush wordmark over a dark, plum-tinted photo of mixed nuts |
| 02 / 03 | Wordmark: plum on blush / blush on plum |
| 04 | R monogram on four tiles: blush on plum, plum on blush, plum on pearl, pearl on plum |
| 05 | App icon: rounded plum square on a pearl pattern. A blush R, with faded R's (blush at about 25% opacity) above and below, cropped by the square |
| 06 | Wordmark at small size, both versions side by side |
| 07 | Color palette |
| 08 | Main font: Alga |
| 09 | Secondary font: Noah |
| 10 | Arabic font: IBM Plex (Sans) Arabic |
| 11 | Patterns: sparkles and dots |
| 12–14 | Pouch mockups: pearl/blush and plum pouches, fronts and backs |
| 15–16 | Phone home screen with the R app icon (plum and blush versions) |
| 17 | Website mockup: browser tab "Reeta" with the R favicon at reeta-eg.com/shop |
| 18 | Thank-you page (plum, pearl footer) |

## Colors

The palette has four colors only.

| Name | Hex | Role |
|---|---|---|
| **Plum** | `#55424A` | Primary dark. Text, wordmark on light backgrounds, dark surfaces |
| **Blush** | `#F2D0E3` | Primary light. Signature pink surfaces, wordmark on plum |
| **Pearl** | `#F5EAD8` | Warm off-white. Page backgrounds, pattern ground, pouch base |
| **Burnt Pumpkin** | `#C9955F` | Accent. Small caps labels ("COATED BY HAND", "NUTS", "COATING"), taglines, secondary font captions. Not for body text |

Notes:
- Plum is now `#55424A`. In v1 it was `#5B4659`.
- Pearl is the v1 "cream" (`#F5EAD8`) under its new name.
- Burnt Pumpkin is the v1 "honey" (`#C9955F`), now promoted to the accent. It replaces toffee in eyebrows.
- Cocoa now equals plum (body text is plum). Sage and rose are not in v2; the site keeps them only for status colors (errors, delivered/cancelled badges). On light backgrounds the eyebrow uses the darker `#A0673F` because `#C9955F` is too faint for small text; the mockup on page 17 does the same. The green on page 14 is only a photo backdrop, not a brand color.
- The vectors in the PDF are exported as `#F1CFE2` / `#F4E9D7`, a color-profile drift. Use the hexes printed on page 07.

## Typography

| Role | Font | Weights seen in the PDF | Notes |
|---|---|---|---|
| Main (headings, display) | **Alga** by Nova Type Foundry | Extralight, Light, Medium, Semibold, Bold | High-contrast serif with tall ascenders. Used for "Choose your nuts", the color names and "Thank You…". Commercial font |
| Secondary (text, UI, labels) | **Noah** by Fontfabric | Regular, Bold | Geometric sans. Used for the hex codes, captions and the pouch labels (CASHEW, ALMOND…, "COATEST OF ALL TIME"). Commercial font, but Font Squirrel lists a free version; check its license |
| Arabic | **IBM Plex Sans Arabic** | Light, Regular, Medium | Free (OFL). Already self-hosted on the site |

- The PDF embeds only subsets of Alga and Noah, which can't be used on the web. To use them on the site, the owner has to supply licensed web files (`.woff2`) or buy web licenses ([Alga on MyFonts](https://myfonts.com/fonts/nova-type-foundry/alga), [Noah on MyFonts](https://myfonts.com/fonts/font-fabric/noah)).
- Until those arrive, keep fallbacks that are close in feel: Playfair Display stands in for Alga, and Figtree for Noah.
- Arabic headings: v2 names a single Arabic font, so IBM Plex Sans Arabic is used for both headings and text (a heavier weight for headings). Amiri is not in v2.
- The script "Reeta" is **artwork, not a font**. Always use the SVG; never set it in type.

## Logo

There are two marks, both drawn as glossy melted chocolate: a highlight crescent on the R bowl, and drips under the R.

| File | What |
|---|---|
| `logo/reeta-wordmark.svg` | The script "Reeta" wordmark, `currentColor` (aspect 2.38 : 1) |
| `logo/reeta-wordmark-{plum,blush,pearl}.svg` | The same, with the color baked in |
| `logo/reeta-monogram.svg` | The R monogram, `currentColor` (aspect 0.885 : 1) |
| `logo/reeta-monogram-{plum,blush,pearl}.svg` | The same, with the color baked in |

Approved pairings (pages 02–06):
- Plum mark on blush, or on pearl.
- Blush mark on plum, or on the plum-tinted photo.
- Pearl mark on plum.
- The mark is always one flat color. No outlines, gradients or shadows; the gloss is already cut into the shape.
- Clear space: in every board the mark is about ⅓ of the canvas width, with a lot of space around it. Keep at least the height of the R bowl clear on each side.
- Favicon and app icon: the R monogram, blush on a rounded plum square (page 05). The faded stacked R's are a decorative variant for big icons only.
- The wordmark sits in the header at the left (page 17), replacing the old circular badge + "REETA" in caps.
- On pouches, a very large outlined R is a supergraphic behind the content, a thin pearl line on blush that is cropped by the edges.

This replaces the v1 circular "R in a ring with dots" badge and the Cormorant "REETA" caps wordmark.

## Pattern

Page 11 shows a grid of four-point sparkles alternating with dots, in a checkerboard layout. There are two densities, both extracted exactly:

| File | Tile | Sparkle | Dot |
|---|---|---|---|
| `patterns/sparkle-dense.svg` | 114 px | 25 px | 7.6 px |
| `patterns/sparkle-sparse.svg` | 199 px | 15.7 px | 3.5 px |

The marks are `currentColor`, so on the web use the tile as a CSS `mask` over a colored layer. On page 05 the dense tile is shown at about half size, a 57 px repeat.

Pairings used in the PDF:
- Pearl background with blush marks, dense. This is the soft default page texture.
- Blush background with pearl marks, dense.
- Blush background with plum marks, sparse or dense.
- Plum background with blush marks, sparse.
- Plum background with pearl marks, dense.

This replaces the v1 plain-dot pattern.

## Voice and copy

- Tagline on the pouches: **"COATEST OF ALL TIME"** (a pun on "coated" and "greatest"). Set in Noah caps, in Burnt Pumpkin, under the wordmark.
- Website copy in the mockup: eyebrow "COATED BY HAND" (Burnt Pumpkin caps) and heading "Choose your nuts" (Alga, plum).
- Pouch back: "NUTS" and "COATING" headings (Burnt Pumpkin caps) with checkbox circles listing the options:
  - Nuts: cashew, almond, hazelnut…
  - Coatings: milk chocolate, dark chocolate, white chocolate…

## UI cues from the mockups

- The header is pearl/off-white, with the wordmark on the left and nav in Noah plum. The active nav item is a blush pill.
- Buttons stay pill-shaped.
- The surfaces are flat color blocks: plum, blush and pearl, with no gradients.
