/* ==========================================================
   site.js — shared across every page
   Page-specific scripts stay inline in each HTML file.
   ========================================================== */

/* Page entry fade + scroll reveal */
(function(){
  var mql = window.matchMedia('(prefers-reduced-motion: reduce)');
  var entries = document.querySelectorAll('.entry');
  if (!mql.matches) {
    requestAnimationFrame(function(){
      entries.forEach(function(el){ el.classList.add('play'); });
    });
  } else {
    entries.forEach(function(el){ el.classList.add('play'); });
  }
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (!mql.matches && 'IntersectionObserver' in window) {
    // desktop detail pages: right-column items already above the 85% line on load show at once,
    // so the page opens with only the left text animating (900px and below keeps the scroll reveal)
    if (window.matchMedia('(min-width: 901px)').matches) {
      var line = window.innerHeight * 0.85;
      reveals = reveals.filter(function(el){
        if (el.closest('.detail-media') && el.getBoundingClientRect().top < line) { el.classList.remove('reveal'); return false; }
        return true;
      });
    }
    // items arriving together play top to bottom (left to right on one row), 120ms apart, up to 8 in sequence
    // except masonry gallery images: those within ROW px of the same height share one step, so a row never sweeps sideways
    var STAGGER = 120, MAX_STEPS = 7, ROW = 24;
    var obs = new IntersectionObserver(function(items){
      var step = -1, rowTop = null;
      items.filter(function(e){ return e.isIntersecting; }).sort(function(a, b){
        return (a.boundingClientRect.top - b.boundingClientRect.top) || (a.boundingClientRect.left - b.boundingClientRect.left);
      }).forEach(function(e){
        var el = e.target, top = e.boundingClientRect.top;
        var inGallery = el.matches('.graphic-gallery img');
        if (inGallery && rowTop !== null && top - rowTop < ROW) { /* same row: keep step */ }
        else { step++; rowTop = inGallery ? top : null; }
        var delay = Math.min(step, MAX_STEPS) * STAGGER;
        obs.unobserve(el);
        el.style.transitionDelay = delay + 'ms';
        el.classList.add('in');
        // once shown, drop the reveal styles so the element's own transitions (e.g. card hover) apply again
        var dur = parseFloat(getComputedStyle(el).transitionDuration) * 1000; // per element: the gallery runs longer
        setTimeout(function(){ el.classList.remove('reveal', 'in'); el.style.transitionDelay = ''; }, delay + dur);
      });
    }, { rootMargin: '0px 0px 60px 0px' });
    reveals.forEach(function(el){ obs.observe(el); });
  } else {
    reveals.forEach(function(el){ el.classList.add('in'); });
  }
})();

/* Mobile nav toggle (called from the button's inline onclick) */
function toggleMobileNav(){
  var menu = document.getElementById('navMobileMenu');
  var btn = document.getElementById('navMobileToggle');
  if (!menu || !btn) return;
  var isOpen = menu.classList.toggle('open');
  btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  btn.textContent = isOpen ? '\u00d7' : '+';
}
document.addEventListener('click', function(e){
  var menu = document.getElementById('navMobileMenu');
  var btn = document.getElementById('navMobileToggle');
  if (!menu || !btn) return;
  if (menu.classList.contains('open') && !menu.contains(e.target) && e.target !== btn) {
    menu.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.textContent = '+';
  }
});

/* Video playback: autoplay handles startup, this only pauses off-screen clips */
(function(){
  var vids = document.querySelectorAll('video.lazy-video');
  // reduced motion: no autoplay, but controls so the visitor can still choose to watch
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    vids.forEach(function(v){ v.removeAttribute('autoplay'); v.pause(); v.controls = true; });
    return;
  }
  if (!vids.length || !('IntersectionObserver' in window)) return;
  var obs = new IntersectionObserver(function(items){
    items.forEach(function(e){
      var v = e.target;
      if (e.isIntersecting) {
        if (v.paused) v.play().catch(function(){});
      } else if (!v.paused) {
        v.pause();
      }
    });
  }, { threshold: 0.1 });
  vids.forEach(function(v){ obs.observe(v); });
})();

/* Scroll depth tracking (Umami)
   Fires 'scroll-depth' at 25 / 50 / 75 / 100 percent, once per context.
   On the homepage the context switches with the Product / Graphic tabs. */
var setScrollContext;
(function(){
  var MARKS = [25, 50, 75, 100];
  var file = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  var context = (file === '' || file === 'index') ? 'home-product' : file;
  var reached = {};

  function check(){
    var doc = document.documentElement;
    var scrollable = doc.scrollHeight - window.innerHeight;
    if (scrollable <= 0) return;
    var pct = ((window.pageYOffset || doc.scrollTop) / scrollable) * 100;
    MARKS.forEach(function(m){
      if (pct >= m && !reached[m]) {
        reached[m] = true;
        if (window.umami) umami.track('scroll-depth', { page: context, depth: m });
      }
    });
  }

  setScrollContext = function(next){
    if (next === context) return;
    context = next;
    reached = {};
    check();
  };

  var ticking = false;
  window.addEventListener('scroll', function(){
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function(){ ticking = false; check(); });
  }, { passive: true });
  window.addEventListener('resize', check, { passive: true });
})();

/* Gallery images: drop the skeleton once each image has actually loaded */
(function(){
  var imgs = document.querySelectorAll('.graphic-gallery img');
  if (!imgs.length) return;
  imgs.forEach(function(img){
    if (img.complete && img.naturalWidth) { img.classList.add('loaded'); return; }
    img.addEventListener('load', function(){ img.classList.add('loaded'); }, { once: true });
    img.addEventListener('error', function(){ img.classList.add('loaded'); }, { once: true });
  });
})();

/* Detail pages: the Open to Work pill shows the section in view; hover always rolls back to "Open to Work" */
(function () {
  var media = document.querySelector('.detail-media');
  var cta = document.querySelector('.nav-cta');
  var stack = cta && cta.querySelector('.cta-stack');
  if (!media || !stack) return;
  var DEFAULT = 'Open to Work';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // each [data-label] starts a section that runs until the next one
  var starts = Array.prototype.slice.call(media.querySelectorAll('[data-label]'));
  var shown = DEFAULT, wanted = DEFAULT, busy = false, ticking = false;
  function textW(text) {
    var probe = document.createElement('span');
    probe.textContent = text;
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
    cta.appendChild(probe);
    var w = probe.getBoundingClientRect().width;
    cta.removeChild(probe);
    return w;
  }
  var pad = cta.offsetWidth - textW(DEFAULT);
  function widthFor(text) { return Math.ceil(textW(text) + pad); }
  function render(cur) {
    stack.innerHTML = '<span></span><span></span>';
    stack.firstChild.textContent = cur; stack.lastChild.textContent = DEFAULT;
  }
  cta.style.width = widthFor(DEFAULT) + 'px';
  requestAnimationFrame(function () { cta.classList.add('sized'); });
  function go(text) {
    if (busy || text === shown) return;
    cta.style.width = widthFor(text) + 'px';
    cta.setAttribute('aria-label', DEFAULT);
    if (reduce) { render(text); shown = text; return; }
    busy = true;
    stack.innerHTML = '<span></span><span></span>';
    stack.firstChild.textContent = shown; stack.lastChild.textContent = text;
    void stack.offsetWidth;
    stack.classList.add('swap');
    setTimeout(function () {
      stack.classList.add('reset'); stack.classList.remove('swap');
      render(text); shown = text;
      void stack.offsetWidth; stack.classList.remove('reset');
      busy = false;
      if (wanted !== shown) go(wanted);
    }, 420);
  }
  function update() {
    ticking = false;
    var line = cta.getBoundingClientRect().bottom + 40;
    var hit = 0;
    for (var i = 0; i < starts.length; i++) {
      if (starts[i].getBoundingClientRect().top <= line) hit = i; else break;
    }
    wanted = starts.length ? starts[hit].getAttribute('data-label') : DEFAULT;
    go(wanted);
  }
  cta.addEventListener('mouseenter', function () { cta.style.width = Math.max(widthFor(shown), widthFor(DEFAULT)) + 'px'; });
  cta.addEventListener('mouseleave', function () { cta.style.width = widthFor(shown) + 'px'; });
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();

/* Detail pages: explain the pill with a tooltip for 3 seconds on entry */
(function () {
  if (!document.querySelector('.detail-media')) return;
  var right = document.querySelector('.nav-right');
  if (!right) return;
  // only once per visit (browser tab session)
  try {
    if (sessionStorage.getItem('ctaHintSeen')) return;
    sessionStorage.setItem('ctaHintSeen', '1');
  } catch (e) {}
  var hint = document.createElement('div');
  hint.className = 'cta-hint';
  hint.setAttribute('role', 'status');
  hint.innerHTML = 'This button shows<br>the section you are viewing';
  right.appendChild(hint);
  var cta = right.querySelector('.nav-cta');
  if (cta) {
    var rr = right.getBoundingClientRect(), cr = cta.getBoundingClientRect();
    hint.style.setProperty('--arrow-right', Math.round(rr.right - (cr.left + cr.width / 2) - 6) + 'px');
  }
  setTimeout(function () { hint.classList.add('show'); }, 600);
  setTimeout(function () { hint.classList.remove('show'); }, 3600);
  setTimeout(function () { hint.remove(); }, 4000);
})();

/* Homepage hero: click the name to spin it once in 3D */
(function () {
  var name = document.querySelector('.hero-name');
  if (!name) return;
  var inner = name.querySelector('.hero-name-inner');
  function spin() {
    name.classList.remove('spin');
    void inner.offsetWidth;
    name.classList.add('spin');
  }
  name.addEventListener('click', spin);
  name.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spin(); }
  });
  inner.addEventListener('animationend', function () { name.classList.remove('spin'); });
  // spin once on its own after the name has faded in
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(spin, 800);
})();

/* Detail pages: the floating prev/next pill stops just above the footer instead of covering it */
(function () {
  var pill = document.querySelector('.detail-nav');
  var footer = document.querySelector('.bottom-sheet');
  if (!pill || !footer) return;
  var GAP = 24, ticking = false;
  function update() {
    ticking = false;
    var overlap = window.innerHeight - footer.getBoundingClientRect().top;
    pill.style.bottom = Math.max(GAP, overlap + GAP) + 'px';
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();

/* Key word motion: [data-bold-motion] groups grow bold letter by letter.
   Groups on a page play in order, each starting `gap` ms after the previous one. */
(function () {
  var groups = document.querySelectorAll('[data-bold-motion]');
  if (!groups.length || !('animate' in Element.prototype)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var T = { dur: 400, stagger: 40, delay: 300, gap: 650, from: 600, to: 800, lift: 4, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' };
  var frames = [
    { offset: 0,   fontWeight: T.from, transform: 'translateY(0)' },
    { offset: 0.5, transform: 'translateY(' + (-T.lift) + 'px)' },
    { offset: 1,   fontWeight: T.to, transform: 'translateY(0)' }
  ];
  groups.forEach(function (group, g) {
    group.querySelectorAll('.kw-l').forEach(function (letter, i) {
      letter.animate(frames, { duration: T.dur, delay: T.delay + g * T.gap + i * T.stagger, easing: T.ease, fill: 'both' });
    });
  });
})();

/* Image lightbox: click to enlarge, arrows / keys / swipe move through the page's images */
(function () {
  var imgs = Array.prototype.slice.call(document.querySelectorAll('.detail-hero-img img, .gallery-img img, .hscroll-item img, .graphic-gallery img'));
  if (!imgs.length) return;
  var box = document.createElement('div');
  box.className = 'lightbox';
  box.innerHTML = '<div class="lb-stage"><img alt=""><div class="detail-nav lb-nav"><button class="detail-arrow detail-arrow--prev lb-prev" aria-label="Previous"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button><button class="detail-arrow detail-arrow--next lb-next" aria-label="Next"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></button></div></div>';
  document.body.appendChild(box);
  var view = box.querySelector('img'), nav = box.querySelector('.lb-nav'), idx = 0, timer;
  // arrows fade out after 3s without mouse movement, and come back on move or touch
  function wake() {
    nav.classList.remove('idle'); clearTimeout(timer);
    timer = setTimeout(function () { if (!nav.matches(':hover')) nav.classList.add('idle'); }, 3000);
  }
  box.addEventListener('mousemove', wake);
  box.addEventListener('touchstart', wake, { passive: true });
  function show(i) { idx = (i + imgs.length) % imgs.length; view.src = imgs[idx].currentSrc || imgs[idx].src; }
  function close() { box.classList.remove('open'); }
  imgs.forEach(function (img, i) {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', function () { show(i); box.classList.add('open'); wake(); });
  });
  box.addEventListener('click', function (e) {
    if (e.target.closest('.lb-prev')) show(idx - 1);
    else if (e.target.closest('.lb-next')) show(idx + 1);
    else if (e.target !== view && !e.target.closest('.lb-nav')) close();
  });
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });
  var x0;
  box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
  });
})();
