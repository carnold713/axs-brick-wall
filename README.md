# The Honor Wall

A living digital memorial for those who served. A donation places a bronze
plaque on a brick, mortared into a monumental 3D wall that grows around a
central emblem medallion — a memorial plaza at dusk, not a SaaS dashboard.

## Stack

- **Next.js 15 (App Router) + TypeScript**, deployed on **Railway**
- **Postgres (Railway plugin) + Prisma**
- **react-three-fiber + drei** for the 3D layer, **GSAP** as the single motion
  authority (camera flights, branch transitions, the brick-add ceremony, DOM
  motion)
- **Payments:** `PaymentProvider` interface with a `MockProvider` at launch —
  donations record a completed `PLEDGED` row, no charge, no card fields.
  Stripe Checkout implements the same interface post-testing
  (`src/payments/`).
- **Real-time:** Server-Sent Events (`/api/stream`) backed by Postgres polling
  (~5s) for presentation mode

## Getting started

```bash
npm install
cp .env.example .env          # point DATABASE_URL at Postgres
npx prisma migrate deploy     # or: npm run db:push
npm run db:seed               # ~500 plausible honorees for design density
npm run dev
```

## Routes

| Route | What it is |
|---|---|
| `/` | The wall — plaza scene, branch toggle, search, brick hover/click, detail panel |
| `/wall/[slug]` | Share deep link: pre-filters to the honoree's branch, flies the camera to their brick, opens the panel |
| `/roster` | Ledger view: search-as-you-type (server query, debounced), branch chips, sort; rows link into the wall |
| `/honor` | Donation flow over the defocused wall; `?for=[slug]` pre-binds to an honoree ("Add to this honor") |
| `/presentation` | Fullscreen kiosk ceremony loop with live SSE donation interrupts (Esc to exit) |
| `/og/[slug]` | Per-honoree OG image (rendered plaque card) |
| `/api/honorees` | Roster search API |
| `/api/donations` | Donation endpoint (idempotency-keyed; double-click never creates two bricks) |
| `/api/stream` | SSE stream of completed donations |

## Architecture notes

- **Brick placement** (`src/lib/placement.ts`) is deterministic: global index →
  permanent `(brickRow, brickCol)`, expanding in rings around the emblem, wide
  and upward (the wall rests on the plaza floor). The same sequence re-packs
  branch-filtered views client-side. **Determinism is a contract — never change
  the sequence once shipped.**
- **The wall** renders as InstancedMesh — one draw per weathering variant
  (4 variants with baked vertex noise) plus instanced plaques and branch pips,
  with per-instance colors. Tested with the 10k-brick placement extent.
- **Plaque text LOD** (`PlaqueLabels.tsx`): SDF text (troika via drei `<Text>`)
  only for bricks near the camera; far plaques carry an implied-engraving
  roughness map. Labels unmount (and dispose) outside the radius — this is the
  kiosk memory-stability story.
- **Branch transitions**: `WallSim` holds per-brick from/to/dim arrays; GSAP
  tweens one progress value and per-brick hash-staggered easing makes the wall
  re-mortar itself (~1.6s). Non-matching bricks recede behind the wall plane
  and dim.
- **The brick-add ceremony** (`WallApi.playCeremony`) is one reusable GSAP
  sequence used by donor confirmation, deep-link arrival, and presentation
  mode: camera glide → mortar glow trace → seat with camera impulse + dust
  puff → letter-by-letter engrave → hold → pull back.
- **Realism stack**: HDRI image-based lighting (`public/hdri/dusk_1k.hdr`,
  CC0 via pmndrs/drei-assets) so the bronze reflects a real dusk; procedural
  PBR detail textures (`proceduralTextures.ts` — seeded noise → albedo/
  normal/roughness for brick grain, mortar, plaza paving, brushed bronze;
  zero asset payload, CDN-free); a mortar backing wall the bricks are set
  into (receding bricks sink into it and vanish); soft shadows; and on the
  high tier N8AO screen-space ambient occlusion + subtle bloom + vignette.
- **Quality tiers**: high (reflections, AO/bloom post, shadows, motes) / mid
  (shadows, no post) / low (mobile, DPR ≤ 1.5, no shadows).
  `prefers-reduced-motion` turns flights into cuts and the ceremony into a
  fade — non-negotiable, honored everywhere.
- **WebGL fallback**: if context creation fails, the roster of 2D plaque cards
  IS the experience. The roster is also the accessibility story: semantic
  HTML, keyboard-navigable.
- **Branch theming** lives entirely in `src/config/branches.ts` (typed config,
  no hardcoded theme data in components).

## ⚠️ Emblem & tagline legal note

Official DoD branch seals/emblems carry usage restrictions and generally
require approval for commercial/fundraising use. This build ships **original
stylized motifs** (procedural line art in `src/config/emblems.ts` — star,
anchor, chevron abstractions, etc.). The emblem is a swappable asset slot
(`BranchTheme.emblemAsset`): when licensed insignia are approved, point the
slot at the asset. Taglines may be registered marks; they exist only in
`branches.ts` and are trivially replaceable.

## Launch-scope compromises (flagged for design QA)

- The donation review step previews the plaque as a 2D card in the signage
  material language rather than a live 3D render; the real 3D moment is the
  ceremony immediately after confirm.
- Roster→wall transitions are route navigations with a camera flight on
  arrival rather than a GSAP Flip morph (Flip can't span route changes).
- Open questions from the brief (§14) — donor count vs. dollars (count is
  implemented), wall wings past 10k bricks, Guard/Reserve designations,
  dedication review queue — are unresolved pending design sync.

## Post-launch

Stripe provider behind the existing `PaymentProvider` interface, webhook →
`PAID` status, receipt emails.
