# EduQR Connect — beta 0.2.0

Protótipo local, sem permissão de acesso a sites, sem captura de senha, sem armazenamento persistente da extensão, sem API externa e sem envio de notas ao SIAGE.

## Teste com dados fictícios
1. No Chrome de computador, abra `chrome://extensions` e habilite modo de desenvolvedor. **Somente após revisar o código**, carregue a pasta `connect` sem compactação.
2. Abra a versão de teste do EduQR em um ambiente de homologação; use uma conta e estudantes fictícios.
3. Em Notas, carregue a turma e o bimestre, salve as notas e escolha o campo no bloco Integração SIAGE. Prepare o JSON.
4. Abra a extensão, selecione o JSON, confira turma, disciplina, bimestre, campo, valores e matrículas. Notas ausentes são omitidas; zero é preservado. Limpe a janela depois.
5. Para um teste independente, carregue `connect/exemplo-ficticio.json`.

O arquivo baixado permanece no computador e contém dados escolares; utilize somente em equipamento autorizado, restrinja acesso e exclua-o quando não for mais necessário. Nunca envie arquivos reais para o GitHub ou para serviços de terceiros.

## Próxima fase
Com autorização da rede e uma sessão de homologação do SIAGE, identificar o domínio oficial, os identificadores de estudante, turma, disciplina, período e os campos de nota. Implementar adaptador com permissão mínima de acesso, associação exata por matrícula, tratamento de duplicidades e conflitos, revisão de divergências e confirmação humana. Não usar nome como chave única. Não capturar senha, não automatizar confirmação final, não presumir presença e não utilizar a data de marcação da checklist como data oficial da aula. Importação direta de turmas, envio oficial de aulas e frequência e histórico remoto dependem dessa fase. Nenhuma migração de banco de dados é necessária neste beta.

## Novidades da beta 0.2
- Aulas: no Registro de aulas, abrir Integração SIAGE; selecionar turma/disciplina, marcar apenas aulas realizadas e informar datas efetivas e número de aula. O calendário rejeita data fora do bimestre e datas futuras. Colisões de dia/horário são bloqueadas. O JSON pode ser revisto localmente na extensão. Nenhuma frequência é criada.
- Notas: cole uma lista autorizada do destino na extensão para confrontar a matrícula exata e o nome. Sem matrícula, ausência e divergência de nomes são pendências. Não é verificação do sistema oficial: turma e disciplina exigem conferência humana.
- Estudantes: cole lista com nome + matrícula (tabulação ou ponto e vírgula), valide e copie o resultado para a importação existente no EduQR. Nenhum acesso direto ao SIAGE nem gravação automática no EduQR; a tela original verifica turma e cadastros repetidos. Não reutilizar nomes como identificadores.
- A extensão continua sem permissões e não guarda os dados fora da janela. Limpar após uso; o arquivo exportado permanece no dispositivo.

## Beta 0.3 — calendário escolar estadual 2027
Calendário enviado pelo professor, SEE-PB 2027 (página única): 202 dias letivos, bimestres 51/50/50/51. Dias da semana física e horário equivalente da compensação de 31/05 (quinta-feira) são distintos. Bloqueio local de feriados, pontos facultativos previstos, férias, recessos, dias de planejamento, fins de semana e datas fora do calendário. Conselhos, avaliações, recuperação, novas oportunidades, acolhimento, orçamento e arraiá contam conforme documento e exigem confirmação de que a aula ocorreu. Avaliações finais e conselho final não entram no fluxo de aulas bimestrais. Não foram fornecidas exceções municipais/escolares ou os horários de professores, portanto não sugerir presença nem gerar aulas automáticas. Testar com `node tests/connect-calendar.cjs`.

## Beta 0.4 — painel SIAGE e horário semanal
Novo módulo SIAGE no menu e atalho no Painel, preservando a navegação anterior. Cadastro por bimestre e conta, conflitos de dia/aula são bloqueados. Permite copiar horários para um bimestre vazio, excluir horários de planejamento, cadastrar dias sem aula locais confirmados e visualizar previsões de calendário, incluindo a compensação estadual. Previsões são apenas planejamento, nunca presenças/aulas realizadas. Horários e exceções são mantidos localmente no navegador por conta, sem sincronização entre aparelhos nesta beta, sem alteração do Supabase, sem gravação no SIAGE. A disciplina vinculada à turma é respeitada. Teste: `node tests/connect-timetable.cjs`.

## Beta 0.5 — previsão mensal e lote de aulas
Filtro de mês, turma e disciplina; separa datas alcançadas de datas futuras, sem classificar datas passadas como aula realizada. Para preparar um lote, selecionar mês, turma e disciplina, confirmar individualmente cada aula efetivamente ministrada, informar conteúdo real e tipo, e confirmar programação especial quando aplicável. Datas futuras, feriados e colisões de dia/horário são rejeitadas. O pacote tem origem `confirmed-timetable` e a extensão distingue da checklist. O lote é opção alternativa ao Registro de aulas; evite exportar a mesma aula duas vezes. Nenhuma gravação na checklist do EduQR nem no SIAGE. Não existe histórico oficial de envio. Testes: `node tests/connect-monthly.cjs`.

## Beta 0.6 — histórico local de preparação
Histórico por conta e navegador, acessível no módulo SIAGE. Contém data/hora, turma, disciplina, bimestre, tipo, contagem e identificadores SHA-256 derivados (não guarda nomes, matrículas, valores de notas ou conteúdo das aulas). Notas são comparadas por estudante, disciplina, ano, bimestre e campo; aulas por data/horário do professor, independentemente da origem (checklist ou agenda). Repetições exigem confirmação explícita antes de preparar novo arquivo e podem ser legítimas correções. O histórico é gravado antes de iniciar o download, não prova que o arquivo foi salvo ou recebido no SIAGE. Web Locks serializa abas quando disponível. Sem sincronização entre dispositivos, sem registro de recebimento oficial. Limpeza local exige confirmação e reinicia os avisos. Limite: 500 preparações/20.000 identificadores sem remoção automática. Teste: `node tests/connect-history.cjs`.
