import * as vscode from 'vscode';
import simulator = require('../runtime/riscvSimulator');
import { VenusDebugSession } from '../venusDebug';

const kotlin = require('kotlin');

const DEBOUNCE_MS = 300;
// Assembling 20 000 lines takes ~0.5 s and blocks the extension host, so large files are linted on open/save only.
const LARGE_FILE_LINES = 5000;

/**
 * Instructions Venus accepts but the course's RV32IM does not: F/D, C, A, RV64-only, CSR and privileged ones.
 * Pseudo-instructions and fence/fence.i/ecall/ebreak stay allowed.
 */
const NOT_RV32IM = new RegExp('^(' + [
	'f(?!ence)[a-z0-9]*\\.[a-z0-9.]+', 'f[ls][whdq]', 'f(rcsr|scsr|rrm|srmi?|rflags|sflagsi?)',
	'c\\.[a-z0-9.]+',
	'(lr|sc)\\.[wd][a-z.]*', 'amo[a-z]+\\.[wd][a-z.]*',
	'(addi|slli|srli|srai|add|sub|sll|srl|sra|mul|div|divu|rem|remu)w', 'ld', 'sd', 'lwu',
	'csr[rwsc][a-z]*', 'mret', 'uret', 'sret', 'wfi', 'sfence\\.vma',
	'rd(cycle|time|instret)h?',
].join('|') + ')$');

interface Problem { line: number; message: string; isError: boolean; }

let failureLogged = false;

/** Strips Venus' `main.S:N: ` prefix and the echoed source line. */
function cleanMessage(raw: string): string {
	return raw.replace(/^[^:\n]*:-?\d+:\s*/, '').split('\n')[0];
}

/** One error per line whose instruction is outside RV32IM; it replaces Venus' own errors on that line. */
function flagNotRV32IM(text: string, problems: Problem[]): Problem[] {
	const flagged = new Map<number, string>();
	text.split('\n').forEach((l, i) => {
		// mnemonic after any labels; directives start with '.' and do not match
		const m = /^\s*(?:[\w.$]+:\s*)*([A-Za-z][\w.]*)(?![\w.]*:)/.exec(l.replace(/#.*/, ''))?.[1];
		if (m && NOT_RV32IM.test(m.toLowerCase())) { flagged.set(i + 1, m); }
	});
	return problems.filter(p => !flagged.has(p.line)).concat(
		[...flagged].map(([line, m]) => ({ line, message: `${m}: Not supported by Venus (RV32IM)`, isError: true })));
}

/** 1-based lines whose operands use `label` (comments and the definition `label:` ignored). */
function linesUsing(text: string, label: string): number[] {
	const lines: number[] = [];
	text.split('\n').forEach((l, i) => {
		const tokens = l.replace(/#.*/, '').replace(/^\s*[\w.$]+:/, '').trim().split(/[\s,()]+/);
		if (tokens.slice(1).includes(label)) { lines.push(i + 1); }
	});
	return lines;
}

/**
 * Assembles `text` like a debug start does, without creating a simulator: assembler errors and warnings, and if
 * there are none, the linker's "label X used but not defined" (single file only; `.import` files are skipped).
 */
function lint(text: string): Problem[] {
	// `.data_start` and a text overflow rewrite these globals, and no debug start resets them
	const seg = simulator.venus_main.venusbackend.riscv.MemorySegments;
	const { STATIC_BEGIN, TEXT_BEGIN } = seg;
	try {
		return flagNotRV32IM(text, assembleAndLink(text));
	} finally {
		seg.STATIC_BEGIN = STATIC_BEGIN;
		seg.TEXT_BEGIN = TEXT_BEGIN;
	}
}

function assembleAndLink(text: string): Problem[] {
	const vb = simulator.venus_main.venusbackend;
	const out = vb.assembler.Assembler.assemble_6hosri$(text);
	const problems: Problem[] = [];
	for (const e of out.errors.toArray()) { problems.push({ line: e.line ?? -1, message: e.message ?? '', isError: true }); }
	for (const w of out.warnings.toArray()) { problems.push({ line: w.line ?? -1, message: w.message ?? '', isError: false }); }
	if (out.errors.isEmpty() && !/^\s*\.import\b/m.test(text)) {
		try {
			vb.linker.Linker.link_lpgfe$(new vb.linker.ProgramAndLibraries(kotlin.kotlin.collections.listOf_mh5how$(out.prog), simulator.driver.VFS));
		} catch (e: any) {
			if (!(e instanceof vb.assembler.AssemblerError)) { throw e; }
			const label = /label (\S+) used but not defined/.exec(String(e.message))?.[1];
			const lines = label ? linesUsing(text, label) : [];
			for (const line of lines.length ? lines : [e.dbg?.lineNo ?? -1]) {
				problems.push({ line, message: label ? `label ${label} used but not defined` : String(e.message), isError: true });
			}
		}
	}
	return problems;
}

/** Shows Venus assembler and linker errors of open RISC-V documents as diagnostics while you type. */
export function registerVenusDiagnostics(): vscode.Disposable {
	const collection = vscode.languages.createDiagnosticCollection('venus');
	const timers = new Map<string, NodeJS.Timeout>();
	const enabled = () => vscode.workspace.getConfiguration('riscv-venus').get<boolean>('diagnostics.enabled', true);

	const update = (doc: vscode.TextDocument) => {
		timers.delete(doc.uri.toString());
		// lint shares the simulator's global state with a running session
		if (doc.languageId !== 'riscv' || doc.isClosed || !enabled() || VenusDebugSession.running) { return; }
		let problems: Problem[];
		try {
			problems = lint(doc.getText());
		} catch (e) {
			if (!failureLogged) { failureLogged = true; console.error('Venus diagnostics failed:', e); }
			problems = [];
		}
		collection.set(doc.uri, problems.map(p => {
			const line = Math.min(Math.max(p.line, 1) - 1, doc.lineCount - 1);
			const d = new vscode.Diagnostic(doc.lineAt(line).range, cleanMessage(p.message),
				p.isError ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning);
			d.source = 'venus';
			return d;
		}));
	};
	const schedule = (doc: vscode.TextDocument) => {
		if (doc.languageId !== 'riscv') { return; }
		// only files the user edits: not the disassembly view (venus_asm), git or diff documents
		if (doc.uri.scheme !== 'file' && doc.uri.scheme !== 'untitled') { collection.delete(doc.uri); return; }
		const key = doc.uri.toString();
		clearTimeout(timers.get(key));
		timers.set(key, setTimeout(() => update(doc), DEBOUNCE_MS));
	};
	const lintAll = () => vscode.workspace.textDocuments.forEach(schedule);

	lintAll();
	return vscode.Disposable.from(
		collection,
		vscode.workspace.onDidOpenTextDocument(schedule),
		vscode.workspace.onDidSaveTextDocument(schedule),
		vscode.workspace.onDidChangeTextDocument(e => {
			if (e.contentChanges.length > 0 && e.document.lineCount <= LARGE_FILE_LINES) { schedule(e.document); }
		}),
		vscode.workspace.onDidCloseTextDocument(doc => {
			clearTimeout(timers.get(doc.uri.toString()));
			timers.delete(doc.uri.toString());
			collection.delete(doc.uri);
		}),
		vscode.workspace.onDidChangeConfiguration(e => {
			if (!e.affectsConfiguration('riscv-venus.diagnostics.enabled')) { return; }
			if (enabled()) { lintAll(); } else { collection.clear(); }
		}),
		vscode.debug.onDidTerminateDebugSession(s => { if (s.type === 'venus') { lintAll(); } }),
		{ dispose: () => timers.forEach(t => clearTimeout(t)) },
	);
}
