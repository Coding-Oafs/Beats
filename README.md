# Beats

A small, local-first pocket studio for beats, song arrangements and sampling.

## Run

Node 24. `npm ci`, `npm run dev`. Production: `npm run build`, `npm run preview`. Serve over HTTPS for microphone capture and installation (localhost works for development).

## v0.10 — Expressive songwriting studio
- **Song assistant → Expression** (also in Mixer): recorded tones get velocity-sensitive timbre, shaped attacks and releases, plus natural, soft-connected, detached and accented envelopes. Humanize the selected acoustic tracks' note timing and dynamics; effects are modeled on the existing acoustic recordings, not a new set of recorded articulations.
- **Song assistant → Harmony** (also in Compose): adapt pitched note rhythms to any of ten progressions or generate a new bass/chord foundation. Add a separate, chord-tone response layer; preview and keep the original pattern as a separate variation or apply with Undo. Existing drums, sampled clips and loops are untouched.
- **Song assistant → Arrangement**: add tailored drum fills, builds with instrument lifts and breakdown turnarounds before section changes, with unchanged total song duration, archived original sections and independent transition patterns. If a song has fewer than two sections, build a short arrangement first. Manual Timeline data is not changed.
- **Sample → Make a song from this sample**: analyze a local selection for approximate BPM and pitch/key, choose the groove and melodic palette, adjust root/tempo/fit, and audition an original 32-bar song with the user's recording pitch-locked in the arrangement. Choose sample-forward, fuller or drums-only accompaniment. Creates a new local project, leaving the previous one intact. No music streaming or uploads.
- **Project → Move or back up the whole studio**: studio archive v2 includes shared parts and favorites; restore supports v1 and v2. A separate, small checksummed reusable-library archive transfers note phrases and favorite built-in instruments without recordings or projects. Identical phrases are skipped and favorite IDs are merged. Capacity and validation checks protect existing content.

See [v0.10 development plan](docs/V0.10_DEVELOPMENT_PLAN.md) for testing and limitations. All features retain the existing purple/orange theme, offline PWA, one audio clock and local storage.

## v0.9 — Song Lab and reusable studio tools

- **Song Lab**: choose one of 24 genre grooves, a traditional/hybrid/electronic melodic palette, major/minor mood, energy, optional root and tempo. Compare three original, four-bar chorus previews; keep one as a separate, editable 32-bar song with intro, verse, chorus, break and outro, bass, chords, lead and independent counter-melody. The selected song is saved atomically without replacing the previous project. Ideas are rule-based composition, not Spotify-derived or AI recordings; harmonic changes and arrangements can be edited in the normal tools.
- **Mix & match parts**: searchable instrument families, preview a new layer before adding it, and favorite built-in instruments across projects. The existing sound menus and acoustic recording credits remain available.
- **Reusable parts**: a new device-wide library of up to 64 editable phrases or drum parts, available across projects with key/length matching. The original project-local saved parts remain unchanged. In v0.9 these were excluded from backups; v0.10 adds studio and standalone reusable-library exports.
- **Mixer → Quick layer mix**: volume, mute and solo for pitched layers in one view; switch to all tracks or jump into detailed track tools. No new audio assets, subscriptions, accounts or server calls. Once the offline cache is ready, all new workflows can run offline.

See [the development plan](docs/V0.9_DEVELOPMENT_PLAN.md) for priorities, implementation decisions, tests and future work.

## v0.6 — Pocket creator

- **Quick create**: generate an editable hook in Chill, Bounce or Hype mode; lock drums, bass, keys or samples; audition different seeds and keep a favorite as a new pattern. Build an archived short, verse/chorus or dance arrangement from your own beat. Smart loop matching ranks known key/scale and tempo, fits with pitch-preserving stretch and suggests transposition; unknown keys are not treated as a match. Fitted loops use a free sample pad, never overwrite existing pads.
- **334 sounds / 98 templates**: 25 drum kits, 81 pitched instruments and 103 loops. The deterministic JavaScript generator builds 270 synthesized sounds and 78 templates locally; the original 47 WAVs remain byte-identical. No external audio or account, and only required generated sounds are decoded. Expanded sounds are included in the offline service worker (about 24 MiB extra on first cache). The existing 317 synthesized sounds are unchanged. The 17 additional acoustic instruments use 58 vendored CC0 recordings; see [sample credits](assets/acoustic/CREDITS.md).
- **Sample**: zoom/pan waveform, draggable trims and slice markers, 10 ms trim nudges, editable selected chop boundary, loop seam crossfade and granular texture (draft undo retains the original). Assign a captured sample to Keys using a chosen MIDI root, then play it chromatically in Roll or Pads. A single sample is not a multisample instrument.
- **Effects / mixing**: chorus, tremolo, stepped-amplitude bit crush and modulated all-pass phaser, Dream and Retro profiles, approximate EQ response graph, automation point graph and rendered sample peak/RMS/side analysis. These are not continuous sample-accurate automation, LUFS or true-peak measurements.
- **Timeline**: add independent audio lanes (maximum 20 tracks total). **Mixer**: export all active tracks as a ZIP of WAVs, up to 64 MiB; existing master-chain isolation means these are not lossless additive stems. Up to four-minute iPhone and six-minute other-device single WAV exports, subject to available memory; still one bounded offline render, not unlimited streaming.
- **Recorded acoustic instruments and melodic layers**: real violin, viola, cello, plucked violin, upright bass, harp, clarinet, oboe, bassoon, tenor sax, flute, trumpet, horn, upright piano, marimba, nylon guitar and steel guitar. Each uses the nearest of 3–5 recorded notes with measured tuning, plus loopable sustained regions where appropriate. Menus group acoustic families separately from the synths. Six acoustic song templates demonstrate them. Add up to eight additional independent pitched tracks (within the 20-track project limit), with a generated melody, copied notes or a blank layer. Edit each in the piano roll, mix/mute/solo separately, reuse saved phrases, and export WAV, stems, MIDI and full project backups. All recorded assets are installed into the offline cache; project backups include every sample zone for referenced instruments.
- **Mix & match parts**: 24 original full-kit grooves, 36 choices per individual drum lane, 18 bass phrases, 24 melodic hooks, 12 chord rhythms and 10 chord progressions. Preview a part alone or with your mix; swap rhythms and sounds independently; try subtle or radical variations, and apply or create a new pattern. Save up to 64 reusable parts per project (included in backups), and recall them at a different key or length. Shuffle only checked components. Tempo & feel offers genre-based BPM/swing and manual controls. On New Song, presets now load complete editable arrangements of drums, bass, melody and chords. Existing projects keep their audio and notes; old prerecorded melody loops can be removed separately.
- **Project**: optional Spotify reference URL opens Spotify for listening; no access to account, Spotify audio or network dependency. Export/restore whole studio with current and saved projects plus personal samples, bounded to 80 MiB; additive import with checksums and no replacement of existing projects. Recovery checkpoints are separate. Use Files/iCloud Drive manually to move these backups. Drag across a drum row to paint or erase a group of steps with one undo.
- Remains free, static, installable and offline-capable with no backend or required Spotify subscription. All personal audio and reference links stay in local project data unless you explicitly export a file.

Still future work: true ML stem separation, cloud sync, arbitrary multi-sample mappings, certified loudness/true-peak limiting, continuous automation of sustained sound, freezing, full MIDI workflow, streaming long-form exports and physical-device performance validation.

## v0.5.1 — iPhone audio routing

On supported Safari/iPhone Home Screen web apps, Beats requests the Audio Session API's music playback type from the Play or audition gesture, so playback is intended to continue with the device in Silent Mode. Recording temporarily requests play-and-record and restores playback on stop/cancel or denial. Browsers without this optional API retain their default behavior. This does not promise playback in the background or with the screen locked. Media volume still applies.

Project → **Audio output** displays the engine state and session type, plays a test tone or a plain device audio test, and restarts audio without touching project storage. A stalled recording worklet no longer blocks music playback. The v0.5 mixer, effects and master chain are unchanged.

## v0.5 — Studio expansion

- **Timeline** is a separate, multitrack song editor. Convert Song sections into lane clips without altering them, or add pattern parts and recordings independently. Drag blocks to move and resize (quarter-beat snap), choose precise sixteenth-step positions, split, duplicate, loop source audio, change lanes, and zoom with buttons or a two-finger gesture. The timeline plays and exports using the same audio engine as Song. It supports up to 96 bars and 512 clips; export remains limited to three minutes.
- **Sample tools** estimate tempo and pitch center / major-minor key when confident; audition chops individually or loop a preview, trim silence, apply fades, normalize and reverse the selected audio, and undo the last draft edit. Save selections to My samples, or place them on the timeline. Microphone recordings made while the timeline plays remember the current step; adjust their alignment in the inspector.
- **Sounds → My samples** is a browser-local reusable library with search, tags, favorites, preview and independent copies in projects. Assign saved samples to drum lanes, then save and recall named custom kits within a project. Project backups include their copies, not the entire personal library.
- **Live** launches patterns at loop boundaries, enlarges pad access, and offers sixteenth/eighth/quarter grid overdub recording. **Compose** adds chord progressions, arpeggios, higher counter-melodies, bounded timing/velocity humanization, and editable two-oscillator instrument presets with filter, ADSR, detune, layer waveform and vibrato. The Roll and Keys can play saved synths.
- Import Standard MIDI type 0/1 notes as a new up-to-four-bar pattern, and export pitched Keys/Bass notes and tempo for a pattern, Song or Timeline. This is not a general-purpose MIDI project importer: channel 2 maps to bass, other pitched channels to keys, drums and MIDI control changes are omitted.
- **Mixer** adds three-band EQ, per-voice compression, kick-triggered ducking, stereo peak meters, clean/warm/loud mastering and interpolated automation points for volume, pan, low-pass, reverb and delay. Automation is evaluated at scheduled note onsets rather than sample-accurate continuous automation of sustained notes. Effects and master chain are shared by live and offline rendering.
- **Project** adds a quick-start guide and recovery checkpoints: up to three local snapshots spaced five minutes apart for projects under 24 MiB of decoded PCM, manual checkpoints, side-by-side metadata comparison and reopening a recovered version as a separate project.

Experimental stereo center/side extraction is available on stereo samples. It is **not** AI-based vocal/drum/bass/instrument isolation. True local stem separation requires separate model/license, memory, speed and physical iPhone testing before inclusion. No recordings are sent to a server.

## v0.4 — Creative studio

- **Sample → Detect transients** locates attacks in the selected range, displays slice boundaries, and assigns up to 16 playable chops. Set sensitivity and maximum slices; use equal slices for smooth sustained sounds. Trim individual samples in Pads.
- **Pads → Fit to repeat interval → Pitch lock** fits an imported or recorded sample to 1, 2 or 4 bars without linking tempo to pitch. Vinyl mode retains the old speed-and-pitch behavior. Pitch-locked fits are prepared on a background worker before playback/export, with a supported duration ratio of 0.25–4× and a maximum fitted duration of 16 seconds. Extreme stretches and complex material may produce artifacts.
- **Roll** is a polyphonic piano roll for keys and bass. Tap empty cells to add notes; drag notes to move them, drag their right edge to resize, or use the precise inspector. Change octave, bar, instrument, velocity, length, and pitch, with the project scale highlighted. Notes snap to the sixteenth-note grid.
- **Mixer → FX** offers per-track reverb, tempo-synced delay, distortion and high-pass filtering. Try Space, Echo, Grit, and Dry presets. Live, track and full-song WAV rendering use the same effects; optionally include a 2.5-second effects tail in the song export.
- The original library now includes 47 WAV files, five drum kits, fourteen pitched instruments, three melodic loops, and twenty editable groove/song templates. New styles span Afrobeats, trip-hop, synthwave, reggaeton, dubstep, disco, ambient and Jersey club.

## v0.3 — Project library and composition

- **Project → New song** creates a blank studio or starts from a beat preset, automatically saving the current song separately. Duplicate the current project to try a different version, reopen a saved song, or explicitly delete a saved project. Restore a backup as a new project. The library and sample audio are local to this browser installation; they do not sync across devices. Each project backup covers that project only.
- **Compose** selects a musical root and scale (natural minor, major, minor pentatonic). Generate editable keys and bass phrases in three rhythms, or create a separate pattern variation. Existing drums and samples remain intact. Note labels appear in the step grid; select a melodic track to change individual pitches and velocities for the selected bar. The key guides newly written notes and the playable pads, not existing notes or recorded loops.
- Select a drum track to fill a bar or whole pattern with quarter, eighth, sixteenth, offbeat, backbeat or syncopated notes with accents. Undo any replacement. Use **Tap BPM** to set tempo by tapping several beats.
- **Mixer** offers Balanced, Punchy drums, Warm & mellow, and Wide stereo settings; each is editable and undoable. Export a single track as a stereo WAV from the pattern or song mixer. The isolated track still goes through the master compressor, so these WAVs are not guaranteed to sum identically to the master mix.
- Imported audio has a seek slider and ±10-second controls; play the chosen passage, then Grab source. Source recording keeps the existing rolling eight-second limit.
- Existing projects open with the original A minor default and retain their notes and samples. Switching songs commits the current edit before changing projects.

## Quick workflow

1. Tap **Presets** to filter 98 templates by style, preview one, add it as a pattern or section, or build an editable six-section arrangement. Include bass, melody and chords; templates use their own BPM and swing by default, or turn off Match preset tempo to keep the project tempo.
2. In **Beat**, edit the step grid. Patterns have their own kit and sound assignments. Choose another pattern during playback to switch at the loop boundary. Duplicate a pattern, generate a drum-fill variation, expand its length (existing bars repeat), or copy/paste a bar in Edit pattern.
3. In **Sounds**, preview a loop and tap + Loop to insert it immediately. Loops follow the project BPM (pitch changes with playback rate).
4. In **Sample**, grab the live mix or import permitted audio; trim and assign chops. In Pads, play samples, edit their start/end, and repeat a chosen pad each 1, 2 or 4 bars. Choose Pitch lock or Vinyl fitting. Record pad performances over a beat.
5. In **Song**, set section repeats, duplicate or make an independent copy, reorder, edit, preview from a section, and loop the arrangement. Save or recall named arrangements; the song builder automatically archives your previous arrangement. Saved arrangements share the patterns and samples.
6. Export stereo WAV with optional peak normalization. In Project, export a portable .beats backup.

The GitHub Pages workflow runs tests, builds and publishes on main. Enable GitHub Actions as Pages source in Settings → Pages if needed. Once deployed, visit the Pages address in iPhone Safari, tap Share → Add to Home Screen → Open as Web App → Add. Wait for Offline ready before disconnecting. Backups are essential; Safari and standalone storage may differ.

All audio stays local. The included original starter pack has five kits, twenty patterns, fourteen pitched sounds, and three loops. See public/packs/starter-01/README.md. Keep personal recordings out of Git. Use permitted samples and clear rights before sharing music. No Spotify stream ripping or background/system audio promise.

## Current limitations

Desktop tab capture requires a shareable audio track; mobile support varies. Import previews the first 30 seconds of shorter decoded songs and offers real-time source capture for longer songs. Exports have bounded memory and duration limits noted above. Pad overdubs are quantized to the next step. Physical iPhone verification remains required. See docs/ for the original plan and verification results.

## Checks

`npm test`, `npm run build`, `cd public/packs/starter-01 && python verify.py`. Production CI runs the base smoke, preset/arrangement, local project/composition, creative studio, and studio expansion, quick creation and individual part-library workflow tests in a mobile-sized Chromium browser. See docs/VERIFICATION.md.

Quick create offers an audible matched-loop preview before adding. The piano roll also supports group selection, transposition, copy/paste and delete. On supporting devices, Project → Share last WAV opens the native share sheet for files up to 24 MiB; use the ordinary download for larger files. Metro click and one-bar record count-in use the same audio clock and cue output (not the mix recording bus); count-in is opt-in. Unused decoded expansion sounds are evicted past a small cache budget.
