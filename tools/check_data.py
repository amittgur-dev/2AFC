"""Check that the portable data files match the deployed stimuli of experiment 1.

Usage: python3 tools/check_data.py   (from the repository root)"""
from pathlib import Path
import csv, json, math
root = Path(__file__).resolve().parents[1]
source = (root / 'site/1/stimuli.js').read_text()
assets = json.loads(source.split('export const assets = ')[1].split(';\nexport const trials')[0])
trials = json.loads(source.split('export const trials = ')[1].strip().removesuffix(';'))
assert assets == json.loads((root / 'data/assets.json').read_text())
assert trials == json.loads((root / 'data/trials.json').read_text())
assert len(assets) == 35 and len(trials) == 33
measurements = list(csv.DictReader((root / 'data/measurements.csv').open()))
assert len(measurements) == 35
for r in measurements:
    a = assets[r['asset_id']]
    assert (root / r['src']).is_file() and '<svg' in (root / r['src']).read_text()
    assert float(r['total_width_mm']) == a['widthMm'] and float(r['total_height_mm']) == a['heightMm']
    assert math.isclose(float(r['main_length_mm']) / float(r['main_thickness_mm']), float(r['main_thickness_to_length'].split(':')[1]), rel_tol=1e-3)
assert len(list(csv.DictReader((root / 'data/trials.csv').open()))) == 33
print('Portable JSON/CSV match the current app; all 35 drawings, 33 screens and body ratios verified.')
