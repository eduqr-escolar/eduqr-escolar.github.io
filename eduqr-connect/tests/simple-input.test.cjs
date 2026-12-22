const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const dom=new JSDOM('',{runScripts:'outside-only'}),w=dom.window;
for(const file of ['core.js','lesson-import.js','simple-input.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
const parse=w.EduQRSimpleInput.parse;
try{
 let rows=parse('DATA\tCONTEÚDO\n16/12/2026\tCultura e diversidade.');assert.equal(rows[0].date,'2026-12-16');assert.equal(rows[0].method,'Aula dialogada');assert.equal(rows[0].type,'Avulso');assert.equal(rows[0].mode,'Aula');assert.equal(rows[0].errors.length,0);
 rows=parse('16/12/2026\tTexto com vírgula, acento e aspas\n17/12/2026\tOutro conteúdo');assert.equal(rows.length,2);assert.equal(rows[0].content,'Texto com vírgula, acento e aspas');
 assert.equal(parse('Data;Conteúdo\n16/12/2026;Conteúdo')[0].errors.length,0);
 assert.equal(parse('16/12/2026\tqua.\t2\tAula\tAvulso\tConteúdo\tAula dialogada')[0].errors.length,0);
 assert.throws(()=>parse('31/02/2026\tInválida'),/inválidas/);assert.throws(()=>parse(''),/Cole/);
 assert.ok(parse('16/12/2026\tA\n16/12/2026\tB').every(r=>r.errors.some(e=>e.includes('repetida'))));
 console.log('PASS: two-column paste with/without header, CSV, legacy spreadsheet range, defaults, invalid and duplicate dates.');
}finally{w.close();}
