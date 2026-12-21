# Beats

A small, local-first pocket studio for beats, song arrangements and sampling.

## Run

Node 24. `npm ci`, `npm run dev`. Production: `npm run build`, `npm run preview`. Serve over HTTPS for microphone capture and installation (localhost works for development).

## Quick workflow

1. Tap **Presets** to filter 12 grooves by style, preview one, add it as a pattern or section, or build an editable six-section arrangement. Include bass and matching melody, and optionally match the preset BPM.
2. In **Beat**, edit the step grid. Patterns have their own kit and sound assignments. Choose another pattern during playback to switch at the loop boundary. Duplicate a pattern, generate a drum-fill variation, expand its length (existing bars repeat), or copy/paste a bar in Edit pattern.
3. In **Sounds**, preview a loop and tap + Loop to insert it immediately. Loops follow the project BPM (pitch changes with playback rate).
4. In **Sample**, grab the live mix or import permitted audio; trim and assign chops. In Pads, play samples, edit their start/end, and repeat a chosen pad each 1, 2 or 4 bars. Optional fitting changes pitch. Record pad performances over a beat.
5. In **Song**, set section repeats, duplicate or make an independent copy, reorder, edit, preview from a section, and loop the arrangement. Save or recall named arrangements; the song builder automatically archives your previous arrangement. Saved arrangements share the patterns and samples.
6. Export stereo WAV with optional peak normalization. In Project, export a portable .beats backup.

The GitHub Pages workflow runs tests, builds and publishes on main. Enable GitHub Actions as Pages source in Settings → Pages if needed. Once deployed, visit the Pages address in iPhone Safari, tap Share → Add to Home Screen → Open as Web App → Add. Wait for Offline ready before disconnecting. Backups are essential; Safari and standalone storage may differ.

All audio stays local. The included original starter pack has three kits, twelve patterns, four pitched sounds, and three loops. See public/packs/starter-01/README.md. Keep personal recordings out of Git. Use permitted samples and clear rights before sharing music. No Spotify stream ripping or background/system audio promise.

## Current limitations

Desktop tab capture requires a shareable audio track; mobile support varies. Import previews the first 30 seconds of shorter decoded songs and offers real-time source capture for longer songs. Exports are limited to three minutes. Pad overdubs are quantized to the next step. Physical iPhone verification remains required. See docs/ for the original plan and verification results.

## Checks

`npm test`, `npm run build`, `cd public/packs/starter-01 && python verify.py`. Production CI runs both the base smoke test and preset/arrangement workflow test in a mobile-sized Chromium browser. See docs/VERIFICATION.md.
