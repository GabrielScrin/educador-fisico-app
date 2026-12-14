import artes from '@/constants/artes-exercicios.json';

// Prescrição (etapa 04 do ARCO): cada dia do calendário recebe um treino de força ou aeróbio.
// Força — 11 variáveis por exercício (relatório, ficha de treino seção 03): exercício e
// agrupamento (bi-set, circuito, cluster), séries, repetições ou tempo, intensidade, carga,
// cadência/velocidade de contração, intervalo, percepção (OMNI/Borg, RIR, NPS) e ajustes.
// Aeróbio — estrutura por zonas de treino ou FC, volume em tempo ou km.
//
// A lista de exercícios abaixo é só de NOMES, redigida na implementação, para sugerir enquanto o
// profissional digita; não traz vídeo nem imagem de terceiros. Cada exercício aceita um link de
// vídeo que o próprio profissional cola (YouTube, Drive, etc.).

export type TipoTreino = 'forca' | 'aerobio';

export const AGRUPAMENTOS = ['Nenhum', 'Bi-set', 'Tri-set', 'Circuito', 'Cluster'] as const;

export type ExercicioForca = {
  nome: string;
  video: string;
  agrupamento: string;
  series: string;
  repeticoes: string; // número ou tempo, ex.: "10" ou "30s"
  intensidade: string; // ex.: "75% 1RM"
  carga: string; // ex.: "40 kg"
  cadencia: string; // ex.: "3-1-1-0"
  intervalo: string; // ex.: "90s"
  percepcao: string; // OMNI/Borg, RIR ou NPS alvo, ex.: "RIR 2"
  obs: string;
};

export const EXERCICIO_VAZIO: ExercicioForca = {
  nome: '',
  video: '',
  agrupamento: 'Nenhum',
  series: '',
  repeticoes: '',
  intensidade: '',
  carga: '',
  cadencia: '',
  intervalo: '',
  percepcao: '',
  obs: '',
};

export type BlocoAerobio = {
  zona: string; // 'Z1'..'Z5'
  volume: string; // minutos ou km, conforme DadosAerobio.volumeTipo
  fc: string; // faixa de FC alvo, ex.: "130–145"
  obs: string;
};

export const BLOCO_VAZIO: BlocoAerobio = { zona: 'Z2', volume: '', fc: '', obs: '' };

export const ZONAS = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'] as const;
export const MODALIDADES_AEROBIO = ['Corrida', 'Ciclismo', 'Caminhada', 'Natação', 'Remo', 'Elíptico', 'Outra'] as const;

export type DadosForca = { exercicios: ExercicioForca[] };
export type DadosAerobio = { modalidade: string; volumeTipo: 'tempo' | 'km'; blocos: BlocoAerobio[] };
export type DadosTreino = Partial<DadosForca> & Partial<DadosAerobio>;

export const ROTULO_TIPO: Record<TipoTreino, string> = { forca: 'Força', aerobio: 'Aeróbio' };

type GrupoExercicios = { grupo: string; nomes: string[] };

const EXERCICIOS_BASE: GrupoExercicios[] = [
  { grupo: 'Pernas', nomes: ['Agachamento livre', 'Agachamento frontal', 'Agachamento búlgaro', 'Leg press 45°', 'Cadeira extensora', 'Mesa flexora', 'Stiff', 'Levantamento terra', 'Afundo', 'Passada', 'Elevação pélvica', 'Cadeira abdutora', 'Cadeira adutora', 'Panturrilha em pé', 'Panturrilha sentado'] },
  { grupo: 'Peito', nomes: ['Supino reto', 'Supino inclinado', 'Supino declinado', 'Crucifixo', 'Crossover', 'Flexão de braço', 'Peck deck'] },
  { grupo: 'Costas', nomes: ['Puxada frontal', 'Remada curvada', 'Remada baixa', 'Remada unilateral', 'Barra fixa', 'Pulldown', 'Extensão lombar'] },
  { grupo: 'Ombros', nomes: ['Desenvolvimento', 'Elevação lateral', 'Elevação frontal', 'Crucifixo inverso', 'Encolhimento'] },
  { grupo: 'Braços', nomes: ['Rosca direta', 'Rosca alternada', 'Rosca martelo', 'Tríceps pulley', 'Tríceps testa', 'Tríceps francês', 'Mergulho no banco'] },
  { grupo: 'Core', nomes: ['Prancha', 'Prancha lateral', 'Abdominal supra', 'Abdominal infra', 'Dead bug', 'Bird dog', 'Pallof press', 'Abdominal na roda'] },
  { grupo: 'Potência', nomes: ['Salto vertical (CMJ)', 'Salto em caixa', 'Arremesso de medicine ball', 'Kettlebell swing', 'Sentar e levantar'] },
];

// Os mais comuns (acima) vêm primeiro em cada grupo; os demais vêm da galeria de ilustrações.
export const EXERCICIOS_SUGERIDOS: GrupoExercicios[] = [...new Set([...EXERCICIOS_BASE, ...artes.grupos].map((g) => g.grupo))].map(
  (grupo) => ({ grupo, nomes: [...EXERCICIOS_BASE, ...artes.grupos].filter((g) => g.grupo === grupo).flatMap((g) => g.nomes) })
);

export function sugerirExercicios(texto: string, limite = 6): string[] {
  const t = texto.trim().toLowerCase();
  if (t.length < 2) return [];
  const todos = [...EXERCICIOS_BASE, ...artes.grupos].flatMap((g) => g.nomes);
  return todos.filter((n) => n.toLowerCase().includes(t) && n.toLowerCase() !== t).slice(0, limite);
}

// Resumo de uma linha para listas e calendário.
export function resumoTreino(tipo: TipoTreino, dados: DadosTreino): string {
  if (tipo === 'forca') {
    const n = dados.exercicios?.filter((e) => e.nome.trim()).length ?? 0;
    return n === 1 ? '1 exercício' : `${n} exercícios`;
  }
  const blocos = dados.blocos?.length ?? 0;
  const un = dados.volumeTipo === 'km' ? 'km' : 'min';
  const total = (dados.blocos ?? []).reduce((a, b) => a + (Number(b.volume.replace(',', '.')) || 0), 0);
  const base = dados.modalidade || 'Aeróbio';
  return `${base} · ${blocos} ${blocos === 1 ? 'bloco' : 'blocos'}${total ? ` · ${String(total).replace('.', ',')} ${un}` : ''}`;
}
