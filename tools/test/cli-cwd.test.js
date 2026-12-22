import { describe, it } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

// Default paths anchor on the script, not the cwd: README, agents/*.md and
// .claude/settings.json document `node tools/cli.js …` from the repo root,
// while CI and package.json scripts run from tools/. Both must agree.
const TOOLS = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(TOOLS, '..');
const CLI = join(TOOLS, 'cli.js');
const run = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' });

describe('cli defaults are cwd-independent', () => {
  for (const command of ['version-check', 'validate-adr', 'count']) {
    it(`${command} answers the same from the repo root and from tools/`, () => {
      const fromRoot = run(ROOT, command);
      const fromTools = run(TOOLS, command);
      assert.strictEqual(fromRoot.status, fromTools.status, `root: ${fromRoot.stderr}\ntools: ${fromTools.stderr}`);
      assert.strictEqual(fromRoot.stdout, fromTools.stdout);
      assert.doesNotMatch(fromRoot.stderr, /ENOENT/);
    });
  }

  it('validate reads the repo .architecture/ from the root', () => {
    const res = run(ROOT, 'validate');
    assert.match(res.stdout, new RegExp(`Validating links in ${join(ROOT, '.architecture').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    assert.doesNotMatch(res.stderr, /ENOENT/);
  });

  it('count still applies the AGENTS.md target when given an explicit cwd-relative path', () => {
    const res = run(TOOLS, 'count', '../AGENTS.md');
    assert.match(res.stdout, /AGENTS\.md (within|exceeds) target/);
  });

  it('explicit path arguments stay cwd-relative', () => {
    const res = run(ROOT, 'validate-adr', 'no-such-dir/ADR-999.md');
    assert.notStrictEqual(res.status, 0);
    assert.match(res.stderr, new RegExp(join(ROOT, 'no-such-dir').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });
});
