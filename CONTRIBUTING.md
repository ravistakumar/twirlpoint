# Contributing

New example shapes are the most welcome contributions. So are reports about tops you built: which shape, which stick, how long it spun.

- No dependencies. You need Node.js 20 or newer and nothing else.
- `src/core/geom.js` measures shapes: area, balance point, moments, crossings and thin necks. `src/core/physics.js` holds the mechanics, the coins and every estimate. `src/core/sim.js` is the simulated top.
- `src/core/report.js` decides whether a top will spin. `src/core/recipe.js` reads what an AI wrote and explains mistakes.
- `src/core/prompt.js` is what every AI reads. If you add a kind of art in `src/core/shape.js`, explain it there.
- `src/web` is the page: `stage.js` draws the table, `sheet.js` makes the printed pages. `npm run build` joins everything into `twirlpoint.html` and refreshes `skills/twirlpoint/SKILL.md`. Commit both.
- `npm test` runs all the checks.

Measured finger speeds would help a lot. A slow motion video of a phone is enough: count the frames of one turn.
