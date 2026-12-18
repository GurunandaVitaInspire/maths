// Builds english-script.txt (numbered, by section) and english-script-plain.txt (same order, no numbers, for pasting into a voice tool)
// from english-map.txt. Checks every clip id in tenglish-map.txt has exactly one English line. Run: node audio/build-english-script.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').trim().split(/\r?\n/);
const want = read('tenglish-map.txt').map(l => l.split(' | ')[0]);
const sections = [], ids = new Set(), lines = new Set();
for (const l of read('english-map.txt')) {
  if (l.startsWith('# ')) { sections.push({ name: l.slice(2), rows: [] }); continue; }
  const [id, en, ...rest] = l.split(' | ');
  assert(id && en && !rest.length, `bad row: ${l}`);
  assert(!ids.has(id) && !lines.has(en), `duplicate: ${id}`); // a repeated line could not be told apart in the transcript
  assert(!/[^A-Za-z ,.!?:'-]/.test(en), `digit or symbol in ${id}: ${en}`); // one clip must fit every round, so no random numbers
  ids.add(id); lines.add(en); sections.at(-1).rows.push([id, en]);
}
const lost = want.filter(i => !ids.has(i)); // English may add new lines (variants), but must not drop one the app already speaks
assert(!lost.length, `missing from english-map.txt: ${lost}`);
let n = 0, numbered = '', plain = '';
sections.forEach((s, i) => {
  const head = `SECTION ${i + 1}: ${s.name} (lines ${n + 1} to ${n + s.rows.length})\n\n`;
  numbered += head; plain += head;
  for (const [id, en] of s.rows) { n++; numbered += `${n}. ${en}\n   [${id}]\n\n`; plain += `${en}\n\n`; }
});
fs.writeFileSync(path.join(__dirname, 'english-script.txt'), numbered);
fs.writeFileSync(path.join(__dirname, 'english-script-plain.txt'), plain);
console.log(`${n} lines in ${sections.length} sections, ${plain.length} characters`);
