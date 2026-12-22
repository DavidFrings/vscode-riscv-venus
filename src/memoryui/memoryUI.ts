import * as vscode from 'vscode';
import { VenusWebviewPanel } from '../webview/venusWebviewPanel';
import { buildMemoryModel, parseAddress, simulatorSource, MemoryModel, MemorySource, MemoryView } from './memoryModel';

const MAX_ROWS = 200;

/**
 * Manages the Memory view: the extension builds the model (memoryModel.ts), the webview only formats it.
 */
export class MemoryUI extends VenusWebviewPanel {
	/**
	 * Track the current panel. Only allow a single panel to exist at a time.
	 */
	public static instance: MemoryUI | undefined;

	public static readonly viewType = 'venusUI';
	private static _extensionUri: vscode.Uri;

	/** Top of the stack in descending order, so the first view shows stack, data and text. */
	private view: MemoryView = { anchor: 0x7FFFFFFC, rows: 30, order: 'desc', mode: 'words', followSp: false };
	/** Word values at the previous stop, and the ones read since the current stop (for `changed`). */
	private prevStop = new Map<number, number>();
	private seen = new Map<number, number>();
	/** Bring `sp` into view at the next build (set by a stop or by switching follow on). */
	private followPending = false;
	/** Wheel rows not applied yet (scrolling is throttled through `schedule()`). */
	private pendingScroll = 0;
	/** Parse error of the last `goto`, sent once. */
	private error: string | undefined;
	private lastModel: MemoryModel | undefined;
	/** Template of the open panel; the setting picks it when the panel opens, the button in the view switches it. */
	private layout: 'new' | 'classic' = 'new';
	private classic = new ClassicState();
	private lastClassic: any;
	/** Address the user went to (goto or classic view): stays in the middle on resize and across switches; scrolling or following sp drops it. */
	private keep: number | undefined;

	public static getInstance(): MemoryUI {
		if (!MemoryUI.instance) {
			MemoryUI.instance = new MemoryUI();
		}
		return MemoryUI.instance;
	}

	/** Closes the old instance if available and opens a new one */
	public static createNewInstance(extensionUri: vscode.Uri): MemoryUI {
		MemoryUI.instance?.dispose();
		MemoryUI._extensionUri = extensionUri;
		MemoryUI.instance = new MemoryUI();
		return MemoryUI.instance;
	}

	private constructor() {
		super({
			viewType: MemoryUI.viewType,
			title: 'Memory',
			extensionUri: MemoryUI._extensionUri,
			dir: 'memoryui',
			name: 'memoryNew'
		});
	}

	public dispose() {
		MemoryUI.instance = undefined;
		super.dispose();
	}

	public show(column?: vscode.ViewColumn, preserveFocus?: boolean) {
		if (!this.panel) {
			this.layout = vscode.workspace.getConfiguration('riscv-venus').get('memoryView.layout') === 'classic' ? 'classic' : 'new';
			this.setTemplate(TEMPLATES[this.layout]);
		}
		super.show(column, preserveFocus);
	}

	/** Called on every stop. */
	public update() {
		// a hidden panel read nothing since the last stop: keep comparing against the stop it last showed
		if (this.seen.size) {
			this.prevStop = this.seen;
			this.seen = new Map();
		}
		this.followPending = !!this.view.followSp;
		if (this.panel?.visible) { this.postState(); }
	}

	/** A new session starts: nothing counts as changed against the old one. */
	public resetMemory() {
		this.prevStop = new Map();
		this.seen = new Map();
		this.keep = undefined;
		// a stop on entry posts no update: show the new program now (called after it is assembled); also when hidden,
		// since the panel may not count as visible while the debugger opens the source
		if (this.panel) { this.schedule(); }
	}

	/** Test hook (e2e tests reach the bundled view only through a command): handles `message`, returns the last model. */
	public testMessage(message?: any): any {
		if (message) { this.onMessage(message); }
		this.flush();
		return { layout: this.layout, ...(this.layout === 'classic' ? this.lastClassic : this.lastModel) };
	}

	protected postState() {
		if (this.layout === 'classic') {
			this.lastClassic = this.classic.message();
			this.post(this.lastClassic);
			return;
		}
		const model = this.build();
		this.lastModel = model;
		this.post({ command: 'loadState', model });
	}

	protected onMessage(m: any) {
		switch (m?.command) {
			case 'goto': {
				const src = this.source();
				const r = src ? parseAddress(String(m.text ?? ''), src.regs, src.labels) : { error: 'No program loaded.' };
				if ('error' in r) {
					this.error = r.error;
				} else {
					this.keep = r.addr;
					this.view.anchor = this.centred(src!, r.addr);
				}
				break;
			}
			case 'scroll':
				this.keep = undefined;
				this.pendingScroll += Math.trunc(Number(m.rows)) || 0;
				this.schedule();
				return;
			case 'setMode':
			case 'setOrder': {
				const src = this.source();
				const mid = this.middle(src);
				if (m.mode === 'words' || m.mode === 'bytes') { this.view.mode = m.mode; }
				if (m.order === 'desc' || m.order === 'asc') { this.view.order = m.order; }
				if (src) { this.view.anchor = this.centred(src, mid); }
				break;
			}
			case 'followSp':
				this.view.followSp = this.followPending = !!m.on;
				break;
			case 'setRows': {
				const n = Math.trunc(Number(m.rows));
				if (n >= 1) { this.view.rows = Math.min(n, MAX_ROWS); }
				const src = this.keep === undefined ? undefined : this.source();
				if (src) { this.view.anchor = this.centred(src, this.keep!); }
				break;
			}
			case 'setLayout':
				if ((m.layout === 'new' || m.layout === 'classic') && m.layout !== this.layout) { this.switchLayout(m.layout); }
				break;
			case 'ready':
				break;
			// classic view
			case 'moveMemoryJump':
				this.classic.address = SEGMENT_STARTS.get(m.segment) ?? 0;
				break;
			case 'moveMemoryLocation':
				this.classic.address = parseInt(m.memAddress, 16) || 0; // TODO parse with utils.kt's userStringToInt()
				break;
			case 'moveMemoryUp':
			case 'moveMemoryDown': {
				const bytes = this.classic.bytesPerRow * CLASSIC_CONTEXT * (m.command === 'moveMemoryUp' ? 1 : -1);
				if (this.classic.address + bytes < 0) { return; }
				this.classic.address += bytes;
				break;
			}
			case 'updateDisplayType':
				if (FORMATTERS.has(m.displayType)) { this.classic.displayType = m.displayType; }
				break;
			case 'updateBytesPerRow':
				if ([1, 2, 4].includes(Number(m.bytesPerRow))) { this.classic.bytesPerRow = Number(m.bytesPerRow); }
				break;
			default:
				return;
		}
		this.postState();
	}

	private source(): MemorySource | undefined {
		try {
			const src = simulatorSource();
			// the driver keeps an empty program until the first session loads one
			return src.segments.textEnd > src.segments.textBegin ? src : undefined;
		} catch {
			// no session yet or no program loaded: the view stays empty
			return undefined;
		}
	}

	private build(): MemoryModel {
		const src = this.source();
		let model: MemoryModel;
		if (!src) {
			const segments = { textBegin: 0, textEnd: 0, dataBegin: 0, dataEnd: 0, heapBegin: 0, heapEnd: 0, stackBegin: 0, sp: 0, gp: 0, pc: 0 };
			model = { segments, rows: [], order: this.view.order, mode: this.view.mode, followSp: !!this.view.followSp };
		} else {
			if (this.pendingScroll) { this.view.anchor = this.moved(src, this.view.anchor, this.pendingScroll); }
			model = buildMemoryModel(src, this.view, this.prevStop);
			if (this.followPending && !model.rows.some(r => 'addr' in r && r.regs.includes('sp'))) {
				this.keep = undefined;
				this.view.anchor = this.centred(src, model.segments.sp);
				model = buildMemoryModel(src, this.view, this.prevStop);
			}
			for (const r of model.rows) {
				if (!('addr' in r)) { continue; }
				const b = r.bytes;
				for (let i = 0; i < b.length; i += 4) {
					this.seen.set(r.addr + i, (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0);
				}
			}
		}
		this.followPending = false;
		this.pendingScroll = 0;
		if (this.error) { model.error = this.error; this.error = undefined; }
		return model;
	}

	/** Switches the open panel's template; the address in the middle of the view stays. Never writes the setting. */
	private switchLayout(layout: 'new' | 'classic') {
		const src = this.source();
		if (layout === 'classic') {
			this.classic.address = this.middle(src);
		} else {
			this.keep = this.classic.address >>> 0;
			this.view.anchor = src ? this.centred(src, this.keep) : this.keep;
		}
		this.layout = layout;
		this.setTemplate(TEMPLATES[layout]);
	}

	/** Address in the middle of the view: the last jump target, else the middle row. */
	private middle(src: MemorySource | undefined): number {
		return this.keep ?? (src ? this.moved(src, this.view.anchor, Math.floor(this.view.rows / 2)) : this.view.anchor);
	}

	/** First row that shows `addr` in the middle of the view. */
	private centred(src: MemorySource, addr: number): number {
		return this.moved(src, addr, -Math.floor(this.view.rows / 2));
	}

	/** First row `n` display rows below `from` (above if negative); a gap counts as one row. */
	private moved(src: MemorySource, from: number, n: number): number {
		if (!n) { return from; }
		const desc = this.view.order === 'desc';
		const size = this.view.mode === 'bytes' ? 16 : 4;
		// walk from `from` towards the target: down the display follows the display order
		const walk = buildMemoryModel(src, { ...this.view, anchor: from, rows: Math.abs(n) + 1, order: desc === n > 0 ? 'desc' : 'asc' });
		const r = walk.rows[Math.min(Math.abs(n), walk.rows.length - 1)];
		if (!r) { return from; }
		return 'addr' in r ? r.addr : desc ? r.gapTo + 1 - size : r.gapFrom;
	}
}

const TEMPLATES = { new: 'memoryNew', classic: 'memoryClassic' };

/** Start addresses of the classic view's "Jump to" choices. */
const SEGMENT_STARTS = new Map([['Text', 0x0000_0000], ['Data', 0x1000_0000], ['Heap', 0x1000_8000], ['Stack', 0x7fff_fff0]]);

const toHex = (b: number) => (b >>> 0).toString(16).toUpperCase().padStart(2, '0');
/** Byte formatters of the classic view's "Display Format" choices. */
const FORMATTERS = new Map<string, (byte: number) => string>([
	['Hex', toHex],
	['Binary', b => (b >>> 0).toString(2).padStart(8, '0')],
	['Decimal', b => Int8Array.of(b)[0].toString(10)],
	['Unsigned', b => (b >>> 0).toString(10)],
	['ASCII', b => b < 32 || 126 < b ? '0x' + toHex(b) : String.fromCharCode(b >>> 0)],
]);
/** Rows above and below the classic view's address. */
const CLASSIC_CONTEXT = 6;

/** Classic view: 13 rows around `address`, read byte by byte from the simulator. */
class ClassicState {
	public address = 0;
	public displayType = 'Hex';
	public bytesPerRow = 4;

	public message() {
		const simulator = require('../runtime/riscvSimulator');
		this.address = this.address >>> 2 << 2;
		const format = FORMATTERS.get(this.displayType)!;
		const lines: { rowIdx: number; rowAddr: number; bytes: string[] }[] = [];
		for (let rowIdx = -CLASSIC_CONTEXT; rowIdx <= CLASSIC_CONTEXT; rowIdx++) {
			const rowAddr = this.address + this.bytesPerRow * rowIdx;
			const bytes = Array.from({ length: this.bytesPerRow }, (_, i) => format(simulator.driver.loadByte(rowAddr + i)));
			lines.push({ rowIdx, rowAddr, bytes });
		}
		return { command: 'updateMemory', lines, displayType: this.displayType, bytesPerRow: this.bytesPerRow };
	}
}
