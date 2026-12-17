// Rebuilds tenglish-script.txt (the text to record) from tenglish-map.txt (id | English | Tenglish). Run: node audio/build-script.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const rows = fs.readFileSync(path.join(__dirname, 'tenglish-map.txt'), 'utf8').trim().split(/\r?\n/).map(l => l.split(' | '));
const ids = new Set(), lines = new Set();
for (const [id, en, te, ...rest] of rows) {
  assert(id && en && te && !rest.length, `bad row: ${id}`);
  assert(!ids.has(id) && !lines.has(te), `duplicate: ${id}`); // a repeated line could not be told apart in the transcript
  assert(!/[^ఀ-౿A-Za-z ,.!?:]/.test(te), `symbol or digit in ${id}: ${te}`);
  ids.add(id); lines.add(te);
}
const all = [...lines].join('\n\n') + '\n';
const te = all.match(/[ఀ-౿]+/g).length, en = all.match(/[A-Za-z]+/g).length;
fs.writeFileSync(path.join(__dirname, 'tenglish-script.txt'), all);
console.log(`${rows.length} lines, ${all.length} characters, Telugu ${Math.round(te / (te + en) * 100)}% / English ${Math.round(en / (te + en) * 100)}% of words`);
