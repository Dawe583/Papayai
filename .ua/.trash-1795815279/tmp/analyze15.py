#!/usr/bin/env python3
"""Semantic analysis of batch 15: 60 SQL migration files."""
import json, re, os

with open('.ua/tmp/ua-file-analyzer-input-15.json') as f:
    inp = json.load(f)

files = inp['batchFiles']

STOP_HEADER = re.compile(r'^[=\-\s]+$')

def czech_words(line):
    return len(re.findall(r'[A-Za-z\u00C0-\u017F]{2,}[aeiouy\u00E1\u00E9\u011B\u00ED\u00F3\u00FA\u016F\u00FD]', line, re.I))

def header_summary(lines):
    """Extract meaningful sentences from leading comment block."""
    out = []
    for ln in lines[:120]:
        s = ln.strip()
        if s.startswith('--'):
            text = s.lstrip('-').strip()
            if not text or STOP_HEADER.match(text):
                if out: break
                continue
            if czech_words(text) >= 3:
                out.append(text)
            elif out and czech_words(text) >= 1:
                out.append(text)
            if len(' '.join(out)) > 260:
                break
        elif s == '':
            if out: break
            continue
        else:
            break
    return ' '.join(out)[:420]

def comment_before(lines, idx):
    """Collect contiguous comment lines right above line idx (0-based)."""
    out = []
    j = idx - 1
    while j >= 0:
        s = lines[j].strip()
        if s.startswith('--'):
            text = s.lstrip('-').strip()
            if text and not STOP_HEADER.match(text) and czech_words(text) >= 2:
                out.insert(0, text)
                j -= 1
                continue
            j -= 1
            continue
        if s == '':
            break
        break
    return ' '.join(out)[:260]

def parse_sql(text):
    lines = text.split('\n')
    objects = []
    joined = text
    # tables
    for m in re.finditer(r'create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([A-Za-z_][\w]*)', joined, re.I):
        ln = joined[:m.start()].count('\n') + 1
        objects.append(('table', m.group(1), ln))
    # alter tables (no create)
    alters = set()
    for m in re.finditer(r'alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?([A-Za-z_][\w]*)', joined, re.I):
        alters.add(m.group(1))
    # functions
    for m in re.finditer(r'create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([A-Za-z_][\w]*)', joined, re.I):
        ln = joined[:m.start()].count('\n') + 1
        objects.append(('function', m.group(1), ln))
    # views
    for m in re.finditer(r'create\s+(?:or\s+replace\s+)?(?:materialized\s+)?view\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([A-Za-z_][\w]*)', joined, re.I):
        ln = joined[:m.start()].count('\n') + 1
        objects.append(('view', m.group(1), ln))
    objects.sort(key=lambda o: o[2])
    # dedupe (same name same kind keep first)
    seen = set(); objs = []
    for kind, name, ln in objects:
        key = (kind, name)
        if key in seen: continue
        seen.add(key); objs.append((kind, name, ln))
    created_tables = {n for k, n, _ in objs if k == 'table'}
    created_funcs = {n for k, n, _ in objs if k == 'function'}
    alter_only = sorted(alters - created_tables)
    # signals
    low = joined.lower()
    sig = {
        'rls': 'row level security' in low or 'create policy' in low or 'drop policy' in low,
        'policy': 'create policy' in low or 'drop policy' in low or 'alter policy' in low,
        'index': 'create index' in low or 'create unique index' in low,
        'trigger': 'create trigger' in low or 'execute function' in low or 'execute procedure' in low,
        'alter': bool(alters) and not created_tables,
        'sequence': 'create sequence' in low,
        'drop': bool(re.search(r'drop\s+table', low)),
        'grant': 'grant ' in low,
    }
    # column names for tables (rough)
    tcols = {}
    for kind, name, ln in objs:
        if kind != 'table': continue
        mm = re.search(r'create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?' + re.escape(name) + r'\s*\(', joined, re.I)
        if mm:
            depth = 0; i = mm.end() - 1; start = i
            while i < len(joined):
                c = joined[i]
                if c == '(': depth += 1
                elif c == ')':
                    depth -= 1
                    if depth == 0: break
                i += 1
            body = joined[start+1:i]
            cols = []
            for line in body.split('\n'):
                line = line.strip().rstrip(',')
                cm = re.match(r'^([A-Za-z_][\w]*)\s+(?:uuid|int|integer|bigint|smallint|text|numeric|boolean|bool|jsonb|json|date|timestamptz|timestamp|serial|real|float|double|varchar|char)\b', line, re.I)
                if cm: cols.append(cm.group(1))
            tcols[name] = cols
    return objs, alter_only, sig, tcols

TAG_WORDS = {
    'li_': 'linkedin-outreach', 'faktur': 'invoicing', 'crm': 'crm', 'rls': 'security',
    'dph': 'vat', 'tym': 'team', 'business': 'business', 'workspace': 'workspace',
    'push': 'push-notifications', 'hunter': 'hunter-io', 'zaklad': 'core-schema',
    'klient': 'clients', 'zakazka': 'projects', 'outreach': 'outreach', 'quant': 'security',
    'membership': 'membership', 'smazani': 'account-deletion', 'prihlaseni': 'auth',
    'bez_sazby': 'rates', 'doplnky': 'schema-additions', 'snimek': 'snapshots',
    'ukol': 'tasks', 'seo': 'seo', 'automation': 'automation', 'fronta': 'queue',
    'navrh': 'proposals', 'worker': 'worker', 'discovery': 'discovery', 'retry': 'retry',
    'backend': 'backend', 'secrets': 'secrets', 'message': 'messaging', 'nvidia': 'nvidia-ai',
    'rozpocet': 'budget', 'token': 'token-sync', 'index': 'indexes', 'strop': 'limits',
    'osoby': 'contacts', 'verze': 'versioning', 'lead': 'leads', 'vlastnictvi': 'ownership',
    'approved': 'message-approval', 'invites': 'invites', 'requeue': 'job-queue',
    'guard': 'guards', 'owner': 'ownership', 'usage': 'usage-tracking', 'targets': 'targets',
    '24_7': 'continuous-operation', 'vykon': 'performance', 'denni': 'daily-limits',
    'security_integrity': 'security-hardening', 'automatic': 'automation', 'single': 'limits',
    'povoleni': 'rls-enablement', 'cas': 'timestamps', 'lifecycle': 'lifecycle', 'subscriptions': 'subscriptions',
}

def file_tags(path, sig):
    base = os.path.basename(path).lower().replace('.sql', '')
    tags = set()
    for w, t in TAG_WORDS.items():
        if w in base: tags.add(t)
    if sig['rls']: tags.add('rls')
    if sig['index']: tags.add('indexes')
    if sig['trigger']: tags.add('triggers')
    tags.add('migration')
    return sorted(tags)[:5]

def complexity(nlines, nobjects, alter):
    if nlines > 250 or nobjects >= 6: return 'complex'
    if nlines > 100 or nobjects >= 2 or alter: return 'moderate'
    return 'simple'

per_file = []
for finfo in files:
    path = finfo['path']
    with open(os.path.join(inp['projectRoot'], path), encoding='utf-8') as f:
        text = f.read()
    lines = text.split('\n')
    objs, alter_only, sig, tcols = parse_sql(text)
    fsum = header_summary(lines)
    if len(fsum) < 40:
        # fall back: synthesize
        kinds = sorted({k for k, _, _ in objs})
        names = ', '.join(n for _, n, _ in objs[:6])
        fsum = f"SQL migration {os.path.basename(path)}: {'creates/updates' if objs else 'alters'} {', '.join(kinds) or 'schema'} ({names or 'see file'})."
    else:
        fsum = fsum[:400]
    per_file.append({'path': path, 'text': text, 'lines': lines, 'objs': objs,
                     'alter_only': alter_only, 'sig': sig, 'tcols': tcols, 'fsum': fsum,
                     'nlines': finfo['sizeLines']})

# Build nodes/edges
all_nodes = []
all_edges = []

def node(nid, ntype, name, summary, tags, complexity_, filePath=None, lineRange=None):
    n = {'id': nid, 'type': ntype, 'name': name, 'summary': summary, 'tags': tags, 'complexity': complexity_}
    if filePath: n['filePath'] = filePath
    if lineRange: n['lineRange'] = lineRange
    return n

def edge(src, tgt, etype, weight):
    return {'source': src, 'target': tgt, 'type': etype, 'weight': weight, 'direction': 'forward'}

node_ids = set()

def add_node(n):
    if n['id'] in node_ids:
        return False
    node_ids.add(n['id'])
    all_nodes.append(n)
    return True

for pf in per_file:
    path = pf['path']
    fid = f'file:{path}'
    sig = pf['sig']
    nobj = len(pf['objs'])
    cx = complexity(pf['nlines'], nobj, sig['alter'])
    add_node(node(fid, 'file', os.path.basename(path), pf['fsum'], file_tags(path, sig), cx, filePath=path))
    created_tables = set()
    for kind, name, ln in pf['objs']:
        if kind == 'table':
            tid = f'table:{path}:{name}'
            cols = pf['tcols'].get(name, [])
            cm = comment_before(pf['lines'], ln - 1)
            coltxt = f" Columns: {', '.join(cols[:8])}." if cols else ''
            summ = (cm + coltxt).strip() if cm else f"Table {name} created in {os.path.basename(path)}.{coltxt}"
            tags = ['table'] + file_tags(path, sig)[:3]
            tcx = 'complex' if len(cols) > 10 else ('moderate' if len(cols) > 4 else 'simple')
            if add_node(node(tid, 'table', name, summ[:300], tags, tcx, filePath=path, lineRange=[ln, min(pf['nlines'], ln + max(len(cols), 3) + 2)])):
                all_edges.append(edge(fid, tid, 'contains', 1.0))
                all_edges.append(edge(fid, tid, 'migrates', 0.7))
                created_tables.add(name)
        elif kind == 'function':
            nid = f'function:{path}:{name}'
            cm = comment_before(pf['lines'], ln - 1)
            summ = cm if cm else f"SQL function {name} defined in migration {os.path.basename(path)}."
            if add_node(node(nid, 'function', name, summ[:280], ['sql-function'] + file_tags(path, sig)[:3], 'moderate', filePath=path, lineRange=[ln, ln + 15])):
                all_edges.append(edge(fid, nid, 'contains', 1.0))
        elif kind == 'view':
            vid = f'view:{path}:{name}'
            cm = comment_before(pf['lines'], ln - 1)
            summ = cm if cm else f"SQL view {name} created in migration {os.path.basename(path)}."
            if add_node(node(vid, 'table', name, ('View. ' + summ)[:280], ['view'] + file_tags(path, sig)[:3], 'simple', filePath=path, lineRange=[ln, ln + 10])):
                all_edges.append(edge(fid, vid, 'contains', 1.0))
                all_edges.append(edge(fid, vid, 'migrates', 0.7))
    # depends_on between migration files when a later file alters/references a table created in an earlier batch file
    pass

# depends_on edges: if file B references (alter/policy/index on) a table created by file A in the batch
created_where = {}
for pf in per_file:
    for kind, name, ln in pf['objs']:
        if kind == 'table' and name not in created_where:
            created_where[name] = pf['path']
        if kind == 'function' and name not in created_where:
            created_where['fn:' + name] = pf['path']

for pf in per_file:
    path = pf['path']
    refs = set()
    for m in re.finditer(r'(?:alter\s+table|create\s+(?:unique\s+)?index\s+\w+\s+on|create\s+policy\s+\w+\s+on|drop\s+policy\s+\w+\s+on|alter\s+policy\s+\w+\s+on|on\s+delete\s+cascade|references)\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?([A-Za-z_][\w]*)', pf['text'], re.I):
        refs.add(m.group(1))
    for t in pf['alter_only']:
        refs.add(t)
    fid = f'file:{path}'
    for r in sorted(refs):
        src = created_where.get(r)
        if src and src != path:
            all_edges.append(edge(fid, f'file:{src}', 'depends_on', 0.6))

# Dedupe edges
seen_e = set()
deduped = []
for e in all_edges:
    key = (e['source'], e['target'], e['type'])
    if key in seen_e or e['source'] == e['target']: continue
    seen_e.add(key)
    deduped.append(e)
all_edges = deduped

# Validate endpoints
valid = []
missing = []
for e in all_edges:
    if e['source'] in node_ids and e['target'] in node_ids:
        valid.append(e)
    else:
        missing.append(e)
if missing:
    print('WARNING missing endpoints:', len(missing))
all_edges = valid

print('total nodes', len(all_nodes), 'total edges', len(all_edges))

# Split into parts: node count <= 60 and edges <= 120 per part, keeping file groups together
parts = []
cur_nodes, cur_edges = [], []
def file_group(pf):
    fid = f'file:{pf["path"]}'
    ns = [n for n in all_nodes if n.get('filePath') == pf['path'] or n['id'] == fid]
    es = [e for e in all_edges if e['source'] == fid or (e['source'].endswith(pf['path']) )]
    # contains/migrates edges from this file
    es = [e for e in all_edges if e['source'] == fid]
    # cross-file depends_on edges where this file is the source
    return ns, es

# simpler: group nodes per file, attach depends_on edges to source file group
edge_by_source = {}
for e in all_edges:
    edge_by_source.setdefault(e['source'], []).append(e)

nodes_by_file = {}
for n in all_nodes:
    fp = n.get('filePath') or n['id'].split(':', 1)[1].rsplit(':', 1)[0] if ':' in n['id'] else None
    # simpler: use filePath attribute; file nodes have it, table/func nodes have it too
    fp = n.get('filePath')
    nodes_by_file.setdefault(fp, []).append(n)

groups = []
for pf in per_file:
    ns = nodes_by_file.get(pf['path'], [])
    fid = f'file:{pf["path"]}'
    es = edge_by_source.get(fid, [])
    groups.append((pf['path'], ns, es))

# orphan edges (targets not attached) - attach depends_on whose source is file node handled above; check orphans
assigned = set()
for _, _, es in groups:
    for e in es:
        assigned.add(id(e))
orphans = [e for e in all_edges if id(e) not in assigned]
print('orphan edges:', len(orphans))
# attach orphans to first group
extra_orphans = orphans

parts = []
cn, ce = [], []
LIMIT_N, LIMIT_E = 60, 120
for path, ns, es in groups:
    # if group alone exceeds limits, it still goes in its own part
    if cn and (len(cn) + len(ns) > LIMIT_N or len(ce) + len(es) > LIMIT_E):
        parts.append((cn, ce))
        cn, ce = [], []
    cn.extend(ns); ce.extend(es)
if cn:
    parts.append((cn, ce))

# distribute orphan edges into first part that has room
for e in extra_orphans:
    placed = False
    for cn, ce in parts:
        if len(ce) < LIMIT_E:
            ce.append(e); placed = True; break
    if not placed:
        parts.append(([], [e]))

print('parts:', [(len(n), len(e)) for n, e in parts])

os.makedirs('.ua/intermediate', exist_ok=True)
if len(parts) == 1:
    json.dump({'nodes': parts[0][0], 'edges': parts[0][1]}, open('.ua/intermediate/batch-15.json', 'w'), ensure_ascii=False, indent=1)
    print('wrote batch-15.json')
else:
    for i, (cn, ce) in enumerate(parts, 1):
        out = f'.ua/intermediate/batch-15-part-{i}.json'
        json.dump({'nodes': cn, 'edges': ce}, open(out, 'w'), ensure_ascii=False, indent=1)
        print('wrote', out, len(cn), 'nodes', len(ce), 'edges')

# coverage check: every file represented
covered = set()
for cn, ce in parts:
    for n in cn:
        if n['type'] == 'file' and n['id'].startswith('file:supabase/migrations/'):
            covered.add(n['id'])
print('files covered:', len(covered), 'of', len(files))
