/* SIAGE landing page: extension instructions and export of existing EduQR data. */
(function(root){
  'use strict';
  const VERSION='0.6.1',ARCHIVE='./downloads/EduQR-Connect-'+VERSION+'.zip';
  function collect(storage,owner){
    if(typeof owner!=='string'||!owner)return [];
    const prefix='eduqr-siage-',suffix=':'+owner,records=[];
    for(let i=0;i<storage.length;i++){
      const name=storage.key(i);if(!name?.startsWith(prefix)||!name.endsWith(suffix))continue;
      const yearText=name.slice(prefix.length,-suffix.length);if(!/^(?:20\d{2}|2100)$/.test(yearText))continue;
      const year=Number(yearText);let data;
      try{data=JSON.parse(storage.getItem(name));}catch{throw Error('Os dados de '+year+' não puderam ser lidos. Eles foram preservados neste navegador.');}
      if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Os dados de '+year+' precisam ser conferidos antes da exportação. Eles foram preservados.');
      records.push({version:1,year,owner,data});
    }
    return records.sort((a,b)=>a.year-b.year);
  }
  function mount({host,owner,storage,isCurrent,download}){
    const doc=host.ownerDocument,tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const section=tag('section');section.className='siage-shortcut';section.setAttribute('aria-labelledby','siageShortcutTitle');
    const title=tag('h2','SIAGE · EduQR Connect');title.id='siageShortcutTitle';section.append(title);
    section.append(tag('p','A integração com o SIAGE agora é realizada pela extensão EduQR Connect, no computador.'));
    const actions=tag('div');actions.className='siage-shortcut-actions';
    const portal=tag('a','Abrir SIAGE oficial');portal.href='https://professor.see.pb.gov.br/auth';portal.target='_blank';portal.rel='noopener noreferrer';
    const archive=tag('a','Baixar EduQR Connect '+VERSION);archive.href=ARCHIVE;archive.download='EduQR-Connect-'+VERSION+'.zip';
    actions.append(portal,archive);section.append(actions);
    section.append(tag('p','Use o Google Chrome no computador. Se você já usa a versão '+VERSION+', pode continuar com a instalação atual.'));
    const guide=tag('details');guide.append(tag('summary','Como instalar ou atualizar a extensão'));
    const steps=tag('ol');
    for(const text of ['Baixe o pacote acima e extraia o arquivo ZIP para uma pasta permanente no computador.','No Chrome, digite chrome://extensions na barra de endereços e ative o Modo do desenvolvedor.','Na primeira instalação, clique em Carregar sem compactação e escolha a pasta que contém o arquivo manifest.json.','Para atualizar, substitua os arquivos na mesma pasta já instalada e clique em Recarregar no cartão EduQR Connect. Mantenha a instalação existente para preservar os horários e planejamentos.','Entre no SIAGE oficial, selecione o ano letivo e abra a extensão pelo ícone de extensões do Chrome.'])steps.append(tag('li',text));
    guide.append(steps);section.append(guide);
    const backup=tag('div');backup.className='siage-shortcut-backup';backup.append(tag('h3','Dados já salvos no aplicativo'));
    backup.append(tag('p','Seus planejamentos, horários e rascunhos existentes continuam guardados neste navegador. Exporte uma cópia para preservá-los.'));
    const years=tag('select');years.id='siageExportYears';const label=tag('label','Ano dos dados');label.htmlFor=years.id;backup.append(label,years);
    const all=tag('option','Todos os anos salvos');all.value='all';years.append(all);
    const status=tag('p');status.id='siageShortcutStatus';status.setAttribute('role','status');
    const save=tag('button','Exportar dados salvos');save.type='button';
    let initial=[];
    try{
      initial=collect(storage,owner);
      for(const record of initial){const option=tag('option',String(record.year));option.value=String(record.year);years.append(option);}
      status.textContent=initial.length?'Anos encontrados: '+initial.map(r=>r.year).join(', ')+'.':'Nenhum dado SIAGE foi encontrado para este professor neste navegador.';
      save.disabled=!initial.length;years.disabled=!initial.length;
    }catch(e){status.textContent=e.message;save.disabled=true;years.disabled=true;}
    save.onclick=()=>{
      try{
        if(!section.isConnected||!isCurrent())throw Error('O perfil ou a tela mudou. Abra o SIAGE novamente para exportar os dados do professor atual.');
        const records=collect(storage,owner).filter(r=>years.value==='all'||String(r.year)===years.value);
        if(!records.length)throw Error('Nenhum dado encontrado para a seleção.');
        const payload=years.value==='all'?{format:'eduqr-siage-backup',version:2,owner,years:records}:records[0];
        const name=years.value==='all'?'EduQR-SIAGE-backup-completo.json':'eduqr-siage-'+records[0].year+'.json';
        download(name,JSON.stringify(payload,null,2),'application/json');
        status.textContent='Arquivo de backup preparado com '+records.length+' ano(s). Os dados originais foram preservados.';
      }catch(e){status.textContent=e.message||'Não foi possível exportar os dados.';}
    };
    backup.append(save,status,tag('small','O backup guarda os dados do aplicativo. Ele não transfere os registros automaticamente para a extensão. Os horários e rascunhos já salvos no Connect permanecem na própria extensão.'));
    section.append(backup);host.replaceChildren(section);
  }
  root.EduQRSiageShortcut=Object.freeze({mount,collect,VERSION,ARCHIVE});
})(globalThis);
