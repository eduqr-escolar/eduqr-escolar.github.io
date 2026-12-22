const assert=require('node:assert/strict');const fs=require('node:fs');const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const scanner=fs.readFileSync(require('node:path').join(__dirname,'../scanner.js'),'utf8');
const root='https://professor.see.pb.gov.br';const base='/diario/minhas-turmas/listagem-turmas';
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const head='<a href="/auth/selecionar-ano-matricula"><h6>Ano Letivo: 2026 - TESTE</h6></a><nav><a href="/diario">Diário</a><a href="/auth/logout">Sair</a></nav>';
const classHeading='<h4>Ensino Médio - 3ª Série D</h4><div><strong>Componente Curricular:</strong> Sociologia</div><div><strong>CPF:</strong> DADO-FICTICIO-NAO-EXPORTAR</div>';
const pagination='<div>Exibindo <strong>1</strong> de <strong>2</strong> registros</div><nav aria-label="Pagination"><ul><li class="active"><a><span>You\'re on page</span>1</a></li><li><a>2</a></li></ul></nav>';
(async()=>{
async function visit(path,content){
 const dom=new JSDOM('<!doctype html><html lang="pt-BR"><body>'+content+'</body></html>',{url:root+path,runScripts:'outside-only'});
 dom.window.Element.prototype.getClientRects=function(){return [{width:20,height:20}]};
 try{return JSON.parse(JSON.stringify(dom.window.eval(scanner)));}finally{dom.window.close();}
}
let result=await visit('/auth','<input type="text"><input type="password" value="segredo-ficticio">');assert.equal(result.login,true);assert.ok(!JSON.stringify(result).includes('segredo-ficticio'));
result=await visit(base,head+table(['ESCOLA','ETAPA','TURMA','TURNO','COMPONENTE CURRICULAR','TIPO OU ESTRUTURA','É SEMESTRAL?','SEMESTRE','CARGA HORÁRIA','AÇÃO'],[['Escola Teste','Ensino Médio','3ª Série D','Integral','Sociologia','Formação Geral Básica','Não','-',2,'<button title="Visualizar">Abrir</button>']])+pagination);
assert.equal(result.screen,'classes');assert.equal(result.classes.length,1);assert.equal(result.classes[0].weekly,2);
result=await visit(base+'/turma/test-id/registro-aula',head+classHeading+'<h3>Registro de Aula</h3><input placeholder="dd/mm/aaaa">'+table(['Data','Período','Modo de Aula','Tipo de Aula','Ações'],[['12/17/2026','4º Período','Aula','Avulso','<button title="Visualizar">Abrir</button>']])+pagination);
assert.equal(result.context.subject,'Sociologia');assert.equal(result.context.label,'3ª Série D');assert.equal(result.lessonList.page,1);assert.equal(result.lessonList.total,2);assert.equal(result.lessonList.rows[0].date,'2026-12-17');assert.ok(!JSON.stringify(result).includes('DADO-FICTICIO'));
result=await visit(base+'/turma/test-id/frequencia',head+classHeading+'<h3>Frequência</h3><input placeholder="dd/mm/aaaa" value="17/12/2026">'+table(['Data','Período','Tempo','Presença','Responsável','Ações'],[['12/17/2026','4º Período','6° Tempo','100%','NOME-FICTICIO-NAO-EXPORTAR','Abrir']])+pagination);
assert.equal(result.screen,'attendance-list');assert.equal(result.attendanceList.rows[0].time,'6');assert.equal(result.attendanceList.filtered,true);assert.ok(!JSON.stringify(result).includes('NOME-FICTICIO'));
result=await visit(base+'/turma/test-id/registro-aula',head+classHeading+table(['Data','Período','Modo de Aula','Tipo de Aula','Ações'],[['17/12/2026','4º Período','Aula','Avulso','Abrir'],['02/12/2026','4º Período','Aula','Avulso','Abrir']])+pagination);
assert.equal(result.lessonList.dateOrder,'DMY');assert.equal(result.lessonList.rows[0].date,'2026-12-17');assert.equal(result.lessonList.rows[1].date,'2026-12-02');
result=await visit(base+'/turma/test-id/frequencia',head+classHeading+table(['Data','Período','Tempo','Presença','Responsável','Ações'],[['02/12/2026','4º Período','6° Tempo','100%','Teste','Abrir']])+pagination);
assert.equal(result.attendanceList.dateOrder,null);assert.equal(result.attendanceList.rows[0].date,null);assert.equal(result.attendanceList.rows[0].dateRaw,'02/12/2026');
result=await visit(base+'/turma/test-id/registro-aula',head+classHeading+table(['Data','Período','Modo de Aula','Tipo de Aula','Ações'],[['17/12/2026','4º Período','Aula','Avulso','Abrir'],['12/17/2026','4º Período','Aula','Avulso','Abrir']])+pagination);
assert.equal(result.lessonList.dateOrder,'conflict');assert.ok(result.lessonList.rows.every(r=>r.date===null));
result=await visit(base+'/turma/test-id/frequencia',head+classHeading+table(['Data','Período','Tempo','Presença','Responsável','Ações'],[['17/12/2026','4º Período','2º Tempo, 3º Tempo','100%','Teste','Abrir'],['18/12/2026','4º Período','1º e 2º Tempos','100%','Teste','Abrir'],['19/12/2026','4º Período','2º–4º Tempo','100%','Teste','Abrir'],['20/12/2026','4º Período','PESSOA FICTÍCIA','100%','Teste','Abrir']])+pagination);
assert.deepEqual(result.attendanceList.rows[0].times,['2','3']);
assert.deepEqual(result.attendanceList.rows[1].times,['1','2']);
assert.equal(result.attendanceList.rows[2].times,null);assert.equal(result.attendanceList.rows[3].times,null);
assert.ok(!JSON.stringify(result).includes('PESSOA FICTÍCIA'));
const headers=['MÊS/DIAS',...Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')),'TOTAL DE DIAS REGISTRADOS'];
const cells=Array.from({length:31},(_,i)=>'<div class="presenca'+(i===15?' presente':'')+'" style="background-color:'+(i===16?'rgb(248, 203, 173)':'rgb(255, 255, 255)')+';width:12px;height:12px"></div>');
result=await visit(base+'/turma/test-id/registro-aula',head+classHeading+'<div role="dialog">'+table(headers,[['Dezembro',...cells,'1']])+table(['PERÍODO','INÍCIO DO PERÍODO','FIM DO PERÍODO','DIAS LETIVOS'],[['1º Período','10/02/2026','23/04/2026','45'],['2º Período','24/04/2026','23/07/2026','53'],['3º Período','24/07/2026','05/10/2026','51'],['4º Período','06/10/2026','18/12/2026','49']])+'</div>');
assert.equal(result.screen,'annual-calendar');assert.equal(result.calendar.dateOrder,'DMY');assert.equal(result.calendar.periods.length,4);assert.equal(result.calendar.periods[3].start,'2026-10-06');assert.equal(result.calendar.periods[3].end,'2026-12-18');assert.equal(result.calendar.days['2026-12-16'],'registered');assert.equal(result.calendar.days['2026-12-17'],'special');assert.equal(result.calendar.days['2026-12-15'],'regular');
// The new form has no class heading and can initially show Plano de Ensino.
result=await visit(base+'/turma/test-id/registro-aula/registrar',head+'<input placeholder="dd/mm/aaaa" value="16/12/2026"><select><option>4º Período</option></select>');
assert.equal(result.screen,'lesson-form');assert.equal(result.routeId,'test-id');assert.equal(result.context,undefined);
// No attendance roster parsing, even if a form happens to be open.
result=await visit(base+'/turma/test-id/frequencia/cadastrar',head+'<h4>Informações Sobre a Aula</h4><div id="mutiselect-tempo"></div>'+table(['NOME','2º TEMPO'],[['ESTUDANTE-FICTICIO-NAO-EXPORTAR','<input type="checkbox" checked>']]));
assert.ok(!JSON.stringify(result).includes('ESTUDANTE-FICTICIO'));
console.log('PASS: scanner em páginas simuladas (login, turmas, aulas, frequência, calendário, privacidade).');
})().catch(e=>{console.error(e);process.exit(1)});
