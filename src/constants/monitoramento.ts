// Monitoramento (etapa 06 do ARCO): carga interna (resposta do corpo: FC, zonas, calorias) e
// carga externa (o trabalho: séries, cargas, repetições, volume). Tudo aqui é cálculo sobre o que
// o app já registra; os limites das zonas e as fórmulas PRECISAM da revisão do Rafael.
//
// - FC máxima estimada: Tanaka et al. (2001), 208 − 0,7 × idade.
// - Zonas por % da FC máxima (cinco zonas de 10 em 10 pontos, de 50% a 100%).
// - Calorias: Keytel et al. (2005), a partir da FC, peso, idade e sexo — estimativa, não medida.
// - Tempo por zona: as leituras de FC são pontuais (digitadas ou do monitor), então cada leitura
//   vale até a próxima (no máximo `LIMITE_SEGUNDOS`) e a última até o fim da sessão. É uma
//   estimativa e a tela a chama assim.

import { umRmEstimado } from '@/constants/avaliacao';
import type { ExercicioForca } from '@/constants/treino';

export type ZonaFc = { id: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5'; de: number; ate: number; nome: string };

export const ZONAS_FC: ZonaFc[] = [
  { id: 'Z1', de: 50, ate: 60, nome: 'Muito leve' },
  { id: 'Z2', de: 60, ate: 70, nome: 'Leve' },
  { id: 'Z3', de: 70, ate: 80, nome: 'Moderada' },
  { id: 'Z4', de: 80, ate: 90, nome: 'Forte' },
  { id: 'Z5', de: 90, ate: 101, nome: 'Máxima' },
];

const LIMITE_SEGUNDOS = 300;

export function fcMaxima(idade: number): number {
  return Math.round(208 - 0.7 * idade);
}

export function percentualFcMax(bpm: number, fcMax: number): number {
  return (bpm / fcMax) * 100;
}

// null abaixo de 50% da FC máxima (repouso/aquecimento muito leve).
export function zonaDaFc(bpm: number, fcMax: number): ZonaFc | null {
  const p = percentualFcMax(bpm, fcMax);
  return ZONAS_FC.find((z) => p >= z.de && p < z.ate) ?? null;
}

export type LeituraFc = { valor: number; registrada_em: string };

// Segundos estimados em cada zona (e abaixo da Z1, em `abaixo`). `fimEm`: fim da sessão ou agora.
export function tempoPorZona(leituras: LeituraFc[], fcMax: number, fimEm: string): { zonas: Record<ZonaFc['id'], number>; abaixo: number; total: number } {
  const ordenadas = [...leituras].sort((a, b) => Date.parse(a.registrada_em) - Date.parse(b.registrada_em));
  const zonas: Record<ZonaFc['id'], number> = { Z1: 0, Z2: 0, Z3: 0, Z4: 0, Z5: 0 };
  let abaixo = 0;
  ordenadas.forEach((l, i) => {
    const inicio = Date.parse(l.registrada_em);
    const proximo = i + 1 < ordenadas.length ? Date.parse(ordenadas[i + 1].registrada_em) : Date.parse(fimEm);
    const segundos = Math.min(LIMITE_SEGUNDOS, Math.max(0, (proximo - inicio) / 1000));
    const z = zonaDaFc(l.valor, fcMax);
    if (z) zonas[z.id] += segundos;
    else abaixo += segundos;
  });
  const total = abaixo + Object.values(zonas).reduce((a, v) => a + v, 0);
  return { zonas, abaixo, total };
}

// Gasto calórico estimado (kcal) de `minutos` com FC média `fcMedia` (Keytel et al., 2005).
export function caloriasKeytel(p: { fcMedia: number; pesoKg: number; idade: number; sexo: 'F' | 'M'; minutos: number }): number {
  const porMinuto =
    p.sexo === 'M'
      ? (-55.0969 + 0.6309 * p.fcMedia + 0.1988 * p.pesoKg + 0.2017 * p.idade) / 4.184
      : (-20.4022 + 0.4472 * p.fcMedia - 0.1263 * p.pesoKg + 0.074 * p.idade) / 4.184;
  return Math.max(0, Math.round(porMinuto * p.minutos));
}

export function numero(texto: string): number | null {
  const m = texto.replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export type CargaExterna = { exercicios: number; series: number; repeticoes: number; volumeKg: number };

// Carga externa PRESCRITA de um treino de força: séries, repetições totais e volume (séries ×
// repetições × carga, em kg). Campos de tempo ("30s") ou sem número não entram nas repetições.
// É o que foi prescrito — o app ainda não registra o que foi de fato executado série a série.
export function cargaExternaPrescrita(exercicios: ExercicioForca[]): CargaExterna {
  let series = 0;
  let repeticoes = 0;
  let volumeKg = 0;
  let nomeados = 0;
  for (const e of exercicios) {
    if (!e.nome.trim()) continue;
    nomeados++;
    const s = numero(e.series) ?? 0;
    const emTempo = /s|min/i.test(e.repeticoes) && !/^\s*\d+\s*(x|rep)/i.test(e.repeticoes);
    const r = emTempo ? 0 : (numero(e.repeticoes) ?? 0);
    const c = /kg/i.test(e.carga) || /^\s*[\d.,]+\s*$/.test(e.carga) ? (numero(e.carga) ?? 0) : 0;
    series += s;
    repeticoes += s * r;
    volumeKg += s * r * c;
  }
  return { exercicios: nomeados, series, repeticoes, volumeKg };
}

export type SerieFeita = { exercicio: string; repeticoes: number; carga_kg: number; tipo?: string | null };

// Aquecimento não é série de trabalho: fica fora do volume executado e dos recordes.
const deTrabalho = <T extends SerieFeita>(series: T[]) => series.filter((s) => s.tipo !== 'aquecimento');

// Carga externa EXECUTADA: o que foi registrado série a série durante a sessão.
export function cargaExternaExecutada(todas: SerieFeita[]): CargaExterna {
  const series = deTrabalho(todas);
  const nomes = new Set(series.map((s) => s.exercicio.trim().toLowerCase()));
  return {
    exercicios: nomes.size,
    series: series.length,
    repeticoes: series.reduce((a, s) => a + s.repeticoes, 0),
    volumeKg: series.reduce((a, s) => a + s.repeticoes * s.carga_kg, 0),
  };
}

export type Recorde = {
  exercicio: string;
  maiorCarga: { carga_kg: number; repeticoes: number; data: string };
  melhor1rm: { kg: number; data: string } | null;
  curva: number[]; // melhor 1RM estimado de cada dia, do mais antigo ao mais novo
};

// Acima disso a estimativa de 1RM erra demais.
const REPETICOES_MAX_1RM = 12;

export function recordesPorExercicio(series: (SerieFeita & { data: string })[]): Recorde[] {
  const grupos = new Map<string, (SerieFeita & { data: string })[]>();
  for (const s of deTrabalho(series)) {
    if (!(s.carga_kg > 0)) continue;
    const chave = s.exercicio.trim().toLowerCase();
    grupos.set(chave, [...(grupos.get(chave) ?? []), s]);
  }
  return [...grupos.values()]
    .map((grupo) => {
      const maior = grupo.reduce((a, b) =>
        b.carga_kg > a.carga_kg || (b.carga_kg === a.carga_kg && b.repeticoes > a.repeticoes) ? b : a,
      );
      const porDia = new Map<string, number>();
      for (const s of grupo) {
        if (s.repeticoes < 1 || s.repeticoes > REPETICOES_MAX_1RM) continue;
        porDia.set(s.data, Math.max(porDia.get(s.data) ?? 0, umRmEstimado(s.carga_kg, s.repeticoes)));
      }
      const dias = [...porDia].sort(([a], [b]) => a.localeCompare(b));
      const melhor = dias.length ? dias.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
      return {
        exercicio: grupo[grupo.length - 1].exercicio.trim(),
        maiorCarga: { carga_kg: maior.carga_kg, repeticoes: maior.repeticoes, data: maior.data },
        melhor1rm: melhor ? { kg: melhor[1], data: melhor[0] } : null,
        curva: dias.map(([, kg]) => kg),
      };
    })
    .sort((a, b) => a.exercicio.localeCompare(b.exercicio, 'pt-BR'));
}
