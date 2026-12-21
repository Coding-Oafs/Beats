# Beats | Agent build brief

**Goal** • Make a song from a beat and a sound you just heard, using one thumb on an iPhone. Ship a GitHub-hosted project and an installable web app. Keep personal recordings on the device.

**First assignment** • Read this brief, inspect the target GitHub repository and implement milestone 0 followed by milestone 1. Open a reviewable pull request per milestone. Use the supplied starter files. Record the commit, checks run, device evidence and remaining issues in each PR. Never mark a physical device check passed from emulation. These are proposed implementation defaults. Preserve equivalent working choices in an existing repo.

## The experience to build

Open to **Lantern**, a loaded, silent 90 BPM beat. Tap Play. The kick lands and the illuminated column moves. Tap a cell to change the groove. Tap **Sample**, choose **Last 8s** and drag across a short phrase. Tap **Chop into 4**. Four labeled pads light up. Tap Record, play the pads over the drums, then duplicate the pattern and remove the kick for a breakdown. Switch to **Song**, lay out A–A–B–A and export. The entire journey works without signing in, granting mic permission or finding an audio file.

Design targets for a first usability session with five new users, after initial loading

- Four can start playback in ten seconds and change a hit without coaching.
- Four can turn a phrase into playable pads within 30 seconds of opening Sample.
- Four can save and reopen a two-section song and find the WAV export without help. Record where each person hesitated.

## 0 · GitHub and iPhone foundation

Proposed repo **Coding-Oafs/beats**. Check owner, existing work and visibility before creation. Keep source, history, original starter sounds, issues and release notes in GitHub. Confirm publication permission before making anything public. GitHub Pages serves static content and a published site may be public even if the repo is private. Check plan eligibility. Keep recordings, local projects, secrets and personal test files out of Git. If Pages is unavailable, keep GitHub as origin and connect an approved HTTPS static host.

- Use TypeScript, Vite, React, a pinned Node LTS and a committed lockfile. No backend for v1. Use hash navigation. Set Vite base to the actual project path, e.g. /beats/. Resolve all audio, icons and worker paths against that base. Never hardcode a domain. Expected Pages address if the proposed name is used is https://coding-oafs.github.io/beats/ (example only).
- Commit this plan under docs/, link it from AGENTS.md and README.md. Keep src/audio, src/capture, src/model, src/storage, src/ui and tests separate. Store the unpacked catalog and WAVs under public/packs/starter-01/. Keep the generator, verifier and source notes with the pack or move them to tools/ and document their working directory. Do not ship the ZIP itself.
- PR workflow runs npm ci, typecheck, lint, unit tests, pack verification, production build and Playwright against the built project under its subpath. On approved main releases use GitHub Actions to upload only dist/ and deploy via the github-pages environment. Grant contents read, pages write and id-token write only as needed. Never deploy a PR. Smoke-test the published URL, manifest, WAV MIME and worker scope. Tag tested releases. Roll back by redeploying the last good build with a compatible storage reader.
- Supply a manifest with stable id, start_url and scope relative to the project root, name and short_name Beats, display standalone, dark background/theme, 192 and 512 px PNGs, separate maskable artwork and a 180 px apple-touch-icon. Use a bold mint waveform cut into a charcoal square, no tiny text. Include viewport-fit=cover and safe-area insets.
- Put **Install on iPhone** under the project menu. In Safari show Share → Add to Home Screen → Open as Web App → Add. Mention Edit Actions if missing. Hide the tip in standalone mode. Encourage installation before recording. Never assume Safari and the installed app share project storage. Offer backup and import in both.
- Register a scoped service worker over HTTPS. Cache the app shell, chunks, fonts, worker modules, catalog and complete WAVs. Use versioned caches and verify pack checksums. Display **Ready offline** only after all required resources are cached in the current installation. Retry failed downloads. Keep the previous working cache until the new one succeeds. Offer updates after save and while stopped. Never reload during recording.

**Gate** • Install from the actual HTTPS preview on a physical iPhone. Verify the icon, standalone launch without browser chrome, safe areas and correct asset paths. After initial caching, force-quit, enable airplane mode and reopen. Show a working shell and load a starter WAV. Repeat playback after milestone 1.

## 1 · Playable studio and sound repository

**Visual system** • Background #101217, panels #1B2029, text #F5F6F8, muted #B3BECC. Mint #61E5BC means active. Amber #FFC16B marks selection. Red #FF707A plus a timer means recording. Use dark ink on bright pads. Use system type at 16 px for controls and tabular digits for BPM. Separate beats with spacing. Avoid decorative meters, startup tours and nested menus.

**Phone layout** • Top row shows project title, save status and Undo. Below it place the current pattern and kit. Center the instrument. Keep Play/Stop, Record, BPM and Sample reachable above the bottom safe area. Three views share one transport — Beat, Pads, Song. Sample opens a sheet with waveform, audition, selection duration and one primary action. Close returns to the same beat position. On desktop place the library left, editor center and inspector right.

- At 390 px show eight steps per page with compact row labels and a visible 1–8 / 9–16 switch. At narrower widths use four steps when necessary. Keep targets at least 44 CSS px. Avoid automatic page jumps while editing. Show the off-page playhead in the page switch. Desktop shows all 16. Give each cell an accessible name like “Kick, step 5, on”. Support keyboard toggles, visible focus, reduced motion and alternatives to dragging.
- Start with kick, snare, closed hat and rim. Tap to toggle, drag to paint once per cell, select to adjust velocity. Include mute, solo, gain, undo/redo, pattern duplicate, 60–180 BPM and swing. Queue pattern changes on bar boundaries. Audition kit replacements before applying. Preserve notes and velocity by role.
- Load the supplied **18 drum hits, 4 pitched WAVs, 3 two-bar loops and 6 editable patterns**. Exclude the demo from sound search. Use catalog.json and README.md for exact mapping. Default Lantern plays the pattern events. Add its matching loop only when requested. Offer filters by type, kit, tempo and favorites. Preview sounds without changing the song. Play tones chromatically or constrain pads to A minor, with octave and note length controls.
- Future packs must document creator, source URL or generator, permitted redistribution of raw sounds, attribution and license evidence per asset. Prefer originals and verified CC0. A license for use in finished songs alone is insufficient for bundling raw samples.

**Audio design** • Use one Web Audio context unlocked on the first Play or pad gesture. Use Tone.js for transport if useful, passing the scheduled audio time into every trigger. Keep a single clock. Use native buffer sources with gain envelopes for hits, slices and tones. Route tracks through gain, pan and optional low-pass into a master with headroom and peak protection. Split preview and metronome off the recorded bus. UI follows audio time through animation frames. React renders must never schedule individual hits.

Use 96 ticks per quarter, 24 per sixteenth, 384 per bar. Map source step s to tick 24s. Delay odd sixteenths by 0–12 ticks for swing, once only. Apply tempo changes at the next bar. Cancel stale scheduled voices on stop or seek. Stop open hats on closed hits. For loops use rate = project BPM / source BPM and label the linked pitch change. For notes use the catalog root. Independent time stretch is a later feature.

**Gate** • All six patterns play editable events. At 120 BPM each bar lasts 2 seconds. Render 64 bars of a test impulse pattern with swing off and verify onsets within one output frame of expected positions. Test stop, restart, double taps, continuous edits and changing kits while playing. Log device latency separately from render accuracy.

## 2 · Capture a phrase while the beat keeps playing

| Source | User action | Required behavior |
| --- | --- | --- |
| Current mix | Tap Last 8s | Snapshot up to eight seconds of played audio, excluding cue sounds. Disable with a hint before first playback. |
| My song file | Pick a local track in Files, play it and tap Grab | Keep the beat running. Capture the last eight seconds of the source playhead only, or trim directly on its waveform. |
| Microphone | Tap Record mic, then Stop | Ask only on tap. Show level, timer and cancel. Default monitoring off. Suggest headphones. Stop at 30 seconds. |
| Shared tab, optional desktop | Choose Share audio and select a permitted source | Explain the screen picker first. Check for a live audio track. Discard video without storing it. End all tracks when done. Fall back to Files or mic. |

**Implementation**

1. Tap the master after processing with an AudioWorklet writing a fixed circular PCM buffer. Keep an absolute frame count. On Grab freeze the write position and swap buffers or copy in bounded chunks without blocking rendering. Test partial fill, wraparound and repeated grabs. Clear history on project switch. Retain only committed slices on disk. If worklets fail, offer offline rendering of the last programmed bars labeled as such.
2. For full songs prefer a local object URL and media element with a separate source capture bus. Use the same rolling buffer logic, resetting on seek. For short files decode complete audio and derive waveform peaks off the UI thread. Budget decoded memory as seconds × sample rate × channels × 4 bytes. Above a proposed 48 MiB decoded budget use playback and Grab instead of decoding the full song. Check duration and handle unknown metadata. Release URLs and buffers after extracting the excerpt. Test WAV and MP3 first, and M4A/AAC where supported. Explain failures without deleting edits.
3. Route the microphone stream to a separate recorder with muted output. Handle denial, disconnected inputs, silent takes and interruption. On stop, cancellation, backgrounding or failure release every media track. Preserve recoverable takes. Pause the transport on interruption and require a tap to resume. Do not promise background recording or arbitrary iPhone system capture.
4. Present draggable start/end markers plus accessible nudge controls, zoom, play selection and loop preview. Offer 1, 4, 8 or 16 equal slices with adjustable boundaries. Apply short fades of up to 5 ms, capped at half the slice. Support reverse, gain, pitch and one-shot or gated playback. Keep edits reversible. Store frame offsets against the saved excerpt at its original sample rate. Convert through seconds when playback rate or device sample rate changes.
5. Assign slices to a 4×4 pad bank in order. Confirm before replacing an occupied bank. Provide a one-bar count-in, live overdub, optional sixteenth quantization, undo last take and clear selected pad. Trigger immediately on pointer down. Quantize the recorded event only. Wrap late hits correctly into the next loop and avoid double-triggering the live note.

**Rights and privacy** • Use the prompt “Sample audio you have permission to use. Check rights before sharing.” Keep source notes with the project. Do not implement stream ripping, DRM workarounds or Spotify remix integration. Never upload audio, filenames or waveforms to analytics. An eight-second buffer is a creative choice and conveys no clearance.

**Gate** • Play Lantern under an imported original track. Grab just the track, chop into four pads, reverse pad 2 and overdub it. Verify the drums were not baked into the sample. Repeat using the mix, where drums should be present. Test a three-second source, denied permission, repeated captures and a five-minute song on an iPhone. Verify no active mic indicator after exit and no audio sent over the network.

## 3 · Finish a song and keep it safe

- **Song** uses ordered section cards, each with pattern, repeats and track mutes. Provide duplicate, rename, reorder buttons, drag and delete with undo. Patterns are 1, 2 or 4 bars. Repeated cards reference the same pattern until Make independent is selected. Use one project tempo and key. Offer an eight-bar starter arrangement with intro, main, break and return. Indicate total duration.
- **Data contract** • Project includes schemaVersion, id, title, tempo, swing, key, tracks, patterns, sections, assetRefs and revision. Events include id, trackId, startTick, durationTicks, velocity, optional midi and sliceId. Slices reference a content hash, native sample rate, startFrame inclusive, endFrame exclusive, reverse and semitones. Store immutable audio blobs separately. Pin bundled sounds by pack version and hash.
- **Save** • Use IndexedDB transactions for revisions and new assets. Save after each take and debounce ordinary edits by 500 ms. Retain the previous good revision. Show Saving, Saved on device or Save failed. On quota failure keep the working copy alive and offer immediate backup. Request persistent storage where supported. Test schema migration on a copy. Never delete an asset referenced by another project.
- **Backup** • Export a portable .beats ZIP with project.json, required audio including used bundled assets, hashes and source notes. Validate schema, filenames, unpacked size, checksums and frame ranges before importing as a new project. Reject corrupt packages without affecting existing work. Offer Save to Files and restore from Files. Explain that clearing site data or removing the app can lose local work.
- **Export** • Compile the same event list and effects graph for live and OfflineAudioContext playback. Render pattern or whole arrangement as stereo 44.1 kHz 16-bit WAV. Trim to exact bars for loop export. Offer a short optional effects tail for songs. Preflight memory, render longer arrangements in bounded sections preserving overlap and effect state, or explain the tested duration limit before starting. Offer progress, cancel, file sharing where supported and download fallback.

**Gate** • A–A–B–A with one-bar patterns at 120 BPM exports exactly 352,800 stereo frames without a tail. Compare scheduled events and audible output with playback. Restore from a backup in a fresh installation with the source file removed. All chops, notes, mix levels and section order must survive.

## 4 · Release checklist and ownership

| Agent | Owns | Depends on |
| --- | --- | --- |
| Integrator | Repo, shared schema, CI, install, caching, release | Start here. Freeze interfaces and test fixtures first. |
| Audio | Clock, sources, mixer, event compiler, render tests | Shared schema and starter catalog |
| Interface | Responsive views, accessibility, arrangement and usability sessions | Mock transport first, then real audio |
| Sampler | Worklet, file cue, microphone, waveform and pads | Audio buses and asset contract |
| Storage and QA | Revisions, backup, restore, device matrix and failure tests | Schema first, integration after capture |

Use these as sequential work packages for a single agent or separate issues for a team. Assign one owner to shared contracts. Require each PR to include a reproducible demo, automated regression tests, changed asset sizes and known limits.

- [ ] Physical iPhone Safari and Home Screen, desktop Chrome and Safari, Android Chrome where available. Record OS, browser, device, build SHA and actual results.
- [ ] Airplane mode cold launch after caching, record and save offline, force-quit, reopen, export to Files and restore. Verify both clean install and upgrade from the previous cache.
- [ ] Test Bluetooth route change, lock/unlock, interruption, rapid pad taps, low storage, offline update failure and corrupted imports. No stuck notes, lost committed takes or forced reload.
- [ ] Measure first playable time, tap-to-sound latency and glitches during a ten-minute session. Target under three seconds to playable on a warm launch, under 50 ms median wired or built-in pad latency and no audible dropouts. Report Bluetooth separately. Treat targets as unmeasured until tested.
- [ ] README includes live link, install steps, privacy limits, backup steps, licenses and a 60-second tutorial. Attach a recording made with the original pack and an exported WAV to the release.

**After v1** • Prioritize transient-aware slicing, tap tempo and pitch-preserving tempo matching based on observed friction. Defer stem separation, cloud sync, social feeds, plug-ins and subscriptions. Keep the core session usable offline.

## Research notes and primary references

- [Ableton Learning Music](https://learningmusic.ableton.com/make-beats/make-beats.html) demonstrates immediate step editing. [BandLab Sampler](https://blog.bandlab.com/introducing-bandlab-sampler/) illustrates the playable pad-bank approach. Use original visual design.
- [Apple’s iPhone install guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios), [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/) and [MDN offline caching](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching) inform the install, backup and offline checks.
- [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and [custom deployment workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) cover static hosting and deployment permissions.
- [Tone.js](https://github.com/Tonejs/Tone.js), [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet), [complete file decoding](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData) and [offline rendering](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) guide timing, capture and export.
- [Microphone permissions](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) and [display capture](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) explain why input availability must be checked at runtime.
- [Spotify Developer Policy](https://developer.spotify.com/personal/documentation/policy), [US Copyright Office sampling guide](https://www.copyright.gov/music-modernization/educational-materials/Sampling-Interpolations-Beat-Stores-and-More-An-Introduction-for-Musicians-Using-Preexisting.pdf) and [Creative Commons public domain tools](https://creativecommons.org/public-domain/) inform source restrictions and provenance review.
