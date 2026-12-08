// Relatórios em PDF da anamnese e da avaliação física (ARCO, bloco 03, página 01): "um documento,
// três usos" — professor, cliente e equipe de saúde. Gera HTML para papel (claro, não o tema
// escuro do app) e:
//   - no celular, vira PDF com expo-print e abre a folha de compartilhamento (WhatsApp, e-mail...);
//   - na web, abre o HTML numa janela nova e chama a impressão do navegador, onde dá para
//     "Salvar como PDF". O expo-print na web imprime a página atual, não um HTML arbitrário.
import { Platform } from 'react-native';

import {
  PILARES_ANAMNESE,
  ID_RESUMO_PROFISSIONAL,
  pontosDeAtencao,
  textoResposta,
} from '@/constants/anamnese';
import {
  formatarDataCurta,
  formatarNumero,
  idadeEm,
  pesoMaisRecente,
  PILARES_AVALIACAO,
  resultadosDoPilar,
  type Resultado,
} from '@/constants/avaliacao';
import type { Anamnese, Avaliacao, Cliente } from '@/db/queries';

export type Profissional = { nome: string | null; cref: string | null };

function esc(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// O campo guarda CREF ou CREFITO. Valor sem sigla é de antes da opção de fisioterapia: é CREF.
export function registroProfissional(valor: string | null): string | null {
  if (!valor) return null;
  return /^cref/i.test(valor) ? valor : `CREF ${valor}`;
}

function assinatura(p: Profissional): string {
  const partes = [p.nome, registroProfissional(p.cref)].filter(Boolean);
  return partes.length ? `${esc(partes.join(' · '))} · gerado pelo app` : 'Gerado pelo app';
}

const ESTILO = `
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111827; font-size: 11pt; line-height: 1.45; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #10B981; padding-bottom: 6px; margin-bottom: 14px; }
  header .marca { font-weight: 800; letter-spacing: .5px; color: #047857; }
  header .quem { color: #4B5563; font-size: 10pt; }
  h1 { font-size: 18pt; margin: 0 0 2px; }
  .sub { color: #4B5563; margin: 0 0 14px; }
  h2 { font-size: 10pt; text-transform: uppercase; letter-spacing: .6px; color: #047857; margin: 16px 0 6px; }
  .perfil { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 18px; margin-bottom: 8px; }
  .perfil b { color: #374151; }
  table { width: 100%; border-collapse: collapse; margin: 4px 0 8px; }
  th, td { text-align: left; padding: 5px 6px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
  th { font-size: 9pt; text-transform: uppercase; color: #6B7280; letter-spacing: .4px; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  .p { margin: 2px 0 6px; }
  .q { color: #6B7280; font-size: 9.5pt; }
  .tag { display: inline-block; padding: 1px 7px; border-radius: 9px; font-size: 9pt; font-weight: 600; }
  .bom { background: #D1FAE5; color: #065F46; }
  .atencao { background: #FEF3C7; color: #92400E; }
  .alerta { background: #FEE2E2; color: #991B1B; }
  .caixa { background: #F3F4F6; border-radius: 8px; padding: 10px 12px; margin-top: 10px; }
  ul { margin: 4px 0; padding-left: 18px; }
  footer { margin-top: 24px; padding-top: 8px; border-top: 1px solid #E5E7EB; color: #6B7280; font-size: 9pt; display: flex; justify-content: space-between; }
  .assinatura { margin-top: 36px; width: 260px; border-top: 1px solid #9CA3AF; padding-top: 4px; font-size: 9pt; color: #4B5563; }
  .pilar { break-inside: avoid; }
`;

function documento(titulo: string, cliente: Cliente, dataIso: string, corpo: string, p: Profissional): string {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)} · ${esc(cliente.nome)}</title><style>${ESTILO}</style></head><body>
  <header><span class="marca">${esc(titulo.toUpperCase())}</span><span class="quem">${esc(cliente.nome)} · ${formatarDataCurta(dataIso)}</span></header>
  ${corpo}
  <div class="assinatura">Assinatura do profissional</div>
  <footer><span>${assinatura(p)}</span><span>${formatarDataCurta(dataIso)}</span></footer>
  </body></html>`;
}

function blocoPerfil(cliente: Cliente, dataIso: string): string {
  const idade = idadeEm(cliente.nascimento, dataIso);
  const linhas: [string, string | null][] = [
    ['Nome', cliente.nome],
    ['Nascimento', cliente.nascimento ? `${formatarDataCurta(cliente.nascimento)}${idade !== null ? ` · ${idade} anos` : ''}` : null],
    ['Sexo', cliente.sexo === 'F' ? 'Feminino' : cliente.sexo === 'M' ? 'Masculino' : null],
    ['Objetivo', cliente.objetivo],
    ['Frequência', cliente.frequencia_semanal ? `${cliente.frequencia_semanal} treinos por semana` : null],
    ['Altura', cliente.altura_cm ? `${formatarNumero(cliente.altura_cm)} cm` : null],
  ];
  return `<div class="perfil">${linhas
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><b>${k}</b> ${esc(v as string)}</div>`)
    .join('')}</div>`;
}

export function htmlAnamnese(cliente: Cliente, anamnese: Anamnese, p: Profissional): string {
  const r = anamnese.respostas;
  const pilares = PILARES_ANAMNESE.map((pilar) => {
    const itens = pilar.perguntas
      .map((q) => ({ q, t: textoResposta(r, q) }))
      .filter(({ t }) => t.trim().length > 0)
      .map(({ q, t }) => `<div class="p"><span class="q">${esc(q.texto)}</span><br>${esc(t)}</div>`)
      .join('');
    return `<div class="pilar"><h2>${pilar.numero} · ${esc(pilar.titulo)}</h2>${itens || '<div class="p q">Não respondido.</div>'}</div>`;
  }).join('');

  const pontos = pontosDeAtencao(r);
  const resumo = r[ID_RESUMO_PROFISSIONAL];
  const corpo = `
    <h1>Relatório de anamnese</h1>
    <p class="sub">Perfil, objetivos, estilo de vida, saúde e encaminhamentos · atualizada em ${formatarDataCurta(anamnese.atualizado_em)}</p>
    ${blocoPerfil(cliente, anamnese.atualizado_em)}
    ${pilares}
    ${pontos.length ? `<div class="pilar"><h2>Pontos de atenção</h2><ul>${pontos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${typeof resumo === 'string' && resumo.trim() ? `<div class="caixa"><b>Resumo:</b> ${esc(resumo.trim())}</div>` : ''}
  `;
  return documento('Relatório de anamnese', cliente, anamnese.atualizado_em, corpo, p);
}

function tagClassificacao(res: Resultado): string {
  return res.classificacao ? `<span class="tag ${res.classificacao.nivel}">${esc(res.classificacao.texto)}</span>` : '';
}

// `avaliacoesDesc`: todas as avaliações do cliente, mais recente primeiro. O relatório é da
// `avaliacao` escolhida e compara com até duas anteriores.
export function htmlAvaliacao(cliente: Cliente, avaliacao: Avaliacao, avaliacoesDesc: Avaliacao[], p: Profissional): string {
  const ctx = { sexo: cliente.sexo, idade: idadeEm(cliente.nascimento, avaliacao.data) };
  const peso = pesoMaisRecente(avaliacoesDesc, avaliacao.data);

  const pilares = PILARES_AVALIACAO.map((pilar) => {
    const resultados = resultadosDoPilar(pilar.id, avaliacao.dados, ctx, peso);
    if (resultados.length === 0) return '';
    const linhas = resultados
      .map(
        (res) =>
          `<tr><td>${esc(res.rotulo)}</td><td class="num"><b>${esc(formatarNumero(res.valor))}</b> ${esc(res.unidade)}</td><td>${tagClassificacao(res)}</td><td class="q">${esc(res.referencia ?? '')}</td></tr>`,
      )
      .join('');
    const dobras =
      pilar.id === 'composicao'
        ? (() => {
            const m = avaliacao.dados.composicao ?? {};
            const medidas = pilar.campos.filter((c) => c.id.startsWith('dobra_') && typeof m[c.id] === 'number');
            return medidas.length
              ? `<table><tr><th>Dobra cutânea</th><th class="num">mm</th></tr>${medidas
                  .map((c) => `<tr><td>${esc(c.rotulo)}</td><td class="num">${formatarNumero(m[c.id])}</td></tr>`)
                  .join('')}</table>`
              : '';
          })()
        : '';
    return `<div class="pilar"><h2>${pilar.numero} · ${esc(pilar.titulo)}</h2><table><tr><th>Medida</th><th class="num">Resultado</th><th>Classificação</th><th>Referência</th></tr>${linhas}</table>${dobras}</div>`;
  }).join('');

  // Comparação: esta avaliação e até 2 anteriores, só as medidas que aparecem em alguma delas.
  const anteriores = avaliacoesDesc.filter((a) => a.data <= avaliacao.data && a.id !== avaliacao.id).slice(0, 2);
  const serie = [...anteriores.reverse(), avaliacao];
  let comparacao = '';
  if (serie.length > 1) {
    const porData = serie.map((a) => {
      const c = { sexo: cliente.sexo, idade: idadeEm(cliente.nascimento, a.data) };
      const pesoA = pesoMaisRecente(avaliacoesDesc, a.data);
      const mapa = new Map<string, Resultado>();
      for (const pilar of PILARES_AVALIACAO) for (const res of resultadosDoPilar(pilar.id, a.dados, c, pesoA)) mapa.set(res.id, res);
      return mapa;
    });
    const ids: { id: string; rotulo: string; unidade: string }[] = [];
    for (const mapa of porData) for (const res of mapa.values()) if (!ids.some((x) => x.id === res.id)) ids.push(res);
    const linhas = ids
      .filter((x) => porData.filter((m) => m.has(x.id)).length > 1)
      .map(
        (x) =>
          `<tr><td>${esc(x.rotulo)}${x.unidade ? ` <span class="q">(${esc(x.unidade)})</span>` : ''}</td>${porData
            .map((m) => `<td class="num">${m.has(x.id) ? esc(formatarNumero(m.get(x.id)!.valor)) : '—'}</td>`)
            .join('')}</tr>`,
      )
      .join('');
    if (linhas) {
      comparacao = `<div class="pilar"><h2>Comparação entre avaliações</h2><table><tr><th>Medida</th>${serie
        .map((a) => `<th class="num">${formatarDataCurta(a.data)}</th>`)
        .join('')}</tr>${linhas}</table></div>`;
    }
  }

  const fechamento = [
    avaliacao.metas ? `<b>Metas:</b> ${esc(avaliacao.metas)}` : null,
    avaliacao.proxima_em ? `<b>Próxima reavaliação:</b> ${formatarDataCurta(avaliacao.proxima_em)}` : null,
  ].filter(Boolean);

  const corpo = `
    <h1>Avaliação física</h1>
    <p class="sub">Avaliação de ${formatarDataCurta(avaliacao.data)}</p>
    ${blocoPerfil(cliente, avaliacao.data)}
    ${pilares || '<p class="q">Nenhuma medida registrada nesta avaliação.</p>'}
    ${comparacao}
    ${fechamento.length ? `<div class="caixa">${fechamento.join('<br>')}</div>` : ''}
  `;
  return documento('Avaliação física', cliente, avaliacao.data, corpo, p);
}

export async function exportarPdf(html: string, titulo: string): Promise<void> {
  if (Platform.OS === 'web') {
    const janela = window.open('', '_blank');
    if (!janela) throw new Error('O navegador bloqueou a janela do relatório. Permita pop-ups para este site.');
    janela.document.open();
    janela.document.write(html);
    janela.document.close();
    janela.focus();
    // Pequena espera para o navegador montar a página antes da impressão.
    setTimeout(() => janela.print(), 300);
    return;
  }
  // Carregados só aqui: um aparelho com build antigo (sem os módulos nativos) continua abrindo as
  // telas e só falha, com mensagem clara, ao gerar o PDF.
  let Print: typeof import('expo-print');
  let Sharing: typeof import('expo-sharing');
  try {
    Print = require('expo-print');
    Sharing = require('expo-sharing');
  } catch {
    throw new Error('Este app precisa ser atualizado (nova versão instalada) para gerar PDF.');
  }
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 }); // A4 em pontos
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf', dialogTitle: titulo });
  } else {
    await Print.printAsync({ uri });
  }
}
