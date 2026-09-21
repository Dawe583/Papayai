/* Premium UI orchestration. Capability tiers reduce cost, never behavior. */
window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var root = document.documentElement;
  var controlSelector = 'button,a,summary,[role="button"],.slot,.mod,.pill,.q-btn,.neu-btn,.lg-btn';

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


  function wave(el, event) {
    if (!el || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || '')) return;
    if (media('(prefers-reduced-motion: reduce)')) return;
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
      if (!el.querySelector('.fx-wave')) el.classList.remove('fx-wave-host');
    }, 340);
  }

  function pointerDown(event) {
    if (closest(event.target, '.q-polozka,[data-prejezd],[data-swipe]')) return;
    var el = closest(event.target, controlSelector);
    if (el && !el.disabled && el.getAttribute('aria-disabled') !== 'true') wave(el, event);
  }

  function keyboardDown(event) {
    if (event.repeat) return;
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    if (closest(event.target, '.q-polozka,[data-prejezd],[data-swipe]')) return;
    var el = closest(event.target, controlSelector);
    if (el && !el.disabled && el.getAttribute('aria-disabled') !== 'true') wave(el, null);
  }

  function visibility() {
    root.classList.toggle('fx-paused', document.hidden);
  }

  function obnovit() {
    root.classList.add('ui-premium');
    root.dataset.fx = trida(schopnosti());
    return root.dataset.fx;
  }

  root.classList.add('ui-premium');
  root.dataset.fx = trida(schopnosti());

  if (window.PointerEvent) {
    document.addEventListener('pointerdown', pointerDown, true);
  } else {
    document.addEventListener('mousedown', pointerDown, true);
    document.addEventListener('touchstart', pointerDown, { passive: true, capture: true });
  }
  document.addEventListener('keydown', keyboardDown, true);
  document.addEventListener('visibilitychange', visibility, true);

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

  visibility();

  window.Etalon.premium = {
    trida: trida,
    schopnosti: schopnosti,
    obnovit: obnovit,
    wave: wave
  };
})();
