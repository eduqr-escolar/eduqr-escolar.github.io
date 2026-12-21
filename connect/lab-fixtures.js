/* Somente dados inventados, independentes do destino simulado. */
(function(root){
 const scope={className:'Turma de teste',subject:'Sociologia',year:2027,period:'1'};
 const students=[{name:'Estudante fictício A',registration:'000001',studentId:'fict-a'},{name:'Estudante fictício B',registration:'000002',studentId:'fict-b'}];
 const base={format:'eduqr-connect',version:1};
 const packages={
 grades:{...base,kind:'grades',scope:{...scope,field:'media'},rows:students.map((s,i)=>({...s,grade:i===0?8.5:0})),omitted:1},
 attendance:{...base,kind:'attendance',scope:{...scope,date:'2027-03-10',slot:1},rows:students.map((s,i)=>({...s,status:i===0?'present':'absent'}))},
 lessons:{...base,kind:'lessons',scope:{...scope},source:'confirmed-timetable',rows:[{lessonId:'l1',date:'2027-03-10',slot:1,title:'Cultura e sociedade',category:'Aula'},{lessonId:'l2',date:'2027-03-17',slot:2,title:'Mobilidade social',category:'Atividade'}]}
 };
 const targets={
 grades:{mode:'simulation',kind:'grades',scope:{...scope,field:'media'},rows:[{name:'Estudante fictício B',registration:'000002',value:null},{name:'Estudante fictício C',registration:'000003',value:null},{name:'Estudante fictício A',registration:'000001',value:null}]},
 attendance:{mode:'simulation',kind:'attendance',scope:{...scope,date:'2027-03-10',slot:1},rows:[{name:'Estudante fictício B',registration:'000002',value:null},{name:'Estudante fictício A',registration:'000001',value:null}]},
 lessons:{mode:'simulation',kind:'lessons',scope:{...scope},rows:[{date:'2027-03-17',slot:2,value:null},{date:'2027-03-10',slot:1,value:null}]}
 };
 const api={get:k=>({package:JSON.parse(JSON.stringify(packages[k])),target:JSON.parse(JSON.stringify(targets[k]))})};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectLabFixtures=api;
})(globalThis);
