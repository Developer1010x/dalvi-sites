/* ─────────────────────────────────────────────────────────────────────────
   Shared site runtime. Reads assets/config.js (window.SITE) and wires up
   every contact affordance on the page.

   The governing rule: a contact detail that is not configured is HIDDEN,
   never shown as a placeholder. The site should look complete and honest
   whether or not the phone number has been filled in yet.

   Markup hooks
   ────────────
   <a   data-tel>          → tel: link,  removed if SITE.phone is null
   <a   data-wa>           → wa.me link, removed if SITE.whatsapp is null
   <a   data-wa="Message"> → wa.me link with that text pre-filled
   <a   data-email>        → mailto: link, removed if SITE.email is null
   <a   data-map>          → map link, removed if SITE.address.mapUrl is null
   <x   data-needs="credentials.iso9001"> → hidden unless the claim istrue
   <x   data-text="path">  → textContent from SITE, e.g. data-text="phoneDisplay"
   <x   data-needs="phone">→ element removed entirely unless SITE.phone is set
   <x   data-needs="phone|whatsapp"> → kept if ANY listed field is set
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var S = window.SITE || {};

  /* Set only after the navigation listeners are attached, never before —
     marking first and failing later would leave the menu with no handler. */
  var navInstalled = false;

  /* Resolve a dotted path against SITE: get('address.city') */
  function get(path) {
    return String(path || '').split('.').reduce(function (o, k) {
      return o == null ? null : o[k];
    }, S);
  }

  function isSet(v) {
    return v !== null && v !== undefined && v !== '' && v !== false;
  }

  /* ── Contact links ───────────────────────────────────────────────────── */

  function waLink(message) {
    if (!isSet(S.whatsapp)) return null;
    var n = String(S.whatsapp).replace(/[^0-9]/g, '');
    var base = 'https://wa.me/' + n;
    return message ? base + '?text=' + encodeURIComponent(message) : base;
  }

  /* Build a tidy, readable WhatsApp enquiry from a set of field/value pairs.
     Blank values are dropped so the business never receives a half-empty form. */
  function waMessage(title, fields) {
    var lines = ['*' + title + '*', ''];
    fields.forEach(function (f) {
      var v = (f.value == null ? '' : String(f.value)).trim();
      if (v) lines.push('*' + f.label + ':* ' + v);
    });
    lines.push('', 'Sent from ' + (S.name || 'the website'));
    return lines.join('\n');
  }

  window.SITE_UTIL = { get: get, isSet: isSet, waLink: waLink, waMessage: waMessage };

  /* ── Apply config to the DOM ─────────────────────────────────────────── */

  function drop(el) {
    /* Remove the element, and any wrapper explicitly marked as its container */
    var target = el.closest('[data-drop-with]') || el;
    if (target && target.parentNode) target.parentNode.removeChild(target);
  }

  function apply(root) {
    root = root || document;

    root.querySelectorAll('[data-tel]').forEach(function (el) {
      if (!isSet(S.phone)) return drop(el);
      el.setAttribute('href', 'tel:' + String(S.phone).replace(/[^0-9+]/g, ''));
    });

    root.querySelectorAll('[data-wa]').forEach(function (el) {
      var href = waLink(el.getAttribute('data-wa') || '');
      if (!href) return drop(el);
      el.setAttribute('href', href);
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
    });

    root.querySelectorAll('[data-email]').forEach(function (el) {
      if (!isSet(S.email)) return drop(el);
      el.setAttribute('href', 'mailto:' + S.email);
    });

    root.querySelectorAll('[data-map]').forEach(function (el) {
      var url = get('address.mapUrl');
      if (!isSet(url)) return drop(el);
      el.setAttribute('href', url);
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
    });

    root.querySelectorAll('[data-text]').forEach(function (el) {
      var v = get(el.getAttribute('data-text'));
      if (!isSet(v)) return drop(el);
      el.textContent = v;
    });

    root.querySelectorAll('[data-needs]').forEach(function (el) {
      var any = el.getAttribute('data-needs').split('|').some(function (k) {
        return isSet(get(k.trim()));
      });
      if (!any) drop(el);
    });
  }

  /* ── Structured data — helps Google show the business properly ───────── */

  function jsonLd() {
    var a = S.address || {};
    var c = S.credentials || {};
    var ids = [];
    if (isSet(c.gstin))       ids.push({ '@type': 'PropertyValue', name: 'GSTIN',            value: c.gstin });
    if (isSet(c.iecCode))     ids.push({ '@type': 'PropertyValue', name: 'IEC Code',         value: c.iecCode });
    if (isSet(c.udyamNumber)) ids.push({ '@type': 'PropertyValue', name: 'Udyam Registration', value: c.udyamNumber });

    var data = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      additionalType: 'https://schema.org/Manufacturer',
      name: S.name,
      description: S.tagline,
      url: S.origin || undefined,
      telephone: isSet(S.phone) ? S.phone : undefined,
      email: isSet(S.email) ? S.email : undefined,
      foundingDate: isSet(S.foundedYear) ? String(S.foundedYear) : undefined,
      identifier: ids,
      address: {
        '@type': 'PostalAddress',
        streetAddress: [a.line1, a.line2].filter(isSet).join(', ') || undefined,
        addressLocality: a.city || undefined,
        addressRegion: a.state || undefined,
        postalCode: a.pin || undefined,
        addressCountry: a.country || undefined,
      },
      geo: isSet(a.lat) && isSet(a.lng)
        ? { '@type': 'GeoCoordinates', latitude: a.lat, longitude: a.lng }
        : undefined,
      openingHoursSpecification: (S.hours || [])
        .filter(function (h) { return isSet(h.open); })
        .map(function (h) {
          return {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: h.days, opens: h.open, closes: h.close,
          };
        }),
      sameAs: Object.values(S.social || {}).filter(isSet),
      /* Only asserted when genuinely held — see credentials.iso9001 in config.js */
      hasCredential: c.iso9001
        ? { '@type': 'EducationalOccupationalCredential',
            credentialCategory: 'certification', name: 'ISO 9001:2015' }
        : undefined,
      areaServed: [
        { '@type': 'Country', name: 'India' },
        { '@type': 'AdministrativeArea', name: 'Worldwide (export)' },
      ],
    };

    var json = JSON.stringify(data, function (k, v) {
      if (v === undefined) return undefined;
      if (Array.isArray(v) && !v.length) return undefined;
      if (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) return undefined;
      return v;
    });

    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = json;
    document.head.appendChild(s);
  }

  /* ── Theme ───────────────────────────────────────────────────────────── */

  function theme() {
    var root = document.documentElement;
    var KEY = 'dalvi-theme';

    function set(mode, persist) {
      if (mode) root.setAttribute('data-theme', mode);
      else root.removeAttribute('data-theme');
      if (persist) {
        if (mode) localStorage.setItem(KEY, mode);
        else localStorage.removeItem(KEY);
      }
      document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
        var dark = mode
          ? mode === 'dark'
          : matchMedia('(prefers-color-scheme: dark)').matches;
        b.setAttribute('aria-pressed', String(dark));
        b.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      });
    }

    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
    set(saved, false);

    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
        var cur = root.getAttribute('data-theme') || (sysDark ? 'dark' : 'light');
        set(cur === 'dark' ? 'light' : 'dark', true);
      });
    });
  }

  /* ── Year stamps ─────────────────────────────────────────────────────── */

  function years() {
    var now = new Date().getFullYear();
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = String(now);
    });
    if (isSet(S.foundedYear)) {
      document.querySelectorAll('[data-years-trading]').forEach(function (el) {
        el.textContent = String(now - S.foundedYear);
      });
    }
  }


  /* ── Navigation ───────────────────────────────────────────────────────────
     Two patterns exist across the sites and both are handled here:
       Stones     [data-menu-btn]   -> #nav-panel        (inline disclosure)
       Furnitures [data-nav-toggle] -> [data-drawer]     (modal dialog + scrim)
     Below the nav breakpoint this is the ONLY way to reach the other pages,
     so it has to work with a mouse, a keyboard and a screen reader.
     ───────────────────────────────────────────────────────────────────────── */

  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),' +
                  'select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  /* A page may ship its own behaviour inline — the stone register and the
     enquiry desk both do, because they need sorting and a block list that the
     shared runtime does not implement. Where the page declares ownership, this
     module stands down rather than binding a second, competing handler. */
  function pageOwns(what) {
    var own = document.documentElement.getAttribute('data-own') || '';
    return own.split(/\s+/).indexOf(what) > -1;
  }

  function nav() {
    if (pageOwns('nav')) return;
    /* Install exactly once per document. If this ever runs twice — a second
       script tag, a re-entrant init, a page that inlines the runtime — the
       two delegated listeners would both fire on one tap, opening the menu
       and closing it again, which is indistinguishable from a dead button. */
    if (navInstalled) return;

    var lastFocus = null;

    function panelFor(btn) {
      var id = btn.getAttribute('aria-controls');
      var p = id && document.getElementById(id);
      return p || document.querySelector('[data-drawer]');
    }

    function isModal(panel) {
      return panel.hasAttribute('data-drawer') || !!panel.querySelector('[role="dialog"]');
    }

    function setOpen(btn, panel, open) {
      var modal = isModal(panel);
      btn.setAttribute('aria-expanded', String(open));
      if (open) panel.removeAttribute('hidden');
      else panel.setAttribute('hidden', '');
      panel.classList.toggle('is-open', open);
      document.documentElement.classList.toggle('nav-open', open);
      if (modal) document.body.style.overflow = open ? 'hidden' : '';

      if (open) {
        lastFocus = document.activeElement;
        var first = panel.querySelector(FOCUSABLE);
        if (first) first.focus();
      } else if (lastFocus && lastFocus.focus) {
        lastFocus.focus();
      }

      /* Confirm the panel really ended up in the state we asked for, and
         correct it on the next frame if not. A menu that silently fails to
         open is the worst outcome on a phone, where it is the only way to
         reach the rest of the site, so this costs one rAF and removes the
         whole class of failure. */
      requestAnimationFrame(function () {
        var reallyOpen = !panel.hasAttribute('hidden');
        if (reallyOpen === open) return;
        if (open) { panel.removeAttribute('hidden'); panel.classList.add('is-open'); }
        else { panel.setAttribute('hidden', ''); panel.classList.remove('is-open'); }
        btn.setAttribute('aria-expanded', String(open));
      });
    }

    function isClosed(panel) {
      if (panel.hasAttribute('hidden')) return true;
      if (panel.classList.contains('is-open')) return false;
      return getComputedStyle(panel).visibility === 'hidden' ||
             getComputedStyle(panel).display === 'none';
    }

    function openBtn() {
      return document.querySelector('[data-menu-btn][aria-expanded="true"],' +
                                    '[data-nav-toggle][aria-expanded="true"]');
    }

    /* Delegated from document rather than bound per element. Element-level
       listeners are lost if anything replaces the node, and they double up if
       two modules bind the same control. One listener cannot do either. */
    document.addEventListener('click', function (e) {
      /* One click, one handler. Several modules listen for clicks on this page
         and a control claimed by two of them toggles twice — open, then shut —
         which is indistinguishable from a dead button. The first handler to
         act marks the event; everyone else stands down. */
      if (e.__dalviHandled) return;
      var btn = e.target.closest('[data-menu-btn],[data-nav-toggle]');
      if (btn) {
        var panel = panelFor(btn);
        if (!panel) return;
        e.preventDefault();
        /* Derive the next state from the panel, not from the button's
           aria-expanded. The panel's own visibility is unambiguous; an aria
           value can be written by anything else on the page and then the
           toggle inverts for one tap and looks broken. */
        setOpen(btn, panel, isClosed(panel));
        return;
      }
      /* Closing the menu. This branch must only ever act on clicks that are
         genuinely inside the open menu or on its close control — anything
         broader and it competes with the register's own controls. */
      var open = openBtn();
      if (!open) return;
      var panel2 = panelFor(open);
      if (!panel2) return;
      var insideMenu = panel2.contains(e.target);
      var onCloseControl = !!e.target.closest('[data-drawer-close]');
      if (!insideMenu && !onCloseControl) return;
      if (onCloseControl || e.target.closest('a[href]')) {
        e.__dalviHandled = true;
        setOpen(open, panel2, false);
      }
    });

    document.addEventListener('keydown', function (e) {
      var btn = openBtn();
      if (!btn) return;
      var panel = panelFor(btn);
      if (!panel) return;
      if (e.key === 'Escape') { setOpen(btn, panel, false); return; }
      if (e.key !== 'Tab' || !isModal(panel)) return;
      var items = Array.prototype.filter.call(
        panel.querySelectorAll(FOCUSABLE),
        function (el) { return el.getClientRects().length > 0; });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    /* Resizing past the breakpoint must not leave a stuck overlay. */
    window.addEventListener('resize', function () {
      var btn = openBtn();
      if (btn && btn.getClientRects().length === 0) setOpen(btn, panelFor(btn), false);
    });

    navInstalled = true;
    document.documentElement.setAttribute('data-nav-ready', '');
  }

  /* ── Live dateline ────────────────────────────────────────────────────────
     Says whether the desk is open right now, in the business's own timezone.
     For a supplier with no phone number published yet, this is the cheapest
     honest signal that somebody is actually there.
     ───────────────────────────────────────────────────────────────────────── */

  function dateline() {
    var els = document.querySelectorAll('[data-dateline-status]');
    if (!els.length) return;

    var hours = S.hours || [];
    /* current time in the business's timezone, not the visitor's */
    var now;
    try {
      now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    } catch (e) {
      now = new Date();
    }
    var day = now.getDay();               /* 0 = Sunday */
    var mins = now.getHours() * 60 + now.getMinutes();

    function parse(t) {
      var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
      return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
    }

    /* match the day against the configured ranges, e.g. "Monday – Saturday" */
    var DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    var today = DAYS[day];
    var open = false, closes = null, opens = null;

    hours.forEach(function (h) {
      if (!h || !h.open) return;
      var label = String(h.days || '').toLowerCase();
      var names = label.split(/[–—-]|\bto\b|,/).map(function (x) { return x.trim(); });
      var covered = false;
      if (names.length >= 2 && DAYS.indexOf(names[0]) > -1 && DAYS.indexOf(names[1]) > -1) {
        var a = DAYS.indexOf(names[0]), b = DAYS.indexOf(names[1]);
        covered = a <= b ? (day >= a && day <= b) : (day >= a || day <= b);
      } else {
        covered = label.indexOf(today) > -1;
      }
      if (!covered) return;
      var o = parse(h.open), c = parse(h.close);
      opens = h.open; closes = h.close;
      if (o !== null && c !== null && mins >= o && mins < c) open = true;
    });

    els.forEach(function (el) {
      el.textContent = open
        ? 'the desk is open now'
        : (opens ? 'closed now — we reply when the desk opens at ' + opens
                 : 'leave your requirement and we reply when the desk opens');
    });
    document.querySelectorAll('[data-dateline-dot]').forEach(function (d) {
      d.classList.toggle('dateline__dot--open', open);
      d.classList.toggle('dateline__dot--closed', !open);
    });
  }

  function init() {
    /* No phone, WhatsApp, email or form endpoint yet: the site is information only.
       CSS in premium.css hides the forms and enquiry buttons that could not work. */
    if (!S.phone && !S.whatsapp && !S.email && !S.formEndpoint) {
      document.documentElement.classList.add('info-only');
    }
    try { apply(); }  catch (e) { console.warn('[site] config apply failed', e); }
    try { theme(); }  catch (e) { console.warn('[site] theme failed', e); }
    try { years(); }  catch (e) { console.warn('[site] year stamp failed', e); }
    try { jsonLd(); } catch (e) { console.warn('[site] json-ld failed', e); }
    try { nav(); }      catch (e) { console.warn('[site] nav failed', e); }
    try { dateline(); } catch (e) { console.warn('[site] dateline failed', e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
