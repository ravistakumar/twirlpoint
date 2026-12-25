---
name: twirlpoint
description: Turn any flat shape (a cat, a guitar, a country, a letter) into a printable paper spinning top with the pencil hole at its exact balance point. Use when someone asks for a spinning top, a paper toy that spins, a craft or science activity about balance and centre of gravity, or where the balance point of a shape is.
license: MIT
---

# twirlpoint

You draw the outline of a shape in a JSON recipe. The twirlpoint program finds the balance point, checks that the shape will spin on a pencil or stick, and makes a page to play with and print. Don't work out the balance point yourself.

## Steps

1. Write the recipe to a file such as `top.json`, following the guide below.
2. Run `node <twirlpoint folder>/bin/twirlpoint.mjs make top.json --picture`. The twirlpoint folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again.
4. With `--picture` it also saves a PNG of the card with the balance point marked. Look at it if you can. Fix anything that looks wrong or that people wouldn't recognise.
5. Give the user the HTML page. Tell them to print it at 100%, glue it onto cereal-box card, cut it out, and push the pencil through the cross.

## Recipe guide

twirlpoint turns a flat shape into a spinning top: people print it, glue it onto card, cut it out and push a pencil or stick through it. You draw the shape. twirlpoint finds its exact balance point, draws the hole for the stick there, and checks that it will spin. Don't work out the balance point yourself, and don't draw a hole for the stick.

THE RECIPE is one JSON object:
- "name": up to 40 characters. "line": one short funny caption, up to 120 characters.
- "outline": the edge of the shape as one closed line. Points [x, y] in order around the edge, x to the right and y DOWN, in any numbers you like (0 to 100 is handy). A smooth curve goes through all of them. Add "corner" to a point that should be sharp: [30, 4, "corner"]. 12 to 40 points are usually enough, 160 at most. Don't repeat the first point at the end. An SVG path string such as "M10 10 L50 10 C..Z" also works.
- "mirror": true, for things with two equal halves. Then "outline" is only the right half, from the top middle to the bottom middle, with x = 0 as the middle line and x never negative.
- "holes": up to 6 see-through holes, each { "at": [x, y], "r": 5 } or { "outline": [...] }. Usually none.
- "size": the longer side in millimetres, 40 to 170. 90 to 130 spins well.
- "color": the color of the card, like "#f58a42".
- "art": up to 60 colored pieces on top, painted in order and cut off at the outline. Same numbers as the outline.
- "stick": pencil, toothpick, skewer. The toothpick is a wooden cocktail stick. A pencil needs card at least 9 mm around the balance point.
- "layers": 1 to 4 glued pieces of cereal-box card, usually 2.
- "coin": only if the balance point falls off the card, as in a banana. Name a coin people have: us penny, us nickel, us dime, us quarter, euro 1 cent, euro 2 cent, euro 5 cent, euro 10 cent, uk 1p, uk 2p. twirlpoint works out where to tape it.
- Leave out "height" (millimetres from the tip to the card): twirlpoint finds the best one.

THE ART, one of: circle, oval, box, blob, line, text, rings, wheel
- { "shape": "circle", "at": [x, y], "r": 5, "color": "#..." }
- { "shape": "oval" or "box", "at": [middle x, y], "size": [width, height], "turn": degrees clockwise, "color" }
- { "shape": "blob", "points": [like an outline], "color" } for any filled shape
- { "shape": "line", "points": [at least 2, smooth like the outline], "width": 2, "color" }
- { "shape": "text", "text": "HELLO", "at": [middle x, y], "height": 8, "color" } in capital letters
- { "shape": "rings", "r": 20, "colors": [outside first] } and { "shape": "wheel", "r": 20, "inner": 0, "slices": 8, "colors": [...] } always sit around the balance point. Slices of a wheel blend when it spins: red and green look yellow, blue and yellow look grey, many colors look whitish.
- "at" can also be "balance" for something in the exact middle of the spin.

WHAT MAKES A GOOD TOP
- A shape people recognise by its edge alone, and that nobody expects to spin. Lopsided is fine and funny: that is the point.
- Chunky. Every neck, leg, tail or arm at least 6 percent of the size wide. No thin necks, no hairs, no gaps smaller than that.
- Wide rather than long. If one side is more than three times the other, it is hard to spin.
- Exaggerate. Two big eyes (a white circle and a smaller dark one) give anything a personality.
- Check that the outline goes once around the edge and never crosses itself.

## Example

```json
{
  "name": "Dizzysaurus",
  "line": "Died out because it could not walk straight.",
  "outline": [[70, 8], [84, 5], [95, 13], [94, 22], [82, 25], [80, 36], [80, 50], [78, 62], [76, 72], [77, 88, "corner"], [64, 88, "corner"], [62, 76], [48, 76], [46, 88, "corner"], [33, 88, "corner"], [32, 73], [20, 70], [3, 74, "corner"], [12, 60], [26, 50], [42, 40], [58, 40], [66, 30], [67, 17]],
  "size": 110,
  "color": "#4fb286",
  "art": [
    { "shape": "circle", "at": [40, 52], "r": 4, "color": "#2f8a64" },
    { "shape": "circle", "at": [28, 60], "r": 3, "color": "#2f8a64" },
    { "shape": "circle", "at": [80, 12], "r": 4.2, "color": "#ffffff" },
    { "shape": "circle", "at": [81.5, 12.5], "r": 1.9, "color": "#1c2b26" },
    { "shape": "line", "points": [[82, 19], [88, 20], [93, 17]], "width": 1.3, "color": "#1c2b26" }
  ]
}
```
