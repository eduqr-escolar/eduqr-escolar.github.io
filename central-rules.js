/* Pure roster reconciliation: no deletion, no implicit identity merge. */
(function(root){
 function plan(existing,incoming,classes,centralOwner){
 const normalize=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ");
 const next=JSON.parse(JSON.stringify(existing)), seen=new Set();let added=0,updated=0;
 for(const s of incoming){
 if(!s||typeof s.id!=="string"||!/^[a-zA-Z0-9-]{1,100}$/.test(s.id)||seen.has(s.id)||!classes.includes(s.turma)||typeof s.nome!=="string"||!s.nome.trim())throw Error("Cadastro central inválido ou duplicado.");
 seen.add(s.id);const old=next.find(x=>x.id===s.id);
 if(old&&old.centralOwner!==centralOwner)throw Error("Identificador já utilizado em cadastro local. Solicite revisão ao administrador.");
 if(next.some(x=>x.id!==s.id&&x.turma===s.turma&&normalize(x.nome)===normalize(s.nome)))throw Error("Cadastro local com nome coincidente. Nenhum registro foi alterado.");
 if(old&&old.turma!==s.turma)throw Error("Transferência detectada. Solicite revisão para preservar o histórico.");
 if(old){if(old.nome!==s.nome){old.nome=s.nome;updated++}}else{next.push({id:s.id,nome:s.nome,turma:s.turma,matricula:"",centralOwner});added++}
 }
 return {students:next,added,updated};
 }
 function decode(code,origin,path,owner,centralOwner,students){
 const c=String(code).trim();if(c.startsWith("EDUQR:")){const id=c.slice(6);return students.some(s=>s.id===id&&(owner===centralOwner||s.centralOwner!==centralOwner))?id:null}
 try{const u=new URL(c),p=new URLSearchParams(u.hash.slice(1)),id=p.get("s");if(u.origin!==origin||u.pathname!==path||!id)return null;const s=students.find(s=>s.id===id);if(!s)return null;return (p.get("o")===owner&&(owner===centralOwner||s.centralOwner!==centralOwner)||p.get("o")===centralOwner&&s.centralOwner===centralOwner)?id:null}catch{return null}
 }
 const api={plan,decode};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CentralRules=api;
})(typeof globalThis!=="undefined"?globalThis:this);
