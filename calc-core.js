/*!
 * SubCompound — Subscription Waste & Compound Cost Calculator
 * Pure calculation core. No DOM, no network, no dependencies.
 * Works in the browser (window.SubCompoundCalc) and in Node/QuickJS (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SubCompoundCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var SITE_URL = 'https://jisu1989.github.io/sub-compound-calc/';

  var PRESETS = [
    { id: 'streaming', name: 'Streaming', amount: 15 },
    { id: 'music', name: 'Music', amount: 11 },
    { id: 'ai', name: 'AI Tool', amount: 20 },
    { id: 'cloud', name: 'Cloud', amount: 10 },
    { id: 'gym', name: 'Gym', amount: 40 },
    { id: 'delivery', name: 'Delivery Pass', amount: 10 },
    { id: 'gaming', name: 'Gaming', amount: 15 },
    { id: 'news', name: 'News', amount: 12 }
  ];

  var ALLOWED_YEARS = [1, 5, 10, 20];
  var DEFAULT_YEARS = 10;
  var RATE_MIN = 0;
  var RATE_MAX = 12;
  var RATE_DEFAULT = 7;

  var MAX_ITEMS = 25;
  var MAX_AMOUNT = 10000;      // per subscription, USD / month
  var MAX_NAME = 40;
  var AMOUNT_HARD_CAP = 1000000;

  var EQUIV_FLIGHT_COST = 500;          // illustrative round-trip flight, USD
  var EQUIV_MONTHLY_ESSENTIALS = 3000;  // illustrative basic living costs, USD / month

  var DEFAULT_ITEM_DEFS = [
    { name: 'Streaming', amount: 15, presetId: 'streaming' },
    { name: 'AI Tool', amount: 20, presetId: 'ai' },
    { name: 'Cloud', amount: 10, presetId: 'cloud' }
  ];

  /* ------------------------------------------------------------------ */
  /* Numbers & validation                                               */
  /* ------------------------------------------------------------------ */

  function roundCents(x) {
    if (!isFinite(x)) return 0;
    var sign = x < 0 ? -1 : 1;
    return sign * Math.round((Math.abs(x) + Number.EPSILON) * 100) / 100;
  }

  function parseAmount(v) {
    var n;
    if (typeof v === 'number') {
      n = v;
    } else {
      var s = String(v == null ? '' : v).replace(/[$,\s]/g, '');
      if (s === '') return 0;
      n = Number(s);
    }
    if (!isFinite(n) || n <= 0) return 0;
    if (n > AMOUNT_HARD_CAP) n = AMOUNT_HARD_CAP;
    var r = roundCents(n);
    return r > 0 ? r : 0;
  }

  function isValidAmount(v) {
    var n = parseAmount(v);
    return n > 0 && n <= MAX_AMOUNT;
  }

  function normalizeName(v) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (!s) return 'Subscription';
    if (s.length > MAX_NAME) s = s.slice(0, MAX_NAME).trim();
    return s;
  }

  function normalizeYears(v) {
    var n = Number(v);
    return ALLOWED_YEARS.indexOf(n) >= 0 ? n : DEFAULT_YEARS;
  }

  function normalizeRate(v) {
    if (v === null || v === undefined) return RATE_DEFAULT;
    if (typeof v === 'string' && v.trim() === '') return RATE_DEFAULT;
    var n = Number(v);
    if (!isFinite(n)) return RATE_DEFAULT;
    if (n < RATE_MIN) n = RATE_MIN;
    if (n > RATE_MAX) n = RATE_MAX;
    return Math.round(n * 10) / 10;
  }

  function autoNameForAmount(amount) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].amount === amount) return PRESETS[i].name;
    }
    return 'Subscription';
  }

  function presetForItem(name, amount) {
    var lower = String(name).trim().toLowerCase();
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].amount === amount && PRESETS[i].name.toLowerCase() === lower) {
        return PRESETS[i];
      }
    }
    return null;
  }

  function sanitizeItems(items) {
    if (!Array.isArray(items)) return [];
    var out = [];
    for (var i = 0; i < items.length && out.length < MAX_ITEMS; i++) {
      var it = items[i];
      if (!it || typeof it !== 'object') continue;
      var amount = parseAmount(it.amount);
      if (amount <= 0 || amount > MAX_AMOUNT) continue;
      var name = normalizeName(it.name);
      var presetId = it.presetId ? String(it.presetId) : null;
      out.push({ name: name, amount: amount, presetId: presetId });
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Core math                                                          */
  /* ------------------------------------------------------------------ */

  function monthlyTotal(items) {
    var total = 0;
    if (Array.isArray(items)) {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it) total += parseAmount(it.amount);
      }
    }
    return roundCents(total);
  }

  function annualTotal(items) {
    return roundCents(monthlyTotal(items) * 12);
  }

  function totalContributions(monthly, years) {
    var m = parseAmount(monthly);
    var y = Number(years);
    if (!isFinite(y) || y <= 0) return 0;
    return roundCents(m * 12 * y);
  }

  /**
   * Future value of a monthly deposit made at the END of each month,
   * with the annual return compounded monthly (monthly rate = annual / 12).
   *   FV = P * ((1 + r/12)^(12t) - 1) / (r/12)
   * At r = 0: FV = P * 12 * t
   */
  function futureValue(monthly, years, ratePct) {
    var p = parseAmount(monthly);
    var y = Number(years);
    var r = Number(ratePct);
    if (p <= 0 || !isFinite(y) || y <= 0) return 0;
    if (!isFinite(r) || r < 0) r = 0;
    var n = Math.round(y * 12);
    if (n <= 0) return 0;
    if (r === 0) return roundCents(p * n);
    var m = (r / 100) / 12;
    var fv = p * (Math.pow(1 + m, n) - 1) / m;
    if (!isFinite(fv)) return 0;
    return roundCents(fv);
  }

  function growth(monthly, years, ratePct) {
    var fv = futureValue(monthly, years, ratePct);
    var contrib = totalContributions(monthly, years);
    var g = roundCents(fv - contrib);
    return g > 0 ? g : 0;
  }

  /** One row per allowed horizon: 1, 5, 10, 20 years. */
  function compare(items, ratePct) {
    var m = monthlyTotal(items);
    var r = normalizeRate(ratePct);
    var rows = [];
    for (var i = 0; i < ALLOWED_YEARS.length; i++) {
      var y = ALLOWED_YEARS[i];
      var contrib = totalContributions(m, y);
      var fv = futureValue(m, y, r);
      var g = roundCents(fv - contrib);
      rows.push({
        years: y,
        contributed: contrib,
        futureValue: fv,
        growth: g > 0 ? g : 0
      });
    }
    return rows;
  }

  /** Year-by-year points from year 0 to maxYears (default 20) for the growth curve. */
  function curve(items, ratePct, maxYears) {
    var m = monthlyTotal(items);
    var r = normalizeRate(ratePct);
    var top = Number(maxYears);
    if (!isFinite(top) || top <= 0) top = 20;
    top = Math.min(Math.round(top), 60);
    var pts = [];
    for (var y = 0; y <= top; y++) {
      pts.push({
        year: y,
        contributed: totalContributions(m, y),
        futureValue: futureValue(m, y, r)
      });
    }
    return pts;
  }

  /* ------------------------------------------------------------------ */
  /* Formatting                                                         */
  /* ------------------------------------------------------------------ */

  function withCommas(whole) {
    return String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatMoney(v) {
    var n = roundCents(Number(v) || 0);
    var neg = n < 0;
    n = Math.abs(n);
    var whole = Math.floor(n + 1e-9);
    var cents = Math.round((n - whole) * 100);
    if (cents === 100) { whole += 1; cents = 0; }
    var s = withCommas(whole);
    if (cents > 0) s += '.' + (cents < 10 ? '0' : '') + cents;
    return (neg ? '-$' : '$') + s;
  }

  function formatMoney0(v) {
    var n = Number(v) || 0;
    var neg = n < 0;
    var whole = Math.round(Math.abs(n) + 1e-9);
    return (neg ? '-$' : '$') + withCommas(whole);
  }

  function formatCompact(v) {
    var n = Number(v) || 0;
    if (n < 0) n = 0;
    if (n >= 1000000) {
      var mm = Math.round(n / 100000) / 10;
      return '$' + String(mm).replace(/\.0$/, '') + 'M';
    }
    if (n >= 1000) {
      var kk = Math.round(n / 100) / 10;
      return '$' + String(kk).replace(/\.0$/, '') + 'k';
    }
    return '$' + withCommas(Math.round(n));
  }

  function formatPercent(r) {
    var n = Math.round((Number(r) || 0) * 10) / 10;
    return String(n) + '%';
  }

  /* ------------------------------------------------------------------ */
  /* Emotional equivalents (10-year reality check)                      */
  /* ------------------------------------------------------------------ */

  function buildEquivalence(fv) {
    var amount = Number(fv) || 0;
    if (amount < 0) amount = 0;
    var flightsRaw = amount / EQUIV_FLIGHT_COST;
    var monthsRaw = amount / EQUIV_MONTHLY_ESSENTIALS;
    return {
      futureValue: roundCents(amount),
      flightCost: EQUIV_FLIGHT_COST,
      monthlyEssentials: EQUIV_MONTHLY_ESSENTIALS,
      flightsRaw: flightsRaw,
      monthsRaw: monthsRaw,
      flights: Math.round(flightsRaw),
      months: Math.round(monthsRaw * 10) / 10
    };
  }

  function equivalenceText(fv) {
    var eq = buildEquivalence(fv);
    if (eq.futureValue <= 0) {
      return "In 10 years, that's $0 — add a subscription to see the reality check.";
    }
    var flightsTxt;
    if (eq.flights === 0) {
      flightsTxt = 'less than 1 round-trip flight ($500)';
    } else {
      flightsTxt = eq.flights + ' round-trip flight' + (eq.flights === 1 ? '' : 's') + ' ($500 each)';
    }
    var months = eq.months;
    var monthsTxt;
    if (months === 0) {
      monthsTxt = 'less than 0.1 months';
    } else {
      monthsTxt = String(months.toFixed(1)).replace(/\.0$/, '') + (months === 1 ? ' month' : ' months');
    }
    if (eq.flights === 0) {
      return "In 10 years, that's " + flightsTxt + ' — or ' + monthsTxt + ' of basic living costs ($3,000/mo).';
    }
    return "In 10 years, that's about " + flightsTxt + ' — or ' + monthsTxt + ' of basic living costs ($3,000/mo).';
  }

  /* ------------------------------------------------------------------ */
  /* State: defaults, hash, summary, share text                         */
  /* ------------------------------------------------------------------ */

  function cloneItems(items) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      out.push({ name: items[i].name, amount: items[i].amount, presetId: items[i].presetId || null });
    }
    return out;
  }

  function defaultState() {
    var items = [];
    for (var i = 0; i < DEFAULT_ITEM_DEFS.length; i++) {
      items.push({
        name: DEFAULT_ITEM_DEFS[i].name,
        amount: DEFAULT_ITEM_DEFS[i].amount,
        presetId: DEFAULT_ITEM_DEFS[i].presetId
      });
    }
    return { items: items, years: DEFAULT_YEARS, rate: RATE_DEFAULT };
  }

  function amountForHash(n) {
    return String(Math.round(n * 100) / 100);
  }

  /**
   * Canonical hash for the state, e.g. "#s=15,20,10&y=10&r=7".
   * Names are appended only when they cannot be inferred from a preset amount.
   */
  function buildHash(state) {
    var st = state || {};
    var items = sanitizeItems(st.items);
    var years = normalizeYears(st.years);
    var rate = normalizeRate(st.rate);
    var amounts = [];
    for (var i = 0; i < items.length; i++) amounts.push(amountForHash(items[i].amount));
    var h = '#s=' + amounts.join(',') + '&y=' + years + '&r=' + String(rate);
    var needNames = false;
    for (var j = 0; j < items.length; j++) {
      if (items[j].name !== autoNameForAmount(items[j].amount)) { needNames = true; break; }
    }
    if (needNames) {
      var names = [];
      for (var k = 0; k < items.length; k++) {
        names.push(encodeURIComponent(items[k].name.replace(/~/g, '-')));
      }
      h += '&n=' + names.join('~');
    }
    return h;
  }

  /** Tiny query-string parser (works without URLSearchParams, e.g. in QuickJS). */
  function parseQuery(str) {
    var out = {};
    var parts = String(str).split('&');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf('=');
      var k = eq >= 0 ? part.slice(0, eq) : part;
      var v = eq >= 0 ? part.slice(eq + 1) : '';
      try {
        k = decodeURIComponent(k.replace(/\+/g, ' '));
        v = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch (e) { /* keep raw */ }
      if (!Object.prototype.hasOwnProperty.call(out, k)) out[k] = v;
    }
    return out;
  }

  /** Parse "#s=15,20,10&y=10&r=7" (names optional via &n=a~b). Returns null when no usable state. */
  function parseHash(hash) {
    if (typeof hash !== 'string') return null;
    var h = hash.trim();
    if (h.charAt(0) === '#') h = h.slice(1);
    if (!h) return null;
    var params = parseQuery(h);
    var has = function (key) { return Object.prototype.hasOwnProperty.call(params, key); };
    if (!has('s') && !has('y') && !has('r')) return null;

    var items;
    if (has('s')) {
      items = [];
      var rawS = params['s'] || '';
      var tokens = rawS.split(',');
      var names = [];
      if (has('n')) {
        names = (params['n'] || '').split('~');
      }
      var sawNonEmpty = false;
      for (var i = 0; i < tokens.length && items.length < MAX_ITEMS; i++) {
        var tok = tokens[i].trim();
        if (tok === '') continue;
        sawNonEmpty = true;
        var amt = parseAmount(tok);
        if (amt <= 0 || amt > MAX_AMOUNT) continue;
        var rawName = i < names.length && names[i] !== '' ? names[i] : autoNameForAmount(amt);
        var name = normalizeName(rawName);
        var preset = presetForItem(name, amt);
        items.push({ name: name, amount: amt, presetId: preset ? preset.id : null });
      }
      // A non-empty "s" that produced no valid rows is a broken link → use defaults.
      if (sawNonEmpty && items.length === 0) return null;
    } else {
      items = defaultState().items;
    }

    return {
      items: items,
      years: has('y') ? normalizeYears(params['y']) : DEFAULT_YEARS,
      rate: has('r') ? normalizeRate(params['r']) : RATE_DEFAULT
    };
  }

  function summary(items, years, ratePct) {
    var clean = sanitizeItems(items);
    var y = normalizeYears(years);
    var r = normalizeRate(ratePct);
    var m = monthlyTotal(clean);
    var annual = roundCents(m * 12);
    var contributed = totalContributions(m, y);
    var fv = futureValue(m, y, r);
    var g = roundCents(fv - contributed);
    var rows = compare(clean, r);
    var tenFV = 0;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].years === 10) tenFV = rows[i].futureValue;
    }
    var state = { items: clean, years: y, rate: r };
    return {
      items: clean,
      itemCount: clean.length,
      monthly: m,
      annual: annual,
      years: y,
      rate: r,
      contributed: contributed,
      futureValue: fv,
      growth: g > 0 ? g : 0,
      compare: rows,
      curve: curve(clean, r, 20),
      tenYearFutureValue: tenFV,
      equivalents: buildEquivalence(tenFV),
      hash: buildHash(state)
    };
  }

  function buildShareText(state) {
    var st = state || {};
    var s = summary(st.items, st.years, st.rate);
    var lines = [];
    lines.push('My subscriptions add up to ' + formatMoney(s.monthly) + '/month (' + formatMoney(s.annual) + '/year).');
    if (s.monthly > 0) {
      lines.push('If I invested that instead at an assumed ' + formatPercent(s.rate) + ' average annual return:');
      for (var i = 0; i < s.compare.length; i++) {
        var row = s.compare[i];
        if (row.years === 1) continue;
        lines.push('• ' + row.years + ' years: ' + formatMoney0(row.futureValue) +
          ' (I put in ' + formatMoney(row.contributed) + ')');
      }
      if (s.years === 1) {
        lines.push('• 1 year: ' + formatMoney(s.futureValue) + ' (I put in ' + formatMoney(s.contributed) + ')');
      }
      lines.push('That’s ' + formatMoney0(s.tenYearFutureValue) + ' in 10 years if I don’t cancel.');
    } else {
      lines.push('No subscriptions added yet — add one to see what it could become.');
    }
    lines.push('Calculate yours free (no sign-up): ' + SITE_URL + s.hash);
    return lines.join('\n');
  }

  return {
    VERSION: VERSION,
    SITE_URL: SITE_URL,
    PRESETS: PRESETS,
    ALLOWED_YEARS: ALLOWED_YEARS,
    DEFAULT_YEARS: DEFAULT_YEARS,
    RATE_MIN: RATE_MIN,
    RATE_MAX: RATE_MAX,
    RATE_DEFAULT: RATE_DEFAULT,
    MAX_ITEMS: MAX_ITEMS,
    MAX_AMOUNT: MAX_AMOUNT,
    MAX_NAME: MAX_NAME,
    EQUIV_FLIGHT_COST: EQUIV_FLIGHT_COST,
    EQUIV_MONTHLY_ESSENTIALS: EQUIV_MONTHLY_ESSENTIALS,

    roundCents: roundCents,
    parseAmount: parseAmount,
    isValidAmount: isValidAmount,
    normalizeName: normalizeName,
    normalizeYears: normalizeYears,
    normalizeRate: normalizeRate,
    autoNameForAmount: autoNameForAmount,
    presetForItem: presetForItem,
    sanitizeItems: sanitizeItems,

    monthlyTotal: monthlyTotal,
    annualTotal: annualTotal,
    totalContributions: totalContributions,
    futureValue: futureValue,
    growth: growth,
    compare: compare,
    curve: curve,

    formatMoney: formatMoney,
    formatMoney0: formatMoney0,
    formatCompact: formatCompact,
    formatPercent: formatPercent,

    buildEquivalence: buildEquivalence,
    equivalenceText: equivalenceText,

    defaultState: defaultState,
    cloneItems: cloneItems,
    buildHash: buildHash,
    parseHash: parseHash,
    summary: summary,
    buildShareText: buildShareText
  };
});
