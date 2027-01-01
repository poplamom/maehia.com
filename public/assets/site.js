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
  // Search: one engine for the box on the homepage and the button in every header.
  // The list of pages (/assets/search-<lang>.json, built by scripts/search-list.mjs) is fetched when the visitor first opens or focuses search.
  (function () {
  var LANG = document.documentElement.lang.slice(0, 2), HOME = LANG === 'th' ? '/' : '/' + LANG + '/';
  var W = {
    th: { ph: 'ค้นหาที่เที่ยว ร้านอาหาร เทศกาล…', go: 'ค้นหา', close: 'ปิดการค้นหา', wait: 'กำลังค้นหา…', n: 'พบ {n} รายการ', more: 'แสดง {m} จาก {n} รายการ พิมพ์เพิ่มเพื่อให้ตรงขึ้น', none: 'ไม่พบ “{q}”', help: 'ลองพิมพ์ให้สั้นลง หรือเลือกดูตามหมวด', fail: 'โหลดรายการค้นหาไม่ได้ ลองอีกครั้ง หรือเลือกดูตามหมวด' },
    en: { ph: 'Search places, food, festivals…', go: 'Search', close: 'Close search', wait: 'Searching…', n: 'Results: {n}', more: 'Showing {m} of {n}. Add a word to narrow it down.', none: 'No results for “{q}”', help: 'Try a shorter word, or browse:', fail: 'Search could not load. Try again, or browse:' },
    zh: { ph: '搜索景点、美食、节庆…', go: '搜索', close: '关闭搜索', wait: '正在搜索…', n: '找到 {n} 条结果', more: '显示前 {m} 条，共 {n} 条。多输入几个字可缩小范围。', none: '没有找到“{q}”', help: '试试更短的词，或按类别浏览：', fail: '搜索加载失败。请重试，或按类别浏览：' },
    ja: { ph: 'スポット・グルメ・祭りを検索…', go: '検索', close: '検索を閉じる', wait: '検索中…', n: '{n}件見つかりました', more: '{n}件中{m}件を表示。言葉を足すと絞り込めます。', none: '「{q}」は見つかりませんでした', help: '短い言葉で試すか、カテゴリから探せます。', fail: '検索を読み込めませんでした。もう一度試すか、カテゴリから探せます。' },
    ru: { ph: 'Поиск мест, еды, праздников…', go: 'Найти', close: 'Закрыть поиск', wait: 'Ищем…', n: 'Найдено: {n}', more: 'Показано {m} из {n}. Добавьте слово, чтобы уточнить.', none: 'По запросу «{q}» ничего нет', help: 'Введите слово короче или выберите раздел:', fail: 'Поиск не загрузился. Попробуйте ещё раз или выберите раздел:' }
  }[LANG];
  var say = function (k, v) { return W[k].replace(/\{(\w)\}/g, function (_, x) { return v[x]; }); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  var menu = function (path) { return document.querySelector('.links a[href="' + HOME + path + '"]'); };
  // The small word before a result uses the menu's own labels.
  var KIND = [['chiang-mai/food/restaurants/', 'chiang-mai/food/restaurants/'], ['chiang-mai/food/cafes/', 'chiang-mai/food/cafes/'], ['chiang-mai/stay/', 'chiang-mai/areas/'], ['chiang-mai/places/', 'chiang-mai/places/'], ['chiang-mai/festivals/', 'chiang-mai/festivals/'], ['chiang-mai/itineraries/', 'chiang-mai/itineraries/'], ['guides/', 'guides/']];
  var kind = function (href) {
    for (var i = 0; i < KIND.length; i++) if (href.indexOf(HOME + KIND[i][0]) === 0 && href !== HOME + KIND[i][0]) { var a = menu(KIND[i][1]); return a ? a.textContent : ''; }
    return '';
  };
  var pages = null;
  var getPages = function () {
    return pages || (pages = fetch('/assets/search-' + LANG + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r; return r.json(); }).catch(function (e) { pages = null; throw e; }));
  };
  // search matcher (test/search.test.mjs runs this part on its own)
  // Matching and order for the site search. list = [[href,title,text,other words,chosen words],...]
  function fold(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/['’\-–.,:()“”"・]/g, ''); }
  function forms(w) { // one typed word -> what may stand for it
    var f = [w];
    if (/^[a-z]{4,}s$/.test(w)) f.push(w.slice(0, -1));
    return f;
  }
  function find(list, typed) {
    var q = fold(typed).trim(); if (!q) return [];
    var go = function (query) {
      var words = query.split(/\s+/).filter(Boolean), whole = words.join(''), sw = forms(words.join(' ')).concat(words.length > 1 ? [whole] : []);
      var has = function (text) { return words.every(function (w) { return forms(w).some(function (x) { return text.indexOf(x) > -1; }); }) || text.replace(/\s/g, '').indexOf(whole) > -1; };
      return list.map(function (p, i) {
        var t = fold(p[1]), h = fold(p[3]), k = fold(p[4]);
        return { p: p, i: i, r: sw.some(function (x) { return t === x; }) ? 0 : q.length > 1 && (' ' + k).indexOf(' ' + q) > -1 ? 0.5 : sw.some(function (x) { return t.indexOf(x) === 0; }) ? 1 : has(t) ? 2 : has(h + ' ' + k) ? 3 : 9 };
      }).filter(function (x) { return x.r < 9; }).sort(function (a, b) { return a.r - b.r || a.p[0].length - b.p[0].length; }).map(function (x) { return x.p; });
    };
    var hits = go(q);
    // Thai, Chinese and Japanese are typed without spaces: split into words only when the whole phrase finds nothing.
    if (!hits.length && window.Intl && Intl.Segmenter && /[\u0e00-\u0eff\u3040-\u9fff]/.test(q)) {
      var parts = Array.from(new Intl.Segmenter(document.documentElement.lang, { granularity: 'word' }).segment(q)).filter(function (s) { return s.isWordLike; }).map(function (s) { return s.segment; });
      if (parts.length > 1) hits = go(parts.join(' '));
    }
    return hits;
  }
  // end of search matcher
  var bindSearch = function (form, input, box) {
    var turn = 0;
    var ways = function () {
      var p = el('p', 'ways');
      ['chiang-mai/places/', 'chiang-mai/food/restaurants/', 'chiang-mai/areas/', 'map/'].forEach(function (x) { var m = menu(x); if (!m) return; var a = el('a', '', m.textContent); a.href = m.getAttribute('href'); p.appendChild(a); });
      return p;
    };
    var show = function (nodes) { box.textContent = ''; nodes.forEach(function (n) { box.appendChild(n); }); box.hidden = !nodes.length; };
    var status = function (text) { var p = el('p', 'found', text); p.setAttribute('role', 'status'); return p; };
    var search = function () {
      var typed = input.value.trim(), me = ++turn;
      if (!typed) { show([]); return Promise.resolve(); }
      if (!box.querySelector('ul')) show([status(W.wait)]);
      return getPages().then(function (list) {
        if (me !== turn) return;
        var hits = find(list, typed), first = hits.slice(0, 12);
        if (!hits.length) return show([status(say('none', { q: typed })), el('p', 'help', W.help), ways()]);
        var ul = el('ul');
        first.forEach(function (p) {
          var li = el('li'), a = el('a'), k = kind(p[0]);
          a.href = p[0]; a.appendChild(el('b', '', p[1])); a.appendChild(el('small', '', (k ? k + ' · ' : '') + p[2])); li.appendChild(a); ul.appendChild(li);
        });
        show([status(say(hits.length > first.length ? 'more' : 'n', { n: hits.length, m: first.length })), ul]);
      }, function () { if (me === turn) show([status(W.fail), ways()]); });
    };
    input.addEventListener('focus', function () { getPages().catch(function () {}); });
    input.addEventListener('input', search);
    form.addEventListener('submit', function (e) { e.preventDefault(); search().then(function () { var a = box.querySelector('a'); if (a) a.focus(); }); });
    form.parentNode.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var all = Array.from(box.querySelectorAll('a')), i = all.indexOf(document.activeElement);
      if (!all.length || (i < 0 && e.key === 'ArrowUp')) return;
      e.preventDefault(); i += e.key === 'ArrowDown' ? 1 : -1;
      (i < 0 ? input : all[Math.min(i, all.length - 1)]).focus();
    });
  };
  var homeForm = document.getElementById('searchform'), homeQ = document.getElementById('q'), opener = document.querySelector('.find');
  if (homeForm && homeQ) {
    var homeBox = el('div', 'results'); homeBox.hidden = true; homeForm.parentNode.insertBefore(homeBox, homeForm.nextSibling);
    bindSearch(homeForm, homeQ, homeBox);
    homeForm.parentNode.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !homeBox.hidden) { homeBox.hidden = true; homeQ.focus(); } });
  }
  if (opener) {
    var panel = null, hdr = opener.closest('.hdr');
    var close = function (back) { if (!panel || panel.hidden) return; panel.hidden = true; opener.setAttribute('aria-expanded', 'false'); opener.setAttribute('aria-label', W.go); if (back) opener.focus({ preventScroll: true }); };
    if (!homeQ) { opener.setAttribute('role', 'button'); opener.setAttribute('aria-expanded', 'false'); opener.setAttribute('aria-controls', 'finder'); }
    opener.addEventListener('click', function (e) {
      e.preventDefault();
      if (homeQ) { homeQ.focus(); return; }               // the homepage already has the big box
      if (panel && !panel.hidden) return close(true);
      if (!panel) {
        panel = el('div', 'finder'); panel.id = 'finder';
        var form = el('form', 'search'), input = el('input', 'input'), b = el('button', 'btn btn-fill', W.go), box = el('div', 'results');
        form.setAttribute('role', 'search'); input.type = 'search'; input.placeholder = W.ph; input.setAttribute('aria-label', W.go); input.autocomplete = 'off'; b.type = 'submit'; box.hidden = true;
        form.appendChild(input); form.appendChild(b); panel.appendChild(form); panel.appendChild(box); hdr.appendChild(panel);
        bindSearch(form, input, box);
        panel.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); close(true); } });
        document.addEventListener('click', function (ev) { if (!hdr.contains(ev.target)) close(false); });
        hdr.addEventListener('focusout', function (ev) { if (ev.relatedTarget && !hdr.contains(ev.relatedTarget)) close(false); });
      }
      panel.hidden = false; opener.setAttribute('aria-expanded', 'true'); opener.setAttribute('aria-label', W.close);
      panel.querySelector('input').focus({ preventScroll: true });
    });
    opener.addEventListener('keydown', function (e) { if (e.key === ' ' && !homeQ) { e.preventDefault(); opener.click(); } else if (e.key === 'Escape') close(true); });
  }
  })();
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
