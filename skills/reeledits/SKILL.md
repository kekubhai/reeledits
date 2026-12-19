---
name: reeledits
description: Edit or render local video footage with FFmpeg and Remotion. Use for trimming clips, adding captions, making product demos, preparing videos for X (Twitter), Reels or Shorts, and validating MP4 exports.
---

Work from the intended video workspace root. For editing and rendering, check `npm ls reeledits --depth=0`. If absent, run `npm install -D reeledits` from npm. Reuse existing installations. In the reeledits source repo itself, use `node studio.mjs` in place of `npx reeledits` and skip self-installation.

1. Check `npx reeledits where`. Only initialize a new workspace with `npx reeledits init`. Run `npx reeledits doctor` and read `npx reeledits manual`.
2. Use `npx reeledits list` to find existing projects. For a new one, choose a template with `npx reeledits templates` and run `npx reeledits new my-video --template=short-form` with the chosen name and template.
3. Preserve originals. Read the brief, run intake, inspect previews and plan source cuts before editing. Follow the manual for the chosen production method.
4. Render a draft, review it, then render the master. Check validation.json and visually inspect the contact sheet. Report the output path, warnings and audio checks the user should perform.
