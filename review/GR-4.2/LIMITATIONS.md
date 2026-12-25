# GR-4.2: limits

## The glove

- **Small fold above the thumb** on tiers 1 to 3, most visible on 2 and 3. It includes a sharp crease 0.07 hand lengths long, where the shading jumps by up to 55°. The gap there is tight in your model too, and the thumb's base sits close to the opening's edge.
- **The thumb is about 0.5% too tall.** A cut at y 0.726 just misses your thumb and still hits mine, so that cut reports a 12% difference. It is the thumb's top edge, not a large error.
- **The largest error in C is 1.8%,** at the thumb.
- **Flat facets are lost on tiers 1 to 3,** as with everything in the game.
- **It is a right hand,** like your model. Turning it to the game's axes and mirroring it are GR-4.3 work.
- **Not tried on Crumb.** Sleeve, poses and the rolling pin are untested.

## The branching method

- **The base must land inside the opening.** This is the first thing to fail when the palm changes: palm width works only from 0.8 to 1.2.
- **Six edits were tested one at a time,** not together.
- **The opening is a block of the hand's outlines and columns.** A thumb somewhere else may need another outline in the hand.
- **Only a tube can be the parent** so far. A branch growing from a branch is untested.
- **Smoothness at the joint:** shading is continuous. The surface itself bends slightly along edges there, which is hard to see.
- **Only two branches, well apart,** were tested.
- **Higher tiers can cross themselves** after an extreme edit. The built-in test looks at tier 0 only; the checks look at every tier.

## The measuring

- **Distances are sampled,** so the true largest can be slightly bigger.
- **Self-crossing** now covers neighbouring triangles, which GR-4.1 did not. It uses ordinary decimal arithmetic, so contacts smaller than about 0.0000001 can be missed.
- **Blender's independent test** covers triangles that share no corner. Neighbours were checked only by my own code, which finds planted examples.
- **Part names** come from GR-4.1 and are inferred, with uneven borders.
- **Outlines from the sides** use a 640 by 640 grid.
- **The size on screen,** 20 to 35 pixels, is an estimate from the camera's distance. I did not measure it in the running game.
- **Tested only** on this PC, with Node 22.14, Chrome and Blender 5.0.1.

## The refining

`fit.mjs` starts from the current numbers, so running it again will not retrace the steps. The attempts are kept as numbers in `iterations.mjs` instead.
