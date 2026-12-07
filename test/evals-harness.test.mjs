import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { braceExpand, diffOf, extract, hitHostLimit, hostCommand, resolveCommand, linkOrCopy, makeClaudeHome, partOf, RUN_DEFAULTS, runProfile, scoreRouting, shellAccesses } from '../evals/harness.mjs';
import { ROOT, removeTree, runScript, tempDir } from './helpers.mjs';

const HARNESS = path.join(ROOT, 'evals', 'harness.mjs');

const claudeRun = (result, { isError = false, skill = null } = {}) => {
  const events = [{ type: 'system', subtype: 'init', skills: ['apple'], model: 'model', session_id: 's' }];
  if (skill) events.push({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Skill', input: { skill } }] } });
  events.push({ type: 'result', subtype: 'success', is_error: isError, result, num_turns: 1 });
  return events.map((event) => JSON.stringify(event)).join('\n');
};

const meta = (host, id) => ({ id: `${host}-with-${id}`, suite: 'routing', host, condition: 'with', case: id, listing: false });

test('a run that ends on the session or usage limit is recognised, and a normal answer is not', () => {
  assert.equal(extract(meta('claude', 'r01'), claudeRun("You've hit your session limit · resets 7pm (Asia/Saigon)", { isError: true })).hostLimit, true);
  assert.equal(hitHostLimit({ finalText: '', error: "You've reached your usage limit. Try again later." }), true);
  assert.equal(hitHostLimit({ finalText: 'Usage limit reached for this plan.' }), true);
  assert.equal(extract(meta('claude', 'r01'), claudeRun('Use NavigationStack and @Observable.', { skill: 'apple' })).hostLimit, false);
  assert.equal(hitHostLimit({ finalText: 'Raise the rate limit of the API client to 10 requests per second.' }), false);
});

test('score leaves limit runs out of every bar, lists them as invalid and exits 1', (t) => {
  const out = tempDir();
  t.after(() => removeTree(out));
  fs.mkdirSync(path.join(out, 'traces'));
  const write = (trace) => fs.writeFileSync(path.join(out, 'traces', `${trace.id}.json`), JSON.stringify(trace));
  write(extract(meta('claude', 'r01'), claudeRun('Use NavigationStack and @Observable.', { skill: 'apple' })));
  write(extract(meta('claude', 'n01'), claudeRun('Use [weak self] in the closure.')));
  write(extract(meta('claude', 'r02'), claudeRun("You've hit your session limit · resets 7pm", { isError: true })));
  write(extract(meta('claude', 'n02'), claudeRun("You've hit your session limit · resets 7pm", { isError: true })));

  const { claude } = scoreRouting(out);
  assert.deepEqual(claude.invalid.sort(), ['claude-with-n02', 'claude-with-r02']);
  assert.equal(claude.runs, 2);
  assert.equal(claude.recall.n, '1/1');
  assert.equal(claude.falseTriggers.n, '0/1');
  assert.ok(claude.failures.every((failure) => !failure.run.endsWith('r02') && !failure.run.endsWith('n02')));

  const result = runScript(HARNESS, ['score', '--out', out]);
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout).claude.invalid.sort(), ['claude-with-n02', 'claude-with-r02']);

  fs.rmSync(path.join(out, 'traces', 'claude-with-r02.json'));
  fs.rmSync(path.join(out, 'traces', 'claude-with-n02.json'));
  assert.equal(runScript(HARNESS, ['score', '--out', out]).status, 0);
});

test('a run whose host never started is invalid, not a miss', (t) => {
  const out = tempDir();
  t.after(() => removeTree(out));
  fs.mkdirSync(path.join(out, 'traces'));
  const write = (trace) => fs.writeFileSync(path.join(out, 'traces', `${trace.id}.json`), JSON.stringify(trace));
  write(extract(meta('codex', 'r01'), codexRun('cat skills/apple/SKILL.md')));
  write(extract({ ...meta('codex', 'r02'), status: null, spawnError: 'ENOENT: spawnSync codex ENOENT' }, ''));
  const { codex } = scoreRouting(out);
  assert.deepEqual(codex.invalid, ['codex-with-r02']);
  assert.equal(codex.runs, 1);
  assert.equal(runScript(HARNESS, ['score', '--out', out]).status, 1);
});

test('a Claude run that was not signed in is invalid, not a miss', (t) => {
  const out = tempDir();
  t.after(() => removeTree(out));
  fs.mkdirSync(path.join(out, 'traces'));
  const write = (trace) => fs.writeFileSync(path.join(out, 'traces', `${trace.id}.json`), JSON.stringify(trace));
  write(extract(meta('claude', 'r01'), claudeRun('Use NavigationStack.', { skill: 'apple' })));
  write(extract(meta('claude', 'r02'), claudeRun('Not logged in · Please run /login', { isError: true })));
  write(extract(meta('claude', 'r03'), claudeRun('Failed to authenticate: OAuth session expired and could not be refreshed', { isError: true })));
  const { claude } = scoreRouting(out);
  assert.deepEqual(claude.invalid.sort(), ['claude-with-r02', 'claude-with-r03']);
  assert.equal(claude.recall.n, '1/1');
});

test('on Windows a host command runs the .exe or the .js behind its npm shim, elsewhere it is unchanged', () => {
  assert.deepEqual(resolveCommand('codex', ['exec'], { platform: 'darwin' }), ['codex', ['exec']]);
  const files = {
    'C:\\npm\\codex.cmd': 'IF EXIST "%dp0%\\node.exe" (\n  SET "_prog=%dp0%\\node.exe"\n)\nendLocal & "%_prog%"  "%dp0%\\node_modules\\@openai\\codex\\bin\\codex.js" %*',
    'C:\\npm\\claude.cmd': '"%dp0%\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe"   %*',
    'C:\\bin\\tool.exe': '',
  };
  const options = { platform: 'win32', env: { PATH: 'C:\\bin;C:\\npm' }, exists: (file) => file in files, read: (file) => files[file] };
  assert.deepEqual(resolveCommand('codex', ['exec', 'hi'], options), [process.execPath, ['C:\\npm\\node_modules\\@openai\\codex\\bin\\codex.js', 'exec', 'hi']]);
  assert.deepEqual(resolveCommand('claude', ['-p'], options), ['C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe', ['-p']]);
  assert.deepEqual(resolveCommand('tool', [], options), ['C:\\bin\\tool.exe', []]);
  assert.throws(() => resolveCommand('missing', [], options), /not on PATH/);
});

const codexRun = (...commands) => commands.map((command) => JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command, exit_code: 0 } })).join('\n');

test('a Codex near miss counts as a false trigger only when it reads a part', (t) => {
  const out = tempDir();
  t.after(() => removeTree(out));
  fs.mkdirSync(path.join(out, 'traces'));
  const write = (trace) => fs.writeFileSync(path.join(out, 'traces', `${trace.id}.json`), JSON.stringify(trace));
  write(extract(meta('codex', 'n01'), codexRun('cat .agents/skills/apple/SKILL.md')));
  write(extract(meta('codex', 'n02'), codexRun('cat .agents/skills/apple/SKILL.md', 'cat .agents/skills/apple/launch-scroll/PART.md')));
  write(extract(meta('codex', 'n03'), codexRun('ls')));

  const { codex } = scoreRouting(out);
  assert.equal(codex.falseTriggers.n, '1/3');
  assert.deepEqual(codex.falseTriggers.routerOnly, ['codex-with-n01']);
  assert.deepEqual(codex.failures.filter((failure) => failure.bar === 'falseTriggers').map((failure) => failure.run), ['codex-with-n02']);
  assert.equal(codex.anyAppleRead.nearMisses, '2/3');
});

test('a Claude near miss still counts as a false trigger when it calls apple without reading a part', (t) => {
  const out = tempDir();
  t.after(() => removeTree(out));
  fs.mkdirSync(path.join(out, 'traces'));
  fs.writeFileSync(path.join(out, 'traces', 'claude-with-n01.json'), JSON.stringify(extract(meta('claude', 'n01'), claudeRun('Use the animate skill.', { skill: 'apple' }))));
  assert.equal(scoreRouting(out).claude.falseTriggers.n, '1/1');
});

test('a user install gives Claude a config folder with the user skills, and apple only in the with condition', (t) => {
  const user = tempDir();
  t.after(() => removeTree(user));
  fs.mkdirSync(path.join(user, 'skills', 'animate'), { recursive: true });
  fs.writeFileSync(path.join(user, 'skills', 'animate', 'SKILL.md'), '---\nname: animate\n---\n');
  fs.mkdirSync(path.join(user, 'skills', 'apple'));
  fs.writeFileSync(path.join(user, 'skills', 'apple', 'SKILL.md'), 'an older install\n');
  fs.mkdirSync(path.join(user, 'skills', 'synced'));
  fs.mkdirSync(path.join(user, 'rules'));
  fs.writeFileSync(path.join(user, 'CLAUDE.md'), '# rules\n');
  fs.writeFileSync(path.join(user, 'settings.json'), JSON.stringify({ model: 'opus[1m]', effortLevel: 'xhigh', hooks: { Stop: [] }, permissions: { allow: ['Bash'] } }));

  const withHome = makeClaudeHome('with', user);
  const withoutHome = makeClaudeHome('without', user);
  t.after(() => [withHome, withoutHome].forEach((home) => removeTree(path.dirname(home))));
  assert.equal(path.basename(withHome), '.claude');
  assert.deepEqual(fs.readdirSync(path.join(withHome, 'skills')).sort(), ['animate', 'apple']);
  assert.equal(fs.readFileSync(path.join(withHome, 'skills', 'apple', 'SKILL.md'), 'utf8'), fs.readFileSync(path.join(ROOT, 'skills', 'apple', 'SKILL.md'), 'utf8'));
  assert.deepEqual(fs.readdirSync(path.join(withoutHome, 'skills')), ['animate']);
  assert.equal(fs.readFileSync(path.join(withHome, 'CLAUDE.md'), 'utf8'), '# rules\n');
  assert.ok(fs.lstatSync(path.join(withHome, 'rules')).isSymbolicLink());
  assert.equal(fs.realpathSync.native(path.join(withHome, 'rules')), fs.realpathSync.native(path.join(user, 'rules')));
});

test('every run pins its model and effort instead of reading the user config', () => {
  assert.deepEqual(RUN_DEFAULTS, { claude: { model: 'claude-opus-5-5[1m]', effort: 'medium' }, codex: { model: 'gpt-6.2-sol', effort: 'high' } });
  assert.deepEqual(runProfile('codex', { effort: 'xhigh' }), { model: 'gpt-6.2-sol', effort: 'xhigh' });
  assert.throws(() => runProfile('claude', { effort: 'ultracode' }), /--effort for claude/);
  const suite = { maxTurns: 10 };
  const [claude, claudeArgs] = hostCommand('claude', 'hi', suite, false, runProfile('claude'));
  assert.equal(claude, 'claude');
  assert.deepEqual(JSON.parse(claudeArgs[claudeArgs.indexOf('--settings') + 1]), { disableAllHooks: true, model: 'claude-opus-5-5[1m]', effortLevel: 'medium' });
  assert.equal(claudeArgs[claudeArgs.indexOf('--model') + 1], 'claude-opus-5-5[1m]');
  assert.equal(claudeArgs[claudeArgs.indexOf('--effort') + 1], 'medium');
  const [codex, codexArgs] = hostCommand('codex', 'hi', suite, false, runProfile('codex', { model: 'gpt-6-astra' }));
  assert.equal(codex, 'codex');
  assert.equal(codexArgs[codexArgs.indexOf('-m') + 1], 'gpt-6-astra');
  assert.equal(codexArgs[codexArgs.indexOf('-c') + 1], 'model_reasoning_effort="high"');
  assert.equal(codexArgs.at(-1), 'hi');
});

test('linkOrCopy falls back to a junction or a copy only for a Windows EPERM', (t) => {
  const dir = tempDir();
  t.after(() => removeTree(dir));
  fs.mkdirSync(path.join(dir, 'rules'));
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '# rules\n');
  const denied = () => {
    throw Object.assign(new Error('denied'), { code: 'EPERM' });
  };
  if (process.platform === 'win32') {
    linkOrCopy(path.join(dir, 'rules'), path.join(dir, 'rules-link'), denied);
    linkOrCopy(path.join(dir, 'CLAUDE.md'), path.join(dir, 'CLAUDE-copy.md'), denied);
    assert.ok(fs.lstatSync(path.join(dir, 'rules-link')).isSymbolicLink());
    assert.equal(fs.readFileSync(path.join(dir, 'CLAUDE-copy.md'), 'utf8'), '# rules\n');
  } else {
    assert.throws(() => linkOrCopy(path.join(dir, 'CLAUDE.md'), path.join(dir, 'CLAUDE-copy.md'), denied), /denied/);
  }
});

test('the diff of a run includes what the agent committed itself', (t) => {
  const dir = tempDir();
  t.after(() => removeTree(dir));
  const git = (...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t', ...args], { cwd: dir, encoding: 'utf8' });
  fs.writeFileSync(path.join(dir, 'index.html'), '<p>before</p>\n');
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'fixture');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  fs.writeFileSync(path.join(dir, 'index.html'), '<p>after</p>\n');
  git('commit', '-qam', 'feat: agent change');
  fs.writeFileSync(path.join(dir, 'new.css'), 'p {}\n');
  const diff = diffOf(dir, base);
  assert.match(diff, /agent commits:\n\w+ feat: agent change/);
  assert.match(diff, /\+<p>after<\/p>/);
  assert.match(diff, /^A\tnew\.css$/m);
});

test('brace lists in a shell command expand to every file they name', () => {
  assert.deepEqual(braceExpand('refs/{a,b}.md'), ['refs/a.md', 'refs/b.md']);
  assert.deepEqual(braceExpand('{x,y}/{1,2}'), ['x/1', 'x/2', 'y/1', 'y/2']);
  assert.deepEqual(braceExpand('${HOME}'), ['${HOME}']);
  const reads = shellAccesses('cat .agents/skills/apple/.vendor/xcode-disk-cleanup/references/{generated-data,simulators}.md').map((access) => access.path ?? access.rel ?? access);
  assert.equal(reads.length, 2, JSON.stringify(reads));
});

test('own parts count as parts wherever their files are read', () => {
  assert.equal(partOf('hig/PART.md'), 'hig');
  assert.equal(partOf('hig/references/foundations.md'), 'hig');
  assert.equal(partOf('launch-scroll/assets/lib/seek-queue.js'), 'launch-scroll');
  assert.equal(partOf('.vendor/swiftui-expert-skill/SKILL.md'), '.vendor/swiftui-expert-skill');
  assert.equal(partOf('references/parts-index.md'), null);
});
