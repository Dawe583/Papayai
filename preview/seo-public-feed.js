/* Public read model only. This module never imports auth, storage or CRM. */
window.Etalon = window.Etalon || {};
(function () {
  'use strict';
  var E = window.Etalon, MAX_BYTES = 131072, DEADLINE = 8000;
  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.keys(value).forEach(function (key) { freeze(value[key]); });
      Object.freeze(value);
    }
    return value;
  }
  var snapshot = freeze(E.seoPublic.sanitize(E.seoPublicOsivo));
  var status = snapshot ? 'ready' : 'unavailable', pending = null, etag = '', listeners = [];
  function get() { return { snapshot: snapshot, status: status }; }
  function notify() {
    listeners.slice().forEach(function (listener) {
      try { listener(get()); } catch (error) { /* A view cannot break public delivery. */ }
    });
  }
  function subscribe(listener) {
    listeners.push(listener);
    return function () { listeners = listeners.filter(function (item) { return item !== listener; }); };
  }
  function body(response, state) {
    if (state.cancelled || Number(response.headers.get('content-length') || 0) > MAX_BYTES) return Promise.reject(Error('size'));
    if (!response.body || !response.body.getReader) return Promise.reject(Error('stream'));
    var reader = response.body.getReader(), decoder = new window.TextDecoder(), size = 0, text = '';
    state.reader = reader;
    function read() {
      if (state.cancelled) return Promise.reject(Error('deadline'));
      return reader.read().then(function (part) {
        if (state.cancelled) throw Error('deadline');
        if (part.done) return JSON.parse(text + decoder.decode());
        size += part.value.byteLength;
        if (size > MAX_BYTES) { reader.cancel().catch(function () {}); throw Error('size'); }
        text += decoder.decode(part.value, { stream: true });
        return read();
      });
    }
    return read();
  }
  function time(value) { return Date.parse(value.measured_at || value.snapshot_date); }
  function refresh() {
    if (pending) return pending;
    if (!/^https?:$/.test(window.location.protocol) || !window.fetch) return Promise.resolve(get());
    var control = window.AbortController ? new window.AbortController() : null, timer;
    var state = { cancelled: false, reader: null };
    var endpoint = new URL('seo-public.json', window.location.href).href;
    var deadline = new Promise(function (resolve, reject) {
      timer = window.setTimeout(function () {
        state.cancelled = true;
        if (state.reader) state.reader.cancel().catch(function () {});
        if (control) control.abort();
        reject(Error('deadline'));
      }, DEADLINE);
    });
    var headers = { Accept: 'application/json' };
    if (etag) headers['If-None-Match'] = etag;
    var request;
    try {
      request = window.fetch(endpoint, {
        method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache',
        mode: 'same-origin', redirect: 'error',
        headers: headers, signal: control ? control.signal : undefined
      });
    } catch (error) { request = Promise.reject(error); }
    status = 'loading';
    pending = Promise.race([Promise.resolve(request).then(function (response) {
      if (state.cancelled || response.redirected || (response.url && response.url !== endpoint)) throw Error('origin');
      if (response.status === 304) {
        if (!snapshot) throw Error('missing');
        return null;
      }
      if (!response.ok) throw Error('http');
      return body(response, state).then(function (value) {
        var clean = E.seoPublic.sanitize(value);
        if (!clean || (snapshot && time(clean) < time(snapshot))) throw Error('invalid');
        return { snapshot: clean, etag: response.headers.get('etag') || '' };
      });
    }), deadline]).then(function (next) {
      if (next) {
        snapshot = freeze(next.snapshot);
        etag = /^[\x20-\x7e]{1,200}$/.test(next.etag) ? next.etag : '';
      }
      status = 'ready';
    }, function () { status = 'error'; }).then(function () {
      window.clearTimeout(timer);
      pending = null;
      notify();
      return get();
    });
    notify();
    return pending;
  }
  E.seoPublicFeed = { get: get, refresh: refresh, subscribe: subscribe };
  // Connectivity is public state. Recovery must not depend on private sync.
  if (typeof window.addEventListener === 'function') window.addEventListener('online', refresh);
}());
