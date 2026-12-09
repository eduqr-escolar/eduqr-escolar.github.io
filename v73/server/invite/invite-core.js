/* Pure input validation; account authorization must be verified server-side. */
export function validateInvite(input){
 if(!input||typeof input.name!=='string'||typeof input.email!=='string')throw Error('Informe nome e e-mail');
 const name=input.name.trim(),email=input.email.trim().toLowerCase();
 if(!name||name.length>150||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Confira nome e e-mail');
 return {name,email};
}
export async function inviteTeacher(deps,token,input){
 const actor=await deps.authenticate(token);
 if(!actor||!await deps.isActiveAdmin(actor.id))throw Error('Acesso administrativo necessário');
 const {name,email}=validateInvite(input);
 // Invite first; unprovisioned auth accounts are denied by member checks.
 const uid=await deps.invite(email);
 if(!uid)throw Error('Não foi possível enviar o convite');
 try{await deps.register(uid,name)}catch{throw Error('Convite enviado, mas vínculo pendente. Revise a conta no painel de teste; não reenvie automaticamente.')}
 return {ok:true,user_id:uid};
}