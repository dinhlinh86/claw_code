import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const fixtureClawCodeRoot = path.resolve(repoRoot, 'test', 'fixtures', 'compatible_claw_code');

async function createWorkspace() {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'claw-test-workspace-'));
  await fs.mkdir(path.join(workspaceRoot, 'nested'), { recursive: true });
  await fs.writeFile(path.join(workspaceRoot, 'nested', 'sample.txt'), 'line1\nline2\nline3\n', 'utf8');
  return workspaceRoot;
}

async function makeTools(pluginConfig) {
  const { default: entry } = await import('../dist/index.js');
  const tools = new Map();
  entry.register({
    pluginConfig,
    registerTool(tool) {
      tools.set(tool.name, tool);
    },
  });
  return tools;
}

function getText(result) {
  return result?.content?.[0]?.text ?? '';
}

test('claw_file_read blocks path traversal outside workspaceRoot', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    await assert.rejects(
      () => tools.get('claw_file_read').execute('t1', { path: '../outside.txt' }),
      /Path escapes workspaceRoot/
    );
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_file_read blocks symlink escapes outside workspaceRoot', async () => {
  const workspaceRoot = await createWorkspace();
  const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'claw-test-outside-'));
  const outsideFile = path.join(outsideDir, 'outside.txt');
  await fs.writeFile(outsideFile, 'outside', 'utf8');
  await fs.symlink(outsideFile, path.join(workspaceRoot, 'nested', 'outside-link.txt'));
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    await assert.rejects(
      () => tools.get('claw_file_read').execute('t-symlink', { path: 'nested/outside-link.txt' }),
      /Path escapes workspaceRoot/
    );
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
    await fs.rm(outsideDir, { recursive: true, force: true });
  }
});

test('claw_file_read supports inclusive line ranges', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_file_read').execute('t-read-range', {
      path: 'nested/sample.txt',
      start_line: 2,
      end_line: 3,
    });
    assert.equal(getText(result), 'line2\nline3');
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_bash is disabled by default', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    await assert.rejects(
      () => tools.get('claw_bash').execute('t2', { command: 'printf ok', cwd: '.' }),
      /Bash is disabled/
    );
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_bash runs when allowBash=true', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
      allowBash: true,
    });
    const result = await tools.get('claw_bash').execute('t3', { command: 'printf ok', cwd: '.' });
    assert.equal(getText(result), 'ok');
    assert.equal(result.details.commandClassification, 'unknown');
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_file_edit requires old_string to be unique', async () => {
  const workspaceRoot = await createWorkspace();
  const filePath = path.join(workspaceRoot, 'nested', 'dup.txt');
  await fs.writeFile(filePath, 'dup\ndup\n', 'utf8');
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    await assert.rejects(
      () => tools.get('claw_file_edit').execute('t-edit-dup', {
        path: 'nested/dup.txt',
        old_string: 'dup',
        new_string: 'ok',
      }),
      /must be unique/
    );
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_file_edit replaces one unique exact match', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    await tools.get('claw_file_edit').execute('t-edit-unique', {
      path: 'nested/sample.txt',
      old_string: 'line2',
      new_string: 'LINE2',
    });
    const readBack = await tools.get('claw_file_read').execute('t-read-back', { path: 'nested/sample.txt' });
    assert.match(getText(readBack), /LINE2/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code doctor reports recommendations', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const result = await tools.get('claw_code').execute('t-doctor', { action: 'doctor' });
    const text = getText(result);
    assert.match(text, /# Claw Code Doctor/);
    assert.match(text, /## Recommendations/);
    assert.match(text, /action=overview/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code overview shows daily actions', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const result = await tools.get('claw_code').execute('t-overview', { action: 'overview' });
    const text = getText(result);
    assert.match(text, /# Claw Code Overview/);
    assert.match(text, /## Daily actions/);
    assert.match(text, /- search/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code capabilities reports discovered bridge inventory', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const result = await tools.get('claw_code').execute('t-capabilities', { action: 'capabilities' });
    const text = getText(result);
    assert.match(text, /# Claw Code Capabilities/);
    assert.match(text, /## Bridge command inventory/);
    assert.match(text, /- route/);
    assert.match(text, /- McpAuthTool/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code search finds files and content hits', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const result = await tools.get('claw_code').execute('t-search', { action: 'search', query: 'sample', limit: 5 });
    const text = getText(result);
    assert.match(text, /# Search/);
    assert.match(text, /nested\/sample.txt/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code review uses route and suggests next actions', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const result = await tools.get('claw_code').execute('t-review', {
      action: 'review',
      prompt: 'review auth tool routing',
      limit: 3,
    });
    const text = getText(result);
    assert.match(text, /# Review/);
    assert.match(text, /## Route hint/);
    assert.match(text, /prompt=review auth tool routing/);
    assert.match(text, /action=bootstrap/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code summary bridges into compatible claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t4', { action: 'summary' });
    const text = getText(result);
    assert.match(text, /Python Porting Workspace Summary/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code bootstrap and load-session bridge into compatible workspace', { concurrency: false }, async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    const bootstrap = await tools.get('claw_code').execute('t-bootstrap-for-load', {
      action: 'bootstrap',
      prompt: 'review auth tool routing',
      limit: 2,
    });
    const bootstrapText = getText(bootstrap);
    const match = bootstrapText.match(/Persisted session path: .*\/([a-f0-9]+)\.json/);
    assert.ok(match, 'expected persisted session id in bootstrap output');
    const result = await tools.get('claw_code').execute('t-load-session', {
      action: 'load-session',
      session_id: match[1],
    });
    const text = getText(result);
    assert.match(text, /messages=2/);
    assert.match(text, /in=42 out=21/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code sessions, latest-session, and show-session inspect stored bridge sessions', { concurrency: false }, async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const bootstrap = await tools.get('claw_code').execute('t-session-bootstrap', {
      action: 'bootstrap',
      prompt: 'review auth tool routing',
      limit: 2,
    });
    const flush = await tools.get('claw_code').execute('t-session-flush', {
      action: 'flush-transcript',
      prompt: 'inspect latest transcript',
    });
    const bootstrapMatch = getText(bootstrap).match(/Persisted session path: .*\/([a-f0-9]+)\.json/);
    const flushMatch = getText(flush).match(/\.port_sessions\/([a-f0-9]+)\.json/);
    assert.ok(bootstrapMatch);
    assert.ok(flushMatch);

    const sessions = await tools.get('claw_code').execute('t-sessions', { action: 'sessions', limit: 5 });
    const latest = await tools.get('claw_code').execute('t-latest', { action: 'latest-session' });
    const show = await tools.get('claw_code').execute('t-show-session', {
      action: 'show-session',
      session_id: bootstrapMatch[1],
    });

    assert.match(getText(sessions), /# Sessions/);
    assert.match(getText(sessions), new RegExp(bootstrapMatch[1]));
    assert.match(getText(sessions), new RegExp(flushMatch[1]));
    assert.match(getText(latest), /# Session/);
    assert.match(getText(show), new RegExp(`# Session ${bootstrapMatch[1]}`));
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code health reports workspace and bridge status', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-health', { action: 'health' });
    const text = getText(result);
    assert.match(text, /# Claw Code Health/);
    assert.match(text, /## Workspace/);
    assert.match(text, /- status: ok/);
    assert.match(text, /required summary: ok/);
    assert.match(text, /optional manifest: ok/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code verify and visualize provide maintainer helpers', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const verify = await tools.get('claw_code').execute('t-verify', { action: 'verify' });
    const visualize = await tools.get('claw_code').execute('t-visualize', { action: 'visualize' });
    assert.match(getText(verify), /# Claw Code Verify/);
    assert.match(getText(verify), /## Checks/);
    assert.match(getText(visualize), /# Claw Code Visualize/);
    assert.match(getText(visualize), /claw_code/);
    assert.match(getText(visualize), /├─ daily/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code tools and exec-tool bridge into compatible workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: fixtureClawCodeRoot,
      pythonPath: 'python3',
    });
    const listed = await tools.get('claw_code').execute('t-tools', { action: 'tools', limit: 2 });
    assert.match(getText(listed), /# Tools/);
    const execTool = await tools.get('claw_code').execute('t-exec-tool', {
      action: 'exec-tool',
      name: 'McpAuthTool',
      payload: 'review auth tool routing',
    });
    assert.match(getText(execTool), /Mirrored tool 'McpAuthTool'/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('session actions reject traversal and unsafe session ids before filesystem or bridge access', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    for (const sessionId of ['../outside', '..', '/tmp/outside', 'nested/session', '.hidden', 'a'.repeat(129)]) {
      await assert.rejects(
        () => tools.get('claw_code').execute('t-session-id', { action: 'show-session', session_id: sessionId }),
        /Invalid session_id/
      );
      await assert.rejects(
        () => tools.get('claw_code').execute('t-load-id', { action: 'load-session', session_id: sessionId }),
        /Invalid session_id/
      );
    }
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('session actions accept safe boundary session ids', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({ workspaceRoot, clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
    const result = await tools.get('claw_code').execute('t-safe-id', { action: 'show-session', session_id: 'safe.ID_01-2' });
    assert.match(getText(result), /status: not found/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('subprocess errors are structured, redacted, and bounded', async () => {
  const { runCommand } = await import('../dist/process-utils.js');
  await assert.rejects(
    () => runCommand(process.execPath, ['-e', "process.stderr.write('token=super-secret ' + 'x'.repeat(500)); process.exit(7)"], {
      cwd: repoRoot,
      errorOutputLimit: 80,
    }),
    (error) => {
      assert.equal(error.name, 'CommandExecutionError');
      assert.equal(error.code, 'command_execution_error');
      assert.equal(error.details.exitCode, 7);
      assert.equal(error.details.outputTruncated, true);
      assert.match(error.details.output, /token=\[REDACTED\]/);
      assert.doesNotMatch(error.message, /super-secret/);
      assert.ok(error.details.output.length < 120);
      return true;
    }
  );
});

test('versioned JSON bridge validates and returns a protocol v1 envelope', async () => {
  const { runBridgeJson } = await import('../dist/bridge-cli.js');
  const result = await runBridgeJson('ping', { value: 42 }, { clawCodeRoot: fixtureClawCodeRoot, pythonPath: 'python3' });
  assert.deepEqual(result, {
    protocol_version: 1,
    ok: true,
    data: { action: 'ping', payload: { value: 42 } },
  });
});
