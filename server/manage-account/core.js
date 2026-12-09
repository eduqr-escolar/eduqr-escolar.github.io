/* Server-side only; no password storage or logging. */
export function validate(input){
 if(!input||!['create','reset'].includes(input.action)||typeof input.password!=='string'||input.password.length<12||input.password.length>128)throw Error('Informe uma senha de 12 a 128 caracteres.');
 if(input.action==='create'){
 const name=String(input.name||'').trim(),email=String(input.email||'').trim().toLowerCase();
 if(!name||name.length>150||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Confira nome e e-mail.');
 return {action:'create',name,email,password:input.password};
 }
 if(typeof input.id!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.id))throw Error('Conta inválida.');
 return {action:'reset',id:input.id,password:input.password};
}
export async function manage(deps,token,input){
 const actor=await deps.authenticate(token);
 if(!actor||!await deps.allowed(actor.id,null))throw Error('Acesso administrativo necessário.');
 const p=validate(input);
 if(p.action==='reset'){
 if(p.id===actor.id||!await deps.allowed(actor.id,p.id))throw Error('Conta não autorizada.');
 await deps.reset(p.id,p.password);
 return {ok:true,id:p.id};
 }
 const id=await deps.create(p.name,p.email,p.password);
 if(!id)throw Error('Cadastro não confirmado.');
 try{await deps.provision(actor.id,id,p.name)}catch{throw Error('Conta criada sem liberação. Consulte o administrador do banco antes de tentar novamente.')}
 return {ok:true,id};
}