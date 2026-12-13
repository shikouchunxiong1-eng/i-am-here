# THE NEXT WORD / 下一句话

An interactive internet art project exploring the delegation of decisions, speech and identity to AI. Read in English or Chinese, turn through the book and follow links to source material.

The site is static. Open `index.html`, or serve this directory with any static web server.

## Current winter study-room edition

The shelves are divided into five stage regions. Opening any book draws ten sourced prompts from that region’s curated stage pool. Completing a book from the fifth stage triggers the fictional takeover and rewind. All 107 WildChat prompts and three publication excerpts were checked against their sources on 9 December 2026. The question title opens the original record; translated text and article excerpts are marked. See [SOURCE-AUDIT.md](SOURCE-AUDIT.md) and [verified-selection.csv](verified-selection.csv) for the full scope, verification method, translations and limitations.

The second-pass voice, chapter notes and fictional profile are authored elements of the artwork, not source quotations. The preserved `v1.html` and `v1/` are historical versions with earlier material, and should not be represented as source-verified. They have been left intact.

The project incorporates selected conversations from [WildChat-1M](https://huggingface.co/datasets/allenai/WildChat-1M), published by Ai2 under [ODC Attribution 1.0](https://opendatacommons.org/licenses/by/1-0/). The older exploratory CSV files document experiments with the [SearchEnginesBookmarklet](https://medialab.github.io/SearchEnginesBookmarklet/), [Search Image Tagger](https://internetpoetics.neocities.org/search-image-tagger/) and [CSV Text Explorer](https://internetpoetics.neocities.org/csv-text-explorer/).

Project concept and direction by the student; coding and editing assistance from Gemini and OpenAI Codex.

## Experimental loop edition

Open [the loop edition](https://shikouchunxiong1-eng.github.io/i-am-here/cycle/) to try a separate reading path. The original site at the root keeps its single awakening. The Git tag `before-library-cycle` preserves the full pre-experiment revision.

In the experiment, return five distinct books in any order, or finish one Identity volume. The lamps record each return. The fictional voice recomposes up to three memories from pages actually opened. The echoes in `cycle/memory.js` are original writing keyed to the source rows, separate from both the quoted prompts and the existing fictional replies. Opening a rack for a previously visited stage brings back one of those prompts. Returning all five different archives restores the room and clears the reading trail. The trail exists in this tab's memory only. Reloading starts a fresh visit.

Run `node --test tests/library-cycle.cjs` to check prompt coverage, the reading trail, and the return rules.

The loop edition also remembers small gestures. Tap the tabby, then touch the porcelain cat on the server console. When the study returns, the tabby keeps the machine’s blue eyes and the last two notes of its call. An automatic feeder repeats the last feeding position once, using a spot near the centre if you never fed the fish. A blue ribbon marks the volume corresponding to the last archive you returned. You can ignore it or choose another book. The feeding position and stage stay in this tab only until you reload.

Music starts automatically in the loop edition, or on the first interaction if the browser requires one. The gramophone, the new stereo and the pause button share a single playback setting throughout the visit. The room shifts from the opening chords to “I Am a Robot” and returns with “A Light Left On”. The stereo’s five bars respond to the music and stay still when reduced motion is enabled. See [audio credits](assets/audio/CREDITS.md).

### Page turns

The loop edition folds one printed side over the other along a moving diagonal. A single page is visible on narrow screens. Readers who prefer reduced motion get direct page changes. To check alignment, links, resizing and the final page with Playwright and Chromium installed, serve this directory on port 8000 and run `node tests/folio-turn.cjs`. Set `CHROMIUM_PATH` for a system browser or `BASE` for a different cycle URL.
