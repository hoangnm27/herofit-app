import { it } from 'vitest';
import { generatePlan } from '../src/domain/engine';
import { getExercise } from '../src/domain/catalog';
import { evaluateScreening } from '../src/domain/safety';
it('print owner plan', () => {
  const r = generatePlan({ age: 30, sex: 'male', experience: 'beginner', goal: 'vtaper', disciplines: ['strength'], equipment: ['dumbbell'], daysPerWeek: 4, minutesPerSession: 45, problemAreas: [], screening: evaluateScreening({}) });
  if (!r.ok) return console.log(r.reason);
  for (const s of r.plan.sessions) {
    console.log(`\n${s.title} (${s.estMinutes} min)`);
    for (const b of s.blocks) console.log(`  [${b.title}] ` + b.items.map(i => `${getExercise(i.exerciseId).name.vi} ${i.sets}x${i.reps ? i.reps.join('-') : i.seconds + 's'}${i.perSide ? '/ben' : ''}`).join(' | '));
  }
  console.log(JSON.stringify(r.plan.weeklySets), r.plan.warnings);
});
