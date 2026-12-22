import * as assert from 'assert';
import * as vscode from 'vscode';
import { resetSimulatorDefaults, writeProgram } from './helpers/session';

const pkg = require('../../../package.json');
const WAIT_MS = 45000;

suite('Phase 3', () => {
  setup(async () => {
    await resetSimulatorDefaults();
    await vscode.extensions.getExtension(`${pkg.publisher}.${pkg.name}`)!.activate();
  });
  teardown(async () => {
    if (vscode.debug.activeDebugSession) { await vscode.debug.stopDebugging(vscode.debug.activeDebugSession); }
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await resetSimulatorDefaults();
  });

  test('debugFile starts the active riscv file', async function () {
    this.timeout(WAIT_MS + 15000);
    const file = writeProgram('li a0, 10\necall\n');
    const doc = await vscode.workspace.openTextDocument(file);
    await vscode.window.showTextDocument(doc);
    assert.strictEqual(doc.languageId, 'riscv');

    const timeout = (what: string) => new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout waiting for ' + what)), WAIT_MS));
    const started = new Promise<vscode.DebugSession>(res => {
      const d = vscode.debug.onDidStartDebugSession(s => { d.dispose(); res(s); });
    });
    const result = vscode.commands.executeCommand('riscv-venus.debugFile');
    const s = await Promise.race([started, timeout('session start')]);
    const terminated = new Promise<void>(res => {
      const d = vscode.debug.onDidTerminateDebugSession(t => { if (t.id === s.id) { d.dispose(); res(); } });
    });
    assert.strictEqual(s.type, 'venus');
    assert.strictEqual(s.configuration.stopOnEntry, false);
    assert.strictEqual(vscode.Uri.file(s.configuration.program).fsPath, doc.uri.fsPath);
    assert.strictEqual(await result, true);
    await Promise.race([terminated, timeout('session end')]);
  });

  test('debugFile without riscv editor starts nothing', async () => {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    assert.strictEqual(await vscode.commands.executeCommand('riscv-venus.debugFile'), false);
    assert.strictEqual(vscode.debug.activeDebugSession, undefined);
  });

  test('debugFile is in the editor run menu', () => {
    const menus = vscode.extensions.getExtension(`${pkg.publisher}.${pkg.name}`)!.packageJSON.contributes.menus;
    const hit = (menus['editor/title/run'] as any[]).find(m => m.command === 'riscv-venus.debugFile');
    assert.ok(hit, 'missing from editor/title/run');
    assert.strictEqual(hit.when, 'resourceLangId == riscv');
  });
});
