(function () {
  // Language suggestion on the Thai homepage (/). No redirect: a dismissible link to the visitor's language.
  if (document.documentElement.lang === 'th' && location.pathname === '/') {
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    var code = nav.toLowerCase().slice(0, 2), seen = false;
    try { seen = localStorage.getItem('langHint') === '1'; } catch (e) {}
    var T = {
      en: ['This page is in Thai.', 'View in English'],
      zh: ['此页面为泰语。', '查看中文版'],
      ja: ['このページはタイ語です。', '日本語で見る'],
      ru: ['Эта страница на тайском.', 'Открыть на русском']
    };
    if (code !== 'th' && !seen) {
      var lng = T[code] ? code : 'en', bar = document.createElement('div'), a = document.createElement('a'), x = document.createElement('button');
      bar.className = 'lang-hint'; bar.setAttribute('role', 'note'); bar.lang = lng;
      bar.appendChild(document.createTextNode(T[lng][0] + ' '));
      a.href = '/' + lng + '/'; a.hreflang = lng; a.textContent = T[lng][1] + ' →';
      x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.textContent = '×';
      x.onclick = function () { bar.remove(); try { localStorage.setItem('langHint', '1'); } catch (e) {} };
      bar.appendChild(a); bar.appendChild(x);
      document.body.insertBefore(bar, document.body.firstChild);
    }
  }
  // Slider
  document.querySelectorAll('[data-slider]').forEach(function (s) {
    var imgs = s.querySelectorAll('img'), dots = s.querySelectorAll('.sdots button'), cnt = s.querySelector('.scount'), i = 0, x0 = null;
    function go(n) {
      i = (n + imgs.length) % imgs.length;
      imgs.forEach(function (im, k) { im.classList.toggle('on', k === i); if (k === i && im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; } });
      dots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      if (cnt) cnt.textContent = (i + 1) + ' / ' + imgs.length;
    }
    var p = s.querySelector('.prev'), n = s.querySelector('.next');
    if (p) p.onclick = function () { go(i - 1); };
    if (n) n.onclick = function () { go(i + 1); };
    dots.forEach(function (d, k) { d.onclick = function () { go(k); }; });
    s.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    s.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); x0 = null; });
    s.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });
    var all = s.querySelector('.see-all');
    if (all && window.HTMLDialogElement) viewer(all, imgs, p, n);
  });
  // All photos of a place, full screen. Opens from the button or, on wide screens, from a photo.
  function viewer(all, imgs, prev, next) {
    var d, pic, cap, k = 0, x0 = null;
    function show(n) {
      k = (n + imgs.length) % imgs.length;
      var im = imgs[k], set = im.getAttribute('srcset');
      pic.src = im.dataset.src || (set ? set.split(', ').pop().split(' ')[0] : im.src);
      pic.alt = im.alt; pic.referrerPolicy = im.referrerPolicy;
      cap.textContent = (k + 1) + ' / ' + imgs.length + (im.dataset.cap ? ' · ' + im.dataset.cap : '');
    }
    function open(n) {
      if (!d) {
        d = document.createElement('dialog'); d.className = 'viewer'; d.setAttribute('aria-label', all.textContent);
        pic = document.createElement('img'); cap = document.createElement('p'); cap.setAttribute('aria-live', 'polite');
        var x = document.createElement('button'), a = prev.cloneNode(true), b = next.cloneNode(true);
        x.type = 'button'; x.className = 'see-all'; x.textContent = all.dataset.close;
        x.onclick = function () { d.close(); };
        a.onclick = function () { show(k - 1); }; b.onclick = function () { show(k + 1); };
        [x, pic, a, b, cap].forEach(function (el) { d.appendChild(el); });
        d.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') show(k + 1); if (e.key === 'ArrowLeft') show(k - 1); });
        d.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
        d.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(k + (dx < 0 ? 1 : -1)); x0 = null; });
        document.body.appendChild(d);
      }
      show(n); d.showModal();
    }
    all.hidden = false;
    all.onclick = function () { open(0); };
    imgs.forEach(function (im, n) { im.addEventListener('click', function () { if (matchMedia('(min-width:761px)').matches) open(n); }); });
  }
  var smooth = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  // Current section: bring it into view when the menu scrolls sideways on phones
  var now = document.querySelector('.links [aria-current]');
  if (now) now.parentNode.scrollLeft = now.offsetLeft - now.parentNode.offsetLeft - 24;
  // Category filter. data-cat may hold several words ("old mid fam"). A page may have two filter rows that work
  // together: a card must then match the pressed button in each row, and the counts follow the other row's choice.
  var cards = document.querySelectorAll('[data-cat]'), chips = document.querySelectorAll('[data-filter]'), rows = [];
  chips.forEach(function (b) { if (rows.indexOf(b.parentNode) < 0) rows.push(b.parentNode); });
  var has = function (c, f) { return f === 'all' || c.dataset.cat.split(' ').indexOf(f) > -1; };
  // Does the card match every row's pressed button? In row `r`, use filter `f` instead.
  var fits = function (c, r, f) {
    return rows.every(function (row) {
      if (row === r) return has(c, f);
      var on = row.querySelector('[aria-pressed=true]');
      return !on || has(c, on.dataset.filter);
    });
  };
  chips.forEach(function (b) {
    b.onclick = function () {
      var shown = 0, e = document.getElementById('empty'), t = document.getElementById('places');
      b.parentNode.querySelectorAll('[data-filter]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      cards.forEach(function (c) { c.hidden = !fits(c); if (!c.hidden) shown++; });
      if (e) e.hidden = shown > 0;
      if (rows.length > 1) {
        chips.forEach(function (x) {
          var n = 0;
          cards.forEach(function (c) { if (fits(c, x.parentNode, x.dataset.filter)) n++; });
          x.textContent = x.textContent.replace(/\d+$/, n);
          x.hidden = !n && x.getAttribute('aria-pressed') !== 'true';
        });
        cards.forEach(function (c) { c.parentNode.hidden = !c.parentNode.querySelector('[data-cat]:not([hidden])'); });
      }
      if (t) t.scrollIntoView({ behavior: smooth });
    };
  });
  // Search on home: covers every page that has a card on this page or on a section index page.
  // The index pages are fetched on first use, so there is no separate search index to keep up to date.
  var form = document.getElementById('searchform'), q = document.getElementById('q');
  if (form && q) {
    var HUBS = ['guides/', 'chiang-mai/places/', 'chiang-mai/food/', 'chiang-mai/festivals/', 'chiang-mai/day-trips/', 'chiang-mai/areas/', 'chiang-mai/itineraries/', 'chiang-mai/plan/'];
    var items = {}, loading = null, box = document.createElement('div'), emptyEl = document.getElementById('empty');
    box.className = 'results'; box.hidden = true; box.setAttribute('aria-live', 'polite');
    form.parentNode.insertBefore(box, form.nextSibling);
    var collect = function (doc) {
      doc.querySelectorAll('a.card, a[data-card]').forEach(function (c) {
        var href = c.getAttribute('href'), t = c.querySelector('.card-title') || c, d = c.querySelector('.card-text');
        if (!t || !href || href.charAt(0) !== '/') return;
        var it = items[href] || (items[href] = { href: href, title: t.textContent.trim(), text: d ? d.textContent.trim() : '', hay: '' });
        it.hay += ' ' + c.textContent.toLowerCase();
      });
    };
    collect(document);
    var load = function () {
      return loading || (loading = Promise.all(HUBS.map(function (h) {
        return fetch(location.pathname + h).then(function (r) { return r.ok ? r.text() : ''; })
          .then(function (html) { collect(new DOMParser().parseFromString(html, 'text/html')); }).catch(function () {});
      })));
    };
    var render = function (done) {
      var words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      box.textContent = '';
      if (!words.length) { box.hidden = true; return; }
      var hits = Object.keys(items).map(function (k) { return items[k]; }).filter(function (it) {
        return words.every(function (w) { return it.hay.indexOf(w) > -1; });
      });
      // Pages with the words in the title come first.
      var inTitle = function (it) { var t = it.title.toLowerCase(); return words.every(function (w) { return t.indexOf(w) > -1; }) ? 0 : 1; };
      hits.sort(function (a, b) { return inTitle(a) - inTitle(b); });
      if (!hits.length) {
        if (done && emptyEl) { var p = document.createElement('p'); p.textContent = emptyEl.textContent; box.appendChild(p); }
        box.hidden = !box.firstChild; return;
      }
      var ul = document.createElement('ul');
      hits.slice(0, 12).forEach(function (it) {
        var li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('small');
        a.href = it.href; b.textContent = it.title; s.textContent = it.text; a.appendChild(b); a.appendChild(s); li.appendChild(a); ul.appendChild(li);
      });
      box.appendChild(ul); box.hidden = false;
    };
    var search = function () { render(false); return load().then(function () { render(true); }); };
    q.onfocus = load;
    q.oninput = search;
    form.onsubmit = function (e) { e.preventDefault(); search().then(function () { var a = box.querySelector('a'); if (a) a.focus(); }); };
    form.parentNode.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) { box.hidden = true; q.focus(); } });
  }
  // Route tabs
  document.querySelectorAll('[data-tab]').forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll('[data-tab]').forEach(function (x) { x.setAttribute('aria-selected', x === b); });
      document.querySelectorAll('[data-route]').forEach(function (r) { r.hidden = r.dataset.route !== b.dataset.tab; });
    };
  });
  // Map of Chiang Mai (/map/). Pins, texts and links are in #map-data, built by scripts/map-data.mjs.
  var md = document.getElementById('map-data'), el = document.getElementById('map'), L = window.L;
  if (!md || !el || !L) return;
  var D = JSON.parse(md.textContent), CITY = [[18.735, 98.915], [18.815, 99.010]], TOP = 18, NEAR = 44;
  var chips = Array.prototype.slice.call(document.querySelectorAll('[data-mapcat]')), msg = document.getElementById('map-msg'), wide = document.getElementById('map-wide');
  var card = document.getElementById('mcard'), failed = msg.textContent, tiles = false, broken = false, on = {}, icons = {}, chosen = null, out = false, extra = null, shown = [];
  var map = L.map(el, { scrollWheelZoom: false, maxZoom: TOP }), layer = L.layerGroup().addTo(map);
  // Zoom buttons and the province button: over the map on wide screens, a bar under it on phones so they never cover a pin.
  document.getElementById('map-bar').prepend(map.zoomControl.getContainer());
  function cats() { return Object.keys(on).filter(function (c) { return on[c]; }); }
  function note() {
    var t = !cats().length ? D.ui.none : broken && !tiles ? failed : '';
    msg.hidden = !t; if (msg.textContent !== t) msg.textContent = t;
  }
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: TOP, attribution: '© OpenStreetMap' })
    .on('tileload', function () { tiles = true; note(); }).on('tileerror', function () { broken = true; note(); }).addTo(map);

  // Coming back from a place page: the same categories and the same view as before.
  function saved() {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (!nav || (nav.type !== 'back_forward' && nav.type !== 'reload')) return null;
    try { return JSON.parse(sessionStorage.getItem('map')); } catch (e) { return null; }
  }
  function save() {
    var c = map.getCenter();
    try { sessionStorage.setItem('map', JSON.stringify({ cats: cats(), at: [c.lat, c.lng], zoom: map.getZoom(), out: out })); } catch (e) { /* storage off: the map starts afresh */ }
  }

  // Pins are built as DOM nodes, coloured by class, so the CSP can omit 'unsafe-inline'.
  function pin(cat, letter) {
    var w = document.createElement('div'), d = document.createElement('div'), t = document.createElement('div');
    d.className = 'pin-drop'; t.className = 'pin-label';
    if (letter) t.textContent = letter; else t.appendChild(icons[cat].cloneNode(true));
    w.appendChild(d); w.appendChild(t);
    return L.divIcon({ className: 'pin pin-' + (cat || 'point'), iconSize: [44, 44], iconAnchor: [22, 40], popupAnchor: [0, -36], html: w });
  }
  // Leaflet makes a marker focusable but does not answer Enter or Space.
  function label(m, text) {
    var e = m.getElement(); e.setAttribute('aria-label', text);
    e.addEventListener('keydown', function (k) { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); m.fire('click'); } });
    return m;
  }

  // Join pins that would sit closer than a fingertip, nearest pair first, until none do.
  function groups(list, zoom) {
    var g = list.map(function (p) { var q = map.project(p.ll, zoom); return { x: q.x, y: q.y, pins: [p] }; });
    for (;;) {
      var best = NEAR, a = -1, b = -1;
      for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
        var r = Math.sqrt(Math.pow(g[i].x - g[j].x, 2) + Math.pow(g[i].y - g[j].y, 2));
        if (r < best) { best = r; a = i; b = j; }
      }
      if (a < 0) return g;
      var A = g[a], B = g[b], n = A.pins.length, m = B.pins.length;
      g.splice(b, 1); g[a] = { x: (A.x * n + B.x * m) / (n + m), y: (A.y * n + B.y * m) / (n + m), pins: A.pins.concat(B.pins) };
    }
  }
  function place(p, at) {
    var m = L.marker(at || p.ll, { icon: pin(p.cat), riseOnHover: true, zIndexOffset: p === chosen ? 1000 : 0 }).addTo(layer);
    if (window.matchMedia('(hover: hover)').matches) m.bindTooltip(p.name, { direction: 'top', offset: [0, -36] });
    label(m, p.name + ', ' + D.cats[p.cat]).on('click', function () { show(p); });
    if (p === chosen) m.getElement().classList.add('on');
    shown.push({ pin: p, mark: m });
  }
  function draw() {
    var zoom = map.getZoom(), alone = [chosen, extra && extra.goal].filter(function (p, i, a) { return p && a.indexOf(p) === i; });
    layer.clearLayers(); shown = [];
    alone.forEach(function (p) { place(p); });
    groups(D.pins.filter(function (p) { return on[p.cat] && alone.indexOf(p) < 0; }), zoom).forEach(function (g) {
      var n = g.pins.length;
      if (n === 1) return place(g.pins[0]);
      var at = map.unproject([g.x, g.y], zoom);
      if (zoom >= TOP) {
        // Cannot zoom further: spread them on a ring around the spot.
        var r = Math.max(26, NEAR * n / 6);
        return g.pins.forEach(function (p, i) {
          var to = map.unproject([g.x + r * Math.cos(2 * Math.PI * i / n), g.y + r * Math.sin(2 * Math.PI * i / n)], zoom);
          L.polyline([at, to], { color: '#1f2a22', weight: 1, interactive: false }).addTo(layer); place(p, to);
        });
      }
      var c = document.createElement('div'); c.textContent = n;
      var m = L.marker(at, { icon: L.divIcon({ className: 'pins', iconSize: [44, 44], html: c }) }).addTo(layer);
      label(m, D.ui.many.replace('{n}', n)).on('click', function () {
        var b = L.latLngBounds(g.pins.map(function (p) { return p.ll; }));
        map.setView(b.getCenter(), Math.min(TOP, Math.max(zoom + 1, map.getBoundsZoom(b, false, [50, 50]))));
        el.focus({ preventScroll: true });
      });
    });
  }

  function hide(back) {
    var was = chosen; if (!was) return;
    chosen = null; card.hidden = true; draw();
    if (back) { var s = shown.filter(function (x) { return x.pin === was; })[0]; (s ? s.mark.getElement() : el).focus({ preventScroll: true }); }
  }
  function show(p) {
    var img = card.querySelector('img'), links = card.querySelectorAll('a');
    chosen = p; img.src = p.img; card.querySelector('.mcat').textContent = [D.cats[p.cat], p.note].filter(Boolean).join(' · ');
    card.querySelector('b').textContent = p.name; card.querySelector('.card-text').textContent = p.text;
    links[0].href = p.url; links[1].href = p.go; card.hidden = false; draw(); card.focus({ preventScroll: true });
    // Move the map only as far as needed for the pin to clear the card and the edges.
    var box = el.getBoundingClientRect(), c = card.getBoundingClientRect(), q = map.latLngToContainerPoint(p.ll), low = c.width > box.width * .6;
    var right = low ? box.width - 30 : c.left - box.left - 34, bottom = low ? c.top - box.top - 14 : box.height - 14, dx = 0, dy = 0;
    if (q.x > right && (low || q.y < c.bottom - box.top + 60)) dx = q.x - right; else if (q.x < 30) dx = q.x - 30;
    if (q.y > bottom) dy = q.y - bottom; else if (q.y < 60) dy = q.y - 60;
    [map.zoomControl.getContainer(), wide].forEach(function (e) {
      var o = e.getBoundingClientRect(), x = q.x - dx + box.left, y = q.y - dy + box.top;
      if (x - 24 < o.right && x + 24 > o.left && y - 42 < o.bottom && y > o.top) dx -= o.right + 26 - x;
    });
    if (dx || dy) map.panBy([dx, dy]);
  }
  card.querySelector('.x').onclick = function () { hide(true); };
  card.parentNode.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(true); });

  function view(far) {
    out = far; wide.textContent = far ? D.ui.city : D.ui.all;
  }
  wide.onclick = function () {
    var far = !out, list = D.pins.filter(function (p) { return on[p.cat]; });
    clear(); hide();
    map.fitBounds(far && list.length ? L.latLngBounds(list.map(function (p) { return p.ll; })) : CITY, far ? { padding: [30, 44] } : {});
    view(far);
  };
  wide.hidden = false;

  // "Show on map" on the cards about getting to Mae Hia: that start point, the line and the area.
  function clear() { if (extra) { extra.layer.remove(); extra = null; } }
  document.querySelectorAll('[data-focus]').forEach(function (btn) {
    btn.onclick = function () {
      var i = +btn.dataset.focus, l = D.landmarks[i], goal = D.pins.filter(function (p) { return p.url === D.center; })[0], g = L.layerGroup(), info = document.createElement('div'), b = document.createElement('b');
      clear(); hide(); extra = { layer: g, goal: goal };
      L.polygon(D.area, { color: '#2f8f57', weight: 2, dashArray: '6 6', fillColor: '#6cc08a', fillOpacity: .12 }).bindTooltip(D.areaLabel, { sticky: true }).addTo(g);
      L.polyline([l.ll, goal.ll], { color: '#1d5a35', weight: 3, dashArray: '2 8' }).addTo(g);
      b.textContent = l.name; info.appendChild(b); l.info.forEach(function (t) { info.appendChild(document.createElement('br')); info.appendChild(document.createTextNode(t)); });
      g.addTo(map); label(L.marker(l.ll, { icon: pin('', String.fromCharCode(65 + i)), zIndexOffset: 900 }).bindPopup(info).addTo(g), l.name);
      map.fitBounds([l.ll, goal.ll], { padding: [60, 60] }); view(false); draw();
      el.scrollIntoView({ behavior: smooth, block: 'center' });
    };
  });

  var before = saved();
  chips.forEach(function (b) {
    var c = b.dataset.mapcat; icons[c] = b.querySelector('svg');
    on[c] = before ? before.cats.indexOf(c) >= 0 : b.getAttribute('aria-pressed') === 'true'; b.setAttribute('aria-pressed', on[c]);
    b.onclick = function () {
      on[c] = !on[c]; b.setAttribute('aria-pressed', on[c]);
      if (chosen && !on[chosen.cat]) hide(); else draw();
      note(); save();
    };
  });
  if (before) { map.setView(before.at, before.zoom); view(before.out); } else map.fitBounds(CITY);
  map.on('zoomend', draw).on('moveend', save); note(); draw();
})();

// Hotel pages: show the hotel's Google Maps photo in the banner. The page's own picture stays until
// the photo has loaded, and for good when there is none (see src/hotel-photo.js).
(function () {
  var slug = (location.pathname.match(/\/chiang-mai\/stay\/([^/]+)\/$/) || [])[1], fig = document.querySelector('.hero-pic');
  if (!slug || !fig) return;
  var a = function (href, text) {
    var el = document.createElement('a'); el.href = href; el.target = '_blank'; el.rel = 'noopener'; el.textContent = text; el.translate = false;
    return el;
  };
  var width = Math.round(fig.offsetWidth * Math.min(window.devicePixelRatio || 1, 2));
  fetch('/hotel-photo/?h=' + slug + '&w=' + width).then(function (r) { return r.status === 200 ? r.json() : null; }).then(function (p) {
    if (!p) return;
    var img = new Image(), cap = document.createElement('figcaption');
    img.referrerPolicy = 'no-referrer'; img.alt = document.querySelector('h1').textContent; img.className = 'on';
    cap.className = 'g-credit';
    if (p.by) {
      var by = a(p.by.link, p.by.name);
      if (p.by.face) { var face = new Image(20, 20); face.referrerPolicy = 'no-referrer'; face.alt = ''; face.src = p.by.face; by.prepend(face); }
      cap.append(by);
    }
    cap.append(a(p.link, 'Google Maps'));
    img.onload = function () { fig.replaceChildren(img, cap); };
    img.src = p.src;
  }).catch(function () {});
})();
