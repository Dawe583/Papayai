/* Premium UI orchestration. Capability tiers reduce cost, never behavior. */
window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var root = document.documentElement;
  var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
  var cancelRaf = window.cancelAnimationFrame || clearTimeout;
  var controlSelector = 'button,a,summary,input,textarea,select,[role="button"],[tabindex],.slot,.mod,.pill,.q-btn,.neu-btn,.lg-btn,.q-polozka';
  var revealSelector = '.q-karta,.neu-card,.lg-card,.stat,.item,.list > .row,.q-polozka,.pr-card,.deska-bok,.stats';
  var chartSelector = '.bars,.chart,.graf,.kresba,.pr-bars,.q-graf,svg[role="img"]';
  var interactiveCardSelector = '.q-karta[data-go],.neu-card[data-go],.lg-card[data-go],.item[data-go],.q-polozka,.pr-card[data-go]';
  var decorated = typeof WeakSet === 'function' ? new WeakSet() : null;
  var observed = typeof WeakSet === 'function' ? new WeakSet() : null;
  var observer = null;
  var pointerFrame = 0;
  var pointerTarget = null;

  function media(query) {
    try { return !!(window.matchMedia && window.matchMedia(query).matches); }
    catch (error) { return false; }
  }

  function number(value, fallback) {
    value = Number(value);
    return isFinite(value) && value > 0 ? value : fallback;
  }

  function schopnosti() {
    var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
    return {
      motion: !media('(prefers-reduced-motion: reduce)'),
      hover: media('(hover: hover) and (pointer: fine)'),
      cores: number(navigator.hardwareConcurrency, 4),
      memory: number(navigator.deviceMemory, 4),
      saveData: !!connection.saveData
    };
  }

  function trida(caps) {
    caps = caps || schopnosti();
    if (!caps.motion || caps.saveData || caps.cores <= 2 || caps.memory <= 2) return 'safe';
    if (!caps.hover || caps.cores < 6 || caps.memory < 6) return 'lite';
    return 'full';
  }

  function closest(node, selector) {
    while (node && node !== document) {
      if (node.matches && node.matches(selector)) return node;
      node = node.parentNode;
    }
    return null;
  }

  function each(rootNode, selector, fn) {
    if (!rootNode) return;
    if (rootNode.matches && rootNode.matches(selector)) fn(rootNode);
    if (!rootNode.querySelectorAll) return;
    var nodes = rootNode.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) fn(nodes[i], i);
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    var box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  }

  function reveal(el, order) {
    if (!el || (decorated && decorated.has(el))) return;
    if (decorated) decorated.add(el);
    el.classList.add('fx-reveal');
    el.style.setProperty('--fx-order', String(Math.min(order || 0, 4)));
    if (observer) {
      if (!observed || !observed.has(el)) {
        if (observed) observed.add(el);
        observer.observe(el);
      }
    } else {
      el.classList.add('fx-seen');
    }
  }

  function chart(el) {
    if (!el) return;
    el.classList.add('fx-chart');
    reveal(el, 0);
  }

  function decorate(container) {
    var order = 0;
    each(container || document, revealSelector, function (el) {
      reveal(el, order++ % 5);
      if (el.matches && el.matches(interactiveCardSelector)) el.setAttribute('data-fx-interactive', '');
    });
    each(container || document, chartSelector, chart);
  }

  function seen(entries) {
    for (var i = 0; i < entries.length; i++) {
      if (!entries[i].isIntersecting) continue;
      var el = entries[i].target;
      el.classList.add('fx-seen');
      observer.unobserve(el);
    }
  }

  function press(el) {
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    el.classList.add('fx-pressed');
  }

  function wave(el, event) {
    if (!el || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '')) return;
    var box = el.getBoundingClientRect();
    if (!box.width || !box.height) return;
    var x = event && isFinite(event.clientX) && event.clientX ? event.clientX - box.left : box.width / 2;
    var y = event && isFinite(event.clientY) && event.clientY ? event.clientY - box.top : box.height / 2;
    var mark = document.createElement('i');
    mark.className = 'fx-wave';
    mark.setAttribute('aria-hidden', 'true');
    mark.style.setProperty('--fx-wave-x', x + 'px');
    mark.style.setProperty('--fx-wave-y', y + 'px');
    el.classList.add('fx-wave-host');
    el.appendChild(mark);
    setTimeout(function () {
      if (mark.parentNode) mark.parentNode.removeChild(mark);
    }, 340);
  }

  function release(el, confirm) {
    if (!el) return;
    el.classList.remove('fx-pressed');
    if (!confirm) return;
    el.classList.remove('fx-activated');
    void el.offsetWidth;
    el.classList.add('fx-activated');
    setTimeout(function () { el.classList.remove('fx-activated'); }, 260);
  }

  function pointerDown(event) {
    var el = closest(event.target, controlSelector);
    if (!el) return;
    pointerTarget = el;
    press(el);
    wave(el, event);
  }

  function pointerUp(event) {
    var el = pointerTarget || closest(event.target, controlSelector);
    pointerTarget = null;
    release(el, event.type !== 'pointercancel' && event.type !== 'touchcancel');
  }

  function keyboardDown(event) {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    var el = closest(event.target, controlSelector);
    if (!el || el.classList.contains('fx-pressed')) return;
    press(el);
    wave(el, null);
  }

  function keyboardUp(event) {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    release(closest(event.target, controlSelector), true);
  }

  function pointerMove(event) {
    if (root.dataset.fx !== 'full') return;
    var card = closest(event.target, interactiveCardSelector);
    if (!card) return;
    var x = event.clientX;
    var y = event.clientY;
    if (pointerFrame) cancelRaf(pointerFrame);
    pointerFrame = raf(function () {
      pointerFrame = 0;
      if (!isVisible(card)) return;
      var box = card.getBoundingClientRect();
      card.style.setProperty('--fx-x', (((x - box.left) / box.width) * 100).toFixed(1) + '%');
      card.style.setProperty('--fx-y', (((y - box.top) / box.height) * 100).toFixed(1) + '%');
    });
  }

  function inputChanged(event) {
    var el = event.target;
    if (!el || !el.matches || !el.matches('input,textarea,select')) return;
    el.classList.remove('fx-updated');
    void el.offsetWidth;
    el.classList.add('fx-updated');
    setTimeout(function () { el.classList.remove('fx-updated'); }, 260);
  }

  function visibility() {
    root.classList.toggle('fx-paused', document.hidden);
  }

  function obnovit() {
    root.classList.add('ui-premium');
    root.dataset.fx = trida(schopnosti());
    decorate(document);
    return root.dataset.fx;
  }

  root.classList.add('ui-premium');
  root.dataset.fx = trida(schopnosti());

  if (window.IntersectionObserver) {
    observer = new IntersectionObserver(seen, { root: null, rootMargin: '24px 0px', threshold: .04 });
  }

  if (window.PointerEvent) {
    document.addEventListener('pointerdown', pointerDown, true);
    window.addEventListener('pointerup', pointerUp, true);
    window.addEventListener('pointercancel', pointerUp, true);
    document.addEventListener('pointermove', pointerMove, { passive: true, capture: true });
  } else {
    document.addEventListener('mousedown', pointerDown, true);
    window.addEventListener('mouseup', pointerUp, true);
    document.addEventListener('touchstart', pointerDown, { passive: true, capture: true });
    window.addEventListener('touchend', pointerUp, true);
    window.addEventListener('touchcancel', pointerUp, true);
  }
  document.addEventListener('keydown', keyboardDown, true);
  document.addEventListener('keyup', keyboardUp, true);
  document.addEventListener('change', inputChanged, true);
  document.addEventListener('visibilitychange', visibility, true);

  if (window.MutationObserver) {
    new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var nodes = mutations[i].addedNodes;
        for (var j = 0; j < nodes.length; j++) {
          if (nodes[j].nodeType === 1) decorate(nodes[j]);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  if (window.matchMedia) {
    var queries = ['(prefers-reduced-motion: reduce)', '(hover: hover) and (pointer: fine)'];
    for (var q = 0; q < queries.length; q++) {
      var list = window.matchMedia(queries[q]);
      if (list.addEventListener) list.addEventListener('change', obnovit);
      else if (list.addListener) list.addListener(obnovit);
    }
  }
  var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (connection && connection.addEventListener) connection.addEventListener('change', obnovit);

  decorate(document);
  visibility();

  window.Etalon.premium = {
    trida: trida,
    schopnosti: schopnosti,
    obnovit: obnovit,
    decorate: decorate,
    press: press,
    release: release
  };
})();
