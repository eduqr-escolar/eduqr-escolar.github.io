import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const cors = {"Access-Control-Allow-Origin":"https://eduqr-escolar.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const respond=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return respond(405,{error:"Método inválido"});
 try{
 const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,adminId=Deno.env.get("EDUQR_ADMIN_ID");
 if(!url||!key||!adminId)return respond(503,{error:"Administração não configurada"});
 const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return respond(401,{error:"Sessão necessária"});
 const api=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await api.auth.getUser(token);
 if(authError||!user||user.id!==adminId||user.banned_until&&Date.parse(user.banned_until)>Date.now())return respond(403,{error:"Acesso restrito"});
 const b=await req.json();
 if(b.action==="list"){
 const page=Number(b.page||1);if(!Number.isInteger(page)||page<1)return respond(400,{error:"Página inválida"});
 const {data,error}=await api.auth.admin.listUsers({page,perPage:50});
 if(error)throw error;
 return respond(200,{users:data.users.filter(u=>u.id!==adminId).map(u=>({id:u.id,email:u.email,blocked:!!u.banned_until&&Date.parse(u.banned_until)>Date.now()})),more:data.users.length===50});
 }
 if(b.action==="create"){
 const email=String(b.email||"").trim().toLowerCase(),password=String(b.password||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<12||password.length>128)return respond(400,{error:"Informe e-mail válido e senha inicial de 12 a 128 caracteres"});
 const {data,error}=await api.auth.admin.createUser({email,password,email_confirm:true});
 if(error)return respond(400,{error:"Cadastro não concluído. Confira e-mail e requisitos de senha."});
 return respond(200,{id:data.user.id});
 }
 if(b.action==="block"||b.action==="unblock"){
 if(typeof b.id!=="string"||! /^[0-9a-f-]{36}$/i.test(b.id)||b.id===adminId)return respond(400,{error:"Conta inválida"});
 const {error}=await api.auth.admin.updateUserById(b.id,{ban_duration:b.action==="block"?"876000h":"none"});
 if(error)throw error;
 return respond(200,{ok:true});
 }
 return respond(400,{error:"Ação inválida"});
 }catch{return respond(500,{error:"Operação não concluída"});}
});