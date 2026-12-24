/* SVG line icons, local and dependency-free. */
const EduQRNavIcons={
 "Painel":'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 "Turmas":'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
 "Atividades":'<rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 11h6M9 15h6M9 19h4"/>',
 "Cartões QR":'<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M15 15h3v3h3v3M15 21v-3M21 15v-3M12 3v3M3 12h3M12 12h3"/>',
 "Correção de provas":'<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 12h10"/>',
 "Notas":'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2M8 18h2M14 18h2"/>',
 "Relatórios":'<rect x="3" y="13" width="4" height="8" rx="1"/><rect x="10" y="3" width="4" height="18" rx="1"/><rect x="17" y="8" width="4" height="13" rx="1"/>',
 "Registro de aulas":'<path d="M4 3h7a3 3 0 0 1 3 3v15a4 4 0 0 0-4-2H4zM14 6a3 3 0 0 1 3-3h3v16h-3a4 4 0 0 0-3 2"/>',
 "Diário pessoal":'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4M3 12h4M3 17h4M12 8h5M12 12h5M12 16h3"/>',
 "Configurações":'<path d="m10 3-.7 2.2-2 .9-2.1-.9-2 3.4 1.6 1.5v2.8l-1.6 1.5 2 3.4 2.1-.9 2 .9.7 2.2h4l.7-2.2 2-.9 2.1.9 2-3.4-1.6-1.5v-2.8l1.6-1.5-2-3.4-2.1.9-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/>'
};
function eduqrNavIcon(name){return '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(EduQRNavIcons[name]||'')+'</svg>'}

/* Approved iOS symbols, used only by the main navigation. */
const EduQRMenuIcons=Object.freeze({
 "Painel":'<g fill="currentColor" stroke="none"><rect x="2" y="2" width="9" height="9" rx="2"/><rect x="13" y="2" width="9" height="9" rx="2"/><rect x="2" y="13" width="9" height="9" rx="2"/><rect x="13" y="13" width="9" height="9" rx="2"/></g>',
 "Atividades":'<rect x="4" y="4" width="16" height="18" rx="2.5"/><rect x="8" y="1.5" width="8" height="5" rx="1.8" fill="currentColor" stroke="none"/><path d="M8 10h8M8 14h8M8 18h8"/>',
 "Diário pessoal":'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4M3 12h4M3 17h4M12 8h5M12 12h5M12 16h3"/>',
 "Notas":'<path fill="currentColor" stroke="none" d="M1 8.5 12 3l11 5.5L12 14zM5 13l7 3.5 7-3.5v5c-4 3.5-10 3.5-14 0z"/><path d="M22 9v8"/><rect x="20.5" y="16" width="3" height="5" rx="1.5" fill="currentColor" stroke="none"/>',
 "Correção de provas":'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 15l3 3 5-6"/>',
 "Turmas":'<g fill="currentColor" stroke="none"><circle cx="16.8" cy="6.5" r="3.8"/><path d="M16.6 12c4.1 0 7.2 2.8 7.2 6.4 0 1.4-.9 2.1-2.2 2.1h-4c.1-4-1.5-6.4-4.7-8a9 9 0 0 1 3.7-.5Z"/><circle cx="8" cy="7.5" r="4"/><path d="M8 13c4.7 0 8 3.4 8 7.2 0 1.2-.9 2-2.2 2H2.2c-1.3 0-2.2-.8-2.2-2C0 16.4 3.3 13 8 13Z"/></g>',
 "Configurações":'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M9.4 1h5.2l.7 3 2 .9 2.7-1.5 3 4.7-2.2 2.1v3.6l2.2 2.1-3 4.7-2.7-1.5-2 .9-.7 3H9.4l-.7-3-2-.9L4 20.6l-3-4.7 2.2-2.1v-3.6L1 8.1l3-4.7 2.7 1.5 2-.9zM12 7.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8Z"/>'
});
function eduqrMenuIcon(name){return '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+(EduQRMenuIcons[name]||'')+'</svg>'}
