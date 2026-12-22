"""Check that the portable data files match the deployed stimuli of the line
studies: study 1 (site/1, data/), study 3 (site/3, data/lines-with-edges-2/) and
study 4 (site/4, data/lines-with-edges-3/).

Usage: python3 tools/check_data.py   (from the repository root)"""
from pathlib import Path
import csv, json, math
root = Path(__file__).resolve().parents[1]
for site, data, n_assets, n_trials in [('site/1', 'data', 35, 33), ('site/3', 'data/lines-with-edges-2', 40, 39), ('site/4', 'data/lines-with-edges-3', 39, 32)]:
    source = (root / site / 'stimuli.js').read_text()
    assets = json.loads(source.split('export const assets = ')[1].split(';\nexport const trials')[0])
    trials = json.loads(source.split('export const trials = ')[1].strip().removesuffix(';'))
    assert assets == json.loads((root / data / 'assets.json').read_text()), f'{data}/assets.json differs from {site}/stimuli.js'
    assert trials == json.loads((root / data / 'trials.json').read_text()), f'{data}/trials.json differs from {site}/stimuli.js'
    assert len(assets) == n_assets and len(trials) == n_trials, (site, len(assets), len(trials))
    measurements = list(csv.DictReader((root / data / 'measurements.csv').open()))
    assert len(measurements) == n_assets
    for r in measurements:
        a = assets[r['asset_id']]
        assert r['src'].startswith(site + '/') and (root / r['src']).is_file() and '<svg' in (root / r['src']).read_text(), r['src']
        assert float(r['total_width_mm']) == a['widthMm'] and float(r['total_height_mm']) == a['heightMm']
        if r['main_length_mm']:  # family 20 (arrowheads without a line) has no body
            assert math.isclose(float(r['main_length_mm']) / float(r['main_thickness_mm']), float(r['main_thickness_to_length'].split(':')[1]), rel_tol=1e-3)
        else:
            assert r['main_thickness_mm'] == '' and r['main_thickness_to_length'] == ''
    assert len(list(csv.DictReader((root / data / 'trials.csv').open()))) == n_trials
    print(f'{site}: portable JSON/CSV in {data}/ match the app; all {n_assets} drawings, {n_trials} screens and body ratios verified.')
