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
    const at = model.rows.findIndex((r: any) => r.labels?.includes('msg'));
    assert.ok(at >= 0, 'msg row shown');
    const msg = model.rows[at];
    assert.strictEqual(msg.segment, 'data');
    assert.strictEqual(msg.addr, 0x10000000);
    assert.deepStrictEqual(msg.bytes, [0x48, 0x69, 0x21, 0x0a]);
    assert.strictEqual(model.error, undefined);

    const bad = await hook({ command: 'goto', text: 'spp' });
    assert.match(bad.error, /spp/);
    assert.deepStrictEqual(bad.rows, model.rows, 'an error does not jump');

    const down = await hook({ command: 'scroll', rows: 1 });
    assert.notDeepStrictEqual(down.rows[0], model.rows[0], 'scrolling moves the view');
    assert.deepStrictEqual((await hook({ command: 'scroll', rows: -1 })).rows[0], model.rows[0]);

    const sp = await hook({ command: 'goto', text: 'sp' });
    assert.ok(sp.rows.findIndex((r: any) => r.regs?.includes('sp')) > 0, 'rows above sp are shown');

    const bytes = await hook({ command: 'setMode', mode: 'bytes' });
    assert.ok(bytes.rows.some((r: any) => r.bytes?.length === 16));
  });
});
