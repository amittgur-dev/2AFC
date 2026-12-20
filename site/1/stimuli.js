// Experiment 1, "Lines with edges": the figures of 22 October 2026, drawn
// from their measurements by tools/build_lines_stimuli.py (do not edit by
// hand). Conditions: A reference; E edges enlarged; L extension (length
// doubled); P proportional enlargement (every dimension doubled); T thickness
// only (thickness doubled at the same length). Sizes are the drawn bounding
// box in mm; data/measurements.csv has the parts.
export const assets = {
  "1-A": {
    "src": "assets/1-A.svg",
    "widthMm": 40,
    "heightMm": 1
  },
  "1-L": {
    "src": "assets/1-L.svg",
    "widthMm": 80,
    "heightMm": 1
  },
  "1-P": {
    "src": "assets/1-P.svg",
    "widthMm": 80,
    "heightMm": 2
  },
  "1-T": {
    "src": "assets/1-T.svg",
    "widthMm": 40,
    "heightMm": 2
  },
  "2-A": {
    "src": "assets/2-A.svg",
    "widthMm": 40,
    "heightMm": 2
  },
  "2-L": {
    "src": "assets/2-L.svg",
    "widthMm": 80,
    "heightMm": 2
  },
  "2-P": {
    "src": "assets/2-P.svg",
    "widthMm": 80,
    "heightMm": 4
  },
  "2-T": {
    "src": "assets/2-T.svg",
    "widthMm": 40,
    "heightMm": 4
  },
  "3-A": {
    "src": "assets/3-A.svg",
    "widthMm": 40,
    "heightMm": 16
  },
  "3-L": {
    "src": "assets/3-L.svg",
    "widthMm": 80,
    "heightMm": 16
  },
  "3-P": {
    "src": "assets/3-P.svg",
    "widthMm": 80,
    "heightMm": 32
  },
  "3-T": {
    "src": "assets/3-T.svg",
    "widthMm": 40,
    "heightMm": 32
  },
  "4-A": {
    "src": "assets/4-A.svg",
    "widthMm": 40,
    "heightMm": 32
  },
  "4-L": {
    "src": "assets/4-L.svg",
    "widthMm": 80,
    "heightMm": 32
  },
  "4-P": {
    "src": "assets/4-P.svg",
    "widthMm": 80,
    "heightMm": 64
  },
  "4-T": {
    "src": "assets/4-T.svg",
    "widthMm": 40,
    "heightMm": 64
  },
  "5-A": {
    "src": "assets/5-A.svg",
    "widthMm": 45.0,
    "heightMm": 4.5
  },
  "5-E": {
    "src": "assets/5-E.svg",
    "widthMm": 54,
    "heightMm": 9
  },
  "5-L": {
    "src": "assets/5-L.svg",
    "widthMm": 81.0,
    "heightMm": 4.5
  },
  "5-P": {
    "src": "assets/5-P.svg",
    "widthMm": 90,
    "heightMm": 9
  },
  "5-T": {
    "src": "assets/5-T.svg",
    "widthMm": 45.0,
    "heightMm": 4.5
  },
  "6-A": {
    "src": "assets/6-A.svg",
    "widthMm": 37.8,
    "heightMm": 7.2
  },
  "6-E": {
    "src": "assets/6-E.svg",
    "widthMm": 39.6,
    "heightMm": 14.4
  },
  "6-L": {
    "src": "assets/6-L.svg",
    "widthMm": 73.8,
    "heightMm": 7.2
  },
  "6-P": {
    "src": "assets/6-P.svg",
    "widthMm": 75.6,
    "heightMm": 14.4
  },
  "6-T": {
    "src": "assets/6-T.svg",
    "widthMm": 37.8,
    "heightMm": 7.2
  },
  "7-A": {
    "src": "assets/7-A.svg",
    "widthMm": 43.92,
    "heightMm": 5.94
  },
  "7-E": {
    "src": "assets/7-E.svg",
    "widthMm": 51.84,
    "heightMm": 11.88
  },
  "7-L": {
    "src": "assets/7-L.svg",
    "widthMm": 79.92,
    "heightMm": 5.94
  },
  "7-P": {
    "src": "assets/7-P.svg",
    "widthMm": 87.84,
    "heightMm": 11.88
  },
  "7-T": {
    "src": "assets/7-T.svg",
    "widthMm": 43.92,
    "heightMm": 5.94
  },
  "8-A": {
    "src": "assets/8-A.svg",
    "widthMm": 32.18,
    "heightMm": 12.44
  },
  "8-L": {
    "src": "assets/8-L.svg",
    "widthMm": 63.61,
    "heightMm": 23.87
  },
  "8-P": {
    "src": "assets/8-P.svg",
    "widthMm": 64.36,
    "heightMm": 24.87
  },
  "8-T": {
    "src": "assets/8-T.svg",
    "widthMm": 32.93,
    "heightMm": 13.44
  }
};
export const trials = [
  {
    "id": "1.1",
    "family": 1,
    "name": "Plain line 1 mm",
    "group": "plain line",
    "source": "figure 1.1",
    "left": "L",
    "right": "P"
  },
  {
    "id": "1.2",
    "family": 1,
    "name": "Plain line 1 mm",
    "group": "plain line",
    "source": "figure 1.1",
    "left": "L",
    "right": "T"
  },
  {
    "id": "1.3",
    "family": 1,
    "name": "Plain line 1 mm",
    "group": "plain line",
    "source": "figure 1.1",
    "left": "P",
    "right": "T"
  },
  {
    "id": "2.1",
    "family": 2,
    "name": "Plain line 2 mm",
    "group": "plain line",
    "source": "figure 1.2",
    "left": "L",
    "right": "P"
  },
  {
    "id": "2.2",
    "family": 2,
    "name": "Plain line 2 mm",
    "group": "plain line",
    "source": "figure 1.2",
    "left": "L",
    "right": "T"
  },
  {
    "id": "2.3",
    "family": 2,
    "name": "Plain line 2 mm",
    "group": "plain line",
    "source": "figure 1.2",
    "left": "P",
    "right": "T"
  },
  {
    "id": "3.1",
    "family": 3,
    "name": "Plain line 16 mm",
    "group": "plain line",
    "source": "figure 1.3",
    "left": "L",
    "right": "P"
  },
  {
    "id": "3.2",
    "family": 3,
    "name": "Plain line 16 mm",
    "group": "plain line",
    "source": "figure 1.3",
    "left": "L",
    "right": "T"
  },
  {
    "id": "3.3",
    "family": 3,
    "name": "Plain line 16 mm",
    "group": "plain line",
    "source": "figure 1.3",
    "left": "P",
    "right": "T"
  },
  {
    "id": "4.1",
    "family": 4,
    "name": "Plain line 32 mm",
    "group": "plain line",
    "source": "figure 1.4",
    "left": "L",
    "right": "P"
  },
  {
    "id": "4.2",
    "family": 4,
    "name": "Plain line 32 mm",
    "group": "plain line",
    "source": "figure 1.4",
    "left": "L",
    "right": "T"
  },
  {
    "id": "4.3",
    "family": 4,
    "name": "Plain line 32 mm",
    "group": "plain line",
    "source": "figure 1.4",
    "left": "P",
    "right": "T"
  },
  {
    "id": "5.1",
    "family": 5,
    "name": "Double-headed arrow",
    "group": "line with edges",
    "source": "figure 2",
    "left": "E",
    "right": "L"
  },
  {
    "id": "5.2",
    "family": 5,
    "name": "Double-headed arrow",
    "group": "line with edges",
    "source": "figure 2",
    "left": "E",
    "right": "P"
  },
  {
    "id": "5.3",
    "family": 5,
    "name": "Double-headed arrow",
    "group": "line with edges",
    "source": "figure 2",
    "left": "E",
    "right": "T"
  },
  {
    "id": "5.4",
    "family": 5,
    "name": "Double-headed arrow",
    "group": "line with edges",
    "source": "figure 2",
    "left": "L",
    "right": "P"
  },
  {
    "id": "5.5",
    "family": 5,
    "name": "Double-headed arrow",
    "group": "line with edges",
    "source": "figure 2",
    "left": "L",
    "right": "T"
  },
  {
    "id": "5.6",
    "family": 5,
    "name": "Double-headed arrow",
    "group": "line with edges",
    "source": "figure 2",
    "left": "P",
    "right": "T"
  },
  {
    "id": "6.1",
    "family": 6,
    "name": "Vertical end lines",
    "group": "line with edges",
    "source": "figure 3",
    "left": "E",
    "right": "L"
  },
  {
    "id": "6.2",
    "family": 6,
    "name": "Vertical end lines",
    "group": "line with edges",
    "source": "figure 3",
    "left": "E",
    "right": "P"
  },
  {
    "id": "6.3",
    "family": 6,
    "name": "Vertical end lines",
    "group": "line with edges",
    "source": "figure 3",
    "left": "E",
    "right": "T"
  },
  {
    "id": "6.4",
    "family": 6,
    "name": "Vertical end lines",
    "group": "line with edges",
    "source": "figure 3",
    "left": "L",
    "right": "P"
  },
  {
    "id": "6.5",
    "family": 6,
    "name": "Vertical end lines",
    "group": "line with edges",
    "source": "figure 3",
    "left": "L",
    "right": "T"
  },
  {
    "id": "6.6",
    "family": 6,
    "name": "Vertical end lines",
    "group": "line with edges",
    "source": "figure 3",
    "left": "P",
    "right": "T"
  },
  {
    "id": "7.1",
    "family": 7,
    "name": "Snake",
    "group": "snake",
    "source": "figure 4",
    "left": "E",
    "right": "L"
  },
  {
    "id": "7.2",
    "family": 7,
    "name": "Snake",
    "group": "snake",
    "source": "figure 4",
    "left": "E",
    "right": "P"
  },
  {
    "id": "7.3",
    "family": 7,
    "name": "Snake",
    "group": "snake",
    "source": "figure 4",
    "left": "E",
    "right": "T"
  },
  {
    "id": "7.4",
    "family": 7,
    "name": "Snake",
    "group": "snake",
    "source": "figure 4",
    "left": "L",
    "right": "P"
  },
  {
    "id": "7.5",
    "family": 7,
    "name": "Snake",
    "group": "snake",
    "source": "figure 4",
    "left": "L",
    "right": "T"
  },
  {
    "id": "7.6",
    "family": 7,
    "name": "Snake",
    "group": "snake",
    "source": "figure 4",
    "left": "P",
    "right": "T"
  },
  {
    "id": "8.1",
    "family": 8,
    "name": "Curve",
    "group": "curve",
    "source": "figure 5",
    "left": "L",
    "right": "P"
  },
  {
    "id": "8.2",
    "family": 8,
    "name": "Curve",
    "group": "curve",
    "source": "figure 5",
    "left": "L",
    "right": "T"
  },
  {
    "id": "8.3",
    "family": 8,
    "name": "Curve",
    "group": "curve",
    "source": "figure 5",
    "left": "P",
    "right": "T"
  }
];
