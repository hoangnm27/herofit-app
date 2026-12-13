# 3D exercise clips

Renders `assets/figures3d/<exercise>.mp4` from the 2D figure keyframes in `src/ui/figure/animations.ts`.

- Body: Quaternius, Universal Base Characters (Standard, Superhero male), CC0 1.0.
  https://quaternius.itch.io/universal-base-characters - `node dl-itch.mjs ubc.zip` downloads it.
  The model is not kept in this repository.
- `scene.ts` loads the body in headless Chromium (three.js, software WebGL), turns each 2D keyframe into
  bone rotations (planted hands and feet are re-solved with the model's own limb lengths), and renders
  every frame of one loop. `render.mjs` encodes the frames with ffmpeg (H.264, 720 px wide).

Run, from this folder:

    npm install
    CHROME=<path to chrome.exe> UBC=<unzipped "Universal Base Characters[Standard]" folder> bash all.sh

Needs ffmpeg on PATH. Rendering all clips takes about half an hour on a laptop CPU.
