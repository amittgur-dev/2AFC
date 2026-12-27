// Study configuration. Everything a researcher is expected to change lives here.
// Values marked DECISION are protocol choices made as working defaults; review
// them against README.md before recruiting.
export const config = {
  // Which of the two 2AFC experiments this deployment runs. Recorded in every
  // session and submission. The second experiment reuses this app with its own
  // stimuli.js / assets and its own experiment id (see README).
  experiment: {id: 'exp2-similarity-with-rotation', name: 'Similarity with rotation'},
  // Bump protocolVersion whenever the design or participant-facing procedure
  // changes. A session stored in a participant's browser is continued only if
  // protocolVersion, stimulusSetVersion, layoutVersion and the whole `design`
  // block match; otherwise a fresh session starts.
  protocolVersion: '2026-12-27-v6', // v2: consent page first, viewing distance asked for, new instructions; v3: two blocks with training, both side orders twice, 3.5 s limit; v4: other sound, a training without any response is repeated once; v5: sound check, the time-up sound is heard as the objects disappear; v6: 3 s limit
  stimulusSetVersion: 'squares-diamonds-2026-10-31',
  layoutVersion: '2026-12-26-no-letters-v1',
  // The objects carry no letters: the upper one is the reference, the lower two are "left" and "right".
  layout: {labels: false},

  study: {
    title: 'Similarity judgment',
    // Shown on the information/consent page. Fill these in before recruiting.
    institution: '',
    researcher: '',
    contactEmail: 'Amit.Gur@UAntwerpen.be',
    ethicsReference: '',
    durationMinutes: 10,
    // DECISION: the pilot uses a plain Continue button. Set true to require an
    // "I agree to take part" checkbox before continuing.
    requireConsentCheckbox: false,
    // DECISION: a separate consent page with the text below and an "I agree"
    // checkbox before anything else (consentPage), and an age and gender page
    // (demographics) before calibration.
    consentPage: true,
    // The consent page opens the study, before the welcome page.
    consentFirst: true,
    consentText: [
      'Before we begin, please read the following information regarding this experiment and the use of the data obtained in it.',
      'This is a study of visual perception, on how people judge the similarity of simple figures. It is carried out under the leadership of Ruth Kimchi (University of Haifa) and Amit Gur (University of Antwerp). You will see a series of screens with three images each, and indicate with the left and right arrow keys which of the two lower images is more similar to the upper one. Each screen is shown for at most 3 seconds, and a short sound tells you when the time is over. The experiment takes about 10 minutes.',
      'This is an anonymous study: we will not store any personal data by which you could be recognized, such as your name, e-mail address or IP address. We only store your answers and response times, and technical information about your screen, your browser and the use of the page, alongside your Prolific participant ID, which only Prolific can link to you.',
      'This data will be stored on a secure, password-protected server for up to 10 years after the end of the study, and will only be available to the research team. Only general data or completely anonymous data, without your participant ID, will ever be published or shared with researchers at other scientific institutions. The data files are not accessible to other parties, such as companies.',
      'Taking part is voluntary. You may decide to quit the experiment at any moment by closing this window, without giving a reason and without any disadvantage or loss of benefits. If you do so, consent will be considered to be revoked and your data will not be used in the study.',
      'If, for any reason, you decide to withdraw consent after completing the experiment, you may do so by contacting the research team with your Prolific participant ID, before the data are published.',
      'This study has been approved by the Ethics Committee for the Social Sciences and Humanities of the University of Antwerp (reference SHW_2026_234, 14 December 2026). For any questions or comments, please contact Amit Gur, Amit.Gur@UAntwerpen.be.',
    ],
    // Age and gender come from Prolific, so the page is off.
    demographics: false,
    minAge: 18,
    maxAge: 120,
    // v6: the research team of this study (Ruth Kimchi); v7: left and right arrow keys only;
    // v8: the lab's wording; quitting now revokes consent (the analysis drops unfinished sessions).
    // v10: led by Amit Gur and Ruth Kimchi.
    // v11: led by Ruth Kimchi and Amit Gur; time limit, sound and duration; no screen count.
    // v12: the ethics approval by its reference and date only; the project's name would tell participants what the study is about.
    consentVersion: '2026-12-27-v13', // v13: 3 seconds; v9: anonymity, benefits and data sharing as the ethics committee's guidance asks
  },

  design: {
    // DECISION: where the plain-line control (trial 0.1) is presented.
    // 'random' mixes it in with every other question (researcher's choice:
    // all 2AFC questions interleaved); 'first' opens with it; 'excluded' drops it.
    controlPosition: 'random',
    // DECISION: shuffle all presentations per participant (seeded, recorded),
    // so families and pair types (E/L, E/P, L/P) are fully interleaved rather
    // than grouped by object.
    randomizeTrialOrder: true,
    // Reject shuffles where two consecutive screens show the same object family.
    avoidConsecutiveSameFamily: true,
    // DECISION: left/right assignment of the two comparison conditions.
    // 'random'  - a recorded coin flip per presentation (19 presentations)
    // 'fixed'   - the canonical order from data/trials.json (19 presentations)
    // 'both'    - every pair in both orders (38 presentations). The interim
    //             record sent on leaving is then too large for the browser's
    //             64 KiB beacon limit, so a compact version is sent (a minimal
    //             one from about 70 answered screens); see EXPERIMENT_DATA.md.
    // Here 'both', and all of it twice: 24 questions x 2 x 2 = 96 trials.
    sideAssignment: 'both',
    // DECISION: how many times the whole set is presented. Each pass is
    // interleaved separately; the family constraint is also enforced across
    // the boundary between passes. (With blocks, below, the repetitions of a
    // block are shuffled together.)
    repetitions: 2,
    // Two blocks, one per kind of figure, 48 trials each. Every block opens
    // with a training of 6 of its own questions, drawn at random and recorded
    // as phase 'training'. `assign` is the database function that gives half
    // of the participants each block first (supabase/migrations/0006); if it
    // does not answer, a coin flip decides.
    blocks: {groups: ['texture', 'four figurative parts'], trainingTrials: 6, assign: 'assign_similarity_with_rotation_first_block'},
    // How long a trial waits for an answer. Then a short sound plays, the
    // trial is stored as 'no response' and the next one begins. The texts
    // (consent above; class "time-limit" in index.html) name it too.
    responseWindowMs: 3000,
    // Blank moment between the button of an in-between page and the first trial.
    leadInMs: 1500,
    // Blank stage between a response and the next presentation.
    interTrialIntervalMs: 500,
    // Keys accepted for the left (B) and right (C) object.
    keys: {left: ['ArrowLeft'], right: ['ArrowRight']},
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
    //                   (created by supabase/migrations/0001_experiment_tables.sql).
    // 'netlify-forms' - posts to the Netlify Forms endpoint of this site
    //                   (form "line-similarity-responses" in index.html).
    // 'endpoint'      - POSTs the session as JSON to `endpoint` below.
    // 'local'         - nothing is sent; participants download their file.
    mode: 'supabase',
    // Supabase project URL (https://<ref>.supabase.co) and anon/publishable
    // key, from the project's API settings. The anon key is public by design;
    // row level security lets it insert only.
    supabase: {url: 'https://yrgwlvqkqgqxcfcyxkta.supabase.co', anonKey: 'sb_publishable_xHK8bsu5oSo-xhYo8bk2lg_HIv6fHy2', sessionsTable: 'similarity_with_rotation_prolific_sessions', trialsTable: 'similarity_with_rotation_prolific_trials'},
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
    localKey: 'line-similarity:rotation:session:v1', // keep distinct per experiment
  },

  // Sound check after the instructions: the participant types the numbers heard
  // (the sound is on, and a person listens). src: the numbers 1 to 9, one
  // second each (sounds/LICENSE.txt); count: how many are played.
  soundCheck: {src: 'sounds/numbers.wav', count: 4},

  // Final question (a check that a person did the study). The options are
  // shown in random order; which one is right is decided on the server
  // (supabase/migrations/0002_bot_checks.sql), not here. Only recorded.
  check: {enabled: true, question: 'Finally, which of these appeared in this study?', options: ['Figures made of small squares', 'Short videos', 'Written stories', 'Maths problems']},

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
    redirectUrl: '',
    redirectDelayMs: 5000,
  },
};
