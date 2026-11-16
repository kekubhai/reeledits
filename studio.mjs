#!/usr/bin/env node
// reeledits CLI: the single entry point for agents and humans. Run `reeledits help`.
// Code lives in the package (STUDIO); videos live in the user's workspace (WORKSPACE).
import fs from 'node:fs';
import path from 'node:path';
import {CACHE, CONFIG, CONFIG_NAME, DEFAULT_CONFIG, INITIALISED, MODEL_DIRS, PROJECTS, STUDIO, WORKSPACE, ensureDir, exists, has, loadProject, log, readJson, remotionCli, run, setupEnv, show, writeJson} from './modules/_lib/core.mjs';

const [, , cmd, ...rest] = process.argv;
// Only commands that produce files redirect temp/cache into the workspace.
if (['intake', 'render', 'validate', 'analyze', 'transcribe', 'voices'].includes(cmd)) setupEnv();
const flags = Object.fromEntries(rest.filter((a) => a.startsWith('--')).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? true];
}));
const args = rest.filter((a) => !a.startsWith('--'));

const MODULES_DIR = path.join(STUDIO, 'modules');
const TEMPLATES_DIR = path.join(STUDIO, 'templates');

const listModules = () =>
  fs.readdirSync(MODULES_DIR)
    .filter((d) => exists(path.join(MODULES_DIR, d, 'module.json')))
    .map((d) => ({dir: d, ...readJson(path.join(MODULES_DIR, d, 'module.json'))}));

const checkRequirement = (r) => {
  if (r === 'ffmpeg') return has('ffmpeg');
  if (r === 'ffprobe') return has('ffprobe');
  if (r === 'node') return true;
  if (r === 'remotion') return !!remotionCli();
  if (r === 'windows-tts') return process.platform === 'win32';
  if (r === 'whisper-model') return MODEL_DIRS.some((d) => exists(d) && fs.readdirSync(d).some((f) => /^ggml-.*\.bin$/.test(f)));
  if (r === 'ffmpeg-whisper') return /\bwhisper\b/.test((ffmpegFilters ??= run('ffmpeg', ['-hide_banner', '-filters'], {allowFail: true}).stdout));
  return false;
};
let ffmpegFilters;

const commands = {
  help() {
    log(`reeledits — agent-driven video production

  reeledits <command> [args]          (npx reeledits ... when installed locally)

  Workspace
    init                              set up this folder: reeledits.json, videos/, agent manual
    where                             show the package, workspace and projects folders

  Projects
    list                              list projects
    new <name> [--template=T] [--title="..."]   create a project from a template
    intake <project>                  scan input/ + assets/ -> manifest.json (+ previews)
    intake --library                  scan workspace assets/ -> assets/catalog.json
    plan <project>                    write plan.md scaffold from brief + manifest (no overwrite)
    render <project> [--draft|--final] [--force]   produce, render, deliver, validate
    validate <project> [file]         technical checks + review contact sheet

  Analysis / helpers
    analyze <project> <asset-id>      pauses (speech) + scene cuts -> generated/analysis/
    transcribe <project> <asset-id>   whisper transcript -> subtitles/<id>.srt (needs model)
    voices                            list local TTS voices

  System
    doctor                            check tools + module availability
    modules                           list modules and what they need
    templates                         list templates
    manual                            print the agent operating manual
    docs [topic]                      list reference docs, or print one (e.g. docs timeline)

  <project> is a name in the projects folder, or a path to a project folder (e.g. ".").
`);
  },

  init() {
    const cfgFile = path.join(process.cwd(), CONFIG_NAME);
    if (exists(cfgFile)) log(`${CONFIG_NAME} already exists; keeping it.`);
    else writeJson(cfgFile, DEFAULT_CONFIG);
    const cfg = {...DEFAULT_CONFIG, ...readJson(cfgFile)};
    const projects = ensureDir(path.resolve(process.cwd(), cfg.projects));
    // The manual sits next to the videos so an agent working there finds it.
    fs.copyFileSync(path.join(STUDIO, 'AGENTS.md'), path.join(projects, 'AGENTS.md'));
    if (!exists(path.join(projects, 'CLAUDE.md'))) fs.writeFileSync(path.join(projects, 'CLAUDE.md'), 'Read and follow `AGENTS.md` (reeledits operating manual). Per-project notes live in `<name>/AGENTS.md`.\n');
    // Caches and intermediates are disposable: keep them out of git.
    const gi = path.join(process.cwd(), '.gitignore');
    const have = exists(gi) ? fs.readFileSync(gi, 'utf8') : '';
    const want = [`${cfg.cache}/`, `${cfg.projects}/*/generated/`, `${cfg.projects}/*/renders/`].filter((l) => !have.split(/\r?\n/).includes(l));
    if (want.length) fs.writeFileSync(gi, have + (have && !have.endsWith('\n') ? '\n' : '') + '\n# reeledits: caches and intermediate renders\n' + want.join('\n') + '\n');
    log(`Workspace ready: ${process.cwd()}
  ${CONFIG_NAME}       settings (projects folder, cache folder)
  ${cfg.projects}/            one folder per video, plus the agent manual (AGENTS.md)
  .gitignore           ${want.length ? 'added ' + want.join(', ') : 'already up to date'}
Next:
  reeledits doctor
  reeledits new my-video --template=saas-demo`);
  },

  where() {
    log(`  package    ${STUDIO}`);
    log(`  workspace  ${WORKSPACE}${INITIALISED ? '' : `  (no ${CONFIG_NAME} found: using the current folder; run "reeledits init" to pin it)`}`);
    log(`  projects   ${PROJECTS}`);
    log(`  cache      ${CACHE}`);
  },

  manual() {
    process.stdout.write(fs.readFileSync(path.join(STUDIO, 'AGENTS.md'), 'utf8'));
  },

  docs() {
    const topics = {timeline: 'docs/timeline.md'};
    for (const m of listModules()) if (exists(path.join(MODULES_DIR, m.dir, 'README.md'))) topics[m.dir] = `modules/${m.dir}/README.md`;
    for (const d of fs.readdirSync(TEMPLATES_DIR)) if (exists(path.join(TEMPLATES_DIR, d, 'NOTES.md'))) topics[`template-${d}`] = `templates/${d}/NOTES.md`;
    if (!args[0]) {
      log('Reference docs (reeledits docs <topic>):');
      for (const [k, v] of Object.entries(topics)) log(`  ${k.padEnd(26)} ${v}`);
      return;
    }
    const f = topics[args[0]] || topics[`template-${args[0]}`];
    if (!f) throw new Error(`Unknown topic "${args[0]}". Run: reeledits docs`);
    process.stdout.write(fs.readFileSync(path.join(STUDIO, f), 'utf8'));
  },

  doctor() {
    const tools = {
      node: process.version,
      ffmpeg: has('ffmpeg') ? 'ok' : 'MISSING (required)',
      ffprobe: has('ffprobe') ? 'ok' : 'MISSING (required)',
      remotion: checkRequirement('remotion') ? 'ok' : 'missing: reinstall reeledits (npm install)',
      'windows-tts': checkRequirement('windows-tts') ? 'ok' : 'unavailable (narration from text disabled)',
      'whisper-model': checkRequirement('whisper-model') ? 'ok' : `none (transcription disabled); put a ggml model in ${MODEL_DIRS[1]}`,
    };
    for (const [k, v] of Object.entries(tools)) log(`  ${k.padEnd(14)} ${v}`);
    log(`  ${'workspace'.padEnd(14)} ${WORKSPACE}${INITIALISED ? '' : ' (not initialised: reeledits init)'}`);
    log('\nModules:');
    commands.modules(true);
  },

  modules(quiet) {
    for (const m of listModules()) {
      const missing = (m.requires || []).filter((r) => !checkRequirement(r));
      log(`  ${m.name.padEnd(20)} ${missing.length ? `UNAVAILABLE (needs ${missing.join(', ')})` : 'ok'.padEnd(10)}  ${quiet === true ? '' : m.description}`);
    }
  },

  templates() {
    for (const d of fs.readdirSync(TEMPLATES_DIR)) {
      const f = path.join(TEMPLATES_DIR, d, 'template.json');
      if (!exists(f)) continue;
      const t = readJson(f);
      log(`  ${d.padEnd(16)} [${t.project.production.method}] ${t.description}`);
    }
  },

  list() {
    if (!exists(PROJECTS)) return log('(no projects)');
    for (const d of fs.readdirSync(PROJECTS)) {
      const f = path.join(PROJECTS, d, 'project.json');
      if (!exists(f)) continue;
      const p = readJson(f);
      const outs = exists(path.join(PROJECTS, d, 'output')) ? fs.readdirSync(path.join(PROJECTS, d, 'output')).filter((x) => x.endsWith('.mp4')) : [];
      log(`  ${d.padEnd(28)} ${(p.type || '').padEnd(16)} ${p.production?.method || ''}  ${outs.length ? 'rendered: ' + outs.join(', ') : ''}`);
    }
  },

  new() {
    const name = args[0];
    if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error('Usage: new <name> (lowercase, digits, dashes)');
    const tplName = flags.template || 'blank';
    const tplDir = path.join(TEMPLATES_DIR, tplName);
    if (!exists(path.join(tplDir, 'template.json'))) throw new Error(`Unknown template "${tplName}". See: reeledits templates`);
    const dir = path.join(PROJECTS, name);
    if (exists(dir)) throw new Error(`Project already exists: ${show(dir)}`);
    const tpl = readJson(path.join(tplDir, 'template.json'));
    ensureDir(dir);
    for (const sub of tpl.inputDirs || ['footage', 'audio', 'images']) ensureDir(path.join(dir, 'input', sub));
    ensureDir(path.join(dir, 'output'));
    writeJson(path.join(dir, 'project.json'), {name, title: flags.title || name, type: tpl.type, template: tplName, created: new Date().toISOString().slice(0, 10), ...tpl.project});
    for (const f of tpl.files || []) fs.copyFileSync(path.join(tplDir, f), path.join(dir, f));
    const agents = fs.readFileSync(path.join(TEMPLATES_DIR, '_project', 'AGENTS.md'), 'utf8').replaceAll('{{NAME}}', name).replaceAll('{{TEMPLATE}}', tplName);
    fs.writeFileSync(path.join(dir, 'AGENTS.md'), agents);
    if (!exists(path.join(dir, 'brief.md'))) fs.copyFileSync(path.join(TEMPLATES_DIR, '_project', 'brief.md'), path.join(dir, 'brief.md'));
    log(`Created ${show(dir)} from template "${tplName}".
Next: add files to ${show(path.join(dir, 'input'))}/, describe the video in brief.md, then:
  reeledits intake ${name}`);
  },

  async intake() {
    const m = await import('./modules/intake/index.mjs');
    if (flags.library) return m.intakeLibrary();
    m.intakeProject(loadProject(args[0]).dir);
  },

  plan() {
    const {dir, project, name} = loadProject(args[0]);
    const out = path.join(dir, 'plan.md');
    if (exists(out) && !flags.force) return log(`plan.md exists (use --force to regenerate the scaffold). ${show(out)}`);
    const man = readJson(path.join(dir, 'manifest.json'), {assets: []});
    const rows = man.assets.map((a) => `| ${a.id} | ${a.kind} | ${a.media?.video ? `${a.media.video.width}x${a.media.video.height} ${a.media.video.fps}fps ` : ''}${a.media?.duration ? a.media.duration + 's' : ''} | ${a.compatibility.join('; ')} |`).join('\n');
    const tpl = fs.readFileSync(path.join(TEMPLATES_DIR, '_project', 'plan.md'), 'utf8');
    fs.writeFileSync(out, tpl.replace('{{TITLE}}', project.title || name).replace('{{METHOD}}', project.production?.method || 'timeline').replace('{{OUTPUT}}', `${project.output?.width}x${project.output?.height} @ ${project.output?.fps} fps`).replace('{{ASSETS}}', rows || '| (run intake first) | | | |'));
    log(`Wrote ${show(out)}; fill it in, then implement timeline.json / edit.json.`);
  },

  async render() {
    const {renderProject} = await import('./modules/pipeline/index.mjs');
    const ctx = loadProject(args[0]);
    const r = renderProject(ctx, {quality: flags.draft ? 'draft' : 'final', force: !!flags.force});
    if (!r.ok) process.exitCode = 1;
  },

  async validate() {
    const {validateProject} = await import('./modules/pipeline/index.mjs');
    const r = validateProject(loadProject(args[0]), args[1]);
    if (!r.ok) process.exitCode = 1;
  },

  async analyze() {
    const {dir} = loadProject(args[0]);
    const man = readJson(path.join(dir, 'manifest.json'));
    const a = man.assets.find((x) => x.id === args[1]);
    if (!a) throw new Error(`asset "${args[1]}" not in manifest (run intake)`);
    const file = path.join(dir, a.path);
    const out = {asset: a.id};
    if (a.media?.audio?.length) out.pauses = (await import('./modules/silence-detect/index.mjs')).detectPauses(file);
    if (a.media?.video && !a.media.video.still) out.scenes = (await import('./modules/scene-detect/index.mjs')).detectScenes(file);
    const f = path.join(dir, 'generated', 'analysis', `${a.id}.json`);
    writeJson(f, out);
    log(`pauses: ${out.pauses?.pauses.length ?? '-'}  scene cuts: ${out.scenes?.length ?? '-'}  -> ${show(f)}`);
  },

  async transcribe() {
    const {dir} = loadProject(args[0]);
    const man = readJson(path.join(dir, 'manifest.json'));
    const a = man.assets.find((x) => x.id === args[1]);
    if (!a) throw new Error(`asset "${args[1]}" not in manifest (run intake)`);
    const {transcribe} = await import('./modules/transcribe-whisper/index.mjs');
    const cues = transcribe(path.join(dir, a.path), path.join(ensureDir(path.join(dir, 'subtitles')), a.id), {language: flags.language || 'auto'});
    log(`${cues.length} cues -> subtitles/${a.id}.srt`);
  },

  async voices() {
    const {listVoices} = await import('./modules/tts-windows/index.mjs');
    listVoices().forEach((v) => log('  ' + v));
  },
};

const fn = commands[cmd || 'help'];
if (!fn) {
  log(`Unknown command "${cmd}".`);
  commands.help();
  process.exit(1);
}
try {
  await fn();
} catch (e) {
  console.error(`\nError: ${e.message}`);
  process.exit(1);
}
