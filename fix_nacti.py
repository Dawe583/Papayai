import re

with open('preview/moduly/96-lautomation.js', 'r', encoding='utf-8') as f:
    content = f.read()

old_nacti = '''  /** Leady s vazbou na firmu. PostgREST umí vložit firmu podle cizího
      klíče, jenže ta vazba nemusí být vidět (RLS jejich projektu, nebo
      starší schéma), takže na 400 zkusí modul totéž bez firmy a řádky
      pak stojí jen na tom, co lead sám nese. */
  function nactiLeady(s) {
    var vyber = encodeURIComponent('id,full_name,title,stage,linkedin_url,xray_url,created_at');
    var sFirmou = '/rest/v1/leads?select=' + vyber +
      encodeURIComponent(',company:companies(name,segment,job_url,job_title)') +
      '&order=id.desc&limit=50';
    var bezFirmy = '/rest/v1/leads?select=' + vyber +
      '&order=id.desc&limit=50';
    return dotaz(s, sFirmou).then(function (res) {
      if (res.status === 400) return dotaz(s, bezFirmy).then(pole);
      return pole(res);
    });
  }'''

new_nacti = '''  /** Leady s vazbou na firmu. PostgREST umí vložit firmu podle cizího
      klíče, jenže ta vazba nemusí být vidět (RLS jejich projektu, nebo
      starší schéma), takže na 400 zkusí modul totéž bez firmy a řádky
      pak stojí jen na tom, co lead sám nese. */
  function nactiLeadyLokalne(s) {
    if (!spojeni().lokalni) return Promise.resolve([]);
    const leady = s.db.li_leads || [];
    const firmy = s.db.li_companies || [];
    const mapaFirem = {};
    (s.db.li_companies || []).forEach(function (f) {
      if (f && f.id) mapaFirem[f.id] = f;
    });
    return Promise.resolve(
      (s.db.li_leads || [])
        .filter(function (l) { return l && l.id; })
        .map(function (l) {
          const firma = l.company_id ? mapaFirem[l.company_id] : null;
          return {
            id: l.id,
            full_name: l.full_name || '',
            title: l.title || '',
            stage: l.stage || 'NEW',
            linkedin_url: l.linkedin_url || '',
            xray_url: l.xray_url || '',
            created_at: l.created_at || '',
            company_id: l.company_id || '',
            company: firma ? {
              name: firma.name || '',
              segment: firma.segment || '',
              job_url: firma.job_url || '',
              job_title: firma.job_title || ''
            } : null
          };
        })
        .sort(function (a, b) { return (b.id || 0) - (a.id || 0); })
        .slice(0, 50)
    );
  }

  function nactiLeady(s) {
    if (spojeni().lokalni) return nactiLeadyLokalne(s);
    var vyber = encodeURIComponent('id,full_name,title,stage,linkedin_url,xray_url,created_at');
    var sFirmou = '/rest/v1/leads?select=' + vyber +
      encodeURIComponent(',company:companies(name,segment,job_url,job_title)') +
      '&order=id.desc&limit=50';
    var bezFirmy = '/rest/v1/leads?select=' + vyber +
      '&order=id.desc&limit=50';
    return dotaz(s, sFirmou).then(function (res) {
      if (res.status === 400) return dotaz(s, bezFirmy).then(pole);
      return pole(res);
    });
  }'''

content = content.replace(old_nacti, new_nacti)

with open('preview/moduly/96-lautomation.js', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done")