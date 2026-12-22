import * as assert from 'assert';
import { buildMemoryList, buildMemoryModel, ListGap, ListRow, MemoryList, MemoryRow, MemorySource, parseAddress, programLabels, unfoldAround, unfoldNext } from '../../memoryui/memoryModel';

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
    assert.deepStrictEqual(m.rows[1], { gapFrom: 0x10000004, gapTo: 0x1000001f, segment: 'data' });
    assert.ok(isRow(m.rows[2]) && m.rows[2].addr === 0x10000020 && m.rows[2].regs.includes('t0'));
    assert.deepStrictEqual(m.rows[3], { gapFrom: 0x10000024, gapTo: 0x10007fff, segment: 'data' });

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
    assert.deepStrictEqual(free, { gapFrom: 0x10008000, gapTo: 0x7fffffef, segment: 'free' });
    assert.deepStrictEqual(data, { gapFrom: 0x10000004, gapTo: 0x10007fff, segment: 'data' });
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

  test('the walk reads a bounded number of words, whatever sp and the heap are', () => {
    const view = { anchor: 0x7ffffffc, rows: 30, order: 'desc' as const, mode: 'words' as const };
    // per row at most one run of MAX_RUN words is read (bound from memoryModel.ts), plus the row itself
    const bound = view.rows * (8192 + 1);
    const cases: [string, Record<string, number>, typeof seg][] = [
      ['sp = 0', { sp: 0 }, seg],
      ['sp in .data', { sp: 0x10000100 }, seg],
      ['1 MB zero heap', {}, { ...seg, heapEnd: 0x10008000 + 0x100000 }],
    ];
    for (const [name, regs, segments] of cases) {
      for (const order of ['desc', 'asc'] as const) {
        let calls = 0;
        // throws instead of counting on, so an unbounded walk fails fast instead of freezing the test host
        const src = { ...fakeSource({}, regs, segments), loadWord: () => { if (++calls > bound) { throw new Error(`${name} ${order}: more than ${bound} loadWord calls`); } return 0; } };
        const m = buildMemoryModel(src, { ...view, order, anchor: order === 'desc' ? 0x7ffffffc : 0x10008000 });
        assert.ok(m.rows.length > 0, name);
      }
    }
    // sp outside the stack area does not stretch the stack down to it
    const low = buildMemoryModel(fakeSource({}, { sp: 0x10000100 }), { anchor: 0x40000000, rows: 1, order: 'desc', mode: 'words' });
    assert.ok(!isRow(low.rows[0]) && low.rows[0].segment === 'free');
  });

  test('labels are found in CRLF files', () => {
    const text = '.data\r\nmsg: .asciiz "hi"\r\n.text\r\nmain:\r\n  la a0, msg\r\nloop:\r\n  j loop\r\n';
    assert.deepStrictEqual(programLabels(text, { textSize: 12, dataSize: 3 }), { msg: 0x10000000, main: 0, loop: 8 });
  });

  test('bytes mode uses 16 byte rows', () => {
    const m = buildMemoryModel(fakeSource({ 0x10000004: 0x01020304 }), { anchor: 0x10000000, rows: 1, order: 'asc', mode: 'bytes' });
    const row = m.rows[0];
    assert.ok(isRow(row));
    assert.strictEqual(row.bytes.length, 16);
    assert.deepStrictEqual(row.bytes.slice(4, 8), [4, 3, 2, 1]);
  });
});

suite('Memory list', () => {
  const seg = { textBegin: 0, textEnd: 16, dataBegin: 0x10000000, dataEnd: 0x10000008, heapBegin: 0x10008000, heapEnd: 0x10008000, stackBegin: 0x7ffffff0 };
  const opts = { width: 4 as const, labels: true, unfolded: [] as { from: number; to: number }[] };

  function fakeSource(words: Record<number, number>, regs: Record<string, number> = {}, segments = seg): MemorySource {
    return {
      loadWord: a => words[a] ?? 0,
      regs: { zero: 0, sp: 0x7ffffff4, gp: 0x10008000, ...regs },
      pc: 0,
      labels: { main: 0, msg: 0x10000000 },
      segments,
      disasm: a => (a < seg.textEnd ? `inst@${a}` : undefined),
    };
  }
  const isRow = (r: MemoryList['rows'][number]): r is ListRow => 'addr' in r;
  const isGap = (r: MemoryList['rows'][number]): r is ListGap => 'gapFrom' in r;
  const rowsOf = (m: MemoryList) => m.rows.filter(isRow);
  /** Lowest address of a row or gap; headings have none. */
  const lowOf = (r: MemoryList['rows'][number]) => isRow(r) ? r.addr : isGap(r) ? r.gapFrom : undefined;
  const assertDescending = (m: MemoryList) => {
    const items = m.rows.filter(r => !('heading' in r));
    for (let i = 1; i < items.length; i++) {
      const top = isRow(items[i]) ? (items[i] as ListRow).addr + m.width - 1 : (items[i] as ListGap).gapTo;
      assert.ok(top < lowOf(items[i - 1])!, `item ${i} at ${top.toString(16)} is not below ${lowOf(items[i - 1])!.toString(16)}`);
    }
  };

  test('lists everything below 0x80000000 in descending order down to 0x0', () => {
    const m = buildMemoryList(fakeSource({ 0x7ffffff8: 9, 0x10000000: 1 }), opts);
    assertDescending(m);
    const items = m.rows.filter(r => !('heading' in r));
    assert.ok(isRow(items[0]) && items[0].addr < 0x80000000 && items[0].addr === 0x7ffffffc);
    assert.strictEqual(lowOf(items[items.length - 1]), 0);
    assert.ok(!m.truncated);
  });

  test('a heading comes before the first row of each segment, none for free space', () => {
    const m = buildMemoryList(fakeSource({ 0x10000000: 1 }), opts);
    const headings = m.rows.flatMap((r, i) => 'heading' in r ? [[r.heading, i] as const] : []);
    assert.deepStrictEqual(headings.map(h => h[0]), ['stack', 'data', 'text']);
    for (const [name, i] of headings) {
      const next = m.rows[i + 1];
      assert.ok(!('heading' in next) && next.segment === name, name);
      const prev = m.rows[i - 1];
      assert.ok(!prev || ('segment' in prev && prev.segment !== name), name);
    }
  });

  test('width 1, 2 and 4 give rows of that many bytes, aligned to the width', () => {
    const src = fakeSource({ 0x10000000: 0x64636261, 0x10000004: 0x01020304 });
    for (const width of [1, 2, 4] as const) {
      const rows = rowsOf(buildMemoryList(src, { ...opts, width }));
      assert.ok(rows.length > 0);
      for (const r of rows) {
        assert.strictEqual(r.bytes.length, width, `${width}`);
        assert.strictEqual(r.addr % width, 0, `${width}`);
      }
      const at = (a: number) => rows.find(r => r.addr === a)!;
      if (width === 1) { assert.deepStrictEqual([0, 1, 2, 3].map(i => at(0x10000000 + i).bytes[0]), [0x61, 0x62, 0x63, 0x64]); }
      if (width === 2) { assert.deepStrictEqual(at(0x10000002).bytes, [0x63, 0x64]); }
    }
    // an unaligned sp is in the row that contains it
    const odd = rowsOf(buildMemoryList(fakeSource({}, { sp: 0x7ffffff5 }), { ...opts, width: 2 })).filter(r => r.sp);
    assert.deepStrictEqual(odd.map(r => r.addr), [0x7ffffff4]);
  });

  test('disassembly only in text at width 4', () => {
    const src = fakeSource({ 0x10000000: 1 });
    const words = rowsOf(buildMemoryList(src, opts));
    assert.ok(words.filter(r => r.segment === 'text').every(r => r.disasm === `inst@${r.addr}`));
    assert.ok(words.filter(r => r.segment !== 'text').every(r => r.disasm === undefined));
    for (const width of [1, 2] as const) {
      assert.ok(rowsOf(buildMemoryList(src, { ...opts, width })).every(r => r.disasm === undefined), `${width}`);
    }
  });

  test('labels are empty when the label column is off', () => {
    const src = fakeSource({ 0x10000000: 1 });
    assert.deepStrictEqual(rowsOf(buildMemoryList(src, opts)).find(r => r.addr === 0x10000000)!.labels, ['msg']);
    assert.ok(rowsOf(buildMemoryList(src, { ...opts, labels: false })).every(r => r.labels.length === 0));
  });

  test('exactly one row is marked as sp and it contains sp', () => {
    for (const sp of [0x7ffffff4, 0x7ffffff6, 0x10000100, 0x40000000, 0]) {
      const marked = rowsOf(buildMemoryList(fakeSource({}, { sp }), opts)).filter(r => r.sp);
      assert.strictEqual(marked.length, 1, sp.toString(16));
      assert.ok(marked[0].addr <= sp && sp < marked[0].addr + 4, sp.toString(16));
    }
  });

  test('zero runs in data are data gaps, the space up to the stack is free', () => {
    const m = buildMemoryList(fakeSource({ 0x10000000: 7 }), opts);
    const gaps = m.rows.filter(isGap);
    assert.deepStrictEqual(gaps.find(g => g.segment === 'free' && g.gapTo === 0x7fffffef), { gapFrom: 0x10008000, gapTo: 0x7fffffef, segment: 'free' });
    assert.deepStrictEqual(gaps.find(g => g.segment === 'data'), { gapFrom: 0x10000004, gapTo: 0x10007fff, segment: 'data' });
  });

  test('unfoldNext shows the top 50 rows of a gap, the rest stays one gap', () => {
    const src = fakeSource({ 0x10000000: 7 });
    const gap = buildMemoryList(src, opts).rows.filter(isGap).find(g => g.segment === 'data')!;
    assert.deepStrictEqual(unfoldNext(gap, 4), { from: 0x10007fff - 199, to: 0x10007fff });
    const m = buildMemoryList(src, { ...opts, unfolded: [unfoldNext(gap, 4)] });
    assertDescending(m);
    const rows = rowsOf(m).filter(r => r.segment === 'data' && r.addr > 0x10000000);
    assert.strictEqual(rows.length, 50);
    assert.strictEqual(rows[0].addr, 0x10007ffc);
    assert.deepStrictEqual(m.rows.filter(isGap).filter(g => g.segment === 'data'), [{ gapFrom: 0x10000004, gapTo: 0x10007f37, segment: 'data' }]);
  });

  test('unfoldAround in the free gap shows 50 rows with a gap on each side', () => {
    assert.deepStrictEqual(unfoldAround(0x40000000, 4), { from: 0x40000000 - 100, to: 0x40000000 + 99 });
    assert.deepStrictEqual(unfoldAround(2, 4), { from: 0, to: 199 });
    assert.deepStrictEqual(unfoldAround(0x7fffffff, 4), { from: 0x80000000 - 200, to: 0x7fffffff });
    const m = buildMemoryList(fakeSource({}), { ...opts, unfolded: [unfoldAround(0x40000000, 4)] });
    assertDescending(m);
    const free = m.rows.filter(r => 'segment' in r && r.segment === 'free' && lowOf(r)! >= 0x10008000);
    assert.strictEqual(free.filter(isRow).length, 50);
    assert.deepStrictEqual(free.filter(isGap), [
      { gapFrom: 0x40000064, gapTo: 0x7fffffef, segment: 'free' },
      { gapFrom: 0x10008000, gapTo: 0x3fffff9b, segment: 'free' },
    ]);
    assert.ok(m.rows.length < 200, `${m.rows.length}`);
  });

  test('overlapping and duplicate intervals give no duplicate rows', () => {
    const a = unfoldAround(0x40000000, 4);
    const unfolded = [a, a, { from: a.from + 40, to: a.to + 400 }, { from: 0x10007f00, to: 0x10008100 }, { from: 0x7ffffff0, to: 0xffffffff }];
    for (const width of [1, 2, 4] as const) {
      const m = buildMemoryList(fakeSource({ 0x10000000: 7 }), { ...opts, width, unfolded });
      assertDescending(m);
      const addrs = rowsOf(m).map(r => r.addr);
      assert.strictEqual(new Set(addrs).size, addrs.length);
      assert.ok(addrs.every(x => x < 0x80000000));
    }
  });

  test('the walk reads a bounded number of words, the unscanned rest is a gap', () => {
    const cases: [string, Record<string, number>, typeof seg][] = [
      ['sp = 0', { sp: 0 }, seg],
      ['sp in .data', { sp: 0x10000100 }, seg],
      ['64 MB zero heap', {}, { ...seg, heapEnd: 0x10008000 + 0x4000000 }],
    ];
    for (const [name, regs, segments] of cases) {
      let calls = 0;
      const src = { ...fakeSource({}, regs, segments), loadWord: () => { calls++; return 0; } };
      const m = buildMemoryList(src, opts);
      const bound = 1048576 * 4 + 8193 * m.rows.length;
      assert.ok(calls <= bound, `${name}: ${calls} loadWord calls > ${bound}`);
      assertDescending(m);
      if (name.startsWith('64 MB')) {
        const rest = m.rows.filter(isGap).filter(g => g.unscanned);
        assert.deepStrictEqual(rest, [{ gapFrom: 0x10008000, gapTo: 0x10008000 + 0x4000000 - 0x400000 - 1, segment: 'heap', unscanned: true }]);
      }
    }
  });

  test('the list stops at 20,000 rows and says so', () => {
    const src = { ...fakeSource({}, {}, { ...seg, dataEnd: 0x10100000, heapBegin: 0x10100000, heapEnd: 0x10100000 }), loadWord: () => 1 };
    const m = buildMemoryList(src, opts);
    assert.ok(m.truncated);
    assert.ok(m.rows.length <= 20000);
  });

  test('changed compares the containing word with the last stop, seen records the listed words', () => {
    const src = fakeSource({ 0x10000000: 1, 0x10000004: 0x0201 });
    const prev = new Map([[0x10000000, 1], [0x10000004, 3]]);
    const seen = new Map<number, number>();
    const rows = rowsOf(buildMemoryList(src, { ...opts, width: 1 }, prev, seen));
    const at = (a: number) => rows.find(r => r.addr === a)!;
    assert.deepStrictEqual([0x10000000, 0x10000004, 0x10000005].map(a => at(a).changed), [false, true, true]);
    assert.strictEqual(seen.get(0x10000004), 0x0201);
    assert.strictEqual(seen.get(0x10000000), 1);
  });

  test('a store into a folded zero run is listed as changed at the next stop', () => {
    const seen = new Map<number, number>();
    const first = buildMemoryList(fakeSource({ 0x10000000: 7 }), opts, undefined, seen);
    assert.ok(!rowsOf(first).some(r => r.addr === 0x10000008), 'arr+4 folded at the first stop');
    const rows = rowsOf(buildMemoryList(fakeSource({ 0x10000000: 7, 0x10000008: 7 }), opts, seen));
    assert.deepStrictEqual(rows.filter(r => r.segment === 'data').map(r => [r.addr, r.changed]), [[0x10000008, true], [0x10000004, false], [0x10000000, false]]);
  });

  test('a word cleared to zero stays listed as changed instead of folding', () => {
    const seen = new Map<number, number>();
    buildMemoryList(fakeSource({ 0x10000000: 7, 0x10000010: 5 }), opts, undefined, seen);
    assert.strictEqual(seen.get(0x10000010), 5);
    const m = buildMemoryList(fakeSource({ 0x10000000: 7 }), opts, seen);
    const cleared = rowsOf(m).find(r => r.addr === 0x10000010);
    assert.ok(cleared && cleared.changed && cleared.bytes.every(b => b === 0));
    assertDescending(m);
  });

  test('no heading is left without an item at the 20,000 cap', () => {
    // stack heading + 4 rows, free gap, data heading + 19,991 rows, free gap: the text heading would be item 20,000
    const dataEnd = 0x10000000 + 19991 * 4;
    const src = { ...fakeSource({}, {}, { ...seg, dataEnd, heapBegin: dataEnd, heapEnd: dataEnd }), loadWord: () => 1 };
    const m = buildMemoryList(src, opts);
    assert.ok(m.truncated);
    assert.strictEqual(m.rows.length, 19999);
    assert.ok(!('heading' in m.rows[m.rows.length - 1]));
  });

  test('other widths are rejected', () => {
    assert.throws(() => buildMemoryList(fakeSource({}), { ...opts, width: 8 as unknown as 4 }));
  });
});
