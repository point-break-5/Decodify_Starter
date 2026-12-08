# Decodify

A 2D platformer built with Phaser 3 and TypeScript for the **Decode December: Online Preliminary Hackathon**. Cross four levels of phase platforms, timed lasers, and a drone that hunts you, with Bit, an AI companion, at your side.

**Play online:** https://decodify-ecru.vercel.app

## Instructions for judges

1. Install **Node 22.12 or newer**, then run:

   ```bash
   npm install
   npm run dev
   ```

2. Open the printed URL and press **Enter** twice to start level 1-1.
3. To open any level at once, press **U** on Level Select, then **1** to **4**.
4. In a level, press **E** to call Bit. Press **G** on Level Select for an AI-directed level.
5. **Live AI:** use the online link. The label at the top left changes from "Mission" to "AI mission" when the model replies. The free model can be busy.
6. **Offline AI:** run locally with no setup, or disconnect the network after the online game loads. Every level still works.
7. Run `npm run check` to verify the submission.

## What we added

- **1-3 Relay Crossing.** Collect two relay cores to unlock the exit. Switch phases to reach the upper core, then cross staggered laser banks using the stone landing between them.
- **1-4 Signal Ascent.** Reach the checkpoint to trigger a drone pursuit. Choose the lower laser route or the upper phase-platform shortcut, climb past two staggered beams, and cross the roof to escape.
- **Lasers and checkpoints.** Beams switch between three seconds on and three seconds off, with flashing emitters before they activate. Pause freezes the cycle. In Signal Ascent, a fatal hit returns you to the checkpoint with one fewer life and restores the score and coins you had when you reached it.
- **Drone AI (level 1-4).** This is built-in game AI and needs no language model. The drone patrols before the alarm, chases when it sees the player, and searches near the last known location. It follows authored waypoints and reroutes when a phase or laser blocks its path.
- **Phase switches.** The matching platforms become solid until you step on the other pad. Each platform shows its letter and stays outlined when inactive. A HUD message, particles, and a two-note cue confirm the change. There are no additional keybindings.
- **Look and feel.** A low-poly meadow world drawn entirely in code, shared by the menus, level cards, and backdrops, with a toolkit robot as the hero. Distant scenery fades into the sky so the ground stays easy to read. Springs always launch fully, and restarting a level rolls back its coins and score. Screen shake and flashes respect the reduced-motion setting.
- **Bit, the AI companion (bonus track).** Bit flies beside you in every level. When you enter, a language model reads the level and how your last one went, then plans a mission, a rescue power, and the lines Bit and the Keeper say. Press **E** or click Bit for help: a shield that absorbs a hit, a slow glide, or a coin magnet. Dying twice in the same spot brings help automatically.
- **AI level director.** Press **G** on Level Select for a one-off level. The model picks the rooms, theme, name, and dialogue, and the game assembles it only from hand-built rooms.
- **What AI decides, what the game guarantees.** Replies are validated, missions are clamped to what the level contains, and powers come from a fixed list. See `src/ai/companion.ts` and `src/ai/director.ts`.
- **Offline AI behaviour.** A built-in plan is active before any request starts, so play never waits. If the model is slow, wrong, or offline, that plan, the authored dialogue, and the built-in level director stay. The HUD says "AI mission" only when a live model wrote it.
- **AI setup.** The hosted game needs none. It uses the keyless, OpenAI-compatible [Pollinations](https://pollinations.ai) model, limited to one reply per 45 seconds. Requests contain only level facts and your last result. On localhost the game makes no AI requests until you configure it. To use your own `/v1` endpoint, set `VITE_AI_BASE_URL` as described in [docs/AI.md](docs/AI.md), or set `AI_API_KEY` on Vercel, where the function in `api/` keeps it private.
- **Hero colours and sound.** Press **C** on the title screen or click the hero to change suit colour. Coins collected in a quick streak rise in pitch. **M** mutes.
- **Offline play.** All four levels work without an AI server, API key, or network access once the game is served locally.
- **Credits.** The original two levels and procedural artwork come from the Forkship Decodify starter. The added levels, phase visuals, drone, and synthesized jump, coin, stomp, hurt, win, switch, and alarm cues were created for this entry. The project uses Phaser 3, TypeScript, Vite, Vitest, and Playwright.
- **Fonts.** Fredoka and Nunito ship under the SIL Open Font License 1.1. [Fredoka license](public/fonts/fredoka-OFL.txt) · [Nunito license](public/fonts/nunito-OFL.txt)

Play from 1-1 to unlock each stage in order, or press **U** on Level Select and use **3** or **4** to open the new stages directly.

## Prerequisites and quickstart

Install **Node 22.12+ LTS** before the hackathon starts (`node -v` to verify).

```bash
npm install
npm run dev
```

On Windows PowerShell, if `npm` fails with a script execution policy error, run `npm.cmd` (or use Command Prompt or Git Bash). Open the printed URL, press Enter twice, and play.

## Keep the name

The game must remain named **Decodify** across the title screen, browser tab (`index.html`), this README heading, and `package.json`. Change the levels, hero, story, mechanics, art, and audio, but keep the name so judging compares every team against the same baseline.

## Controls

| Action                                        | Keys                                 |
| :-------------------------------------------- | :----------------------------------- |
| Move                                          | `A` / `D` or Left / Right            |
| Jump                                          | `Space`, `W`, `Z`, or Up             |
| Drop through one-way and phase platforms      | `S` or Down                          |
| Menus                                         | `W` / `S` or Up / Down, then `Enter` |
| Pause (automatic when the window loses focus) | `Esc` or `P`                         |
| Restart level                                 | `R`                                  |
| Call Bit for help                             | `E`                                  |
| AI level (Level Select)                       | `G`                                  |
| Hero colour (title screen)                    | `C`                                  |
| Mute                                          | `M`                                  |
| Unlock all levels (Level Select)              | `U`                                  |
| Tuning panel                                  | `~` (backtick)                       |
| Erase saved progress                          | `R` twice on the title screen        |

Touch devices get on-screen controls automatically. Phase changes play short cues in Relay Crossing and Signal Ascent.

## Hackathon rules and judging

- **Time and cutoff:** 5 hours. The top 50 teams qualify for the Onsite Final.
- **AI coding assistants:** Cursor, Copilot, Claude, Codex, and similar tools are allowed. Test and understand every change you submit.
- **Originality rule:** Copying tutorial examples from [docs/CHALLENGES.md](docs/CHALLENGES.md) (`Bouncer`, `Gem`, `npc.keeper`) unchanged only meets the minimum `R3`/`R4` baseline. High Creativity scores require original mechanics, enemies, level design, or visual identity.
- **Deliverables:** Your GitHub repository (or project folder), a **2 to 5 minute demo or explanatory video** showing your changes and gameplay, and a short change summary in your README (plus offline AI proof if you implement the AI track; a live URL is optional).

### Scoring rubric (100% Base + Up to 15% Bonus)

| Criterion                       |   Weight   | What judges look for                                                       |
| :------------------------------ | :--------: | :------------------------------------------------------------------------- |
| Gameplay and Fun                |    30%     | Playable, readable, fair progression, enjoyable for a first-time player    |
| Technical Execution             |    25%     | Clean data-driven code, zero console errors, passes `npm run check`        |
| Creativity and Identity         |    25%     | Original mechanics, enemies, level ideas, art, or theme                    |
| Craft and Polish                |    20%     | Controls, visual readability, juice, feedback, audio                       |
| AI Integration (Optional Bonus) | Up to +15% | Runtime AI feature (dialogue, levels, cast) with graceful offline fallback |

A strong non-AI game competes at full 100% weight. If you add AI, the game must still boot and finish with the AI gateway switched off.

## What is in the box

- **1-1 "First Steps"**, **1-2 "The Toolkit"**, **1-3 "Relay Crossing"**, and **1-4 "Signal Ascent"**, plus `_template.json` for new levels.
- **Procedural canvas art** in `src/core/textures.ts`, plus ready-to-load PNG examples in `public/assets/`.
- **Live tuning panel** (`~`) to adjust gravity, jump height, and acceleration during play.
- **Level validator** (`npm run validate`) checking ragged maps, unknown legend characters, spawns inside walls, and missing goals.
- **Unit and E2E tests** via Vitest and Playwright (`tests/`).
- **AI client** in `src/ai/client.ts` (`ask`, `askJson`, `askLines`, `25 s` timeout) wired through Vite's `/llm` dev proxy for FreeLLMAPI or any OpenAI-compatible `/v1` endpoint. Read [docs/AI.md](docs/AI.md) before using it.

## Project map

```text
src/
  main.ts                 Phaser config + scene list
  types.ts                shared, Phaser-free data types
  ai/client.ts            OpenAI-compatible client used by Bit and the AI level
  config/                 game size, depth, physics tuning, themes
  core/                   event bus, entity registry, procedural art, animations
  content/                hero spec + custom entity registrations
  data/legend.ts          map character -> tile kind rules
  entities/               Player, Enemy, Walker, Coin, Npc, Goal, MovingPlatform
  levels/                 worlds.ts + world1/*.json
  scenes/                 Boot, Title, LevelSelect, Game, HUD, Pause, Result
  systems/                input, save, run state, level builder
  ui/                     Button, TuningPanel, TouchControls
  utils/                  math, level validation
public/
  assets/                 custom character PNGs
  audio/                  optional sound files (Challenge 11)
scripts/
  validate-levels.ts      level JSON validator
  verify-submission.ts    one-command pre-submission check (npm run check)
docs/                     CHALLENGES.md, CHARACTERS.md, AI.md, EXTENDING.md, LEVEL_FORMAT.md, TUNING.md, ASSETS.md, Decodify_Problem_Statement.pdf
```

## Common tasks

| I want to...              | Do this                                                                                |
| :------------------------ | :------------------------------------------------------------------------------------- |
| Draw a character          | Put art in `public/assets/`, load in `PreloadScene`, point a texture key at it         |
| Change the hero's look    | Draw a 256x32 sheet and point `PLAYER_SPEC.texture` at it                              |
| Change how the hero moves | Subclass `Player` and return it from `createPlayer`                                    |
| Add an NPC                | Add `"type": "npc.keeper"` in level JSON, or register a type in `src/content/index.ts` |
| Add an enemy              | Copy `Walker`, change `tick()`, register in `src/content/index.ts`                     |
| Add a level               | Copy `_template.json`, import and add it in `src/levels/worlds.ts`                     |
| Change physics feel       | Press `~` and tune live, then copy values into `src/config/physics.ts`                 |
| Add sound                 | Follow [CHALLENGES.md](docs/CHALLENGES.md#challenge-11--give-it-a-voice)               |
| Add runtime AI (Bonus)    | Follow [docs/AI.md](docs/AI.md)                                                        |

## Scripts and submission check

Run `npm run check` before submitting. It verifies that the `Decodify` name is intact, checks `src/` for hardcoded API keys, and runs `validate`, `typecheck`, `test`, and `build`.

| Command             | What it does                                                                           |
| :------------------ | :------------------------------------------------------------------------------------- |
| `npm run dev`       | Start Vite dev server with hot reload                                                  |
| `npm run check`     | Run Decodify identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run build`     | Type-check and build static files into `dist/`                                         |
| `npm run preview`   | Serve the production build locally                                                     |
| `npm run typecheck` | Run `tsc --noEmit`                                                                     |
| `npm test`          | Run Vitest unit tests                                                                  |
| `npm run test:e2e`  | Run Playwright smoke test (`npx playwright install chromium` once)                     |
| `npm run validate`  | Validate every level JSON                                                              |
| `npm run format`    | Run Prettier across the project                                                        |

## Deploying (optional)

`vite.config.ts` sets `base: './'`, so `dist/` works on Vercel, Netlify, or GitHub Pages. Never commit `.env.local` or put real provider keys in `VITE_` variables.

## Note for organizers and judges

Read [docs/Decodify_Problem_Statement.pdf](docs/Decodify_Problem_Statement.pdf) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before kickoff. On Level Select, press **`U`** to unlock every level in a team's build immediately so you can reach custom levels in seconds.
