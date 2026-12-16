const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const modules = ['grade-rules.js', 'grade-report.js', 'grade-export.js', 'student-results.js', 'exam-transfer.js'];
const source = modules.map(file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')).join('\n');
const {GradeRules, GradeReport, GradeExport, StudentResults, ExamTransfer} = vm.runInNewContext(
  source + '\n({GradeRules, GradeReport, GradeExport, StudentResults, ExamTransfer})'
);

const block = (...scores) => ({
  count: scores.length,
  ex: scores.map(score => Array.isArray(score) ? {n: score[0], r: score[1]} : {n: score, r: null}),
});

assert.equal(GradeRules.bim(block(8, null, null), 2027), 8);
assert.equal(GradeRules.bim(block(6, null, 8), 2027), 7);
assert.equal(GradeRules.bim(block([5, 7], 8, 9), 2027), 8);
assert.equal(GradeRules.bim(block(0, null), 2027), 0);
assert.equal(GradeRules.bim(block(null, null, null), 2027), null);
assert.equal(GradeRules.bim(block(8, null, null), 2026), null);
assert.equal(GradeRules.bim(block(8, 6), 2026), 7);

const draft = {1: block(7, null), 2: block(6, null, null), 3: block(5, null), 4: block(8, null)};
assert.equal(GradeRules.annual(draft, 2027), 6.5);
assert.equal(GradeRules.annual({...draft, 4: block(null, null)}, 2027), null);
assert.equal(StudentResults.describe(draft, 2027).state, 'approved');
assert.equal(StudentResults.describe(draft, 2026).state, 'incomplete');
const row = {s: {id: 's1', nome: 'Estudante de teste'}, draft};
assert.equal(GradeReport.data([row], 2027)[1][5], 6.5);
assert.equal(GradeReport.data([row], 2026)[1][5], null);

const ctx = {year: 2027, turma: '1A', subject: 'Geografia', period: '1', count: 3};
assert.equal(GradeExport.data(ctx, [row])[1][7], 7);
assert.equal(GradeExport.data({...ctx, year: 2026}, [row])[1][7], null);

const packet = {
  format: 'eduqr-omr-transfer', version: 1, examId: 'teste', ...ctx,
  slot: '3', results: [{student_id: 's1', grade: 9}],
};
const [update] = ExamTransfer.plan(packet, ctx, [row]);
assert.equal(update.draft[1].count, 3);
assert.equal(update.draft[1].ex[2].n, 9);
assert.equal(GradeRules.bim(update.draft[1], 2027), 8);
assert.equal(row.draft[1].count, 2);
assert.equal(ExamTransfer.plan({...packet, slot: '1'}, ctx, [row])[0].status, 'Nota existente preservada');

const history = {...ctx, year: 2026, count: 2};
assert.equal(ExamTransfer.plan({...packet, year: 2026}, history, [row])[0].status, 'Coluna incompatível com a planilha');
const final = {...ctx, period: 'annual'};
const studentAtFinal = {...row, draft: {1: block(5, null), 2: block(5, null), 3: block(5, null), 4: block(5, null)}};
const [finalUpdate] = ExamTransfer.plan({...packet, period: 'annual', slot: 'f'}, final, [studentAtFinal]);
assert.equal(finalUpdate.draft.final, 9);
assert.equal(StudentResults.describe(finalUpdate.draft, 2027).state, 'approved');
console.log('Notas de 2027: média, histórico, recuperação, Excel, boletim, portal e lançamento aprovados.');
