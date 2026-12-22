/* SIAGE release landing page. Official records are written by the installed extension. */
(function(root){
  'use strict';
  const VERSION='0.9.7',ARCHIVE='./downloads/EduQR-Connect-'+VERSION+'.zip';
  function mount({host}){
    const doc=host.ownerDocument,tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const section=tag('section');section.className='siage-shortcut';section.setAttribute('aria-labelledby','siageShortcutTitle');
    const title=tag('h2','SIAGE · EduQR Connect');title.id='siageShortcutTitle';section.append(title);
    section.append(tag('p','Registre as aulas pendentes de uma turma em sequência: cole as datas e os conteúdos, informe a senha e inicie o registro.'));
    section.append(tag('p','Versão '+VERSION+' · Google Chrome no computador.'));
    const actions=tag('div');actions.className='siage-shortcut-actions';
    const archive=tag('a','Baixar EduQR Connect '+VERSION);archive.href=ARCHIVE;archive.download='EduQR-Connect-'+VERSION+'.zip';
    const portal=tag('a','Abrir SIAGE oficial');portal.href='https://professor.see.pb.gov.br/auth';portal.target='_blank';portal.rel='noopener noreferrer';
    actions.append(archive,portal);section.append(actions);
    const install=tag('details');install.append(tag('summary','Como instalar ou atualizar'));
    const setup=tag('ol');
    for(const step of ['Baixe o pacote e extraia o ZIP para uma pasta permanente no computador.','No Chrome, abra chrome://extensions e ative o Modo do desenvolvedor.','Na primeira instalação, clique em Carregar sem compactação e selecione a pasta que contém manifest.json.','Para atualizar, substitua os arquivos na mesma pasta instalada, clique em Recarregar e feche a tela antiga da extensão antes de reabri-la.'])setup.append(tag('li',step));
    install.append(setup);section.append(install);
    section.append(tag('h3','Como registrar as aulas'));
    const use=tag('ol');
    for(const step of ['No SIAGE, abra a turma e a lista de Registro de Aula, sem filtros.','Abra a extensão, clique em Registrar aulas e cole Data e Conteúdo. Clique em Conferir aulas.','Informe a senha individual do professor. Se desejar, marque Salvar senha neste Chrome no seu perfil pessoal.','Clique uma vez em Registrar aulas e aguarde. Mantenha as duas abas abertas, sem navegar no SIAGE durante a execução.'])use.append(tag('li',step));
    section.append(use);
    section.append(tag('p','A extensão seleciona o mês e o dia, usa o período do calendário da turma e confirma cada registro antes de avançar. As datas já registradas são ignoradas.'));
    section.append(tag('small','Disponível para registro de aulas. Frequência e lançamento de notas ainda não estão incluídos.'));
    host.replaceChildren(section);
  }
  root.EduQRSiageShortcut=Object.freeze({mount,VERSION,ARCHIVE});
})(globalThis);
