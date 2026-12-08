/* scrub.js: the page's animations follow the scrollbar.
   Sections with data-pin hold still while their animations play (see "pinning" below); elsewhere,
   every [data-scrub] element gets a progress from 0 (its centre near the bottom of the screen) to 1
   (its centre near the top), so an animation runs across the visual's whole pass through the middle and draws that moment; scrolling back up rewinds it. The hero's
   window rises to the middle of the screen and holds there while its three scenes (security,
   developer, guitarist) run;
   its first scene also plays by itself on load. "Reduce motion" shows each step finished. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // PACE: where an animation starts and ends, as the visual's centre moves up the screen (1 = bottom
  // edge, 0 = top). A wider gap is slower scrolling per step; one mouse-wheel click is about 100px.
  // Used only where a section can't hold still (see "pinning"). PC (1024px and wider) gets the wider range.
  var PC = matchMedia('(min-width: 1024px)');
  var START = 0.95, END = 0.1, PC_START = 1.25, PC_END = -0.25;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* progress of an element through the screen */
  function progress(el) {
    // data-pace="start end" on an element widens or narrows its own range
    var s0 = PC.matches ? PC_START : START, e0 = PC.matches ? PC_END : END;
    var pace = (el.getAttribute('data-pace') || '').split(' '), a = +pace[0] || s0, b = pace.length > 1 ? +pace[1] : e0;
    var r = el.getBoundingClientRect(), vh = innerHeight, mid = r.top + Math.min(r.height, vh) / 2;
    return clamp((vh * a - mid) / (vh * (a - b)), 0, 1);
  }

  /* ---------- typing: [data-cmd] lines type their .t part, [data-out] lines appear at once ---------- */
  function textNodes(el) {
    var out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) out.push({ n: w.currentNode, s: w.currentNode.nodeValue });
    return out;
  }
  function typer(root) {
    var segs = [], total = 0;
    root.querySelectorAll('[data-cmd], [data-out]').forEach(function (l) {
      var seg = { l: l };
      if (l.hasAttribute('data-cmd')) {
        var t = l.querySelector('.t') || l;
        seg.nodes = textNodes(t);
        seg.w = seg.nodes.reduce(function (a, x) { return a + x.s.length; }, 0);
      } else seg.w = 8;
      segs.push(seg); total += seg.w;
    });
    return function (p) {
      var n = p * total, cur = null;
      segs.forEach(function (s) {
        var k = clamp(n, 0, s.w); n -= s.w;
        var on = k > 0 || s === segs[0];
        s.l.classList.toggle('is-off', !on);
        if (s.nodes) {
          var left = Math.ceil(k);
          s.nodes.forEach(function (x) { var c = clamp(left, 0, x.s.length); x.n.nodeValue = x.s.slice(0, c); left -= c; });
          if (on && k < s.w) cur = s.l;
        }
      });
      segs.forEach(function (s) { s.l.classList.toggle('is-typing', s.l === cur); });
      root.classList.toggle('is-done', p >= 1);
    };
  }

  /* ---------- the hero: three scenes ---------- */
  var SHAPES = [ // strings low E to high e; -1 muted, 0 open, n fret
    { name: 'Dm', f: [-1, -1, 0, 2, 3, 1] },
    { name: 'G', f: [3, 2, 0, 0, 0, 3] },
    { name: 'C', f: [-1, 3, 2, 0, 1, 0] }
  ];
  function fretboard(host) {
    var W = 360, H = 150, x0 = 46, fw = 70, y0 = 22, sg = 21, ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'fb');
    var add = function (tag, a) { var e = document.createElementNS(ns, tag); for (var k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; };
    add('rect', { x: x0 - 4, y: y0 - 2, width: 4, height: sg * 5 + 4, class: 'fb__nut' });
    for (var f = 1; f <= 4; f++) add('line', { x1: x0 + f * fw, y1: y0, x2: x0 + f * fw, y2: y0 + sg * 5, class: 'fb__fret' });
    for (var s = 0; s < 6; s++) add('line', { x1: x0, y1: y0 + s * sg, x2: x0 + 4 * fw, y2: y0 + s * sg, class: 'fb__str', 'stroke-width': 0.8 + (s * 0.3) });
    [3].forEach(function (f) { add('circle', { cx: x0 + (f - 0.5) * fw, cy: y0 + sg * 2.5, r: 4, class: 'fb__inlay' }); });
    var marks = [];
    for (var i = 0; i < 6; i++) {
      var y = y0 + (5 - i) * sg; // high e on top
      marks.push({
        dot: add('circle', { cx: 0, cy: y, r: 8, class: 'fb__dot' }),
        open: add('circle', { cx: x0 - 20, cy: y, r: 5, class: 'fb__open' }),
        mute: add('text', { x: x0 - 20, y: y + 4, class: 'fb__mute', 'text-anchor': 'middle' })
      });
      marks[i].mute.textContent = '×';
    }
    host.appendChild(svg);
    var name = host.querySelector('[data-chord]');
    return function (q) {
      q = clamp(q * 1.15, 0, 1); // the last chord is whole a little before the pin lets go
      var c = Math.min(2, Math.floor(q * 3 * 0.9999)), local = clamp(q * 3 - c, 0, 1);
      var shape = SHAPES[c];
      if (name) name.textContent = shape.name;
      host.querySelectorAll('[data-prog] b').forEach(function (b, i) { b.classList.toggle('is-on', i === c); b.classList.toggle('is-past', i < c); });
      shape.f.forEach(function (fr, i) {
        var lit = local >= (i + 1) / 8.5; // string by string, low E first; the chord is whole by 70%
        var m = marks[i];
        m.dot.setAttribute('cx', fr > 0 ? x0 + (fr - 0.5) * fw : -20);
        m.dot.classList.toggle('is-on', lit && fr > 0);
        m.open.classList.toggle('is-on', lit && fr === 0);
        m.mute.classList.toggle('is-on', lit && fr < 0);
      });
    };
  }

  function hero(root) {
    var track = root.closest('.hero__track'), win = root.closest('.hero__window');
    var scenes = [].slice.call(root.querySelectorAll('[data-scene]'));
    var tabs = [].slice.call(root.querySelectorAll('[data-go]'));
    var draws = [typer(scenes[0]), typer(scenes[1]), fretboard(scenes[2])];
    var floor = reduce ? 1 / 3 : 0, t0 = null;
    // 0 when the window first holds in the middle of the screen, 1 when it lets go
    function range() { return Math.max(1, track.offsetHeight - win.offsetHeight); }
    function stuckAt() { return (innerHeight - win.offsetHeight) / 2; }
    function draw() {
      var p = Math.max(floor, clamp((stuckAt() - track.getBoundingClientRect().top) / range(), 0, 1));
      var s = Math.min(2, Math.floor(p * 3 * 0.9999)), q = clamp(p * 3 - s, 0, 1);
      if (reduce) q = 1;
      scenes.forEach(function (el, i) { el.classList.toggle('is-on', i === s); });
      tabs.forEach(function (b, i) {
        b.classList.toggle('is-on', i === s);
        b.setAttribute('aria-pressed', i === s ? 'true' : 'false');
        b.style.setProperty('--q', i < s ? 1 : i === s ? q : 0);
      });
      draws[s](q);
    }
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () {
        var top = track.getBoundingClientRect().top + scrollY - stuckAt();
        var to = top + (i === 0 ? 0 : ((i + 0.85) / 3) * range());
        scrollTo({ top: to, behavior: reduce ? 'auto' : 'smooth' });
      });
    });
    if (!reduce) {
      // the first scene plays by itself on load, so the first screen is never a still
      requestAnimationFrame(function step(t) {
        if (t0 == null) t0 = t;
        floor = clamp((t - t0) / 3200, 0, 1) / 3;
        draw();
        if (floor < 1 / 3) requestAnimationFrame(step);
      });
    }
    return draw;
  }

  /* ---------- The Setlist: a tour of screenshots, one every couple of wheel clicks ---------- */
  function tour(root) {
    var shots = [].slice.call(root.querySelectorAll('.tour__screen img'));
    var n = root.querySelector('[data-tour-n]'), cap = root.querySelector('[data-tour-cap]'), last = -1;
    return function (p) {
      // "reduce motion" rests on the song view, with every caption listed under it
      var k = reduce ? shots.length - 2 : Math.min(shots.length - 1, Math.floor(p * shots.length * 0.9999));
      if (k === last) return;
      last = k;
      shots.forEach(function (img, i) { img.classList.toggle('is-on', i === k); if (Math.abs(i - k) <= 1) img.loading = 'eager'; });
      n.textContent = (k + 1) + ' / ' + shots.length;
      cap.textContent = shots[k].getAttribute('data-cap');
    };
  }

  /* ---------- Chord Finder: the scale changes and the table refills ---------- */
  var NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var MODES = { Major: [0, 2, 4, 5, 7, 9, 11], Minor: [0, 2, 3, 5, 7, 8, 10] };
  function chordsOf(key, mode) {
    var k = NOTES.indexOf(key), set = MODES[mode].map(function (i) { return (k + i) % 12; });
    var has = function (r, i) { return set.indexOf((r + i) % 12) >= 0; };
    return set.map(function (r) {
      var n = NOTES[r], maj = has(r, 4) && has(r, 7), min = has(r, 3) && has(r, 7), dim = has(r, 3) && has(r, 6);
      return {
        note: n,
        triad: maj ? n : min ? n + 'm' : dim ? n + 'dim' : '---',
        sev: maj && has(r, 11) ? n + 'maj7' : min && has(r, 10) ? n + 'min7' : '---',
        sus2: has(r, 2) && has(r, 7) ? n + 'sus2' : '---',
        sus4: has(r, 5) && has(r, 7) ? n + 'sus4' : '---'
      };
    });
  }
  function chordFinder(root) {
    var KEYS = [['C', 'Major'], ['G', 'Major'], ['A', 'Minor']];
    var tables = KEYS.map(function (k) { return chordsOf(k[0], k[1]); });
    var key = root.querySelector('[data-cf-key]'), mode = root.querySelector('[data-cf-mode]'), label = root.querySelector('[data-cf-for]');
    var rows = ['note', 'triad', 'sev', 'sus2', 'sus4'].map(function (f) {
      return { f: f, cells: [].slice.call(root.querySelectorAll('[data-cf-row="' + f + '"] td')) };
    });
    var last = -1;
    return function (p) {
      var k = Math.min(2, Math.floor(p * 3 * 0.9999));
      var filled = p > 0 ? 7 : 0;
      if (k !== last || root.dataset.filled !== String(filled)) {
        root.dataset.filled = String(filled);
        key.textContent = KEYS[k][0]; mode.textContent = KEYS[k][1];
        label.textContent = 'Chords for ' + KEYS[k][0] + ' ' + KEYS[k][1];
        root.classList.remove('is-flash'); void root.offsetWidth; if (!reduce) root.classList.add('is-flash');
        last = k;
      } else return;
      rows.forEach(function (row) {
        row.cells.forEach(function (td, i) {
          var on = i < filled;
          td.textContent = on ? tables[k][i][row.f] : '';
          td.style.setProperty('--i', i);
        });
      });
    };
  }

  /* ---------- the paper: a scan line runs down the page and flags each forged part ---------- */
  function forgery(root) {
    var page = root.querySelector('.forge__page'), flags = [].slice.call(root.querySelectorAll('.fg'));
    var count = root.querySelector('[data-forge-count]'), status = root.querySelector('[data-forge-status]');
    return function (p) {
      // the scan line reaches each forged part at an even share of the scroll, however close
      // together they sit on the page, so every flag gets its own couple of wheel clicks
      var h = page.clientHeight, n = 0;
      var stops = [0].concat(flags.map(function (f) { return f.offsetTop + f.offsetHeight / 2; }), [h]);
      var seg = p * (stops.length - 1), k = Math.min(Math.floor(seg), stops.length - 2);
      var y = stops[k] + (stops[k + 1] - stops[k]) * (seg - k);
      page.style.setProperty('--scan', clamp(y, 0, h) + 'px');
      flags.forEach(function (f) {
        var mid = f.offsetTop + f.offsetHeight / 2;
        var on = y >= mid; f.classList.toggle('is-flag', on); if (on) n++;
        var li = root.querySelector('[data-for="' + f.getAttribute('data-n') + '"]'); if (li) li.classList.toggle('is-on', on);
      });
      count.textContent = n + ' of ' + flags.length + ' flagged';
      var done = n === flags.length;
      root.classList.toggle('is-scanning', p > 0 && !done);
      status.textContent = done ? 'Scan complete' : p > 0 ? 'Scanning document' : 'Ready to scan';
    };
  }

  /* ---------- lists that tick in, and the reel checklist ---------- */
  function rowsIn(root) {
    // two at a time, so each step gets a couple of wheel clicks
    var items = [].slice.call(root.children), steps = Math.ceil(items.length / 2);
    return function (p) {
      var shown = clamp(Math.floor(p * (steps + 1)), 0, steps) * 2;
      items.forEach(function (li, i) { li.classList.toggle('is-off', i >= shown); });
    };
  }
  function checks(root) {
    var items = [].slice.call(root.querySelectorAll('.ui-check')), count = root.querySelector('[data-checks-count]'), bar = root.querySelector('[data-checks-bar]');
    return function (p) {
      var n = clamp(Math.floor(p * (items.length / 2 + 1)) * 2, 0, items.length);
      items.forEach(function (li, i) { li.classList.toggle('is-done', i < n); });
      if (count) count.textContent = n + ' of ' + items.length;
      if (bar) bar.style.setProperty('--k', n / items.length);
    };
  }

  /* ---------- letters: the statement's letters fly in from fixed scattered places, first letters first ---------- */
  function letters(type) {
    var sec = type.closest('section') || type.parentNode, text = type.textContent;
    type.setAttribute('aria-label', text);
    type.textContent = '';
    var chars = [];
    text.split(' ').forEach(function (word, w) {
      if (w) type.appendChild(document.createTextNode(' '));
      var ws = document.createElement('span'); ws.className = 'mo-w'; ws.setAttribute('aria-hidden', 'true');
      word.split('').forEach(function (ch) { var c = document.createElement('span'); c.className = 'mo-i'; c.textContent = ch; ws.appendChild(c); chars.push(c); });
      type.appendChild(ws);
    });
    sec.classList.add('mo-la', 'is-live');
    // a small seeded generator: the line scatters the same way every time
    var a = 0x9e3779b1;
    function rnd() { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    var n = chars.length, seeds = chars.map(function (_, i) {
      return { x: (rnd() * 2 - 1) * 1.5, y: (0.5 + rnd() * 1.3) * (rnd() < 0.55 ? 1 : -1), r: (rnd() * 2 - 1) * 46, at: (i / Math.max(1, n - 1)) * 0.5 };
    });
    return function (p) {
      chars.forEach(function (c, i) {
        var k = seeds[i], e = 1 - Math.pow(1 - clamp((p - k.at * 0.9) / 0.55, 0, 1), 5), u = 1 - e;
        c.style.transform = u < 0.002 ? '' : 'translate(' + (k.x * u).toFixed(3) + 'em,' + (k.y * u).toFixed(3) + 'em) rotate(' + (k.r * u).toFixed(2) + 'deg)';
        c.style.opacity = u < 0.002 ? '' : (0.08 + 0.92 * e).toFixed(3);
      });
    };
  }

  /* ---------- pinning: a section with data-pin="N" holds still for N px of scrolling while its
     animations play. The whole section's content holds in the middle of the screen when it fits; if
     not, the first data-pin-el (a list of selectors) that fits holds instead, and the text around it
     scrolls by. A frame marked data-pin-fit=".inner" may shrink to the screen's height, as long as
     .inner still fits inside it (add data-pin-fit-top when .inner hangs from the frame's top). If nothing fits (a very short screen) the animations play as the
     section passes. ---------- */
  var PINS = [].slice.call(document.querySelectorAll('[data-pin]')).map(function (sec) {
    return { sec: sec, len: +sec.getAttribute('data-pin') || 800, el: null,
      cands: (sec.getAttribute('data-pin-el') || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean) };
  });
  function navH() { var n = document.querySelector('.nav'); return n && getComputedStyle(n).position === 'fixed' ? n.getBoundingClientRect().height : 0; }
  function unpin(u) {
    if (!u.el) return;
    var el = u.el;
    if (u.track) { u.track.parentNode.insertBefore(el, u.track); u.track.remove(); u.moved.forEach(function (c) { el.classList.add(c); }); }
    else u.spacer.remove();
    el.style.position = el.style.top = el.style.height = el.style.flex = el.style.zIndex = '';
    u.sec.style.minHeight = '';
    u.el = u.track = u.spacer = null;
  }
  function pin(u) {
    var top = navH(), room = innerHeight - top - 24;
    var list = [u.sec.querySelector(':scope > .wrap')].concat(u.cands.map(function (q) { return u.sec.querySelector(q); }));
    var el = null;
    for (var i = 0; i < list.length && !el; i++) {
      var c = list[i]; if (!c || !c.offsetHeight) continue;
      var fit = c.getAttribute('data-pin-fit'), inner = fit && c.querySelector(fit);
      // data-pin-fit-top: the inner part hangs from the frame's top (it isn't centred), so what has to
      // fit is the distance from the frame's top to the inner part's bottom
      var need = !inner ? c.offsetHeight : c.hasAttribute('data-pin-fit-top')
        ? inner.getBoundingClientRect().bottom - c.getBoundingClientRect().top + 32 : inner.offsetHeight + 48;
      if (need <= room) el = c;
    }
    if (!el) return;
    var h = Math.min(el.offsetHeight, room), sp = document.createElement('div');
    sp.className = 'pin-spacer'; sp.setAttribute('aria-hidden', 'true'); sp.style.height = u.len + 'px';
    u.moved = [];
    if (el.parentNode === u.sec) { el.after(sp); u.sec.style.minHeight = '0'; u.track = null; }
    else {
      // the held part gets its own box (taking over its grid place), so it only holds against itself
      var tr = document.createElement('div'); tr.className = 'pin-track';
      u.moved = [].filter.call(el.classList, function (c) { return /^(span|start)-/.test(c); });
      u.moved.forEach(function (c) { el.classList.remove(c); tr.classList.add(c); });
      el.before(tr); tr.appendChild(el); tr.appendChild(sp); u.track = tr;
    }
    u.h = h; u.top = Math.round(top + (innerHeight - top - h) / 2);
    el.style.height = h + 'px'; el.style.flex = 'none'; el.style.position = 'sticky'; el.style.top = u.top + 'px'; el.style.zIndex = '1';
    u.el = el; u.spacer = sp;
  }
  // 0 when the held part reaches its place in the middle, 1 after len px more scrolling
  function pinP(u) { return clamp((u.top + u.h - u.spacer.getBoundingClientRect().top) / u.len, 0, 1); }
  function layout() {
    PINS.forEach(unpin);
    if (!reduce) PINS.forEach(pin);
    items.forEach(function (it) {
      it.unit = null;
      PINS.forEach(function (u) { if (u.el && u.el.contains(it.el)) it.unit = u; });
      it.p = -1;
    });
  }

  /* ---------- wiring ---------- */
  var KINDS = { tour: tour, chords: chordFinder, forgery: forgery, type: typer, rows: rowsIn, checks: checks, letters: letters };
  var heroDraw = null, items = [];
  document.querySelectorAll('[data-scrub]').forEach(function (el) {
    var kind = el.getAttribute('data-scrub');
    if (kind === 'hero') { heroDraw = hero(el); return; }
    if (KINDS[kind]) items.push({ el: el, draw: KINDS[kind](el), p: -1 });
  });
  var queued = false;
  function frame() {
    queued = false;
    if (heroDraw) heroDraw();
    items.forEach(function (it) {
      var p = reduce ? 1 : it.unit ? pinP(it.unit) : progress(it.el);
      if (Math.abs(p - it.p) > 0.001) { it.p = p; it.draw(p); }
    });
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', queue, { passive: true });
  // re-measure when the width changes or the height changes a lot (not for a phone's address bar)
  var lastW = innerWidth, lastH = innerHeight, rt;
  addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (innerWidth !== lastW || Math.abs(innerHeight - lastH) > 150) { lastW = innerWidth; lastH = innerHeight; layout(); }
      items.forEach(function (it) { it.p = -1; }); queue();
    }, 150);
  });
  document.documentElement.classList.add('scrub-ready');
  layout();
  frame();
  // fonts and the photo change heights once they load
  addEventListener('load', function () { layout(); queue(); });
})();
