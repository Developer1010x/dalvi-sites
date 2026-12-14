/* Animation layer. Every effect runs on the Web Animations API from a visible
   resting state, so if this file fails or never loads the page is complete.
   Does nothing under prefers-reduced-motion. */
(function () {
  'use strict';
  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!Element.prototype.animate || !('IntersectionObserver' in window)) return;

  var EASE = 'cubic-bezier(.16, 1, .3, 1)';
  var all = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  function play(el, frames, duration, delay) {
    return el.animate(frames, { duration: duration, delay: delay || 0, easing: EASE, fill: 'backwards' });
  }
  var rise = [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }];

  /* Logo: the pieces of the D come together. */
  function assemble(mark, delay) {
    var from = [[-14, 0], [0, -14], [14, -8], [14, 8], [0, 14], [-14, 6]];
    all('polygon', mark).forEach(function (p, i) {
      var f = from[i % from.length];
      play(p, [{ opacity: 0, transform: 'translate(' + f[0] + 'px,' + f[1] + 'px)' },
               { opacity: 1, transform: 'none' }], 800, delay + i * 70);
    });
  }
  function logo() {
    all('.brand').forEach(function (a) {
      var mark = a.querySelector('.brand__mark');
      assemble(mark, 100);
      a.addEventListener('pointerenter', function () {
        if (!mark.getAnimations || !mark.getAnimations({ subtree: true }).length) assemble(mark, 0);
      });
    });
  }

  /* Headline: each word rises out of its own line. */
  function hero() {
    var h1 = document.querySelector('main h1');
    if (!h1) return;
    if (!h1.children.length) {
      var words = h1.textContent.trim().split(/\s+/);
      h1.textContent = '';
      words.forEach(function (w, i) {
        var clip = document.createElement('span'), inner = document.createElement('span');
        clip.className = 'fx-clip';
        inner.className = 'fx-word';
        inner.textContent = w;
        clip.appendChild(inner);
        h1.appendChild(clip);
        if (i < words.length - 1) h1.appendChild(document.createTextNode(' '));
        play(inner, [{ transform: 'translateY(115%)' }, { transform: 'none' }], 900, 80 + i * 55);
      });
    }
    var block = h1.parentElement;
    all(':scope > *', block).forEach(function (el, i) {
      if (el !== h1) play(el, rise, 800, 150 + i * 120);
    });
    var media = document.querySelector('.lead__plate .plate__frame');
    if (media) {
      play(media, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 1300, 150);
      var img = media.querySelector('img');
      if (img) play(img, [{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 2200, 150);
      var saw = document.createElement('span');
      saw.className = 'fx-saw';
      saw.setAttribute('aria-hidden', 'true');
      media.appendChild(saw);
      play(saw, [{ left: '0%', opacity: 1 }, { left: '100%', opacity: 1 }], 1300, 150)
        .onfinish = function () { saw.remove(); };
    }
  }

  /* Records and cells arrive one after another as they are scrolled to. */
  function onScroll() {
    var items = all('.reg > li, .cards > *, .dossier, .tiles > .tile, .pillars > .pillar, ' +
                    '.quad__cell, .materials > *, .catalogue article.card, .facts__cell, .spec');
    var fold = window.innerHeight * 0.95;
    var io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        play(en.target, rise, 700, Math.min(n++, 7) * 80);
      });
    }, { rootMargin: '0px 0px -4% 0px' });
    items.forEach(function (el) {
      if (el.getBoundingClientRect().top > fold) io.observe(el);
    });
  }

  /* Whole-number figures count up the first time they are seen. */
  function counters() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target, text = el.textContent.trim();
        var m = /^(\d+)(%?)$/.exec(text);
        var end = +m[1], start = null;
        requestAnimationFrame(function tick(now) {
          if (start === null) start = now;
          var t = Math.min((now - start) / 1400, 1);
          el.textContent = t < 1 ? Math.round(end * (1 - Math.pow(1 - t, 3))) + m[2] : text;
          if (t < 1) requestAnimationFrame(tick);
        });
      });
    }, { threshold: 0.6 });
    all('.facts__value, .quad .dim').forEach(function (el) {
      if (!el.children.length && /^\d+%?$/.test(el.textContent.trim())) io.observe(el);
    });
  }

  /* Scroll-linked: progress bar, sliding name strip, a little photo depth. */
  function scrollLinked() {
    var bar = document.createElement('div');
    bar.className = 'fx-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    var strips = all('.fx-strip__track');
    var photo = document.querySelector('.lead__plate picture');
    var queued = false;
    function paint() {
      queued = false;
      var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
      strips.forEach(function (track) {
        var box = track.parentElement.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight) return;
        var travel = Math.max(track.scrollWidth - box.width, 0);
        var p = (window.innerHeight - box.top) / (window.innerHeight + box.height);
        p = Math.min(Math.max(p, 0), 1);
        track.style.transform = 'translate3d(' + (-travel * p) + 'px,0,0)';
      });
      if (photo && y < window.innerHeight * 1.5) photo.style.transform = 'translate3d(0,' + Math.min(y * 0.04, photo.offsetHeight * 0.045) + 'px,0) scale(1.1)';
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    paint();
  }

  /* The floor plan draws itself, line by line. */
  function plan() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        all('[pathLength]', en.target).forEach(function (el, i) {
          play(el, [{ strokeDasharray: '1 1', strokeDashoffset: 1, fillOpacity: 0 },
                    { strokeDasharray: '1 1', strokeDashoffset: 0, fillOpacity: 1 }], 900, 200 + i * 70);
        });
        all('text', en.target).forEach(function (el, i) { play(el, [{ opacity: 0 }, { opacity: 1 }], 500, 2100 + i * 120); });
      });
    });
    all('.fx-plan').forEach(function (svg) { io.observe(svg); });
  }

  [logo, hero, onScroll, counters, scrollLinked, plan].forEach(function (fn) {
    try { fn(); } catch (e) { console.warn('[fx]', e); }
  });
})();
