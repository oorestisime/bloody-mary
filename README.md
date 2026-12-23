# Bloody Mary

It is 3am and the bar is empty, but the mirror is not.

She orders. You pour. She only moves when you look away from the mirror, and you cannot pour well without looking away from the mirror. Serve five drinks and it is dawn.

The drink is a Death in the Afternoon: absinthe, then champagne. The cloud that forms where they meet is simulated, the pictures are path-traced, and all of the sound is synthesised.

## Play

Move to the top of the screen to look up at the mirror, and down to look at the bar. Hold a bottle to pour. Touch the glass to serve it.

| | Keys |
|---|---|
| Look up | hold `Space` or `W` |
| Pour absinthe, champagne | hold `A`, `D` |
| Serve | `Enter` |
| Mute | `M` |

You can pour while looking up. The note of the pour rises as the glass fills, so you can do it by ear.

## How it is made

- **`src/`** is the game, in [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly.
  - `drink.blood` is the fluid: a grid solver for the flow, with absinthe and cloud carried through it at twice the resolution.
  - `night.blood` is the rules, and how she moves.
  - `sound.blood` is every sound. It runs in its own copy of the module on the audio thread.
- **`art/`** is the bar, modelled in code and rendered in headless Blender with Baku. The drink is rendered at twelve fill levels in four states: absinthe, champagne, clouded, foam.
- **`docs/`** is the page. Its shader uses the simulation to choose, pixel by pixel, which of those renders you see through the glass.

## Build

```sh
blood test      # the rules and the fluid
./build         # src/ to docs/mary.wasm
art/all         # every render, about 40 minutes on 16 threads
art/pack        # renders to docs/art
python3 -m http.server -d docs
```

`tools/play.mjs` plays a night in a real browser and photographs it.

## Licence

MIT. The fonts are Reenie Beanie and IM Fell English, under the SIL Open Font License in `docs/fonts/`.
