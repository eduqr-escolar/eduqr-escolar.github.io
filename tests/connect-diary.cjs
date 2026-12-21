const assert=require('node:assert/strict'),D=require('../connect/diary'),A=require('../connect/attendance');
const s={year:2027,period:'1',date:'2027-03-02',slot:1,className:'1 A',subject:'Sociologia'},f=[{...s,scope:s}];
const C={date:()=> '2027-03-03',classify:()=>({instructional:true,special:false})};
const data={...D.defaults(),scope:s,title:'Cultura e sociedade'};
let h=D.plan(D.empty(),[data],f,0);
assert.equal(D.find(h.plans,s).methodology,'Aula dialogada');
assert.equal(D.status(h,A.empty(),s).lesson,false);
assert.equal(D.pending(f,h,A.empty(),C.date()).length,1);
assert.throws(()=>D.confirmLesson(h,data,f,C,1,false,false));
assert.throws(()=>D.confirmLesson(h,data,f,{...C,date:()=> '2027-02-01'},1,true,false));
assert.throws(()=>D.confirmLesson(h,data,f,{...C,classify:()=>({instructional:true,special:true})},1,true,false));
h=D.confirmLesson(h,data,f,C,1,true,false);
assert.equal(D.status(h,A.empty(),s).lesson,true);
assert.equal(D.pending(f,h,A.empty(),C.date()).length,1);
assert.throws(()=>D.plan(h,[data],f,2));
assert.throws(()=>D.confirmLesson(h,data,f,C,1,true,false));
assert.equal(D.pending(f,h,{records:[{scope:s,rows:[{status:'absent'}]}]},C.date()).length,0);
assert.equal(D.pending(f,h,{records:[{scope:s,rows:[{status:'pending'}]}]},C.date()).length,1);
console.log('Diário: planejamento, data futura, confirmação, pendências e revisão OK.');

assert.deepEqual(D.attendanceDraft({revision:0,rows:[{status:'pending'}]}),[{status:'present'}]);
assert.deepEqual(D.attendanceDraft({revision:1,rows:[{status:'absent'},{status:'pending'}]}),[{status:'absent'},{status:'pending'}]);

// Distribuição em sequência apenas em aulas vazias; confirmação anterior preservada.
const W=require('../connect/workflows');
const s2={...s,date:'2027-03-04'},s3={...s,date:'2027-03-05'},s4={...s,date:'2027-03-06'};
const preview=D.previewFill([{scope:s4,title:''},{scope:s3,title:'',confirmed:true},{scope:s2,title:''},{scope:s,title:'Já preenchida'}],'Conteúdo A\r\n\r\nConteúdo B');
assert.deepEqual(preview,[{scope:s2,title:'Conteúdo A'},{scope:s4,title:'Conteúdo B'}]);
assert.throws(()=>D.previewFill([{scope:s,title:'Já preenchida'}],'Conteúdo A'));
assert.throws(()=>D.previewFill([{scope:s,title:''}],'A\nB'));
assert.throws(()=>D.previewFill([{scope:s,title:''}],'\n  '));
const f2=[...f,{...s2,scope:s2}];
assert.throws(()=>D.prepareLessons(D.empty(),[s],f,C,W));
const pack=D.prepareLessons(h,[s],f,C,W);
assert.equal(pack.source,'confirmed-timetable');
assert.equal(pack.rows[0].pedagogy.knowledgeObjects,data.title);
assert.equal(pack.rows[0].pedagogy.methodology,'Aula dialogada');
assert.equal(pack.rows[0].pedagogy.type,'avulso');
assert.equal(pack.rows[0].slot,1);
assert.throws(()=>D.prepareLessons(h,[s,s],f,C,W));
assert.throws(()=>D.prepareLessons(h,[s2],f2,C,W)); // data futura
assert.throws(()=>D.prepareLessons(h,[s],[],C,W)); // horário foi removido
const late={...C,date:()=> '2027-03-06'};
const second=D.confirmLesson(h,{...data,scope:s2,title:'Mobilidade social'},f2,late,2,true,false);
const batch=D.prepareLessons(second,[s2,s],f2,late,W);
assert.deepEqual(batch.rows.map(x=>x.date),[s.date,s2.date]);
assert.equal(batch.rows.length,2);
console.log('Distribuição segura, preparação de aulas e lote verificados.');
