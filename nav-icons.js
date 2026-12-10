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
 "Configurações":'<path d="m10 3-.7 2.2-2 .9-2.1-.9-2 3.4 1.6 1.5v2.8l-1.6 1.5 2 3.4 2.1-.9 2 .9.7 2.2h4l.7-2.2 2-.9 2.1.9 2-3.4-1.6-1.5v-2.8l1.6-1.5-2-3.4-2.1.9-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/>'
};
function eduqrNavIcon(name){return '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(EduQRNavIcons[name]||'')+'</svg>'}
