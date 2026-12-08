// Leitura do CSV exportado por outros apps de treino (Hevy e Strong). Só texto, sem dependências,
// para dar pra testar direto no Node (scripts/testar-importacao.mjs).

export type SerieImportada = {
  inicio: string; // identifica o treino de origem (data e hora, como veio no arquivo)
  data: string; // AAAA-MM-DD
  exercicio: string;
  numero: number;
  repeticoes: number;
  carga_kg: number;
  tipo: 'aquecimento' | 'drop' | 'falha' | null;
};

export type Importacao = { origem: 'Hevy' | 'Strong'; series: SerieImportada[]; ignoradas: number };

const LIBRA_EM_KG = 0.45359237;
const MESES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, '');
  const cabecalho = limpo.split('\n', 1)[0];
  const separador = cabecalho.split(';').length > cabecalho.split(',').length ? ';' : ',';
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = '';
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (aspas) {
      if (c !== '"') campo += c;
      else if (limpo[i + 1] === '"') {
        campo += '"';
        i++;
      } else aspas = false;
    } else if (c === '"') aspas = true;
    else if (c === separador) {
      linha.push(campo);
      campo = '';
    } else if (c === '\n') {
      linhas.push([...linha, campo]);
      linha = [];
      campo = '';
    } else if (c !== '\r') campo += c;
  }
  if (campo || linha.length) linhas.push([...linha, campo]);
  return linhas.filter((l) => l.some((v) => v.trim()));
}

// "2025-03-28 17:29:00" (Strong) ou "28 Mar 2025, 17:29" (Hevy).
function lerData(texto: string): string | null {
  const iso = texto.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const extenso = texto.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})/);
  if (!extenso) return null;
  const mes = MESES.indexOf(extenso[2].toLowerCase()) + 1;
  return mes ? `${extenso[3]}-${String(mes).padStart(2, '0')}-${extenso[1].padStart(2, '0')}` : null;
}

function lerTipo(texto: string): SerieImportada['tipo'] {
  const t = texto.trim().toLowerCase();
  if (t === 'warmup' || t === 'w') return 'aquecimento';
  if (t === 'dropset' || t === 'd') return 'drop';
  if (t === 'failure' || t === 'f') return 'falha';
  return null;
}

// null quando o arquivo não é de um dos formatos conhecidos.
export function importarCsv(texto: string): Importacao | null {
  const [cabecalho, ...linhas] = lerCsv(texto);
  if (!cabecalho) return null;
  const colunas = cabecalho.map((c) => c.trim().toLowerCase());
  const coluna = (...nomes: string[]) => colunas.findIndex((c) => nomes.includes(c));

  const hevy = coluna('exercise_title') >= 0;
  const iInicio = hevy ? coluna('start_time') : coluna('date');
  const iExercicio = hevy ? coluna('exercise_title') : coluna('exercise name');
  const iReps = coluna('reps');
  const iKg = coluna('weight_kg', 'weight', 'weight (kg)');
  const iLb = coluna('weight_lbs', 'weight (lbs)');
  const iTipo = hevy ? coluna('set_type') : coluna('set order');
  if (iInicio < 0 || iExercicio < 0 || iReps < 0 || (iKg < 0 && iLb < 0)) return null;

  const contagem = new Map<string, number>();
  const series: SerieImportada[] = [];
  let ignoradas = 0;
  for (const linha of linhas) {
    const inicio = (linha[iInicio] ?? '').trim();
    const data = lerData(inicio);
    const exercicio = (linha[iExercicio] ?? '').trim();
    const repeticoes = Number((linha[iReps] ?? '').replace(',', '.'));
    const peso = Number((linha[iKg >= 0 ? iKg : iLb] || '0').replace(',', '.'));
    // Séries por tempo ou distância (sem repetições) e linhas de descanso ficam de fora.
    if (!data || !exercicio || !(repeticoes > 0) || !(peso >= 0)) {
      ignoradas++;
      continue;
    }
    const chave = `${inicio}|${exercicio.toLowerCase()}`;
    const numero = (contagem.get(chave) ?? 0) + 1;
    contagem.set(chave, numero);
    series.push({
      inicio,
      data,
      exercicio,
      numero,
      repeticoes,
      carga_kg: iKg >= 0 ? peso : Math.round(peso * LIBRA_EM_KG * 100) / 100,
      tipo: iTipo >= 0 ? lerTipo(linha[iTipo] ?? '') : null,
    });
  }
  return { origem: hevy ? 'Hevy' : 'Strong', series, ignoradas };
}
