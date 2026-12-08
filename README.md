# AFFIE — Affirmation Rhythm Race

## Run it in the p5.js web editor
1. Paste `sketch.js` into the editor's sketch.js (replace everything).
2. Replace the editor's `index.html` with the one here (it adds ml5 for poses, p5.webserial for the Arduino, and the Fredoka font).
3. Upload the `voice` folder (66 mp3s) into the sketch: in the file list click **+ → Create folder**, name it exactly `voice`, then upload the mp3s into it. Any missing line falls back to the browser voice.
4. Press Play, allow the camera **and microphone**, click the canvas once (browsers need a click before sound), press **F** for fullscreen.
   Tip: Microsoft Edge has much better fallback voices than Chrome.

## Run it with no internet (recommended for the demo)
The p5 web editor needs the internet, so for the demo run the game from this folder on the laptop instead.
1. Once, while online: `node tools/get_pose_model.mjs` downloads the pose model into `model/movenet/` (without it, poses need the internet; the W / ↑ keys always work).
2. Start it: `node tools/serve.mjs`, then open **http://localhost:8000** in Chrome or Edge. Allow the camera and microphone (both are asked at startup).
3. `lib/` already holds p5 1.11.3, ml5 1.5.1, p5.webserial 1.1.3 and the Fredoka font, so nothing loads from the internet. The `voice/` mp3s go next to `sketch.js`.
4. Rehearse once with Wi-Fi off. The H panel shows the pose model status. Without the internet, saying the sentence is checked by loudness only.

## First-time setup at the venue (press C)
- The canvas shows two tall boards (1:2) with a black gap. Arrow keys move both boards, `-`/`=` resize, `G`/`T` shrink/grow the gap, `Z` stretches to the whole window, `X` resets.
- Drag the yellow dots onto the real stomp buttons (hold Shift to copy one board's layout to the other). Drag the cyan dot to where the road should vanish. `[` `]` change circle size.
- Floor mode (Settings or `O`) has its own saved layout: everything below the dashed line lands on the floor.
- If stomps feel late, use Settings → Timing fix.

## Controls
| | Player 1 (left) | Player 2 (right) |
|---|---|---|
| Stomp left / center / right | A S D | ← ↓ → |
| Pose / select | W | ↑ |

Arduino sends `STONE,0`..`STONE,5` (0–2 player 1, 3–5 player 2), optionally `POSE,0` / `POSE,1`.

## Hardware
- **Projector:** plug it in as a second screen, drag the browser window onto it and press **F** for fullscreen. The mouse pointer hides itself after 3 seconds. Use **C** to line the boards up with the real stones.
- **Arduino sketch:** upload `arduino/affie_stones/affie_stones.ino`. Buttons go from pins 2–7 to GND (pins 2–4 = player 1 left/center/right, 5–7 = player 2). For pressure sensors, set `USE_ANALOG` to 1 and use A0–A5.
- **Arduino (6 stones, USB-C):** the first time, press **P** (or click **Settings → Arduino**) and pick the Arduino. Settings → Arduino also shows whether it's connected and the last stone it heard. After that it connects by itself on every start, and reconnects if the cable is pulled out and plugged back in. Close the Arduino IDE's Serial Monitor first, or the game can't open the port. Use Chrome or Edge (Firefox and Safari have no Web Serial). Baud rate 9600, one line per press, for example `STONE,3`.
- **One stone at a time:** each player only ever needs one stone. If two of a player's stones are pressed within 0.12 s, only the first counts. Holding a key down also counts as one stomp.
- **Webcam:** one webcam is enough. It reads the power poses (no stones needed, just the pose). If you plug it in after the game started, it's picked up automatically. Pick cameras in **Settings → Pose cam / Mirror cam** (each press goes to the next connected camera, newly plugged-in ones included), or with **N** / **B**. **V** shows what the pose camera sees. The mirror view is not flipped; turn on **Settings → Flip mirror cam** if you want it flipped.
- **Keyboard only:** everything works without the Arduino and the webcam: A S D / ← ↓ → stomp, W / ↑ do the pose, Space skips the "say it" step.
Menu: every stomp moves down one item; hold hands-on-hips (or W / ↑, or click) to pick. Player 2 joins by stomping on the right board.

Operator keys: Esc menu · Space skip ahead · H status panel · C screen setup · M mirror camera · O floor mode · K colorblind · B/N cycle cameras · V pose camera view · P connect Arduino · F fullscreen · 2 player 2 join/leave · R reset.

## If poses don't register (press V)
V opens the pose camera view: the camera picture, each player's skeleton in their colour (grey = someone not playing), green dots = keypoints used, red = too unsure, and live bars for hips / wide / fist (green = seen now, yellow = hold progress, ★ = the pose the game wants).
- Only the upper body needs to be in view: shoulders, elbows and wrists. Hips are guessed when they're out of frame.
- Light the players from the front; a bright window behind them makes the camera lose arms.
- Put the pose camera about chest height, 2–3 m from the players, so both players' shoulders and raised hands fit in the picture.
- Two players: each must stay on their own side of the dashed line in the V view.
- The W and ↑ keys always work as a backup.

## Optional real music
The music is built in (one high-energy synth track per world, notes follow the melody). To use an mp3 instead, upload it and add it to `AUDIO_FILES.music` in sketch.js with its BPM, e.g. `space: { file: 'music/space.mp3', bpm: 128, offsetMs: 0 }`.
