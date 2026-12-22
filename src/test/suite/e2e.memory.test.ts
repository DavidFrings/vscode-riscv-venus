import * as assert from 'assert';
import * as vscode from 'vscode';
import { resetSimulatorDefaults, startSession, writeProgram, TestSession } from './helpers/session';

const pkg = require('../../../package.json');
// Venus knows .asciiz, not .asciz
const PROGRAM = '.data\nmsg: .asciiz "Hi!\\n"\n.text\nmain:\nla a0, msg\nli a0, 10\necall\n';

/** Sends `message` to the open Memory view (bundled extension) and returns the model it posted last. */
const hook = (message?: any): Thenable<any> => vscode.commands.executeCommand('riscv-venus.memoryTestHook', message);

suite('E2E: Memory view', () => {
  let s: TestSession | undefined;
  setup(async () => {
    await resetSimulatorDefaults();
    await vscode.extensions.getExtension(`${pkg.publisher}.${pkg.name}`)!.activate();
  });
  teardown(async () => {
    await s?.stop();
    s = undefined;
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  test('goto a label shows its row, an unknown name posts an error', async function () {
    this.timeout(90000);
    s = await startSession(writeProgram(PROGRAM), { stopOnEntry: true });
    await s.waitFor('stopped');
    await vscode.commands.executeCommand('riscv-venus.openMemory');

    const model = await hook({ command: 'goto', text: 'msg' });
    const first = model.rows[0];
    assert.strictEqual(first.segment, 'data');
    assert.strictEqual(first.addr, 0x10000000);
    assert.deepStrictEqual(first.labels, ['msg']);
    assert.deepStrictEqual(first.bytes, [0x48, 0x69, 0x21, 0x0a]);
    assert.strictEqual(model.error, undefined);

    const bad = await hook({ command: 'goto', text: 'spp' });
    assert.match(bad.error, /spp/);
    assert.strictEqual(bad.rows[0].addr, 0x10000000, 'an error does not jump');

    const down = await hook({ command: 'scroll', rows: 1 });
    assert.ok(down.rows[0].addr < 0x10000000 || down.rows[0].gapTo < 0x10000000, 'descending: down shows lower addresses');
    assert.strictEqual((await hook({ command: 'scroll', rows: -1 })).rows[0].addr, 0x10000000);

    const bytes = await hook({ command: 'setMode', mode: 'bytes' });
    assert.strictEqual(bytes.rows[0].bytes.length, 16);
  });
});
