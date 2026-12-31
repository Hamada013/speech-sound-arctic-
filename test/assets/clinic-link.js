'use strict';
/* The test and the clinic's case files (2026-12-21): every test goes to the clinic board (and «عيادتي») under the
   child's case, as form 'articulation-test' (group «الكلام»).
   - The board's «تقييم جديد» opens this test with ?case=<id>: that child opens (or is made here from the case, never in
     the clinic), and a new test starts when the child's last one already has answers.
   - Sending is automatic a few seconds after each saved answer, once the clinic account is signed in on this device.
     A child not linked yet is matched by name (the clinic's own rule); then it stays linked (child.cloudId).
   - Each test has one id in the clinic, so sending again replaces it and nothing doubles.
   - A test that cannot be sent (signed out, offline, no case with this name) waits on this device under «غير مرتبطة»
     on the board (same site, same storage key) until it is sent or linked there.
   - Sections: «النتائج» (% correct overall and in each position: the board draws a line each over the visits),
     «الأخطاء», «الأصوات التي فيها أخطاء», «الأنماط الفونولوجية», «الأهداف المقترحة» (one per sound in error, the
     stimulable ones first; they join the case's plan by themselves) and «معلومات الفحص».
   Needs assets/speech-cloud.js (identical copy of the speech website's forms/speech-cloud.js) and the test's own
   globals (cases, state, allProbes, RESULTS, SCORED, ERRORS, analyzeProcesses, …). */
(() => {
 const FORM = 'articulation-test', TITLE = 'اختبار النطق', UNLINKED = 'speech-forms-unlinked';
 const POSITIONS = ['أول الكلمة', 'وسط الكلمة', 'آخر الكلمة'];
 const cloud = () => window.SpeechCloud;
 const OFF = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
 const get = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
 const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
 const docId = record => `${FORM}-${record.id}`;
 const pct = (c, t) => t ? Math.round(c / t * 100) : null;

 // ---- One test as the board's sections ----
 function count(st, probes) {
  const out = { scored: 0, correct: 0, recorded: 0 };
  for (const p of probes) { const s = st.trials[p.id]?.status; if (!RESULTS[s]) continue; out.recorded++; if (SCORED.includes(s)) { out.scored++; if (s === 'correct') out.correct++; } }
  return out;
 }
 const scored = st => count(st, allProbes).scored > 0;
 function sections(st) {
  const all = count(st, allProbes), line = s => `${pct(s.correct, s.scored)}% صحيح · ${s.correct} من ${s.scored}`;
  const results = [{ label: 'كل الأصوات', value: line(all) }, ...POSITIONS.map(pos => [pos, count(st, allProbes.filter(p => p.position === pos))]).filter(([, s]) => s.scored).map(([pos, s]) => ({ label: pos, value: line(s) }))];
  const counts = {}; for (const p of allProbes) { const s = st.trials[p.id]?.status; if (RESULTS[s] && s !== 'correct') counts[s] = (counts[s] || 0) + 1; }
  const errors = Object.entries(counts).map(([s, n]) => ({ label: RESULTS[s], value: String(n) }));
  // Sounds in error: each position with its kind of error (and what the child said).
  const bySound = new Map();
  for (const p of allProbes) {
   const r = st.trials[p.id] || {}; if (!ERRORS.includes(r.status)) continue;
   const key = p.sound.letter, e = bySound.get(key) || { letter: key, parts: [], positions: [], stim: 0 };
   e.parts.push(`${p.position}: ${RESULTS[r.status]}${r.actual ? ` (${r.actual})` : ''}`); e.positions.push(p.position);
   if (r.stimulability === 'yes' || r.stimulability === 'partial') e.stim++;
   bySound.set(key, e);
  }
  const sounds = [...bySound.values()];
  const where = list => { const short = { 'أول الكلمة': 'أول', 'وسط الكلمة': 'وسط', 'آخر الكلمة': 'آخر' }; const ps = POSITIONS.filter(x => list.includes(x)).map(x => short[x]); return ps.length === 3 ? 'كل مواضع الكلمة' : `${ps.join(' و')} الكلمة`; };
  // Goals: the sounds in error, those that improve with a model first (stimulability guides target choice, ASHA
  // Practice Portal: Speech Sound Disorders), then those with more errors; at most 4.
  const goals = sounds.slice().sort((a, b) => b.stim - a.stim || b.parts.length - a.parts.length).slice(0, 4)
   .map((s, i) => ({ label: `هدف ${i + 1}`, value: `ينطق صوت «${s.letter}» صحيحاً في ${where(s.positions)}.` }));
  let patterns = [];
  try { patterns = analyzeProcesses(allProbes, st.trials).results.map(r => ({ label: String(r.ar).replace(/ — مؤشر مرشح$/, ''), value: `${r.count} من ${r.opportunities}${r.count > 1 ? ' · متكرر' : ''}` })); } catch { /* old records */ }
  const meta = st.meta || {}, info = [['الفاحص', meta.examiner], ['طريقة الفحص', meta.procedure], ['اللهجة المرجعية', meta.dialect], ['البنود المسجلة', `${all.recorded} من ${allProbes.length}`]].filter(r => r[1]).map(([label, value]) => ({ label, value: String(value) }));
  return [
   { title: 'النتائج', items: results },
   { title: 'الأخطاء', items: errors },
   { title: 'الأصوات التي فيها أخطاء', items: sounds.map(s => ({ label: s.letter, value: s.parts.join(' · ') })) },
   { title: 'الأنماط الفونولوجية', items: patterns },
   { title: 'الأهداف المقترحة', items: goals },
   { title: 'معلومات الفحص', items: info }
  ].filter(s => s.items.length);
 }
 function details(child, record) {
  const st = record.state, birth = parseDate(st.meta?.dob).iso;
  return { form: FORM, title: TITLE, date: caseDate(record), examiner: st.meta?.examiner || '', sections: sections(st), assessmentId: docId(record),
   child: { ...(child.cloudId ? { id: child.cloudId } : {}), name: child.name, ...(birth ? { birth } : {}) } };
 }

 // ---- Sending ----
 const note = text => { const m = $('message'); if (m) { m.textContent = text; m.hidden = !text; } };
 function keep(d) { const list = get(UNLINKED, []).filter(x => x.id !== d.assessmentId); list.push({ id: d.assessmentId, kept: new Date().toISOString(), details: d }); put(UNLINKED, list); }
 const drop = id => put(UNLINKED, get(UNLINKED, []).filter(x => x.id !== id));
 function remember(childId, cloudId) {
  try { const latest = readCases(), own = latest.children.find(c => c.id === childId); if (own && own.cloudId !== cloudId) { for (const c of latest.children) if (c.cloudId === cloudId && c.id !== childId) delete c.cloudId; own.cloudId = cloudId; writeCases(latest); } } catch { /* storage full */ }
 }
 let sending = false, again = false;
 async function send(loud = false) {
  if (OFF || !cloud()) return;
  const child = activeChild(), record = activeAssessment(); if (!child || !record || !scored(record.state)) return;
  if (sending) { again = true; return; }
  sending = true;
  const d = details(child, record);
  try {
   if (!(await cloud().user().catch(() => null))) { keep(d); if (loud) note('سجّل الدخول بحساب العيادة في لوحة العيادة ليُحفظ الاختبار في ملف الحالة. حُفظ على هذا الجهاز في «غير مرتبطة».'); return; }
   const done = await cloud().saveAssessment(d);
   drop(d.assessmentId); remember(child.id, done.child.id);
   if (loud) note('حُفظ في ملف الحالة.');
  } catch (error) {
   keep(d);
   if (loud || error?.code === 'no-child') note(`${error?.code === 'no-child' ? 'لا توجد حالة بهذا الاسم في العيادة.' : (cloud().explain?.(error) || 'تعذّر الحفظ في ملف الحالة.')} حُفظ على هذا الجهاز في «غير مرتبطة» بلوحة العيادة.`);
  } finally { sending = false; if (again) { again = false; send(); } }
 }
 let timer = 0;
 addEventListener('articulation-cases-saved', () => { clearTimeout(timer); timer = setTimeout(() => send(), 4000); });
 addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); timer = 0; send(); } });

 // ---- ?case=<id> from the clinic board: open (or make here) that child, then a new test ----
 function fillBirth(birth) {
  if (!birth || parseDate(state.meta.dob).iso) return;
  const [year, month, day] = String(birth).slice(0, 10).split('-'); if (!day) return;
  state.meta.dob = { day: String(Number(day)), month: String(Number(month)), year };
  renderMeta(); save();
 }
 async function fromBoard() {
  const params = new URLSearchParams(location.search), id = params.get('case');
  if (!id || OFF || !cloud()) return;
  params.delete('case'); history.replaceState(history.state, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
  const start = birth => {
   fillBirth(birth);
   const record = activeAssessment();
   if (record && count(record.state, allProbes).recorded) startNewAssessment(); else showPage('details');
  };
  const linked = cases.children.find(c => c.cloudId === id);
  if (linked) { selectCase(linked.id); return start(); }
  note('جارٍ فتح الحالة…');
  let once = false;
  cloud().onUser(async user => {
   if (once) return; once = true;
   if (!user) { note('سجّل الدخول بحساب العيادة في لوحة العيادة، ثم افتح الاختبار من الحالة مرة ثانية.'); return; }
   try {
    const k = (await cloud().children()).find(x => x.id === id);
    if (!k) { note('هذه الحالة غير موجودة في العيادة.'); return; }
    const norm = cloud().normalizeName, same = cases.children.find(c => !c.cloudId && norm(c.name) === norm(k.name));
    if (same) selectCase(same.id); else createChild(k.name);
    remember(activeChild().id, id);
    note(''); start(k.birth);
   } catch (error) { note(cloud().explain?.(error) || 'تعذّر فتح الحالة.'); }
  });
 }
 addEventListener('load', () => { fromBoard(); });
 window.ArticulationClinic = Object.assign(window.ArticulationClinic || {}, { send, sections, details, fillBirth });
})();
