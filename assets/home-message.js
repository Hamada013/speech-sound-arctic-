/* «رسالة الأهل» — the message after a session (2026-12-26). Identical copy in the Arabic and the English app; home page only.
   It says what was practised today with the child's own words, the goals now, and one activity for home without the app,
   written for the level of the sound that needs it most. The therapist can edit it, then sends it by WhatsApp, the share
   sheet or copy; what is sent also shows on the parents' board (SuiteChild.sentHome). On a family's device the same window
   is only read. No percentages and no results in the message.
   Opened by the button under today's session, and by index.html#message from the end of a session (assets/today.js). */
(() => {
  'use strict';
  const T = window.ArticulationTherapy, C = window.ArticulationChildren; if (!T || !C) return;
  const EN = document.documentElement.lang === 'en', L = (ar, en) => EN ? en : ar;
  const APP = document.querySelector('script[data-app]')?.dataset.app || 'articulation';
  const DATA = { syllables: 'syllable/assets/data.js', words: 'words/assets/data.js', phrases: 'phrases/assets/data.js', sentences: 'sentences/assets/data.js', stories: 'stories/assets/data.js' };
  const family = () => !!window.SuiteChild?.family, allowed = () => family() || T.therapistOpen();
  const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const show = letter => T.display ? T.display(letter) : letter, q = text => L(`«${text}»`, `“${text}”`), list = items => items.join(L('، ', ', '));

  /** Everything played on the day of the newest round: [{ part, letter | pattern, zone, keys, score }]. */
  function session(childId) {
    const all = [];
    for (const part of Object.keys(T.PARTS)) {
      const progress = T.recordIn(part, childId)?.progress || {};
      for (const entry of [...(progress.attempts || []), ...(progress.home || [])]) {
        const letter = part === 'approaches' ? null : Object.keys(T.WORD_IDS || T.FEATURES).find(l => String(T.PARTS[part].id(l)) === String(entry.sound));
        if (part !== 'approaches' && !letter) continue;
        const score = entry.scores ? T.percentOf(entry) : Math.round((entry.right || 0) / Math.max(1, (entry.right || 0) + (entry.again || 0)) * 100);
        all.push({ part, letter, pattern: letter ? null : entry.sound, zone: entry.zone, at: entry.date, keys: Object.keys(entry.scores || {}), score });
      }
    }
    if (!all.length) return null;
    all.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const day = T.today(new Date(all.at(-1).at));
    return { day, plays: all.filter(entry => T.today(new Date(entry.at)) === day) };
  }
  const isToday = childId => session(childId)?.day === T.today();

  // The parts' word lists all use one global name, so each is read once and kept aside.
  const lists = {};
  let loading = Promise.resolve();
  const load = part => lists[part] || !DATA[part] ? Promise.resolve(lists[part]) : (loading = loading.then(() => lists[part] || new Promise(resolve => {
    const before = window.ArticulationData, script = document.createElement('script'); script.src = DATA[part];
    script.onload = () => { lists[part] = window.ArticulationData; window.ArticulationData = before; resolve(lists[part]); };
    script.onerror = () => resolve(null); document.head.append(script);
  })));
  const text = item => item?.word || item?.text || '';
  async function wordsOf(play, count) {
    const sound = (await load(play.part))?.soundById(String(T.PARTS[play.part].id(play.letter))), items = sound?.words?.[play.zone] || Object.values(sound?.words || {})[0] || [];
    const played = items.filter(item => play.keys.includes(String(item.id)) || play.keys.includes(String(item.art)));
    return (played.length ? played : items).map(text).filter(Boolean).slice(0, count);
  }

  /* One activity for home at each level: short, face to face, in the day's own moments. */
  const HOME = {
    syllables: (s, w) => [
      L('اجلسوا وجهاً لوجه ليرى الطفل فمكم.', 'Sit face to face so your child can see your mouth.'),
      L(`قولوا ببطء ووضوح: ${w}. وبعد كل مقطع انتظروا ليقوله الطفل.`, `Say slowly and clearly: ${w}. After each one, wait for your child to say it.`),
      L('اجعلوها لعبة: مع كل مقطع يضع الطفل مكعباً فوق مكعب أو يقفز قفزة.', 'Make it a game: with each one your child adds a block to a tower or takes a jump.')],
    words: (s, w) => [
      L(`اجمعوا أشياء أو صوراً لكلمات فيها صوت ${s}: ${w}.`, `Collect things or pictures for words with ${s}: ${w}.`),
      L('ضعوها في كيس. يسحب الطفل واحدة، تقولون اسمها ببطء، ثم يقوله هو ثلاث مرات.', 'Put them in a bag. Your child takes one out, you say its name slowly, then your child says it three times.'),
      L(`ابحثوا معاً في البيت عن أشياء أخرى فيها صوت ${s}.`, `Look around the house together for more things with ${s}.`)],
    phrases: (s, w) => [
      L(`قولوا عبارات قصيرة مثل: ${w}. ثم يقولها الطفل بعدكم.`, `Say short phrases such as: ${w}. Then your child says them after you.`),
      L('صِفوا معاً ما حولكم بكلمتين: لون الشيء أو حجمه أو مكانه.', 'Describe things around you with two or three words: the colour, the size or the place.'),
      L('تبادلوا الأدوار: مرة تقولون أنتم ومرة يقول الطفل.', 'Take turns: once you say it, once your child does.')],
    sentences: (s, w) => [
      L(`قولوا جملة مثل: ${w}. ثم يقولها الطفل كاملة.`, `Say a sentence such as: ${w}. Then your child says the whole sentence.`),
      L('ابدؤوا جملة عن شيء ترونه، واتركوا الطفل يكملها.', 'Start a sentence about something you see and let your child finish it.'),
      L(`في وقت الطعام يقول كل واحد جملة فيها كلمة بصوت ${s}.`, `At mealtime everyone says one sentence with a word that has ${s}.`)],
    stories: s => [
      L('اقرؤوا قصة قصيرة، ثم يحكيها الطفل لأحد أفراد البيت بكلماته.', 'Read a short story, then your child tells it to someone at home in their own words.'),
      L('اسألوا: ماذا حدث أولاً؟ ثم ماذا؟ وكيف انتهت؟', 'Ask: what happened first? Then what? How did it end?'),
      L(`اتفقوا على إشارة صغيرة، كلمس الأذن، تذكّر الطفل بصوت ${s} دون مقاطعته.`, `Agree on a small sign, such as touching your ear, that reminds your child of ${s} without stopping the story.`)],
    approaches: pair => [
      L(`اختاروا كلمتين تختلفان في صوت واحد${pair}، وارسموا لكل كلمة صورة.`, `Choose two words that differ in one sound${pair}, and draw a picture for each.`),
      L('قولوا كلمة، ويشير الطفل إلى صورتها. ثم يقول هو، وتشيرون أنتم إلى ما سمعتموه.', 'Say one word and your child points to its picture. Then your child says one and you point to what you heard.'),
      L('إذا قال غير ما يقصد، أشيروا إلى الصورة التي سمعتموها، ودعوه يحاول مرة ثانية.', 'If it comes out as the other word, point to the picture you heard and let your child try again.')],
  };
  const TIPS = [
    L('إذا قال الطفل الكلمة خطأ في الكلام العادي، فأعيدوها أنتم صحيحة وببطء، ثم تابعوا الحديث. لا تطلبوا منه أن يعيدها كل مرة.', 'When a word comes out wrong in everyday talk, say it back correctly and slowly, then carry on. Don’t ask for a repeat every time.'),
    L('خمس دقائق كل يوم أفضل من نصف ساعة مرة في الأسبوع. اختاروا وقتاً يكون فيه الطفل مرتاحاً.', 'Five minutes every day is better than half an hour once a week. Pick a time when your child is rested.'),
    L('امدحوا المحاولة نفسها، مثل: سمعتُ الصوت واضحاً.', 'Praise the try itself, for example: I heard that sound so clearly.'),
  ];

  async function compose(child) {
    const s = session(child.id); if (!s) return '';
    const bank = window.InterventionGoals, numbers = T.numbersOf?.(child) || {}, groups = new Map();
    for (const play of s.plays) { const key = `${play.part}|${play.letter || play.pattern}`, old = groups.get(key); groups.set(key, { ...play, keys: [...new Set([...(old?.keys || []), ...play.keys])], score: old ? Math.min(old.score, play.score) : play.score }); }
    const plays = [...groups.values()], goalId = play => play.letter ? `S-${play.letter}-${play.part}` : `S-P-${play.pattern}`;
    const goals = plays.filter(play => bank?.short(goalId(play))).slice(-3).map(play => `• ${bank.short(goalId(play)).text}${numbers[goalId(play)]?.achieved ? L(' (تحقّق)', ' (achieved)') : ''}`);
    const done = [];
    for (const play of plays) {
      if (!play.letter) { done.push(`• ${T.PARTS.approaches.name}: ${T.PATTERNS.find(p => p.id === play.pattern)?.name || ''}`); continue; }
      const some = await wordsOf(play, play.part === 'syllables' ? 3 : ['phrases', 'sentences', 'stories'].includes(play.part) ? 2 : 4);
      done.push(`• ${L(`صوت ${q(show(play.letter))} في ${T.PARTS[play.part].name}`, `${q(show(play.letter))} in ${T.PARTS[play.part].name.toLowerCase()}`)}${some.length && play.part !== 'stories' ? `: ${list(some)}` : ''}`);
    }
    const hard = plays.reduce((a, b) => b.score < a.score ? b : a), sample = hard.letter ? await wordsOf(hard, hard.part === 'words' ? 5 : hard.part === 'syllables' ? 3 : 1) : [];
    const contrast = T.PATTERNS.find(p => p.id === hard.pattern)?.contrasts?.[0], pair = contrast ? L(` (${q(contrast[0])} و${q(contrast[1])})`, ` (${q(show(contrast[0]))} and ${q(show(contrast[1]))})`) : '';
    const steps = hard.letter ? HOME[hard.part](q(show(hard.letter)), hard.part === 'phrases' || hard.part === 'sentences' ? sample.map(q).join('') : list(sample)) : HOME.approaches(pair);
    const date = s.day.split('-').map(Number).reverse().join('/');
    return [L('مرحباً،', 'Hello,'), L(`تدرّبنا اليوم (${date}) على النطق مع ${child.name}.`, `Today (${date}) we practised speech sounds with ${child.name}.`),
      ...(goals.length ? ['', goals.length > 1 ? L('الأهداف:', 'Goals:') : L('الهدف:', 'Goal:'), ...goals] : []),
      '', L('تدرّبنا على:', 'We practised:'), ...done,
      '', L('في البيت، من دون التطبيق (خمس دقائق):', 'At home, without the app (five minutes):'), ...steps.map((step, i) => `${i + 1}. ${step}`),
      '', `${L('نصيحة:', 'Tip:')} ${TIPS[new Date(`${s.day}T12:00`).getDate() % TIPS.length]}`].join('\n');
  }

  // ---------- The window ----------
  let box;
  async function open() {
    const child = C.active(); if (!child || !allowed() || !session(child.id) || box?.open) return;
    if (!box) {
      box = document.createElement('dialog'); box.id = 'home-message'; box.dir = L('rtl', 'ltr'); box.setAttribute('aria-labelledby', 'hm-title'); document.body.append(box);
      box.addEventListener('click', event => { if (event.target === box || event.target.closest('[data-x]')) box.close(); });
    }
    const words = await compose(child), read = family();
    box.innerHTML = `<div class="hm-head"><h2 id="hm-title">${read ? L('تدريبنا اليوم', 'Our practice today') : L('رسالة الأهل', 'Message for the parents')}</h2><button type="button" data-x aria-label="${L('إغلاق', 'Close')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>`
      + (read ? `<div class="hm-read">${esc(words)}</div>` : `<textarea aria-label="${L('رسالة الأهل، يمكنك تعديلها قبل الإرسال', 'Message for the parents; you can edit it before sending')}">${esc(words)}</textarea>
      <div class="hm-actions"><button type="button" class="hm-main" data-wa>${L('واتساب', 'WhatsApp')}</button>${navigator.share ? `<button type="button" data-share>${L('مشاركة', 'Share')}</button>` : ''}<button type="button" data-copy>${L('نسخ', 'Copy')}</button></div>
      <p class="hm-note" role="status">${L('ما ترسله يظهر أيضاً في لوحة الأهل.', 'What you send also shows on the parents’ board.')}</p>`);
    if (!read) {
      const area = box.querySelector('textarea'), note = box.querySelector('.hm-note'), sent = () => window.SuiteChild?.sentHome?.(APP, child.id, area.value);
      box.querySelector('[data-wa]').onclick = () => { sent(); window.open(`https://wa.me/?text=${encodeURIComponent(area.value)}`, '_blank', 'noopener'); };
      const share = box.querySelector('[data-share]');
      if (share) share.onclick = async () => { try { await navigator.share({ text: area.value }); sent(); } catch (error) { if (error.name !== 'AbortError') note.textContent = L('تعذّرت المشاركة. انسخ الرسالة.', 'Could not share. Copy the message.'); } };
      box.querySelector('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(area.value); sent(); note.textContent = L('تم نسخ الرسالة.', 'Message copied.'); } catch { area.focus(); area.select(); note.textContent = L('حُدّد النص، يمكنك نسخه الآن.', 'The text is selected; copy it now.'); } };
    }
    box.showModal();
  }

  // ---------- The button under today's session ----------
  const today = document.getElementById('today'); if (!today) return;
  const button = document.createElement('button'); button.type = 'button'; button.id = 'home-message-open'; button.className = 'hm-open'; button.onclick = open; today.after(button);
  function draw() { const child = C.active(); button.hidden = !(child && allowed() && isToday(child.id)); button.textContent = family() ? L('تدريبنا اليوم وماذا نفعل في البيت', 'Our practice today and what to do at home') : L('رسالة الأهل', 'Message for the parents'); }
  draw(); for (const name of ['pageshow', 'storage', 'suite-child', 'articulation-plan', 'voc-therapist-change']) addEventListener(name, () => setTimeout(draw));
  new MutationObserver(draw).observe(document.getElementById('hero-hello'), { childList: true }); // another child was chosen
  if (location.hash === '#message') { history.replaceState(history.state, '', location.pathname + location.search); addEventListener('load', () => setTimeout(open, 250)); }
  window.ArticulationMessage = { session, compose, open };
})();
