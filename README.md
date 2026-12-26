# twirlpoint

**Draw a shape or ask any AI for one, and print it as a spinning top that balances.**

**[Open twirlpoint](https://ravistakumar.github.io/twirlpoint/)** on your phone or computer. Nothing to install, no account.

[![Someone types an idea into twirlpoint, copies it for their AI, and the AI writes a small recipe. They paste the recipe back, and a paper dinosaur spins on a pencil. Then the printed sheets slide in.](docs/film.gif)](docs/film.mp4)

<sub>22 seconds, no sound. [Sharper video](docs/film.mp4). The page is real. The chat is a mock-up, and its answer is [one of the examples](examples/dino.json).</sub>

A cat spins. So does a guitar, Italy, or a slice of pizza with a bite out of it. Every flat shape has one spot where it balances, and people are bad at guessing it. Your AI draws the shape. twirlpoint works out the spot, checks that the top should stay up, and prints it for you to cut out.

## Make one

1. [Open twirlpoint](https://ravistakumar.github.io/twirlpoint/).
2. Press **Draw yours** and draw any shape in one line. It gets a face and spins. No AI needed.
3. Or say what should spin and press **ChatGPT**, **Claude** or **Gemini**. That copies your request and opens the chat. Paste it there and send it. The answer looks like code. That is right: copy all of it, come back and press **Paste the answer**. Flick it with your finger or mouse, or guess where the pencil goes.
4. Print it, glue it onto a cereal box, cut it out and push a short pencil, a cocktail stick or a piece of skewer through the cross. The sheet has the steps.

Nobody has built the examples from paper yet, as far as we know. If you do, tell us how it went.

The whole app is one file, so you can also keep it: open [`twirlpoint.html`](twirlpoint.html) here on GitHub, press the download button, and open the saved file. It works offline.

twirlpoint itself sends nothing anywhere: the only thing that sees your idea is the chatbot you paste it into. Your wish and your last 12 tops are kept in your own browser, and one button forgets them.

![A paper cat on a pencil. Someone puts the pencil in the wrong spot and the cat falls over at once. Then the pencil moves to the balance point and the cat spins](docs/demo.gif)

## How it works

```mermaid
flowchart TD
    A[Your idea] --> B[Your AI writes<br/>a small recipe]
    B --> C[twirlpoint<br/>finds the spot where it balances]
    C -->|good| D[Print it, spin it]
    C -->|a problem| E[A message to paste<br/>back to your AI]
    E --> B
```

## Three things to try

- **Guess the spot.** Press **Guess the spot** and tap the shape. You get a score, and you can spin it with the pencil where you put it.
- **The egg.** Its yolk is red and green. Spinning mixes the two into the color you expect. Your eye does the same with the printed one, if it turns fast enough.
- **The banana.** Its balance point is so close to the edge that a stick would tear out. twirlpoint works out where to tape one coin so that the spot moves to where there is enough card.

## Let your AI agent do all of it

You need [Node.js](https://nodejs.org) 20 or newer and a copy of this repository. There is nothing else to install.

**Apps that support MCP** (Claude Desktop, Cursor and many others): add this to the app's MCP settings, with your own path.

```json
{
  "mcpServers": {
    "twirlpoint": { "command": "node", "args": ["/path/to/twirlpoint/bin/twirlpoint.mjs", "mcp"] }
  }
}
```

Then say "make a spinning top that looks like our dog". The AI gets a preview picture with the balance point marked, so it can look at its own drawing and improve it. The page lands in a `twirlpoint` folder in your home folder.

**Coding agents** (Claude Code, Codex and others that read skills): point the agent at [`skills/twirlpoint/SKILL.md`](skills/twirlpoint/SKILL.md).

**Scripts:**

```bash
node bin/twirlpoint.mjs make examples/dino.json --picture
```

It writes the page and a preview picture, and exits with 0 when the top should spin and 1 when the recipe needs changes, and says which. `--json` prints the same as data.

## What a recipe looks like

<details>
<summary>See a complete example</summary>

The AI only draws the shape, in any numbers it likes. This is a complete top:

```json
{
  "name": "A very round fish",
  "line": "It has been going in circles since Tuesday.",
  "outline": [[5, 50], [25, 24], [55, 20], [76, 40], [96, 22, "corner"], [92, 50], [96, 78, "corner"], [76, 60], [55, 80], [25, 76]],
  "size": 100,
  "color": "#ff8a5c",
  "art": [
    { "shape": "circle", "at": [24, 44], "r": 6, "color": "#ffffff" },
    { "shape": "circle", "at": [23, 44], "r": 2.5, "color": "#1c2b26" },
    { "shape": "rings", "r": 14, "colors": ["#ffd166", "#ff8a5c"] }
  ]
}
```

There are circles, ovals, boxes, free shapes, lines, letters, and rings and color wheels that sit around the balance point. The full format is in the [guide the AI reads](skills/twirlpoint/SKILL.md), and there are eight tops to start from in [`examples`](examples).

</details>

## Good to know

- **What does it check?** That the outline doesn't cross itself, that there is enough card around the stick, that no neck is so thin that it flops, and that the top stays up at a speed fingers can reach, even with the hole 1 mm off. It also picks the best height for the card on the stick. If something is wrong, the page writes a fix request for your AI.
- **Where do the numbers come from?** The balance point and the weights are exact for flat, even card. The slowest speed comes from the equations of a top with unequal sides, standing on a tip that doesn't slide. The tests compare it with a separate simulation of the full motion. Coin sizes are the official ones.
- **What is a guess?** How fast fingers can spin a top, the weight of the card and the stick, how much card a stick needs around it, and how soon the air slows the top down. We found no measurements for finger speed, so the page says "our guess". The page's timer is a simulation too.
- **What is not checked?** Bent card, too much glue, a crooked stick, a slippery or rough table, a tip that wanders, and the small tilt from a coin on one side.
- **How exact do I have to be?** Quite exact. In the simulation, all the examples still spin with the hole 2 mm off, and most fall almost at once at 4 mm. Cut on the line, and put the hole in the middle of the cross.
- **Is it safe?** Sticks and pins are sharp and coins are small. An adult should cut the stick flat at the top and make the hole, and it is not for very young children on their own.

## Licence

[MIT](LICENSE). The tops you make are yours.
