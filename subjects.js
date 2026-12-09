/* Seleção de disciplinas por conta; não modifica registros históricos. */
const EduQRSubjects=(()=>{
 const admin="b1a0fe87-851d-4954-a628-a96521b107e4",fixed="Sociologia";
 const list=["Arte","Biologia","Educação Física","Filosofia","Física","Geografia","História","Língua Espanhola","Língua Inglesa","Língua Portuguesa","Matemática","Química","Sociologia","Redação","Projeto de Vida","Prática Integradora 1","Prática Integradora 2","Comunicação, Expressões e Corporeidade","Eletiva","Estudo Orientado","Empreendedorismo","Educação Financeira","Informática","Formação Técnica e Profissional"];
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function options(owner,value="",all=false,legacy=false){const isAdmin=owner===admin;const values=isAdmin?[fixed]:[...list];if(legacy&&value&&!values.includes(value))values.push(value);const selected=isAdmin?(legacy&&value?value:fixed):value;return (isAdmin?"":'<option value="">'+(all?"Todas":"Selecione")+'</option>')+values.map(v=>'<option value="'+escape(v)+'"'+(v===selected?' selected':'')+'>'+escape(v)+'</option>').join("");}
 function configure(el,owner,value="",all=false,legacy=false){el.innerHTML=options(owner,value,all,legacy);}
 return {admin,fixed,list,options,configure};
})();
