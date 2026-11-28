/* ============ Edit these details (names appear in this order) ============ */
const CONFIG = {
  first: 'Ahmed',
  second: 'Amira',
  eventISO: '2026-12-04T16:00:00+02:00',
  endISO: '2026-12-04T20:00:00+02:00',
  timeZone: 'Africa/Cairo',
  musicSrc: '',   // optional: your own licensed mp3, e.g. 'music.mp3' placed next to index.html. Leave empty to use the built-in piano.
  venue: 'Café Beirut',
  address: 'Azba Ali Pasha Street, off Al Thawra Street, Maghagha, Minya, Egypt',
  lat: 28.653214,
  lng: 30.847271,
  appleMapsUrl: 'https://maps.apple.com/?address=Al%20Thawra%20Street,%20Minya,%20Maghagha,%20Egypt&ll=28.653214,30.847271&q=%D9%85%D8%B1%D9%83%D8%B2%20%D9%85%D8%BA%D8%A7%D8%BA%D8%A9%20-%20%D8%B4%D8%A7%D8%B1%D8%B9%20%D8%B9%D8%B2%D8%A8%D9%87%20%D8%B9%D9%84%D9%8A%20%D8%A8%D8%A7%D8%B4%D8%A7%20%D9%85%D8%AA%D9%81%D8%B1%D8%B9%20%D9%85%D9%86%20%D8%A7%D9%84%D8%AB%D9%88%D8%B1%D9%87%20%20-%20%D9%83%D8%A7%D9%81%D9%8A%D9%87%20%D8%A8%D9%8A%D8%B1%D9%88%D8%AA,%20Minya,%20Egypt,%2061691&t=m'
};

/* ============ helpers ============ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = reduceMotion ? 0.05 : 1;

/* ============ content ============ */
const when = new Date(CONFIG.eventISO);
const fmt = (o) => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: CONFIG.timeZone }, o));
const parts = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(when)
  .reduce((a, p) => (a[p.type] = p.value, a), {});
const VALUES = {
  first: CONFIG.first,
  second: CONFIG.second,
  initialFirst: (CONFIG.first[0] || '').toUpperCase(),
  initialSecond: (CONFIG.second[0] || '').toUpperCase(),
  dateLong: fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(when),
  dateShort: parts.day + ' · ' + parts.month + ' · ' + parts.year,
  time: (() => {
    const f = (d) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: CONFIG.timeZone }).format(d);
    return f(when) + ' – ' + f(new Date(CONFIG.endISO));
  })(),
  venue: CONFIG.venue,
  address: CONFIG.address
};
$$('[data-bind]').forEach((el) => { el.textContent = VALUES[el.dataset.bind] ?? ''; });
$$('[data-divider]').forEach((el) => el.appendChild($('#tpl-divider').content.cloneNode(true)));
$('#directions').href = 'https://www.google.com/maps/dir/?api=1&destination=' + CONFIG.lat + ',' + CONFIG.lng;
$('#apple-link').href = CONFIG.appleMapsUrl;

/* ============ countdown ============ */
(function countdown() {
  const box = $('#countdown');
  const els = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') };
  const pad = (n) => String(n).padStart(2, '0');
  function tick() {
    let diff = Math.floor((when.getTime() - Date.now()) / 1000);
    if (diff <= 0) {
      box.classList.add('over');
      box.textContent = '';
      const p = document.createElement('p');
      p.className = 'over-msg';
      p.textContent = 'The celebration has begun';
      box.appendChild(p);
      return false;
    }
    els.d.textContent = pad(Math.floor(diff / 86400));
    els.h.textContent = pad(Math.floor(diff % 86400 / 3600));
    els.m.textContent = pad(Math.floor(diff % 3600 / 60));
    els.s.textContent = pad(diff % 60);
    return true;
  }
  if (tick()) {
    const id = setInterval(() => { if (!tick()) clearInterval(id); }, 1000);
  }
})();

/* ============ background music: a gentle original piano piece made with Web Audio ============ */
const SynthMusic = (function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  const supported = !!AC;
  let ctx = null, master = null, send = null, timer = null;
  let playing = false, started = false, userPaused = false, stepN = 0, nextT = 0;
  const BPM = 54, E = 60 / BPM / 2;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const ARP = [0, 1, 2, 3, 2, 1, 2, 1];
  const BARS = [
    { bass: 38, arp: [50, 57, 62, 66], mel: [[0, 78, 4], [4, 76, 4]] },
    { bass: 45, arp: [52, 57, 61, 64], mel: [[0, 74, 4], [4, 73, 4]] },
    { bass: 47, arp: [50, 54, 59, 62], mel: [[0, 71, 4], [4, 69, 4]] },
    { bass: 42, arp: [49, 54, 57, 61], mel: [[0, 71, 4], [4, 73, 4]] },
    { bass: 43, arp: [50, 55, 59, 62], mel: [[0, 79, 3], [3, 78, 1], [4, 76, 4]] },
    { bass: 38, arp: [50, 57, 62, 66], mel: [[0, 74, 4], [4, 78, 4]] },
    { bass: 43, arp: [50, 55, 59, 62], mel: [[0, 79, 2], [2, 78, 2], [4, 76, 4]] },
    { bass: 45, arp: [52, 57, 61, 64], mel: [[0, 73, 4], [4, 76, 4]] }
  ];

  function impulse() {
    const len = Math.floor(ctx.sampleRate * 3.4);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    return buf;
  }
  function build() {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    const verb = ctx.createConvolver();
    verb.buffer = impulse();
    send = ctx.createGain(); send.gain.value = 0.5;
    send.connect(verb); verb.connect(master);
  }
  function note(t, m, dur, vel) {
    const fr = mtof(m);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    const g = ctx.createGain(), g2 = ctx.createGain(), f = ctx.createBiquadFilter();
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.value = fr; o2.frequency.value = fr * 2.003;
    g2.gain.value = 0.1;
    f.type = 'lowpass'; f.frequency.value = Math.min(2200, fr * 3.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.03);
    g.gain.exponentialRampToValueAtTime(vel * 0.4, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(f); f.connect(master); f.connect(send);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  }
  function pad(t, midis, dur) {
    midis.forEach((m) => {
      [-6, 6].forEach((cents) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = cents;
        f.type = 'lowpass'; f.frequency.value = 800;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.014, t + 1.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); f.connect(g); g.connect(master); g.connect(send);
        o.start(t); o.stop(t + dur + 0.1);
      });
    });
  }
  function schedule() {
    if (!ctx) return;
    while (nextT < ctx.currentTime + 0.5) {
      const bar = BARS[Math.floor(stepN / 8) % BARS.length];
      const e = stepN % 8;
      if (e === 0) { note(nextT, bar.bass, E * 8, 0.11); pad(nextT, bar.arp.slice(0, 3), E * 8 + 1.4); }
      note(nextT, bar.arp[ARP[e]], E * 5, 0.042);
      bar.mel.forEach((n) => { if (n[0] === e) note(nextT, n[1], E * n[2] * 1.15, 0.085); });
      nextT += E; stepN++;
    }
  }
  function fadeTo(v, secs) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
    master.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), t + secs);
  }
  return {
    supported,
    get playing() { return playing; },
    start() {
      if (!supported) return false;
      try {
        if (!ctx) build();
        if (ctx.state === 'suspended') ctx.resume();
        nextT = ctx.currentTime + 0.2;
        if (!started) { timer = setInterval(schedule, 120); started = true; }
        fadeTo(0.45, 4);
        playing = true; userPaused = false;
        return true;
      } catch (err) { playing = false; return false; }
    },
    pause(byUser) {
      if (!ctx || !playing) return;
      if (byUser) userPaused = true;
      playing = false;
      fadeTo(0.0001, 0.5);
      setTimeout(() => { if (!playing && ctx.state === 'running') ctx.suspend(); }, 600);
    },
    resume() {
      if (!ctx || playing) return;
      try {
        ctx.resume();
        nextT = ctx.currentTime + 0.15;
        fadeTo(0.45, 1.2);
        playing = true; userPaused = false;
      } catch (err) { /* stay silent */ }
    },
    get wasUserPaused() { return userPaused; }
  };
})();

const FileMusic = (function () {
  let audio = null, playing = false, userPaused = false;
  function ensure() {
    if (!audio) {
      audio = new Audio(CONFIG.musicSrc);
      audio.loop = true; audio.volume = 0.35; audio.preload = 'auto';
      audio.addEventListener('error', () => { playing = false; syncMusicUi(); });
    }
    return audio;
  }
  return {
    supported: true,
    get playing() { return playing; },
    start() {
      try {
        const pr = ensure().play();
        if (pr && pr.catch) pr.catch(() => { playing = false; syncMusicUi(); });
        playing = true; userPaused = false; return true;
      } catch (err) { return false; }
    },
    pause(byUser) { if (!audio || !playing) return; if (byUser) userPaused = true; playing = false; audio.pause(); },
    resume() {
      if (!audio || playing) return;
      try { const pr = audio.play(); if (pr && pr.catch) pr.catch(() => {}); playing = true; userPaused = false; } catch (err) { /* stay silent */ }
    },
    get wasUserPaused() { return userPaused; }
  };
})();
const Music = CONFIG.musicSrc ? FileMusic : SynthMusic;

const musicBtn = $('#music');
function syncMusicUi() {
  const on = Music.playing;
  musicBtn.classList.toggle('playing', on);
  musicBtn.setAttribute('aria-pressed', String(on));
  musicBtn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
}
musicBtn.addEventListener('click', () => {
  if (Music.playing) Music.pause(true); else Music.resume();
  syncMusicUi();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (Music.playing) { Music.pause(false); syncMusicUi(); } }
  else if (!Music.wasUserPaused && musicBtn && !musicBtn.hidden && !Music.playing) { Music.resume(); syncMusicUi(); }
});

/* ============ envelope opening ============ */
const intro = $('#intro'), env = $('#env'), page = $('#page'), openBtn = $('#open-btn');
page.inert = true;
openBtn.focus({ preventScroll: true });
openBtn.addEventListener('click', () => {
  openBtn.disabled = true;
  const musicOn = Music.start();               // starts inside the click so browsers allow audio
  intro.classList.add('opening');
  env.classList.add('open');
  setTimeout(() => env.classList.add('leave'), 1900 * T);
  setTimeout(() => {
    intro.classList.add('done');
    document.body.classList.add('hero-in');
    document.documentElement.classList.add('hero-in');
  }, 2100 * T);
  setTimeout(() => {
    document.documentElement.classList.remove('locked');
    page.inert = false;
    window.scrollTo(0, 0);
    if (Music.supported) { musicBtn.hidden = false; syncMusicUi(); }
  }, 2500 * T);
  setTimeout(() => { intro.style.display = 'none'; }, 3500 * T);
  if (musicOn) syncMusicUi();
});
$('#cue').addEventListener('click', () => $('#day').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }));

/* ============ scroll reveal (everything stays visible if this can't run) ============ */
(function reveal() {
  const items = $$('[data-reveal]');
  const sprig = $('#closing-sprig');
  if (!('IntersectionObserver' in window)) { sprig.classList.add('in'); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  items.forEach((el) => {
    if (el.getBoundingClientRect().top > innerHeight * 0.95) { el.classList.add('pre'); io.observe(el); }
  });
  io.observe(sprig);
})();