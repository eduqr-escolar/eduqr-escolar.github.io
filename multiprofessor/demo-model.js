(function (root) {
  'use strict';

  const subjects = ['Arte', 'Biologia', 'Geografia', 'História', 'Língua Portuguesa', 'Matemática', 'Sociologia'];
  const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
  const normal = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
  const byName = (first, second) => collator.compare(first.name, second.name);

  function seed() {
    return {
      version: 1,
      classes: [
        { id: 'class-1a', name: '1ª série A', shift: 'Integral' },
        { id: 'class-1b', name: '1ª série B', shift: 'Integral' },
        { id: 'class-2a', name: '2ª série A', shift: 'Integral' },
      ],
      teachers: [
        { id: 'teacher-1', name: 'Lara Souza', email: 'lara@example.org', active: true },
        { id: 'teacher-2', name: 'Caio Martins', email: 'caio@example.org', active: true },
        { id: 'teacher-3', name: 'Beatriz Lima', email: 'beatriz@example.org', active: true },
      ],
      students: [
        { id: 'aluno-1001', name: 'Alice Ferreira', registration: '2027-001', classId: 'class-1a' },
        { id: 'aluno-1002', name: 'Bruno Almeida', registration: '2027-002', classId: 'class-1a' },
        { id: 'aluno-1003', name: 'Camila Nascimento', registration: '2027-003', classId: 'class-1b' },
        { id: 'aluno-1004', name: 'Daniel Oliveira', registration: '2027-004', classId: 'class-2a' },
        { id: 'aluno-1005', name: 'Elisa Santos', registration: '2027-005', classId: 'class-2a' },
        { id: 'aluno-1006', name: 'Gabriel Melo', registration: '2027-006', classId: 'class-1a' },
      ],
      assignments: [
        { id: 'assignment-1', teacherId: 'teacher-1', classId: 'class-1a', subject: 'Geografia' },
        { id: 'assignment-2', teacherId: 'teacher-2', classId: 'class-1a', subject: 'Sociologia' },
        { id: 'assignment-3', teacherId: 'teacher-3', classId: 'class-1a', subject: 'Língua Portuguesa' },
        { id: 'assignment-4', teacherId: 'teacher-1', classId: 'class-1b', subject: 'Geografia' },
        { id: 'assignment-5', teacherId: 'teacher-2', classId: 'class-2a', subject: 'Sociologia' },
      ],
      grades: [
        { studentId: 'aluno-1001', subject: 'Geografia', period: '1', draft: 8.5, published: 8.5 },
        { studentId: 'aluno-1001', subject: 'Sociologia', period: '1', draft: 9, published: 9 },
        { studentId: 'aluno-1001', subject: 'Língua Portuguesa', period: '1', draft: 7.5, published: 7.5 },
        { studentId: 'aluno-1002', subject: 'Geografia', period: '1', draft: 7, published: null },
      ],
      activities: [
        { studentId: 'aluno-1001', subject: 'Geografia', period: '1', name: 'Leitura de mapas', done: true },
        { studentId: 'aluno-1001', subject: 'Sociologia', period: '1', name: 'Cultura e sociedade', done: false },
        { studentId: 'aluno-1001', subject: 'Língua Portuguesa', period: '1', name: 'Leitura e interpretação', done: true },
      ],
    };
  }

  function required(value, label, limit) {
    const clean = String(value ?? '').trim();
    if (!clean || clean.length > limit) throw Error(label + ' deve ter entre 1 e ' + limit + ' caracteres.');
    return clean;
  }

  function find(rows, id) {
    return rows.find(row => row.id === id);
  }

  function put(rows, id, values, makeId) {
    const old = id ? find(rows, id) : null;
    if (id && !old) throw Error('Registro indisponível.');
    if (old) {
      Object.assign(old, values);
      return old;
    }
    const row = { id: makeId(), ...values };
    rows.push(row);
    return row;
  }

  function unique(rows, id, check, error) {
    if (rows.some(row => row.id !== id && check(row))) throw Error(error);
  }

  function saveAdmin(state, type, id, form, makeId) {
    if (type === 'class') {
      const name = required(form.name, 'O nome da turma', 60);
      if (!['Integral', 'Manhã', 'Tarde', 'Noite'].includes(form.shift)) throw Error('Selecione o turno.');
      unique(state.classes, id, row => normal(row.name) === normal(name), 'Já existe uma turma com esse nome.');
      return put(state.classes, id, { name, shift: form.shift }, makeId);
    }
    if (type === 'student') {
      const name = required(form.name, 'O nome', 100);
      const registration = required(form.registration, 'A matrícula', 32);
      if (!find(state.classes, form.classId)) throw Error('Selecione uma turma cadastrada.');
      unique(state.students, id, row => normal(row.registration) === normal(registration), 'Já existe um estudante com essa matrícula.');
      return put(state.students, id, { name, registration, classId: form.classId }, makeId);
    }
    if (type === 'teacher') {
      const name = required(form.name, 'O nome', 100);
      const email = required(form.email, 'O e-mail', 120).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Informe um e-mail válido.');
      unique(state.teachers, id, row => row.email === email, 'Já existe um professor com esse e-mail.');
      return put(state.teachers, id, { name, email, active: form.status === 'active' }, makeId);
    }
    if (type === 'assignment') {
      if (!find(state.teachers, form.teacherId)?.active) throw Error('Selecione um professor ativo.');
      if (!find(state.classes, form.classId)) throw Error('Selecione uma turma cadastrada.');
      const entered = required(form.subject, 'A disciplina', 60);
      const subject = [...subjects, ...state.assignments.map(row => row.subject)].find(name => normal(name) === normal(entered)) || entered;
      unique(state.assignments, id, row => row.classId === form.classId && normal(row.subject) === normal(subject), 'Essa turma e disciplina já têm um professor vinculado. Edite o vínculo existente.');
      return put(state.assignments, id, { teacherId: form.teacherId, classId: form.classId, subject }, makeId);
    }
    throw Error('Cadastro indisponível.');
  }

  function assignmentsFor(state, teacherId) {
    if (!find(state.teachers, teacherId)?.active) return [];
    return state.assignments.filter(row => row.teacherId === teacherId);
  }

  function gradeOf(state, studentId, subject, period) {
    return state.grades.find(row => row.studentId === studentId && normal(row.subject) === normal(subject) && row.period === period);
  }

  function saveGrade(state, teacherId, assignmentId, studentId, period, value, publish) {
    const assignment = find(assignmentsFor(state, teacherId), assignmentId);
    if (!assignment || find(state.students, studentId)?.classId !== assignment.classId) throw Error('Estudante fora da turma e disciplina atribuídas.');
    if (!['1', '2', '3', '4'].includes(period)) throw Error('Selecione um bimestre válido.');
    const entered = String(value ?? '').trim().replace(',', '.');
    const draft = entered === '' ? null : Number(entered);
    if (entered && (!/^\d+(?:\.\d)?$/.test(entered) || draft > 10)) throw Error('Informe uma nota de 0 a 10 com até uma casa decimal.');
    if (publish && draft === null) throw Error('Preencha uma nota para publicar.');
    const row = gradeOf(state, studentId, assignment.subject, period);
    if (row) {
      row.draft = draft;
      if (publish) row.published = draft;
    } else {
      state.grades.push({ studentId, subject: assignment.subject, period, draft, published: publish ? draft : null });
    }
  }

  function portalSubjects(state, studentId, period) {
    const student = find(state.students, studentId);
    if (!student) return [];
    const grades = state.grades.filter(row => row.studentId === studentId && row.period === period && row.published !== null);
    const activities = state.activities.filter(row => row.studentId === studentId && row.period === period);
    const names = new Map();
    for (const row of [...state.assignments.filter(row => row.classId === student.classId), ...grades, ...activities]) {
      names.set(normal(row.subject), row.subject);
    }
    return [...names.values()].sort(collator.compare).map(subject => ({
      subject,
      grade: grades.find(row => normal(row.subject) === normal(subject))?.published ?? null,
      activities: activities.filter(row => normal(row.subject) === normal(subject)),
    }));
  }

  const cardCode = student => 'EDUQR-DEMO:ALUNO:' + student.id;
  const api = { subjects, seed, normal, byName, find, saveAdmin, assignmentsFor, gradeOf, saveGrade, portalSubjects, cardCode };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EduQRDemo = api;
}(globalThis));
