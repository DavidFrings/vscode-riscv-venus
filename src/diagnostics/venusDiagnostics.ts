import * as vscode from 'vscode';
import simulator = require('../runtime/riscvSimulator');
import { VenusDebugSession } from '../venusDebug';

const DEBOUNCE_MS = 300;
// Assembling 20 000 lines takes ~0.5 s and blocks the extension host, so large files are linted on open/save only.
const LARGE_FILE_LINES = 5000;

/** Mnemonics of RISC-V extensions Venus does not implement (F/D/Q/H, A, C, V); only applied to "not found" errors. */
const EXTENSION_MNEMONIC = /^(f|amo|lr|sc|c|v)[a-z0-9]*\.[a-z0-9.]+$/;

interface Problem { line: number; message: string; isError: boolean; }

let failureLogged = false;

/** Strips Venus' `main.S:N: ` prefix and the echoed source line. */
function cleanMessage(raw: string): string {
	const msg = raw.replace(/^[^:\n]*:-?\d+:\s*/, '').split('\n')[0];
	const name = /^instruction with name (\S+) not found$/.exec(msg)?.[1];
	return name && EXTENSION_MNEMONIC.test(name.toLowerCase()) ? `${name}: Not supported by Venus (RV32IM)` : msg;
}

/**
 * Assembles `text` like a debug start does, without creating a simulator: assembler errors and warnings.
 */
function lint(text: string): Problem[] {
	const vb = simulator.venus_main.venusbackend;
	const out = vb.assembler.Assembler.assemble_6hosri$(text);
	const problems: Problem[] = [];
	for (const e of out.errors.toArray()) { problems.push({ line: e.line ?? -1, message: e.message ?? '', isError: true }); }
	for (const w of out.warnings.toArray()) { problems.push({ line: w.line ?? -1, message: w.message ?? '', isError: false }); }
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
