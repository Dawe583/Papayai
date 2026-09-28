/* Discovery and preparation run in Papayai; personal helpers deliver approved messages. */
(function () {
  'use strict';
  var E = window.Etalon, D = E.data, O = E.obrazovky;
  function arr(k) { return Array.isArray(D.db[k]) ? D.db[k] : []; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function tell(s) { if (E.app) E.app.rekni(s); }
  function id(p) { return p + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10); }
  function list(v) { return String(v || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
  // JMENO A TYP JSOU TAKY TEXT ZE ZDROJOVEHO KODU, NE LITERALY.
  // input() escapoval jen label, select() a textarea() ani jedno;
  // vsechny dnes volane misty predavaji pouhe literaly, takze to neni
  // pridana, ale rovnost s tim, jak se s textem v poli naklada jinde.
  // Parametr type se jmenuje stejne jako globalni type a to zustava.
  function input(name, label, type, required) {
    return '<label class="q-pole mt2"><span class="q-pole-napoveda">' + esc(label) + '</span><input class="q-pole-vstup" name="' + esc(name) + '" type="' + esc(type || 'text') + '"' + (required ? ' required' : '') + ' maxlength="500"></label>';
  }
  function select(name, label, options) { return '<label class="q-pole mt2"><span class="q-pole-napoveda">' + esc(label) + '</span><select class="q-pole-vstup" name="' + esc(name) + '" required>' + options + '</select></label>'; }
  function textarea(name, label) { return '<label class="q-pole mt2"><span class="q-pole-napoveda">' + esc(label) + '</span><textarea class="q-pole-vstup" name="' + esc(name) + '" rows="4" maxlength="2000"></textarea></label>'; }
  function form(kind, label, fields) { return '<details class="drawer mt2"><summary class="uchop">' + label + '</summary><form class="vnitrek" data-li-form="' + kind + '">' + fields + '<button class="q-btn plny akcent mt2" type="submit">' + label + '</button><p class="pod" data-li-result role="status"></p></form></details>'; }
  function value(f, name) { var field = f.elements.namedItem(name); return field ? String(field.value).trim() : ''; }
  function save(f, fn) {
    var result = D.zmen(fn);
    var out = f.querySelector('[data-li-result]');
    if (result === false) { out.textContent = 'Could not save. Check the connection.'; return false; }
    out.textContent = 'Saved. Papayai is synchronizing the change.';
    return true;
  }
  function normalizeProfile(s) {
    try { var u = new URL(s); if (!/^https?:$/.test(u.protocol) || !/^(www\.)?linkedin\.com$/i.test(u.hostname) || !/^\/in\/[^/]+\/?$/.test(u.pathname)) return ''; return 'https://www.linkedin.com' + u.pathname.replace(/\/$/, '').toLowerCase(); } catch (e) { return ''; }
  }
  function fillOptions(host, name, rows, label) {
    var field = host.querySelector('[name="' + name + '"]'); if (!field) return;
    var signature = rows.map(function (r) { return r.id + ':' + label(r); }).join('|');
    if (field.dataset.options === signature) { applyPendingAccount(field,rows); return; }
    var old = field.value;
    field.innerHTML = '<option value="">Choose...</option>' + rows.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(label(r)) + '</option>'; }).join('');
    if (rows.some(function (r) { return r.id === old; })) field.value = old;
    field.dataset.options = signature;
    applyPendingAccount(field,rows);
  }
  function applyPendingAccount(field,rows) {
    var pending = field.dataset.pendingAccount;
    if (pending && !field.dataset.userChanged && rows.some(function (r) { return r.id === pending; })) { field.value = pending; delete field.dataset.pendingAccount; }
  }
  var contextFields = [['osloveni','Greeting'],['firmaPopis','Company description'],['painVeta','Observed problem'],['prikladyAgend','Examples of work'],['pozorovaniSit','Observed situation'],['situaceZakaznika','Customer situation'],['sousediVycet','Relevant neighbouring businesses'],['nalez','Website finding'],['termin1','First meeting date'],['termin2','Second meeting date']];
  var backendKeys = ['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY'];
  function backendForm() {
    var labels = ['Serper API key','Google Places API key','NVIDIA Build API key'];
    return form('backend','Configure discovery backend', '<p class="pod">Only the owner of the saved discovery sender can update these credentials. They are stored in the backend vault. Leave a field empty to keep its existing value. Saved credentials are never returned here. Profile analysis uses NVIDIA Build model z-ai/glm-5.3-flash.</p><p class="pod" data-li-backend-status role="status">Configuration status has not loaded.</p>' + backendKeys.map(function (key,i) {
      return '<label class="q-pole mt2"><span class="q-pole-napoveda">' + labels[i] + '</span><input class="q-pole-vstup" name="' + key + '" type="password" autocomplete="new-password" spellcheck="false" maxlength="4096"></label>';
    }).join(''));
  }
  function backendStatus(f,status) {
    f.querySelector('[data-li-backend-status]').textContent = backendKeys.map(function (key) { return key + ': ' + (status && status[key] === true ? 'configured' : 'missing'); }).join('; ');
  }
  function backendRpc(name,body) {
    var auth = E.ucet;
    return window.fetch(auth.adresa() + '/rest/v1/rpc/' + name,{method:'POST',headers:{apikey:auth.klic(),Authorization:'Bearer ' + auth.token(),'Content-Type':'application/json'},body:JSON.stringify(body || {})}).then(function (r) {
      if (!r.ok) throw new Error('Backend configuration is unavailable (HTTP ' + r.status + '). Save your discovery sender first and use its owner account. The backend configuration migration must be installed.');
      return r.json();
    });
  }
  function setOutreachMode(account,enabled) {
    var auth=E.ucet;
    return window.fetch(auth.adresa() + '/rest/v1/rpc/li_set_outreach_mode',{method:'POST',headers:{apikey:auth.klic(),Authorization:'Bearer ' + auth.token(),'Content-Type':'application/json'},body:JSON.stringify({account_key:account,enabled:enabled})}).then(function (r) {
      if (r.status===404) {
        // SDILENA TABULKA, NE NASTAVENI JENOHRACE. Tenhle blok zapisuje
        // do li_settings a je to psani, ktere nesmi byt tiche.
        // CO: li_settings je jedna radka na klic, ne na cloveka.
        // 0015_li_schema.sql:281-285 ji ma jako (key text primary key,
        // value jsonb, note), takze on_conflict=key v tomhle requestu
        // prepise TENHLEZ globalni radek pro vsechny, kdo ho maji.
        // KDO SMI PSAT: kazdy prihlaseny, ktery je v seznamu povoleni.
        // Politika pis_li_settings je "for all to authenticated" s
        // public.je_nas() (20260926161000:233-234) a je_nas() je
        // "jsi na seznamu" (0002_prihlaseni.sql:70-82), NE "jsi to ty".
        // PROC TO NI JE OPRAVA V TOMHLE SOUBORU: pricina je politika.
        // Tady je jen vliv. Zmenit to bez rozhodnuti by znamenalo vypnout
        // prepis, coz je vetsi zloda: Lov by si nastaveni neprecetl.
        // sloupec owner_user_id na li_settings neexistuje a migrace
        // 20260926180000:180-195 ho zamerne nepridala, protoze stejne
        // limity cte server na 4 mistech (li_setting_int 0016:20-23,
        // li_remaining_budget 20260919120000:162-166, li_claim_hunt
        // 20260919120000:362-364, li_discovery_tick 20260919220000:63-64)
        // a per-ucet kopie by rozdelila strop na jedne schrance.
        // MERENO: migrace 20260926180000:194 rika, ze dnes tyhle radky
        // cte trojice cely, a plan-1.0.2.md bod 2.6 uvadi, ze David
        // muze prepsat lov Maxovi. Rozhodnuti, kdo ma psat, je
        // vlastnikovo: tasks/plan-1.0.2.md Vlna 2 bod 2.6 (a) vlastnik per
        // ucet, nebo (b) zustane sdilene a zapsane.
        var rows=[{key:'hunt_account',value:account},{key:'autopilot_hunt',value:enabled},{key:'autopilot_invite',value:enabled},{key:'autopilot_message',value:false}];
        if (enabled) rows.push({key:'autopilot_stop',value:false});
        return window.fetch(auth.adresa() + '/rest/v1/li_settings?on_conflict=key',{method:'POST',headers:{apikey:auth.klic(),Authorization:'Bearer ' + auth.token(),'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows)}).then(function (saved) {
          if (!saved.ok) throw new Error('Could not save the safe automation switches (HTTP ' + saved.status + ').');
          return window.fetch(auth.adresa() + '/rest/v1/li_accounts?id=eq.' + encodeURIComponent(account),{method:'PATCH',headers:{apikey:auth.klic(),Authorization:'Bearer ' + auth.token(),'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({autopilot:enabled})});
        }).then(function (saved) {
          if (!saved.ok) throw new Error('Could not enable the selected helper account (HTTP ' + saved.status + ').');
          return {ok:true,json:function(){return Promise.resolve({enabled:enabled,messages:false});}};
        });
      }
      return r;
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (body) {
        if (!r.ok) throw new Error(typeof body.message==='string' ? body.message.slice(0,300) : 'Could not enable automatic outreach (HTTP ' + r.status + '). Apply the latest LinkedIn migration.');
        if (body.enabled!==enabled || body.messages!==false) throw new Error('The server did not confirm the requested safe automation mode.');
        return body;
      });
    });
  }
  function loadBackendStatus(f) {
    if (!f || f.liStatusLoaded || !E.ucet || !E.ucet.token()) return;
    f.liStatusLoaded = true;
    return backendRpc('li_discovery_config_status',{}).then(function (status) { backendStatus(f,status); }).catch(function (error) { f.querySelector('[data-li-backend-status]').textContent = error.message; f.liStatusLoaded = false; });
  }
  function build(view) {
    if (view === 'nastaveni') return '<span class="lbl">Outreach provider keys</span><p class="pod mt1">Replace an expired Serper key here. The automatic discovery scheduler retries on its own; no helper restart is needed.</p>' + backendForm();
    if (view === 'automation-accounts') return form('account', 'Add sender account', input('id','Mailbox ID used by the helper', 'text', true) + input('label','Display name','text',true) + input('signature','Message signature','text',true) + input('segments','Segments, separated by commas')) + '<p class="pod">After saving, choose Use my account on your sender. Sign in to the PC helper with the same Papayai account and mailbox ID.</p>';
    if (view === 'automation-leads') return form('lead','Add lead', input('name','Full name','text',true) + input('company','Company name','text',true) + input('profile','LinkedIn profile URL','url',true) + select('account','Sender account','') + input('segment','Segment','text',true) + select('country','Country','<option value="CZ">Czechia</option><option value="SK">Slovakia</option>') + textarea('opener','Opener draft (optional)')) + form('editLead','Update lead profile', select('editLead','Lead','') + input('profile','LinkedIn profile URL','url',true) + select('editAccount','Sender account',''));
    return backendForm() + form('hunt','Save and enable automatic outreach',serviceFields() + select('huntAccount','Sender account for prepared drafts','') + '<label class="q-vlucick"><input class="q-vlucick-cil" type="checkbox" name="inzeraty"> Include job listings</label><p class="pod">Save once. Papayai then finds companies and people, verifies profiles, prepares personalized drafts, sends connection invitations and detects accepted connections. The server enforces the monthly search-provider credit cap configured in Automation settings. LinkedIn invitations stop after 100 successful sends in a rolling seven-day window. Messages are never sent before you review them. Approving a message immediately queues that exact text for your persistent helper.</p><p class="pod" data-li-hunt-state></p><button class="q-btn mt2" type="button" data-li-run-hunt>Run discovery now</button><p class="pod">Optional first test or retry. Normal discovery continues automatically on the saved schedule.</p>') +
      form('target','Save search target', '<input type="hidden" name="id">' + input('label','Target name','text',true) + input('segment','Segment','text',true) + input('keywords','Job keywords, separated by commas','text',true) + input('countries','Country codes, CZ or SK, separated by commas','text',true) + input('regions','Regions, separated by commas') + input('nace','NACE prefixes, separated by commas') + textarea('pain','Observed problem') + textarea('places','Places search queries, one per line')) + '<div data-li-targets class="q-seznam mt2"></div>' +
      form('prepare','Prepare message draft',select('lead','Lead','') + select('package','Message package','<option value="automatizace">Automation</option><option value="leadgen">Lead generation</option><option value="agenti">Agents</option><option value="weby">Websites</option>') + '<p class="pod">Enter verified context for the selected package. Missing required details prevent generation. Nothing is sent until approval.</p>' + contextFields.map(function (x) { return input(x[0],x[1]); }).join(''));
  }
  function huntDefaults(saved) {
    var defaults = E.liHuntPlan ? E.liHuntPlan.DEFAULTS : {};
    return Object.assign({}, defaults, saved || {}, {mode:saved ? (saved.mode || 'manual') : 'services',intervalHours:saved ? (saved.intervalHours || 168) : defaults.intervalHours});
  }
  function serviceFields() {
    var labels = {automatizace:'Automation routines',leadgen:'Lead generation',agenti:'Website AI agents',weby:'Websites'};
    return select('huntMode','Find prospects from','<option value="services">Our services (automatic targeting)</option><option value="manual">Saved search targets</option>') +
      '<fieldset data-li-service-fields><legend>Services to offer</legend>' + Object.keys(E.liBalicky || {}).map(function (key) { return '<label class="mt2 q-vlucick"><input class="q-vlucick-cil" type="checkbox" name="serviceIds" value="' + esc(key) + '"> ' + esc(labels[key] || key) + '</label>'; }).join(' ') + textarea('huntRegions','Regions, one per line') + '</fieldset>' +
      select('intervalHours','Repeat successful discovery','<option value="24">Every day</option><option value="72">Every 3 days</option><option value="168">Every week</option>') + '<p class="pod" data-li-plan-preview></p>';
  }
  function servicesSelected(f) { return Array.prototype.filter.call(f.querySelectorAll('[name="serviceIds"]'),function (n) { return n.checked; }).map(function (n) { return n.value; }); }
  function drawPlan(f) {
    var automatic = value(f,'huntMode') === 'services';
    f.querySelector('[data-li-service-fields]').hidden = !automatic;
    var out = f.querySelector('[data-li-plan-preview]');
    out.textContent = '';
    try {
      var plan = E.liHuntPlan && automatic ? E.liHuntPlan.preview({serviceIds:servicesSelected(f),regions:value(f,'huntRegions').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean)}) : [];
      out.textContent = automatic ? 'Search examples: ' + plan.slice(0,6).map(function (p) { return p.query; }).join('; ') : 'Papayai uses your active saved search targets below.';
    } catch (error) { out.textContent = 'Complete your search settings: ' + String(error.message || error).slice(0,300); }
  }
  function huntStatus(state, config) {
    if (!state) return 'No hunt has run yet.';
    var detail = state.detail || '';
    try { var counts = JSON.parse(detail); if (counts && typeof counts === 'object') detail = ['companies','leads','updated','drafts','profiles'].filter(function (key) { return typeof counts[key] === 'number'; }).map(function (key) { return counts[key] + ' ' + key; }).join(', ') + (typeof counts.reason === 'string' ? ('. ' + counts.reason.slice(0,300)) : ''); } catch (_) {}
    var status = state.status === 'running' ? 'Finding companies and preparing drafts' : state.status === 'failed' ? 'Discovery needs attention' : 'Discovery: ' + state.status;
    if (state.last_finished_at) status += '. Finished ' + new Date(state.last_finished_at).toLocaleString();
    if (detail) status += '. ' + detail;
    if (Date.parse(state.requested_at) > (Date.parse(state.last_started_at) || 0)) status += '. A new run is requested and is waiting for the Papayai backend.';
    else if (state.status === 'failed' && state.last_finished_at) status += '. Automatic retry after ' + new Date(Date.parse(state.last_finished_at) + 15 * 60000).toLocaleString() + '. Run discovery now can request an earlier retry after a fix.';
    else if (state.status !== 'running' && state.last_success_at) status += '. Next eligible run: ' + new Date(new Date(state.last_success_at).getTime() + Number(config.intervalHours || 168) * 3600000).toLocaleString() + ', when Hunting is enabled and the backend scheduler runs.';
    return status;
  }
  var pollTimer = null, pollHost = null, pollBusy = false;
  function pollHunt(host) {
    pollHost = host;
    if (pollTimer || pollBusy) return;
    function tick() {
      pollTimer = null;
      var h = pollHost;
      if (!h || !h.isConnected || window.location.hash !== '#automation') { pollHost = null; return; }
      var f = h.querySelector('[data-li-form="hunt"]'), auth = E.ucet;
      if (document.hidden || pollBusy || !auth || !auth.token()) { pollTimer = setTimeout(tick,10000); return; }
      pollBusy = true;
      var controller = new AbortController(), timeout = setTimeout(function () { controller.abort(); },15000);
      // Stav Lovu je od 20260926190000 radek na ucet, ne jediny sdileny
      // radek. Cte se radek toho uctu, kterym je obrazovka zabavena,
      // tedy vybraneho odesilatele; bez filtru by se ukazal stav prvniho
      // uctu, ktery odpove doplni.
      var field = f.elements.namedItem('huntAccount'), account = field ? String(field.value || '').trim() : '';
      if (!account) { clearTimeout(timeout); pollBusy = false; f.querySelector('[data-li-hunt-state]').textContent = 'Choose a sender account to see its discovery status.'; pollTimer = setTimeout(tick,10000); return; }
      window.fetch(auth.adresa() + '/rest/v1/li_hunt_state?select=status,detail,last_started_at,last_finished_at,last_success_at,requested_at&account=eq.' + encodeURIComponent(account) + '&limit=1',{signal:controller.signal,headers:{apikey:auth.klic(),Authorization:'Bearer ' + auth.token()}}).then(function (r) { if (!r.ok) throw new Error('Hunt status is unavailable. Apply the LinkedIn migrations.'); return r.json(); }).then(function (states) { if (h.isConnected) f.querySelector('[data-li-hunt-state]').textContent = huntStatus(states[0],f.liConfig || {}); }).catch(function (e) { if (h.isConnected) f.querySelector('[data-li-hunt-state]').textContent = e.message; }).finally(function () { clearTimeout(timeout); pollBusy = false; pollTimer = setTimeout(tick,10000); });
    }
    pollTimer = setTimeout(tick,0);
  }
  function requestHunt(f) {
    var auth = E.ucet;
    if (!auth || !auth.token()) return Promise.reject(new Error('Sign in to Papayai first.'));
    if (!f.liSaved) return Promise.reject(new Error('Save hunting settings before requesting discovery.'));
    if (E.liAccess && !E.liAccess.allowed()) return Promise.reject(new Error(E.liAccess.message));
    var controller = new AbortController(), timeout = setTimeout(function () { controller.abort(); },30000);
    return window.fetch(auth.adresa() + '/functions/v1/li-discovery',{method:'POST',signal:controller.signal,headers:{apikey:auth.klic(),Authorization:'Bearer ' + auth.token(),'Content-Type':'application/json'},body:JSON.stringify({action:'run'})}).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (body) {
        if (!r.ok) {
          if (r.status === 404) throw new Error('The Papayai discovery backend is not deployed. Deploy li-discovery before running research.');
          var missing = Array.isArray(body.missing) ? body.missing.filter(function (key) { return backendKeys.indexOf(key) >= 0; }) : [];
          throw new Error((typeof body.error === 'string' ? body.error.slice(0,300) : 'Could not start Papayai discovery (HTTP ' + r.status + ').') + (missing.length ? '. Configure on the backend: ' + missing.join(', ') + '.' : ''));
        }
        return body;
      });
    }).then(function (body) {
      if (body.accepted !== true || body.execution !== 'papayai_backend') throw new Error('The backend did not accept discovery. Check Hunting, Stop all and ownership of the saved sender account.');
      f.querySelector('[data-li-result]').textContent = 'Papayai accepted discovery. Follow the research status below; sending remains unchanged.';
    }).catch(function (error) {
      if (error.name === 'AbortError') throw new Error('The backend response timed out. Check discovery status before retrying; the request may already be running.');
      throw error;
    }).finally(function () { clearTimeout(timeout); });
  }
  function submit(f) {
    if (!E.ucet || !E.ucet.token || !E.ucet.token()) throw new Error('Sign in to Papayai first.');
    if (E.liAccess && !E.liAccess.allowed()) throw new Error(E.liAccess.message);
    var kind = f.dataset.liForm;
    if (kind === 'backend') {
      var values = {};
      backendKeys.forEach(function (key) { var v = value(f,key); if (v) values[key] = v; });
      if (!Object.keys(values).length) throw new Error('Enter at least one credential. Empty fields keep saved values.');
      return backendRpc('li_configure_discovery',{values:values}).then(function (status) {
        backendKeys.forEach(function (key) { f.elements.namedItem(key).value = ''; });
        backendStatus(f,status);
        f.querySelector('[data-li-result]').textContent = 'Saved in the backend vault. Configuration presence is shown above; provider access is verified when discovery runs.';
      });
    }
    if (kind === 'account') {
      var accountId = value(f,'id').toLowerCase();
      if (!/^[a-z0-9_]{1,40}$/.test(accountId)) throw new Error('Use a mailbox ID with up to 40 lowercase letters, numbers or underscores.');
      if (arr('li_accounts').some(function (a) { return a.id === accountId; })) throw new Error('That mailbox ID already exists.');
      save(f,function (db) { db.li_accounts.push({id:accountId,label:value(f,'label'),segments:list(value(f,'segments')),active:true,autopilot:false,data:{podpis:value(f,'signature')}}); return true; });
    } else if (kind === 'lead') {
      var profile = normalizeProfile(value(f,'profile'));
      if (!profile) throw new Error('Use a LinkedIn person profile URL, for example https://www.linkedin.com/in/name.');
      if (arr('li_leads').some(function (l) { return normalizeProfile(l.linkedin_url) === profile; })) throw new Error('This LinkedIn profile is already in Leads.');
      var sender = arr('li_accounts').find(function (a) { return a.id === value(f,'account') && a.active !== false; });
      if (!sender) throw new Error('Choose an active sender account.');
      var name = value(f,'company'), norm = name.toLocaleLowerCase().replace(/\s+/g,' ').trim(), segment = value(f,'segment'), country = value(f,'country');
      save(f,function (db) {
        var company = db.li_companies.find(function (c) { return c.name_norm === norm && c.segment === segment && c.country === country; });
        if (!company) { company = {id:id('lc'),name:name,name_norm:norm,segment:segment,country:country,data:{}}; db.li_companies.push(company); }
        db.li_leads.push({id:id('ll'),company_id:company.id,full_name:value(f,'name'),linkedin_url:profile,account:sender.id,stage:'NEW',opener:value(f,'opener'),opener_status:'draft',profile_needs_review:true,reply_needs_review:false,data:{}});
        return true;
      });
    } else if (kind === 'editLead') {
      var selected = arr('li_leads').find(function (l) { return l.id === value(f,'editLead'); });
      var editedProfile = normalizeProfile(value(f,'profile'));
      var editedAccount = value(f,'editAccount');
      if (!selected || !editedProfile || !arr('li_accounts').some(function (a) { return a.id === editedAccount && a.active !== false; })) throw new Error('Choose a lead, a valid profile and an active sender.');
      if (arr('li_leads').some(function (l) { return l.id !== selected.id && normalizeProfile(l.linkedin_url) === editedProfile; })) throw new Error('This profile belongs to another lead.');
      if (arr('li_jobs').some(function (j) { return j.lead_id === selected.id && ['navrh','pending','running'].indexOf(j.status) >= 0; })) throw new Error('Cancel drafts and pending jobs in Sends, then reload after synchronization before changing the profile or sender.');
      var senderChanged = selected.account !== editedAccount;
      save(f,function () {
        selected.linkedin_url = editedProfile;
        selected.account = editedAccount;
        selected.profile_needs_review = true;
        selected.opener_status = 'draft';
        if (senderChanged) {
          selected.opener = '';
          selected.data = Object.assign({}, selected.data, {opener_has_signature:false});
          delete selected.data.kontext;
        }
        return true;
      });
      if (senderChanged) f.querySelector('[data-li-result]').textContent = 'Sender changed. The old message draft was cleared. Prepare a new draft with this sender before approving it.';
    } else if (kind === 'hunt') {
      var u = E.ucet;
      if (!u || !u.token()) throw new Error('Sign in first.');
      var config = Object.assign({}, f.liConfig || {}, {inzeraty:f.elements.namedItem('inzeraty').checked,mode:value(f,'huntMode'),intervalHours:Number(value(f,'intervalHours'))});
      if (['services','manual'].indexOf(config.mode) < 0 || [24,72,168].indexOf(config.intervalHours) < 0) throw new Error('Choose a discovery mode and interval.');
      if (!arr('li_accounts').some(function (a) { return a.id === value(f,'huntAccount') && a.active !== false; })) throw new Error('Choose an active sender account for prepared drafts.');
      config.serviceIds = servicesSelected(f);
      config.regions = value(f,'huntRegions').split(/\r?\n/).map(function (r) { return r.trim(); }).filter(Boolean);
      if (config.mode === 'services' && (!config.serviceIds.length || config.serviceIds.some(function (key) { return !Object.prototype.hasOwnProperty.call(E.liBalicky || {},key); }))) throw new Error('Select at least one available service.');
      if (config.mode === 'services' && (!config.regions.length || config.regions.length > 10 || config.regions.some(function (r) { return r.length > 100; }))) throw new Error('Enter 1 to 10 regions, up to 100 characters each.');
      ['tydenniLimit','serperNaBeh','serperMesicne','placesNaBeh','placesMesicne'].forEach(function (key) { delete config[key]; });
      var account=value(f,'huntAccount');
      // DRUHY ZAPIS DO TEHOZ SDILENEHO STROJE, stejny jako ve
      // setOutreachMode vyse, a tento prepise vetsi kus: nejen
      // hunt_account, ale CELE hunt_config najednou, vcetne
      // serviceIds, regions, mode a intervalHours.
      // KDO SMI PSAT: kazdy prihlaseny ze seznamu povoleni, protoze
      // pis_li_settings je "for all to authenticated using
      // (public.je_nas())" (20260926161000:233-234) a je_nas() znamena
      // "jsi na seznamu", NE "jsi to ty" (0002_prihlaseni.sql:70-82).
      // Dnes tyto radky prepise kazdy, kdo je na seznamu povoleni;
      // migrace 20260926180000:194 meri trojici cely a plan-1.0.2.md
      // bod 2.6 uvadi, ze David takhle prepsal lov Maxovi.
      // PROC SE TO NECHAVA BYT JAKO JE: oprava je v politice, ne
      // tady. sloupec owner_user_id na li_settings v repu neni
      // (0015_li_schema.sql:281-285 ma jen key, value, note) a
      // 20260926180000:180-195 ho zamerne nepridala. Kdyby ho
      // pridala, stejne limity by prestaly byt jednoho stropu, protoze
      // je cte server na 4 mistech (li_setting_int 0016:20-23,
      // li_remaining_budget 20260919120000:143-168, li_claim_hunt
      // 20260919120000:362-364, li_discovery_tick 20260919220000:63-64).
      // Tlak na tohle misto bez migrace by znamenal jen schovat
      // prepis, coz je vetsi zloda nez viditelny.
      // ROZHODNI VLASTNIK: tasks/plan-1.0.2.md Vlna 2 bod 2.6,
      // (a) vlastnik per ucet, nebo (b) zustane sdilene a zapsane.
      return window.fetch(u.adresa() + '/rest/v1/li_settings?on_conflict=key', {method:'POST',headers:{apikey:u.klic(),Authorization:'Bearer ' + u.token(),'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify([{key:'hunt_account',value:account},{key:'hunt_config',value:config}])}).then(function (r) {
        if (!r.ok) throw new Error('Could not save hunting settings (HTTP ' + r.status + ').');
        return setOutreachMode(account,true);
      }).then(function () {
        f.liConfig = config; f.liSaved = true;
        f.querySelector('[data-li-result]').textContent = 'Saved and running. Research, verified profiles, invitations and acceptance checks are automatic. Messages still wait for your approval.';
      });
    } else if (kind === 'target') {
      var countries = list(value(f,'countries')).map(function (c) { return c.toUpperCase(); });
      if (!countries.length || countries.some(function (c) { return c !== 'CZ' && c !== 'SK'; })) throw new Error('Search currently supports CZ and SK.');
      save(f,function (db) {
        var row = db.li_targets.find(function (t) { return t.id === value(f,'id'); });
        if (!row) { row = {id:id('lt'),active:true,data:{}}; db.li_targets.push(row); }
        Object.assign(row,{label:value(f,'label'),segment:value(f,'segment'),keywords:list(value(f,'keywords')),countries:countries,regions:list(value(f,'regions')),nace_prefixes:list(value(f,'nace')),pain:value(f,'pain')});
        row.data = Object.assign({},row.data,{places:{dotazy:value(f,'places').split(/\r?\n/).map(function (q) { return q.trim(); }).filter(Boolean)}});
        f.elements.namedItem('id').value = row.id;
        return true;
      });
    } else if (kind === 'prepare') {
      var lead = arr('li_leads').find(function (l) { return l.id === value(f,'lead'); });
      if (!lead || ['CLOSED','REPLIED'].indexOf(lead.stage) >= 0) throw new Error('Choose an open lead.');
      var company = arr('li_companies').find(function (c) { return c.id === lead.company_id; });
      var ctx = {ucetId:lead.account,balicekId:value(f,'package'),firmaNazev:company && company.name};
      contextFields.forEach(function (x) { ctx[x[0]] = value(f,x[0]); });
      if (!E.liZpravy || !E.liZpravy.renderBalicek) throw new Error('Message templates are not loaded. Rebuild the app.');
      var rendered = E.liZpravy.renderBalicek(ctx.balicekId,ctx,D.db);
      if (rendered.chyba) throw new Error(rendered.chyba);
      save(f,function () { lead.opener = rendered.msg1; lead.opener_status = 'draft'; lead.data = Object.assign({},lead.data,{balicek:ctx.balicekId,kontext:ctx,opener_has_signature:true}); return true; });
      f.querySelector('[data-li-result]').textContent = 'Draft prepared. Review and approve it in Replies.';
    }
  }
  function drawTargets(host) {
    var area = host.querySelector('[data-li-targets]'); if (!area) return;
    var html = arr('li_targets').map(function (t) { return '<div class="row"><span class="k">' + esc(t.label) + '</span><span class="v"><button type="button" class="q-chip klik" data-li-edit="' + esc(t.id) + '">Edit</button> <button type="button" class="q-chip klik" data-li-toggle="' + esc(t.id) + '">' + (t.active === false ? 'Enable' : 'Pause') + '</button></span></div>'; }).join('');
    if (area.dataset.html !== html) { area.innerHTML = html; area.dataset.html = html; }
  }
  function mount(el, view) {
    var host = el.querySelector('[data-li-management]');
    if (!host) {
      host = document.createElement('section'); host.setAttribute('data-li-management',view); host.className = 'deska-bok'; host.innerHTML = build(view);
      var stage = el.querySelector('.stage') || el; stage.appendChild(host);
      host.addEventListener('submit',function (event) { var f = event.target.closest('[data-li-form]'); if (!f) return; event.preventDefault(); try { Promise.resolve(submit(f)).catch(function (error) { f.querySelector('[data-li-result]').textContent = error.message; tell(error.message); }); } catch (error) { f.querySelector('[data-li-result]').textContent = error.message; tell(error.message); } });
      host.addEventListener('input',function (event) { var f = event.target.closest('[data-li-form="hunt"]'); if (f) f.liSaved = false; });
      host.addEventListener('change',function (event) {
        if (event.target.name === 'huntAccount') { event.target.dataset.userChanged = 'yes'; delete event.target.dataset.pendingAccount; }
        var changedHunt = event.target.closest('[data-li-form="hunt"]'); if (changedHunt) changedHunt.liSaved = false;
        if (['huntMode','serviceIds','huntRegions'].indexOf(event.target.name) >= 0) drawPlan(event.target.closest('form'));
        if (event.target.name !== 'editLead') return;
        var lead = arr('li_leads').find(function (l) { return l.id === event.target.value; });
        var f = event.target.closest('form');
        if (lead && f) { f.elements.namedItem('profile').value = lead.linkedin_url || ''; f.elements.namedItem('editAccount').value = lead.account || ''; }
      });
      host.addEventListener('click',function (event) {
        var run = event.target.closest('[data-li-run-hunt]');
        if (run) {
          var hunt = run.closest('[data-li-form="hunt"]');
          run.disabled = true;
          requestHunt(hunt).catch(function (error) { hunt.querySelector('[data-li-result]').textContent = error.message; tell(error.message); }).finally(function () { run.disabled = false; });
          return;
        }
        var toggle = event.target.closest('[data-li-toggle]');
        if (toggle) { if (E.liAccess && !E.liAccess.guard()) return; D.zmen(function () { var t = arr('li_targets').find(function (r) { return r.id === toggle.dataset.liToggle; }); if (t) t.active = t.active === false; return !!t; }); return; }
        var edit = event.target.closest('[data-li-edit]'); if (!edit) return;
        var row = arr('li_targets').find(function (t) { return t.id === edit.dataset.liEdit; });
        var f = host.querySelector('[data-li-form="target"]');
        ['id','label','segment','keywords','countries','regions','pain'].forEach(function (k) { f.elements.namedItem(k).value = Array.isArray(row[k]) ? row[k].join(', ') : row[k] || ''; });
        f.elements.namedItem('nace').value = (row.nace_prefixes || []).join(', '); f.elements.namedItem('places').value = row.data && row.data.places ? (row.data.places.dotazy || []).join('\n') : ''; f.parentNode.open = true;
      });
    }
    fillOptions(host,'account',arr('li_accounts').filter(function (a) { return a.active !== false; }),function (a) { return a.label || a.id; });
    fillOptions(host,'editAccount',arr('li_accounts').filter(function (a) { return a.active !== false; }),function (a) { return a.label || a.id; });
    fillOptions(host,'huntAccount',arr('li_accounts').filter(function (a) { return a.active !== false; }),function (a) { return a.label || a.id; });
    fillOptions(host,'editLead',arr('li_leads'),function (l) { return l.full_name || l.id; });
    fillOptions(host,'lead',arr('li_leads').filter(function (l) { return ['CLOSED','REPLIED'].indexOf(l.stage) < 0; }),function (l) { return l.full_name || l.id; });
    drawTargets(host);
    loadBackendStatus(host.querySelector('[data-li-form="backend"]'));
    var huntForm = host.querySelector('[data-li-form="hunt"]');
    var auth = E.ucet;
    if (huntForm && host.dataset.huntLoaded === 'yes') pollHunt(host);
    if (huntForm && !host.dataset.huntLoaded && auth && auth.token()) {
      host.dataset.huntLoaded = 'yes';
      window.fetch(auth.adresa() + '/rest/v1/li_settings?select=key,value&key=in.(hunt_account,hunt_config)', {headers:{apikey:auth.klic(),Authorization:'Bearer ' + auth.token()}}).then(function (r) { if (!r.ok) throw new Error('Could not load hunting settings.'); return r.json(); }).then(function (rows) {
        var settings = {}; rows.forEach(function (r) { settings[r.key] = r.value; });
        var config = huntDefaults(settings.hunt_config);
        huntForm.liConfig = config;
        huntForm.liSaved = !!settings.hunt_config;
        huntForm.elements.namedItem('huntMode').value = config.mode;
        huntForm.elements.namedItem('intervalHours').value = config.intervalHours || 168;
        huntForm.elements.namedItem('huntRegions').value = (config.regions || []).join('\n');
        Array.prototype.forEach.call(huntForm.querySelectorAll('[name="serviceIds"]'),function (field) { field.checked = (config.serviceIds || []).indexOf(field.value) >= 0; });
        drawPlan(huntForm);
        var accountField = huntForm.elements.namedItem('huntAccount');
        if (!accountField.dataset.userChanged) {
          accountField.dataset.pendingAccount = settings.hunt_account || '';
          applyPendingAccount(accountField,arr('li_accounts').filter(function (a) { return a.active !== false; }));
        }
        huntForm.elements.namedItem('inzeraty').checked = !!config.inzeraty;
        pollHunt(host);
      }).catch(function (e) { huntForm.querySelector('[data-li-result]').textContent = e.message; });
    }
  }
  // Modules load before inline screen scripts. Automation is registered later,
  // so the data subscription also installs the wrapper on its first update.
  function install() {
    ['automation-accounts','automation-leads','automation','nastaveni'].forEach(function (view) {
      var screen = O[view]; if (!screen || screen.liManagement) return;
      var original = screen.kresli; screen.liManagement = true;
      screen.kresli = function (el) { original(el); mount(el,view); };
    });
  }
  install(); D.pri(install);
  document.addEventListener('DOMContentLoaded',install);
})();
