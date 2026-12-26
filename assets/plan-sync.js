/* Keeps the plan, the goals and the clinic in step (2026-12-26). Identical copy in the Arabic and the English app; loaded
   right after assets/therapy.js on every page. It adds to ArticulationTherapy:
   - goalNumbers(childId): every goal's percentage, sessions, date achieved and its history by day, from the graded
     sessions. assets/clinic.js saves them with the child (summary.goals), so the clinic board and the therapist's other
     devices show the same numbers without the parts' own records.
   - grow(childId): when a sound moves up a level, the next level's goal joins the plan by itself. A goal that was added
     by itself and then removed by the therapist is not added again. Achieved goals stay as achieved.
   - goalsAfterEdit(plan, before): changes on the plan page (add, remove, start from another level) reach the goals.
   - adopt(childId, ids): on a family's device the clinic's goals, taken from the board, become the practice plan. */
((root) => {
  'use strict';
  const T = root.ArticulationTherapy; if (!T) return;
  const Children = () => root.ArticulationChildren, childOf = id => Children()?.list?.().find(entry => entry.id === id) || null;
  const goalId = (letter, level) => `S-${letter}-${level}`, parse = id => /^S-P-(.+)$/.exec(id) ? { pattern: RegExp.$1 } : /^S-(.+)-(syllables|words|phrases|sentences|stories)$/.exec(id) ? { letter: RegExp.$1, level: RegExp.$2 } : {};
  const day = iso => T.today(new Date(iso));
  const LETTERS = Object.keys(T.WORD_IDS || T.FEATURES);
  const letterOf = (part, key) => LETTERS.find(letter => String(T.PARTS[part].id(letter)) === String(key)) || null;

  function goalNumbers(childId) {
    const out = {}, plan = T.planOf(childId);
    for (const part of Object.keys(T.PARTS)) {
      const attempts = T.recordIn(part, childId)?.progress?.attempts || [];
      for (const key of new Set(attempts.map(entry => String(entry.sound)))) {
        const letter = part === 'approaches' ? null : letterOf(part, key); if (part !== 'approaches' && !letter) continue;
        const zones = letter ? T.zonesFor(plan?.sounds.find(sound => sound.letter === letter) || { letter }, part) : [plan?.patterns.find(pattern => pattern.id === key)?.approach || 'pairs'];
        const list = attempts.filter(entry => String(entry.sound) === key && zones.includes(entry.zone) && entry.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
        if (!list.length) continue;
        // The goal's value after each session: the mean of the latest score of every position practised so far.
        const last = {}, byDay = new Map(); let since = null;
        list.forEach((entry, i) => {
          last[entry.zone] = T.percentOf(entry); const values = Object.values(last);
          byDay.set(day(entry.date), Math.round(values.reduce((a, b) => a + b, 0) / values.length));
          const record = { progress: { attempts: list.slice(0, i + 1) } }, reached = zones.every(zone => T.zoneState(record, part, key, zone).reached);
          since = reached ? since || entry.date : null;
        });
        const history = [...byDay].map(([date, percent]) => ({ date, percent })).slice(-20);
        out[letter ? goalId(letter, part) : `S-P-${key}`] = { percent: history.at(-1).percent, sessions: list.length, streak: since ? T.STREAK : 0, achieved: since, last: list.at(-1).date, history };
      }
    }
    return out;
  }
  /** The numbers of this device and those saved with the child (another device's): the newer one of each goal. */
  function numbersOf(child) {
    const mine = child?.id ? goalNumbers(child.id) : {}, saved = child?.summary?.goals || {}, out = { ...saved };
    for (const [id, value] of Object.entries(mine)) if (!out[id] || String(value.last) >= String(out[id].last)) out[id] = value;
    return out;
  }

  const saveGoals = (child, goals, more = {}) => Children().update(child.id, { intervention: { ...child.intervention, ...more, goals, updated: new Date().toISOString() } });
  const fresh = (id, auto) => ({ id, rating: null, history: [], added: T.today(), ...(auto ? { auto: true } : {}) });
  const worked = (goal, numbers) => goal.rating != null || goal.achieved || goal.history?.length || numbers[goal.id];

  function grow(childId) {
    const child = childOf(childId), plan = T.planOf(childId), saved = child?.intervention; if (!plan || !saved?.goals?.length) return false;
    const numbers = numbersOf(child), view = T.status(plan), now = {}; for (const sound of view.sounds) now[sound.letter] = sound.level;
    let goals = saved.goals, changed = false;
    // Once: older plans listed every level of a sound at the start. Levels above the present one that nobody has rated or
    // practised leave; each comes back by itself when its turn comes.
    if (!saved.steps) {
      const kept = goals.filter(goal => { const { letter, level } = parse(goal.id); return !letter || !now[letter] || plan.source?.kind !== 'test' || worked(goal, numbers) || T.LADDER.indexOf(level) <= T.LADDER.indexOf(now[letter]); });
      changed = true; goals = kept;
    }
    const have = new Set(goals.map(goal => goal.id)), auto = new Set(saved.auto || []), added = [];
    for (const sound of view.sounds) {
      if (!sound.level || sound.held) continue; const id = goalId(sound.letter, sound.level);
      if (have.has(id) || auto.has(id) || !goals.some(goal => parse(goal.id).letter === sound.letter)) continue;
      added.push(fresh(id, true)); auto.add(id);
    }
    if (!added.length && !changed) return false;
    return saveGoals(child, [...goals, ...added], { auto: [...auto], steps: true });
  }

  function goalsAfterEdit(plan, before) {
    const child = childOf(plan.child); if (!child) return;
    const numbers = numbersOf(child), saved = child.intervention || {}, view = T.status(plan), was = Object.fromEntries((before?.sounds || []).map(sound => [sound.letter, sound.from]));
    let goals = [...(saved.goals || [])]; const drop = test => { goals = goals.filter(goal => goal.achieved || numbers[goal.id]?.achieved || !test(parse(goal.id))); };
    const put = id => { if (!goals.some(goal => goal.id === id)) goals.push(fresh(id)); };
    for (const letter of Object.keys(was)) if (!plan.sounds.some(sound => sound.letter === letter)) drop(goal => goal.letter === letter);
    for (const sound of view.sounds) {
      if (was[sound.letter] === sound.from) continue;
      drop(goal => goal.letter === sound.letter); if (sound.level) put(goalId(sound.letter, sound.level));
    }
    for (const pattern of before?.patterns || []) if (!plan.patterns.some(entry => entry.id === pattern.id)) drop(goal => goal.pattern === pattern.id);
    for (const pattern of plan.patterns) if (!(before?.patterns || []).some(entry => entry.id === pattern.id)) put(`S-P-${pattern.id}`);
    child.intervention ||= { childName: child.name, therapist: '', start: T.today() };
    saveGoals(child, goals, { steps: true });
  }

  /** Returns true when the family's plan changed. The clinic's goals are kept as their own mark, never sent back. */
  function adopt(childId, ids) {
    const child = childOf(childId), list = [...new Set(ids)].filter(id => parse(id).letter || parse(id).pattern), mark = list.slice().sort().join(' ');
    if (!child || !list.length || child.clinicGoals === mark) return false;
    Children().update(childId, { clinicGoals: mark }); T.fromGoals(childId, list); return true;
  }

  /** Deleting the plan also clears its sounds from the parts and its unfinished goals from the child's plan. */
  const removePlan = T.remove;
  function remove(childId) {
    const plan = T.planOf(childId), child = childOf(childId); removePlan(childId); if (!plan) return;
    T.applyGoals({ child: childId, sounds: plan.sounds, patterns: [] }, true);
    if (child?.intervention?.goals) { const numbers = numbersOf(child); saveGoals(child, child.intervention.goals.filter(goal => !/^S-/.test(goal.id) || goal.achieved || numbers[goal.id]?.achieved)); }
  }

  /** What a family's device offers in a part (2026-12-26): the ids of the sounds to choose from there.
      A child with a plan (made from the test): only the plan's sounds that reached this part and still need work; an
      empty list means the part is not for this child yet. A child without one: null, every sound is open. */
  function homeSounds(part, childId) {
    const plan = childId && T.planOf(childId); if (!plan?.sounds?.length) return null;
    const all = T.status(plan).sounds, open = all.filter(sound => sound.state !== 'done');
    return (open.length ? open : all).filter(sound => sound.steps.some(step => step.part === part && ['now', 'done'].includes(step.state))).map(sound => String(T.PARTS[part].id(sound.letter)));
  }
  const family = () => !!root.SuiteChild?.family;

  Object.assign(T, { homeSounds, family, goalNumbers, numbersOf, grow, goalsAfterEdit, adopt, remove, parseGoal: parse });
})(globalThis);
