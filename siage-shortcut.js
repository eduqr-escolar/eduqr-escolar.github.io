/* SIAGE release landing page. Official records are written by the installed extension. */
(function(root){
  'use strict';
  const VERSION='0.9.12',ARCHIVE='./downloads/SIAGEITE-'+VERSION+'.zip';
  function mount({host}){
    const doc=host.ownerDocument,tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const page=tag('div');page.className='settings-page siage-shortcut';
    const heading=tag('section');heading.className='settings-heading';
    const title=tag('h2','SIAGE');title.id='siageShortcutTitle';heading.append(title,tag('p','Acesse o portal e use o SIAGEITE para registrar aulas e preencher notas por turma.'));page.append(heading);
    function group(id,title){
      const section=tag('section');section.className='settings-group';section.setAttribute('aria-labelledby',id);
      const heading=tag('h3',title);heading.id=id;section.append(heading);page.append(section);return section;
    }
    function action(title,detail,href,icon){
      const link=tag('a');link.className='settings-action alt';link.href=href;
      const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
      for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',width:'24',height:'24'}))svg.setAttribute(key,value);
      const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',icon);svg.append(path);
      const text=tag('span');text.append(tag('strong',title),tag('small',detail));link.append(svg,text);return link;
    }
    const access=group('siageAccess','Acesso e extensão'),actions=tag('div');actions.className='settings-actions';
    const portal=action('Abrir SIAGE oficial','Entre com sua conta de professor.','https://professor.see.pb.gov.br/auth','M14 3h7v7M21 3l-11 11M10 3H3v18h18v-7');portal.target='_blank';portal.rel='noopener noreferrer';
    const archive=action('Baixar SIAGEITE','Versão '+VERSION+' · Chrome no computador.',ARCHIVE,'M12 3v12M7 10l5 5 5-5M5 16v5h14v-5');archive.download='SIAGEITE-'+VERSION+'.zip';
    const logo=tag('img');logo.src='./siageite-icon.png?v=129';logo.alt='';logo.width=32;logo.height=32;logo.className='siageite-download-icon';archive.querySelector('svg').replaceWith(logo);
    actions.append(portal,archive);access.append(actions);
    const install=group('siageInstall','Instalação e atualização'),details=tag('details');details.append(tag('summary','Como instalar ou atualizar a extensão'));
    const setup=tag('ol');
    for(const step of ['Baixe o pacote e extraia o ZIP para uma pasta permanente no computador.','No Chrome, abra chrome://extensions e ative o Modo do desenvolvedor.','Na primeira instalação, clique em Carregar sem compactação e selecione a pasta que contém manifest.json.','Para atualizar, substitua os arquivos na mesma pasta instalada, clique em Recarregar e feche a tela antiga da extensão antes de reabri-la.'])setup.append(tag('li',step));
    details.append(setup);install.append(tag('p','Já instalou? Siga direto para o registro das aulas.'),details);
    const registration=group('siageRegister','Como registrar as aulas'),steps=tag('ol');steps.className='siage-steps';
    for(const [title,detail] of [
      ['Abra a turma no SIAGE','Entre na lista de Registro de Aula da turma, sem filtros.'],
      ['Cole e confira as aulas','Abra a extensão, clique em Registrar aulas e cole as colunas Data e Conteúdo. Depois, clique em Conferir aulas.'],
      ['Informe a senha do professor','Digite a senha individual na extensão. Se desejar, marque Salvar senha neste Chrome no seu perfil pessoal.'],
      ['Inicie e aguarde','Clique uma vez em Registrar aulas. Mantenha as duas abas abertas e aguarde sem navegar no SIAGE. A extensão segue para a próxima data automaticamente.']
    ]){const item=tag('li');item.append(tag('strong',title),tag('p',detail));steps.append(item);}
    registration.append(steps);
    const note=tag('p','A extensão seleciona mês, dia e período, confirma cada registro e ignora as datas já registradas.');note.className='siage-help';registration.append(note);
    const grades=group('siageGrades','Como preencher notas');
    grades.append(tag('p','Abra a tela de notas da turma e do período no SIAGE. Exporte as notas do bimestre pelo EduQR e copie a tabela inteira do Excel, incluindo o cabeçalho. Na extensão, entre em Notas, cole e clique em Conferir estudantes. A coluna Média será ignorada. Revise o resultado e clique em Preencher notas. Depois, confira e salve manualmente no SIAGE.'));
    const info=group('siageAvailability','Recursos disponíveis'),list=tag('dl');list.className='settings-info';
    for(const [name,value] of [['Registro de aulas','Automático, turma por turma'],['Frequência','Preenchimento manual no SIAGE'],['Lançamento de notas','Colagem por nome · salvamento manual']]){const item=tag('div');item.append(tag('dt',name),tag('dd',value));list.append(item);}
    info.append(list);host.replaceChildren(page);
  }
  root.EduQRSiageShortcut=Object.freeze({mount,VERSION,ARCHIVE});
})(globalThis);
