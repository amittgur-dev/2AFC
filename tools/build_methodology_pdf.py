#!/usr/bin/env python3
"""Build the "Experiment Methodology" PDF for the ethics application: every page
a participant sees, in order, with a short note only where a screen is not
self-explanatory, plus the participant information and consent page.

Usage: python3 tools/build_methodology_pdf.py <screens-dir> [study] [output.pdf]
The screenshots come from tools/screenshot_methodology.mjs.
"""
import datetime
import glob
import os
import sys

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

screens = sys.argv[1]
study = sys.argv[2] if len(sys.argv) > 2 else '1'
STUDIES = {'1': ('Lines with edges', 33, 'Methodology - Lines with edges.pdf', '1.1'), '2': ('Similarity with rotation', 96, 'Methodology - Similarity with rotation.pdf', '1.1'),
           '3': ('Lines with edges 2', 39, 'Methodology - Lines with edges 2.pdf', '9.1'), '4': ('Lines with edges 3', 32, 'Methodology - Lines with edges 3.pdf', '5.1')}
study_name, n_screens, default_name, example_trial = STUDIES[study]
# The research team of each study: the Lines studies with Ivana Bianchi, Similarity with rotation with Ruth Kimchi.
co_author, co_affiliation = ('Ruth Kimchi', 'University of Haifa') if study == '2' else ('Ivana Bianchi', 'University of Macerata')  # example: the 1 mm plain line / the square of squares / the 1:10 plain line
out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', default_name)
pdfmetrics.registerFont(TTFont('Sans', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('Sans-Bold', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))

PAGE = landscape(A4)
W, H = PAGE
M = 40  # margin in points
INK = colors.HexColor('#111111')
GREY = colors.HexColor('#555555')
LINE = colors.HexColor('#c8c8c8')


def shot(pattern):
    files = sorted(glob.glob(os.path.join(screens, pattern)))
    if not files:
        sys.exit('missing screenshot ' + pattern)
    return files[0]


PAGES = [
    ('1. Welcome page', None, shot('01-first-page.png')),
    ('2. Participant information and consent', 'The text of this page is submitted separately as the informed consent document.', shot('02-consent-information.png')),
    ('3. Screen calibration',
     'The participant holds a card of the standard ID-card size (an ID or bank card) against the screen and adjusts the outline until it matches the card. '
     'This tells the program the size of a pixel on that screen, so that the objects in the experiment are shown at their true physical size. '
     'Nothing about the card is recorded.',
     shot('04b-calibration-matched.png')),
    ('4. Instructions', None, shot('05-instructions.png')),
    ('5. Similarity judgement question (example)',
     f'One of the {n_screens} screens, which are presented in random order. The participant chooses B or C with the left or right arrow key. '
     'There is no time limit and no feedback.',
     shot(f'06-trial-*-{example_trial}-*.png')),
    ('6. Final question',
     'One multiple-choice question about the study, shown after the last screen; the options appear in random order. It serves to tell people from automated agents and does not affect the data recorded.',
     shot('06c-final-question.png')),
    ('7. End', None, shot('07-finished.png')),
]

if study == '2':  # consent opens this study, the welcome page follows
    welcome, consent = PAGES[0], PAGES[1]
    judgement = ('Similarity judgement trial (example)',
                 'The 96 trials come in two stages of 48, one with textures and one with figures of four parts; half of the participants start with each. Every question appears with its two '
                 'comparison objects both ways round, twice, in random order. The left arrow key chooses the left object, the right arrow key the right one. After 3 seconds without an answer '
                 'a short sound is played and the next trial begins. There is no feedback on the answers.', shot(f'06-trial-*-{example_trial}-*.png'))
    PAGES[4:5] = [
        ('5. Sound check', 'The participant hears four random numbers from 1 to 9 and types them. After a wrong answer new numbers are played. This makes sure that the sound is on, and helps to tell people from automated agents.', shot('05-sound.png')),
        ('6. Reminder before each training', 'Followed by a training of 6 trials taken at random from the stage that comes next.', shot('05-reminder.png')),
        ('7. After each training', 'In the second stage the text reads "Press Start to continue the experiment."', shot('05-ready.png')),
        ('8. ' + judgement[0],) + judgement[1:],
        ('9. Between the two stages', 'After this page the reminder (page 6), a new training and page 7 are shown again, and then the second stage.', shot('05-halfway.png')),
    ]
    PAGES[9:] = [(f'{10 + i}. ' + p[0].split('. ', 1)[1],) + p[1:] for i, p in enumerate(PAGES[9:])]
    PAGES += [('12. Only if nobody responds in a training', 'Shown after a training in which no trial was answered; the training is then repeated once.', shot('05-retrain.png')),
              ('13. Only if the repeated training gets no response either', 'The experiment ends here.', shot('05-stopped.png'))]
    PAGES[:2] = [('1. Participant information and consent',) + consent[1:], ('2. Welcome page',) + welcome[1:]]

c = canvas.Canvas(out, pagesize=PAGE)
c.setTitle(f'Methodology - {study_name}')
c.setAuthor(f'{co_author}, Amit Gur' if study == '2' else f'Amit Gur, {co_author}')
c.setSubject(f'Similarity judgement ({study_name}): an online two-alternative forced-choice experiment')

# Title page.
c.setFillColor(INK)
c.setFont('Sans-Bold', 30)
c.drawString(M, H - 110, 'Methodology of the study')
c.setFont('Sans', 14)
c.drawString(M, H - 140, f'Similarity judgement ({study_name}): an online two-alternative forced-choice experiment')
c.setFont('Sans', 11)
c.setFillColor(GREY)
c.drawString(M, H - 162, '  ·  '.join([f'{co_author}, {co_affiliation}', 'Amit Gur, University of Antwerp'][::1 if study == '2' else -1]) + '  ·  ' + datetime.date.today().strftime('%B %Y'))
c.setFillColor(INK)
body = ParagraphStyle('body', fontName='Sans', fontSize=11, leading=16, textColor=INK)
intro = Paragraph('This document shows every page a participant sees, in the order in which the pages appear. '
                  'The experiment runs in the participant\'s own web browser and takes '
                  + ('about 10 minutes. It has two stages; each starts with a reminder of the task and a short training.' if study == '2' else
                     f'1 to 3 minutes. Pages 1 to 4 and 6 to 7 are shown once; page 5 is repeated for each of the {n_screens} questions.'), body)
w, h = intro.wrap(W - 2 * M - 200, H)
intro.drawOn(c, M, H - 200 - h)
y = H - 215 - h
c.setFont('Sans-Bold', 11)
c.drawString(M, y, 'Pages')
y -= 18
c.setFont('Sans', 11)
for title, _, _ in PAGES:
    c.drawString(M + 12, y, title)
    y -= 16
c.showPage()

# One screen per page.
note_style = ParagraphStyle('note', fontName='Sans', fontSize=10.5, leading=14.5, textColor=GREY)
for title, note, image in PAGES:
    c.setFillColor(INK)
    c.setFont('Sans-Bold', 15)
    c.drawString(M, H - M - 10, title)
    top = H - M - 24
    if note:
        p = Paragraph(note, note_style)
        w, h = p.wrap(W - 2 * M, 200)
        p.drawOn(c, M, top - h)
        top -= h + 8
    img = ImageReader(image)
    iw, ih = img.getSize()
    avail_w, avail_h = W - 2 * M, top - M
    scale = min(avail_w / iw, avail_h / ih)
    dw, dh = iw * scale, ih * scale
    x = (W - dw) / 2
    y = top - dh
    c.drawImage(img, x, y, dw, dh)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.6)
    c.rect(x, y, dw, dh, stroke=1, fill=0)
    c.showPage()

c.save()
print(out, os.path.getsize(out) // 1024, 'KB')
