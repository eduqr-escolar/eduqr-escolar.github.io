/* SIAGEITE download and teacher instructions. Official records stay in SIAGE. */
(function(root){
  'use strict';
  const VERSION='0.9.21',ARCHIVE='./downloads/SIAGEITE-'+VERSION+'.zip';
  function mount({host}){
    const doc=host.ownerDocument,tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const page=tag('div');page.className='settings-page siage-shortcut';
    const heading=tag('section');heading.className='settings-heading';
    const title=tag('h2','SIAGE');title.id='siageShortcutTitle';
    heading.append(title,tag('p','O registro de aulas está disponível na extensão SIAGEITE, junto com frequências e preenchimento assistido de notas.'));page.append(heading);
    function group(id,title){
      const section=tag('section');section.className='settings-group';section.setAttribute('aria-labelledby',id);
      const h=tag('h3',title);h.id=id;section.append(h);page.append(section);return section;
    }
    function action(title,detail,href,pathData){
      const link=tag('a');link.className='settings-action alt';link.href=href;
      const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
      for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',width:'24',height:'24'}))svg.setAttribute(key,value);
      const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',pathData);svg.append(path);
      const text=tag('span');text.append(tag('strong',title),tag('small',detail));link.append(svg,text);return link;
    }
    function steps(section,entries){
      const list=tag('ol');list.className='siage-steps';
      for(const [title,detail] of entries){const item=tag('li');item.append(tag('strong',title),tag('p',detail));list.append(item);}section.append(list);
    }
    const access=group('siageAccess','SIAGEITE disponível para download'),actions=tag('div');actions.className='settings-actions';
    const archive=action('Baixar SIAGEITE','Versão '+VERSION+' · Chrome no computador.',ARCHIVE,'M12 3v12M7 10l5 5 5-5M5 16v5h14v-5');archive.download='SIAGEITE-'+VERSION+'.zip';
    const logo=tag('img');logo.src='./siageite-icon.png?v=130';logo.alt='';logo.width=32;logo.height=32;logo.className='siageite-download-icon';archive.querySelector('svg').replaceWith(logo);
    const portal=action('Abrir SIAGE oficial','Entre com sua conta de professor.','https://professor.see.pb.gov.br/auth','M14 3h7v7M21 3l-11 11M10 3H3v18h18v-7');portal.target='_blank';portal.rel='noopener noreferrer';
    actions.append(archive,portal);access.append(actions);
    const available=tag('dl');available.className='settings-info';
    for(const [name,value] of [['Registro de aulas','Disponível na extensão · automático por turma'],['Registro de frequências','Automático por data e tempos, com senha e confirmação'],['Notas','Preenchimento assistido · conferência e salvamento manuais']]){const item=tag('div');item.append(tag('dt',name),tag('dd',value));available.append(item);}access.append(available);
    const install=group('siageInstall','Instalação e atualização');
    for(const [summary,entries] of [
      ['Como instalar no Chrome',['Baixe o pacote SIAGEITE e extraia o ZIP para uma pasta permanente no computador.','No Chrome, abra chrome://extensions e ative o Modo do desenvolvedor.','Clique em Carregar sem compactação e selecione a pasta que contém o arquivo manifest.json.','Abra o SIAGE e, pelo ícone da extensão, escolha Registro de aulas, Registro de frequências ou Notas.']],
      ['Como atualizar uma instalação existente',['Extraia os novos arquivos na mesma pasta em que a extensão já está instalada, substituindo os anteriores.','Abra chrome://extensions e clique em Recarregar na SIAGEITE.','Feche as telas antigas da extensão e abra novamente pelo ícone do Chrome.']]
    ]){const details=tag('details'),list=tag('ol');details.append(tag('summary',summary));for(const text of entries)list.append(tag('li',text));details.append(list);install.append(details);}
    const lessons=group('siageLessons','Como registrar aulas');
    steps(lessons,[
      ['Abra a turma no SIAGE','Entre em Registro de Aula da turma e deixe a listagem sem filtros.'],
      ['Cole e confira as aulas','Na extensão, escolha Registro de aulas, confira a turma e cole as colunas Data e Conteúdo. Clique em Conferir aulas. A metodologia padrão é Aula dialogada.'],
      ['Informe a senha na extensão','Digite a senha individual. Se desejar, marque Salvar senha neste Chrome apenas no seu perfil pessoal.'],
      ['Inicie uma única vez','Clique uma vez em Registrar aulas. A extensão salva, confirma com a senha, verifica o registro e avança automaticamente para a próxima data.']
    ]);
    const lessonHelp=tag('p','Mantenha as duas abas abertas e aguarde sem navegar no SIAGE durante o registro. As datas já registradas são preservadas. Para continuar em outra turma, abra sua listagem no SIAGE e clique em Atualizar turma na extensão.');lessonHelp.className='siage-help';lessons.append(lessonHelp);
    const attendance=group('siageAttendance','Como registrar frequências');
    steps(attendance,[
      ['Abra Frequência da turma','No SIAGE, abra a turma e entre na listagem de Frequência, sem filtros. Na extensão, escolha Registro de frequências e confira a turma reconhecida.'],
      ['Escolha os dias e os tempos','Marque os dias no calendário e selecione os tempos de 1º a 9º de cada data. Você também pode colar as colunas Data e Tempos.'],
      ['Informe a senha e inicie','Digite a senha individual na extensão e clique uma vez em Registrar frequências. A extensão preenche a data, aguarda o período automático do SIAGE, seleciona os tempos, salva e confirma.'],
      ['Aguarde a sequência automática','A próxima data começa após a conferência da data e de todos os tempos na listagem. Os tempos já registrados são preservados. Ao terminar a turma, abra a próxima no SIAGE e clique em Atualizar turma.']
    ]);
    const attendanceHelp=tag('p','Os estudantes permanecem como presentes, conforme o padrão do SIAGE. Ajuste manualmente as faltas reais no portal. Mantenha as abas abertas durante a execução. Se aparecer Autorizar nova tentativa, confira no SIAGE se os registros continuam faltando antes de autorizar pelo quadro da extensão.');attendanceHelp.className='siage-help';attendance.append(attendanceHelp);
    const grades=group('siageGrades','Como preencher notas');
    grades.append(tag('p','Abra a turma e o período na tela de notas do SIAGE. No EduQR, exporte as notas do bimestre e copie a tabela inteira do Excel, incluindo o cabeçalho. Na extensão, escolha Notas, cole a tabela e clique em Conferir estudantes. Revise e clique em Preencher notas. Depois, confira os valores e salve manualmente no SIAGE, inserindo a senha e confirmando no portal. A coluna Média é ignorada; use a exportação bimestral.'));
    host.replaceChildren(page);
  }
  root.EduQRSiageShortcut=Object.freeze({mount,VERSION,ARCHIVE});
})(globalThis);
