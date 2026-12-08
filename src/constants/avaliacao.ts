// Avaliação física — etapa 02 do ARCO: os 5 pilares do relatório "App EF - ARCO" (Rafael de
// Souza Iyama, CREF 010255-G/ES), com as medidas que o relatório lista em cada um.
//
// Classificação automática só onde o ponto de corte é uma referência única e estável:
//   - Pressão arterial: AHA/ACC 2017 (Whelton et al., Hypertension 2018)
//   - Glicemia de jejum: ADA, Standards of Care
//   - LDL, HDL, triglicerídeos: NCEP ATP III (cortes adotados também pela SBC)
//   - IMC e relação cintura-quadril: OMS (2000; 2008)
//   - % de gordura: Jackson & Pollock, 7 dobras (1978 homens; 1980 mulheres) + equação de Siri
//   - 1RM estimado: Brzycki (1993) até 10 repetições; Epley (1985) acima disso
// VO2, CMJ e teste de sentar e levantar dependem de tabelas por idade e sexo que variam entre
// fontes — nesses o profissional escolhe a classificação. Tudo aqui passa pela revisão do Rafael.
//
// Ids dos campos ficam gravados no JSON da avaliação: nunca reaproveitar um id.

import type { DadosAvaliacao, Sexo } from '@/db/queries';

export type IdPilarAvaliacao = 'cardiometabolica' | 'composicao' | 'cardiorrespiratoria' | 'forca' | 'potencia';

export type CampoAvaliacao =
  | { id: string; tipo: 'numero'; rotulo: string; unidade: string; grupo?: string }
  | { id: string; tipo: 'texto'; rotulo: string; grupo?: string }
  | { id: string; tipo: 'opcao'; rotulo: string; opcoes: string[]; grupo?: string };

export type PilarAvaliacao = {
  id: IdPilarAvaliacao;
  numero: string;
  titulo: string;
  descricao: string;
  campos: CampoAvaliacao[];
};

const CLASSIFICACAO_LIVRE = ['Fraca', 'Regular', 'Boa', 'Excelente'];

export const DOBRAS = [
  { id: 'dobra_peitoral', rotulo: 'Peitoral' },
  { id: 'dobra_axilar', rotulo: 'Axilar média' },
  { id: 'dobra_triceps', rotulo: 'Tríceps' },
  { id: 'dobra_subescapular', rotulo: 'Subescapular' },
  { id: 'dobra_abdominal', rotulo: 'Abdominal' },
  { id: 'dobra_suprailiaca', rotulo: 'Suprailíaca' },
  { id: 'dobra_coxa', rotulo: 'Coxa' },
] as const;

export const EXERCICIOS_1RM = [
  { id: 'supino', rotulo: 'Supino' },
  { id: 'agachamento', rotulo: 'Agachamento' },
  { id: 'remada', rotulo: 'Remada' },
  { id: 'terra', rotulo: 'Levantamento terra' },
] as const;

export const PILARES_AVALIACAO: PilarAvaliacao[] = [
  {
    id: 'cardiometabolica',
    numero: '01',
    titulo: 'Saúde cardiometabólica',
    descricao: 'FC de repouso, VFC, pressão, SpO₂ e exames de sangue',
    campos: [
      { id: 'fc_repouso', tipo: 'numero', rotulo: 'FC de repouso', unidade: 'bpm' },
      { id: 'vfc', tipo: 'numero', rotulo: 'VFC (lnRMSSD)', unidade: '' },
      { id: 'pas', tipo: 'numero', rotulo: 'Pressão sistólica', unidade: 'mmHg', grupo: 'Pressão arterial' },
      { id: 'pad', tipo: 'numero', rotulo: 'Pressão diastólica', unidade: 'mmHg', grupo: 'Pressão arterial' },
      { id: 'spo2', tipo: 'numero', rotulo: 'SpO₂', unidade: '%' },
      { id: 'glicemia', tipo: 'numero', rotulo: 'Glicemia de jejum', unidade: 'mg/dL', grupo: 'Exames de sangue' },
      { id: 'ldl', tipo: 'numero', rotulo: 'LDL', unidade: 'mg/dL', grupo: 'Exames de sangue' },
      { id: 'hdl', tipo: 'numero', rotulo: 'HDL', unidade: 'mg/dL', grupo: 'Exames de sangue' },
      { id: 'tg', tipo: 'numero', rotulo: 'Triglicerídeos', unidade: 'mg/dL', grupo: 'Exames de sangue' },
    ],
  },
  {
    id: 'composicao',
    numero: '02',
    titulo: 'Composição corporal',
    descricao: 'IMC, circunferências, cintura-quadril e % de gordura por dobras',
    campos: [
      { id: 'peso', tipo: 'numero', rotulo: 'Peso', unidade: 'kg' },
      { id: 'altura', tipo: 'numero', rotulo: 'Altura', unidade: 'cm' },
      { id: 'cintura', tipo: 'numero', rotulo: 'Cintura', unidade: 'cm', grupo: 'Circunferências' },
      { id: 'quadril', tipo: 'numero', rotulo: 'Quadril', unidade: 'cm', grupo: 'Circunferências' },
      ...DOBRAS.map((d) => ({ id: d.id, tipo: 'numero' as const, rotulo: d.rotulo, unidade: 'mm', grupo: 'Dobras cutâneas (7)' })),
    ],
  },
  {
    id: 'cardiorrespiratoria',
    numero: '03',
    titulo: 'Aptidão cardiorrespiratória',
    descricao: 'VO₂ e limiares metabólicos e ventilatórios',
    campos: [
      { id: 'vo2', tipo: 'numero', rotulo: 'VO₂ máx. (medido ou estimado)', unidade: 'ml/kg/min' },
      { id: 'vo2_protocolo', tipo: 'texto', rotulo: 'Protocolo do teste' },
      { id: 'vo2_classificacao', tipo: 'opcao', rotulo: 'Classificação do VO₂', opcoes: CLASSIFICACAO_LIVRE },
      { id: 'fc_max', tipo: 'numero', rotulo: 'FC máxima', unidade: 'bpm', grupo: 'Limiares' },
      { id: 'fc_limiar1', tipo: 'numero', rotulo: 'FC no 1º limiar', unidade: 'bpm', grupo: 'Limiares' },
      { id: 'fc_limiar2', tipo: 'numero', rotulo: 'FC no 2º limiar', unidade: 'bpm', grupo: 'Limiares' },
    ],
  },
  {
    id: 'forca',
    numero: '04',
    titulo: 'Força',
    descricao: 'Força máxima e relativa e preensão manual',
    campos: [
      ...EXERCICIOS_1RM.flatMap((e) => [
        { id: `${e.id}_kg`, tipo: 'numero' as const, rotulo: `${e.rotulo}: carga`, unidade: 'kg', grupo: e.rotulo },
        { id: `${e.id}_reps`, tipo: 'numero' as const, rotulo: `${e.rotulo}: repetições`, unidade: 'reps', grupo: e.rotulo },
      ]),
      { id: 'preensao_dir', tipo: 'numero', rotulo: 'Mão direita', unidade: 'kgf', grupo: 'Preensão manual' },
      { id: 'preensao_esq', tipo: 'numero', rotulo: 'Mão esquerda', unidade: 'kgf', grupo: 'Preensão manual' },
    ],
  },
  {
    id: 'potencia',
    numero: '05',
    titulo: 'Potência',
    descricao: 'Salto vertical (CMJ) e teste de sentar e levantar',
    campos: [
      { id: 'cmj_1', tipo: 'numero', rotulo: '1ª tentativa', unidade: 'cm', grupo: 'Salto vertical (CMJ)' },
      { id: 'cmj_2', tipo: 'numero', rotulo: '2ª tentativa', unidade: 'cm', grupo: 'Salto vertical (CMJ)' },
      { id: 'cmj_3', tipo: 'numero', rotulo: '3ª tentativa', unidade: 'cm', grupo: 'Salto vertical (CMJ)' },
      { id: 'tsl_pontos', tipo: 'numero', rotulo: 'Sentar e levantar: pontuação (0 a 10)', unidade: 'pts', grupo: 'Sentar e levantar' },
      { id: 'tsl_30s', tipo: 'numero', rotulo: 'Levantar da cadeira em 30 s', unidade: 'reps', grupo: 'Sentar e levantar' },
      { id: 'potencia_classificacao', tipo: 'opcao', rotulo: 'Classificação da potência', opcoes: CLASSIFICACAO_LIVRE },
    ],
  },
];

export function pilarAvaliacao(id: IdPilarAvaliacao): PilarAvaliacao {
  return PILARES_AVALIACAO.find((p) => p.id === id)!;
}

// ---------------------------------------------------------------------------------------------
// Resultados: medidas digitadas + valores calculados, cada um com classificação quando houver.

export type Nivel = 'bom' | 'atencao' | 'alerta';
export type Classificacao = { texto: string; nivel: Nivel };

export type Resultado = {
  id: string;
  rotulo: string;
  valor: number | string;
  unidade: string;
  classificacao?: Classificacao;
  referencia?: string;
};

export type ContextoCliente = { sexo: Sexo | null; idade: number | null };

export function idadeEm(nascimento: string | null, dataIso: string): number | null {
  if (!nascimento) return null;
  const n = new Date(`${nascimento}T00:00:00`);
  const d = new Date(`${dataIso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(n.getTime()) || Number.isNaN(d.getTime())) return null;
  let idade = d.getFullYear() - n.getFullYear();
  const antesDoAniversario = d.getMonth() < n.getMonth() || (d.getMonth() === n.getMonth() && d.getDate() < n.getDate());
  if (antesDoAniversario) idade--;
  return idade >= 0 ? idade : null;
}

function num(medidas: Record<string, number | string> | undefined, id: string): number | null {
  const v = medidas?.[id];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function classificarPressao(pas: number, pad: number): Classificacao {
  if (pas >= 140 || pad >= 90) return { texto: 'Hipertensão estágio 2', nivel: 'alerta' };
  if (pas >= 130 || pad >= 80) return { texto: 'Hipertensão estágio 1', nivel: 'alerta' };
  if (pas >= 120) return { texto: 'Elevada', nivel: 'atencao' };
  return { texto: 'Normal', nivel: 'bom' };
}

export function classificarGlicemia(v: number): Classificacao {
  if (v >= 126) return { texto: 'Faixa de diabetes', nivel: 'alerta' };
  if (v >= 100) return { texto: 'Pré-diabetes', nivel: 'atencao' };
  return { texto: 'Normal', nivel: 'bom' };
}

export function classificarLdl(v: number): Classificacao {
  if (v >= 160) return { texto: 'Alto', nivel: 'alerta' };
  if (v >= 130) return { texto: 'Limítrofe', nivel: 'atencao' };
  return { texto: 'Desejável', nivel: 'bom' };
}

export function classificarHdl(v: number): Classificacao {
  if (v < 40) return { texto: 'Baixo', nivel: 'alerta' };
  if (v >= 60) return { texto: 'Protetor', nivel: 'bom' };
  return { texto: 'Aceitável', nivel: 'bom' };
}

export function classificarTg(v: number): Classificacao {
  if (v >= 200) return { texto: 'Alto', nivel: 'alerta' };
  if (v >= 150) return { texto: 'Limítrofe', nivel: 'atencao' };
  return { texto: 'Desejável', nivel: 'bom' };
}

export function classificarImc(v: number): Classificacao {
  if (v < 18.5) return { texto: 'Baixo peso', nivel: 'atencao' };
  if (v < 25) return { texto: 'Eutrofia', nivel: 'bom' };
  if (v < 30) return { texto: 'Sobrepeso', nivel: 'atencao' };
  if (v < 35) return { texto: 'Obesidade grau I', nivel: 'alerta' };
  if (v < 40) return { texto: 'Obesidade grau II', nivel: 'alerta' };
  return { texto: 'Obesidade grau III', nivel: 'alerta' };
}

export function classificarRcq(v: number, sexo: Sexo): Classificacao {
  const limite = sexo === 'M' ? 0.9 : 0.85;
  return v > limite ? { texto: 'Risco aumentado', nivel: 'alerta' } : { texto: 'Adequada', nivel: 'bom' };
}

// Jackson & Pollock 7 dobras → densidade corporal; Siri → % de gordura.
export function percentualGorduraJP7(somaDobras: number, idade: number, sexo: Sexo): number {
  const s = somaDobras;
  const densidade =
    sexo === 'M'
      ? 1.112 - 0.00043499 * s + 0.00000055 * s * s - 0.00028826 * idade
      : 1.097 - 0.00046971 * s + 0.00000056 * s * s - 0.00012828 * idade;
  return 495 / densidade - 450;
}

export function umRmEstimado(carga: number, reps: number): number {
  if (reps <= 1) return carga;
  if (reps <= 10) return carga * (36 / (37 - reps)); // Brzycki
  return carga * (1 + reps / 30); // Epley
}

function arred(v: number, casas = 1): number {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
}

// Lista de resultados de um pilar numa avaliação: o que foi medido, mais o que dá para calcular.
// `pesoKg` vem da composição corporal da mesma avaliação ou da mais recente (força relativa).
export function resultadosDoPilar(
  pilar: IdPilarAvaliacao,
  dados: DadosAvaliacao,
  ctx: ContextoCliente,
  pesoKg: number | null,
): Resultado[] {
  const m = dados[pilar];
  if (!m) return [];
  const r: Resultado[] = [];
  const add = (res: Resultado) => r.push(res);

  if (pilar === 'cardiometabolica') {
    const fc = num(m, 'fc_repouso');
    if (fc !== null) add({ id: 'fc_repouso', rotulo: 'FC de repouso', valor: fc, unidade: 'bpm' });
    const vfc = num(m, 'vfc');
    if (vfc !== null) add({ id: 'vfc', rotulo: 'VFC (lnRMSSD)', valor: vfc, unidade: '', referencia: 'comparar com a linha de base' });
    const pas = num(m, 'pas');
    const pad = num(m, 'pad');
    if (pas !== null && pad !== null) {
      add({ id: 'pa', rotulo: 'Pressão arterial', valor: `${pas}/${pad}`, unidade: 'mmHg', classificacao: classificarPressao(pas, pad), referencia: '< 120/80' });
    }
    const spo2 = num(m, 'spo2');
    if (spo2 !== null) {
      add({ id: 'spo2', rotulo: 'SpO₂', valor: spo2, unidade: '%', classificacao: spo2 >= 95 ? { texto: 'Normal', nivel: 'bom' } : { texto: 'Abaixo de 95%', nivel: 'atencao' }, referencia: '≥ 95%' });
    }
    const gli = num(m, 'glicemia');
    if (gli !== null) add({ id: 'glicemia', rotulo: 'Glicemia de jejum', valor: gli, unidade: 'mg/dL', classificacao: classificarGlicemia(gli), referencia: '< 100' });
    const ldl = num(m, 'ldl');
    if (ldl !== null) add({ id: 'ldl', rotulo: 'LDL', valor: ldl, unidade: 'mg/dL', classificacao: classificarLdl(ldl), referencia: '< 130' });
    const hdl = num(m, 'hdl');
    if (hdl !== null) add({ id: 'hdl', rotulo: 'HDL', valor: hdl, unidade: 'mg/dL', classificacao: classificarHdl(hdl), referencia: '≥ 40' });
    const tg = num(m, 'tg');
    if (tg !== null) add({ id: 'tg', rotulo: 'Triglicerídeos', valor: tg, unidade: 'mg/dL', classificacao: classificarTg(tg), referencia: '< 150' });
  }

  if (pilar === 'composicao') {
    const peso = num(m, 'peso');
    const altura = num(m, 'altura');
    if (peso !== null) add({ id: 'peso', rotulo: 'Peso', valor: peso, unidade: 'kg' });
    if (peso !== null && altura) {
      const imc = peso / (altura / 100) ** 2;
      add({ id: 'imc', rotulo: 'IMC', valor: arred(imc), unidade: 'kg/m²', classificacao: classificarImc(imc), referencia: '18,5 a 24,9' });
    }
    const cintura = num(m, 'cintura');
    const quadril = num(m, 'quadril');
    if (cintura !== null) add({ id: 'cintura', rotulo: 'Cintura', valor: cintura, unidade: 'cm' });
    if (quadril !== null) add({ id: 'quadril', rotulo: 'Quadril', valor: quadril, unidade: 'cm' });
    if (cintura !== null && quadril) {
      const rcq = cintura / quadril;
      add({
        id: 'rcq',
        rotulo: 'Relação cintura-quadril',
        valor: arred(rcq, 2),
        unidade: '',
        classificacao: ctx.sexo ? classificarRcq(rcq, ctx.sexo) : undefined,
        referencia: ctx.sexo === 'M' ? '≤ 0,90' : ctx.sexo === 'F' ? '≤ 0,85' : undefined,
      });
    }
    const dobras = DOBRAS.map((d) => num(m, d.id));
    if (dobras.every((d) => d !== null)) {
      const soma = (dobras as number[]).reduce((a, b) => a + b, 0);
      add({ id: 'soma_dobras', rotulo: 'Soma das 7 dobras', valor: arred(soma), unidade: 'mm' });
      if (ctx.sexo && ctx.idade !== null) {
        const gordura = percentualGorduraJP7(soma, ctx.idade, ctx.sexo);
        add({ id: 'gordura', rotulo: '% de gordura', valor: arred(gordura), unidade: '%', referencia: 'Jackson & Pollock 7 dobras' });
        if (peso !== null) {
          add({ id: 'massa_magra', rotulo: 'Massa magra', valor: arred(peso * (1 - gordura / 100)), unidade: 'kg' });
          add({ id: 'massa_gorda', rotulo: 'Massa gorda', valor: arred((peso * gordura) / 100), unidade: 'kg' });
        }
      }
    }
  }

  if (pilar === 'cardiorrespiratoria') {
    const vo2 = num(m, 'vo2');
    const classe = m.vo2_classificacao;
    if (vo2 !== null) {
      add({
        id: 'vo2',
        rotulo: 'VO₂ máx.',
        valor: vo2,
        unidade: 'ml/kg/min',
        classificacao: typeof classe === 'string' && classe ? classeLivre(classe) : undefined,
        referencia: typeof m.vo2_protocolo === 'string' && m.vo2_protocolo ? m.vo2_protocolo : undefined,
      });
    }
    for (const [id, rotulo] of [['fc_max', 'FC máxima'], ['fc_limiar1', 'FC no 1º limiar'], ['fc_limiar2', 'FC no 2º limiar']] as const) {
      const v = num(m, id);
      if (v !== null) add({ id, rotulo, valor: v, unidade: 'bpm' });
    }
  }

  if (pilar === 'forca') {
    for (const e of EXERCICIOS_1RM) {
      const carga = num(m, `${e.id}_kg`);
      const reps = num(m, `${e.id}_reps`);
      if (carga === null || reps === null) continue;
      const rm = umRmEstimado(carga, reps);
      add({
        id: `${e.id}_1rm`,
        rotulo: `1RM ${e.rotulo.toLowerCase()}`,
        valor: arred(rm, 0),
        unidade: 'kg',
        referencia: pesoKg ? `${arred(rm / pesoKg, 2).toString().replace('.', ',')} × peso corporal` : `${carga} kg × ${reps}`,
      });
    }
    const dir = num(m, 'preensao_dir');
    const esq = num(m, 'preensao_esq');
    if (dir !== null) add({ id: 'preensao_dir', rotulo: 'Preensão mão direita', valor: dir, unidade: 'kgf' });
    if (esq !== null) add({ id: 'preensao_esq', rotulo: 'Preensão mão esquerda', valor: esq, unidade: 'kgf' });
  }

  if (pilar === 'potencia') {
    const tentativas = ['cmj_1', 'cmj_2', 'cmj_3'].map((id) => num(m, id)).filter((v): v is number => v !== null);
    const classe = m.potencia_classificacao;
    if (tentativas.length > 0) {
      add({
        id: 'cmj',
        rotulo: 'Salto vertical (CMJ)',
        valor: Math.max(...tentativas),
        unidade: 'cm',
        classificacao: typeof classe === 'string' && classe ? classeLivre(classe) : undefined,
        referencia: `melhor de ${tentativas.length} tentativa${tentativas.length > 1 ? 's' : ''}`,
      });
    }
    const tsl = num(m, 'tsl_pontos');
    if (tsl !== null) add({ id: 'tsl_pontos', rotulo: 'Sentar e levantar', valor: tsl, unidade: 'de 10 pts' });
    const tsl30 = num(m, 'tsl_30s');
    if (tsl30 !== null) add({ id: 'tsl_30s', rotulo: 'Levantar da cadeira em 30 s', valor: tsl30, unidade: 'reps' });
  }

  return r;
}

function classeLivre(texto: string): Classificacao {
  const nivel: Nivel = texto === 'Fraca' ? 'alerta' : texto === 'Regular' ? 'atencao' : 'bom';
  return { texto, nivel };
}

// Peso mais recente até a avaliação informada (inclusive) — para a força relativa.
export function pesoMaisRecente(avaliacoesDesc: { data: string; dados: DadosAvaliacao }[], ateData: string): number | null {
  for (const a of avaliacoesDesc) {
    if (a.data > ateData) continue;
    const p = num(a.dados.composicao, 'peso');
    if (p !== null) return p;
  }
  return null;
}

// Uma linha por pilar com o resultado mais recente de cada um, mesmo que vindos de datas
// diferentes ("Saúde cardiometabólica — FC repouso 62 · PA 118/76 · 02/03").
export function ultimaMedicaoPorPilar(
  avaliacoesDesc: { data: string; dados: DadosAvaliacao }[],
): Partial<Record<IdPilarAvaliacao, { data: string; dados: DadosAvaliacao }>> {
  const out: Partial<Record<IdPilarAvaliacao, { data: string; dados: DadosAvaliacao }>> = {};
  for (const a of avaliacoesDesc) {
    for (const p of PILARES_AVALIACAO) {
      if (!out[p.id] && a.dados[p.id] && Object.keys(a.dados[p.id]).length > 0) out[p.id] = a;
    }
  }
  return out;
}

// Formatação pt-BR de número (vírgula decimal).
export function formatarNumero(v: number | string): string {
  if (typeof v === 'string') return v;
  return Number.isInteger(v) ? String(v) : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

export function formatarDataCurta(iso: string | null): string {
  if (!iso) return '—';
  // Data pura ("AAAA-MM-DD") sai como está; data com hora (UTC) é convertida para o dia local.
  if (iso.length > 10) {
    const x = new Date(iso);
    return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`;
  }
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

// Converte "DD/MM/AAAA" digitado em "AAAA-MM-DD"; null se inválida.
export function lerDataBr(texto: string): string | null {
  const m = texto.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mes, a] = m;
  const iso = `${a}-${mes.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const data = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(data.getTime()) || data.getDate() !== Number(d)) return null;
  return iso;
}

export function hojeIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
