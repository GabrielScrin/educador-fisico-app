// Textos jurídicos do app (política de privacidade e termos de uso). RASCUNHO: falta revisão de
// advogado. Cada afirmação aqui descreve o que o código faz hoje — mudou o tratamento de dados
// (novo fornecedor, novo campo sensível, novo compartilhamento), muda o texto e sobe a versão.

// Mudar este valor faz todo mundo aceitar de novo no próximo acesso.
export const VERSAO_TERMOS = '2026-12-14';

export const URL_WEB = 'https://educador-fisico-app.vercel.app';

// Quem responde pelo app e por onde falar (dados do rodapé oficial da ARCO).
const RESPONSAVEL = 'Aliança Arco do Conhecimento Ltda, CNPJ 63.513.016/0001-18, Av. Bosque da Saúde, 1061, conj. 312, São Paulo/SP';
const CONTATO = 'mkt@arcoalianca.com.br';

export type SecaoLegal = { titulo: string; paragrafos: string[] };
export type DocumentoLegal = { titulo: string; secoes: SecaoLegal[] };

export const POLITICA_PRIVACIDADE: DocumentoLegal = {
  titulo: 'Política de privacidade',
  secoes: [
    {
      titulo: '1. Quem somos',
      paragrafos: [
        `O aplicativo ARCO Move é oferecido por ${RESPONSAVEL}. Contato para assuntos de privacidade: ${CONTATO}.`,
        'Esta política segue a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).',
      ],
    },
    {
      titulo: '2. Quem decide sobre os dados',
      paragrafos: [
        'Dados da sua conta (e-mail, nome, registro profissional): somos o controlador.',
        'Dados que o profissional registra sobre os alunos dele: o profissional é o controlador e nós somos o operador, que guarda e processa os dados para ele. O profissional é responsável por informar o aluno e obter o consentimento dele.',
      ],
    },
    {
      titulo: '3. Que dados tratamos',
      paragrafos: [
        'Conta: e-mail, senha (guardada de forma cifrada, não temos acesso a ela), nome e registro profissional (CREF ou CREFITO) quando informados.',
        'Cadastro do aluno: nome, contato, data de nascimento, sexo, altura, objetivo e frequência de treino.',
        'Dados de saúde (dados pessoais sensíveis): respostas da anamnese, avaliações físicas (medidas corporais, pressão, exames e testes informados), percepção de esforço e de dor, frequência cardíaca, bem-estar, salto vertical, variabilidade da frequência cardíaca, treinos prescritos e executados e anotações das sessões.',
        'Áudio: somente quando o profissional grava uma nota por voz.',
        'Bluetooth: usado apenas para ler o monitor de frequência cardíaca que você escolher conectar. Não usamos Bluetooth para localização.',
      ],
    },
    {
      titulo: '4. Para que usamos',
      paragrafos: [
        'Para o app funcionar: registrar e comparar sessões, gerar cálculos e relatórios, sincronizar entre aparelhos e manter a cópia de segurança.',
        'Bases legais: execução do contrato com quem usa o app e, para os dados de saúde, o consentimento específico do aluno (art. 11, I, da LGPD).',
        'Não vendemos dados e não usamos os dados para publicidade.',
      ],
    },
    {
      titulo: '5. Onde os dados ficam e com quem são compartilhados',
      paragrafos: [
        'No aparelho do profissional, em um banco de dados local.',
        'Supabase: contas, banco de dados na nuvem e funções do servidor.',
        'Vercel: hospedagem da versão web.',
        'Hotmart: venda e cobrança da assinatura. Recebe o e-mail da conta e os dados de pagamento, que não passam pelo app.',
        'Google (Gemini): o áudio da nota por voz é enviado para ser transcrito. Não guardamos o áudio no nosso servidor. A transcrição usa hoje o plano gratuito do Google, cujos termos permitem que o conteúdo enviado seja usado pelo Google para melhorar os produtos dele, inclusive com revisão por pessoas. Não diga na gravação nomes ou informações que identifiquem o aluno. Quem preferir pode digitar a nota.',
        'Aplicativos conectados por você (por exemplo, o agente Meta Muse): só recebem dados se você autorizar a conexão, e somente para leitura.',
        'Esses fornecedores podem processar dados fora do Brasil. Também podemos entregar dados quando a lei ou uma ordem judicial exigir.',
      ],
    },
    {
      titulo: '6. Por quanto tempo guardamos',
      paragrafos: [
        'Enquanto a conta existir. Ao excluir a conta do profissional, a conta e os dados dela na nuvem são apagados, inclusive os dos alunos cadastrados, e os dados locais do aparelho usado na exclusão são apagados.',
        'Outros aparelhos em que a conta foi usada podem manter uma cópia local: remova o app ou limpe os dados do navegador neles. Cópias de segurança dos fornecedores são eliminadas no prazo deles.',
        'Ao excluir a conta do aluno, o acesso dele é apagado. O que ele respondeu continua no prontuário mantido pelo profissional, a quem o aluno deve pedir a exclusão.',
      ],
    },
    {
      titulo: '7. Seus direitos',
      paragrafos: [
        'Você pode pedir: confirmação do tratamento, acesso, correção, portabilidade, anonimização, bloqueio ou eliminação, informação sobre compartilhamento e a revogação do consentimento.',
        `A exclusão da conta é feita dentro do app. Para os demais pedidos, escreva para ${CONTATO}. Alunos também podem pedir direto ao profissional que os atende.`,
        'Você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
      ],
    },
    {
      titulo: '8. Menores de 18 anos',
      paragrafos: [
        'Dados de crianças e adolescentes só podem ser registrados com autorização de um dos pais ou do responsável legal, que o profissional deve obter e guardar.',
      ],
    },
    {
      titulo: '9. Segurança e mudanças',
      paragrafos: [
        'A comunicação é cifrada e cada conta só acessa os próprios dados. Nenhum sistema é livre de risco; em caso de incidente relevante, avisaremos os afetados e a ANPD.',
        'Se esta política mudar de forma relevante, pediremos um novo aceite no app.',
      ],
    },
  ],
};

export const TERMOS_DE_USO: DocumentoLegal = {
  titulo: 'Termos de uso',
  secoes: [
    {
      titulo: '1. O serviço',
      paragrafos: [
        `O ARCO Move, oferecido por ${RESPONSAVEL}, é uma ferramenta para profissionais de Educação Física e de Fisioterapia registrarem anamnese, avaliação, prescrição, prontidão, sessões e progresso dos alunos. O aluno convidado pode responder a anamnese e o bem-estar.`,
        'Ao criar a conta, você aceita estes termos e a política de privacidade.',
      ],
    },
    {
      titulo: '2. Não substitui o julgamento profissional',
      paragrafos: [
        'O app não faz diagnóstico nem dá orientação médica. Cálculos, zonas, estimativas e alertas são apoio à decisão e podem ter erro; quem decide o que fazer com o aluno é o profissional habilitado.',
        'Em caso de dor intensa, mal-estar ou urgência, interrompa o exercício e procure atendimento médico.',
      ],
    },
    {
      titulo: '3. Obrigações de quem usa',
      paragrafos: [
        'Informar dados verdadeiros e manter a senha em segredo.',
        'Profissional: estar habilitado e com registro regular no conselho da profissão (CREF ou CREFITO), informar os alunos sobre o registro dos dados, obter o consentimento deles (e o do responsável, para menores) e usar os dados apenas no atendimento.',
        'Não tentar acessar dados de outras contas, copiar o app ou usá-lo de forma ilegal.',
      ],
    },
    {
      titulo: '4. Planos e pagamento',
      paragrafos: [
        'O profissional usa o app de graça por 7 dias (ou pelo período de bônus informado na oferta que você comprou). Depois, o acesso custa R$ 29,90 por mês, cobrados pela Hotmart e renovados automaticamente até o cancelamento. O aluno convidado não paga.',
        'O cancelamento é feito na área de compras da Hotmart (há um atalho no app, em Ajustes) e vale a partir do fim do período já pago. Antes de excluir a conta, cancele a assinatura. Sem assinatura, o acesso é bloqueado e os dados continuam guardados.',
        'Compras feitas pela internet podem ser canceladas em até 7 dias, com devolução do valor (art. 49 do Código de Defesa do Consumidor).',
      ],
    },
    {
      titulo: '5. Disponibilidade e responsabilidade',
      paragrafos: [
        'Trabalhamos para manter o serviço no ar, mas pode haver falhas, manutenção e indisponibilidade de fornecedores. Guarde cópia dos relatórios importantes.',
        'Respondemos nos limites da lei; nada aqui retira direitos garantidos ao consumidor.',
      ],
    },
    {
      titulo: '6. Conteúdo e propriedade',
      paragrafos: [
        'Os dados que você registra continuam sendo seus e dos seus alunos. O app, a marca e o conteúdo dele são protegidos e não podem ser copiados sem autorização.',
        'O conteúdo clínico das escalas segue material de referência cedido por Rafael de Souza Iyama (CREF 010255).',
      ],
    },
    {
      titulo: '7. Encerramento e foro',
      paragrafos: [
        'Você pode excluir a conta a qualquer momento, dentro do app. Podemos suspender contas que descumpram estes termos.',
        'Vale a lei brasileira, e o foro é o do domicílio do consumidor.',
        `Contato: ${CONTATO}.`,
      ],
    },
  ],
};
