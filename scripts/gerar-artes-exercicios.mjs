// Gera a galeria de exercícios a partir das ilustrações do GymMane (assets/art).
// Uso: node scripts/gerar-artes-exercicios.mjs <pasta assets/art do repositório InlitX/GymMane>
//
// Saídas:
//   assets/exercicios/<ilustração>.arte   um arquivo por exercício, lido só quando aparece na tela
//   src/constants/artes-arquivos.ts       os require() desses arquivos (vão dentro do app)
//   src/constants/artes-exercicios.json   nome -> ilustração e os grupos de scripts/nomes-exercicios.txt
//
// Licença das ilustrações: CC BY-SA 4.0 (Workout Guide, de Bryl Lim, sobre desenhos da Everkinetic,
// e Open Exercise Art, de Alex Mollard). Uso comercial permitido com crédito; adaptações dos desenhos
// seguem a mesma licença. O código do GymMane é GPL e não é copiado.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Exercícios de EXERCICIOS_BASE (src/constants/treino.ts) -> arquivo da ilustração.
const ARTE_POR_NOME = {
  'Agachamento livre': 'squat',
  'Agachamento frontal': 'front-squat',
  'Agachamento búlgaro': 'bulgarian-split-squat',
  'Leg press 45°': 'leg-press',
  'Cadeira extensora': 'leg-extension',
  'Mesa flexora': 'lying-leg-curl',
  Stiff: 'romanian-deadlift',
  'Levantamento terra': 'deadlift',
  Afundo: 'split-squat',
  Passada: 'walking-lunge',
  'Elevação pélvica': 'hip-thrust',
  'Cadeira abdutora': 'hip-abduction-machine',
  'Cadeira adutora': 'hip-adduction-machine',
  'Panturrilha em pé': 'standing-calf-raise',
  'Panturrilha sentado': 'seated-calf-raise',
  'Supino reto': 'bench-press',
  'Supino inclinado': 'incline-bench-press',
  'Supino declinado': 'decline-bench-press',
  Crucifixo: 'dumbbell-fly',
  Crossover: 'cable-fly',
  'Flexão de braço': 'push-up',
  'Peck deck': 'pec-deck',
  'Puxada frontal': 'lat-pulldown',
  'Remada curvada': 'barbell-row',
  'Remada baixa': 'seated-row',
  'Remada unilateral': 'one-arm-dumbbell-row',
  'Barra fixa': 'pull-up',
  Pulldown: 'straight-arm-pulldown',
  'Extensão lombar': 'back-extension',
  Desenvolvimento: 'overhead-press',
  'Elevação lateral': 'lateral-raise',
  'Elevação frontal': 'front-raise',
  'Crucifixo inverso': 'rear-delt-fly',
  Encolhimento: 'shrug',
  'Rosca direta': 'wide-grip-barbell-curl',
  'Rosca alternada': 'seated-dumbbell-curl',
  'Rosca martelo': 'hammer-curl',
  'Tríceps pulley': 'tricep-pushdown',
  'Tríceps testa': 'skull-crusher',
  'Tríceps francês': 'overhead-tricep-extension',
  'Mergulho no banco': 'bench-dip',
  Prancha: 'plank',
  'Prancha lateral': 'side-plank',
  'Abdominal supra': 'crunch',
  'Abdominal infra': 'reverse-crunch',
  'Dead bug': 'dead-bug',
  'Bird dog': 'bird-dog',
  'Pallof press': 'banded-pallof-press',
  'Abdominal na roda': 'ab-wheel',
  'Kettlebell swing': 'kettlebell-swing',
};

// Arquivos com posições que não servem (erradas ou quase invisíveis): ficam só as boas.
const SO_QUADROS = { 'ab-wheel': [1], 'pallof-press': [0, 2] };

const pasta = process.argv[2];
if (!pasta) throw new Error('Informe a pasta assets/art do GymMane.');
const raiz = new URL('../', import.meta.url);

const porNome = { ...ARTE_POR_NOME };
const grupos = [];
for (const linha of readFileSync(new URL('scripts/nomes-exercicios.txt', raiz), 'utf8').split('\n').map((l) => l.trim())) {
  if (linha.startsWith('## ')) grupos.push({ grupo: linha.slice(3), nomes: [] });
  else if (linha && !linha.startsWith('#')) {
    const [arte, nome] = linha.split('|');
    if (porNome[nome]) throw new Error(`Nome repetido: ${nome}`);
    porNome[nome] = arte;
    grupos.at(-1).nomes.push(nome);
  }
}

const artes = [...new Set(Object.values(porNome))].sort();
const destino = new URL('assets/exercicios/', raiz);
rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });
for (const arte of artes) {
  // Cada linha do arquivo é o "d" de um <path> em 512 × 512: uma posição do movimento.
  let quadros = readFileSync(join(pasta, `${arte}.txt`), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  if (SO_QUADROS[arte]) quadros = SO_QUADROS[arte].map((i) => quadros[i]);
  writeFileSync(new URL(`${arte}.arte`, destino), quadros.join('\n'));
}
writeFileSync(
  new URL('LICENSE.md', destino),
  '# Ilustrações dos exercícios\n\nWorkout Guide (Bryl Lim), sobre desenhos da Everkinetic, e Open Exercise Art (Alex Mollard).\nLicença CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/\nObtidas via GymMane; no app são recoloridas.\n'
);

writeFileSync(new URL('src/constants/artes-exercicios.json', raiz), JSON.stringify({ porNome, grupos }));
writeFileSync(
  new URL('src/constants/artes-arquivos.ts', raiz),
  '// Gerado por scripts/gerar-artes-exercicios.mjs. Não editar.\n/* eslint-disable @typescript-eslint/no-require-imports */\n' +
    'export const ARQUIVOS_ARTE: Record<string, number> = {\n' +
    artes.map((a) => `  '${a}': require('../../assets/exercicios/${a}.arte'),\n`).join('') +
    '};\n'
);
console.log(`${Object.keys(porNome).length} exercícios, ${artes.length} ilustrações`);
