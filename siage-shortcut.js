/* SIAGEITE launch notice. Official records remain in the SIAGE portal. */
(function(root){
  'use strict';
  const VERSION='0.9.13',ARCHIVE='./downloads/SIAGEITE-'+VERSION+'.zip';
  function mount({host}){
    const doc=host.ownerDocument,tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const page=tag('div');page.className='settings-page siage-shortcut';
    const heading=tag('section');heading.className='settings-heading';
    const title=tag('h2','SIAGE');title.id='siageShortcutTitle';
    heading.append(title,tag('p','Acesse o portal oficial e acompanhe as novidades do SIAGEITE.'));page.append(heading);
    const notice=tag('section');notice.className='settings-group';notice.setAttribute('aria-labelledby','siageLaunchTitle');
    const logo=tag('img');logo.src='./siageite-icon.png?v=130';logo.alt='';logo.width=48;logo.height=48;
    const launchTitle=tag('h3','SIAGEITE será lançado em breve');launchTitle.id='siageLaunchTitle';
    notice.append(logo,launchTitle,tag('p','Estamos concluindo os recursos de registro de aulas, frequências e preenchimento de notas. O download será disponibilizado após a conclusão e os testes.'));page.append(notice);
    const access=tag('section');access.className='settings-group';access.setAttribute('aria-labelledby','siageAccess');
    const accessTitle=tag('h3','Portal oficial');accessTitle.id='siageAccess';access.append(accessTitle);
    const actions=tag('div');actions.className='settings-actions';
    const portal=tag('a');portal.className='settings-action alt';portal.href='https://professor.see.pb.gov.br/auth';portal.target='_blank';portal.rel='noopener noreferrer';
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',width:'24',height:'24'}))svg.setAttribute(key,value);
    const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M14 3h7v7M21 3l-11 11M10 3H3v18h18v-7');svg.append(path);
    const text=tag('span');text.append(tag('strong','Abrir SIAGE oficial'),tag('small','Entre com sua conta de professor.'));portal.append(svg,text);
    actions.append(portal);access.append(actions);page.append(access);host.replaceChildren(page);
  }
  root.EduQRSiageShortcut=Object.freeze({mount,VERSION,ARCHIVE});
})(globalThis);
