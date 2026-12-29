# Entrega CRM
## Segurança selecionada de 29/12
- [x] Proteger a origem e revogação de convites.
- [x] Fixar datas automáticas e restringir leitura/edição de dados privados das chaves.
- [x] Reservar contatos de corretores aos Proprietários sem remover nomes dos vínculos.
- [x] Testes de acesso direto aprovados, 179 testes da suíte aprovados, compilação sem erros e seis problemas selecionados marcados como corrigidos.
- [x] Ajuste da revisão: preservar edição de leads e tarefas com corretor; testes confirmam bloqueio de vínculos de imóveis, corretores, funis e leads de outros empreendimentos.
## Todos os dados na tabela de Leads
- [x] A tabela abre com todas as colunas; entraram Corretor, Imóvel de interesse, Funil, Primeiro contato e Venda concluída em.
- [x] Entrada e Último contato logo após o nome, datas em DD/MM/AAAA e nome fixo ao rolar para o lado.
- [x] Teste das rotas da API de leads (lista, UUID, código, POST, lote, PUT e PATCH) com todos os campos.
## Verificação dos campos de Leads na API
- [x] Conferir todos os campos editáveis e automáticos, incluindo as colunas manuais.
- [x] Completar documentação de POST/GET/PUT/PATCH e consulta paginada das colunas.
- [x] Testar operações com registros descartáveis e confirmar preservação das células omitidas.
## Correções de segurança selecionadas
- [x] Exigir e-mail confirmado no cadastro oficial para ativação de convites.
- [x] Substituir links temporários de arquivos por downloads autenticados.
- [x] Ocultar detalhes internos nas mensagens comerciais e respostas da API.
- [x] Validar as correções: 47 testes aprovados, convites e revogação de download conferidos no banco, foto/download/erro duplicado conferidos pela interface; contas temporárias removidas.
- [x] Restringir fechamento/valores de vendas, conclusão de visitas e definição de ganho aos Proprietários, incluindo gravações diretas, função compartilhada e alterações indiretas por propostas.
- [x] Validar as três permissões comerciais: bloqueios diretos, compartilhados e indiretos no banco; Editor bloqueado e Proprietário autorizado na interface, com resultados persistidos nos relatórios; 48 testes aprovados e contas temporárias removidas.

- [x] Campos e alertas da planilha, painel e gestão de leads.
- [x] Listas e contexto do empreendimento.
- [x] API completa e segura, sem limite de requisições imposto pelo CRM.
- [x] Verificação autenticada, testes e salvamento final.
- [x] Área de usuários com convites, perfis de editor/leitor e CRM compartilhado.
- [x] Aplicar permissões de leitura/escrita em toda a interface e validar o fluxo com usuários reais.
- [x] Criar contas independentes por empreendimento, mantendo o SkyTower e todos os dados existentes.
- [x] Separar leads, configurações, equipes e chaves de API por empreendimento.
- [x] Adicionar seletor e criação de empreendimentos, com validação completa e limpeza dos testes.
- [x] Adicionar o perfil Proprietário atribuível por empreendimento, com acesso total somente às contas autorizadas.
- [x] Validar permissões do Proprietário e garantir que Editor e Somente leitura continuem restritos.
- [x] Combinar cores e tipografia do aplicativo com o logo Digikasa fornecido.
- [x] Colocar o logo Digikasa no app: marca no cabeçalho, logo completo no login e favicon.
- [x] Remover "Unidades garden" do contexto e do guia, inclusive nos empreendimentos já criados.
- [x] Remover empreendimentos com confirmação, permissão de Proprietário e validação do isolamento e da última conta.

## Ampliação dos requisitos imobiliários
- [x] Auditar requisitos e preservar recursos existentes.
- [x] Completar leads: duplicidades, vínculo de imóvel e funil, motivo de perda e histórico de alterações.
- [x] Cadastrar imóveis com características, disponibilidade, detalhes para leitores e arquivos privados.
- [x] Funis independentes para venda, locação e captação; equipe, distribuição e metas.
- [x] Agenda com tarefas, visitas, reuniões e registros de contatos.
- [x] Propostas vinculadas a imóvel, cliente e corretor com histórico.
- [x] Ampliar API documentada com filtros, paginação, telefone normalizado, OpenAPI e eventos para n8n.
- [x] Relatórios comerciais, exportação completa por conta, consentimentos e solicitações LGPD.
- [x] Validar permissões, fluxos autenticados e API, testes unitários e regras reais do banco.
- [ ] Google Calendar: agenda única não conectada; autorização recusada, sincronização externa permanece pendente.
- [x] WhatsApp e Instagram removidos a pedido do usuário; e-mail segue como registro e contato manual.
- [x] Implementar webhooks assinados, tentativas duráveis, reserva atômica contra envios concorrentes e recuperação horária; validar lógica em testes sem enviar mensagens reais.
- [ ] Validar entrega externa dos webhooks: depende de destino real e próxima gravação; recuperação horária funciona somente após publicação.
- [x] Documentar backups diários do Lovable Cloud e sua exclusão de arquivos; inventário/restauração não verificados, sem modificar backups existentes.
- [x] Portais imobiliários excluídos desta ampliação a pedido do usuário.
- [x] Retenção LGPD: fila de revisão de leads sem atividade há dois meses, sem exclusão automática sem confirmação; exportação e eliminação confirmadas no navegador.

## Revisão após as remoções
- [x] Reabrir o cadastro de imóveis por empreendimento pelo seletor, sem restaurar o item de menu, e validar o fluxo completo.
- [x] Identificar corretores opcionalmente em Usuários, com dados comerciais e vínculo aos fluxos de leads, agenda, propostas e metas.
- [x] Recolocar o controle de distribuição automática em Usuários e desativar o rodízio ao remover ou desvincular um corretor.
- [x] Corrigir seletores limitados a 1.000 registros, carregamento de Integrações, documentação e classificação de erros da API.
- [x] Ampliar testes, validar os fluxos no navegador e remover todos os dados temporários: 44 testes, fluxos autenticados no computador e no celular, sem erros de execução; verificação básica de segurança sem achados.

## Colunas de seleção em Leads
- [ ] Criar e editar opções próprias por coluna, com escolha única na tabela e no formulário.
- [ ] Validar seleções em gravações do app e API, preservando dados anteriores.
- [ ] Conferir criação, preenchimento, persistência e edição de opções no navegador.

## Correção de Relatórios após remoções
- [x] Confirmar as referências a Metas e Propostas no relatório atual.
- [x] Retirar cartões, coluna, seção e descrição dessas áreas; deixar de carregá-las nos indicadores sem alterar dados ou API.
- [x] Verificar relatório, filtro de período, exportação CSV, recarregamento e Privacidade no navegador; 53 testes aprovados e compilação sem erros.

## Área Agente (IA)
- [x] Adicionar ao menu uma página de protótipo não funcional, com conversa ilustrativa e capacidades previstas.
- [x] Manter envio desativado, sem consultas aos registros do CRM, chamadas de IA ou configuração persistente.
- [x] Conferir navegação, recarregamento, controles desativados e protótipo no computador e no celular; compilação sem erros.

## Entrada Agente Secreto
- [x] Consultar o projeto Agente Secreto Site e transferir o logo real.
- [x] Aplicar marca somente ao login, preservando o CRM interno.
- [x] Exibir somente entrada por e-mail e senha como opção provisória da pergunta, sem alterar configurações de cadastro do Lovable Cloud.
- [x] Conferir /auth e /, entrada inválida, computador e celular; compilação sem erros.

## Pagamento dos planos
- [x] Conectar Mercado Pago e conferir conta real em BRL, sem criar cobrança de teste.
- [x] Registrar assinaturas privadas, validar confirmação e aplicar o plano atomicamente.
- [x] Adicionar contratação, conferência e cancelamento à página Planos.
- [x] Preparar recuperação horária de assinaturas, ativa após publicação.
- [x] Verificar 69 testes e interface no computador e celular sem criar cobranças reais.
- [ ] Registrar notificações de assinaturas no Mercado Pago: depende de publicação e configuração pelo usuário.
- [ ] Validar autorização real de assinatura, renovação e cancelamento: depende de compra feita pelo usuário.
- [ ] Executar a recuperação horária: depende do próximo salvamento e, para execução agendada, de publicação.

## Relatórios de conversas do agente
- [x] Criar registros privados por empreendimento e lead, preservando exclusão LGPD e histórico (exportação do empreendimento e do lead inclui as conversas).
- [x] Adicionar tabela, detalhes e cadastro/edição nos Relatórios (aba "Conversas do agente").
- [x] Disponibilizar consulta, cadastro, edição e exclusão pela API documentada (Área da API e OpenAPI); PATCH altera só os campos enviados.
- [x] Verificar testes, permissões e interface.
- [x] Item próprio "Conversas do agente" no menu, planilha com todas as colunas, linhas por página e exportação CSV completa (app e API com formato=csv).

## Quadro Kanban dos funis
- [x] Mostrar os leads por etapa em colunas, com escolha do funil e busca.
- [x] Mover leads arrastando ou pelo menu do cartão, pedindo motivo na etapa de perda e reservando a etapa de ganho ao Proprietário.
- [x] Abrir e cadastrar leads pelo quadro; configuração dos funis na aba "Configurar funis".

## Calendário da Agenda
- [x] Visões de mês e semana em Atividades, com navegação e destaque de hoje; lista mantida como alternativa.
- [x] Abrir atividade pelo calendário e criar nova atividade clicando no dia (horário sugerido).
- [ ] Sincronizar com Google Calendar: depende de autorização.

## Assistente de IA
- [x] Liberar somente no plano Comando, com conferência do plano no servidor.
- [x] Responder dúvidas do CRM e de vendas pela IA do Lovable, usando só dados não sensíveis (guia, contexto, funis, totais de leads, imóveis, atividades pendentes).
- [x] Tela de conversa com sugestões, nova conversa e aviso do que o assistente vê.
- [ ] Conferir respostas reais no preview com uma conta no plano Comando.

## Política de Privacidade e LGPD
- [x] Política pública em /politica-de-privacidade (dados, finalidades e bases legais, compartilhamento, retenção, segurança, direitos do titular, contato).
- [x] Aceite obrigatório no cadastro, com versão e data gravadas nos metadados do usuário (privacy_policy_version, privacy_policy_accepted_at).
- [x] Usuários antigos e novas versões da política: janela de aceite no próximo acesso.
- [ ] Preencher razão social, CNPJ, encarregado (DPO) e e-mail de contato em src/lib/privacy-policy.ts.

## Revisão antes do lançamento (18/12/2026)
- [x] Datas no fuso de Brasília: "hoje", dias sem contato, alertas de follow-up, data de entrada e filtros dos relatórios não viram o dia às 21h.
- [x] Leads na etapa de ganho ou perda do próprio funil (ex.: "Fechado") não recebem mais alerta de follow-up e contam em vendas/perdidos no painel e na API.
- [x] Recuperação de senha: "Esqueci minha senha" no acesso, página /redefinir-senha e link "alterar senha" no Perfil.
- [x] Novo lead não vem mais com "Padrão - 64 m²" (tipo de unidade de um empreendimento específico).
- [x] API: paginação por offset exata, busca de leads sem filtro duplicado, UUIDs inválidos respondem 400, exportação CSV de conversas com muitos leads.
- [x] Falha ao iniciar notificações de webhook não impede mais salvar o lead (a recuperação horária envia depois).
- [x] Páginas de erro e 404 em português.
- [x] Nome "CRM Digikasa" trocado por "Agente Secreto CRM" nas abas, no menu e na documentação da API (os cabeçalhos X-Digikasa-* dos webhooks ficaram iguais para não quebrar integrações).
- [ ] Opções padrão de "Tipo de unidade" criadas no cadastro ainda são do SkyTower ("Padrão - 64 m²", "Garden - térreo"): trocar no banco pelo Lovable (a lista reserva do app já é genérica).
- [ ] Liberar /redefinir-senha nas URLs de redirecionamento do login (Lovable Cloud > Authentication) se o link de recuperação não abrir a página.

## Segurança selecionada de 19/12
- [x] Bloquear concessão do novo plano antes da cobrança aprovada no novo valor.
- [x] Impedir papéis de mensagens falsificados enviados ao Assistente.
- [x] Verificar testes e compilação e atualizar os dois achados selecionados.


## Campos do lead para qualquer imobiliária (29/12/2026)
- [x] Retirar das telas: Campanha, Finalidade, FGTS, Funil, Data da próxima ação e Responsável (repetia o Corretor); a tabela também não mostra mais Primeiro contato e Última atualização, e une Visita e Proposta em uma coluna cada.
- [x] Alerta de follow-up passa a depender só dos dias sem contato; compromissos com data ficam na Agenda.
- [x] Lead criado no quadro entra no funil aberto, e o menu do cartão move o lead para outro funil.
- [x] Dados já gravados e a API continuam aceitando os campos retirados (marcados como deprecated na documentação).
- [x] Prefixo "LD-" nos códigos dos novos leads (feito pelo Lovable).
- [x] Formulário de edição com os mesmos campos e nomes da tabela; Visita e Proposta viram um campo cada (a data marca a visita, o valor marca a proposta).
- [x] Retirar também Imóvel de interesse, Tipo de unidade, Faixa de renda, Forma de pagamento e Prazo (tabela, edição, listas de opções e Assistente); dados e API preservados.
- [x] Retirar também Venda concluída em, Motivo da perda, Necessidades e Objeções. O banco ainda exige motivo na etapa de perda: as telas gravam "Não informado" quando não há um.
