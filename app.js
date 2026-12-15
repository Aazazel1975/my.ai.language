/* my.ai.language · prova microfono e audio (iPhone)
   Solo dati finti. Nessun invio in rete: audio e registro restano sul telefono. */
(function () {
  'use strict';

  var VERSION = '0.1.1';
  var LOCK_SECONDS = 90;
  var STEPS = [
    { id: 1, name: 'Installa' },
    { id: 2, name: 'Audio' },
    { id: 3, name: 'Microfono' },
    { id: 4, name: 'Schermo bloccato' },
    { id: 5, name: 'Registro' }
  ];

  function $(s) { return document.querySelector(s); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hms(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }

  /* ---------- Registro ---------- */
  var entries = load('mal_log', []);
  function log(kind, msg) {
    entries.push({ t: Date.now(), k: kind, m: String(msg) });
    if (entries.length > 400) entries = entries.slice(-400);
    store('mal_log', entries);
    renderLog();
  }
  function renderLog() {
    var ol = $('#log');
    if (!ol) return;
    ol.innerHTML = '';
    entries.slice().reverse().forEach(function (e) {
      var li = document.createElement('li');
      var t = document.createElement('time'); t.textContent = hms(e.t);
      var k = document.createElement('em'); k.textContent = e.k;
      li.appendChild(t); li.appendChild(k); li.appendChild(document.createTextNode(e.m));
      ol.appendChild(li);
    });
  }

  /* ---------- Passi ---------- */
  var done = load('mal_done', {});
  var current = load('mal_step', 1);
  function markDone(n) { done[n] = true; store('mal_done', done); renderSteps(); }
  function renderSteps() {
    var nav = $('#steps');
    nav.innerHTML = '';
    STEPS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'step' + (s.id === current ? ' current' : '') + (done[s.id] ? ' done' : '');
      b.setAttribute('aria-label', s.name);
      var dot = document.createElement('span'); dot.className = 'dot';
      dot.textContent = done[s.id] && s.id !== current ? '✓' : String(s.id);
      var lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = s.name;
      b.appendChild(dot); b.appendChild(lbl);
      b.addEventListener('click', function () { go(s.id); });
      nav.appendChild(b);
    });
  }
  function go(n) {
    current = n; store('mal_step', n);
    document.querySelectorAll('.panel').forEach(function (p) { p.hidden = Number(p.dataset.step) !== n; });
    renderSteps();
    if (n === 1) checkEnv();
    if (n === 5) renderLog();
  }

  /* ---------- 1 · Installazione ---------- */
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function voices(prefix) {
    try {
      return (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(function (v) {
        return v.lang && v.lang.replace('_', '-').toLowerCase().indexOf(prefix) === 0;
      });
    } catch (e) { return []; }
  }
  function chip(label, value, cls, wide) {
    var d = document.createElement('div');
    d.className = 'chip ' + (cls || '') + (wide ? ' wide' : '');
    var s = document.createElement('small'); s.textContent = label;
    var b = document.createElement('strong'); b.textContent = value;
    d.appendChild(s); d.appendChild(b);
    return d;
  }
  function checkEnv() {
    var box = $('#chips');
    box.innerHTML = '';
    var st = isStandalone();
    var https = location.protocol === 'https:' && window.isSecureContext;
    var sw = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
    box.appendChild(chip('Schermata Home', st ? 'Sì' : 'No', st ? 'ok' : 'no'));
    box.appendChild(chip('HTTPS', https ? 'Sì' : 'No', https ? 'ok' : 'no'));
    box.appendChild(chip('Offline pronta', sw ? 'Sì' : 'Non ancora', sw ? 'ok' : 'no'));
    box.appendChild(chip('Microfono (API)', (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? 'Presente' : 'Assente',
      (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? 'ok' : 'no'));
    var perm = chip('Permesso microfono', '…', '');
    box.appendChild(perm);
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' }).then(function (r) {
        var map = { granted: 'Concesso', denied: 'Negato', prompt: 'Da chiedere' };
        perm.querySelector('strong').textContent = map[r.state] || r.state;
        perm.classList.add(r.state === 'granted' ? 'ok' : (r.state === 'denied' ? 'no' : 'x'));
      }).catch(function () { perm.querySelector('strong').textContent = 'Non leggibile'; });
    } else {
      perm.querySelector('strong').textContent = 'Non leggibile';
    }
    box.appendChild(chip('Registratore', (typeof MediaRecorder !== 'undefined') ? 'Presente' : 'Assente',
      (typeof MediaRecorder !== 'undefined') ? 'ok' : 'no'));
    var es = voices('es').length, en = voices('en-gb').length;
    box.appendChild(chip('Voci ES', String(es), es ? 'ok' : 'no'));
    box.appendChild(chip('Voci EN-GB', String(en), en ? 'ok' : 'no'));
    box.appendChild(chip('Sistema (UA)', navigator.userAgent, '', true));
    var hint = $('#installHint');
    hint.hidden = st;
    return { st: st, https: https, sw: sw, es: es, en: en };
  }
  $('#btnRecheck').addEventListener('click', function () {
    var r = checkEnv();
    log('install', 'home=' + r.st + ' https=' + r.https + ' offline=' + r.sw + ' vociES=' + r.es + ' vociENGB=' + r.en + ' UA=' + navigator.userAgent);
    markDone(1);
  });
  if (window.speechSynthesis) {
    speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', function () { if (current === 1) checkEnv(); });
  }

  /* ---------- 2 · Audio ---------- */
  function say(msg) { $('#audioStatus').textContent = msg; }
  var actx = null;
  function getCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!actx) actx = new AC();
    return actx;
  }
  function makeWav(seconds, rate, beepEvery, beepLen) {
    var n = seconds * rate, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    function w(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) {
      var t = i / rate, ph = t % beepEvery, s = 0;
      if (ph < beepLen) {
        var env = Math.min(1, ph / 0.02, (beepLen - ph) / 0.02);
        s = Math.sin(2 * Math.PI * 880 * t) * 0.35 * env;
      }
      v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }
  $('#btnToneWA').addEventListener('click', function () {
    var c = getCtx();
    if (!c) { say('WebAudio assente'); log('audio', 'WebAudio assente'); return; }
    var go = function () {
      var o = c.createOscillator(), g = c.createGain();
      o.frequency.value = 523; o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0, c.currentTime);
      g.gain.linearRampToValueAtTime(0.4, c.currentTime + 0.03);
      g.gain.linearRampToValueAtTime(0, c.currentTime + 0.7);
      o.start(); o.stop(c.currentTime + 0.75);
      say('Tono WebAudio · stato ' + c.state);
      log('audio', 'tono WebAudio, stato=' + c.state);
    };
    if (c.state === 'suspended') c.resume().then(go).catch(function (e) { log('audio', 'resume errore ' + e); }); else go();
  });
  $('#btnToneFile').addEventListener('click', function () {
    var a = new Audio(URL.createObjectURL(makeWav(1, 8000, 5, 0.7)));
    a.play().then(function () {
      say('Tono da file partito'); log('audio', 'tono da file (HTML audio) partito');
    }).catch(function (e) { say('Bloccato: ' + e.name); log('audio', 'tono da file bloccato: ' + e.name); });
  });
  function speak(text, lang, prefix) {
    if (!window.speechSynthesis) { say('Voce di sistema assente'); log('audio', 'speechSynthesis assente'); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    var vs = voices(prefix);
    if (vs.length) u.voice = vs[0];
    u.onstart = function () { say('Voce ' + lang + (u.voice ? ' · ' + u.voice.name : '')); log('audio', 'voce ' + lang + ' partita' + (u.voice ? ' (' + u.voice.name + ')' : ' (voce predefinita)')); };
    u.onerror = function (e) { say('Errore voce: ' + e.error); log('audio', 'voce ' + lang + ' errore ' + e.error); };
    u.onend = function () { log('audio', 'voce ' + lang + ' finita'); };
    speechSynthesis.speak(u);
  }
  $('#btnVoiceES').addEventListener('click', function () { speak('Hola, esto es una prueba de voz.', 'es-ES', 'es'); });
  $('#btnVoiceEN').addEventListener('click', function () { speak('This is a voice test.', 'en-GB', 'en-gb'); });
  $('#fileAudio').addEventListener('change', function (ev) {
    var f = ev.target.files && ev.target.files[0];
    if (!f) return;
    var a = new Audio(URL.createObjectURL(f));
    a.addEventListener('loadedmetadata', function () { log('audio', 'file aperto: ' + f.type + ', ' + a.duration.toFixed(1) + ' s'); });
    a.play().then(function () { say('In riproduzione: ' + f.name); }).catch(function (e) { say('Bloccato: ' + e.name); log('audio', 'file bloccato: ' + e.name); });
    markDone(2);
  });
  ['#btnToneWA', '#btnToneFile', '#btnVoiceES', '#btnVoiceEN'].forEach(function (id) {
    $(id).addEventListener('click', function () { markDone(2); });
  });

  /* ---------- 3 · Microfono ---------- */
  var rec = { stream: null, mr: null, chunks: [], t0: 0, timer: null, ctx: null, raf: 0, on: false };
  function pickMime() {
    var list = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    for (var i = 0; i < list.length; i++) { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; }
    return '';
  }
  function recMsg(m) { $('#recStatus').textContent = m; }
  function meterLoop(analyser) {
    var data = new Uint8Array(analyser.fftSize);
    (function tick() {
      if (!rec.on) return;
      analyser.getByteTimeDomainData(data);
      var sum = 0;
      for (var i = 0; i < data.length; i++) { var x = (data[i] - 128) / 128; sum += x * x; }
      var rms = Math.sqrt(sum / data.length);
      $('#meterBar').style.width = Math.min(100, Math.round(rms * 260)) + '%';
      rec.raf = requestAnimationFrame(tick);
    })();
  }
  function startRec() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { recMsg('Microfono non disponibile qui'); log('mic', 'getUserMedia assente'); return; }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      rec.stream = stream; rec.chunks = []; rec.on = true;
      var track = stream.getAudioTracks()[0];
      var set = track && track.getSettings ? track.getSettings() : {};
      log('mic', 'permesso ok, tracce=' + stream.getAudioTracks().length + ', campionamento=' + (set.sampleRate || '?') + ', eco=' + set.echoCancellation + ', rumore=' + set.noiseSuppression);
      var mime = pickMime();
      try { rec.mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
      catch (e) { recMsg('Registratore non avviabile: ' + e.name); log('mic', 'MediaRecorder errore ' + e.name); stopTracks(); return; }
      rec.mr.ondataavailable = function (e) { if (e.data && e.data.size) rec.chunks.push(e.data); };
      rec.mr.onstop = onRecStop;
      rec.mr.start();
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        rec.ctx = new AC();
        var src = rec.ctx.createMediaStreamSource(stream), an = rec.ctx.createAnalyser();
        an.fftSize = 1024; src.connect(an); meterLoop(an);
      }
      rec.t0 = Date.now();
      rec.timer = setInterval(function () {
        var s = Math.floor((Date.now() - rec.t0) / 1000);
        $('#recTime').textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
      }, 250);
      $('#recBtn').classList.add('on');
      $('#recResult').hidden = true;
      recMsg('');
    }).catch(function (e) {
      recMsg('Microfono bloccato: ' + e.name);
      log('mic', 'permesso negato o errore: ' + e.name + ' ' + (e.message || ''));
    });
  }
  function stopTracks() {
    if (rec.stream) rec.stream.getTracks().forEach(function (t) { t.stop(); });
    rec.stream = null;
  }
  function stopRec() {
    if (!rec.on) return;
    rec.on = false;
    cancelAnimationFrame(rec.raf);
    clearInterval(rec.timer);
    $('#recBtn').classList.remove('on');
    $('#meterBar').style.width = '0%';
    if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop();
    stopTracks();
    if (rec.ctx) { try { rec.ctx.close(); } catch (e) {} rec.ctx = null; }
  }
  function onRecStop() {
    var type = (rec.mr && rec.mr.mimeType) || 'audio/mp4';
    var blob = new Blob(rec.chunks, { type: type });
    var secs = ((Date.now() - rec.t0) / 1000).toFixed(1);
    var a = $('#recAudio');
    a.src = URL.createObjectURL(blob);
    $('#recResult').hidden = false;
    $('#recInfo').textContent = type + ' · ' + Math.round(blob.size / 1024) + ' KB · ' + secs + ' s';
    log('mic', 'registrazione finita: ' + type + ', ' + Math.round(blob.size / 1024) + ' KB, ' + secs + ' s');
    markDone(3);
  }
  $('#recBtn').addEventListener('click', function () { if (rec.on) stopRec(); else startRec(); });

  /* ---------- 4 · Schermo bloccato ---------- */
  var mode = 'audio';
  document.querySelectorAll('#lockMode button').forEach(function (b) {
    b.addEventListener('click', function () {
      mode = b.dataset.mode;
      document.querySelectorAll('#lockMode button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
    });
  });
  var lock = null;
  function lockMsg(m) { $('#lockStatus').textContent = m; }
  function maxGap(arr) {
    var g = 0;
    for (var i = 1; i < arr.length; i++) g = Math.max(g, arr[i] - arr[i - 1]);
    return g / 1000;
  }
  function startLock() {
    if (lock) return;
    lock = { t0: Date.now(), ticks: [], chunks: [], hiddenSince: 0, hiddenTotal: 0, hiddenCount: 0, mode: mode, finished: false, audio: null, mr: null, stream: null, iv: 0 };
    $('#lockResult').hidden = true;
    $('#lockProgress').hidden = false;
    $('#btnLock').hidden = true;
    $('#btnLockStop').hidden = false;
    $('#lockBar').style.width = '0%';
    lockMsg('In corso · blocca lo schermo ora');
    log('lock', 'avvio ' + LOCK_SECONDS + ' s, modalità=' + mode + ', home=' + isStandalone());

    if (mode !== 'miconly') {
      var a = new Audio(URL.createObjectURL(makeWav(LOCK_SECONDS, 8000, 5, 0.25)));
      lock.audio = a;
      ['play', 'pause', 'ended', 'stalled', 'waiting', 'error'].forEach(function (ev) {
        a.addEventListener(ev, function () { log('lock', 'audio ' + ev + ' a ' + a.currentTime.toFixed(1) + ' s'); });
      });
      a.addEventListener('ended', function () { finishLock('audio finito'); });
      a.play().catch(function (e) { log('lock', 'audio bloccato: ' + e.name); lockMsg('Audio bloccato: ' + e.name); });
    }

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: 'Prova schermo bloccato', artist: 'my.ai.language' });
      } catch (e) {}
    }

    if (mode !== 'audio' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        if (!lock || lock.finished) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        lock.stream = stream;
        try {
          var mime = pickMime();
          lock.mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
          lock.mr.ondataavailable = function () { if (lock) lock.chunks.push(Date.now()); };
          lock.mr.start(1000);
          log('lock', 'microfono attivo (' + (lock.mr.mimeType || 'tipo?') + ')');
        } catch (e) { log('lock', 'registratore errore ' + e.name); }
      }).catch(function (e) { log('lock', 'microfono errore ' + e.name); });
    }

    lock.iv = setInterval(function () {
      if (!lock) return;
      lock.ticks.push(Date.now());
      var el = (Date.now() - lock.t0) / 1000;
      var pos = lock.audio ? lock.audio.currentTime : el;
      $('#lockBar').style.width = Math.min(100, (pos / LOCK_SECONDS) * 100) + '%';
      lockMsg((lock.audio ? 'Audio ' + pos.toFixed(0) + ' s · ' : '') + 'orologio ' + el.toFixed(0) + ' s');
      if (el >= (lock.audio ? LOCK_SECONDS + 6 : LOCK_SECONDS)) finishLock('tempo scaduto');
    }, 1000);
  }
  document.addEventListener('visibilitychange', function () {
    var vis = document.visibilityState;
    if (lock && !lock.finished) {
      if (vis === 'hidden') { lock.hiddenSince = Date.now(); lock.hiddenCount++; }
      else if (lock.hiddenSince) { lock.hiddenTotal += Date.now() - lock.hiddenSince; lock.hiddenSince = 0; }
      log('lock', 'pagina ' + (vis === 'hidden' ? 'nascosta' : 'visibile') + ' · audio a ' + (lock.audio ? lock.audio.currentTime.toFixed(1) : '?') + ' s' + (lock.audio && lock.audio.paused ? ' (in pausa)' : ''));
      if (vis === 'visible' && (Date.now() - lock.t0) / 1000 >= LOCK_SECONDS + 6) finishLock('tempo scaduto');
    } else {
      log('pagina', vis === 'hidden' ? 'nascosta' : 'visibile');
    }
  });
  document.addEventListener('freeze', function () { log('pagina', 'freeze (sospesa dal sistema)'); });
  document.addEventListener('resume', function () { log('pagina', 'resume (ripresa)'); });
  window.addEventListener('pagehide', function () { log('pagina', 'pagehide'); });
  window.addEventListener('pageshow', function (e) { log('pagina', 'pageshow' + (e.persisted ? ' (dalla cache)' : '')); });

  function row(k, v, cls) {
    return '<span>' + k + '</span><b class="' + (cls || '') + '">' + v + '</b>';
  }
  function finishLock(reason) {
    if (!lock || lock.finished) return;
    var L = lock; L.finished = true;
    clearInterval(L.iv);
    if (L.hiddenSince) { L.hiddenTotal += Date.now() - L.hiddenSince; L.hiddenSince = 0; }
    var elapsed = (Date.now() - L.t0) / 1000;
    var played = L.audio ? L.audio.currentTime : 0;
    var target = Math.min(elapsed, LOCK_SECONDS);
    var audioOk = played >= target - 4;
    try { L.audio.pause(); } catch (e) {}
    if (L.mr && L.mr.state !== 'inactive') { try { L.mr.stop(); } catch (e) {} }
    if (L.stream) L.stream.getTracks().forEach(function (t) { t.stop(); });
    var tg = maxGap(L.ticks);
    var html = '<div class="kv">' +
      (L.audio ? row('Audio andato avanti', played.toFixed(0) + ' s su ' + target.toFixed(0) + ' s', audioOk ? 'ok' : 'no') : '') +
      row('Schermo nascosto', (L.hiddenTotal / 1000).toFixed(0) + ' s (' + L.hiddenCount + ' volte)') +
      row('Orologio, buco più lungo', tg.toFixed(1) + ' s', tg <= 3 ? 'ok' : 'no');
    var mg = 0, mc = 0;
    if (L.mode !== 'audio') {
      mc = L.chunks.length; mg = maxGap(L.chunks);
      var micOk = mc >= Math.floor(target) - 6 && mg <= 4;
      html += row('Microfono, pezzi ricevuti', String(mc), micOk ? 'ok' : 'no') + row('Microfono, buco più lungo', mg.toFixed(1) + ' s', mg <= 4 ? 'ok' : 'no');
    }
    html += '</div>';
    $('#lockResult').innerHTML = html;
    $('#lockResult').hidden = false;
    $('#lockProgress').hidden = true;
    $('#btnLock').hidden = false;
    $('#btnLockStop').hidden = true;
    lockMsg('Finito · ' + reason);
    log('lock', 'RISULTATO (' + reason + ') modalità=' + L.mode + ' · audio ' + (L.audio ? played.toFixed(0) + '/' + target.toFixed(0) + ' s' : 'assente')+ ' · nascosto ' + (L.hiddenTotal / 1000).toFixed(0) + ' s · buco orologio ' + tg.toFixed(1) + ' s' + (L.mode !== 'audio' ? ' · mic pezzi ' + mc + ', buco ' + mg.toFixed(1) + ' s' : ''));
    markDone(4);
    lock = null;
  }
  $('#btnLock').addEventListener('click', startLock);
  $('#btnLockStop').addEventListener('click', function () { finishLock('fermato a mano'); });

  /* ---------- 5 · Registro ---------- */
  function headerLine() {
    return 'my.ai.language prova v' + VERSION + ' · ' + new Date().toISOString() + ' · home=' + isStandalone() + ' · https=' + (location.protocol === 'https:') + ' · ' + navigator.userAgent;
  }
  $('#btnCopy').addEventListener('click', function () {
    var text = headerLine() + '\n' + entries.map(function (e) { return hms(e.t) + ' [' + e.k + '] ' + e.m; }).join('\n');
    var btn = $('#btnCopy');
    function ok() { btn.textContent = 'Copiato'; setTimeout(function () { btn.textContent = 'Copia'; }, 1600); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { btn.textContent = 'Non riuscito'; }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok).catch(fallback); else fallback();
  });
  $('#btnClear').addEventListener('click', function () { entries = []; store('mal_log', entries); renderLog(); });

  /* ---------- Avvio ---------- */
  function clock() { var d = new Date(); $('#clock').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  clock(); setInterval(clock, 20000);
  $('#ver').textContent = 'v' + VERSION;
  $('#installHint').hidden = isStandalone();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').then(function () {
      log('install', 'service worker registrato');
    }).catch(function (e) { log('install', 'service worker errore: ' + e.name); });
    navigator.serviceWorker.addEventListener('controllerchange', function () { log('install', 'service worker attivo'); });
  }

  log('avvio', 'aperta v' + VERSION + ' · home=' + isStandalone());
  go(current);
})();
