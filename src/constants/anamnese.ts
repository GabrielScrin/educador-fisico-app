// Anamnese — etapa 01 do ARCO: os 9 pilares do relatório "App EF - ARCO" (Rafael de Souza Iyama,
// CREF 010255-G/ES). Os pilares e a ordem vêm do relatório; o texto das perguntas e as opções
// foram redigidos na implementação (o relatório lista só os pilares) e PRECISAM da revisão do
// Rafael, do mesmo jeito que o conteúdo das escalas em scales.ts.
//
// As perguntas do pilar 06 seguem a lógica de triagem pré-participação do ACSM (Guidelines for
// Exercise Testing and Prescription, 11ª ed.): sinais ou sintomas cardiometabólicos indicam
// liberação médica antes de exercício de intensidade moderada ou alta.
//
// Respostas ficam em RespostasAnamnese (src/db/queries.ts), indexadas pelo id da pergunta.
// Pergunta 'simnao' grava 'sim' | 'nao'; o detalhe, quando pedido, vai em `${id}_detalhe`.
// Nunca reaproveitar um id para outra pergunta: respostas já gravadas seriam lidas errado.

import type { RespostasAnamnese } from '@/db/queries';

export type Pergunta =
  | { id: string; tipo: 'unica'; texto: string; opcoes: string[] }
  | { id: string; tipo: 'multipla'; texto: string; opcoes: string[] }
  | { id: string; tipo: 'texto'; texto: string; placeholder?: string }
  | { id: string; tipo: 'numero'; texto: string; unidade: string }
  | { id: string; tipo: 'simnao'; texto: string; detalhe?: string };

export type PilarAnamnese = {
  numero: string;
  titulo: string;
  descricao: string;
  perguntas: Pergunta[];
};

export const PILARES_ANAMNESE: PilarAnamnese[] = [
  {
    numero: '01',
    titulo: 'Nível de treinamento',
    descricao: 'Experiência e rotina atual de exercício.',
    perguntas: [
      {
        id: 'nivel_tempo',
        tipo: 'unica',
        texto: 'Há quanto tempo treina de forma regular?',
        opcoes: ['Não treina', 'Menos de 6 meses', '6 meses a 2 anos', 'Mais de 2 anos'],
      },
      { id: 'nivel_freq', tipo: 'numero', texto: 'Quantas vezes por semana treina hoje?', unidade: 'x/semana' },
      {
        id: 'nivel_modalidades',
        tipo: 'multipla',
        texto: 'O que pratica atualmente?',
        opcoes: ['Musculação', 'Corrida', 'Ciclismo', 'Natação', 'Funcional/CrossFit', 'Esporte coletivo', 'Lutas', 'Pilates/Yoga', 'Nenhum'],
      },
      {
        id: 'nivel_classificacao',
        tipo: 'unica',
        texto: 'Nível de treinamento (avaliação do profissional)',
        opcoes: ['Iniciante', 'Intermediário', 'Avançado'],
      },
    ],
  },
  {
    numero: '02',
    titulo: 'Objetivos',
    descricao: 'O que o cliente quer alcançar e em quanto tempo.',
    perguntas: [
      {
        id: 'obj_principal',
        tipo: 'unica',
        texto: 'Objetivo principal',
        opcoes: ['Hipertrofia', 'Emagrecimento', 'Força', 'Condicionamento aeróbio', 'Saúde e qualidade de vida', 'Desempenho esportivo', 'Reabilitação'],
      },
      {
        id: 'obj_secundarios',
        tipo: 'multipla',
        texto: 'Objetivos secundários',
        opcoes: ['Hipertrofia', 'Emagrecimento', 'Força', 'Condicionamento aeróbio', 'Mobilidade', 'Postura', 'Reduzir dor', 'Bem-estar mental'],
      },
      { id: 'obj_meta', tipo: 'texto', texto: 'Meta concreta e prazo', placeholder: 'Ex.: reduzir 2 pp de gordura até junho' },
      { id: 'obj_dias', tipo: 'numero', texto: 'Dias disponíveis para treinar', unidade: 'dias/semana' },
      { id: 'obj_tempo', tipo: 'numero', texto: 'Tempo disponível por sessão', unidade: 'min' },
    ],
  },
  {
    numero: '03',
    titulo: 'Histórico de atividades e preferências',
    descricao: 'O que já fez, do que gosta e do que não gosta.',
    perguntas: [
      { id: 'hist_atividades', tipo: 'texto', texto: 'Atividades que já praticou', placeholder: 'Ex.: natação na adolescência' },
      { id: 'hist_gosta', tipo: 'texto', texto: 'Do que gosta de fazer' },
      { id: 'hist_nao_gosta', tipo: 'texto', texto: 'Do que não gosta' },
      {
        id: 'hist_ambiente',
        tipo: 'multipla',
        texto: 'Onde prefere treinar',
        opcoes: ['Academia', 'Estúdio', 'Ao ar livre', 'Em casa', 'Online'],
      },
    ],
  },
  {
    numero: '04',
    titulo: 'Estilo de vida',
    descricao: 'Sono, estresse, trabalho e hábitos.',
    perguntas: [
      { id: 'vida_sono_horas', tipo: 'numero', texto: 'Horas de sono por noite', unidade: 'h' },
      { id: 'vida_sono_qualidade', tipo: 'unica', texto: 'Qualidade do sono', opcoes: ['Boa', 'Regular', 'Ruim'] },
      { id: 'vida_estresse', tipo: 'unica', texto: 'Nível de estresse', opcoes: ['Baixo', 'Moderado', 'Alto'] },
      {
        id: 'vida_trabalho',
        tipo: 'unica',
        texto: 'Rotina de trabalho',
        opcoes: ['Maior parte sentado', 'Maior parte em pé', 'Trabalho físico pesado'],
      },
      { id: 'vida_fumo', tipo: 'simnao', texto: 'Fuma?' },
      { id: 'vida_alcool', tipo: 'unica', texto: 'Consumo de álcool', opcoes: ['Não bebe', 'Social/fins de semana', 'Frequente'] },
      { id: 'vida_alimentacao', tipo: 'texto', texto: 'Observações sobre alimentação' },
    ],
  },
  {
    numero: '05',
    titulo: 'Dores, doenças ortopédicas e reumáticas',
    descricao: 'Dor atual, lesões e limitações de movimento.',
    perguntas: [
      { id: 'dor_atual', tipo: 'simnao', texto: 'Sente dor atualmente?', detalhe: 'Onde, intensidade e quando piora' },
      { id: 'dor_lesoes', tipo: 'simnao', texto: 'Teve lesões ou cirurgias ortopédicas?', detalhe: 'Quais e quando' },
      {
        id: 'dor_condicoes',
        tipo: 'multipla',
        texto: 'Condições diagnosticadas',
        opcoes: ['Hérnia de disco', 'Artrose', 'Artrite reumatoide', 'Fibromialgia', 'Osteoporose', 'Tendinopatia', 'Nenhuma'],
      },
      { id: 'dor_movimentos', tipo: 'texto', texto: 'Movimentos que causam dor ou devem ser evitados' },
    ],
  },
  {
    numero: '06',
    titulo: 'Sinais e sintomas de doenças cardiometabólicas',
    descricao: 'Triagem antes de exercício moderado ou intenso.',
    perguntas: [
      { id: 'cardio_dor_peito', tipo: 'simnao', texto: 'Dor ou desconforto no peito, em repouso ou no esforço?' },
      { id: 'cardio_falta_ar', tipo: 'simnao', texto: 'Falta de ar fora do normal em repouso ou esforço leve?' },
      { id: 'cardio_tontura', tipo: 'simnao', texto: 'Tontura ou desmaio?' },
      { id: 'cardio_palpitacao', tipo: 'simnao', texto: 'Palpitações ou batimento acelerado sem motivo?' },
      { id: 'cardio_inchaco', tipo: 'simnao', texto: 'Inchaço nos tornozelos?' },
      { id: 'cardio_claudicacao', tipo: 'simnao', texto: 'Dor nas pernas ao caminhar que passa com repouso?' },
      {
        id: 'cardio_diagnosticos',
        tipo: 'multipla',
        texto: 'Diagnósticos conhecidos',
        opcoes: ['Hipertensão', 'Diabetes', 'Colesterol alto', 'Doença cardíaca', 'Doença renal', 'Nenhum'],
      },
    ],
  },
  {
    numero: '07',
    titulo: 'Histórico clínico',
    descricao: 'Doenças, medicamentos, cirurgias e histórico familiar.',
    perguntas: [
      { id: 'clin_doencas', tipo: 'texto', texto: 'Doenças diagnosticadas', placeholder: 'Ex.: hipotireoidismo controlado' },
      { id: 'clin_medicamentos', tipo: 'texto', texto: 'Medicamentos em uso' },
      { id: 'clin_cirurgias', tipo: 'texto', texto: 'Cirurgias' },
      { id: 'clin_gestacao', tipo: 'simnao', texto: 'Gestante ou pós-parto recente?' },
      {
        id: 'clin_familiar',
        tipo: 'simnao',
        texto: 'Pai ou irmão com doença cardíaca antes dos 55 anos, ou mãe ou irmã antes dos 65?',
      },
    ],
  },
  {
    numero: '08',
    titulo: 'Acompanhamento profissional',
    descricao: 'Equipe de saúde que acompanha o cliente.',
    perguntas: [
      {
        id: 'acomp_profissionais',
        tipo: 'multipla',
        texto: 'É acompanhado por',
        opcoes: ['Médico', 'Nutricionista', 'Fisioterapeuta', 'Psicólogo', 'Nenhum'],
      },
      { id: 'acomp_detalhe', tipo: 'texto', texto: 'Nomes, especialidades e frequência', placeholder: 'Ex.: Dr. Paulo Reis, endocrinologista, a cada 6 meses' },
      { id: 'acomp_liberacao', tipo: 'simnao', texto: 'Tem liberação médica para exercício?' },
    ],
  },
  {
    numero: '09',
    titulo: 'Testes, exames e histórico de treinos',
    descricao: 'Exames recentes e treinos anteriores.',
    perguntas: [
      { id: 'exames_recentes', tipo: 'texto', texto: 'Exames recentes e resultados', placeholder: 'Ex.: hemograma e TSH de jan/2026 normais' },
      { id: 'exames_ergometrico', tipo: 'simnao', texto: 'Fez teste ergométrico ou ergoespirométrico?', detalhe: 'Quando e resultado' },
      { id: 'exames_treinos', tipo: 'texto', texto: 'Treinos anteriores (planilhas, cargas, provas)' },
    ],
  },
];

// Campo livre do profissional que fecha o relatório ("Resumo: cliente intermediária...").
export const ID_RESUMO_PROFISSIONAL = 'resumo_profissional';

export function respostaPreenchida(respostas: RespostasAnamnese, pergunta: Pergunta): boolean {
  const valor = respostas[pergunta.id];
  if (Array.isArray(valor)) return valor.length > 0;
  return typeof valor === 'string' && valor.trim().length > 0;
}

export function pilarCompleto(respostas: RespostasAnamnese, pilar: PilarAnamnese): boolean {
  return pilar.perguntas.every((p) => respostaPreenchida(respostas, p));
}

// Texto legível de uma resposta, para a tela de resumo e o PDF. Vazio quando não respondida.
export function textoResposta(respostas: RespostasAnamnese, pergunta: Pergunta): string {
  const valor = respostas[pergunta.id];
  if (valor === undefined) return '';
  if (Array.isArray(valor)) return valor.join(', ');
  if (pergunta.tipo === 'simnao') {
    const detalhe = respostas[`${pergunta.id}_detalhe`];
    const base = valor === 'sim' ? 'Sim' : valor === 'nao' ? 'Não' : '';
    return typeof detalhe === 'string' && detalhe.trim() && valor === 'sim' ? `${base}. ${detalhe.trim()}` : base;
  }
  if (pergunta.tipo === 'numero' && valor.trim()) return `${valor} ${pergunta.unidade}`;
  return valor;
}

// Pontos de atenção derivados das respostas — aparecem no fim do relatório. Não é diagnóstico:
// só destaca o que o profissional precisa considerar antes de prescrever.
export function pontosDeAtencao(respostas: RespostasAnamnese): string[] {
  const pontos: string[] = [];
  const sim = (id: string) => respostas[id] === 'sim';

  const sinaisCardio = PILARES_ANAMNESE[5].perguntas.filter((p) => p.tipo === 'simnao' && sim(p.id));
  if (sinaisCardio.length > 0) {
    pontos.push(
      `Sinal ou sintoma cardiometabólico relatado (${sinaisCardio.length}). Pela triagem do ACSM, pedir liberação médica antes de exercício moderado ou intenso.`,
    );
  }
  const diagnosticos = respostas.cardio_diagnosticos;
  if (Array.isArray(diagnosticos) && diagnosticos.some((d) => d !== 'Nenhum')) {
    pontos.push(`Diagnóstico cardiometabólico: ${diagnosticos.filter((d) => d !== 'Nenhum').join(', ')}.`);
  }
  if (sim('dor_atual')) {
    const onde = respostas.dor_atual_detalhe;
    pontos.push(`Dor atual${typeof onde === 'string' && onde.trim() ? `: ${onde.trim()}` : ''}. Acompanhar a dor nas sessões (NPRS).`);
  }
  if (sim('dor_lesoes')) pontos.push('Histórico de lesão ou cirurgia ortopédica.');
  const horasSono = Number(String(respostas.vida_sono_horas ?? '').replace(',', '.'));
  if (horasSono > 0 && horasSono < 7) {
    pontos.push(`Sono de ${String(respostas.vida_sono_horas)} h por noite. Ajustar a carga nos dias de prontidão baixa.`);
  }
  if (respostas.vida_estresse === 'Alto') pontos.push('Estresse alto relatado.');
  if (sim('vida_fumo')) pontos.push('Fumante.');
  if (sim('clin_gestacao')) pontos.push('Gestante ou pós-parto recente: seguir as recomendações para o período.');
  if (sim('clin_familiar')) pontos.push('Histórico familiar de doença cardíaca precoce.');
  return pontos;
}
