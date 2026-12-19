# reeledits - AI video editing for coding agents

Turn raw footage and a plain-language brief into a reviewed MP4. **reeledits** gives Codex, Claude Code and other coding agents a local video editing CLI built on FFmpeg and Remotion. The agent plans the cuts, writes an editable timeline and checks the render. You can also run every step yourself.

[Install from npm](https://www.npmjs.com/package/reeledits) | [Quick start](#quick-start) | [Agent setup](#using-with-a-coding-agent)

## Edit a video for X (Twitter)

Try this prompt with a screen recording in your workspace.

> Use reeledits to cut a 20-second product demo for X (Twitter). Open with the finished result, show the two actions that get there, and remove idle time. Keep the interface readable on a phone. Show me a draft and check the final MP4 for frozen frames and audio levels.

Use the `saas-demo` template for a screen recording or `short-form` for a vertical Reel or YouTube Short. Supply local footage you have permission to edit.

## Features

- **Three production methods** — a Remotion timeline engine for motion graphics and UI demos, an FFmpeg cut list for footage-led edits, or fully custom compositions.
- **Templates** for SaaS demos, product launches, explainers, vlogs, talking heads, short- and long-form.
- **Modules** for intake, scene/silence detection, colour, audio cleanup, synthesized music, TTS narration, subtitles and Whisper transcription.
- **Built-in validation** — resolution, duration, loudness, black/frozen frames, subtitle checks, plus a contact sheet for visual review.
- **Isolated projects** — originals in `input/` are never modified; derived files are cached and disposable.

## How it works

A video is a folder. You add footage and a brief; the edit is described in a JSON file; one command renders and checks it.

```
videos/my-video/
  input/          your footage, screen recordings, images (never modified)
  brief.md        what you want, in plain language
  plan.md         the concept and scene breakdown
  timeline.json   the edit (or edit.json for footage-led cuts)
  output/         the finished video, preview, thumbnail, subtitles, validation report
```

With a coding agent, you write the brief and the agent does the rest: it looks at your footage, writes the plan and the timeline, renders, and reviews the result. Without one, you write `timeline.json` yourself from a template.

## Requirements

- Node.js 18+
- FFmpeg and FFprobe on `PATH`
  - Windows: `winget install Gyan.FFmpeg`
  - macOS: `brew install ffmpeg`
  - Linux: `sudo apt install ffmpeg`
- Optional: Windows (built-in TTS narration), a Whisper ggml model (transcription)

The first render downloads a headless browser for Remotion, so it takes a few minutes; later renders are faster.

## Quick start

In any project (your app's repo, or an empty folder just for videos):

```bash
npm install -D reeledits
npx reeledits init              # reeledits.json, videos/, agent manual, .gitignore entries
npx reeledits doctor            # check what's available
npx reeledits new my-video --template=saas-demo
```

1. Put your footage and images in `videos/my-video/input/`.
2. Describe the video in `videos/my-video/brief.md`.
3. Ask your agent: *"make the video for my-video"* — or run the steps yourself:

```bash
npx reeledits intake my-video           # inventory + previews of the inputs
npx reeledits plan my-video             # scaffold plan.md
npx reeledits render my-video --draft   # fast half-res render
npx reeledits render my-video           # final master, preview, thumbnail, subtitles, validation
```

Deliverables land in `videos/my-video/output/`.

A new project renders straight away with placeholder text, so you can run `render --draft` before adding anything to check your setup.

## Commands

| Command | What it does |
|---|---|
| `init` | Set up the current folder as a workspace |
| `doctor` | Check FFmpeg, Remotion and optional tools |
| `new <name> [--template=T] [--title="..."]` | Create a project from a template |
| `list` | List projects and what has been rendered |
| `intake <project>` | Inventory `input/` into `manifest.json`, with preview sheets |
| `plan <project>` | Scaffold `plan.md` from the brief and manifest |
| `render <project> [--draft]` | Produce, render, deliver and validate |
| `validate <project> [file]` | Re-run the technical checks and contact sheet |
| `analyze <project> <asset-id>` | Find speech pauses and scene cuts in a clip |
| `transcribe <project> <asset-id>` | Whisper transcript to `.srt` (needs a model) |
| `voices` | List local text-to-speech voices |
| `templates` / `modules` | List templates and modules |
| `docs [topic]` | Print reference docs, e.g. `docs timeline` |
| `manual` | Print the agent operating manual |
| `where` | Show the package, workspace and projects folders |

`<project>` is a project name, or a path to a project folder (`.` works from inside one).

## Templates

| Template | For |
|---|---|
| `saas-demo` | Screen-recording demos: browser and phone frames, UI zooms, captions |
| `product-launch` | Launch films: hook, reveal, features in device frames, call to action |
| `explainer` | Narrated explainers with diagrams, bullets and subtitles |
| `short-form` | Vertical 9:16 Reels and Shorts with big captions |
| `talking-head` | Speaker-led video with captions and a lower third |
| `long-form` | YouTube long-form with chapters and steady pacing |
| `vlog` | Footage-led montage with natural audio (FFmpeg only) |
| `blank` | An empty timeline |

## Example

A minimal `timeline.json`: a title card, a screen recording in a browser frame, and an end card.

```json
{
  "theme": { "base": "midnight", "accent": "#4F7CFF" },
  "media": {
    "screen": { "src": "input/screen-recordings/app.mp4", "in": 3, "out": 15 }
  },
  "scenes": [
    { "type": "title", "duration": 3, "kicker": "Demo", "lines": ["Ship faster"], "sub": "What it does in one line" },
    { "type": "device", "duration": 12, "media": "screen", "frame": "browser", "url": "app.example.com", "title": ["One place for everything"] },
    { "type": "endcard", "duration": 4, "title": "Product", "cta": "Try it" }
  ]
}
```

Every scene type, overlay, caption and audio option is in the timeline reference: `npx reeledits docs timeline`.

## Troubleshooting

- **`ffmpeg MISSING` in `doctor`**: install FFmpeg (see Requirements) and open a new terminal so `PATH` updates.
- **`No project "x"`**: you are outside the workspace. Run `npx reeledits where` to see where it is looking, and `init` in the folder you want.
- **Narration fails on macOS or Linux**: built-in narration uses Windows TTS. Record the voiceover and add it as a voice track instead.
- **A render fails with memory errors**: check for leftover `ffmpeg`, `remotion` or `chrome-headless-shell` processes from an interrupted render.
- **Validation shows WARN for frozen frames**: expected for static title cards and UI holds. Open the contact sheet in `renders/review/` and judge it by eye.

### Use it everywhere

```bash
npm install -g reeledits
mkdir my-videos && cd my-videos
reeledits init
```

A global install covers the `timeline` and `ffmpeg-edit` methods. Projects that use the `custom` method with their own Remotion compositions need a local install (`npm i -D reeledits`) so `remotion` and `react` resolve.

### Workspace

The workspace is the nearest folder, from where you run the command upwards, that holds `reeledits.json`:

```json
{ "projects": "videos", "cache": ".reeledits" }
```

`projects` is where video projects live, and `cache` holds temp files and is safe to delete. Shared assets go in `assets/` at the workspace root. Whisper models go in `models/whisper/` in the workspace, or `~/.reeledits/models/whisper/` to share them. `reeledits where` prints the resolved paths, and `REELEDITS_WORKSPACE` overrides the lookup.

### From source

```bash
git clone https://github.com/kekubhai/reeledits.git
cd reeledits
npm install
node studio.mjs doctor
```

The checkout is its own workspace (projects in `projects/videos/`); `node studio.mjs` and `reeledits` are the same CLI.

## Using with a coding agent

For agents that support Agent Skills, install the [reeledits skill](skills/reeledits/SKILL.md) in your project.

```bash
npx skills add kekubhai/reeledits --skill reeledits
```

Or add this instruction to your project's `AGENTS.md` or `CLAUDE.md`.

> For local video editing and rendering, use reeledits. Check `npm ls reeledits --depth=0` in the workspace root. If missing, run `npm install -D reeledits`. Run `npx reeledits init` only for a new workspace, then follow `npx reeledits manual`.

`AGENTS.md` is the operating manual for agents. `reeledits init` copies it into your projects folder with a `CLAUDE.md` pointing to it, and `reeledits manual` prints it. It defines the workflow — understand → plan → produce → render → validate — and the rules: inputs are sacred, no fabricated content, respect asset licences, and always look at the output before calling it done.

## Source layout

```
studio.mjs          CLI entry point
AGENTS.md           agent operating manual
library/remotion/   Remotion engine: scenes, components, themes, overlays
modules/            independent capabilities (intake, prepare, mix, tts, subtitles, validate, …)
templates/          starting points per video type
assets/             studio-wide brand, fonts, music, SFX, overlays
docs/               timeline.json reference
tests/              end-to-end acceptance tests
projects/videos/    one folder per video (git-ignored; source checkout only)
```

Each project contains `project.json`, `brief.md`, `plan.md`, a `timeline.json` or `edit.json`, and the folders `input/`, `assets/`, `generated/`, `renders/` and `output/`.

## Documentation

- [`docs/timeline.md`](docs/timeline.md) — timeline schema for the Remotion engine
- [`modules/ffmpeg-edit/README.md`](modules/ffmpeg-edit/README.md) — `edit.json` schema
- [`assets/README.md`](assets/README.md) — shared assets and licence sidecars
- [`AGENTS.md`](AGENTS.md) — extending Studio with new modules, scenes and templates

## Tests

```bash
npm test                              # three workflows end to end, final quality
node tests/run-acceptance.mjs --draft # faster
```

The tests generate synthetic media with FFmpeg and create the `example-*` projects. See [`tests/ACCEPTANCE_REPORT.md`](tests/ACCEPTANCE_REPORT.md).

## Privacy

Everything runs locally: footage and renders never leave your machine. `reeledits init` git-ignores the cache and intermediate renders; whether to commit `input/` and `output/` is up to you. In a source checkout, `projects/videos/` is git-ignored entirely.

## License

[MIT](LICENSE). Licences for media you add (music, fonts, footage) are your responsibility. Rendering uses [Remotion](https://www.remotion.dev/license), which has its own licence: free for individuals and small teams, paid for larger companies.
