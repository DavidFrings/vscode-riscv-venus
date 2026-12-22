import * as assert from 'assert';
import * as vscode from 'vscode';
import { resetSimulatorDefaults, startSession, TestSession, writeProgram } from './helpers/session';

suite('E2E harness', () => {
  let current: TestSession | undefined;

  setup(() => resetSimulatorDefaults());
  teardown(async () => {
    await current?.stop();
    current = undefined;
    resetSimulatorDefaults();
  });

  test('smoke: program runs to terminated', async function () {
    this.timeout(90000);
    current = await startSession(writeProgram('li a0, 10\necall\n'));
    await current.waitFor('terminated');
  });

  test('events before wait are not lost', async function () {
    this.timeout(90000);
    current = await startSession(writeProgram('li a0, 10\necall\n'), { stopOnEntry: true });
    await current.waitFor('stopped', b => b.reason === 'entry');
    // the entry stop is long recorded; a later wait must still resolve from the buffer
    await current.waitFor('stopped', b => b.reason === 'entry', 1000);
  });

  test('teardown stops a running session', async function () {
    this.timeout(90000);
    current = await startSession(writeProgram('main:\n  j main\n'));
    await current.stop();
    assert.strictEqual(vscode.debug.activeDebugSession, undefined);
  });
});
