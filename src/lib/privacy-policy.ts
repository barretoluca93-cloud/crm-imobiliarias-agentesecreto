/**
 * Política de Privacidade do CRM Agente Secreto (LGPD, Lei 13.709/2018).
 * Ao mudar o texto de forma relevante, troque PRIVACY_POLICY_VERSION: quem aceitou a versão
 * anterior verá o pedido de aceite de novo ao entrar no app.
 */
export const PRIVACY_POLICY_VERSION = "2026-12-18";
export const PRIVACY_POLICY_PATH = "/politica-de-privacidade" as const;

/** Dados do controlador. Preencha razão social, CNPJ e o contato do encarregado (DPO). */
export const PRIVACY_CONTROLLER = {
  name: "Agente Secreto",
  legalName: "",
  document: "",
  dpoName: "",
  contactEmail: "",
};

export type PolicyBlock = { type: "p"; text: string } | { type: "ul"; items: string[] };
export type PolicySection = { id: string; title: string; blocks: PolicyBlock[] };

const p = (text: string): PolicyBlock => ({ type: "p", text });
const ul = (...items: string[]): PolicyBlock => ({ type: "ul", items });

export function formatPolicyDate(version = PRIVACY_POLICY_VERSION): string {
  const [y, m, d] = version.split("-");
  return `${d}/${m}/${y}`;
}

export function controllerLine(c = PRIVACY_CONTROLLER): string {
  const name = c.legalName ? `${c.legalName} (${c.name})` : c.name;
  return c.document ? `${name}, inscrita no CNPJ ${c.document}` : name;
}

export function contactLine(c = PRIVACY_CONTROLLER): string {
  const who = c.dpoName
    ? `Encarregado pelo tratamento de dados (DPO): ${c.dpoName}.`
    : "Encarregado pelo tratamento de dados (DPO): equipe de privacidade do Agente Secreto.";
  const how = c.contactEmail
    ? ` Contato: ${c.contactEmail}.`
    : " Contato: pelos canais de atendimento do Agente Secreto informados na contratação.";
  return who + how;
}

export function privacyPolicySections(c = PRIVACY_CONTROLLER): PolicySection[] {
  return [
    {
      id: "quem-somos",
      title: "Quem somos e a quem esta política se aplica",
      blocks: [
        p(
          `Esta política explica como ${controllerLine(c)} trata dados pessoais no CRM imobiliário Agente Secreto ("CRM"), em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018, "LGPD").`,
        ),
        p(
          "Ela vale para quem cria conta e usa o CRM (proprietários de conta, corretores e demais usuários convidados) e para as pessoas cujos dados são registrados no CRM pelas imobiliárias, como leads e clientes.",
        ),
      ],
    },
    {
      id: "papeis",
      title: "Nosso papel no tratamento",
      blocks: [
        ul(
          "Dados da sua conta (cadastro, acesso, plano e pagamento): o Agente Secreto é o controlador.",
          "Dados que a imobiliária registra no CRM (leads, imóveis, atividades, propostas, conversas do agente e arquivos): a imobiliária titular da conta é a controladora, e o Agente Secreto atua como operador, tratando esses dados somente para prestar o serviço e conforme as instruções da imobiliária.",
        ),
        p(
          "Se você é lead ou cliente de uma imobiliária e quer exercer seus direitos, procure primeiro a imobiliária que registrou seus dados. Nós apoiamos a imobiliária no atendimento ao seu pedido.",
        ),
      ],
    },
    {
      id: "dados",
      title: "Quais dados tratamos",
      blocks: [
        ul(
          "Conta e acesso: e-mail, senha (guardada de forma cifrada pelo provedor de autenticação), nome, foto de perfil, papel na equipe (Proprietário, Editor ou Somente leitura) e convites.",
          "Personalização da empresa: nome da empresa, logo, cores e fonte escolhidas.",
          "Plano e pagamento: plano contratado e situação da assinatura. Os dados do cartão são informados diretamente ao Mercado Pago e não são armazenados no CRM.",
          "Dados registrados pela imobiliária: nome, WhatsApp, e-mail, origem, interesse, faixa de renda informada, forma de pagamento, uso de FGTS, prazo de compra, histórico de atendimento, motivo de perda, visitas, propostas, consentimentos e solicitações de titulares; cadastro de imóveis e corretores; resumos e textos de conversas do agente; fotos, vídeos e documentos enviados.",
          "Integrações: chaves de API (guardadas apenas em formato cifrado), endereços de webhooks e registros de entrega.",
          "Uso e segurança: histórico de alterações (quem alterou, quando e o quê), registros técnicos de acesso e de erros.",
        ),
        p(
          "O CRM não foi feito para guardar dados pessoais sensíveis (como saúde, religião, biometria ou origem racial) nem documentos pessoais além do necessário ao atendimento. Pedimos que as imobiliárias evitem registrá-los.",
        ),
      ],
    },
    {
      id: "finalidades",
      title: "Para que usamos os dados e com qual base legal",
      blocks: [
        ul(
          "Criar e manter sua conta, autenticar o acesso e prestar as funções do CRM: execução de contrato (art. 7º, V).",
          "Cobrar e gerenciar a assinatura do plano: execução de contrato (art. 7º, V) e cumprimento de obrigações legais e fiscais (art. 7º, II).",
          "Garantir segurança, prevenir fraudes, manter o histórico de alterações e corrigir erros: legítimo interesse (art. 7º, IX) e proteção do crédito quando aplicável.",
          "Tratar os dados de leads e clientes em nome da imobiliária: conforme a base legal definida pela imobiliária controladora, como execução de procedimentos preliminares a contrato a pedido do titular (art. 7º, V), legítimo interesse (art. 7º, IX) ou consentimento (art. 7º, I), que pode ser registrado no próprio CRM.",
          "Responder ao assistente de IA (plano Comando): execução de contrato, usando somente informações não sensíveis e números agregados do CRM.",
          "Cumprir ordens de autoridades e exercer direitos em processos: obrigação legal (art. 7º, II) e exercício regular de direitos (art. 7º, VI).",
        ),
      ],
    },
    {
      id: "compartilhamento",
      title: "Com quem compartilhamos",
      blocks: [
        p("Não vendemos dados pessoais. Compartilhamos apenas o necessário com:"),
        ul(
          "Hospedagem, banco de dados, autenticação e armazenamento de arquivos: Lovable Cloud (infraestrutura Supabase).",
          "Pagamentos: Mercado Pago, para contratar, renovar e cancelar a assinatura.",
          "Assistente de IA: o provedor de IA usado pela plataforma Lovable recebe a pergunta digitada e um resumo não sensível do CRM (contexto do empreendimento, etapas de funil, totais de leads, imóveis e quantidade de atividades). Nomes, telefones, e-mails, históricos e conversas de leads não são enviados.",
          "Destinos escolhidos pela imobiliária: sistemas que a própria imobiliária conecta pela API ou por webhooks (por exemplo, n8n). Os avisos de webhook levam apenas identificadores, e o acesso aos dados exige chave de API.",
          "Autoridades públicas, quando houver obrigação legal ou ordem judicial.",
        ),
      ],
    },
    {
      id: "transferencia",
      title: "Transferência internacional",
      blocks: [
        p(
          "Alguns fornecedores podem armazenar ou processar dados fora do Brasil. Nesses casos, a transferência segue o art. 33 da LGPD, com fornecedores que adotam cláusulas contratuais e medidas de segurança compatíveis com a lei.",
        ),
      ],
    },
    {
      id: "retencao",
      title: "Por quanto tempo guardamos",
      blocks: [
        ul(
          "Dados da conta: enquanto a conta estiver ativa e, depois, pelo prazo necessário para cumprir obrigações legais e fiscais ou exercer direitos.",
          "Dados registrados pela imobiliária: enquanto a imobiliária mantiver o empreendimento no CRM. O CRM oferece revisão de leads sem atividade pelo prazo configurado na conta, exportação dos dados e eliminação confirmada pelo Proprietário.",
          "Ao remover um empreendimento, os dados dele são apagados. Cópias de segurança diárias da infraestrutura podem manter dados por um período limitado até serem sobrescritas.",
        ),
      ],
    },
    {
      id: "seguranca",
      title: "Como protegemos os dados",
      blocks: [
        ul(
          "Conexões cifradas (HTTPS) entre o navegador, o CRM e os fornecedores.",
          "Separação dos dados por empreendimento e permissões por papel (Proprietário, Editor e Somente leitura), conferidas também no banco de dados.",
          "Chaves de API guardadas apenas em formato cifrado e revogáveis a qualquer momento.",
          "Arquivos privados baixados somente por usuários autenticados com acesso ao empreendimento.",
          "Histórico de alterações para auditoria e restrição de ações comerciais sensíveis aos Proprietários.",
        ),
        p(
          "Nenhum sistema é totalmente imune a incidentes. Se ocorrer um incidente de segurança que possa trazer risco ou dano relevante, comunicaremos os afetados e a Autoridade Nacional de Proteção de Dados (ANPD), conforme o art. 48 da LGPD.",
        ),
      ],
    },
    {
      id: "direitos",
      title: "Seus direitos",
      blocks: [
        p("Pelo art. 18 da LGPD, você pode pedir, a qualquer momento:"),
        ul(
          "Confirmação de que tratamos seus dados e acesso a eles.",
          "Correção de dados incompletos, inexatos ou desatualizados.",
          "Anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a lei.",
          "Portabilidade dos dados a outro fornecedor.",
          "Eliminação dos dados tratados com base no consentimento, e informação sobre a possibilidade de não consentir e suas consequências.",
          "Informação sobre com quem compartilhamos seus dados.",
          "Revogação do consentimento.",
          "Revisão de decisões tomadas unicamente com base em tratamento automatizado.",
        ),
        p(
          'Usuários do CRM podem corrigir os dados do perfil em "Perfil e personalização". Proprietários podem exportar e eliminar dados de leads em "Privacidade & LGPD". Para os demais pedidos, use o contato abaixo. Respondemos em até 15 dias. Você também pode apresentar reclamação à ANPD.',
        ),
      ],
    },
    {
      id: "armazenamento-local",
      title: "Cookies e armazenamento no navegador",
      blocks: [
        p(
          "O CRM usa o armazenamento do navegador apenas para manter você conectado, lembrar o empreendimento selecionado e guardar a conversa com o assistente durante a sessão. Não usamos cookies de publicidade nem rastreadores de terceiros.",
        ),
      ],
    },
    {
      id: "menores",
      title: "Crianças e adolescentes",
      blocks: [
        p(
          "O CRM é destinado a profissionais e empresas e não deve ser usado por menores de 18 anos.",
        ),
      ],
    },
    {
      id: "contato",
      title: "Contato e encarregado (DPO)",
      blocks: [p(`Controlador: ${controllerLine(c)}.`), p(contactLine(c))],
    },
    {
      id: "alteracoes",
      title: "Alterações nesta política",
      blocks: [
        p(
          `Versão de ${formatPolicyDate()}. Quando houver mudança relevante, publicaremos a nova versão nesta página e pediremos um novo aceite ao entrar no CRM.`,
        ),
      ],
    },
  ];
}

/** Dados gravados no cadastro do usuário (metadados da autenticação) ao aceitar a política. */
export function privacyAcceptanceMetadata(now = new Date()) {
  return {
    privacy_policy_version: PRIVACY_POLICY_VERSION,
    privacy_policy_accepted_at: now.toISOString(),
  };
}

export function hasAcceptedCurrentPolicy(
  metadata: Record<string, unknown> | null | undefined,
): boolean {
  return metadata?.["privacy_policy_version"] === PRIVACY_POLICY_VERSION;
}
