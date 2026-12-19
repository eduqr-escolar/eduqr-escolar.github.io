(() => {
  'use strict';

  const model = EduQRDemo;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const options = (items, selected, placeholder = 'Selecione') =>
    (placeholder ? '<option value="">' + esc(placeholder) + '</option>' : '') +
    items.map(item => '<option value="' + esc(item.id) + '"' + (item.id === selected ? ' selected' : '') + '>' + esc(item.name) + '</option>').join('');
  const button = (label, action, id = '', type = 'secondary') =>
    '<button type="button" class="button ' + type + '" data-action="' + action + '" data-id="' + esc(id) + '">' + esc(label) + '</button>';
  const tag = (label, kind = '') => '<span class="tag ' + kind + '">' + esc(label) + '</span>';
  const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const storageKey = 'eduqr:multi:preview:2027:1';
  const view = { role: 'admin', page: 'overview', studentId: 'aluno-1001', teacherId: 'teacher-1', assignmentId: 'assignment-1', period: '1' };
  const storageFields = ['classes', 'students', 'teachers', 'assignments', 'grades', 'activities'];
  const studentRows = () => state.students.slice().sort(model.byName);
  const classRows = () => state.classes.slice().sort(model.byName);
  const teacherRows = () => state.teachers.slice().sort(model.byName);
  const className = id => model.find(state.classes, id)?.name || 'Turma indisponível';
  let state = model.seed();
  let edit = null;
  let noticeTimer;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved?.version === 1 && storageFields.every(name => Array.isArray(saved[name]))) state = saved;
  } catch {}

  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
  }

  function notify(text, error = false) {
    clearTimeout(noticeTimer);
    const notice = $('notice');
    notice.textContent = text;
    notice.classList.toggle('error', error);
    notice.hidden = false;
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 5200);
  }

  function makeId() {
    const data = crypto.getRandomValues(new Uint8Array(9));
    return Array.from(data, n => n.toString(16).padStart(2, '0')).join('');
  }

  const nav = {
    admin: [['overview', 'Visão geral'], ['classes', 'Turmas'], ['students', 'Estudantes'], ['teachers', 'Professores'], ['cards', 'Cartões QR']],
    teacher: [['teacher', 'Minhas turmas']],
    student: [['student', 'Minhas disciplinas']],
  };
  const roleLabels = { admin: 'Administração', teacher: 'Área do professor', student: 'Portal do estudante' };
  const pageHeading = (title, details, actions = '') =>
    '<div class="page-heading"><div><h1>' + esc(title) + '</h1><p>' + esc(details) + '</p></div>' + actions + '</div>';
  const empty = message => '<p class="empty">' + esc(message) + '</p>';
  const field = (label, markup) => '<label class="field">' + esc(label) + markup + '</label>';
  const select = (name, items, selected, placeholder) => '<select id="' + name + '" name="' + name + '" required>' + options(items, selected, placeholder) + '</select>';
  const periodFields = ['1', '2', '3', '4'].map(id => ({ id, name: id + 'º bimestre' }));

  function currentStudent() {
    return model.find(state.students, view.studentId) || studentRows()[0];
  }

  function card(student) {
    return '<div class="student-card"><div><p class="card-label">EduQR 2027</p><h3>' + esc(student.name) +
      '</h3><p class="small">' + esc(className(student.classId)) + ' · ' + esc(student.registration) +
      '</p></div><div class="qr" data-qr="' + esc(model.cardCode(student)) + '" role="img" aria-label="QR Code demonstrativo de ' + esc(student.name) + '"></div></div>';
  }

  function cardSummary(student, full = false) {
    if (!student) return empty('Cadastre um estudante para visualizar o cartão.');
    const subjects = model.portalSubjects(state, student.id, '1').map(row => row.subject);
    return card(student) + (subjects.length ? '<div class="tag-row">' + subjects.map(name => tag(name)).join('') + '</div>' : '') +
      '<div class="button-group card-actions">' + button('Abrir portal de exemplo', 'open-portal', student.id, 'primary') +
      (full ? button('Imprimir cartão de teste', 'print-card', student.id) : '') + '</div>';
  }

  function drawCodes(container) {
    for (const target of container.querySelectorAll('[data-qr]')) {
      try { new QRCode(target, { text: target.dataset.qr, width: 74, height: 74, correctLevel: QRCode.CorrectLevel.M }); }
      catch { target.textContent = 'QR indisponível'; }
    }
  }

  function table(headers, rows, fallback, label) {
    return '<div class="table-scroll" tabindex="0" aria-label="' + esc(label) + '"><table><thead><tr>' +
      headers.map(value => '<th scope="col">' + esc(value) + '</th>').join('') +
      '</tr></thead><tbody>' + (rows.join('') || '<tr><td class="table-blank" colspan="' + headers.length + '">' + esc(fallback) + '</td></tr>') +
      '</tbody></table></div>';
  }

  function studentTable(students, sample) {
    return table(['Estudante', 'Turma', 'Ações'], students.map(row =>
      '<tr><td><strong>' + esc(row.name) + '</strong><span class="small">' + esc(row.registration) + '</span></td><td>' +
      esc(className(row.classId)) + '</td><td><div class="button-group">' + button('Cartão QR', 'open-card', row.id, 'quiet') +
      (!sample ? button('Editar', 'edit-student', row.id, 'quiet') : '') + '</div></td></tr>'
    ), 'Nenhum estudante encontrado.', 'Estudantes cadastrados');
  }

  function overview() {
    const counts = [['Turmas', state.classes.length], ['Estudantes', state.students.length], ['Professores ativos', state.teachers.filter(teacher => teacher.active).length]];
    return pageHeading('Administração escolar', 'ECIT EEFM Gertrudes Leite · Ano letivo de 2027', button('Cadastrar estudante', 'edit-student', '', 'primary')) +
      '<div class="metrics">' + counts.map(([label, count]) => '<div class="metric"><span>' + label + '</span><strong>' + count + '</strong></div>').join('') +
      '</div><div class="admin-grid"><section class="surface"><div class="section-heading"><h2>Estudantes</h2>' +
      button('Ver todos', 'navigate', 'students', 'quiet') + '</div>' + studentTable(studentRows().slice(0, 4), true) +
      '</section><section class="surface"><div class="section-heading"><div><h2>Cartão do estudante</h2><p class="small">Um QR para todas as disciplinas</p></div></div>' +
      cardSummary(currentStudent()) + '</section></div>';
  }

  function classes() {
    return pageHeading('Turmas', 'Cadastre as turmas que os professores vão compartilhar.', button('Cadastrar turma', 'edit-class', '', 'primary')) +
      '<section class="surface">' + table(['Turma', 'Turno', 'Estudantes', 'Ações'], classRows().map(row =>
        '<tr><td><strong>' + esc(row.name) + '</strong></td><td>' + esc(row.shift) + '</td><td>' + state.students.filter(s => s.classId === row.id).length +
        '</td><td>' + button('Editar', 'edit-class', row.id, 'quiet') + '</td></tr>'), 'Nenhuma turma cadastrada.', 'Turmas da escola') + '</section>';
  }

  function students() {
    return pageHeading('Estudantes', 'Use a matrícula para manter um cadastro único por estudante.', button('Cadastrar estudante', 'edit-student', '', 'primary')) +
      '<section class="surface"><div class="filters">' +
      field('Buscar estudante', '<input id="student-search" type="search" placeholder="Nome ou matrícula" maxlength="100">') +
      field('Turma', '<select id="student-class-filter">' + options(classRows(), '', 'Todas as turmas') + '</select>') +
      '</div><div id="student-table">' + studentTable(studentRows(), false) + '</div></section>';
  }

  function teachers() {
    return pageHeading('Professores', 'Cadastre os professores e defina as turmas e disciplinas de cada um.', button('Cadastrar professor', 'edit-teacher', '', 'primary')) +
      '<section class="surface"><div class="section-heading"><h2>Cadastro de professores</h2></div>' +
      table(['Professor', 'Situação', 'Ações'], teacherRows().map(row =>
        '<tr><td><strong>' + esc(row.name) + '</strong><span class="small">' + esc(row.email) + '</span></td><td>' +
        tag(row.active ? 'Ativo' : 'Bloqueado', row.active ? 'green' : 'amber') + '</td><td>' + button('Editar', 'edit-teacher', row.id, 'quiet') + '</td></tr>'
      ), 'Nenhum professor cadastrado.', 'Professores da escola') + '</section>' +
      '<section class="surface"><div class="section-heading"><h2>Vínculos de turma e disciplina</h2>' + button('Vincular professor', 'edit-assignment', '', 'primary') + '</div>' +
      table(['Professor', 'Turma', 'Disciplina', 'Ações'], state.assignments.map(row =>
        '<tr><td>' + esc(model.find(state.teachers, row.teacherId)?.name || '') + '</td><td>' + esc(className(row.classId)) + '</td><td>' + esc(row.subject) +
        '</td><td>' + button('Editar', 'edit-assignment', row.id, 'quiet') + '</td></tr>'
      ), 'Nenhum professor vinculado a uma turma e disciplina.', 'Vínculos de professores') + '</section>';
  }

  function cards() {
    const student = currentStudent();
    return pageHeading('Cartões QR', 'O cartão acompanha o estudante mesmo quando ele muda de turma.') +
      '<section class="surface card-view">' + field('Estudante', select('card-student', studentRows(), student?.id, 'Selecione um estudante')) + cardSummary(student, true) +
      '<p class="small profile-note">Cartão demonstrativo para visualizar o formato e simular o acesso ao portal.</p></section>';
  }

  function teacher() {
    const active = teacherRows().filter(row => row.active);
    const teacher = model.find(active, view.teacherId) || active[0];
    if (teacher) view.teacherId = teacher.id;
    const assignments = model.assignmentsFor(state, teacher?.id);
    const selected = model.find(assignments, view.assignmentId) || assignments[0];
    view.assignmentId = selected?.id || '';
    const heading = pageHeading('Minhas turmas', 'Lance notas das turmas e disciplinas atribuídas ao professor selecionado.');
    if (!teacher) return heading + '<section class="surface">' + empty('Cadastre um professor ativo na área administrativa.') + '</section>';
    const choices = assignments.map(row => ({ id: row.id, name: className(row.classId) + ' · ' + row.subject }));
    const students = selected ? studentRows().filter(row => row.classId === selected.classId) : [];
    return heading + '<section class="surface"><div class="filters">' +
      field('Professor de exemplo', select('demo-teacher', active, teacher.id, '')) +
      field('Turma e disciplina', select('teacher-assignment', choices, selected?.id, choices.length ? '' : 'Sem vínculo')) +
      field('Período', select('period', periodFields, view.period, '')) + '</div>' +
      (selected ? table(['Estudante', 'Nota do bimestre', 'Publicada', 'Ações'], students.map(row => {
        const grade = model.gradeOf(state, row.id, selected.subject, view.period);
        return '<tr data-student="' + esc(row.id) + '"><td><strong>' + esc(row.name) + '</strong></td><td><input class="grade-entry" aria-label="Nota de ' +
          esc(row.name) + '" inputmode="decimal" maxlength="4" value="' + (grade?.draft == null ? '' : esc(fmt.format(grade.draft))) +
          '"></td><td class="grade-published">' + (grade?.published == null ? '—' : fmt.format(grade.published)) +
          '</td><td><div class="button-group">' + button('Salvar rascunho', 'save-grade', row.id) + button('Publicar', 'publish-grade', row.id, 'primary') +
          '</div></td></tr>';
      }), 'Nenhum estudante nesta turma.', 'Lançamento de notas') : empty('Vincule este professor a uma turma e disciplina na área administrativa.')) + '</section>';
  }

  function student() {
    const selected = currentStudent();
    if (!selected) return pageHeading('Portal do estudante', 'Atividades e notas por disciplina.') +
      '<section class="surface">' + empty('Cadastre um estudante para experimentar o portal.') + '</section>';
    const rows = model.portalSubjects(state, selected.id, view.period);
    return pageHeading('Portal do estudante', selected.name + ' · ' + className(selected.classId)) +
      '<section class="surface"><div class="filters portal-filter">' +
      field('Estudante de exemplo', select('portal-student', studentRows(), selected.id, '')) +
      field('Período', select('period', periodFields, view.period, '')) +
      '</div>' + (rows.length ? '<div class="subject-grid">' + rows.map(row =>
        '<article class="subject-panel"><h2>' + esc(row.subject) + '</h2><p class="subject-grade">' + (row.grade === null ? '—' : fmt.format(row.grade)) +
        '</p><p class="small">' + (row.grade === null ? 'Nota ainda não publicada' : 'Média publicada no bimestre') + '</p>' +
        (row.activities.length ? '<div class="subject-activities"><h3>Atividades</h3><ul>' + row.activities.map(activity =>
          '<li><span>' + esc(activity.name) + '</span>' + tag(activity.done ? 'Concluída' : 'Pendente', activity.done ? 'green' : 'amber') + '</li>'
        ).join('') + '</ul></div>' : '') + '</article>'
      ).join('') + '</div>' : empty('Nenhuma disciplina disponível para este estudante.')) + '</section>';
  }

  const pages = { overview, classes, students, teachers, cards, teacher, student };

  function render() {
    $('toolbar-title').textContent = roleLabels[view.role];
    $('profile').value = view.role;
    $('navigation').innerHTML = nav[view.role].map(([page, label]) => '<button type="button" class="nav-button" data-action="navigate" data-id="' + page + '"' +
      (view.page === page ? ' aria-current="page"' : '') + '>' + label + '</button>').join('');
    $('content').innerHTML = pages[view.page]();
    drawCodes($('content'));
  }

  function changeRole(role) {
    if (!Object.hasOwn(nav, role)) return;
    view.role = role;
    view.page = nav[role][0][0];
    render();
  }

  function navigate(page) {
    if (!nav[view.role].some(([target]) => target === page)) return;
    view.page = page;
    render();
  }

  const adminEditor = {
    class: { rows: 'classes', noun: 'turma', label: 'Turma', page: 'classes' },
    student: { rows: 'students', noun: 'estudante', label: 'Estudante', page: 'students' },
    teacher: { rows: 'teachers', noun: 'professor', label: 'Professor', page: 'teachers' },
    assignment: { rows: 'assignments', noun: 'vínculo', label: 'Vínculo', page: 'teachers' },
  };
  const input = (name, value, limit, type = 'text') =>
    '<input name="' + name + '" type="' + type + '" value="' + esc(value) + '" maxlength="' + limit + '" required>';

  function openEditor(type, id) {
    const editor = adminEditor[type];
    if (view.role !== 'admin' || !editor) return;
    const row = model.find(state[editor.rows], id) || {};
    let markup = '';
    if (type === 'class') {
      markup = field('Nome da turma', input('name', row.name, 60)) +
        field('Turno', select('shift', ['Integral', 'Manhã', 'Tarde', 'Noite'].map(name => ({ id: name, name })), row.shift || 'Integral', ''));
    } else if (type === 'student') {
      if (!state.classes.length) { notify('Cadastre uma turma antes de incluir estudantes.', true); return; }
      markup = field('Nome completo', input('name', row.name, 100)) + field('Matrícula', input('registration', row.registration, 32)) +
        field('Turma', select('classId', classRows(), row.classId, 'Selecione a turma'));
    } else if (type === 'teacher') {
      markup = field('Nome completo', input('name', row.name, 100)) + field('E-mail', input('email', row.email, 120, 'email')) +
        field('Situação', select('status', [{ id: 'active', name: 'Ativo' }, { id: 'blocked', name: 'Bloqueado' }], row.active === false ? 'blocked' : 'active', ''));
    } else {
      const active = teacherRows().filter(teacher => teacher.active);
      if (!active.length || !state.classes.length) { notify('Cadastre uma turma e um professor ativo antes de criar o vínculo.', true); return; }
      markup = field('Professor', select('teacherId', active, row.teacherId, 'Selecione o professor')) +
        field('Turma', select('classId', classRows(), row.classId, 'Selecione a turma')) +
        field('Disciplina', '<input name="subject" list="subjects" maxlength="60" value="' + esc(row.subject) + '" required><datalist id="subjects">' +
        model.subjects.map(name => '<option value="' + esc(name) + '"></option>').join('') + '</datalist>');
    }
    edit = { type, id };
    $('dialog-title').textContent = id ? 'Editar ' + editor.noun : type === 'assignment' ? 'Vincular professor' : 'Cadastrar ' + editor.noun;
    $('edit-fields').innerHTML = markup;
    $('edit-error').hidden = true;
    $('edit-dialog').showModal();
    $('edit-fields').querySelector('input,select')?.focus();
  }

  function refreshStudentTable() {
    const query = model.normal($('student-search').value);
    const classId = $('student-class-filter').value;
    $('student-table').innerHTML = studentTable(studentRows().filter(row =>
      (!classId || row.classId === classId) && (!query || model.normal(row.name).includes(query) || model.normal(row.registration).includes(query))
    ), false);
  }

  $('edit-form').addEventListener('submit', event => {
    event.preventDefault();
    if (view.role !== 'admin' || !edit) return;
    try {
      const row = model.saveAdmin(state, edit.type, edit.id, Object.fromEntries(new FormData(event.currentTarget)), makeId);
      if (edit.type === 'student') view.studentId = row.id;
      persist();
      $('edit-dialog').close();
      const editor = adminEditor[edit.type];
      navigate(editor.page);
      notify(editor.label + ' salvo no ambiente de demonstração.');
      edit = null;
    } catch (error) {
      $('edit-error').textContent = error.message;
      $('edit-error').hidden = false;
    }
  });

  document.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const { action, id } = target.dataset;
    if (action === 'navigate') navigate(id);
    else if (action.startsWith('edit-')) openEditor(action.slice(5), id);
    else if (action === 'close-dialog') $('edit-dialog').close();
    else if ((action === 'open-card' || action === 'open-portal' || action === 'print-card') && view.role === 'admin') {
      const student = model.find(state.students, id);
      if (!student) return;
      view.studentId = student.id;
      if (action === 'open-card') navigate('cards');
      if (action === 'open-portal') {
        view.period = '1';
        changeRole('student');
      }
      if (action === 'print-card') {
        $('print-sheet').innerHTML = '<p class="small">Cartão de demonstração · ECIT Gertrudes Leite</p>' + card(student);
        drawCodes($('print-sheet'));
        requestAnimationFrame(() => window.print());
      }
    } else if ((action === 'save-grade' || action === 'publish-grade') && view.role === 'teacher') {
      try {
        const row = target.closest('tr');
        const input = row.querySelector('.grade-entry');
        const publish = action === 'publish-grade';
        model.saveGrade(state, view.teacherId, view.assignmentId, id, view.period, input.value, publish);
        persist();
        const assignment = model.find(state.assignments, view.assignmentId);
        const saved = model.gradeOf(state, id, assignment.subject, view.period);
        input.value = saved.draft === null ? '' : fmt.format(saved.draft);
        row.querySelector('.grade-published').textContent = saved.published === null ? '—' : fmt.format(saved.published);
        notify(publish ? 'Nota publicada no portal de demonstração.' : 'Rascunho salvo.');
      } catch (error) { notify(error.message, true); }
    }
  });

  document.addEventListener('change', event => {
    const target = event.target;
    if (target.id === 'profile') changeRole(target.value);
    else if (target.id === 'student-class-filter') refreshStudentTable();
    else {
      const filters = { 'card-student': 'studentId', 'portal-student': 'studentId', 'demo-teacher': 'teacherId', 'teacher-assignment': 'assignmentId', period: 'period' };
      if (Object.hasOwn(filters, target.id)) {
        view[filters[target.id]] = target.value;
        render();
      }
    }
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'student-search') refreshStudentTable();
  });

  render();
})();
