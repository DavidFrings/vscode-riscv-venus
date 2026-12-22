import * as fs from 'fs';

/** Pure data layer of the Memory view: the extension builds this model, the webview only formats it. */

export type Segment = 'text' | 'data' | 'heap' | 'stack' | 'free';

export interface Segments { textBegin: number; textEnd: number; dataBegin: number; dataEnd: number; heapBegin: number; heapEnd: number; stackBegin: number; }

export interface MemorySource {
	/** 32-bit word at `addr` (any sign; the model reads it as unsigned little endian). */
	loadWord(addr: number): number;
	regs: Record<string, number>;
	pc: number;
	labels: Record<string, number>;
	segments: Segments;
	disasm(addr: number): string | undefined;
}

export interface MemoryRow {
	addr: number;
	/** 4 bytes in words mode, 16 in bytes mode, in memory order. */
	bytes: number[];
	segment: Segment;
	labels: string[];
	regs: string[];
	changed: boolean;
	disasm?: string;
}

/** Collapsed run of empty rows; `gapTo` is the last byte (inclusive). */
export interface GapRow { gapFrom: number; gapTo: number; segment: Segment; }

export interface MemoryView { anchor: number; rows: number; order: 'desc' | 'asc'; mode: 'words' | 'bytes'; followSp?: boolean; }

export interface MemoryModel {
	segments: Segments & { sp: number; gp: number; pc: number };
	rows: (MemoryRow | GapRow)[];
	order: 'desc' | 'asc';
	mode: 'words' | 'bytes';
	followSp: boolean;
	error?: string;
}

export const ABI_NAMES = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5',
	'a6', 'a7', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];

const MAX_ADDR = 0xFFFFFFFF;
/** Most empty rows of data, heap or stack read for one gap row; a longer run becomes several gap rows. 8192 words keep the default data tail up to the heap in one row. */
const MAX_RUN = 8192;
const NUM = '0[xX][0-9a-fA-F]+|\\d+';
const ADDRESS = new RegExp(`^\\s*([A-Za-z_.$][\\w.$]*|${NUM})\\s*(?:([+-])\\s*(${NUM}))?\\s*$`);

const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** Parses `0x…`, decimal, a register (`sp`, `x2`, `fp`), a label, each optionally followed by `+`/`-` a number. */
export function parseAddress(text: string, regs: Record<string, number>, labels: Record<string, number>): { addr: number } | { error: string } {
	if (!text.trim()) { return { error: 'Enter an address, a register or a label.' }; }
	const m = ADDRESS.exec(text);
	if (!m) { return { error: `Invalid address: ${text.trim()}` }; }
	const [, base, sign, offset] = m;
	let value: number | undefined;
	if (/^\d|^0[xX]/.test(base)) {
		value = Number(base);
	} else {
		const xReg = /^x(\d+)$/.exec(base);
		const reg = xReg ? ABI_NAMES[Number(xReg[1])] : base === 'fp' ? 's0' : base;
		value = reg !== undefined && own(regs, reg) ? regs[reg] >>> 0
			: own(labels, base) ? labels[base] : undefined;
		if (value === undefined) { return { error: `Unknown register or label: ${base}` }; }
	}
	if (sign) { value += (sign === '+' ? 1 : -1) * Number(offset); }
	if (!Number.isFinite(value) || value < 0 || value > MAX_ADDR) { return { error: `Address out of range: ${text.trim()}` }; }
	return { addr: value };
}

/**
 * Rows from `view.anchor` in display order: `desc` walks down (anchor row on top), `asc` walks up.
 * `sp` and `pc` always mark their row; other registers (not `zero`) only if they point into data, heap or stack,
 * or for `ra` into text, so counters and constants get no marker.
 * Four or more consecutive empty rows (outside text, zero, no label or register) of one segment become one gap row.
 * `prev` holds the word values of the last stop; a row is `changed` if one of its words differs.
 */
export function buildMemoryModel(src: MemorySource, view: MemoryView, prev?: Map<number, number>): MemoryModel {
	const size = view.mode === 'bytes' ? 16 : 4;
	const step = view.order === 'desc' ? -size : size;
	const rowOf = (a: number) => a - (a % size);
	const s = src.segments;
	const sp = (src.regs.sp ?? s.stackBegin) >>> 0;
	// an sp outside [heap end, 0x80000000) (sp = 0, sp moved into .data) does not stretch the stack down to it
	const stackLow = sp >= s.heapEnd && sp < 0x80000000 ? Math.min(sp, s.stackBegin) : s.stackBegin;
	// `.data_start` can move the data above the heap; below the heap the data segment reaches up to it
	const dataEnd = s.dataBegin < s.heapBegin ? Math.max(s.dataEnd, s.heapBegin) : s.dataEnd;

	const segmentOf = (a: number): Segment =>
		a >= s.textBegin && a < s.textEnd ? 'text'
			: a >= s.dataBegin && a < dataEnd ? 'data'
				: a >= s.heapBegin && a < s.heapEnd ? 'heap'
					: a >= stackLow && a < 0x80000000 ? 'stack' : 'free';

	const mark = (map: Map<number, string[]>, addr: number, name: string) => {
		const r = rowOf(addr >>> 0);
		map.set(r, [...(map.get(r) ?? []), name]);
	};
	const labelsAt = new Map<number, string[]>();
	for (const [name, addr] of Object.entries(src.labels)) { mark(labelsAt, addr, name); }
	const regsAt = new Map<number, string[]>();
	for (const [name, value] of Object.entries(src.regs)) {
		const seg = segmentOf(value >>> 0);
		if (name === 'sp' || (name !== 'zero' && seg !== 'free' && (seg !== 'text' || name === 'ra'))) { mark(regsAt, value, name); }
	}
	mark(regsAt, src.pc, 'pc');

	// Rows where the segment can change or that carry a mark; free space is skipped from one stop to the next.
	const stops = new Set<number>([0, rowOf(MAX_ADDR), ...labelsAt.keys(), ...regsAt.keys()]);
	for (const b of [s.textBegin, s.textEnd, s.dataBegin, dataEnd, s.heapBegin, s.heapEnd, stackLow, 0x80000000]) {
		stops.add(rowOf(b));
		if (b > 0) { stops.add(rowOf(b - 1)); }
	}
	const sortedStops = [...stops].sort((x, y) => step > 0 ? x - y : y - x);
	const nextStop = (a: number) => step > 0
		? sortedStops.find(x => x > a) ?? MAX_ADDR + 1
		: sortedStops.find(x => x < a) ?? -size;

	const words = (a: number) => {
		const w: number[] = [];
		for (let i = 0; i < size; i += 4) { w.push(src.loadWord(a + i) >>> 0); }
		return w;
	};
	const isEmpty = (a: number, seg: Segment) => seg !== 'text' && !labelsAt.has(a) && !regsAt.has(a)
		// shortcut: free space is assumed empty and never read, so stores outside the segments are hidden; read it if that matters
		&& (seg === 'free' || words(a).every(w => w === 0));
	const inRange = (a: number) => a >= 0 && a <= MAX_ADDR;

	const row = (a: number): MemoryRow => {
		const ws = words(a);
		const segment = segmentOf(a);
		const r: MemoryRow = {
			addr: a,
			bytes: ws.flatMap(w => [w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, w >>> 24]),
			segment,
			labels: labelsAt.get(a) ?? [],
			regs: regsAt.get(a) ?? [],
			changed: ws.some((w, i) => { const p = prev?.get(a + 4 * i); return p !== undefined && (p >>> 0) !== w; }),
		};
		if (segment === 'text' && size === 4) { r.disasm = src.disasm(a); }
		return r;
	};

	const rows: (MemoryRow | GapRow)[] = [];
	let a = rowOf(Math.min(Math.max(view.anchor, 0), MAX_ADDR));
	while (rows.length < view.rows && inRange(a)) {
		const seg = segmentOf(a);
		let b = a;
		let run = 0;
		while (inRange(b) && segmentOf(b) === seg && (seg === 'free' || run++ < MAX_RUN) && isEmpty(b, seg)) {
			b = seg === 'free' ? nextStop(b) : b + step;
		}
		if (Math.abs(b - a) >= 4 * size) {
			rows.push({ gapFrom: Math.min(a, b - step), gapTo: Math.max(a, b - step) + size - 1, segment: seg });
			a = b;
			continue;
		}
		for (const end = b === a ? a + step : b; a !== end && rows.length < view.rows; a += step) { rows.push(row(a)); }
	}

	return {
		segments: { ...s, sp, gp: (src.regs.gp ?? 0) >>> 0, pc: src.pc >>> 0 },
		rows,
		order: view.order,
		mode: view.mode,
		followSp: !!view.followSp,
	};
}

interface Cached { sim: unknown; labels: Record<string, number>; disasm: Map<number, string>; }
let cache: Cached | undefined;

/**
 * Labels (global and local) of `text`, assembled again like the diagnostics do, because the linked program keeps only
 * `.globl` labels. Empty when the text does not assemble or, without `.import`, its text or data size differs from
 * `linked` (the file changed since the debug start). Imported files contribute no labels.
 */
export function programLabels(text: string, linked: { textSize: number; dataSize: number }): Record<string, number> {
	const simulator = require('../runtime/riscvSimulator');
	const labels: Record<string, number> = {};
	const seg = simulator.venus_main.venusbackend.riscv.MemorySegments;
	const { STATIC_BEGIN, TEXT_BEGIN } = seg;
	try {
		const out = simulator.venus_main.venusbackend.assembler.Assembler.assemble_6hosri$(text);
		const stale = !/^\s*\.import\b/m.test(text) && (out.prog.textSize !== linked.textSize || out.prog.dataSize !== linked.dataSize);
		if (!out.errors.isEmpty() || stale) { return labels; }
		const it = out.prog.labels.entries.iterator();
		while (it.hasNext()) {
			const e = it.next();
			if (e.key.startsWith('Venus_Internal_Label-')) { continue; }
			// text labels are offsets from the text start, data labels absolute
			labels[e.key] = e.value >= seg.STATIC_BEGIN ? e.value : e.value + TEXT_BEGIN;
		}
	} catch {
		// no labels rather than no Memory view
	} finally {
		seg.STATIC_BEGIN = STATIC_BEGIN;
		seg.TEXT_BEGIN = TEXT_BEGIN;
	}
	return labels;
}

function fileLabels(file: string | undefined, linked: { textSize: number; dataSize: number }): Record<string, number> {
	try {
		// shortcut: the file is read at the first view update of a session, not at the debug start; a saved edit in
		// between that keeps text and data size (e.g. renamed label) gives wrong labels; hand the started text over if that matters
		return file ? programLabels(fs.readFileSync(file).toString(), linked) : {};
	} catch {
		return {};
	}
}

/** Reads the running simulator. Labels and disassembly are computed once per simulator instance. */
export function simulatorSource(): MemorySource {
	const simulator = require('../runtime/riscvSimulator');
	const driver = simulator.driver;
	const sim = driver.sim;
	const ms = simulator.venus_main.venusbackend.riscv.MemorySegments;
	if (!cache || cache.sim !== sim) {
		const instructions: { pc: number; basicCode: string; sourceFile: string }[] = driver.getInstructions();
		cache = {
			sim,
			labels: fileLabels(instructions[0]?.sourceFile, sim.linkedProgram.prog),
			disasm: new Map(instructions.map(i => [i.pc, i.basicCode])),
		};
	}
	const { labels, disasm } = cache;
	const regs: Record<string, number> = {};
	ABI_NAMES.forEach((name, id) => { regs[name] = Number(driver.getRegister(id)) >>> 0; });
	return {
		loadWord: addr => driver.loadWord(addr),
		regs,
		pc: sim.getPC() >>> 0,
		labels,
		segments: {
			textBegin: ms.TEXT_BEGIN,
			textEnd: ms.TEXT_BEGIN + sim.linkedProgram.prog.textSize,
			dataBegin: ms.STATIC_BEGIN,
			dataEnd: ms.STATIC_BEGIN + sim.linkedProgram.prog.dataSize,
			heapBegin: ms.HEAP_BEGIN,
			heapEnd: Number(sim.getHeapEnd()),
			stackBegin: ms.STACK_BEGIN,
		},
		disasm: addr => disasm.get(addr),
	};
}
