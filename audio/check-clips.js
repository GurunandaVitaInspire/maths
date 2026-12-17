/* Self-check, run in the browser console on the open app: await import('/audio/check-clips.js').then(m => m.default())
   Plays every game round many times with fast-forwarded animation and reports English lines without a Telugu clip. */
export default async function check(times = 25) {
  const map = (await (await fetch('/audio/tenglish-map.txt')).text()).trim().split('\n').map(l => l.split(' | ')[0]);
  const keep = { tween, setTimeout, animateStroke, choices, sound: State.sound, voice: State.voice };
  const hit = new Set(), missing = new Set(), unknown = new Set(), errors = new Set();
  const line = (g, s) => { const ids = teClips(s); if (stripTags(s) && !ids.length) missing.add(`${g.id}: ${stripTags(s)}`); ids.forEach(i => { hit.add(i); if (!map.includes(i)) unknown.add(i); }); };
  State.sound = State.voice = false;
  window.tween = async (ms, fn) => fn(1); window.setTimeout = f => { Promise.resolve().then(f); }; window.animateStroke = async () => { };
  let picks; window.choices = (c, opts, cb) => { picks = { opts, cb, c }; };
  const tick = () => Promise.resolve();
  const fire = (el, type, x, y) => { const b = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: b.left + b.width * x, clientY: b.top + b.height * y })); };
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;opacity:0;z-index:9999'; document.body.append(box);
  for (const g of Games) for (let n = 0; n < times; n++) for (let r = 0; r < 5; r++) {
    box.innerHTML = '<div></div><div></div>'; picks = null; let done = false;
    const api = { round: r, stage: box.children[0], controls: box.children[1], prompt() { }, hint() { }, say: s => line(g, s), mistake: (q, w, fix) => line(g, fix), finish: (ok, o) => { done = true; if (!ok) { line(g, o.wrong); line(g, o.explain); } } };
    try {
      line(g, g.coach(r)); g.round(api, r);
      const $s = q => [...box.querySelectorAll(q)], svg = $s('svg')[0], rnd = a => a[Math.floor(Math.random() * a.length)];
      if (g.id === 'frog') rnd($s('.pad')).onclick();
      if (g.id === 'pizza' && !picks) { const s = $s('.sl'); s.slice(0, n % s.length).forEach(x => x.onclick()); $s('.btn')[0].onclick(); }
      if (g.id === 'balance') $s('.btn.red')[0].onclick();
      if (g.id === 'factor') for (let k = 0; k < 20; k++) rnd($s('.axe')).onclick();
      if (g.id === 'sector') { $s('.btn')[0].onclick(); fire(svg, 'pointerdown', .9, .5); for (let a = 15; a <= 360 && !picks; a += 15) { fire(svg, 'pointermove', .5 + .38 * Math.cos(a * Math.PI / 180), .5 - .38 * Math.sin(a * Math.PI / 180)); $s('.btn')[0].onclick(); } }
      if (g.id === 'trig') for (const a of [30, 45, 60]) if (!picks) { const i = $s('input')[0]; i.value = a; i.oninput(); }
      if (g.id === 'seesaw') { $s('.btn')[0].onclick(); }
      if (g.id === 'ratios') for (let k = 0; k < 12 && !picks; k++) $s('.side').forEach(x => x.onclick());
      if (g.id === 'tangent') { $s('.vx').forEach(x => x.onclick()); const i = $s('input')[0]; if (i) for (let a = 2; a < 60 && !picks; a += .25) { i.value = a; i.oninput(); const b = $s('.btn')[0]; if (!b.disabled) { b.onclick(); break; } } }
      if (g.id === 'zeros' || g.id === 'cannon') { for (let k = 0; k < 8; k++) fire(svg, 'click', Math.random() * .9 + .05, g.id === 'zeros' ? .5 : .9); const b = $s('.btn').at(-1); if (!b.disabled) await b.onclick(); }
      if (g.id === 'lines') { if (n % 2) $s('.btn.red')[0].onclick(); else { fire(svg, 'click', Math.random() * .8 + .1, Math.random() * .8 + .1); $s('.btn')[0].onclick(); } }
      if (g.id === 'treasure' && !picks) fire(svg, 'click', Math.random() * .8 + .1, Math.random() * .8 + .1);
      if (picks) for (const o of picks.opts) if (!o.ok) line(g, o.why);
      if (picks) { await picks.cb(picks.opts.find(o => !o.ok), document.createElement('button'), document.createElement('div')); }
      for (let k = 0; k < 300 && !done; k++) await tick();
    } catch (e) { errors.add(`${g.id} r${r}: ${e.message}`); }
  }
  box.remove();
  Object.assign(window, { tween: keep.tween, setTimeout: keep.setTimeout, animateStroke: keep.animateStroke, choices: keep.choices }); State.sound = keep.sound; State.voice = keep.voice;
  return { missing: [...missing], unknown: [...unknown], errors: [...errors], neverHeard: map.filter(i => !hit.has(i) && !/\.(title|big|real)$|^(good|why|result|score|voice)/.test(i)) };
}
