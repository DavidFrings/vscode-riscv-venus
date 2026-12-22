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
	}

	/** Test hook (e2e tests reach the bundled view only through a command): handles `message`, returns the last model. */
	public testMessage(message?: any): MemoryModel | undefined {
		if (message) { this.onMessage(message); }
		this.flush();
		return this.lastModel;
	}

	protected postState() {
		const model = this.build();
		this.lastModel = model;
		this.post({ command: 'loadState', model });
	}

	protected onMessage(m: any) {
		switch (m?.command) {
			case 'goto': {
				const src = this.source();
				const r = src ? parseAddress(String(m.text ?? ''), src.regs, src.labels) : { error: 'No program loaded.' };
				if ('error' in r) { this.error = r.error; } else { this.view.anchor = this.centred(src!, r.addr); }
				break;
			}
			case 'scroll':
				this.pendingScroll += Math.trunc(Number(m.rows)) || 0;
				this.schedule();
				return;
			case 'setMode':
				if (m.mode === 'words' || m.mode === 'bytes') { this.view.mode = m.mode; }
				break;
			case 'setOrder':
				if (m.order === 'desc' || m.order === 'asc') { this.view.order = m.order; }
				break;
			case 'followSp':
				this.view.followSp = this.followPending = !!m.on;
				break;
			case 'setRows': {
				const n = Math.trunc(Number(m.rows));
				if (n >= 1) { this.view.rows = Math.min(n, MAX_ROWS); }
				break;
			}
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
