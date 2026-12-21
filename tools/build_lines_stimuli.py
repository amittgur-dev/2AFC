"""Build the two line studies from the researcher's figures, drawing every
stimulus from its measurements (the figures are the reference, their artwork
is never copied):

  study 1, "Lines with edges" (Examples_Oct_22nd.pdf, 22 October 2026):
    1-4  plain line 40 mm long, 1 / 2 / 16 / 32 mm thick      L, P, T
    5    double-headed arrow, shaft 36 x 0.9, heads 4.5 x 4.5  E, L, P, T
    6    vertical end lines, shaft 36 x 0.9, bars 0.9 x 7.2    E, L, P, T
    7    snake, body 36 x 1.8, head 7.92 x 5.94               E, L, P, T
    8    sine curve, centreline 40 mm long, 1 mm thick         L, P, T
    -> site/1/assets, site/1/stimuli.js, data/

  study 3, "Lines with edges 2" (data/lines-with-edges-2/handoff, 21
  December 2026; families continue study 1's numbering):
    9-13   plain line 40 mm long, 4 / 5.66 / 8 / 11.31 / 22.63 mm thick   L, P, T
    14     arrow, heads 4.5 x 4.5 on the line, 9 mm either side of its midpoint
    15     snake, head 7.92 x 5.94 centred on the body's midpoint
    16     arrow, heads 10.8 mm above the line's axis
    17     snake, head 10.8 mm above the body's axis            (14-17: E, L, P, T)
    -> site/3/assets, site/3/stimuli.js, data/lines-with-edges-2/

Comparisons: L "extension" (length doubled), P "proportional enlargement"
(every dimension doubled, in 14-17 also the objects' distances from the
midpoint), T "thickness only" (thickness doubled at the same length), E
"edges/objects enlarged" (the edge objects alone doubled about their own
centres). Every pair of comparisons of a figure is one 2AFC screen, in the
figure's letter order: 3 screens for three comparisons, 6 for four.

Writes <site>/assets/*.svg, <site>/stimuli.js and <data>/{assets.json,
trials.json, trials.csv, measurements.csv, families.json,
stimuli-notation.csv, comparisons-notation.csv, stimuli-notation.xlsx}.
Usage: python3 tools/build_lines_stimuli.py [1|3]   (from the repository root; default: both)
"""
from pathlib import Path
import csv, json, math, sys
from itertools import combinations

root = Path(__file__).resolve().parents[1]

def fmt(v):
    return f'{v:.4f}'.rstrip('0').rstrip('.')

def ratio(length, thickness):
    r = length / thickness
    return f'1:{fmt(r)}'

def svg(width, height, body, origin=(0, 0)):
    x0, y0 = origin
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{fmt(x0)} {fmt(y0)} {fmt(width)} {fmt(height)}" '
            f'width="{fmt(width)}" height="{fmt(height)}">\n{body}\n</svg>\n')

# ---------- drawings (all dimensions in mm) ----------
def plain(length, t):
    return svg(length, t, f'<rect x="0" y="0" width="{fmt(length)}" height="{fmt(t)}" fill="#000"/>'), length, t

def arrow(body, t, head):
    """Shaft of `body` x `t` between two filled triangular heads of `head` x `head`."""
    H = max(head, t); cy = H / 2
    W = body + 2 * head
    parts = [
        f'<polygon points="0,{fmt(cy)} {fmt(head)},{fmt(cy - head / 2)} {fmt(head)},{fmt(cy + head / 2)}" fill="#000"/>',
        f'<rect x="{fmt(head)}" y="{fmt(cy - t / 2)}" width="{fmt(body)}" height="{fmt(t)}" fill="#000"/>',
        f'<polygon points="{fmt(W)},{fmt(cy)} {fmt(W - head)},{fmt(cy - head / 2)} {fmt(W - head)},{fmt(cy + head / 2)}" fill="#000"/>',
    ]
    return svg(W, H, '\n'.join(parts)), W, H

def vertical(body, t, bw, bh):
    """Shaft of `body` x `t` between two vertical bars of `bw` x `bh`, centred on the shaft."""
    H = max(bh, t); cy = H / 2
    W = body + 2 * bw
    parts = [
        f'<rect x="0" y="{fmt(cy - bh / 2)}" width="{fmt(bw)}" height="{fmt(bh)}" fill="#000"/>',
        f'<rect x="{fmt(bw)}" y="{fmt(cy - t / 2)}" width="{fmt(body)}" height="{fmt(t)}" fill="#000"/>',
        f'<rect x="{fmt(W - bw)}" y="{fmt(cy - bh / 2)}" width="{fmt(bw)}" height="{fmt(bh)}" fill="#000"/>',
    ]
    return svg(W, H, '\n'.join(parts)), W, H

def snake(body, t, hw, hh):
    """Body of `body` x `t` entering a head of `hw` x `hh` on the right (rounded head with two eye slits)."""
    H = max(hh, t); cy = H / 2
    W = body + hw
    x0, y0 = body, cy - hh / 2
    P = lambda u, v: f'{fmt(x0 + u * hw)},{fmt(y0 + v * hh)}'
    head = (f'M {P(0, 0.35)} C {P(0.12, 0.12)} {P(0.26, 0)} {P(0.46, 0)} C {P(0.66, 0)} {P(0.86, 0.2)} {P(0.96, 0.4)} '
            f'Q {P(1, 0.5)} {P(0.96, 0.6)} C {P(0.86, 0.8)} {P(0.66, 1)} {P(0.46, 1)} C {P(0.26, 1)} {P(0.12, 0.88)} {P(0, 0.65)} Z')
    eyes = ''.join(f'<ellipse cx="{fmt(x0 + 0.72 * hw)}" cy="{fmt(y0 + v * hh)}" rx="{fmt(0.035 * hw)}" ry="{fmt(0.085 * hh)}" fill="#fff"/>' for v in (0.24, 0.76))
    parts = [
        f'<rect x="0" y="{fmt(cy - t / 2)}" width="{fmt(body + 0.3 * hw)}" height="{fmt(t)}" fill="#000"/>',
        f'<path d="{head}" fill="#000"/>',
        eyes,
    ]
    return svg(W, H, '\n'.join(parts)), W, H

def arrow_mid(body, t, head, offset, above):
    """Line of `body` x `t` with two triangular heads of `head` x `head` whose
    centres are `offset` mm either side of the line's midpoint, pointing
    outwards, on the line's axis (`above` = 0) or `above` mm above it."""
    W = body
    H = max(head, t) if above == 0 else above + head / 2 + t / 2
    cy = H / 2 if above == 0 else above + head / 2          # the line's axis
    hy = cy - above                                         # the heads' centre line
    parts = [f'<rect x="0" y="{fmt(cy - t / 2)}" width="{fmt(body)}" height="{fmt(t)}" fill="#000"/>']
    for cx, direction in ((body / 2 - offset, -1), (body / 2 + offset, 1)):
        apex = cx + direction * head / 2; base = cx - direction * head / 2
        parts.append(f'<polygon points="{fmt(base)},{fmt(hy - head / 2)} {fmt(base)},{fmt(hy + head / 2)} {fmt(apex)},{fmt(hy)}" fill="#000"/>')
    return svg(W, H, '\n'.join(parts)), W, H

def snake_head(x0, y0, hw, hh):
    """The head outline of snake() (flat back on the left, pointing right) and its eyes, at (x0, y0)."""
    P = lambda u, v: f'{fmt(x0 + u * hw)},{fmt(y0 + v * hh)}'
    head = (f'M {P(0, 0.35)} C {P(0.12, 0.12)} {P(0.26, 0)} {P(0.46, 0)} C {P(0.66, 0)} {P(0.86, 0.2)} {P(0.96, 0.4)} '
            f'Q {P(1, 0.5)} {P(0.96, 0.6)} C {P(0.86, 0.8)} {P(0.66, 1)} {P(0.46, 1)} C {P(0.26, 1)} {P(0.12, 0.88)} {P(0, 0.65)} Z')
    eyes = ''.join(f'<ellipse cx="{fmt(x0 + 0.72 * hw)}" cy="{fmt(y0 + v * hh)}" rx="{fmt(0.035 * hw)}" ry="{fmt(0.085 * hh)}" fill="#fff"/>' for v in (0.24, 0.76))
    return f'<path d="{head}" fill="#000"/>', eyes

def snake_mid(body, t, hw, hh, above):
    """Body of `body` x `t` with the head of `hw` x `hh` centred on the body's
    midpoint: on the axis (`above` = 0, the body passes through the head) or
    `above` mm above it (detached)."""
    W = body
    H = max(hh, t) if above == 0 else above + hh / 2 + t / 2
    cy = H / 2 if above == 0 else above + hh / 2
    head, eyes = snake_head(body / 2 - hw / 2, cy - above - hh / 2, hw, hh)
    parts = [f'<rect x="0" y="{fmt(cy - t / 2)}" width="{fmt(body)}" height="{fmt(t)}" fill="#000"/>', head, eyes]
    return svg(W, H, '\n'.join(parts)), W, H

CURVE_ASPECT = 5.64 / 31.0  # amplitude : period, as in the figure (bounding box 32 x 12.28 mm at 1 mm)

def curve(arc, t):
    """One period of a sine wave with centreline arc length `arc`, stroked `t` thick, butt ends."""
    a_over_w = CURVE_ASPECT
    def arc_len(w):
        a = a_over_w * w; n = 4000; s = 0; px = py = None
        for i in range(n + 1):
            x = w * i / n; y = -a * math.sin(2 * math.pi * x / w)
            if px is not None: s += math.hypot(x - px, y - py)
            px, py = x, y
        return s
    lo, hi = 1.0, 200.0
    for _ in range(80):
        mid = (lo + hi) / 2
        if arc_len(mid) < arc: lo = mid
        else: hi = mid
    w = (lo + hi) / 2; a = a_over_w * w
    theta = math.atan(2 * math.pi * a / w)           # slope at the ends
    ex, ey = (t / 2) * math.sin(theta), (t / 2) * math.cos(theta)  # butt-cap half extents at the ends
    W = w + 2 * ex; H = 2 * a + t
    n = 240
    pts = ' '.join(f'{fmt(ex + w * i / n)},{fmt(t / 2 + a - a * math.sin(2 * math.pi * i / n))}' for i in range(n + 1))
    body = f'<polyline points="{pts}" fill="none" stroke="#000" stroke-width="{fmt(t)}" stroke-linecap="butt" stroke-linejoin="round"/>'
    return svg(W, H, body), W, H, w, a

# ---------- the figures ----------
LABEL = {'A': 'reference', 'E': 'edges enlarged', 'L': 'extension', 'P': 'proportional enlargement', 'T': 'thickness only'}
NOTATION_BODY = {'A': 'B', 'E': 'B', 'L': 'Bext', 'P': 'Benl', 'T': 'Bthk'}
NOTATION_EDGE = {'A': 'E', 'E': 'Eenl', 'L': 'E', 'P': 'Eenl', 'T': 'E'}

def study1_families():
    families = []  # dicts: id, name, group, kind, figure, variants (ordered as in the PDF), parts
    def plain_family(fid, figure, t):
        v = {'A': (40, t), 'L': (80, t), 'P': (80, 2 * t), 'T': (40, 2 * t)}
        families.append({'id': fid, 'name': f'Plain line {fmt(t)} mm', 'group': 'plain line', 'figure': figure, 'kind': 'plain', 'order': ['L', 'P', 'T'], 'spec': v,
                         'body_part': 'line', 'edge_part': None, 'previous_measured_figure': figure})
    for fid, (figure, t) in enumerate([('1.1', 1), ('1.2', 2), ('1.3', 16), ('1.4', 32)], start=1):
        plain_family(fid, figure, t)
    families.append({'id': 5, 'name': 'Double-headed arrow', 'group': 'line with edges', 'figure': '2', 'kind': 'arrow', 'order': ['E', 'L', 'P', 'T'],
                     'spec': {'A': (36, 0.9, 4.5), 'E': (36, 0.9, 9), 'L': (72, 0.9, 4.5), 'P': (72, 1.8, 9), 'T': (36, 1.8, 4.5)},
                     'body_part': 'shaft', 'edge_part': 'two arrowheads'})
    families.append({'id': 6, 'name': 'Vertical end lines', 'group': 'line with edges', 'figure': '3', 'kind': 'vertical', 'order': ['E', 'L', 'P', 'T'],
                     'spec': {'A': (36, 0.9, 0.9, 7.2), 'E': (36, 0.9, 1.8, 14.4), 'L': (72, 0.9, 0.9, 7.2), 'P': (72, 1.8, 1.8, 14.4), 'T': (36, 1.8, 0.9, 7.2)},
                     'body_part': 'shaft', 'edge_part': 'two vertical end lines'})
    families.append({'id': 7, 'name': 'Snake', 'group': 'snake', 'figure': '4', 'kind': 'snake', 'order': ['E', 'L', 'P', 'T'],
                     'spec': {'A': (36, 1.8, 7.92, 5.94), 'E': (36, 1.8, 15.84, 11.88), 'L': (72, 1.8, 7.92, 5.94), 'P': (72, 3.6, 15.84, 11.88), 'T': (36, 3.6, 7.92, 5.94)},
                     'body_part': 'snake body', 'edge_part': 'head'})
    families.append({'id': 8, 'name': 'Curve', 'group': 'curve', 'figure': '5', 'kind': 'curve', 'order': ['L', 'P', 'T'],
                     'spec': {'A': (40, 1), 'L': (80, 1), 'P': (80, 2), 'T': (40, 2)},
                     'body_part': 'curve (centreline)', 'edge_part': None})
    return families

def study3_families():
    """The handoff of 21 December 2026 (data/lines-with-edges-2/handoff/README.md)."""
    families = []
    # Plain lines: thickness 2^(k/2) for k = 4, 5, 6, 7, 9; named by the thickness:length ratio.
    for fid, (figure, k, ratio_name) in enumerate([('6', 4, '1:10'), ('7', 5, '1:7.07'), ('8', 6, '1:5'), ('9', 7, '1:3.54'), ('10', 9, '1:1.77')], start=9):
        t = 2 ** (k / 2)
        families.append({'id': fid, 'name': f'Plain line {ratio_name}', 'group': 'plain line', 'figure': figure, 'kind': 'plain', 'order': ['L', 'P', 'T'],
                         'spec': {'A': (40, t), 'L': (80, t), 'P': (80, 2 * t), 'T': (40, 2 * t)}, 'body_part': 'line', 'edge_part': None})
    # Arrow: (body, thickness, head, offset of the heads' centres from the midpoint, height of their centres above the axis).
    def arrow_specs(above):
        return {'A': (36, 0.9, 4.5, 9, above), 'E': (36, 0.9, 9, 9, above), 'L': (72, 0.9, 4.5, 9, above), 'P': (72, 1.8, 9, 18, 2 * above), 'T': (36, 1.8, 4.5, 9, above)}
    def snake_specs(above):
        return {'A': (36, 1.8, 7.92, 5.94, above), 'E': (36, 1.8, 15.84, 11.88, above), 'L': (72, 1.8, 7.92, 5.94, above), 'P': (72, 3.6, 15.84, 11.88, 2 * above), 'T': (36, 3.6, 7.92, 5.94, above)}
    families.append({'id': 14, 'name': 'Double-headed arrow, heads in the middle of the line', 'group': 'objects in the middle', 'figure': '11', 'kind': 'arrow_mid', 'order': ['E', 'L', 'P', 'T'],
                     'spec': arrow_specs(0), 'body_part': 'line', 'edge_part': 'two arrowheads, on the line either side of its midpoint'})
    families.append({'id': 15, 'name': 'Snake, head in the middle of the body', 'group': 'objects in the middle', 'figure': '12', 'kind': 'snake_mid', 'order': ['E', 'L', 'P', 'T'],
                     'spec': snake_specs(0), 'body_part': 'snake body', 'edge_part': 'head, centred on the body'})
    families.append({'id': 16, 'name': 'Double-headed arrow, heads above the line', 'group': 'objects above the line', 'figure': '13', 'kind': 'arrow_mid', 'order': ['E', 'L', 'P', 'T'],
                     'spec': arrow_specs(10.8), 'body_part': 'line', 'edge_part': 'two arrowheads, above the line'})
    families.append({'id': 17, 'name': 'Snake, head above the body', 'group': 'objects above the line', 'figure': '14', 'kind': 'snake_mid', 'order': ['E', 'L', 'P', 'T'],
                     'spec': snake_specs(10.8), 'body_part': 'snake body', 'edge_part': 'head, above the body'})
    return families

STUDIES = {
    '1': {'site': 'site/1', 'data': 'data', 'families': study1_families, 'label': 'Experiment 1, "Lines with edges": the figures of 22 October 2026',
          'conditions': 'A reference; E edges enlarged; L extension (length doubled); P proportional enlargement (every dimension doubled); T thickness only (thickness doubled at the same length)'},
    '3': {'site': 'site/3', 'data': 'data/lines-with-edges-2', 'families': study3_families, 'label': 'Experiment 3, "Lines with edges 2": the handoff of 21 December 2026 (families 9-17)',
          'conditions': 'A reference; E objects (arrowheads, head) enlarged; L extension (length doubled); P proportional enlargement (every dimension and the objects\' offsets doubled); T thickness only (thickness doubled at the same length)'},
}

def build(study):
  S = STUDIES[study]; study_site = S['site']
  site = root / S['site']; assets_dir = site / 'assets'; data = root / S['data']
  assets_dir.mkdir(parents=True, exist_ok=True); data.mkdir(parents=True, exist_ok=True)
  for old in assets_dir.glob('*.svg'):
      old.unlink()
  families = S['families']()
  w_period = amp = None
  assets, measurements, notation_rows = {}, [], []
  for f in families:
      for v, spec in f['spec'].items():
          aid = f"{f['id']}-{v}"
          edge_w = edge_h = ''
          if f['kind'] == 'plain':
              length, t = spec; text, W, H = plain(length, t)
          elif f['kind'] == 'arrow':
              length, t, head = spec; text, W, H = arrow(length, t, head); edge_w = edge_h = head
          elif f['kind'] == 'vertical':
              length, t, bw, bh = spec; text, W, H = vertical(length, t, bw, bh); edge_w, edge_h = bw, bh
          elif f['kind'] == 'snake':
              length, t, hw, hh = spec; text, W, H = snake(length, t, hw, hh); edge_w, edge_h = hw, hh
          elif f['kind'] == 'arrow_mid':
              length, t, head, offset, above = spec; text, W, H = arrow_mid(length, t, head, offset, above); edge_w = edge_h = head
          elif f['kind'] == 'snake_mid':
              length, t, hw, hh, above = spec; text, W, H = snake_mid(length, t, hw, hh, above); edge_w, edge_h = hw, hh
          else:
              length, t = spec; text, W, H, w_period, amp = curve(length, t)
          (assets_dir / f'{aid}.svg').write_text(text)
          W, H = round(W, 2), round(H, 2)
          assets[aid] = {'src': f'assets/{aid}.svg', 'widthMm': W, 'heightMm': H}
          measurements.append({'asset_id': aid, 'family': f['id'], 'name': f['name'], 'variant': v, 'src': f'{study_site}/assets/{aid}.svg',
                               'total_width_mm': W, 'total_height_mm': H, 'main_length_mm': round(length, 3), 'main_thickness_mm': round(t, 3),
                               'main_thickness_to_length': ratio(length, t), 'edge_width_mm': edge_w, 'edge_height_mm': edge_h,
                               'comparison': LABEL[v], 'figure': f['figure']})
          has_edges = f['edge_part'] is not None
          notation = NOTATION_BODY[v] + (' ' + NOTATION_EDGE[v] if has_edges else '')
          notation_rows.append({'asset_id': aid, 'family': f['id'], 'family_name': f['name'], 'group': f['group'], 'condition_code': v, 'notation': notation,
                                'body_operation': {'A': 'unchanged', 'E': 'unchanged', 'L': 'ext', 'P': 'enl', 'T': 'thk'}[v],
                                'edge_operation': ({'A': 'unchanged', 'E': 'enl', 'L': 'unchanged', 'P': 'enl', 'T': 'unchanged'}[v] if has_edges else 'n/a'),
                                'body_part': f['body_part'], 'edge_part': f['edge_part'] or 'none',
                                'body_length_mm': round(length, 3), 'body_thickness_mm': round(t, 3), 'body_thickness_to_length': ratio(length, t),
                                'edge_width_mm': edge_w, 'edge_height_mm': edge_h, 'total_width_mm': W, 'total_height_mm': H, 'svg': f'{aid}.svg',
                                'notes': {'T': 'Thickness doubled at unchanged length.', 'E': 'Edge objects doubled; body unchanged.'}.get(v, '') + (' Curve: length is the centreline arc length.' if f['kind'] == 'curve' else '')})

  trials, trials_csv, comparisons = [], [], []
  for f in families:
      pair = 0
      for a, b in combinations(f['order'], 2):
          pair += 1
          tid = f"{f['id']}.{pair}"
          trials.append({'id': tid, 'family': f['id'], 'name': f['name'], 'group': f['group'], 'source': f"figure {f['figure']}", 'left': a, 'right': b})
          trials_csv.append({'order': len(trials_csv) + 1, 'trial_id': tid, 'family': f['id'], 'group': f['group'], 'name': f['name'], 'reference_asset': f"{f['id']}-A",
                             'left_label': 'B', 'left_variant': a, 'left_asset': f"{f['id']}-{a}", 'right_label': 'C', 'right_variant': b, 'right_asset': f"{f['id']}-{b}"})
          n = {r['asset_id']: r['notation'] for r in notation_rows}
          comparisons.append({'trial_id': tid, 'family': f['id'], 'family_name': f['name'], 'group': f['group'], 'reference': n[f"{f['id']}-A"],
                              'comparison_1_code': a, 'comparison_1': n[f"{f['id']}-{a}"], 'comparison_2_code': b, 'comparison_2': n[f"{f['id']}-{b}"],
                              'comparison': f"{n[f'{f[chr(105)+chr(100)]}-{a}'] if False else n[f'{f['id']}-{a}']}  vs  {n[f'{f['id']}-{b}']}",
                              'comparison_1_asset': f"{f['id']}-{a}", 'comparison_2_asset': f"{f['id']}-{b}", 'canonical_left': a, 'canonical_right': b})

  header = '\n'.join('// ' + l for l in (f"{S['label']}, drawn from their measurements by tools/build_lines_stimuli.py (do not edit by hand). "
                                         f"Conditions: {S['conditions']}. Sizes are the drawn bounding box in mm; {S['data']}/measurements.csv has the parts.").split('. ')) + '\n'
  (site / 'stimuli.js').write_text(header + 'export const assets = ' + json.dumps(assets, indent=2) + ';\nexport const trials = ' + json.dumps(trials, indent=2) + ';\n')
  (data / 'assets.json').write_text(json.dumps(assets, indent=2) + '\n')
  (data / 'trials.json').write_text(json.dumps(trials, indent=2) + '\n')
  (data / 'families.json').write_text(json.dumps([{'id': f['id'], 'name': f['name'], 'group': f['group'], 'figure': f['figure'], 'variants': ['A'] + f['order']} for f in families], indent=2) + '\n')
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
      for sheet, rows in [(ws, notation_rows), (wb.create_sheet('Comparisons'), comparisons)]:
          sheet.append(list(rows[0]))
          for c in sheet[1]: c.font = Font(bold=True)
          for r in rows: sheet.append(list(r.values()))
      wb.save(data / 'stimuli-notation.xlsx')
  except ImportError:
      print('openpyxl not installed: stimuli-notation.xlsx not written')
  print(f"study {study}: {len(families)} figures, {len(assets)} drawings, {len(trials)} screens" + (f'; curve period {fmt(w_period)} mm, amplitude {fmt(amp)} mm' if w_period else '') + f' -> {S["site"]}, {S["data"]}')

for study in (sys.argv[1:] or ['1', '3']):
    build(study)
