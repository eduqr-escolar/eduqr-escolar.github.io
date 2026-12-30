const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('notas.html');
const js = read('grades.js');
const ids = ['save', 'publish', 'unpublish', 'exportGrades', 'clearGrades'];
for (const id of ids) {
  assert.equal([...html.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1);
  assert.ok(js.includes(`$('${id}').onclick=`), `Preserve the handler for ${id}`);
}
const actions = html.slice(html.indexOf('<div class="grade-actions">'), html.indexOf('</section><section id="reportSheet"'));
const buttonIds = group => [...group.matchAll(/<button id="([^"]+)"/g)].map(match => match[1]);
const [primary, utility] = actions.split('<div class="grade-actions-utility"');
assert.deepEqual(buttonIds(primary), ids.slice(0, 3));
assert.deepEqual(buttonIds(utility), ids.slice(3));
assert.match(utility, /id="clearGrades" class="danger"[^>]*aria-describedby="clearGradesNote"/);
assert.match(utility, /<small id="clearGradesNote">A limpeza afeta somente os rascunhos do período selecionado e requer salvamento\. No anual, limpa apenas a prova final\.<\/small>/);
assert.match(html, /\.grade-actions-primary\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
assert.match(html, /\.grade-actions-utility\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(html, /@media screen and \(max-width:700px\)\{\s*\.grade-actions-primary,\.grade-actions-utility\{grid-template-columns:minmax\(0,1fr\)\}/);
assert.match(html, /\.grade-actions button\{[^}]*width:100%[^}]*min-height:48px[^}]*white-space:normal/);
assert.match(html, /\.grade-clear-action small\{[^}]*var\(--appearance-muted,/);
console.log('PASS: grouped grade actions, responsive columns, touch targets, accessible clear warning and preserved handlers.');
