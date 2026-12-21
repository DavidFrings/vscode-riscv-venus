import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import simulator = require('../../runtime/riscvSimulator');
import { VenusRuntime, VenusSettings } from '../../venusRuntime';

// Inline instead of a data file: loadProgram writes a temp file anyway, and src/test stays out of the .vsix.
const CALLS = [
  'main:',              // 1
  '    jal ra, f',      // 2
  '    la t0, h',       // 3 (two instructions)
  '    jalr ra, 0(t0)', // 4
  '    li a0, 10',      // 5
  '    ecall',          // 6
  'f:',                 // 7
  '    addi sp, sp, -4',// 8
  '    sw ra, 0(sp)',   // 9
  '    jal ra, g',      // 10
  '    lw ra, 0(sp)',   // 11
  '    addi sp, sp, 4', // 12
  '    ret',            // 13
  'g:',                 // 14
  '    ret',            // 15
  'h:',                 // 16
  '    ret',            // 17
  ''].join('\n');

async function loadProgram(source: string, settings: Partial<VenusSettings> = {}): Promise<VenusRuntime> {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'venus-')), 'test.s');
  fs.writeFileSync(file, source);
  const rt = new VenusRuntime();
  // the simulator settings are global, so always set mutableText explicitly
  rt.assemble(file, 'test.s', Object.assign(new VenusSettings(), { mutableText: false }, settings));
  return rt;
}

function nextEvent(rt: VenusRuntime, ...names: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { off(); reject(new Error('timeout waiting for ' + names)); }, 10000);
    const handlers = names.map(n => [n, () => { off(); resolve(n); }] as const);
    const off = () => { clearTimeout(timer); handlers.forEach(([n, h]) => rt.removeListener(n, h)); };
    handlers.forEach(([n, h]) => rt.once(n, h));
  });
}

const topLine = (rt: VenusRuntime) => rt.stack(0, 0).frames[0].line;

suite('VenusRuntime call stack', () => {
  test('table basicCode equals disassembly for every instruction', async () => {
    const rt = await loadProgram(CALLS);
    const table = rt.getPcToAssemblyLine();
    let checked = 0;
    for (let i = 0; i < 200 && !simulator.driver.isFinished(); i++) {
      const pc = simulator.driver.sim.getPC();
      const entry = table.get(pc);
      assert.ok(entry, 'pc ' + pc + ' missing from table');
      assert.strictEqual(entry!.basicCode, simulator.driver.getCurrentInstruction().basicCode);
      checked++;
      rt.step();
    }
    assert.ok(checked === 14, 'only checked ' + checked);
  });

  test('stack frames match reference', async () => {
    const rt = await loadProgram(CALLS);
    rt.start(true);
    const seen: any[] = [];
    for (let i = 0; i < 200 && !simulator.driver.isFinished(); i++) {
      rt.step();
      seen.push(rt.stack(0, 0).frames.map(f => [f.name, f.line]));
    }
    assert.deepStrictEqual(seen, EXPECTED);
  });

  test('stepOver a jal stops after the call returns', async () => {
    const rt = await loadProgram(CALLS);
    rt.start(true);
    assert.strictEqual(topLine(rt), 2);
    const done = nextEvent(rt, 'stopOnStep', 'end');
    rt.stepOver();
    assert.strictEqual(await done, 'stopOnStep');
    assert.strictEqual(topLine(rt), 3);
  });

  test('stepOut returns to caller', async () => {
    const rt = await loadProgram(CALLS);
    rt.start(true);
    for (let i = 0; i < 4; i++) { rt.step(); }
    assert.strictEqual(topLine(rt), 15); // inside g
    const done = nextEvent(rt, 'stopOnStep', 'end');
    rt.stepOut();
    assert.strictEqual(await done, 'stopOnStep');
    assert.strictEqual(topLine(rt), 11); // after jal ra, g in f
  });

  test('falls back to disassembly when mutableText is on', async () => {
    const count = async (mutableText: boolean) => {
      const rt = await loadProgram(CALLS, { mutableText });
      rt.start(true);
      const driver: any = simulator.driver;
      const orig = driver.getCurrentInstruction;
      let n = 0;
      driver.getCurrentInstruction = function (this: any, ...a: any[]) { n++; return orig.apply(this, a); };
      try { rt.step(); } finally { driver.getCurrentInstruction = orig; }
      return n;
    };
    assert.ok(await count(true) >= 1);
    assert.strictEqual(await count(false), 0);
  });
});
const EXPECTED: any[] = [[["addi x2 x2 -4",8],["jal x1 24",2]],[["sw x1 0(x2)",9],["jal x1 24",2]],[["jal x1 16",10],["jal x1 24",2]],[["jalr x0 x1 0",15],["jal x1 16",10],["jal x1 24",2]],[["lw x1 0(x2)",11],["jal x1 24",2]],[["addi x2 x2 4",12],["jal x1 24",2]],[["jalr x0 x1 0",13],["jal x1 24",2]],[["auipc x5 0",3]],[["addi x5 x5 48",3]],[["jalr x1 x5 0",4]],[["jalr x0 x1 0",17],["jalr x1 x5 0",4]],[["addi x10 x0 10",5]],[["ecall",6]],[["error",0]]];
