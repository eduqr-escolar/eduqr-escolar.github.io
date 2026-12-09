// Draft only. Deploy ONLY in isolated test project after RLS/legacy endpoint audit.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { inviteTeacher } from "./invite-core.js";
const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const expected="https://nzobevplynnsawsanpba.supabase.co";
const origin=Deno.env.get("EDUQR73_PILOT_ORIGIN")||"";
Deno.serve(async req=>{
 const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 if(url!==expected||!key||!origin)return reply({error:"Ambiente experimental não configurado"},503);
 if(req.headers.get("Origin")!==origin)return reply({error:"Origem não autorizada"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({error:"Método inválido"},405);
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"Entre na sua conta"},401);
 const server=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
 const bodyText=await req.text();if(bodyText.length>4096)return reply({error:"Solicitação inválida"},400);
 const body=JSON.parse(bodyText);
 const out=await inviteTeacher({
  authenticate:async(token:string)=>{const {data,error}=await server.auth.getUser(token);return error?null:data.user},
  isActiveAdmin:async(id:string)=>{const {data,error}=await server.from("eduqr73_members").select("role,active").eq("user_id",id).maybeSingle();return !error&&data?.role==="admin"&&data.active===true},
  invite:async(email:string)=>{const {data,error}=await server.auth.admin.inviteUserByEmail(email,{redirectTo:origin+"/v73/aceitar-convite.html"});if(error)throw Error("Não foi possível enviar o convite");return data.user?.id},
  register:async(uid:string,name:string)=>{const {error}=await server.from("eduqr73_members").insert({user_id:uid,name,role:"teacher",active:true});if(error)throw error}
 },auth.slice(7),body);
 return reply(out);
 }catch(e){const msg=e instanceof Error?e.message:"Falha na operação";const safe=["Acesso administrativo necessário","Informe nome e e-mail","Confira nome e e-mail","Não foi possível enviar o convite","Convite enviado, mas vínculo pendente. Revise a conta no painel de teste; não reenvie automaticamente."];return reply({error:safe.includes(msg)?msg:"Falha na operação"},msg===safe[0]?403:400)}
});