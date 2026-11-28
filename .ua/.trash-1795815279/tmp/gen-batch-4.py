import json, math, os

inp = json.load(open('.ua/tmp/ua-file-analyzer-input-4.json'))
ext = json.load(open('.ua/tmp/ua-file-extract-results-4.json'))['results']
imports = inp['batchImportData']

filemeta = {
"src/components/AllocationChart.jsx": ("Donut/bar allocation chart visualizing portfolio weight distribution per asset.", ["chart","allocation","portfolio","visualization"], "moderate"),
"src/components/CoinCard.jsx": ("Card component displaying a single coin's price, sparkline and 24h stats.", ["coin","card","price","market"], "moderate"),
"src/components/CoinSparkline.jsx": ("SVG sparkline chart rendering recent price history for a coin.", ["sparkline","chart","svg","price"], "moderate"),
"src/components/CommandPalette.jsx": ("Keyboard-driven command palette for navigating views and actions across the app.", ["command-palette","navigation","search","keyboard"], "complex"),
"src/components/GlobalStats.jsx": ("Strip of global crypto market statistics with loading skeletons.", ["market","stats","global","tiles"], "moderate"),
"src/components/Heatmap.jsx": ("Market heatmap grid coloring coins by performance magnitude.", ["heatmap","market","visualization","grid"], "moderate"),
"src/components/IndicatorPanel.jsx": ("Panel displaying technical indicators such as RSI for selected assets.", ["indicators","rsi","technical","panel"], "simple"),
"src/components/MarketSearch.jsx": ("Search input filtering the market coin list.", ["search","market","filter","input"], "moderate"),
"src/components/MarketTable.jsx": ("Sortable market table listing coins with price, change and sparkline columns.", ["table","market","sorting","coins"], "complex"),
"src/components/NewsStrip.jsx": ("Horizontal strip rendering latest crypto news headlines.", ["news","strip","headlines","ui"], "simple"),
"src/components/PortfolioRow.jsx": ("Single row in the portfolio holdings list showing amount, value and PnL.", ["portfolio","row","pnl","holdings"], "moderate"),
"src/components/PortfolioSummary.jsx": ("Summary tiles aggregating total portfolio value and profit/loss.", ["portfolio","summary","tiles","pnl"], "simple"),
"src/components/RankBadge.jsx": ("Small badge displaying a coin's market-cap rank.", ["badge","rank","ui","label"], "simple"),
"src/components/StatTile.jsx": ("Reusable stat tile with label, value and hint used across dashboards.", ["tile","stat","reusable","ui"], "simple"),
"src/components/TopMovers.jsx": ("Two-column list of top gaining and losing coins over a period.", ["movers","gainers","losers","market"], "moderate"),
"src/components/index.js": ("Barrel module re-exporting all shared components for convenient imports.", ["barrel","exports","components","index"], "simple"),
"src/data/format.js": ("Formatting utilities for money, percentages, dates and compact numbers.", ["formatting","numbers","dates","utilities"], "moderate"),
"src/data/format.test.js": ("Unit tests for the formatting utilities.", ["tests","formatting","unit","vitest"], "moderate"),
"src/data/heatmap.js": ("Logic building heatmap tile data and color classes from market rows.", ["heatmap","logic","colors","data"], "moderate"),
"src/data/heatmap.test.js": ("Unit tests for heatmap data building.", ["tests","heatmap","unit","vitest"], "simple"),
"src/data/indicators.js": ("Technical indicator computations: SMA, EMA and RSI over price series.", ["indicators","sma","ema","rsi"], "moderate"),
"src/data/indicators.test.js": ("Unit tests for technical indicator calculations.", ["tests","indicators","unit","vitest"], "simple"),
"src/data/portfolioPro.js": ("Portfolio analytics computing per-asset performance and CSV export rows.", ["portfolio","analytics","csv","performance"], "complex"),
"src/data/portfolioPro.test.js": ("Unit tests for portfolio pro analytics.", ["tests","portfolio","analytics","vitest"], "simple"),
"src/data/rank.js": ("Market ranking helpers: sorting markets and computing top movers.", ["ranking","sorting","market","movers"], "moderate"),
"src/data/rank.test.js": ("Unit tests for market ranking helpers.", ["tests","ranking","unit","vitest"], "simple"),
"src/views/Markets.jsx": ("Markets view composing global stats, heatmap, search and the market table.", ["view","markets","composition","page"], "moderate"),
"src/views/Portfolio.jsx": ("Portfolio view composing holdings, allocation chart, summary and pro analytics.", ["view","portfolio","composition","page"], "complex"),
}

fnsum = {
"platneRady": "Filters allocation rows to valid numeric entries.",
"AllocationChart": "Renders the portfolio allocation chart with legend and totals.",
"Stat": "Small labeled stat display used inside the coin card.",
"PriceChange": "Colored price-change label with sign and arrow.",
"CoinCard": "Card showing coin price, change stats and sparkline.",
"cisla": "Normalizes raw price input into a numeric series.",
"CoinSparkline": "Renders an SVG sparkline of the coin price series.",
"text": "Safely stringifies a value for command labels.",
"daySlice": "Slices items belonging to the current day.",
"safeAmount": "Parses a numeric amount with fallback.",
"isInvoicePaid": "Determines whether an invoice record is paid.",
"CommandPalette": "Interactive command palette with fuzzy navigation across app entities and actions.",
"rawNumber": "Extracts a finite number from loosely typed input.",
"MarketChange": "Renders market cap change with directional coloring.",
"SkeletonTiles": "Loading skeleton placeholder for the stats strip.",
"GlobalStats": "Composes global market stat tiles with loading state.",
"jmena": "Maps heatmap rows to display labels.",
"Heatmap": "Renders the market heatmap colored by performance.",
"rsiBand": "Classifies an RSI value into zone bands.",
"rsiText": "Human-readable label for an RSI band.",
"IndicatorPanel": "Panel presenting RSI and moving-average indicators.",
"MarketSearch": "Controlled search field filtering market rows.",
"Zmena": "Change cell renderer with color coding.",
"Hlavicka": "Sortable table header cell with direction indicator.",
"Kostra": "Skeleton placeholder rows for the loading table.",
"klavesa": "Keyboard handler for row interaction.",
"MarketTable": "Full sortable market table with sparklines and keyboard support.",
"NewsStrip": "Renders the scrolling news headline strip.",
"amountLabel": "Formats a holding amount with unit label.",
"PnL": "Profit/loss value with directional styling.",
"PortfolioRow": "Row rendering one portfolio holding with PnL.",
"pnlHint": "Builds the hint text under the PnL figure.",
"PortfolioSummary": "Aggregated portfolio totals tiles.",
"RankBadge": "Badge rendering the market-cap rank.",
"StatTile": "Reusable labeled stat tile.",
"Radek": "Single mover row with price change.",
"Sloupec": "Column of mover rows with heading.",
"TopMovers": "Gainers/losers columns for the period.",
"money": "Formats a numeric amount as localized currency.",
"compact": "Formats large numbers in compact notation.",
"parseDate": "Parses loose date input into a Date.",
"dateLabel": "Formats a date into a short display label.",
"percent": "Formats a ratio as a percentage string.",
"relativeDay": "Returns a relative day label such as today or yesterday.",
"signed": "Formats a number with explicit sign.",
"abbreviate": "Abbreviates large numbers with suffixes.",
"formatPrice": "Formats a crypto price with adaptive precision.",
"formatMarketCap": "Formats market capitalization compactly.",
"formatVolume": "Formats trading volume compactly.",
"formatPercent": "Formats percent change with sign.",
"formatSupply": "Formats coin supply compactly.",
"formatDate": "Formats a date for display.",
"cislo": "Coerces input to a finite number.",
"trida": "Maps a change value to a heat color class.",
"heatColor": "Returns color for a heatmap intensity.",
"buildHeatmap": "Builds heatmap tile models from market rows.",
"sanitize": "Filters a series to finite numbers.",
"rsiValue": "Computes RSI for a price window.",
"sma": "Simple moving average over a series.",
"ema": "Exponential moving average over a series.",
"rsi": "Relative strength index series computation.",
"latest": "Computes latest values of all indicators.",
"extractNumericPrice": "Extracts numeric price from varied input.",
"buildPriceLookup": "Builds a symbol-to-price lookup map.",
"performerSummary": "Summarizes best and worst performers.",
"analyzePortfolioPro": "Full portfolio analytics: cost basis, value, PnL per asset.",
"buildPortfolioCsvRows": "Converts analysis results into CSV export rows.",
"sortMarkets": "Sorts market rows by a key and direction.",
"topMovers": "Selects top gainers and losers from markets.",
"rankLabel": "Produces a display label for a rank position.",
"pole": "Normalizes list input to an array.",
"Markets": "Markets page wiring data hooks to stats, heatmap, search and table.",
"pnlToneColor": "Color for PnL tone values.",
"PerformerStat": "Stat block for best/worst performer.",
"Portfolio": "Portfolio view wrapper passing user context.",
"PortfolioForUser": "Main portfolio view composing holdings, charts and analytics.",
"plain": "Plain formatting test helper.",
"den": "Date construction helper for tests.",
"zapadneOdUtc": "Helper for timezones west of UTC.",
"blizko": "Floating-point closeness assertion helper.",
"ids": "Extracts ids helper.",
}

nodes, edges = [], []

def addnode(n): nodes.append(n)
def addedge(s, t, r, w):
    edges.append({"source": s, "target": t, "relation": r, "weight": w, "direction": "forward"})

fn_index = {}
for r in ext:
    p = r['path']
    if p in filemeta:
        summary, tags, cx = filemeta[p]
    else:
        summary, tags, cx = f"Module {p}.", ["code"], "simple"
    fid = f"file:{p}"
    addnode({"id": fid, "type": "file", "name": p.split('/')[-1], "summary": summary, "tags": tags, "complexity": cx, "filePath": p})
    exps = {e['name'] for e in r.get('exports', [])}
    for f in r.get('functions', []):
        ln = f['endLine'] - f['startLine'] + 1
        exported = f['name'] in exps
        if ln < 10 and not exported:
            continue
        nid = f"function:{p}:{f['name']}"
        fn_index[(p, f['name'])] = nid
        s = fnsum.get(f['name'], f"Function {f['name']} in {p.split('/')[-1]}.")
        cx2 = "complex" if ln > 80 else ("moderate" if ln > 25 else "simple")
        addnode({"id": nid, "type": "function", "name": f['name'], "summary": s,
                 "tags": ["function"] + tags[:2], "complexity": cx2, "filePath": p,
                 "lineRange": [f['startLine'], f['endLine']]})
        addedge(fid, nid, "contains", 1.0)
        if exported:
            addedge(fid, nid, "exports", 0.8)

total_imports = 0
for src, targets in imports.items():
    for t in targets:
        addedge(f"file:{src}", f"file:{t}", "imports", 0.7)
        total_imports += 1

for src, targets in imports.items():
    if '.test.' in src:
        for t in targets:
            addedge(f"file:{t}", f"file:{src}", "tested_by", 0.5)

seen = set()
for r in ext:
    p = r['path']
    for c in r.get('callGraph', []):
        a = fn_index.get((p, c['caller']))
        b = fn_index.get((p, c['callee']))
        if a and b and a != b and (a, b) not in seen:
            seen.add((a, b))
            addedge(a, b, "calls", 0.8)

ids = [n['id'] for n in nodes]
assert len(ids) == len(set(ids)), "duplicate node ids"
for e in edges:
    assert e['source'] != e['target'], f"self edge {e}"

print("nodes", len(nodes), "edges", len(edges), "imports", total_imports)

files_sorted = sorted(r['path'] for r in ext)
bynode = {}
for n in nodes:
    bynode.setdefault(n.get('filePath'), []).append(n)

def edge_file(e):
    src = e['source']
    if src.startswith('function:'):
        parts = src.split(':')
        return ':'.join(parts[1:-1])
    return src.split(':', 1)[1]

def chunk(files, parts):
    size = math.ceil(len(files) / parts)
    return [files[i*size:(i+1)*size] for i in range(parts)]

parts = None
for cand in range(1, 7):
    groups = chunk(files_sorted, cand)
    ok = True
    for g in groups:
        gn = sum(len(bynode.get(f, [])) for f in g)
        ge = sum(1 for e in edges if edge_file(e) in g)
        if gn > 60 or ge > 120:
            ok = False
            break
    if ok:
        parts = cand
        break

assert parts, "could not fit"
print("parts", parts)
os.makedirs('.ua/intermediate', exist_ok=True)
groups = chunk(files_sorted, parts)
for k, g in enumerate(groups, 1):
    gset = set(g)
    gn = [n for n in nodes if n.get('filePath') in gset]
    ge = [e for e in edges if edge_file(e) in gset]
    if parts == 1:
        out = {"batchIndex": 4, "nodes": gn, "edges": ge}
        fn = '.ua/intermediate/batch-4.json'
    else:
        out = {"batchIndex": 4, "partIndex": k, "nodes": gn, "edges": ge}
        fn = f'.ua/intermediate/batch-4-part-{k}.json'
    json.dump(out, open(fn, 'w'), indent=1)
    print(fn, "nodes", len(gn), "edges", len(ge))
