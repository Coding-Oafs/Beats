# Beats • Starter 01

Copy catalog.json and drums/, tones/, loops/ into public/packs/starter-01/. Resolve asset paths relative to the catalog. The optional generated preview is excluded from the runtime catalog. The preview is a listening reference; it is not the playable project. All audio is synthesized here without external samples. Include this source record with the pack. These assets were created for use, modification and distribution with Beats. No third-party license or exclusivity is asserted.

All WAVs are mono 44.1 kHz signed 16-bit PCM. Each pattern is one bar in 4/4. Steps run 0 through 15. Velocity is linear amplitude. Event asset names index assets directly. For tones, rate = 2 ** ((midi - rootMidi) / 12). Release with a short fade. Loops start at beat one and last two bars. Use exact tempo-based retrigger times to avoid drift. Lantern, Tide and Porch each pair with their namesake loop. The remaining patterns are drums only.

To rebuild the full current pack, run python generate.py from this directory with NumPy and SciPy, then python presets.py and python expand.py. This overwrites the catalog and WAVs. Run python verify.py to check. Use the shipped checksums when importing the shipped files. Regeneration can change checksums across environments.

The app catalog excludes the listening demo. Regenerating will produce a preview file under preview/ that is not required for runtime.

v0.2 expands the editable groove library to twelve original rhythms. `presets.py` maintains genre labels and six additional patterns using the same verified WAV assets. The app can layer a separate bass voice and matching melodic loops on the preset grooves.


v0.4 adds the Pulse and Noir drum kits, ten tones (FM Keys, Mellow Piano, Organ, Glass Pluck, Chime, Saw Lead, Warm Pad, String Pad, Electric Bass and Acid Bass), and eight original groove recipes with editable pitched parts. These new WAVs and catalog entries come from expand.py; existing WAVs remain unchanged. The catalog contains 47 WAVs and 20 patterns.
