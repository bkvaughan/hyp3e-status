# Hyperborea Conditions (hyp3e-status)

Owlbear Rodeo extension that marks tokens with Hyperborea 3E combat conditions.
Check the SDK type definitions in `node_modules/@owlbear-rodeo/sdk/lib/` before using an API; do not guess from memory.

## SDK facts to keep in mind

- There is no toolbar action: the only UI is the picker embedded in the token context menu, which lives only while that menu is open. The background page runs on every client and owns the context menu and map drawing.
- The shared scene rejects `EFFECT` items, and local items are per client, not saved.
- Background page errors are invisible; the picker asks for the last one over a `LOCAL` broadcast and shows it.
- Claude cannot run Owlbear: anything touching the SDK at runtime needs the user to test it.

## Commands

- `npm run dev` then add `http://localhost:5173/hyp3e-status/manifest.json` as a custom extension in Owlbear
- `npm test` (vitest, pure logic only)
- `npm run build` (typecheck + build)

## Layout

- `src/rules.ts` pure logic and the condition list; no SDK imports; unit tested
- `src/obr.ts` every SDK call
- `src/background.ts` background page: context menu + badge drawing
- `src/App.tsx` the condition picker, loaded from `index.html` as the context-menu embed
- Base path `/hyp3e-status/` appears in `vite.config.ts` and `public/manifest.json`; change together

## Scope

Only the thirteen "conditions on the creature" from Vol. I Tables 139-140 (p.264) and unarmed
combat (p.271): defenceless, prone, stunned, overborne, hindered, grappled, knocked down,
fleeing, blind, invisible, encumbered, heavily encumbered, surprised. The user chose to leave
out positional modifiers (flanked, cover, higher ground), stances, spells and hit-point states.

## Data model

- Token `item.metadata["com.hyp3e-status/conditions"] = { conditions: string[] }`; key removed when empty.
  Always read through `parseConditions`.
- Only the GM writes. Players see badges only; they have no UI.
- Badges are **local** path items (`OBR.scene.local`) that each client's background page draws from
  the token metadata, attached to the token. Nothing is added to the shared scene.
  Local items carry `com.hyp3e-status/badge = { tokenId, signature }`; a changed signature means redraw.
- Icons are SVG path strings limited to absolute `M L Q C Z` so one definition drives both the
  picker (inline SVG) and the map (path commands). No arcs: use the `circle()` helper.

## Not done yet

- No durations or automatic expiry (stunned 1d4 rounds, knocked down 1 round).
- No link to the combat tracker extension.
- Player-requested changes (broadcast to GM) are not implemented.

## Notes

- `hyp3e-vol-1_clean.txt` is copyrighted rulebook text: gitignored, never publish it or quote it
  at length. Effect text in `rules.ts` is paraphrased.
