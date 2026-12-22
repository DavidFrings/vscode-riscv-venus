/** Values of `riscv-venus.variableFormat`, in the order the status bar cycles through them. */
export const REGISTER_FORMATS = ['hex', 'decimal', 'unsigned', 'binary', 'ascii'] as const;
export const REGISTER_FORMAT_LABELS: Record<string, string> = { hex: 'Hex', decimal: 'Dec', unsigned: 'UDec', binary: 'Bin', ascii: 'ASCII' };

/** Formats a 32-bit integer register value. Unknown formats fall back to hex. */
export function formatRegister(value: number, format: string): string {
	const u = value >>> 0;
	switch (format) {
		case 'binary': return u.toString(2).padStart(32, '0');
		case 'decimal': return (value | 0).toString(10);
		case 'unsigned': return u.toString(10);
		case 'ascii': return [24, 16, 8, 0].map(shift => String.fromCharCode((u >>> shift) & 0xFF)).join('');
		default: return '0x' + u.toString(16).toUpperCase().padStart(8, '0');
	}
}

/** Parses user input in the given format; `0x…` works in every format. Returns NaN if the input is not a 32-bit value. */
export function parseRegister(text: string, format: string): number {
	const t = text.trim();
	let n = NaN;
	if (/^[+-]?0x[0-9a-f]+$/i.test(t)) {
		n = parseInt(t, 16);
	} else if (format === 'ascii') {
		n = text.length ? text.charCodeAt(0) : NaN;
	} else if (format === 'binary') {
		n = /^[01]+$/.test(t) ? parseInt(t, 2) : NaN;
	} else if (format === 'hex') {
		n = /^[0-9a-f]+$/i.test(t) ? parseInt(t, 16) : NaN;
	} else {
		n = /^[+-]?\d+$/.test(t) ? parseInt(t, 10) : NaN;
	}
	return n >= -0x80000000 && n <= 0xFFFFFFFF ? n : NaN;
}
