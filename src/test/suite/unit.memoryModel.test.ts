import * as assert from 'assert';
import { buildMemoryModel, MemoryRow, MemorySource, parseAddress, programLabels } from '../../memoryui/memoryModel';

suite('Memory address parser', () => {
  const regs = { zero: 0, sp: 0x7ffffff0, a0: 0x10000000 };
  const labels = { msg: 0x10000000, main: 0 };
  const addr = (text: string) => parseAddress(text, regs, labels);

  test('hex, decimal, registers and labels', () => {
    assert.deepStrictEqual(addr('0x10'), { addr: 16 });
    assert.deepStrictEqual(addr('16'), { addr: 16 });
    assert.deepStrictEqual(addr('sp'), { addr: 0x7ffffff0 });
    assert.deepStrictEqual(addr('x2'), { addr: 0x7ffffff0 });
    assert.deepStrictEqual(addr(' msg+4 '), { addr: 0x10000004 });
    assert.deepStrictEqual(addr('0x10-4'), { addr: 12 });
    assert.deepStrictEqual(addr('sp + 8'), { addr: 0x7ffffff8 });
  });

  test('invalid input gives an error and no address', () => {
    const unknown = addr('spp');
    assert.ok('error' in unknown && unknown.error.includes('spp'), JSON.stringify(unknown));
    assert.ok('error' in addr(''));
    assert.ok('error' in addr('0x10 +'));
    assert.ok('error' in addr('main-4'));
    assert.ok('error' in addr('0xFFFFFFFF+1'));
    assert.deepStrictEqual(addr('0xFFFFFFFF'), { addr: 0xFFFFFFFF });
    for (const inherited of ['toString', '__proto__', 'valueOf+4']) { assert.ok('error' in addr(inherited), inherited); }
  });
});

suite('Memory model', () => {
  const seg = { textBegin: 0, textEnd: 16, dataBegin: 0x10000000, dataEnd: 0x10000008, heapBegin: 0x10008000, heapEnd: 0x10008000, stackBegin: 0x7ffffff0 };

  function fakeSource(words: Record<number, number>, regs: Record<string, number> = {}, segments = seg): MemorySource {
    return {
      loadWord: a => words[a] ?? 0,
      regs: { zero: 0, sp: 0x7ffffff0, gp: 0x10008000, ...regs },
      pc: 0,
      labels: { main: 0, msg: 0x10000000 },
      segments,
      disasm: a => (a < seg.textEnd ? `inst@${a}` : undefined),
    };
  }
  const isRow = (r: unknown): r is MemoryRow => (r as MemoryRow).addr !== undefined;

  test('text rows carry disassembly, data rows labels and registers', () => {
    const src = fakeSource({ 0x10000000: 0x64636261 }, { a0: 0x10000000 });
    const text = buildMemoryModel(src, { anchor: 0, rows: 2, order: 'asc', mode: 'words' });
    const first = text.rows[0];
    assert.ok(isRow(first));
    assert.strictEqual(first.segment, 'text');
    assert.strictEqual(first.disasm, 'inst@0');
    assert.deepStrictEqual(first.labels, ['main']);
    assert.ok(first.regs.includes('pc'));
    assert.ok(!first.regs.includes('zero'));

    const data = buildMemoryModel(src, { anchor: 0x10000000, rows: 1, order: 'asc', mode: 'words' });
    const row = data.rows[0];
    assert.ok(isRow(row));
    assert.strictEqual(row.segment, 'data');
    assert.deepStrictEqual(row.labels, ['msg']);
    assert.ok(row.regs.includes('a0'));
    assert.deepStrictEqual(row.bytes, [0x61, 0x62, 0x63, 0x64]);
    assert.strictEqual(row.disasm, undefined);
  });

  test('changed marks only words that differ from the previous stop', () => {
    const src = fakeSource({ 0x10000000: 1, 0x10000004: 2 });
    const prev = new Map([[0x10000000, 1], [0x10000004, 3]]);
    const m = buildMemoryModel(src, { anchor: 0x10000000, rows: 2, order: 'asc', mode: 'words' }, prev);
    assert.deepStrictEqual(m.rows.map(r => isRow(r) && r.changed), [false, true]);
  });

  test('runs of zero words without labels or registers collapse into one gap row', () => {
    // data: one word at msg, then zeros up to 0x10000020 where t0 points, then zeros up to the heap
    const src = fakeSource({ 0x10000000: 7 }, { t0: 0x10000020 });
    const m = buildMemoryModel(src, { anchor: 0x10000000, rows: 4, order: 'asc', mode: 'words' });
    assert.ok(isRow(m.rows[0]) && m.rows[0].addr === 0x10000000);
    assert.deepStrictEqual(m.rows[1], { gapFrom: 0x10000004, gapTo: 0x1000001f });
    assert.ok(isRow(m.rows[2]) && m.rows[2].addr === 0x10000020 && m.rows[2].regs.includes('t0'));
    assert.deepStrictEqual(m.rows[3], { gapFrom: 0x10000024, gapTo: 0x10007fff });

    // fewer than four zero words stay as rows
    const short = buildMemoryModel(fakeSource({ 0x10000000: 7, 0x1000000c: 9 }), { anchor: 0x10000000, rows: 4, order: 'asc', mode: 'words' });
    assert.deepStrictEqual(short.rows.map(r => isRow(r) && r.addr), [0x10000000, 0x10000004, 0x10000008, 0x1000000c]);
  });

  test('descending order starts with the anchor at the top and skips free space quickly', () => {
    const src = fakeSource({ 0x7ffffff0: 5 });
    const m = buildMemoryModel(src, { anchor: 0x7ffffff0, rows: 3, order: 'desc', mode: 'words' });
    const [top, free, data] = m.rows;
    assert.ok(isRow(top) && top.addr === 0x7ffffff0 && top.segment === 'stack' && top.regs.includes('sp'));
    // free space between the heap end and the stack, then the zero tail of the data segment
    assert.deepStrictEqual(free, { gapFrom: 0x10008000, gapTo: 0x7fffffef });
    assert.deepStrictEqual(data, { gapFrom: 0x10000004, gapTo: 0x10007fff });
    assert.strictEqual(m.order, 'desc');
    assert.strictEqual(m.segments.sp, 0x7ffffff0);
  });

  test('registers mark rows only when they point into a segment', () => {
    // t0 is a loop counter, a1 points into free space, ra and gp are pointers
    const m = buildMemoryModel(fakeSource({}, { t0: 3, a1: 0x40000000, ra: 8, gp: 0x10000000 }), { anchor: 0, rows: 3, order: 'asc', mode: 'words' });
    assert.deepStrictEqual(m.rows.map(r => isRow(r) && r.regs), [['pc'], [], ['ra']]);
    const data = buildMemoryModel(fakeSource({}, { gp: 0x10000000 }), { anchor: 0x10000000, rows: 1, order: 'asc', mode: 'words' });
    assert.ok(isRow(data.rows[0]) && data.rows[0].regs.includes('gp'));
  });

  test('data moved above the heap by .data_start stays a data segment', () => {
    const moved = { ...seg, dataBegin: 0x20000000, dataEnd: 0x20000008 };
    const m = buildMemoryModel(fakeSource({ 0x20000004: 42 }, {}, moved), { anchor: 0x20000000, rows: 3, order: 'asc', mode: 'words' });
    const [first, second, rest] = m.rows;
    assert.ok(isRow(first) && first.addr === 0x20000000 && first.segment === 'data');
    assert.ok(isRow(second) && second.segment === 'data' && second.bytes[0] === 42);
    assert.ok(!isRow(rest) && rest.gapFrom === 0x20000008);
  });

  test('labels come from assembling the file again and are dropped when it no longer matches', () => {
    const text = '.data\nmsg: .asciiz "hi"\n.text\nmain:\n  la a0, msg\nloop:\n  j loop\n';
    const sizes = { textSize: 12, dataSize: 3 };
    assert.deepStrictEqual(programLabels(text, sizes), { msg: 0x10000000, main: 0, loop: 8 });
    assert.deepStrictEqual(programLabels(text + '  nop\n', sizes), {}, 'text size changed');
    assert.deepStrictEqual(programLabels(text + '  bogus a0\n', sizes), {}, 'assembler error');
  });

  test('bytes mode uses 16 byte rows', () => {
    const m = buildMemoryModel(fakeSource({ 0x10000004: 0x01020304 }), { anchor: 0x10000000, rows: 1, order: 'asc', mode: 'bytes' });
    const row = m.rows[0];
    assert.ok(isRow(row));
    assert.strictEqual(row.bytes.length, 16);
    assert.deepStrictEqual(row.bytes.slice(4, 8), [4, 3, 2, 1]);
  });
});
