// Memory view (new layout): formats the model the extension posts; all address logic lives in the extension.
const vscode = acquireVsCodeApi();

const RESERVED = 0x80000000;
const SEGMENT_TITLES = { text: 'Text', data: 'Data', heap: 'Heap \u2191', stack: 'Stack \u2193', free: 'Free' };

const hex = (n, digits = 8) => (n >>> 0).toString(16).toUpperCase().padStart(digits, '0');
const printable = b => b >= 0x20 && b <= 0x7e;
const asciiOf = bytes => bytes.map(b => printable(b) ? String.fromCharCode(b) : '\u00b7').join('');

/** Content of a data word: quoted ASCII if it looks like text, else the signed decimal value. */
function wordContent(bytes) {
	const texty = bytes.some(printable) && bytes.every(b => printable(b) || b === 0 || b === 9 || b === 10 || b === 13);
	if (texty) { return '"' + asciiOf(bytes) + '"'; }
	return String(bytes[0] | bytes[1] << 8 | bytes[2] << 16 | bytes[3] << 24);
}

const el = (tag, cls, text) => {
	const e = document.createElement(tag);
	if (cls) { e.className = cls; }
	if (text !== undefined) { e.textContent = text; }
	return e;
};

const address = document.getElementById('address');
const error = document.getElementById('error');
const words = document.getElementById('words');
const bytesButton = document.getElementById('bytes');
const order = document.getElementById('order');
const followSp = document.getElementById('followSp');
const wrap = document.getElementById('table-wrap');
const thead = document.querySelector('thead');
const tbody = document.querySelector('tbody');
const empty = document.getElementById('empty');
const map = document.getElementById('map');

let model;
address.value = vscode.getState()?.address ?? '';

function goto(text) {
	address.value = text;
	vscode.setState({ address: text });
	vscode.postMessage({ command: 'goto', text });
}

address.addEventListener('keydown', e => { if (e.key === 'Enter') { goto(address.value); } });
words.addEventListener('click', () => vscode.postMessage({ command: 'setMode', mode: 'words' }));
bytesButton.addEventListener('click', () => vscode.postMessage({ command: 'setMode', mode: 'bytes' }));
order.addEventListener('click', () => vscode.postMessage({ command: 'setOrder', order: model?.order === 'asc' ? 'desc' : 'asc' }));
followSp.addEventListener('change', () => vscode.postMessage({ command: 'followSp', on: followSp.checked }));
document.getElementById('layout').addEventListener('click', () => vscode.postMessage({ command: 'setLayout', layout: 'classic' }));
wrap.addEventListener('wheel', e => {
	if (!e.deltaY) { return; }
	e.preventDefault();
	vscode.postMessage({ command: 'scroll', rows: Math.sign(e.deltaY) });
}, { passive: false });

let rows = 0;
/** Posts the number of rows that fit; measured again after each render, since the first has no row to measure. */
function measureRows() {
	const rowHeight = tbody.querySelector('tr.seg')?.offsetHeight || 20;
	// leave room for the header and a few segment headings
	const n = Math.max(1, Math.floor(wrap.clientHeight / rowHeight) - 4);
	if (n !== rows) {
		rows = n;
		vscode.postMessage({ command: 'setRows', rows: n });
	}
}
new ResizeObserver(measureRows).observe(wrap);

/** Memory map, 0x0 at the bottom: each segment and marker jumps to its address. */
function renderMap(s) {
	const block = (name, cls, from, flex, markers = []) => {
		const div = el('div', 'block ' + cls);
		div.style.flexGrow = flex;
		const jump = (target, label, title) => {
			const b = el('button', '', label);
			b.type = 'button';
			b.title = title;
			b.addEventListener('click', () => goto(target));
			return b;
		};
		div.append(from === undefined ? el('span', 'name', name) : jump('0x' + hex(from), name, `${name} starts at 0x${hex(from)}`));
		for (const [label, target, value] of markers) { div.append(jump(target, '\u2190 ' + label, `${label} = 0x${hex(value)}`)); }
		if (from !== undefined) { div.append(el('span', 'axis', '0x' + hex(from))); }
		return div;
	};
	map.replaceChildren(
		block('reserved', 'free', undefined, 1),
		block('Stack \u2193', 'stack', s.sp, 1.2, [['sp', 'sp', s.sp]]),
		block('free', 'free', undefined, 2.5),
		block('Heap \u2191', 'heap', s.heapBegin, 1, [['heap end', '0x' + hex(s.heapEnd), s.heapEnd]]),
		block('Data', 'data', s.dataBegin, 1, [['gp', 'gp', s.gp]]),
		block('Text', 'text', s.textBegin, 1, [['pc', '0x' + hex(s.pc), s.pc]]));
}

function renderTable(m) {
	const isWords = m.mode === 'words';
	const head = isWords ? ['Address', 'Label', 'Word', 'Bytes', 'Content', ''] : ['Address', 'Label', 'Bytes (+0 \u2026 +F)', 'Text', ''];
	const tr = el('tr');
	head.forEach(h => tr.append(el('th', '', h)));
	thead.replaceChildren(tr);

	const out = [];
	let segment;
	for (const r of m.rows) {
		if (r.addr === undefined) {
			const gap = el('tr', 'gap');
			const kind = r.segment !== 'free' ? 'zero' : r.gapFrom >= RESERVED ? 'reserved' : 'free';
			const td = el('td', '', `\u2026 ${kind}: 0x${hex(r.gapFrom)} to 0x${hex(r.gapTo)} \u2026`);
			td.colSpan = head.length;
			gap.append(td);
			out.push(gap);
			continue;
		}
		// the map calls free space from 0x80000000 up "reserved"
		const title = r.segment === 'free' && r.addr >= RESERVED ? 'Reserved' : SEGMENT_TITLES[r.segment];
		if (title !== segment) {
			segment = title;
			const h = el('tr', 'heading seg-' + r.segment);
			const td = el('td', '', title);
			td.colSpan = head.length;
			h.append(td);
			out.push(h);
		}
		const row = el('tr', 'seg seg-' + r.segment + (r.changed ? ' changed' : ''));
		const zero = r.bytes.every(b => b === 0) ? ' zero' : '';
		row.append(el('td', 'addr', '0x' + hex(r.addr)), el('td', 'label', r.labels.join(', ')));
		const byteText = r.bytes.map(b => hex(b, 2)).join(' ');
		if (isWords) {
			const word = r.bytes[0] | r.bytes[1] << 8 | r.bytes[2] << 16 | r.bytes[3] << 24;
			row.append(el('td', 'word' + zero, hex(word)), el('td', 'bytes' + zero, byteText),
				r.segment === 'text' ? el('td', 'disasm', r.disasm ?? '') : el('td', 'content', wordContent(r.bytes)));
		} else {
			row.append(el('td', 'bytes' + zero, byteText), el('td', 'content', asciiOf(r.bytes)));
		}
		const marks = el('td', 'marks');
		r.regs.forEach(name => marks.append(el('span', 'pill', '\u2190 ' + name)));
		row.append(marks);
		out.push(row);
	}
	tbody.replaceChildren(...out);
}

window.addEventListener('message', e => {
	if (e.data?.command !== 'loadState') { return; }
	model = e.data.model;
	words.setAttribute('aria-pressed', String(model.mode === 'words'));
	bytesButton.setAttribute('aria-pressed', String(model.mode === 'bytes'));
	order.textContent = model.order === 'desc' ? 'High \u2192 low' : 'Low \u2192 high';
	order.title = 'Address order: click to show ' + (model.order === 'desc' ? 'low addresses first' : 'high addresses first');
	followSp.checked = model.followSp;
	error.textContent = model.error ?? '';
	address.classList.toggle('invalid', !!model.error);
	address.setAttribute('aria-invalid', String(!!model.error));
	empty.hidden = model.rows.length > 0;
	thead.parentElement.hidden = model.rows.length === 0;
	map.hidden = model.rows.length === 0;
	if (model.rows.length) { renderMap(model.segments); }
	renderTable(model);
	measureRows();
});
