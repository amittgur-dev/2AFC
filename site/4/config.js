// Study configuration. Everything a researcher is expected to change lives here.
// Values marked DECISION are protocol choices made as working defaults; review
// them against README.md before recruiting.
export const config = {
  // Which 2AFC experiment this deployment runs (study 4, served at /4/). Recorded in every
  // session and submission. The second experiment reuses this app with its own
  // stimuli.js / assets and its own experiment id (see README).
  experiment: {id: 'exp3-lines-with-edges', name: 'Lines with edges 3'},
  // Bump protocolVersion whenever the design or participant-facing procedure
  // changes. A session stored in a participant's browser is continued only if
  // protocolVersion, stimulusSetVersion, layoutVersion and the whole `design`
  // block match; otherwise a fresh session starts.
  protocolVersion: '2026-10-06-v1',
  stimulusSetVersion: '2026-12-22-handoff-v1',
  layoutVersion: '2026-10-07-unit-lines-v2',

  study: {
    title: 'Similarity judgment',
    // Shown on the information/consent page. Fill these in before recruiting.
    institution: '',
    researcher: '',
    contactEmail: 'Amit.Gur@UAntwerpen.be',
    ethicsReference: '',
    durationMinutes: 3,
    // DECISION: the pilot uses a plain Continue button. Set true to require an
    // "I agree to take part" checkbox before continuing.
    requireConsentCheckbox: false,
    // DECISION: a separate consent page with the text below and an "I agree"
    // checkbox before anything else (consentPage), and an age and gender page
    // (demographics) before calibration.
    consentPage: true,
    consentText: [
      'Dear participant,',
      'You wish to participate in a scientific study of visual perception, on how people judge the similarity of simple figures, carried out by Amit Gur (University of Antwerp) and Ivana Bianchi (University of Macerata) under the leadership of Amit Gur.',
      'In a moment, we will present you a short computer task. First you match an outline on the screen to an ID card, so that the figures appear at their true size. Then you see 32 screens, each showing a reference object (A) and two comparison objects (B and C), and on each screen you indicate with the arrow keys or the mouse which of the two comparison objects looks more similar to the reference. There are no right or wrong answers. This will take about 5 minutes.',
      'This is an anonymous study: we do not collect your name, e-mail address or IP address, and you are not recognizable to the researchers at any time, nor in the data we collect. Your responses are stored together with your Prolific participant number, which only Prolific can link to you and which we remove from the dataset before publication. All data from this study are stored digitally, in a secure, password-protected database, for up to 10 years after the end of the study.',
      'You have the right to refuse to participate or stop participating in the study at any time, by closing this window. You do not have to explain this and this will not bring any disadvantage or loss of benefits. Data that has already been collected can be used for data analysis.',
      'The researchers of this study have the right to share anonymous data files with (inter)national colleagues in the context of scientific research. These databases are not accessible to other parties, including yourself or companies/organizations that are not part of scientific research institutions. The results are published in scientific journals and presentations in a form in which no participant is recognizable.',
      'This study has been approved by the Ethics Committee for the Social Sciences and Humanities of the University of Antwerp (reference SHW_2026_207, 14 December 2026).',
      'If you have any further questions or comments, please contact Amit Gur, Amit.Gur@UAntwerpen.be.',
    ],
    // Age and gender come from Prolific, so the page is off.
    demographics: false,
    minAge: 18,
    maxAge: 120,
    consentVersion: '2026-12-22-v1',
  },

  // This study's stage is 240 x 120 mm (the shared layout is 220 wide) so
  // that B and C are further apart, as in the figures, while a 13-inch laptop
  // still fits it (1259 CSS px at 5.11 px/mm). B and C sit 5 mm lower than
  // the shared layout so that the 64 mm tall plain lines clear the reference.
  // The widest pair (two 90 mm arrows) leaves 40 mm between B and C.
  // Study 1's stage and positions. groundMm: the upright street lamps (family 22, assets marked align 'bottom')
  // stand with their bottoms on this line, 4 mm above the stage's bottom edge. Family 19's 126 mm options would
  // cross the stage edge at the fixed positions, so on those screens the pair of options is centred with a 40 mm
  // gap instead (site/shared/geometry.js, placeObjects). Every other screen is placed exactly as in studies 1 and 3.
  layout: {stage: {width: 240, height: 120}, positions: {A: [120, 30], B: [55, 82], C: [185, 82]}, groundMm: 116},

  design: {
    // DECISION: where a control family (family 0) would be presented; this
    // set has none, so the setting is moot. 'random' mixes it in with every
    // other question; 'first' opens with it; 'excluded' drops it.
    controlPosition: 'random',
    // DECISION: shuffle all presentations per participant (seeded, recorded),
    // so figures and pair types (E/L/P/T) are fully interleaved rather
    // than grouped by object.
    randomizeTrialOrder: true,
    // Reject shuffles where two consecutive screens show the same object family.
    avoidConsecutiveSameFamily: true,
    // DECISION: left/right assignment of the two comparison conditions.
    // 'random'  - a recorded coin flip per presentation (33 presentations)
    // 'fixed'   - the canonical order from data/trials.json (33 presentations)
    // 'both'    - every pair in both orders (66 presentations). The interim
    //             record sent on leaving is then too large for the browser's
    //             64 KiB beacon limit, so a compact version is sent (a minimal
    //             one from about 70 answered screens); see EXPERIMENT_DATA.md.
    sideAssignment: 'random',
    // DECISION: how many times the whole set is presented. Each pass is
    // interleaved separately; the family constraint is also enforced across
    // the boundary between passes.
    repetitions: 1,
    // Blank stage between a response and the next presentation.
    interTrialIntervalMs: 500,
    // Keys accepted for the left (B) and right (C) object.
    keys: {left: ['ArrowLeft', 'b', 'B'], right: ['ArrowRight', 'c', 'C']},
    // How a response may be given: 'keyboard' (the keys above) and/or
    // 'pointer' (click or tap on the object). Desktop and laptop computers
    // only, so arrow keys only; clicks are ignored.
    responseMethods: ['keyboard'],
  },

  participant: {
    // Remember a participant's session in their browser so a reload resumes
    // it and a finished participant sees the completion page again. Off for
    // the pilot: every visit starts a fresh run.
    rememberSession: false,
    // URL parameters searched, in order, for a participant identifier.
    // e.g. ?pid=123 or Prolific's ?PROLIFIC_PID={{%PROLIFIC_PID%}}
    idParams: ['pid', 'PROLIFIC_PID', 'participant'],
    // DECISION: when the link carries no identifier, ask the participant to
    // make up a code on the first page and to reuse it in the other study.
    // No list ties codes to people unless they tell you their code. Set
    // false to allow anonymous runs. (Links made by
    // tools/make_participant_links.py carry the code and skip the question.)
    // Participants are recruited through Prolific, whose link carries
    // PROLIFIC_PID, so no code is asked for (false). Set true to ask for an
    // 8-digit code when the link carries no identifier.
    requireCode: false,
    // Accepted code pattern for a typed code: exactly 8 digits.
    codePattern: '^[0-9]{8}$',
    // Additional URL parameters copied verbatim into the session record.
    passthroughParams: ['STUDY_ID', 'SESSION_ID', 'source'],
  },

  storage: {
    // DECISION: where completed sessions are sent.
    // 'supabase'      - inserts into this experiment's tables in Supabase
    //                   (created by supabase/migrations/0005_lines_with_edges_study_3_tables.sql).
    // 'netlify-forms' - posts to the Netlify Forms endpoint of this site
    //                   (form "line-similarity-responses" in index.html).
    // 'endpoint'      - POSTs the session as JSON to `endpoint` below.
    // 'local'         - nothing is sent; participants download their file.
    mode: 'supabase',
    // Supabase project URL (https://<ref>.supabase.co) and anon/publishable
    // key, from the project's API settings. The anon key is public by design;
    // row level security lets it insert only.
    supabase: {url: 'https://yrgwlvqkqgqxcfcyxkta.supabase.co', anonKey: 'sb_publishable_xHK8bsu5oSo-xhYo8bk2lg_HIv6fHy2', sessionsTable: 'lines_with_edges_study_3_prolific_sessions', trialsTable: 'lines_with_edges_study_3_prolific_trials'},
    endpoint: '',
    formName: 'line-similarity-responses',
    // Send an interim record (flagged 'abandoned') if the participant leaves
    // after answering at least one screen but before the final record was
    // sent. Nothing is sent for dropouts before the first response. Each
    // reload mid-study sends one; records share the session_id.
    submitPartialOnLeave: true,
    // Offer a JSON/CSV download of the session on the completion page.
    allowDownload: false,
    // localStorage key for crash/reload recovery.
    localKey: 'line-similarity:4:session:v1', // keep distinct per experiment
  },

  // Final question (a check that a person did the study). The options are
  // shown in random order; which one is right is decided on the server
  // (supabase/migrations/0002_bot_checks.sql), not here. Only recorded.
  check: {enabled: true, question: 'Finally, which of these appeared in this study?', options: ['Lines and simple figures', 'Short videos', 'Written stories', 'Maths problems']},

  completion: {
    // Show a completion code on the final page (config.completion.code, or
    // the session id when that is empty). Off for the pilot.
    showCode: false,
    // The completion code. Leave empty to use the session id.
    code: '',
    // If set, a link/redirect offered after submission (e.g. a Prolific
    // completion URL). Leave empty for none.
    // Prolific completion URL, e.g. 'https://app.prolific.com/submissions/complete?cc=XXXXXXXX'
    // (the completion code from the Prolific study page). The final page
    // redirects there after redirectDelayMs once the responses are saved.
    // The Prolific study for this run was duplicated from study 3's, so it
    // carries the same completion code.
    redirectUrl: 'https://app.prolific.com/submissions/complete?cc=C130AK86',
    redirectDelayMs: 5000,
  },
};
