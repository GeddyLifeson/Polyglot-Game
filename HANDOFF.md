# Polyglot Voyager — handoff

Written 2026-09-11 so nothing is lost when a session compacts. Read this before touching anything.
README.md explains the game and the build; CLAUDE.md has the after-change checklist. This file is the
state of the work and what happens next.

## What the project is

A single-file browser game, `index.html`, plus an `audio/` folder of Opus clips. Sci-fi roguelite framing
over a 5,005-word A1→C2 vocabulary ladder in twenty-one languages. Repo: `GeddyLifeson/Polyglot-Game`, default
branch `main`, published by GitHub Pages from `main` at https://geddylifeson.github.io/Polyglot-Game/.
Every merge to `main` goes live in about a minute. Local clone: `C:\Users\imarl\polyglot_game`.

Owner's priorities, in their words: it has to stay a game from beginning to end (things to buy all the
way through C2), pronunciations must be as natural as possible, and the whole thing lives on GitHub.

## Where things are

| Area | Location | Notes |
|---|---|---|
| Game | `index.html` | generated content sits between the GENERATED CONTENT markers; never hand-edit inside them |
| Vocabulary, six core languages | `content/vocab_*.py`, `content/*.py` skill modules | rows `(en, emoji, topic, es, fr, it, pt, ja, zh, pinyin[, fact])` |
| Fourteen added languages | `content/xlate_<lang>_<band>.py` | `WORDS` dict id → (text, reading); `_skills` files carry `SENTENCES` and `DIALOGUES` |
| Build | `build.py` | merges everything, validates, emits `LANG_META`, splices into index.html |
| Recordings | `audio/<TIER>/<id>_<lang>.ogg`, `audio/manifest.json` | keys `<id>:<lang>`; `TILES` band holds sentence tiles and nuance options keyed `x-<fnv1a>:<lang>` |
| Recorder | `tools/gen_audio.py` | backends: `onnx` (Kokoro, GPU by default), `azure`, `chatterbox`, `torch` |
| Merge staged audio | `tools/merge_audio.py <staging dirs>` | never overwrites an existing clip |
| QA | `tools/mkqa.py` then `qa/*.js` | six Playwright suites; run against a live server with `QA_URL=http://localhost:8765` |
| Localization sources | `tools/l10n_prep.py` → `l10n_in/` (git-ignored, regenerate after build) | coach, notes, idiom meanings, nuance situations, dialogue scenes, story questions, folk tales' English side |
| Localization output | `l10n_out/<lang>_<chunk>.json` → `l10n/<lang>.json` (build.py) | chunks: notes, questions, folk_1..3; validate with `tools/l10n_check.py <lang> <chunk>` |
| Local translator | `tools/l10n_ollama.py <lang> <chunk>` | Ollama-driven, resumable, same files + validator; lower quality than the agent pass, GPU-hungry |
| Env, Kokoro CPU | `.venv312` | Python 3.12, misaki refuses 3.13, pyopenjtalk-plus instead of pyopenjtalk |
| Env, Kokoro GPU | `.venv312gpu` | onnxruntime-gpu 1.29 = CUDA 13 wheels; the plain `onnxruntime` package must not be installed alongside |
| Env, Chatterbox | `.venv311cbx` | Python 3.11, torch 2.6 cu124, chatterbox-tts from GitHub master (V3), Russian stresser from GitHub |
| Model files | `models/` (git-ignored) | Kokoro ONNX pair; `models/chatterbox/` six files; `models/local_roots.pem` |
| Node | `C:\Users\imarl\tools\node-v22.23.2-win-x64` | not on PATH by default |
| Dev server | launch config `voyager` in `C:\.claude\launch.json`, port 8765 | `python -m http.server 8765 --directory <repo>` |

## Language codes

es fr it pt ja zh (core, Kokoro-recorded) · de nl sv pl ru el la tr ar hi ko yue vi ind · gr (Diaithìris, the Gaelic of
Diaithìr; words from the Diaithìris dictionary via `tools/import_diaithiris.py`, reading line = IPA, OmniVoice Irish voice, one cloned speaker).
Indonesian is `ind`, never `id` (`id` collides with the item id field). Languages with a reading line:
zh (pinyin), ru, el, ar, hi, ko, yue (Jyutping). Japanese carries furigana `{漢字|かな}` in the text itself.

## Game systems added in September 2026 (all live on main)

- Relay-scoped answer options; a runtime guard so two options never show the same visible text.
- Interference (nine stackable handicaps → Noise Level; +12% credits, +8% XP per point). Replaces Ascension.
- Dark Matter (C1 = 2, C2 = 3 per clear, Noise 3+ pays noise/2, first clear ×2, perfect +1; storms and Deep Space floors pay it).
- Engineering Bay: 68 upgrades, prices ×1.015 per fitted upgrade × (1 + 0.3 per extra language on the voyage).
- Deep Space Refit: 5 uncapped Reactor Tuning tracks (×1.25 per level) and 13 Resonance modules behind Clearance deeds.
- Warp Jump (prestige): cores = floor(sqrt(lifetime XP / 100)) + floor(lifetime Dark Matter / 25); +3% credits, +3% data, +2% XP per core; Warp Drive spends cores on 12 permanent upgrades without reducing the bonus.
- Journey screen: pick languages on first launch, change any time; sectors count only chosen languages; a language appears in a tier only when its translations are complete.
- Wipe-save control, in-game 🚩 pronunciation flag (Mission Log lists flags; `gen_audio.py --only` re-records those keys).
- All constants live in one block near `SHOP_UPGRADES` in index.html; README section 3b documents them.

## Audio: DONE (2026-09-12 09:50) — see the sweep section below for the DRILLS and STORIES bands added later that day

Every language is recorded and merged: 116,640 clips in `audio/manifest.json` (110,691 on 2026-09-12; the gr
voice, the DRILLS band and the STORIES band came later), 22 voices (the twenty-one languages plus English as a
target, `eng`), each 5,240 to 5,367 clips covering A1 to C2 plus the TILES band.

| Engine | Languages |
|---|---|
| Kokoro-82M (ONNX) | es fr it pt ja zh (the original six) |
| Chatterbox Multilingual V3 | de ru nl tr sv ar pl hi el ko la (Italian model) ind (Malay model) |
| Microsoft Edge neural (edge-tts, keyless) | yue vi eng |
| OmniVoice Irish voice (`--backend omnivoice --omni-steps 16`, graves read as acutes; clones `tools/voices/omni_gr_man.wav`) | gr (Diaithìris) |

Staging folders `staging_cbx_<lang>/` and `staging_edge_<lang>/` and the `gen_*.log` files can be deleted;
everything is in `audio/`. Every LANG_META audio flag in build.py is True (plus `LANG_META.eng.audio` in
index.html). The Chatterbox and Edge recorders and chain scripts stay in the repo for re-records
(`gen_audio.py --only <keys>` with the 🚩 flag list from the Mission Log).

Story paragraphs have a STORIES band in gen_audio.py (keyed `x-<hash>:<lang>` by tileClipKey, files in
`audio/STORIES/`, long paragraphs recorded sentence by sentence and joined). Recorded for gr (2026-09-25: the six
crew stories, the six folk tales fk-gr-01..06 and the Voices sample) and for es fr it pt ja zh (2026-09-14 with
Kokoro: the 84 paragraphs each language shows plus its Voices sample; the six were first keyed `<story>-p<n>` and
were renamed to the hash keys in the 2026-09-29 merge). Diaithìris never falls back to a device voice (no device
has one): an unrecorded gr line stays silent with one toast. Not yet recorded: the fourteen Chatterbox/Edge
languages' story paragraphs and DRILLS items, every language's nuance items, and any new English strings are
spoken by the device voice. Recording them is a per-language rerun
of the same commands (gen_audio only records missing keys), e.g. `gen_audio.py STORIES --langs de --backend chatterbox`.

## What happens when a language finishes (repeat per language)

```
grep -c '^FAIL' gen_cbx_<lang>.log                         # expect 0
.venv312/python.exe tools/merge_audio.py staging_cbx_<lang>
# flip the language's last flag in build.py LANG_META from False to True (audio recorded), then:
.venv312/python.exe build.py && .venv312/python.exe tools/mkqa.py
git add audio/ build.py index.html && git commit && git push origin main     # unset GITHUB_TOKEN GH_TOKEN first
```
`git add` of thousands of files can hit antivirus locks; retry the add in a loop. For the six core
languages (chain D) the merge must *replace* Kokoro clips: delete `audio/<TIER>/*_<lang>.ogg` for that
language and its keys from the manifest before merging, or add a `--replace` flag to merge_audio.py.

## Next steps, in order

1. (done) All twenty languages recorded and merged; see "Audio: DONE".
2. Chain D (re-recording the six Kokoro languages) was dropped to save ~14 h. Re-queue with
   `bash run_cbx_queue.sh A D es fr it pt ja zh` only if the owner asks for it.
3. (done) Cantonese, Vietnamese and English recorded with Edge voices.
4. (done 2026-09-12) Six QA suites pass on the final build; README and memory updated.
5. Owner's call: re-enable the `panscriptum-maintenance` scheduled task (disabled 2026-09-11 23:05 at the
   owner's request) and relaunch the Panscriptum loops. Ollama is already back on the GPU tray app.
6. Owner's open wishes not yet started: none recorded beyond the above. Pronunciation complaints should
   now come through the 🚩 flag list; re-record flagged keys with `--only`.

## Things stopped for the GPU, and how to restore them

- **Ollama** was updated to 0.34.0 on 2026-09-11 12:00 (owner: "update ollama and run it") and is back to the
  normal tray app (`ollama app.exe`, GPU-capable). Idle it holds no VRAM; a loaded model will slow the
  Chatterbox recorders (~6 clips/min instead of ~30). The old CPU-only shell trick (CUDA_VISIBLE_DEVICES=-1
  GGML_VK_VISIBLE_DEVICES=-1 OLLAMA_KEEP_ALIVE=5m ollama serve) is available if that becomes a problem.
- **Panscriptum library kit** background loops (`overnight.py`, `read.py`, `foreman.py`, `overwatch.py`,
  `pipeline.py`, `autostart.py --watch`, `drill.py`, `health.py`, ...) were stopped because they pinned
  qwen3:8b on the card with keep-alive forever. The owner said not to touch Panscriptum until recording is
  done. Notes are in `C:\Users\imarl\panscriptum-library-kit\HANDOFF.md`. The Panscriptum maintenance
  Claude session relaunches them; it must be paused or it will keep doing so.
- A Startup-folder `Panscriptum.vbs` autostarts the loops at login.
- 2026-09-11 22:18: something began POSTing /api/generate to Ollama every ~10 min with keep_alive=forever
  (qwen3:8b, 6.4 GB, 43%/57% CPU/GPU split); both Chatterbox recorders collapsed to 10-190 s/step. Fixed with
  `ollama stop qwen3:8b` and by stopping the Panscriptum `autostart.py --watch` process. That was NOT the caller: the
  requests come from the Panscriptum maintenance Claude session itself (bash running `src/drill.py` then
  `src/verify_math.py`, "drill run 56"), which loads qwen3:8b with keep_alive=forever. Owner notified 22:55;
  only they can pause that session. If it recurs: `ollama ps`, `ollama stop <model>`, then find the caller in
  `%LOCALAPPDATA%\Ollama\server.log`.

## 2026-09-12 sweep (cloud session): bugs fixed, performance, new audio bands

Verified by `qa/qa_fixes.js` (part of `npm run qa`) plus the six existing suites.

Fixed in index.html:
- HIGH: clips for three-letter language codes (eng, ind, yue — 15,816 clips) never played: `clipSrc` only rewrote
  two-letter suffixes into the file name, and because it returned a (404) path the device voice was suppressed too.
- HIGH: Skip and Answer (or two Transmit taps in the tile builder) could both fire in one round: double advance,
  double scoring, and `onDungeonCleared` paid a clear twice. Rounds now carry `resolved`, one `st.advanceTimer`
  is pending at a time, and a clear settles once (`st.settled`).
- MEDIUM: Noise XP bonus was never credited (addXp read `st.runActive` after it was cleared) while the Complete screen
  showed it; both now use the amount actually credited (`st.lastXpGain`).
- MEDIUM: Warp Jump dropped native language, streak, SRS schedule, flags and tutorial state; kept now.
- MEDIUM: the Flight Plan "+1 core" milestone was an advance on the next jump; `save.warp.granted` makes it a grant.
- MEDIUM: Voices panel: eng/ind/yue/la matched no browser voice ("no native voice installed", wrong-voice toast); voices
  are now matched through LANG_META speech tags. "Test" and voice previews work for every language (`voiceSample`).
- MEDIUM: Crosstalk rounds played the correct option's clip; Open Channel drew grammar/idiom/nuance from all 20
  languages regardless of the journey; typed story modes could skip a paragraph on a double tap; anomaly choices that
  cost a cell left the lives HUD stale; `st.flareRun` never reset.
- LOW: speed bonus measured against the base time not the real timer; CJK sentence reveals space-joined (yue too);
  chain text hard-coded "Resonance: +2"; drill relays promised a chain weld; keyboard shortcuts fired with Ctrl/Cmd
  or while typing in an input; a null round paid a clear; "Clear flags" button was dead; shadowing could leak a
  microphone stream.
- Performance: `wordsMax` and `vocabForTier` cached (constant per journey / tier), Lexicon search debounced (80 ms),
  Google Fonts stylesheet no longer render-blocking, and `audio/manifest.json` is now the compact v2 format
  (`tools/manifestlib.py`: 5.2 MB -> 191 KB, per-id language bitmasks, a `dir` map for ids whose folder is not
  derivable from the id such as the STORIES hashes; the loader reads v1 and v2).

Tooling: `gen_audio.py --only` no longer deletes manifest keys it does not re-record; manifest writes are atomic
(temp file + rename); a band whose every clip failed is not listed as recorded; `merge_audio.py` uses manifestlib,
rewrites the manifest in v2 when run with no sources, and has `--replace`; `mkqa.py`/`embed_audio.py` resolve
index.html from the repo root; build.py prints l10n warnings and drops empty l10n strings.

New audio bands (recorded in the cloud for es fr it pt ja zh with the ONNX backend, which now splits long
paragraphs into sentence-sized chunks with a language-aware limit):
- DRILLS: grammar sentences with the gap filled (key `g-…:<lang>`, spoken after answering; the round is silent
  before, so the clip cannot leak the answer) and idiom phrases (`i-…:<lang>`).
- STORIES: every Library paragraph and the Voices-panel sample, keyed `x-<hash>:<lang>` by `tileClipKey` like the
  tiles (read mode 🔊 and the Dictate/Interpret players); the manifest's dir map points these ids at `audio/STORIES/`.
The fourteen Chatterbox/Edge languages still use the device voice for these two bands. To record them on the PC:
`python tools/gen_audio.py DRILLS STORIES --langs de,nl,sv,pl,ru,el,la,tr,ar,hi,ko,ind --backend chatterbox --out staging_cbx_drills`
and `--langs yue,vi,eng --backend edge --out staging_edge_drills`, then `python tools/merge_audio.py <dirs>`.
(Check that the Chatterbox/Edge paths cope with 500-character paragraphs; the ONNX path chunks, they may need the same.)

## 2026-09-14: crews (owner's request)

Languages are added and advance in pairs. `journeyPairs()` / `pairsFor(langs, savedPairs)` derive the crews
(`save.journey.pairs`, migrated from `langs` on load); `pairFrontier(pair)` = min cleared-tier count of the two;
`langTierUnlocked(tierIdx, lang)`, `openChannelLangs()`, `tierLangs(endless)` and `isHubUnlocked` are per crew;
`frontierHubIdx()` is the furthest crew. `storyOpen` uses the language's own crew frontier. The Journey screen orders
languages by `LANG_META.speakers` (build.py `SPEAKERS`), shows "Crew N" on picked cards and refuses an odd pick.
Placement warns when the placed language will wait for its crewmate. Tests: `qa/qa_pairs.js` (in `npm run qa`).
README section 3e documents the rules. Diaithìris (constructed, 0 speakers) sorts last with Latin.
**Superseded 2026-09-29, see below: crews were dropped again.**

## 2026-09-29: PR #7 merged with main (crews + sweep meet Diaithìris, interface l10n and pronunciation)

Main had moved on (gr, the ui pool, the PRON engine, OmniVoice) while the crews branch waited. The merge keeps
both: crews and the sweep fixes with main's `_t()` strings around them; story clips keyed by text hash the way
main does it (the six Kokoro languages' 504 paragraph clips were renamed, none of the texts had changed, and the
six Voices samples were recorded); the manifest rebuilt from the clips on disk into v2 (116,640 keys, one per
.ogg, checked both ways); `npm run qa` now runs ten suites (main's qa_pron and qa_ui_l10n added). New crew
strings are wrapped in `_t()` but not yet translated (they show in English until `l10n_prep.py` runs and the
`ui` chunks are translated).

## 2026-09-29: crews dropped, plain per-language gating (owner's request)

The owner asked to lose the "advance in pairs" rule. Each language now climbs alone: `langTiersCleared(lang)` is
its frontier, `langTierUnlocked(tierIdx, lang)` = tierIdx ≤ that frontier (Open Channel once all six are cleared),
`frontierHubIdx()` is the furthest language, `storyOpen` uses the language's own frontier. `pairsFor`,
`journeyPairs`, `pairOf`, `pairPartner`, `pairFrontier` and `save.journey.pairs` are gone (an old save's `pairs`
key is deleted on load). The Journey screen keeps the most-spoken-first order, accepts any count ≥ 1 and no longer
shows crew tags; the sector screen marks a language still behind as 🔒 "Clear <tier> in <language> first".
`qa/qa_pairs.js` became `qa/qa_ladder.js` (order, per-language unlock, hub tile lock text, placement, Open Channel
per language, Journey with an odd count). The crew `_t()` strings were removed before they were ever translated;
the replacement strings (eight interface lines and the hub coach text) were translated by hand into all 21 `ui`
pools the same day, so every `ui` chunk is complete again (1304/1304 per `l10n_check.py`; gr has no notes pool,
so its hub coach stays English). The voyage-count line reuses the already translated
"<b>{n}</b> language(s) on this voyage" keys.

Also that day: `.claude/hooks/session-start.sh` (SessionStart hook for Claude Code on the web: `npm install` if
node_modules is missing, finds a Chromium and exports `CHROMIUM_PATH`, builds the QA page) and a read-only
permission allowlist in `.claude/settings.json` (build, mkqa, the ten suites, `node --check`, the live-site curl,
GitHub PR reads).

## 2026-10-01: Transfer codes (progress across devices, no account)

💾 Transfer in the header opens a panel with this device's save as one text code (`PV1:<fnv1a>:<base64 of
deflate-raw JSON>`, ~3 KB for a 7 KB save; `PV0:` is uncompressed for browsers without CompressionStream) with
Copy and Download, and a paste box / file picker to import one: the code is checked (format, checksum, must carry
`journey` and `stats`), summarised (flags, XP, relays, words), and only replaces localStorage after an explicit
confirm, then reloads. Helpers `exportSaveCode()`, `decodeSaveCode()`, `renderTransferPanel()` are on `__QA`;
the round trip is tested at the end of `qa/qa_ladder.js`. The panel's ~18 `_t()` strings are not yet translated
(English fallback) — run `tools/l10n_prep.py` and translate the `ui` deltas when convenient.

## 2026-12-16: Cloud saves (sign in, progress follows you)

☁️ Cloud in the header: email + password (Supabase Auth over plain `fetch`, no SDK, no third-party script) and one table,
`public.saves` (one row per user: `data` jsonb, `rev`, `updated_at`; RLS on, own-row policies only; a trigger owns `rev`
and `updated_at`; checks cap `data` at 256 KB). Project `polyglot-voyager` (`bkhcjuftpruwytafrbcz`, org The Lair, us-east-2).
Only the publishable key is in the page (`CLOUD_KEY`). Dashboard settings the code relies on (not settable from the
MCP, set by hand): Authentication > Providers > Email: **Confirm email OFF** (the built-in mailer allows ~2 mails an
hour), minimum password length 8; URL Configuration: Site URL `https://geddylifeson.github.io/Polyglot-Game/`.
There is no password reset yet (needs custom SMTP); the 💾 Transfer code is the backup.

How it syncs (`index.html`, the "Cloud save" block above the Transfer handlers):
- `persist()` calls `onPersist`, which marks the device dirty and schedules an upload (15 s, coalesced); page hide /
  tab hidden flushes at once (keepalive). Each device keeps `polyglotBistro.sync` = {uid, rev, dirty, at}; the session
  is `polyglotBistro.auth`. Neither is part of the save or the transfer code.
- Upload is `PATCH ... rev=eq.<last synced rev>`: if the online row moved, nothing is overwritten. Then: this device
  further along on every progress counter (warp jumps, lifetime XP, relays cleared, words learned) wins silently;
  otherwise the Cloud panel shows both summaries and the player picks (`btn-cloud-use` / `btn-cloud-keep`).
- Only the first sync after load or sign-in may swap in a newer online save (and reload); later checks just show a
  warning on the button, so a round is never reloaded under the player.
- Wipe while signed in deletes the online row first; if that fails nothing is wiped.
- Tests: `qa/qa_cloud.js` (`node qa/with_server.js qa/qa_cloud.js`) runs two devices against an in-process mock of
  Auth + the table. The new panel strings are English until `tools/l10n_prep.py` is re-run and translated.

## Machine quirks that cost time

- Norton's TLS root breaks Python HTTPS. Fix per environment: run `tools/export_local_roots.ps1`, then append
  `models/local_roots.pem` to that env's `certifi` bundle. curl.exe always works.
- A session-level `GITHUB_TOKEN` breaks every push with 403; `unset GITHUB_TOKEN GH_TOKEN` before git push.
- The QA page persists its save on unload; scripted tests must reset save fields explicitly.
- Bash-wrapped PowerShell one-liners: never use backticks (write a .ps1 and use -File), and never kill by a
  command-line pattern that your own shell also matches (it did, three times).
- Bulk subagents fan out into children by default; say "do not spawn subagents", give unique output
  paths, validate outputs by script (see `xlate_in/` inputs and the coverage check in git history).

## Verification standards used so far

Every claim in commits was checked live: Playwright suites, the QA hook (`window.__QA`), and scripted
sweeps (25,051 rounds for duplicate options; 358 relays for relay scoping; every translation file for
script and id coverage). Keep that bar.

## Feature programme agreed 2026-09-11 (owner picked from a list; build in this order)

Phase 1, code only, each item verified in the QA wrapper and pushed:
1. Spaced repetition: FSRS-style schedule per (word, language) in `save.srs`; a daily "Maintenance Sweep" relay
   of due words per language (`__sweep` topic, chain-neutral like recovery).
2. Graduated recall inside a relay: a missed item is re-queued ~4 rounds later, then ~9 later if missed again.
3. Cloze rounds: new module type `cloze` per tier from BUILD_SENTENCES tiles (blank one tile; options from
   other tiles of the same language and tier).
4. Shadowing (speaking option 2): 🎤 button on any round with a clip; records ~4 s via MediaRecorder, plays
   the clip then the recording back to back. No scoring.
5. Grammar notes on tap: 📘 button reveals the sentence/dialogue/grammar `note` before answering.
6. Streak with shield economy: daily streak, Interference multiplies streak pay, a Dark Matter streak shield.
7. Voyage milestone track ("Flight Plan", never "season pass"): weekly quests + a milestone track generated
   from the player's journey languages; rewards in credits / Dark Matter / cores.
8. Placement test: adaptive quiz per language that can pre-clear tiers.
9. Tutorial: guided first launch — Journey setup, then a coached first relay.
10. Reading your own text ("Signal Intercept"): paste text, known words highlighted, unknown in-ladder
    words become a custom relay.
11. Constellations (word families across the journey): cognates / loanwords / near-identical words computed
    from the data (normalised string similarity, English↔target too), shown only for languages on the
    voyage; shared characters for ja↔zh↔yue. Shown after answering and in the Lexicon.
Phase 2, content via subagents (no fan-out, unique output paths, script-validated):
12. Stories: ~6 short parallel-text stories with comprehension questions, authored in English, translated
    into all 20 languages.
13. Grammar / idiom / nuance modules for the fourteen new languages.

Status 2026-09-11 afternoon: Phase 1 (items 1-11) and Phase 2 (12-13) are DONE and on main. README section 3d
documents every system. Stories live in `content/stories_src.py` (English) + `content/xlate_<lang>_stories.py`;
drills for the added languages in `content/xlate_<lang>_skills2.py`; build.py reads GRAMMAR / IDIOMS / NUANCE /
STORIES from xlate files and emits `var STORIES`. The QA hook exposes `STORIES`, `showStories`, `startStory`.
Phase 2b (2026-09-11, owner's idea): the Library also holds each language's OWN traditional tales: six per
language (B1 x2, B2 x2, C1, C2) in `content/folk_<lang>.py` (`FOLK` list: title/title_en/origin/paras/paras_en/
questions), written natively with the English beside; build.py turns them into stories with `only: <lang>` so
they show only for that language. The six crew stories stay as the shared set.
Phase 3 (2026-09-11 afternoon, owner's request): Library modes Read / Translate / Dictation / Interpret
(`STORY_MODES`, `storyTypedStep`, `storySim`), a native-language picker on the Journey screen (`save.native`,
`applyNative` swaps c.en / s.en to that language at boot; originals kept in `en_src`), and English as a target
language (`eng`: `c.eng`, `s.eng`, `LANG_META.eng`, hidden while the native language is English). Changing the
native language reloads the page. README 3d documents it.
Phase 4 (2026-09-11 evening, owner: "THEN FIX THAT"): the English-only layer is being translated into all
twenty languages. `tools/l10n_prep.py` extracts sources into `l10n_in/` (coach texts, item notes, idiom option
meanings, nuance situations, dialogue setups, story questions, the folk tales' English side in 3 chunks); one
Sonnet agent per (language, chunk) writes `l10n_out/<lang>_<chunk>.json` (100 agents, prompts in the session
scratchpad `l10n_<lang>_<chunk>.txt`), validated by `tools/l10n_check.py <lang> <chunk>`; build.py assembles
`l10n/<lang>.json`; the game fetches it at boot for a non-English player (`loadL10n` / `applyL10n`).
Missing chunks simply leave that piece in English, so partial coverage is safe to ship. Check coverage with
`ls l10n_out` (expect 100 files) and the "l10n files:" line build.py prints. Done 2026-09-11 evening: 100/100.
Token note (owner asked): those 100 agents cost roughly 15-20M Sonnet tokens. For FUTURE bulk translation use
`tools/l10n_ollama.py <lang> <chunk>` (local Ollama, same chunk files, same validator, resumable). Its quality
is below the agents' (weakest for CJK / Arabic / Hindi), so spot-check, and run it only when the recording chains
are finished: a loaded model drops the Chatterbox recorders from ~30 to ~6 clips a minute.

English recordings: `--backend edge` with en-US-AriaNeural (Kokoro's English G2P needs spacy, whose DLL is
blocked by Application Control on this machine). Two recorders: `staging_edge_eng1` (A1 A2 B1) and
`staging_edge_eng2` (C2 C1 B2 TILES), logs `gen_edge_eng<1|2>.log`. Merge both, then set
`LANG_META.eng.audio = true` in index.html (eng is defined in JS, not in build.py's LANG_META).
Open follow-ups from Phase 2: the new drill items and story paragraphs have no recorded clips (the running
Chatterbox chains were started before they existed); after the chains finish, re-run gen_audio.py per language
(it only records missing keys) if studio voice is wanted for them. Web Speech covers them meanwhile.

Panscriptum pause (owner, 2026-09-11 23:05): the daily scheduled task `panscriptum-maintenance` is disabled and
its running session stopped. Re-enable after the last chain merges (pl el la / hi ko ind), when the owner says so.

2026-09-13: Panscriptum restarted at the owner's request (scheduled task re-enabled, watcher relaunched). Item 5
of "Next steps" is done.

## Pronunciation in the learner's own script (2026-09-23)

Owner: "the ipa spelling of the words doesn't help someone that doesn't know how to read that stuff ... if
someone's native tongue [is] japanese ... there should be Katakana below ... For English natives it would be
spelling it how english would spell out to pronounce it." Built for all 21 native × 21 target languages:
- `tools/gen_pron.py` → `pron/<lang>.json` ({text: IPA}, 22 files incl. `eng`, 6.0 MB, ~118k strings incl. story sentences). Needs
  `pip install espeakng-loader pypinyin pycantonese`. Run after build.py whenever content changes (resumable;
  `--fresh` recomputes everything in about a minute). README 3d lists the source per language.
- `PRON` block in index.html (`/* ==== PRONUNCIATION START/END ==== */`, ~42 KB): IPA parser, fallback map,
  one converter per native language (alphabetic tables for the Latin/Cyrillic/Greek scripts, syllable builders
  for katakana, Hangul, pinyin-style, Jyutping-style, Devanagari, Arabic). `pronLine(lang, text, reading)`,
  `pronHtml`, `pronRefresh`; rounds and options carry `pr:[lang, text, reading]` and the renderer fills the line
  (it refills when a pron file arrives or the IPA toggle changes). Covered: match prompts, crosstalk / blank /
  nuance / cloze / dialogue options, dialogue lines, idiom phrases, placement test, Lexicon.
- Voices panel checkbox "Show IPA and the original reading under each word" (`save.showIpa`, via `_t`).
- Also covered (second pass): Library stories (title line; 🗣️ under each paragraph opens one line per
  sentence, remembered in `save.storyPron`; typed modes show the lines under the reference), sentence-builder
  tiles (a line inside each tile, the whole sentence after Transmit), the listening reveal and the filled cloze
  gap (`round.revealPr`), and Signal Intercept (ladder words carry their reading as ruby underneath; pasted
  words outside the ladder have no IPA, since there is no G2P in the browser). Sentences are pron keys split by
  the same pattern in gen_pron.py (`sentences`) and PRON.sentences; tile sequences are joined with PRON.SEP.
  Quality is rule-based: espeak-ng is weakest for Arabic (the data's romanization is used instead; it has no
  vowel length), Japanese pitch accent and Mandarin/Cantonese tones are not shown in the respellings (tones stay
  visible with the IPA toggle). Spot-checks by native speakers per script are the next step; the converters are
  small tables in the PRON block, so a complaint is usually a one-line fix.

## Interface in the player's own language (2026-09-23)

Owner: "all languages should have themselves represented on the website at every word possible, even the pages
themselves ... turned into whatever the native language speaker's tongue is when they select their native language."
- Runtime: `_t(english, vars)` + `applyUiL10n` (tables translated in place) + `applyStaticUi` (`data-t` markup and
  title/placeholder/aria-label) + `rerenderAfterL10n`; `html.l10n-wait` hides the page until `l10n/<lang>.json`
  arrives (2.5 s cap, then English). README 3d has the rules for adding strings.
- Source: `tools/ui_strings.py` extracts ~1,300 strings (≈6,750 words) → `l10n_in/ui.json` via `tools/l10n_prep.py`.
- Packs: `l10n_out/<lang>_ui.json` for all 21 native languages, assembled into `l10n/<lang>.json` (`ui` key) by
  build.py; `tools/l10n_check.py <lang> ui` validates. Diaithìris (gr) has only the ui pool so far (no notes/questions/
  folk chunks yet), so its coach notes and story questions are still English.
- QA: `qa/qa_ui_l10n.js` (needs HTTP: `node qa/with_server.js qa/qa_ui_l10n.js`).
- Also fixed on the way: the Lexicon table header now follows the voyage's languages; the Mission Log's "Clear
  flags" button works; coach texts render furigana; Flight Plan quest text is rendered from the quest id (old
  saves stored English text).
- Known limits: plurals use a singular/plural key pair only where English branches; languages with more plural
  forms use neutral phrasing ("label: {n}"). Translations were written by AI agents; a native read-through per
  language is the next step.
