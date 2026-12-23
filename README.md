# Bloody Mary

Two bottles, a glass, and a liquid you can really pour.

Bring a bottle up over the glass to tip it. Higher pours harder. Pour too much and it runs over. Pick up the glass to slosh it or empty it. Press and hold on empty air to pull the drink out with your bare hand.

`R` sets a fresh glass, `M` mutes.

## How it is made

- **`src/`** is [Blood](https://github.com/anomalyco/blood), compiled to WebAssembly.
  - `fluid.blood` is the drink: a few thousand drops, solved six times a frame.
  - `vessel.blood` is the glass and the bottles, as distances to turned outlines.
  - `bar.blood` is what your hand does to them.
  - `sound.blood` is every sound, made from nothing, on the audio thread.
- **`docs/`** is the page. `stage.js` draws everything live in WebGL2, at the screen's own resolution. There are no pictures.

## Build

```sh
blood test
./build         # src/ to docs/mary.wasm
python3 -m http.server -d docs
```

`tools/play.mjs` plays it with a real mouse and takes screenshots.

## Licence

MIT. The font is IM Fell English, under the SIL Open Font License in `docs/fonts/`.
