@AGENTS.md

# Reeta store: working notes

Custom e-commerce site + admin for Reeta (chocolate-coated nuts), Cairo & Giza. Owner talks in Egyptian Arabic.

## Where things live
- **Code:** this repo, `main` deploys to Cloudflare Workers (OpenNext) automatically.
- **Live:** https://reeta-eg.com · admin at `/admin` (admin email: reetadeserts@gmail.com).
- **Database:** Supabase project `reeta` (`bojrqzhsgzahskomgwki`, Frankfurt). Change it with migrations in `supabase/migrations`, apply them, then regenerate `src/lib/supabase/database.types.ts`.
- **Plan:** phases 0–7 are listed in `README.md`.

## Brand: v2 (Dec 2026) is the source of truth
- Read `brand/v2/README.md` before any visual change. Page images of the brand book are in `brand/v2/pages/`; vector logo and pattern files are in `brand/v2/logo/` and `brand/v2/patterns/`.
- Colors: only plum `#55424A`, blush `#F2D0E3`, pearl `#F5EAD8` and burnt pumpkin `#C9955F` (accent, for labels and taglines, never body text). Cocoa, toffee, sage and rose are retired.
- Fonts: Alga (main/headings), Noah (secondary/text) and IBM Plex Sans Arabic (all Arabic). Alga and Noah need licensed web files from the owner; until then, Playfair Display and Figtree stand in for them.
- Logo: the script "Reeta" wordmark and the R monogram (melted chocolate). Use the SVGs and never type them out. The old circular R badge and the "REETA" caps wordmark are retired.
- Pattern: sparkles and dots (dense 114px or sparse 199px tile), replacing the plain dots.
- Migration status (Dec 7): colors, wordmark/monogram, favicon/app icon/share image, sparkle pattern and Arabic font are on v2. Still to do: Alga/Noah web fonts (stand-ins now), and the bowl/pouch product photos still show the old circular logo and need re-rendering. `toffee` (#a0673f) stays as the readable text shade of burnt pumpkin for eyebrows; sage/rose/honey only for status colors and small accents.

## Rules that matter
- Brand only (see above). Buttons are pill-shaped. Accents never for body text.
- Type rules: headings font (`font-display`, h1–h4) only at 22px and up; text, buttons, prices, numbers and labels use the text font. Labels are 13px caps in English, 14px with no letter-spacing in Arabic (`.eyebrow`).
- Every table has RLS; admin = email in `public.admins`. Every server action calls `assertAdmin()`.
- Shoppers read only through `store_*` SQL functions (no costs, no stock numbers, no drafts).
- Stock changes only through `stock_movements`. Orders snapshot price and cost.
- Store pages exist twice: `src/app/(en)/…` and `src/app/ar/…` are thin wrappers around `src/store/views`. Copy lives in `src/store/i18n.ts` and in `content_blocks`.
- The sandbox can't reach Supabase over HTTP: test SQL through the Supabase connector, and render pages against a local mock when checking visuals.
