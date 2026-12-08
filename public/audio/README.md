# Put your audio here

The included `phase-a.wav` and `phase-b.wav` files are original synthesized cues
for the phase pads in Relay Crossing and Signal Ascent. The synthesized
`drone-alarm.wav` cue plays when the Signal Ascent drone is released. For more sound effects,
see [challenge 11](../docs/CHALLENGES.md#challenge-11--give-it-a-voice).

Suggested files:

| Key     | File        | When                |
| ------- | ----------- | ------------------- |
| `jump`  | `jump.wav`  | player jumps        |
| `coin`  | `coin.wav`  | coin collected      |
| `stomp` | `stomp.wav` | enemy stomped       |
| `music` | `music.ogg` | looping level theme |

Load them in `src/scenes/BootScene.ts` → `PreloadScene.preload()`:

```ts
this.load.audio('jump', 'audio/jump.wav');
this.load.audio('music', 'audio/music.ogg');
```

Keep files small, and guard playback so deleting this folder never breaks the
game:

```ts
if (scene.cache.audio.exists(key)) scene.sound.play(key, { volume: 0.6 });
```

Only use audio you can license. Record the source and license in
`docs/ASSETS.md` or a `CREDITS.md`.
