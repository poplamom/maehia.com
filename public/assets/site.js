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
  // Big map
  var md = document.getElementById('map-data'), D = window.MAP_DATA || (md && JSON.parse(md.textContent)), el = document.getElementById('map');
  if (!D || !el || !window.L) return;
  var L = window.L, map = L.map(el, { scrollWheelZoom: false }).setView([18.775, 98.96], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
  L.polygon(D.area, { color: '#2f8f57', weight: 2, dashArray: '6 6', fillColor: '#6cc08a', fillOpacity: .12 }).bindTooltip(D.areaLabel, { sticky: true }).addTo(map);
  // Built as DOM nodes (no style="" in HTML) so the CSP can omit 'unsafe-inline'; the colour is set through CSSOM.
  function pin(bg, txt) {
    var w = document.createElement('div'), d = document.createElement('div'), t = document.createElement('div');
    d.className = 'pin-drop'; d.style.background = bg; t.className = 'pin-label'; t.textContent = txt;
    w.appendChild(d); w.appendChild(t);
    return L.divIcon({ className: '', iconSize: [30, 38], iconAnchor: [15, 36], popupAnchor: [0, -32], html: w });
  }
  var layer = L.layerGroup().addTo(map), card = document.getElementById('mcard'), route = null, marks = {};
  function show(p) {
    card.querySelector('.mimg img').src = p.img; card.querySelector('.mimg img').alt = p.name;
    card.querySelector('.tag').textContent = p.cat; card.querySelector('b').textContent = p.name;
    card.querySelector('.card-text').textContent = p.short; card.querySelector('a').href = p.url;
    card.querySelector('[data-zoom]').onclick = function () { map.setView(p.ll, 16); };
    card.classList.add('on');
    Object.keys(marks).forEach(function (k) { marks[k].setIcon(pin(k === p.id ? '#154026' : '#2f8f57', '•')); });
  }
  card.querySelector('.x').onclick = function () { card.classList.remove('on'); };
  function draw(cat) {
    layer.clearLayers(); marks = {}; var b = [];
    if (cat === 'all' || cat === 'lm') D.landmarks.forEach(function (l, i) {
      L.marker(l.ll, { icon: pin('#1f2a22', String.fromCharCode(65 + i)) }).bindTooltip(l.name, { direction: 'top', offset: [0, -30] }).bindPopup('<b>' + l.name + '</b><br>' + l.info).addTo(layer); b.push(l.ll);
    });
    D.places.forEach(function (p) {
      // A place shows under its main category and under any extra ones listed in p.also.
      if (cat !== 'all' && p.catId !== cat && (p.also || []).indexOf(cat) < 0) return;
      var m = L.marker(p.ll, { icon: pin('#2f8f57', '•'), riseOnHover: true }).addTo(layer);
      m.on('mouseover', function () { show(p); }); m.on('click', function () { show(p); }); marks[p.id] = m; b.push(p.ll);
    });
    if (b.length) map.fitBounds(b.concat(D.area), { padding: [30, 30] });
  }
  draw('all');
  document.querySelectorAll('[data-mapcat]').forEach(function (btn) {
    btn.onclick = function () { document.querySelectorAll('[data-mapcat]').forEach(function (x) { x.setAttribute('aria-pressed', x === btn); }); card.classList.remove('on'); draw(btn.dataset.mapcat); };
  });
  document.querySelectorAll('[data-focus]').forEach(function (btn) {
    btn.onclick = function () {
      var l = D.landmarks[+btn.dataset.focus]; map.fitBounds([l.ll, D.center], { padding: [60, 60] });
      if (route) route.remove(); route = L.polyline([l.ll, D.center], { color: '#1d5a35', weight: 3, dashArray: '2 8' }).addTo(map);
      el.scrollIntoView({ behavior: smooth });
    };
  });
})();
