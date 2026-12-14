// Gera src/constants/artes-exercicios.json a partir das ilustrações do GymMane (assets/art).
// Uso: node scripts/gerar-artes-exercicios.mjs <pasta assets/art do repositório InlitX/GymMane>
//
// Licença das ilustrações: CC BY-SA 4.0 (Workout Guide, de Bryl Lim, sobre desenhos da Everkinetic).
// Uso comercial permitido com crédito; adaptações dos desenhos seguem a mesma licença. O código do
// GymMane é GPL e não é copiado.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Nome usado no app (EXERCICIOS_SUGERIDOS) -> arquivo da ilustração.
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

// Arquivos com posições que não correspondem ao exercício: fica só a posição certa.
const SO_QUADROS = { 'ab-wheel': [1] };

const pasta = process.argv[2];
if (!pasta) throw new Error('Informe a pasta assets/art do GymMane.');

const quadros = {};
for (const arte of new Set(Object.values(ARTE_POR_NOME))) {
  // Cada linha do arquivo é o "d" de um <path> em 512 × 512: uma posição do movimento.
  quadros[arte] = readFileSync(join(pasta, `${arte}.txt`), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  if (SO_QUADROS[arte]) quadros[arte] = SO_QUADROS[arte].map((i) => quadros[arte][i]);
}

const destino = new URL('../src/constants/artes-exercicios.json', import.meta.url);
writeFileSync(destino, JSON.stringify({ porNome: ARTE_POR_NOME, quadros }));
console.log(`${Object.keys(ARTE_POR_NOME).length} exercícios, ${Object.keys(quadros).length} ilustrações`);
