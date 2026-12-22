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
    await resetSimulatorDefaults();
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

    await hook({ command: 'setMode', mode: 'words' });
    await hook({ command: 'goto', text: 'msg' });
    const asc = await hook({ command: 'setOrder', order: 'asc' });
    assert.ok(asc.rows.some((r: any) => r.labels?.includes('msg')), 'the order switch keeps the jump target in view');
  });

  test('a new session refreshes the open view at stop on entry', async function () {
    this.timeout(120000);
    s = await startSession(writeProgram(PROGRAM), { stopOnEntry: true });
    await s.waitFor('stopped');
    await vscode.commands.executeCommand('riscv-venus.openMemory');
    const first = await hook({ command: 'goto', text: 'msg' });
    assert.ok(first.rows.some((r: any) => r.labels?.includes('msg')));
    await s.stop();
    s = await startSession(writeProgram('.data\nother: .word 7\n.text\nstart:\nli a0, 10\necall\n'), { stopOnEntry: true });
    await s.waitFor('stopped');
    const rows = (await hook()).rows;
    const labels = rows.flatMap((r: any) => r.labels ?? []);
    assert.ok(!labels.includes('msg'), 'no label of the previous program: ' + labels.join());
    assert.ok(labels.includes('other') || labels.includes('start'), 'labels of the new program: ' + labels.join());
  });

  test('the setting opens the classic view; the switch keeps the address and never writes the setting', async function () {
    this.timeout(90000);
    const cfg = () => vscode.workspace.getConfiguration('riscv-venus');
    // before the session: a configuration change stops a running session
    await cfg().update('memoryView.layout', 'classic', vscode.ConfigurationTarget.Global);
    s = await startSession(writeProgram(PROGRAM), { stopOnEntry: true });
    await s.waitFor('stopped');
    await vscode.commands.executeCommand('riscv-venus.openMemory');
    const before = cfg().inspect('memoryView.layout');

    const classic = await hook({ command: 'moveMemoryLocation', memAddress: '10000000' });
    assert.strictEqual(classic.layout, 'classic');
    assert.strictEqual(classic.lines[6].rowAddr, 0x10000000, 'hex without 0x jumps as before');
    assert.deepStrictEqual(classic.lines[6].bytes, ['48', '69', '21', '0A']);

    const model = await hook({ command: 'setLayout', layout: 'new' });
    assert.strictEqual(model.layout, 'new');
    assert.ok(model.rows.findIndex((r: any) => r.addr === 0x10000000) > 0, 'address kept in the new view');

    const back = await hook({ command: 'setLayout', layout: 'classic' });
    assert.strictEqual(back.layout, 'classic');
    assert.strictEqual(back.lines[6].rowAddr, 0x10000000, 'address kept back in the classic view');
    assert.deepStrictEqual(cfg().inspect('memoryView.layout'), before, 'the switch does not write the setting');
  });
});
