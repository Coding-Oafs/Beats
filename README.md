# Beats

A small, local-first pocket studio for beats, song arrangements and sampling.

## Run

Node 24. `npm ci`, `npm run dev`. Production: `npm run build`, `npm run preview`. Serve over HTTPS for microphone capture and installation (localhost works for development).

Play Lantern, toggle hits, audition or replace sounds, and duplicate a pattern. In Sample, capture the mix or import audio you may use. Trim and assign chops, then play and record them over the beat. Arrange patterns in Song and export WAV. Use Project to save a portable .beats backup.

The GitHub Pages workflow runs tests, builds and publishes on main. Enable GitHub Actions as Pages source in Settings → Pages if needed. Once deployed, visit the Pages address in iPhone Safari, tap Share → Add to Home Screen → Open as Web App → Add. Wait for Offline ready before disconnecting. Backups are essential; Safari and standalone storage may differ.

All audio stays local. The included original starter pack has three kits, six patterns, four pitched sounds, and three loops. See public/packs/starter-01/README.md. Keep personal recordings out of Git. Use permitted samples and clear rights before sharing music. No Spotify stream ripping or background/system audio promise.

## Current limitations

Desktop tab capture requires a shareable audio track; mobile support varies. Import previews the first 30 seconds of shorter decoded songs and offers real-time source capture for longer songs. Exports are limited to three minutes. Pattern changes stop transport. Pad overdubs are quantized to the next step. Physical iPhone verification remains required. See docs/ for the original plan and verification results.

## Checks

`npm test`, `npm run build`, `cd public/packs/starter-01 && python verify.py`. E2E smoke instructions in tests/.
