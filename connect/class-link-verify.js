/* Função serializável para conferir somente a rota e ano na aba ativa.
   Não retorna UUID, nome, matrícula, escola ou valores do portal. */
(function(root){
 'use strict';
 function comparePage(expectedId,expectedYear){
  const state=s=>({version:1,state:s,writeEnabled:false});
  if(location.origin!=='https://professor.see.pb.gov.br')return state('wrong-origin');
  if(typeof expectedId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(expectedId)||expectedYear!==2027)return state('invalid-link');
  const path=location.pathname.replace(/\/$/,'');
  const match=path.match(/^\/diario\/minhas-turmas\/listagem-turmas\/turma\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/(visualizar-turma|registro-aula|frequencia|novo-registro-avaliacoes))?$/i);
  if(!match)return state('unsupported');
  const visible=e=>!e.hidden&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const anchors=Array.from(document.querySelectorAll('a[href]')).filter(e=>{try{return visible(e)&&new URL(e.href,location.origin).origin===location.origin&&new URL(e.href,location.origin).pathname==='/auth/selecionar-ano-matricula'}catch{return false}});
  // O cabeçalho observado em 2026 informa o ano e a matrícula docente.
  // Extraímos SOMENTE o ano. Se a estrutura variar, não presumimos a informação.
  const years=anchors.map(e=>String(e.innerText??e.textContent??'').trim().match(/^Ano Letivo:\s*(\d{4})(?:\s*-|\s*$)/i)?.[1]).filter(Boolean);
  if(years.length!==1)return state('year-unverified');
  if(Number(years[0])!==expectedYear)return state('year-mismatch');
  const tabs=Array.from(document.querySelectorAll('[role=tab]')).filter(visible).map(e=>String(e.innerText??e.textContent??'').trim().normalize('NFC').toLocaleUpperCase('pt-BR'));
  if(!['VISUALIZAR TURMA','REGISTRO DE AULA','REGISTRO DE AVALIAÇÕES','FREQUÊNCIA'].every(t=>tabs.includes(t)))return state('layout-unverified');
  if(match[1].toLowerCase()!==expectedId.toLowerCase())return state('class-mismatch');
  return state('route-match');
 }
 const api={comparePage};if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectClassLinkVerify=api;
})(globalThis);
