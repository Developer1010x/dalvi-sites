/* ─────────────────────────────────────────────────────────────────────────
   Catalogue filtering and search.

   Drives both the imported-furniture grid (347 cards) and the stone register
   (18 rows) from the same code. It reads the data- attributes the generator
   bakes into each item, so nothing here needs to know what a product is.

   Markup contract
   ───────────────
   A container marked data-catalogue holds items marked data-search (a
   lowercased haystack) and optionally data-category / data-tier.

     <div data-catalogue="imported">
       <input data-cat-search>                        text box (optional)
       <button data-cat-filter="Sofas" aria-pressed>  a filter chip (optional)
       <p data-cat-count aria-live="polite">          live result count
       <div data-cat-empty hidden>                    shown when nothing matches
       <ul> <li data-search="…" data-category="…">    the items
     </div>

   Design notes
   ────────────
   - Items are hidden with the `hidden` attribute, not by rebuilding the DOM,
     so the browser keeps the already-decoded images and scroll stays stable.
   - Search is debounced and runs against a precomputed string, so typing
     stays responsive across several hundred items on a mid-range phone.
   - The filter state is mirrored into the URL so a buyer can send a colleague
     a link to "the sofas" and have it open filtered.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  function init(root) {
    var name = root.getAttribute('data-catalogue') || 'catalogue';
    var items = Array.prototype.slice.call(root.querySelectorAll('[data-search]'));
    if (!items.length) return;

    var input = root.querySelector('[data-cat-search]');
    var chips = Array.prototype.slice.call(root.querySelectorAll('[data-cat-filter]'));
    var countEl = root.querySelector('[data-cat-count]');
    var emptyEl = root.querySelector('[data-cat-empty]');
    var clearEl = root.querySelector('[data-cat-clear]');

    /* Read once. Touching the DOM inside the filter loop is what makes these slow. */
    var index = items.map(function (el) {
      return {
        el: el,
        text: (el.getAttribute('data-search') || '').toLowerCase(),
        product: el.getAttribute('data-product') || null,
        category: el.getAttribute('data-category') || '',
        cat: '',
        /* a table row's controls live in the row; a card's in the card */
        row: el,
      };
    });
    index.forEach(function (r) { r.cat = norm(r.category); });

    /* total distinct products, computed once */
    var seenProducts = {}, total = 0;
    index.forEach(function (r) {
      if (!r.product) { total++; return; }
      if (!seenProducts[r.product]) { seenProducts[r.product] = 1; total++; }
    });

    var state = { q: '', category: 'all' };

    function norm(v) {
      return String(v || '').toLowerCase().replace(/&amp;/g, '&').replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }

    function matches(rec) {
      if (state.category !== 'all' && rec.cat !== norm(state.category)) return false;
      if (!state.q) return true;
      /* every word must appear somewhere — "black granite" should narrow, not widen */
      var words = state.q.split(/\s+/);
      for (var i = 0; i < words.length; i++) {
        if (rec.text.indexOf(words[i]) === -1) return false;
      }
      return true;
    }

    function apply() {
      var shown = 0;
      /* A product can be present twice — once as a card, once as a table row,
         with CSS choosing which the reader sees. Count products, not nodes. */
      var counted = {};
      for (var i = 0; i < index.length; i++) {
        var ok = matches(index[i]);
        if (ok) {
          var key = index[i].product;
          if (!key) shown++;
          else if (!counted[key]) { counted[key] = 1; shown++; }
        }
        /* only touch the DOM when the state actually changed */
        if (index[i].row.hidden === ok) index[i].row.hidden = !ok;
      }

      if (countEl) {
        countEl.textContent = shown === total
          ? String(total) + ' ' + (countEl.getAttribute('data-noun') || 'items')
          : shown + ' of ' + total + ' ' +
            (countEl.getAttribute('data-noun') || 'items');
      }
      if (emptyEl) emptyEl.hidden = shown !== 0;
      if (clearEl) clearEl.hidden = !(state.q || state.category !== 'all');

      chips.forEach(function (c) {
        var on = norm(c.getAttribute('data-cat-filter') || 'all') === norm(state.category);
        c.setAttribute('aria-pressed', String(on));
      });

      syncUrl();
    }

    function syncUrl() {
      if (!window.history || !history.replaceState) return;
      var p = new URLSearchParams(location.search);
      if (state.category !== 'all') p.set('c', state.category); else p.delete('c');
      if (state.q) p.set('q', state.q); else p.delete('q');
      var qs = p.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }

    function readUrl() {
      var p = new URLSearchParams(location.search);
      var c = p.get('c');
      if (c && chips.some(function (x) { return norm(x.getAttribute('data-cat-filter')) === norm(c); })) {
        state.category = c;
      }
      var q = p.get('q');
      if (q) {
        state.q = q.toLowerCase().trim();
        if (input) input.value = q;
      }
    }

    var timer = null;
    if (input) {
      input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.q = input.value.toLowerCase().trim();
          apply();
        }, 120);
      });
      /* Escape clears the box, which is what people expect of a search field */
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && input.value) {
          input.value = '';
          state.q = '';
          apply();
        }
      });
    }

    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var v = c.getAttribute('data-cat-filter') || 'all';
        state.category = (norm(state.category) === norm(v)) ? 'all' : v;
        apply();
      });
    });

    if (clearEl) {
      clearEl.addEventListener('click', function () {
        state.q = '';
        state.category = 'all';
        if (input) input.value = '';
        apply();
        if (input) input.focus();
      });
    }

    readUrl();
    apply();

    root.setAttribute('data-catalogue-ready', name);
  }

  /* ── Expandable records ───────────────────────────────────────────────────
     One delegated listener, not one per control. Each stone has TWO controls
     that open the same record — a card below 52em and a table row above it —
     and per-element handlers on both meant a single tap could toggle the same
     record twice and land back where it started.
     ───────────────────────────────────────────────────────────────────────── */

  function initDisclosure() {
    /* see site.js: a page that ships its own disclosure logic owns it */
    var own = document.documentElement.getAttribute('data-own') || '';
    if (own.split(/\s+/).indexOf('disclosure') > -1) return;
    if (window.__dalviDisclosure) return;
    window.__dalviDisclosure = true;

    document.addEventListener('click', function (e) {
      if (e.__dalviHandled) return;

      var btn = e.target.closest('[aria-controls][aria-expanded]');
      if (!btn) return;
      /* site.js owns the navigation control. */
      if (btn.hasAttribute('data-menu-btn') || btn.hasAttribute('data-nav-toggle')) return;

      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (!panel) return;
      if (panel.classList.contains('nav__panel') || panel.hasAttribute('data-drawer')) return;

      e.__dalviHandled = true;
      e.preventDefault();

      var open = panel.hasAttribute('hidden');

      if (open) {
        /* one record open at a time keeps a long register readable */
        document.querySelectorAll('.dossier:not([hidden])').forEach(function (o) {
          if (o === panel) return;
          o.setAttribute('hidden', '');
        });
        document.querySelectorAll('[aria-expanded="true"][aria-controls]').forEach(function (o) {
          if (o.hasAttribute('data-menu-btn') || o.hasAttribute('data-nav-toggle')) return;
          if (o.getAttribute('aria-controls') === btn.getAttribute('aria-controls')) return;
          o.setAttribute('aria-expanded', 'false');
        });
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', '');
      }

      /* both controls for this record share its state */
      document.querySelectorAll('[aria-controls="' + btn.getAttribute('aria-controls') + '"]')
        .forEach(function (c) { c.setAttribute('aria-expanded', String(open)); });

      if (open && panel.scrollIntoView) {
        panel.scrollIntoView({ block: 'nearest', behavior: prefersReduced() ? 'auto' : 'smooth' });
      }
    });

    /* a close control inside a record */
    document.addEventListener('click', function (e) {
      var close = e.target.closest('.dossier__close');
      if (!close || e.__dalviHandled) return;
      e.__dalviHandled = true;
      var panel = document.getElementById(close.getAttribute('aria-controls')) ||
                  close.closest('.dossier');
      if (!panel) return;
      panel.setAttribute('hidden', '');
      document.querySelectorAll('[aria-controls="' + panel.id + '"]')
        .forEach(function (c) { c.setAttribute('aria-expanded', 'false'); });
    });
  }

  function prefersReduced() {
    return window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* Deep link: /products.html#dossier-absolute-black opens that record */
  function openFromHash() {
    if (!location.hash) return;
    var target = document.querySelector('[aria-controls="' + location.hash.slice(1) + '"]');
    if (target && target.getAttribute('aria-expanded') !== 'true') target.click();
  }

  function boot() {
    var pageOwn = document.documentElement.getAttribute('data-own') || '';
    if (pageOwn.split(/\s+/).indexOf('filter') > -1) return initDisclosure();
    document.querySelectorAll('[data-catalogue]').forEach(function (r) {
      try { init(r); } catch (e) { console.warn('[catalogue] init failed', e); }
    });
    try { initDisclosure(); } catch (e) { console.warn('[catalogue] disclosure failed', e); }
    try { openFromHash(); } catch (e) { /* a bad hash is not worth an error */ }
    window.addEventListener('hashchange', openFromHash);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
