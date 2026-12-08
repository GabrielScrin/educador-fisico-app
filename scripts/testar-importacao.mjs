// Teste da leitura de CSV: node scripts/testar-importacao.mjs
import assert from 'node:assert/strict';
import { importarCsv } from '../src/lib/importar-historico.ts';

const hevy = importarCsv(`"title","start_time","end_time","exercise_title","set_index","set_type","weight_kg","reps"
"Peito, tríceps","28 Mar 2025, 17:29","28 Mar 2025, 18:20","Supino (barra)",0,"warmup",20,12
"Peito, tríceps","28 Mar 2025, 17:29","28 Mar 2025, 18:20","Supino (barra)",1,"normal",60.5,8
"Peito, tríceps","28 Mar 2025, 17:29","28 Mar 2025, 18:20","Prancha",0,"normal",,
`);
assert.equal(hevy.origem, 'Hevy');
assert.equal(hevy.ignoradas, 1);
assert.deepEqual(hevy.series.map((s) => [s.data, s.numero, s.carga_kg, s.repeticoes, s.tipo]), [
  ['2025-03-28', 1, 20, 12, 'aquecimento'],
  ['2025-03-28', 2, 60.5, 8, null],
]);

const strong = importarCsv(`﻿Date;Workout Name;Exercise Name;Set Order;Weight;Reps
2025-01-05 18:00:00;"Treino ""A""";Squat;W;40;10
2025-01-05 18:00:00;A;Squat;1;100,5;5
2025-01-05 18:00:00;A;Squat;Rest Timer;;
`);
assert.equal(strong.origem, 'Strong');
assert.deepEqual(strong.series.map((s) => [s.carga_kg, s.tipo]), [[40, 'aquecimento'], [100.5, null]]);

const libras = importarCsv('start_time,exercise_title,set_type,weight_lbs,reps\n"1 Jan 2025, 10:00",Deadlift,dropset,100,3\n');
assert.deepEqual([libras.series[0].carga_kg, libras.series[0].tipo], [45.36, 'drop']);

assert.equal(importarCsv('nome,idade\nAna,30\n'), null);
assert.equal(importarCsv(''), null);
console.log('importação: ok');
