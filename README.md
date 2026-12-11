# flappy-bird coded by dft orhestrator

## Flappy Bird

A static HTML5 canvas game — no backend, no build step.

## Run

Open `index.html` directly in a browser, or serve the folder and visit http://localhost:8000:

```
npm start
```

or

```
python3 -m http.server 8000
```

## Controls

- **Space / Up arrow / W / Enter / click / tap** — flap
- **P or Esc** — pause
- **M** — mute
- After a game over, the same flap input restarts the game

## Features

- Physics-based flapping
- Random pipes
- Score and best score, saved in localStorage
- Medals at 10 / 20 / 30 / 40 points
- Day/night cycle every 25 points
- Sound effects via WebAudio
- Pause
- Particles and screen shake
- Responsive / touch support

## Tests

`npm test` runs the Node tests of `game-logic.js` (requires Node 18+):

```
npm test
```

## Files

- `index.html` — page shell
- `style.css` — page and canvas styling
- `game.js` — rendering, input and audio
- `game-logic.js` — pure, DOM-free game logic
- `test/logic.test.js` — logic tests
