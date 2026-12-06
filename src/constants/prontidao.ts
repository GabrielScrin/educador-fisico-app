// Prontidão (etapa 05 do ARCO): como o organismo chega ao treino de hoje. Três modalidades —
// índice de bem-estar (questionário de 6 itens), salto vertical (CMJ) e VFC (lnRMSSD) — e o
// resultado vira a intensidade sugerida do dia: alta, ajustar ou reduzir.
//
// Bem-estar: soma de 6 itens de 1 a 5, dividida por 30 (relatório: 23 ÷ 30 = 77%). Faixas do
// relatório: ≥ 80% alta, 60–79% ajustar, < 60% reduzir. CMJ e VFC são comparados com a média e o
// desvio padrão do próprio cliente (relatório: faixas de ±0,5 e ±1 DP). O texto das opções do
// questionário e o número mínimo de medidas para a comparação PRECISAM da revisão do Rafael.

export type ModalidadeProntidao = 'bem_estar' | 'cmj' | 'vfc';
export type IntensidadeDoDia = 'alta' | 'ajustar' | 'reduzir';

export const MODALIDADES: { id: ModalidadeProntidao; titulo: string; descricao: string; unidade: string }[] = [
  { id: 'bem_estar', titulo: 'Índice de bem-estar', descricao: 'Questionário de percepção antes do treino', unidade: '%' },
  { id: 'cmj', titulo: 'Salto vertical (CMJ)', descricao: 'Altura do salto contra o seu próprio histórico', unidade: 'cm' },
  { id: 'vfc', titulo: 'VFC', descricao: 'Variabilidade da FC de repouso (lnRMSSD)', unidade: 'lnRMSSD' },
];

export type ItemBemEstar = { id: string; titulo: string; opcoes: [string, string, string, string, string] }; // de 5 pts até 1 pt

export const ITENS_BEM_ESTAR: ItemBemEstar[] = [
  { id: 'fadiga', titulo: 'Fadiga', opcoes: ['Muito descansado', 'Descansado', 'Normal', 'Mais cansado que o normal', 'Sempre cansado'] },
  { id: 'recuperacao', titulo: 'Recuperação', opcoes: ['Totalmente recuperado', 'Recuperado', 'Normal', 'Pouca recuperação', 'Nenhuma recuperação'] },
  { id: 'estresse', titulo: 'Estresse', opcoes: ['Muito relaxado', 'Relaxado', 'Normal', 'Estressado', 'Altamente estressado'] },
  { id: 'humor', titulo: 'Humor', opcoes: ['Muito bem-humorado', 'Geralmente bem-humorado', 'Menos interessado', 'Irritado', 'Irritado e para baixo'] },
  { id: 'dor', titulo: 'Dor muscular', opcoes: ['Me sentindo ótimo', 'Me sentindo bem', 'Normal', 'Dor aumentada', 'Muito dolorido'] },
  { id: 'sono', titulo: 'Qualidade do sono', opcoes: ['Muito descansado', 'Bom', 'Dificuldade para adormecer', 'Sono agitado', 'Insônia'] },
];

export const PONTOS_MAXIMOS_BEM_ESTAR = ITENS_BEM_ESTAR.length * 5;

// Índice de 0 a 100 (inteiro) ou null se algum item não foi respondido.
export function indiceBemEstar(pontos: Record<string, number>): number | null {
  let soma = 0;
  for (const item of ITENS_BEM_ESTAR) {
    const p = pontos[item.id];
    if (!Number.isInteger(p) || p < 1 || p > 5) return null;
    soma += p;
  }
  return Math.round((soma / PONTOS_MAXIMOS_BEM_ESTAR) * 100);
}

export function intensidadePorIndice(indice: number): IntensidadeDoDia {
  if (indice >= 80) return 'alta';
  if (indice >= 60) return 'ajustar';
  return 'reduzir';
}

export const MINIMO_PARA_COMPARAR = 3;

export type Referencia = { media: number; dp: number; n: number; cv: number };

// Média e desvio padrão (amostral) das medidas anteriores do cliente; null com poucas medidas.
export function referenciaIndividual(valores: number[]): Referencia | null {
  if (valores.length < MINIMO_PARA_COMPARAR) return null;
  const n = valores.length;
  const media = valores.reduce((a, v) => a + v, 0) / n;
  const dp = Math.sqrt(valores.reduce((a, v) => a + (v - media) ** 2, 0) / (n - 1));
  return { media, dp, n, cv: media !== 0 ? (dp / Math.abs(media)) * 100 : 0 };
}

// Distância da média em desvios padrão e a intensidade do dia: acima de −0,5 DP alta, entre −0,5
// e −1 DP ajustar, abaixo de −1 DP reduzir.
export function intensidadePorReferencia(valor: number, ref: Referencia): { z: number; intensidade: IntensidadeDoDia } {
  const z = ref.dp > 0 ? (valor - ref.media) / ref.dp : 0;
  return { z, intensidade: z > -0.5 ? 'alta' : z >= -1 ? 'ajustar' : 'reduzir' };
}

export const ROTULO_INTENSIDADE: Record<IntensidadeDoDia, string> = {
  alta: 'Apto para alta intensidade',
  ajustar: 'Ajustar a intensidade',
  reduzir: 'Reduzir a carga ou recuperar',
};
