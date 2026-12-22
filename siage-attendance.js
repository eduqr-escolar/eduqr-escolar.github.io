/* Frequency preparation stays in EduQR. No official roster is inferred or submitted. */
(function(root){
  'use strict';
  const text=x=>typeof x==='string'?x.trim().replace(/\s+/g,' '):'';
  const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
  const validTime=t=>typeof t==='string'&&/^(?:[1-9]|contraturno)$/.test(t);
  const key=e=>JSON.stringify([e.year,e.school,e.label,e.subject,e.date,e.time]);
  function absences(value){
    if(typeof value!=='string'||value.length>25000)throw Error('Informe até 100 faltas, uma por linha.');
    const seen=new Set(),result=[];
    for(const line of value.split(/\r\n|\n|\r/)){
      const name=text(line);if(!name)continue;
      if(name.length>250)throw Error('Use até 250 caracteres por estudante.');
      const canonical=name.toLocaleLowerCase('pt-BR');if(seen.has(canonical))continue;
      seen.add(canonical);result.push(name);
    }
    if(result.length>100)throw Error('Informe até 100 faltas, uma por linha.');
    return result;
  }
  function normalize(entry,year){
    if(!entry||entry.version!==1||entry.year!==year||!Number.isInteger(year)||year<2000||year>2100||!validDate(entry.date)||entry.date.slice(0,4)!==String(year)||!validTime(entry.time)||entry.reviewed!==true||!Array.isArray(entry.absences)||entry.absences.some(n=>typeof n!=='string'||/[\r\n]/.test(n)))return null;
    if([entry.school,entry.label,entry.subject].some(v=>typeof v!=='string'))return null;
    const school=text(entry.school),label=text(entry.label),subject=text(entry.subject);
    if(!label||!subject||[school,label,subject].some(v=>v.length>180))return null;
    try{return {version:1,year,school,label,subject,date:entry.date,time:entry.time,absences:absences(entry.absences.join('\n')),reviewed:true};}catch{return null;}
  }
  function merge(existing,incoming,year){
    const result=[],seen=new Set();
    for(const list of [existing,incoming])for(const item of (Array.isArray(list)?list:[]).slice(0,5000)){
      const entry=normalize(item,year);if(!entry||seen.has(key(entry)))continue;
      seen.add(key(entry));result.push(entry);
    }
    return result;
  }
  function mount({host,row,cls,year,read,save,isCurrent,copy}){
    const doc=host.ownerDocument,tag=(t,label)=>{const e=doc.createElement(t);if(label!==undefined)e.textContent=label;return e;};
    const panel=tag('div');panel.className='siage-attendance-draft';host.replaceChildren(panel);
    const eligible=row.attendance==='pending'&&row.date?.slice(0,4)===String(year)&&validDate(row.date)&&validTime(row.time);
    if(!eligible){panel.append(tag('p','Esta frequência exige conferência do calendário ou dos registros. Nenhum rascunho foi preparado.'));return;}
    const context={version:1,year,school:text(cls.school),label:text(cls.label),subject:text(cls.subject),date:row.date,time:row.time,absences:[],reviewed:true};
    const current=()=>panel.isConnected&&isCurrent();
    const old=merge(read(),[],year).find(e=>key(e)===key(context));
    const time=row.time==='contraturno'?'Contraturno':row.time+'º tempo';
    panel.append(tag('h4','Conferência de frequência · '+row.date.split('-').reverse().join('/')+' · '+time));
    panel.append(tag('p',cls.label+' · '+cls.subject+(cls.school?' · '+cls.school:'')));
    panel.append(tag('p','Sugestão inicial: todos presentes. Confira a lista oficial e informe abaixo as faltas reais desta data e deste tempo.'));
    const input=tag('textarea');input.rows=4;input.maxLength=25000;input.placeholder='Um nome ou matrícula por linha. Deixe vazio somente se todos estavam presentes.';
    const label=tag('label','Estudantes ausentes');label.append(input);panel.append(label);
    const suggestion=tag('p');suggestion.setAttribute('aria-live','polite');panel.append(suggestion);
    const confirm=tag('input');confirm.type='checkbox';confirm.style.width='22px';confirm.style.minHeight='22px';
    const review=tag('label');review.append(confirm,doc.createTextNode(' Conferi a turma, a data, o tempo e as presenças e faltas reais.'));panel.append(review);
    const message=tag('p');message.setAttribute('role','status');
    if(old){input.value=old.absences.join('\n');message.textContent='Rascunho recuperado deste navegador. Confira novamente antes de salvar ou copiar.';}
    function update(){
      confirm.checked=false;
      try{const names=absences(input.value);suggestion.textContent=names.length?names.length+' falta(s) informada(s); demais estudantes presentes, sujeitos à conferência.':'Sugestão: todos presentes. A confirmação ainda é necessária.';}
      catch(e){suggestion.textContent=e.message;}
    }
    input.addEventListener('input',()=>{update();message.textContent='Alterações ainda não salvas. Confira novamente as presenças e faltas.';});update();
    function reviewed(){
      if(!current())throw Error('Consulta ou tela alterada. Reconecte e confira as pendências antes de continuar.');
      if(!confirm.checked)throw Error('Confirme a revisão das presenças e faltas reais.');
      const entry=normalize({...context,absences:absences(input.value)},year);
      if(!entry)throw Error('Não foi possível validar este rascunho. Confira turma, data e tempo.');
      return entry;
    }
    const button=(name,fn)=>{const b=tag('button',name);b.type='button';b.onclick=fn;return b;};
    panel.append(button('Salvar rascunho de frequência',()=>{
      try{
        const entry=reviewed(),previous=merge(read(),[],year),others=previous.filter(e=>key(e)!==key(entry));
        if(save([...others,entry])!==true)throw Error('Não foi possível salvar neste navegador. Tente novamente.');
        message.textContent='Rascunho salvo neste navegador. A frequência continua pendente de lançamento oficial.';
      }catch(e){message.textContent=e.message;}
    }));
    panel.append(button('Copiar conferência',async()=>{
      try{
        const entry=reviewed(),lines=['Rascunho de frequência — revisão manual','Ano letivo: '+year,'Turma: '+entry.label,'Disciplina: '+entry.subject,'Escola: '+entry.school,'Data: '+entry.date.split('-').reverse().join('/'),'Tempo: '+time];
        lines.push(...(entry.absences.length?['Ausentes ('+entry.absences.length+'):',...entry.absences.map(n=>'• '+n),'Demais estudantes presentes, conforme conferência do professor.']:['Todos presentes, conforme conferência do professor.']));
        lines.push('Nenhum registro oficial foi enviado. Confira os estudantes no SIAGE antes de salvar.');
        await copy(lines.join('\n'));
        if(current())message.textContent='Conferência copiada. O lançamento no SIAGE continua manual.';
      }catch(e){if(current())message.textContent=e.message;}
    }));
    panel.append(message,tag('small','O rascunho guarda apenas as faltas informadas por você, neste navegador. Não importa a lista oficial de estudantes.'));
  }
  root.EduQRSiageAttendance=Object.freeze({mount,merge,normalize,absences,key});
})(globalThis);
