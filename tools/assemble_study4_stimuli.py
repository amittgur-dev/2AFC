"""Assemble study 4, "Lines with edges 3" (served at /4/), from the handoff of
22 December 2026 in data/lines-with-edges-3/handoff (families 5-7 repeated
from study 1 and the new families 18-22).

Unlike studies 1 and 3, nothing is drawn here: the handoff's SVG files are
the stimuli of the new families, and families 5, 6 and 7 are study 1's own
asset files (the handoff says so: their answers are pooled with study 1's,
so they must be shown exactly as they were; the handoff's copies are checked
against them and otherwise ignored). The sizes in the handoff's assets.csv
are checked against every SVG's own width/height and, for 5-7, against
study 1's assets.json.

Writes site/4/assets/*.svg, site/4/stimuli.js and data/lines-with-edges-3/
{assets.json, trials.json, trials.csv, measurements.csv, families.json,
stimuli-notation.csv, comparisons-notation.csv, stimuli-notation.xlsx},
in the same shapes as the other line studies, so the questions PDF, the
checks and the analysis handoff work unchanged.
Usage: python3 tools/assemble_study4_stimuli.py   (from the repository root)
"""
from pathlib import Path
import csv, json, re, shutil

root = Path(__file__).resolve().parents[1]
handoff = root / 'data/lines-with-edges-3/handoff'
site = root / 'site/4'; assets_dir = site / 'assets'; data = root / 'data/lines-with-edges-3'
study1_assets = json.loads((root / 'data/assets.json').read_text())
study1_measurements = {r['asset_id']: r for r in csv.DictReader((root / 'data/measurements.csv').open())}

# Page of Examples_third_experiment.pdf that shows each family (page 1 is the index).
FIGURE = {5: 2, 6: 3, 7: 4, 18: 5, 19: 6, 20: 7, 21: 8, 22: 9}
# The trial number n of {family}.{n} for each pair, as in studies 1 and 3.
PAIR_N = {('E', 'L'): 1, ('E', 'P'): 2, ('E', 'T'): 3, ('L', 'P'): 4, ('L', 'T'): 5, ('P', 'T'): 6}
LABEL = {'A': 'reference', 'E': 'objects enlarged', 'L': 'extension', 'P': 'proportional enlargement', 'T': 'thickness only'}
NOTATION_BODY = {'A': 'B', 'E': 'B', 'L': 'Bext', 'P': 'Benl', 'T': 'Bthk'}
NOTATION_EDGE = {'A': 'E', 'E': 'Eenl', 'L': 'E', 'P': 'Eenl', 'T': 'E'}
# Body and edge parts, and the edge objects' size (reference; doubled in E and P).
PARTS = {5: ('shaft', 'two arrowheads', (4.5, 4.5)), 6: ('shaft', 'two end bars', (0.9, 7.2)), 7: ('snake body', 'head', (7.92, 5.94)),
         18: ('line', 'two arrowheads above its ends', (4.5, 4.5)), 19: ('line', 'two arrowheads on it', (4.5, 4.5)),
         20: (None, 'two arrowheads', (4.5, 4.5)), 21: ('snake body', 'head in the middle', (7.92, 5.94)), 22: ('pole', 'lantern (and foot)', (5.8, 6.75))}

def fmt(v):
    return f'{v:.4f}'.rstrip('0').rstrip('.')

def ratio(length, thickness):
    return f'1:{fmt(length / thickness)}' if length and thickness else ''

def num(s):
    return float(s) if s not in ('', None) else ''

def svg_size_mm(text):
    # Study 1's files write width="45" (user units are mm); the handoff's write width="45mm". Both carry a viewBox from 0 0.
    tag = re.search(r'<svg[^>]*>', text)[0]
    get = lambda attr: re.search(attr + r'="([\d.]+)(?:mm)?"', tag)
    box = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', tag)
    if not (get('width') and get('height') and box):
        raise SystemExit('SVG without width/height and a viewBox from the origin: ' + tag[:80])
    w, h, vw, vh = float(get('width')[1]), float(get('height')[1]), float(box[1]), float(box[2])
    if abs(w - vw) > 1e-6 or abs(h - vh) > 1e-6:
        raise SystemExit(f'viewBox {vw}x{vh} differs from width/height {w}x{h}')
    return w, h

def main():
    rows = list(csv.DictReader((handoff / 'assets.csv').open()))
    trial_rows = list(csv.DictReader((handoff / 'trials.csv').open()))
    assets_dir.mkdir(parents=True, exist_ok=True); data.mkdir(parents=True, exist_ok=True)
    for old in assets_dir.glob('*.svg'):
        old.unlink()
    assets, measurements, notation_rows, families = {}, [], [], {}
    for r in rows:
        aid, fid, v = r['asset_id'], int(r['family_id']), r['condition']
        W, H = float(r['width_mm']), float(r['height_mm'])
        if r['source'] == 'experiment 1':
            src = root / 'site/1/assets' / f'{aid}.svg'
            s1 = study1_assets[aid]
            if abs(s1['widthMm'] - W) > 0.01 or abs(s1['heightMm'] - H) > 0.01:
                raise SystemExit(f'{aid}: handoff size {W}x{H} differs from study 1 {s1}')
        else:
            src = handoff / r['svg']
        sw, sh = svg_size_mm(src.read_text())
        if abs(sw - W) > 0.01 or abs(sh - H) > 0.01:
            raise SystemExit(f'{aid}: assets.csv says {W}x{H} mm, {src.name} is {sw}x{sh}')
        hw, hh = svg_size_mm((handoff / r['svg']).read_text())
        if abs(hw - W) > 0.01 or abs(hh - H) > 0.01:
            raise SystemExit(f'{aid}: the handoff copy is {hw}x{hh}, not {W}x{H}')
        shutil.copyfile(src, assets_dir / f'{aid}.svg')
        assets[aid] = {'src': f'assets/{aid}.svg', 'widthMm': round(W, 2), 'heightMm': round(H, 2)}
        if r['orientation'] == 'upright':
            assets[aid]['align'] = 'bottom'  # stands on the common ground line (see site/shared/app.js)
        body_part, edge_part, (ew, eh) = PARTS[fid]
        edge_w, edge_h = (ew * 2, eh * 2) if v in ('E', 'P') else (ew, eh)
        length, t = num(r['line_length_mm']), num(r['line_thickness_mm'])
        if aid in study1_measurements:  # pooled with study 1: identical description
            m1 = study1_measurements[aid]
            measurements.append({**m1, 'src': f'site/4/assets/{aid}.svg', 'comparison': LABEL[v], 'figure': FIGURE[fid]})
        else:
            measurements.append({'asset_id': aid, 'family': fid, 'name': r['family_name'], 'variant': v, 'src': f'site/4/assets/{aid}.svg',
                                 'total_width_mm': fmt(W), 'total_height_mm': fmt(H), 'main_length_mm': fmt(length) if length != '' else '',
                                 'main_thickness_mm': fmt(t) if t != '' else '', 'main_thickness_to_length': ratio(length, t),
                                 'edge_width_mm': fmt(edge_w), 'edge_height_mm': fmt(edge_h), 'comparison': LABEL[v], 'figure': FIGURE[fid]})
        notation = (NOTATION_BODY[v] + ' ' if body_part else '') + NOTATION_EDGE[v]
        notation_rows.append({'asset_id': aid, 'family': fid, 'family_name': r['family_name'], 'group': r['group_name'], 'condition_code': v, 'notation': notation,
                              'body_operation': ({'A': 'unchanged', 'E': 'unchanged', 'L': 'ext', 'P': 'enl', 'T': 'thk'}[v] if body_part else 'n/a'),
                              'edge_operation': {'A': 'unchanged', 'E': 'enl', 'L': 'unchanged', 'P': 'enl', 'T': 'unchanged'}[v],
                              'body_part': body_part or 'none', 'edge_part': edge_part,
                              'body_length_mm': fmt(length) if length != '' else '', 'body_thickness_mm': fmt(t) if t != '' else '', 'body_thickness_to_length': ratio(length, t),
                              'edge_width_mm': fmt(edge_w), 'edge_height_mm': fmt(edge_h), 'total_width_mm': fmt(W), 'total_height_mm': fmt(H), 'svg': f'{aid}.svg',
                              'notes': {'T': 'Thickness doubled at unchanged length.', 'E': 'Edge objects doubled; body unchanged.',
                                        'L': 'Family 20: the heads moved apart to where the longer line\'s ends would be.' if fid == 20 else ''}.get(v, '')})
        fam = families.setdefault(fid, {'id': fid, 'name': r['family_name'], 'group': r['group_name'], 'figure': str(FIGURE[fid]), 'variants': []})
        fam['variants'].append(v)

    trials, trials_csv, comparisons = [], [], []
    n = {r['asset_id']: r['notation'] for r in notation_rows}
    for r in trial_rows:
        fid, a, b = int(r['family_id']), r['left_condition'], r['right_condition']
        tid = f'{fid}.{PAIR_N[(a, b)]}'
        if tid != r['trial_id'] or r['side_assignment'] != 'canonical' or r['reference_asset_id'] != f'{fid}-A' or r['left_asset_id'] != f'{fid}-{a}' or r['right_asset_id'] != f'{fid}-{b}':
            raise SystemExit(f'trial {r["trial_id"]}: unexpected numbering or assets')
        name, group = families[fid]['name'], families[fid]['group']
        trials.append({'id': tid, 'family': fid, 'name': name, 'group': group, 'source': f'figure {FIGURE[fid]}', 'left': a, 'right': b})
        trials_csv.append({'order': len(trials_csv) + 1, 'trial_id': tid, 'family': fid, 'group': group, 'name': name, 'reference_asset': f'{fid}-A',
                           'left_label': 'B', 'left_variant': a, 'left_asset': f'{fid}-{a}', 'right_label': 'C', 'right_variant': b, 'right_asset': f'{fid}-{b}'})
        comparisons.append({'trial_id': tid, 'family': fid, 'family_name': name, 'group': group, 'reference': n[f'{fid}-A'],
                            'comparison_1_code': a, 'comparison_1': n[f'{fid}-{a}'], 'comparison_2_code': b, 'comparison_2': n[f'{fid}-{b}'],
                            'comparison': f"{n[f'{fid}-{a}']}  vs  {n[f'{fid}-{b}']}", 'comparison_1_asset': f'{fid}-{a}', 'comparison_2_asset': f'{fid}-{b}',
                            'canonical_left': a, 'canonical_right': b})

    header = ('// Experiment 4, "Lines with edges 3": the handoff of 22 December 2026 (families 5-7 repeated from experiment 1, new families 18-22),\n'
              '// assembled by tools/assemble_study4_stimuli.py (do not edit by hand): families 5-7 are experiment 1\'s own files, 18-22 the handoff\'s SVGs.\n'
              '// Conditions: A reference; E objects enlarged (line unchanged); L extension (line twice as long); P proportional enlargement (everything doubled); T thickness only.\n'
              '// Sizes are the file\'s box in mm; data/lines-with-edges-3/measurements.csv has the parts. align: "bottom" marks the upright family, drawn standing on a common ground line.\n')
    (site / 'stimuli.js').write_text(header + 'export const assets = ' + json.dumps(assets, indent=2) + ';\nexport const trials = ' + json.dumps(trials, indent=2) + ';\n')
    (data / 'assets.json').write_text(json.dumps(assets, indent=2) + '\n')
    (data / 'trials.json').write_text(json.dumps(trials, indent=2) + '\n')
    (data / 'families.json').write_text(json.dumps(list(families.values()), indent=2) + '\n')
    def write_csv(path, rows):
        with path.open('w', newline='') as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    write_csv(data / 'trials.csv', trials_csv)
    write_csv(data / 'measurements.csv', measurements)
    write_csv(data / 'stimuli-notation.csv', notation_rows)
    write_csv(data / 'comparisons-notation.csv', comparisons)
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font
        wb = Workbook(); ws = wb.active; ws.title = 'Stimuli'
        for sheet, rs in [(ws, notation_rows), (wb.create_sheet('Comparisons'), comparisons)]:
            sheet.append(list(rs[0]))
            for c in sheet[1]: c.font = Font(bold=True)
            for row in rs: sheet.append(list(row.values()))
        wb.save(data / 'stimuli-notation.xlsx')
    except ImportError:
        print('openpyxl not installed: stimuli-notation.xlsx not written')
    print(f'study 4: {len(families)} figures, {len(assets)} drawings, {len(trials)} screens -> site/4, data/lines-with-edges-3')

main()
