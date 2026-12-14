/* ═══════════════════════════════════════════════════════════════════════════
   MOTION — the small amount of JavaScript the reveal needs.

   Safety contract, in order of importance:

   1. If this file never runs, the page is complete and correct. Nothing is
      hidden by CSS until this script marks it, so a JS failure costs the
      animation and nothing else.
   2. Anything already on screen at boot is settled immediately, without a
      transition, so the first paint is a finished composition rather than a
      page that fades in under the reader.
   3. Under prefers-reduced-motion nothing is marked at all — the observers
      are never even created.
   4. Every observer unobserves after firing. Reveals never replay on scroll
      up, which is the tell that gives away a bolted-on animation library.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var reduce = window.matchMedia &&
               window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Section header blocks and record grids reveal. Body copy, rules, tables,
     numbers and every individual card do not — see motion.css. */
  var REVEAL = [
    '.sec-head', '.lead', '.facts', '.regtable-wrap',
    '.dossier-set', '.catalogue',
    '.chain', '.specimen', '.form-card',
  ].join(',');

  var STAGGER = '.sec-head';

  function markLoadedImages() {
    /* One delegated capture-phase listener for the whole page rather than a
       handler per <img> — this page can hold 347 of them. */
    document.addEventListener('load', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG') t.classList.add('is-loaded');
    }, true);

    /* Anything already decoded from cache never fires load. */
    document.querySelectorAll('picture img').forEach(function (img) {
      if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
      if (img.getAttribute('fetchpriority') === 'high' ||
          img.getAttribute('loading') === 'eager') {
        img.setAttribute('data-eager', '');
      }
    });
  }

  function reveals() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll(REVEAL));
    if (!nodes.length) return;

    var vh = window.innerHeight || document.documentElement.clientHeight;

    var io = ('IntersectionObserver' in window) ? new IntersectionObserver(
      function (entries, obs) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.classList.add('is-in');
          obs.unobserve(en.target);
          /* drop the compositor layer once the transition has finished */
          setTimeout(function () { en.target.classList.add('is-done'); }, 900);
        });
      },
      /* fire a little before the element's top edge reaches the fold, so the
         reader meets it already settling rather than watching it start */
      { threshold: 0, rootMargin: '0px 0px -12% 0px' }
    ) : null;

    nodes.forEach(function (el) {
      var box = el.getBoundingClientRect();
      var onScreen = box.top < vh * 0.92 && box.bottom > 0;

      if (onScreen || !io) {
        /* Already visible: settle it with no transition at all. */
        el.setAttribute('data-reveal', '');
        if (el.matches(STAGGER)) el.setAttribute('data-reveal-stagger', '');
        el.classList.add('is-in', 'is-done');
        return;
      }

      el.setAttribute('data-reveal', '');
      if (el.matches(STAGGER)) el.setAttribute('data-reveal-stagger', '');
      io.observe(el);
    });
  }


  /* Safety net. An IntersectionObserver that never fires — an element inside a
     collapsed container, a browser quirk, a display:none ancestor at boot —
     would leave content invisible forever. Nothing on a business's website is
     worth that risk, so anything still unrevealed after 3 seconds is shown
     regardless. This has never been observed to fire in testing; it exists so
     that the failure mode is "no animation" rather than "no content".        */
  function safetyNet() {
    setTimeout(function () {
      var stuck = document.querySelectorAll('[data-reveal]:not(.is-in)');
      if (!stuck.length) return;
      stuck.forEach(function (el) { el.classList.add('is-in', 'is-done'); });
      console.warn('[motion] revealed ' + stuck.length +
                   ' element(s) via the safety net; an observer did not fire');
    }, 3000);
  }

  function boot() {
    try { markLoadedImages(); } catch (e) { /* photographs still display */ }
    if (reduce) return;
    try { reveals(); safetyNet(); } catch (e) {
      /* Any failure must leave the page fully visible, never half-hidden. */
      document.querySelectorAll('[data-reveal]').forEach(function (el) {
        el.classList.add('is-in', 'is-done');
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
