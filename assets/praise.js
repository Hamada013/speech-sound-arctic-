/* Spoken praise (2026-12-26), the same recorded voice as in كلمة. Identical copy in the Arabic and the English app.
   Every third right answer in a row, and at the end of a round, the child hears one short praise, spoken to a boy or to a
   girl: the clinic board's choice (assets/suite-child.js), else the game character. Without either, only the praises that
   fit both. The clips are assets/praise/<name>.m4a; a name in PAIRS has a «-boy» and a «-girl» file.
   To add clips: put the files there, add the name here, then run the two offline builders. */
((root) => {
  'use strict';
  const EN = document.documentElement.lang === 'en';
  const BOTH = EN ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['1', '4', '5', '7', '8'], PAIRS = EN ? ['9', '10', '11'] : ['2', '6', '10'];
  const BASE = (() => { try { return new URL('praise/', document.currentScript.src).href; } catch { return ''; } })();
  let last = '', audio = null;
  function kind() {
    const child = root.ArticulationChildren?.active?.(), gender = root.SuiteChild?.of?.(child?.name).gender;
    return gender === 'female' || (!gender && child?.character === 'girl') ? 'girl' : gender === 'male' || child?.character === 'boy' ? 'boy' : '';
  }
  function say(delay = 0) {
    const who = kind(), list = [...BOTH, ...(who ? PAIRS.map(name => `${name}-${who}`) : [])].filter(name => name !== last);
    if (!list.length) return false;
    last = list[Math.floor(Math.random() * list.length)];
    audio ||= new Audio(); audio.pause(); audio.src = `${BASE}${last}.m4a`; audio.volume = 0.9;
    setTimeout(() => { audio.play().catch(() => {}); }, delay);
    return true;
  }
  root.ArticulationPraise = { say, stop: () => audio?.pause(), kind };
})(globalThis);
