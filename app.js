/*!
 * SubCompound — app layer (DOM, state, SVG charts, share, URL hash).
 * All logic is local. No network calls, no storage, no cookies.
 */
(function () {
  'use strict';

  var C = window.SubCompoundCalc;
  if (!C) return;

  var $ = function (id) { return document.getElementById(id); };
  var uid = 0;
  function nextId() { uid += 1; return 'i' + uid; }

  var ICONS = {
    streaming: '#i-tv',
    music: '#i-music',
    ai: '#i-spark',
    cloud: '#i-cloud',
    gym: '#i-dumbbell',
    delivery: '#i-bag',
    gaming: '#i-game',
    news: '#i-news'
  };

  var state = { items: [], years: C.DEFAULT_YEARS, rate: C.RATE_DEFAULT };
  var statusTimer = null;
  var resizeTimer = null;

  /* ------------------------------------------------------------------ */
  /* State helpers                                                      */
  /* ------------------------------------------------------------------ */

  function withIds(st) {
    var clean = C.sanitizeItems(st && st.items);
    var items = [];
    for (var i = 0; i < clean.length; i++) {
      items.push({
        id: nextId(),
        name: clean[i].name,
        amount: clean[i].amount,
        presetId: clean[i].presetId || null
      });
    }
    return {
      items: items,
      years: C.normalizeYears(st && st.years),
      rate: C.normalizeRate(st && st.rate)
    };
  }

  function plainState() {
    var items = [];
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      items.push({
        name: C.normalizeName(it.name),
        amount: it.amount,
        presetId: it.presetId || null
      });
    }
    return { items: items, years: state.years, rate: state.rate };
  }

  function itemById(id) {
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id === id) return state.items[i];
    }
    return null;
  }

  function syncPreset(item) {
    var p = C.presetForItem(C.normalizeName(item.name), item.amount);
    item.presetId = p ? p.id : null;
  }

  /* ------------------------------------------------------------------ */
  /* Preset chips                                                       */
  /* ------------------------------------------------------------------ */

  function buildChips() {
    var wrap = $('preset-chips');
    wrap.innerHTML = '';
    C.PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.preset = p.id;
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML =
        '<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="' + (ICONS[p.id] || '#i-spark') + '"></use></svg></span>' +
        '<span class="chip-info"><span class="chip-name"></span><span class="chip-amt"></span></span>' +
        '<span class="tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.4 4.4L19 7.6"/></svg></span>';
      b.querySelector('.chip-name').textContent = p.name;
      b.querySelector('.chip-amt').textContent = '$' + p.amount + ' / mo';
      b.addEventListener('click', function () { togglePreset(p.id); });
      wrap.appendChild(b);
    });
  }

  function renderChips() {
    var btns = $('preset-chips').querySelectorAll('.chip');
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].dataset.preset;
      var active = false;
      for (var j = 0; j < state.items.length; j++) {
        if (state.items[j].presetId === id) { active = true; break; }
      }
      btns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function togglePreset(id) {
    var preset = null;
    for (var i = 0; i < C.PRESETS.length; i++) {
      if (C.PRESETS[i].id === id) { preset = C.PRESETS[i]; break; }
    }
    if (!preset) return;

    var idx = -1;
    for (var j = 0; j < state.items.length; j++) {
      if (state.items[j].presetId === id) { idx = j; break; }
    }
    if (idx >= 0) {
      state.items.splice(idx, 1);
    } else {
      if (state.items.length >= C.MAX_ITEMS) {
        showAddError('You can compare up to ' + C.MAX_ITEMS + ' subscriptions at once.');
        return;
      }
      hideAddError();
      state.items.push({ id: nextId(), name: preset.name, amount: preset.amount, presetId: preset.id });
    }
    renderList();
    renderChips();
    recalc();
  }

  /* ------------------------------------------------------------------ */
  /* Subscription list                                                  */
  /* ------------------------------------------------------------------ */

  function renderList() {
    var list = $('sub-list');
    list.innerHTML = '';
    state.items.forEach(function (it) {
      var li = document.createElement('li');
      li.className = 'sub-row';
      li.dataset.id = it.id;

      var nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'sub-name';
      nameInput.maxLength = C.MAX_NAME;
      nameInput.value = it.name;
      nameInput.placeholder = 'Subscription';
      nameInput.setAttribute('aria-label', 'Subscription name');
      nameInput.setAttribute('autocomplete', 'off');

      var wrap = document.createElement('label');
      wrap.className = 'sub-amt-wrap';
      var prefix = document.createElement('span');
      prefix.className = 'prefix';
      prefix.setAttribute('aria-hidden', 'true');
      prefix.textContent = '$';
      var amtInput = document.createElement('input');
      amtInput.type = 'number';
      amtInput.className = 'sub-amt';
      amtInput.inputMode = 'decimal';
      amtInput.min = '0';
      amtInput.step = '0.01';
      amtInput.value = String(it.amount);
      amtInput.setAttribute('aria-label', 'Monthly cost in US dollars for ' + it.name);
      amtInput.setAttribute('autocomplete', 'off');
      wrap.appendChild(prefix);
      wrap.appendChild(amtInput);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'sub-del';
      del.setAttribute('aria-label', 'Remove ' + it.name);
      del.innerHTML = '&times;';

      li.appendChild(nameInput);
      li.appendChild(wrap);
      li.appendChild(del);
      list.appendChild(li);
    });

    $('item-count').textContent = state.items.length + (state.items.length === 1 ? ' item' : ' items');
    $('list-empty').hidden = state.items.length !== 0;
  }

  function onListClick(e) {
    var btn = e.target && e.target.closest ? e.target.closest('.sub-del') : null;
    if (!btn) return;
    var row = btn.closest('.sub-row');
    if (!row) return;
    var id = row.dataset.id;
    state.items = state.items.filter(function (it) { return it.id !== id; });
    renderList();
    renderChips();
    recalc();
  }

  function onListInput(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var row = t.closest('.sub-row');
    if (!row) return;
    var item = itemById(row.dataset.id);
    if (!item) return;

    if (t.classList.contains('sub-name')) {
      item.name = t.value;
      syncPreset(item);
      renderChips();
      recalc();
    } else if (t.classList.contains('sub-amt')) {
      var amt = C.parseAmount(t.value);
      item.amount = amt > C.MAX_AMOUNT ? C.MAX_AMOUNT : amt;
      syncPreset(item);
      renderChips();
      recalc();
    }
  }

  function onListFocusOut(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var row = t.closest('.sub-row');
    if (!row) return;
    var item = itemById(row.dataset.id);
    if (!item) return;

    if (t.classList.contains('sub-name')) {
      var norm = C.normalizeName(item.name);
      if (t.value !== norm) t.value = norm;
      item.name = norm;
      syncPreset(item);
      renderChips();
      recalc();
    } else if (t.classList.contains('sub-amt')) {
      if (t.value === '' || item.amount <= 0) {
        // Leave a zero row visible so it can be edited, but keep its text tidy.
        if (t.value !== '0') t.value = '0';
      } else if (String(item.amount) !== t.value) {
        t.value = String(item.amount);
      }
      syncPreset(item);
      renderChips();
      recalc();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Add form                                                           */
  /* ------------------------------------------------------------------ */

  function showAddError(msg) {
    var el = $('add-error');
    el.textContent = msg;
    el.hidden = false;
  }

  function hideAddError() {
    var el = $('add-error');
    el.textContent = '';
    el.hidden = true;
  }

  function onAddSubmit(e) {
    e.preventDefault();
    hideAddError();
    if (state.items.length >= C.MAX_ITEMS) {
      showAddError('You can compare up to ' + C.MAX_ITEMS + ' subscriptions at once.');
      return;
    }
    var amt = C.parseAmount($('add-amount').value);
    if (!(amt > 0)) {
      showAddError('Enter a monthly amount greater than $0.');
      $('add-amount').focus();
      return;
    }
    if (amt > C.MAX_AMOUNT) {
      showAddError('That is over $10,000 a month for one subscription — enter a smaller amount.');
      $('add-amount').focus();
      return;
    }
    var name = C.normalizeName($('add-name').value);
    var preset = C.presetForItem(name, amt);
    state.items.push({
      id: nextId(),
      name: name,
      amount: amt,
      presetId: preset ? preset.id : null
    });
    $('add-name').value = '';
    $('add-amount').value = '';
    renderList();
    renderChips();
    recalc();
    $('add-name').focus();
  }

  /* ------------------------------------------------------------------ */
  /* Rate slider & time horizon                                         */
  /* ------------------------------------------------------------------ */

  function onRateInput() {
    state.rate = C.normalizeRate($('rate').value);
    recalc();
  }

  function onYearsClick(e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-years]') : null;
    if (!btn) return;
    var y = C.normalizeYears(btn.dataset.years);
    if (y === state.years) return;
    state.years = y;
    recalc();
  }

  /* ------------------------------------------------------------------ */
  /* URL hash                                                           */
  /* ------------------------------------------------------------------ */

  function syncHash() {
    var h = C.buildHash(plainState());
    if (location.hash === h) return;
    try {
      history.replaceState(null, '', h);
    } catch (err) {
      try { location.hash = h.slice(1); } catch (err2) { /* ignore */ }
    }
  }

  function onHashChange() {
    var parsed = C.parseHash(location.hash);
    if (!parsed) return;
    if (C.buildHash(parsed) === C.buildHash(plainState())) return;
    state = withIds(parsed);
    $('rate').value = String(state.rate);
    renderChips();
    renderList();
    recalc();
  }

  /* ------------------------------------------------------------------ */
  /* Charts (hand-built SVG, no libraries)                              */
  /* ------------------------------------------------------------------ */

  function niceMax(v) {
    if (!(v > 0)) return 0;
    var exp = Math.pow(10, Math.floor(Math.log10(v)));
    var f = v / exp;
    var nf;
    if (f <= 1) nf = 1;
    else if (f <= 2) nf = 2;
    else if (f <= 2.5) nf = 2.5;
    else if (f <= 5) nf = 5;
    else nf = 10;
    return nf * exp;
  }

  function renderBarChart(s) {
    var host = $('bar-chart');
    var W = Math.round(host.clientWidth || 560);
    if (W < 260) W = 260;
    var H = Math.round(Math.min(300, Math.max(218, W * 0.55)));
    var rows = [];
    for (var i = 0; i < s.compare.length; i++) {
      var r = s.compare[i];
      if (r.years === 5 || r.years === 10 || r.years === 20) rows.push(r);
    }
    var maxV = 0;
    for (var j = 0; j < rows.length; j++) if (rows[j].futureValue > maxV) maxV = rows[j].futureValue;
    var top = niceMax(maxV);

    var padL = 44, padR = 8, padT = 26, padB = 30;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var svg = [];
    svg.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">');

    if (top <= 0) {
      svg.push('<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="rgba(148,163,184,.2)" stroke-width="1"/>');
      svg.push('<text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" font-size="13" fill="#7C8FA9">Add a subscription to compare 5, 10 and 20 years</text>');
      svg.push('</svg>');
      host.innerHTML = svg.join('');
      host.setAttribute('aria-label', 'Bar chart: no subscriptions added yet');
      return;
    }

    for (var g = 0; g <= 4; g++) {
      var val = top * g / 4;
      var gy = padT + plotH - (g / 4) * plotH;
      svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(148,163,184,.14)" stroke-width="1"/>');
      svg.push('<text x="' + (padL - 7) + '" y="' + (gy + 3.6).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#8496B0">' + C.formatCompact(val) + '</text>');
    }

    var groupW = plotW / 3;
    var bw = Math.min(64, Math.max(28, groupW * 0.44));
    rows.forEach(function (row, idx) {
      var cx = padL + groupW * (idx + 0.5);
      var baseH = (row.contributed / top) * plotH;
      var growH = (row.growth / top) * plotH;
      var baseY = padT + plotH - baseH;
      var growY = baseY - growH;
      var focused = s.years === row.years;
      var op = (s.years === 1 || focused) ? '1' : '0.55';
      var valColor = focused ? '#F6CF7A' : '#EAF1FB';
      var xLabelColor = focused ? '#E9B44C' : '#9FB0C8';
      svg.push('<g class="bar-group" data-years="' + row.years + '" opacity="' + op + '">');
      svg.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + baseY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0, baseH).toFixed(1) + '" rx="3" fill="#4C8EE8"/>');
      if (growH > 0) {
        svg.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + growY.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0, growH).toFixed(1) + '" rx="3" fill="#E9B44C"/>');
      }
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + Math.max(13, growY - 8).toFixed(1) + '" text-anchor="middle" font-size="12.5" font-weight="700" fill="' + valColor + '">' + C.formatMoney0(row.futureValue) + '</text>');
      svg.push('<text x="' + cx.toFixed(1) + '" y="' + (padT + plotH + 19) + '" text-anchor="middle" font-size="11.5" font-weight="' + (focused ? '700' : '500') + '" fill="' + xLabelColor + '">' + row.years + ' years</text>');
      svg.push('</g>');
    });

    svg.push('</svg>');
    host.innerHTML = svg.join('');
    host.setAttribute('aria-label', 'Bar chart at an assumed ' + C.formatPercent(s.rate) + ' annual return: ' +
      rows.map(function (r) {
        return r.years + ' years ' + C.formatMoney0(r.futureValue) + ' (' + C.formatMoney(r.contributed) + ' put in)';
      }).join('; '));
  }

  function renderCurveChart(s) {
    var host = $('curve-chart');
    var W = Math.round(host.clientWidth || 560);
    if (W < 260) W = 260;
    var H = Math.round(Math.min(292, Math.max(218, W * 0.52)));
    var pts = s.curve;
    var maxYear = pts.length > 0 ? pts[pts.length - 1].year : 20;
    var top = niceMax(pts.length > 0 ? pts[pts.length - 1].futureValue : 0);

    var padL = 46, padR = 14, padT = 22, padB = 30;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var X = function (yr) { return padL + (yr / maxYear) * plotW; };
    var Y = function (v) { return padT + plotH - (top > 0 ? (v / top) * plotH : 0); };

    var svg = [];
    svg.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">');
    svg.push('<defs><linearGradient id="curveGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5EEAD4" stop-opacity="0.32"/><stop offset="1" stop-color="#5EEAD4" stop-opacity="0"/></linearGradient></defs>');

    if (top > 0) {
      for (var g = 0; g <= 4; g++) {
        var gy = padT + plotH - (g / 4) * plotH;
        var val = top * g / 4;
        svg.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(148,163,184,.14)" stroke-width="1"/>');
        svg.push('<text x="' + (padL - 7) + '" y="' + (gy + 3.6).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#8496B0">' + C.formatCompact(val) + '</text>');
      }
    }

    [0, 5, 10, 15, 20].forEach(function (yr) {
      if (yr > maxYear) return;
      var anchor = yr === 0 ? 'start' : (yr === maxYear ? 'end' : 'middle');
      svg.push('<text x="' + X(yr).toFixed(1) + '" y="' + (padT + plotH + 19) + '" text-anchor="' + anchor + '" font-size="11" fill="#8496B0">' + (yr === 0 ? '0' : yr + 'y') + '</text>');
    });

    var fp = null;
    if (top > 0) {
      var fvPath = pts.map(function (p, i) {
        return (i === 0 ? 'M' : 'L') + X(p.year).toFixed(1) + ' ' + Y(p.futureValue).toFixed(1);
      }).join(' ');
      var cPath = pts.map(function (p, i) {
        return (i === 0 ? 'M' : 'L') + X(p.year).toFixed(1) + ' ' + Y(p.contributed).toFixed(1);
      }).join(' ');
      var bottom = (padT + plotH).toFixed(1);
      var area = fvPath + ' L ' + X(maxYear).toFixed(1) + ' ' + bottom + ' L ' + X(0).toFixed(1) + ' ' + bottom + ' Z';

      svg.push('<path d="' + area + '" fill="url(#curveGrad)"/>');
      svg.push('<path d="' + cPath + '" fill="none" stroke="#60A5FA" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/>');
      svg.push('<path class="curve-fv" d="' + fvPath + '" fill="none" stroke="#5EEAD4" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round"/>');

      [5, 10, 20].forEach(function (yr) {
        var p = pts[yr];
        if (!p) return;
        svg.push('<circle cx="' + X(yr).toFixed(1) + '" cy="' + Y(p.futureValue).toFixed(1) + '" r="3" fill="#0C1A2E" stroke="#5EEAD4" stroke-width="2"/>');
      });

      fp = pts[s.years] || pts[pts.length - 1];
      var fx = X(fp.year);
      var fvy = Y(fp.futureValue);
      svg.push('<line x1="' + fx.toFixed(1) + '" y1="' + padT + '" x2="' + fx.toFixed(1) + '" y2="' + (padT + plotH) + '" stroke="#E9B44C" stroke-width="1.25" stroke-dasharray="3 4" opacity="0.85"/>');
      svg.push('<circle class="focus-dot" cx="' + fx.toFixed(1) + '" cy="' + fvy.toFixed(1) + '" r="5" fill="#E9B44C" stroke="#0C1A2E" stroke-width="2.5"/>');

      var label = C.formatMoney0(fp.futureValue);
      var bw = Math.max(52, label.length * 7.4 + 16);
      var bx = fx + 10;
      if (bx + bw > W - 4) bx = fx - 10 - bw;
      if (bx < 4) bx = 4;
      var by = fvy - 34;
      if (by < 4) by = fvy + 12;
      if (by + 24 > H - 4) by = H - 28;
      svg.push('<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="24" rx="7" fill="#E9B44C"/>');
      svg.push('<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (by + 16.5).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="800" fill="#1A1204">' + label + '</text>');
    } else {
      svg.push('<text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" font-size="13" fill="#7C8FA9">Add a subscription to see your growth curve</text>');
    }

    svg.push('</svg>');
    host.innerHTML = svg.join('');
    if (fp) {
      host.setAttribute('aria-label', 'Growth curve over 20 years at an assumed ' + C.formatPercent(s.rate) + ' return. In ' + fp.year +
        (fp.year === 1 ? ' year' : ' years') + ': ' + C.formatMoney0(fp.futureValue) + ', from ' + C.formatMoney(fp.contributed) + ' put in.');
    } else {
      host.setAttribute('aria-label', 'Growth curve: no subscriptions added yet');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Share / copy                                                       */
  /* ------------------------------------------------------------------ */

  function setStatus(msg, isError) {
    var el = $('copy-status');
    el.textContent = msg;
    el.classList.toggle('is-error', !!isError);
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(function () {
      el.textContent = '';
      el.classList.remove('is-error');
    }, 4000);
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text, okMsg, failMsg) {
    var finish = function (ok) { setStatus(ok ? okMsg : failMsg, !ok); };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        var p = navigator.clipboard.writeText(text);
        if (p && typeof p.then === 'function') {
          p.then(function () { finish(true); }, function () { finish(fallbackCopy(text)); });
          return;
        }
        finish(true);
        return;
      } catch (e) { /* fall through to legacy copy */ }
    }
    finish(fallbackCopy(text));
  }

  /* ------------------------------------------------------------------ */
  /* Main recalc + render                                               */
  /* ------------------------------------------------------------------ */

  function setEquiv(fv10) {
    var box = $('equiv-line');
    box.textContent = '';
    var tag = document.createElement('span');
    tag.className = 'equiv-tag';
    tag.textContent = '10-year reality check';
    box.appendChild(tag);
    box.appendChild(document.createTextNode(' ' + C.equivalenceText(fv10)));
  }

  function setNumText(id, text, longAt) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('is-long', text.length >= longAt);
  }

  function recalc() {
    var st = plainState();
    var s = C.summary(st.items, st.years, st.rate);

    setNumText('out-monthly', C.formatMoney(s.monthly), 8);
    setNumText('out-annual', C.formatMoney(s.annual), 8);
    setNumText('out-contrib', C.formatMoney(s.contributed), 8);
    $('out-contrib-label').textContent = s.years + '-year spend';

    $('hero-rate').textContent = C.formatPercent(s.rate);
    $('hero-years').textContent = String(s.years);
    setNumText('hero-fv', C.formatMoney0(s.futureValue), 9);
    setNumText('hero-contrib', C.formatMoney(s.contributed), 9);
    setNumText('hero-growth', (s.growth > 0 ? '+' : '') + C.formatMoney0(s.growth), 9);
    $('hero-result').classList.toggle('is-empty', s.monthly <= 0);

    setEquiv(s.tenYearFutureValue);

    for (var i = 0; i < s.compare.length; i++) {
      var row = s.compare[i];
      setNumText('ms-' + row.years + '-fv', C.formatMoney0(row.futureValue), 8);
      var subEl = document.getElementById('ms-' + row.years + '-sub');
      if (subEl) subEl.textContent = 'put in ' + C.formatMoney(row.contributed);
    }

    var msCards = $('milestones').querySelectorAll('.ms');
    for (var m = 0; m < msCards.length; m++) {
      var active = Number(msCards[m].dataset.years) === s.years;
      msCards[m].classList.toggle('is-active', active);
      msCards[m].setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    var segBtns = $('years-seg').querySelectorAll('.seg-btn');
    for (var k = 0; k < segBtns.length; k++) {
      segBtns[k].setAttribute('aria-pressed', Number(segBtns[k].dataset.years) === s.years ? 'true' : 'false');
    }

    var rateEl = $('rate');
    if (Number(rateEl.value) !== s.rate) rateEl.value = String(s.rate);
    $('rate-out').textContent = C.formatPercent(s.rate);
    var pct = (s.rate - C.RATE_MIN) / (C.RATE_MAX - C.RATE_MIN) * 100;
    rateEl.style.setProperty('--fill', pct.toFixed(1) + '%');

    renderBarChart(s);
    renderCurveChart(s);

    $('share-preview').textContent = C.buildShareText(plainState());

    syncHash();
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                               */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    $('add-form').addEventListener('submit', onAddSubmit);
    $('rate').addEventListener('input', onRateInput);
    $('years-seg').addEventListener('click', onYearsClick);
    $('milestones').addEventListener('click', onYearsClick);
    $('sub-list').addEventListener('click', onListClick);
    $('sub-list').addEventListener('input', onListInput);
    $('sub-list').addEventListener('focusout', onListFocusOut);
    window.addEventListener('hashchange', onHashChange);

    $('copy-result').addEventListener('click', function () {
      copyText(
        C.buildShareText(plainState()),
        'Copied! Paste it anywhere to share your result.',
        "Couldn't copy automatically — select the text in the box and copy it manually."
      );
    });
    $('copy-link').addEventListener('click', function () {
      copyText(
        C.SITE_URL + C.buildHash(plainState()),
        'Link copied!',
        "Couldn't copy the link — copy it from the address bar."
      );
    });

    window.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var st = plainState();
        var s = C.summary(st.items, st.years, st.rate);
        renderBarChart(s);
        renderCurveChart(s);
      }, 120);
    });
  }

  function init() {
    buildChips();
    bindEvents();

    var parsed = C.parseHash(location.hash);
    state = withIds(parsed || C.defaultState());
    $('rate').value = String(state.rate);
    renderChips();
    renderList();
    recalc();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
