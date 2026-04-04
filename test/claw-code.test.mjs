import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const stagedClawCodeRoot = path.resolve(repoRoot, '../orig_claw_code');

async function createWorkspace() {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'claw-code-workspace-'));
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
      clawCodeRoot: stagedClawCodeRoot,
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

test('claw_file_read supports inclusive line ranges', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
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

test('claw_file_read blocks absolute paths outside workspaceRoot', async () => {
  const workspaceRoot = await createWorkspace();
  const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'claw-code-outside-'));
  const outsideFile = path.join(outsideDir, 'outside.txt');
  await fs.writeFile(outsideFile, 'outside', 'utf8');
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    await assert.rejects(
      () => tools.get('claw_file_read').execute('t-abs-outside', { path: outsideFile }),
      /Path escapes workspaceRoot/
    );
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
    await fs.rm(outsideDir, { recursive: true, force: true });
  }
});

test('claw_bash is disabled by default', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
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
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
      allowBash: true,
    });
    const result = await tools.get('claw_bash').execute('t3', { command: 'printf ok', cwd: '.' });
    assert.equal(getText(result), 'ok');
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
      clawCodeRoot: stagedClawCodeRoot,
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
      clawCodeRoot: stagedClawCodeRoot,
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

test('claw_code summary bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t4', { action: 'summary' });
    const text = getText(result);
    assert.match(text, /Python Porting Workspace Summary/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code setup-report bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-setup-report', { action: 'setup-report' });
    const text = getText(result);
    assert.match(text, /# Setup Report/);
    assert.match(text, /Prefetches:/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code command-graph bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-command-graph', { action: 'command-graph' });
    const text = getText(result);
    assert.match(text, /# Command Graph/);
    assert.match(text, /Builtins:/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code tool-pool bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-tool-pool', { action: 'tool-pool' });
    const text = getText(result);
    assert.match(text, /# Tool Pool/);
    assert.match(text, /Tool count:/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code bootstrap-graph bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-bootstrap-graph', { action: 'bootstrap-graph' });
    const text = getText(result);
    assert.match(text, /# Bootstrap Graph/);
    assert.match(text, /query engine submit loop/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code parity-audit bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-parity-audit', { action: 'parity-audit' });
    const text = getText(result);
    assert.match(text, /# Parity Audit/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code flush-transcript bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-flush-transcript', {
      action: 'flush-transcript',
      prompt: 'review auth tool routing',
    });
    const text = getText(result);
    assert.match(text, /\.port_sessions\/[a-f0-9]+\.json/);
    assert.match(text, /flushed=True/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code turn-loop bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-turn-loop', {
      action: 'turn-loop',
      prompt: 'review auth tool routing',
      limit: 2,
      max_turns: 2,
    });
    const text = getText(result);
    assert.match(text, /## Turn 1/);
    assert.match(text, /stop_reason=completed/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code exec-command bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-exec-command', {
      action: 'exec-command',
      name: 'advisor',
      prompt: 'review auth tool routing',
    });
    const text = getText(result);
    assert.match(text, /Mirrored command 'advisor'/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code exec-tool bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
      pythonPath: 'python3',
    });
    const result = await tools.get('claw_code').execute('t-exec-tool', {
      action: 'exec-tool',
      name: 'McpAuthTool',
      payload: 'review auth tool routing',
    });
    const text = getText(result);
    assert.match(text, /Mirrored tool 'McpAuthTool'/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});

test('claw_code load-session bridges into staged claw-code workspace', async () => {
  const workspaceRoot = await createWorkspace();
  try {
    const tools = await makeTools({
      workspaceRoot,
      clawCodeRoot: stagedClawCodeRoot,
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
    assert.match(text, /messages/);
    assert.match(text, /in=\d+ out=\d+/);
  } finally {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  }
});
