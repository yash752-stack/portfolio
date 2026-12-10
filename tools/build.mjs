// Builds index.html from the content below.  Run: node tools/build.mjs
import { writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ME = {
  name: 'Yash Chaudhary',
  email: 'cyash621@gmail.com',
  github: 'https://github.com/yash752-stack',
  linkedin: 'https://www.linkedin.com/in/yash-chaudhary-9b1225259',
  place: 'Noida, India'
};

/* Every number here comes from the project's own README, release notes or the résumé. Do not add figures. */
const GROUPS = [
  { id: 'ai', title: 'AI that watches, listens and answers', projects: [
    { id: 'classroom', title: 'Exam-hall cheating detection on live CCTV',
      line: 'Finds likely cheating from body pose alone, with no labelled cheating data. A vision-language model then checks every flag.',
      facts: ['24 cameras across 8 centres on 4 GPUs, live on exam day', '7 of 14 confirmed cheating moments found, at about 1 alert per person-hour', 'About $0.27 per camera-hour, model checks included'],
      stack: 'YOLO11-pose, ByteTrack, Qwen3-VL, ffmpeg, AWS A10G' },
    { id: 'callai', title: 'Speech analytics for a Hindi helpline',
      line: 'Turns Hindi and Hinglish call recordings into a transcript, a category, an agent score and a summary.',
      facts: ['Tested on 4,183 calls (111 hours) at 24.1% word error rate', 'Sub-category accuracy 53.2%, up from 35.3% with the earlier LLM approach', 'About ₹0.13 per call, about 6 calls a minute'],
      stack: 'Silero VAD, fine-tuned Whisper-turbo, bge-m3, Qwen3-4B on llama.cpp, AWS',
      links: [['Demo with a synthetic call', 'https://yash752-stack.github.io/call-analytics-demo/']] },
    { id: 'voicekb', title: 'A phone bot that speaks only when two models agree',
      line: 'Answer agent for a Hindi voice helpline. It never composes facts. It speaks an approved knowledge-base row or stays quiet.',
      facts: ['1,941 knowledge rows, each carrying its source quote', 'Vector search put the right row in the top 5 for 53 of 60 real questions. Keyword search managed 20', 'Two judges from different model families must pick the same row'],
      stack: 'Python, BM25, Gemini embeddings, two LLM judges, verifier' },
    { id: 'eyeside', title: 'Left eye or right eye?',
      line: 'Tells whether an iris-scanner photo shows a left or a right eye. Runs on CPU only.',
      facts: ['97.6% cross-validated accuracy on 207 hand-labelled scanner images', '68,235 scanner photos sorted', 'Two models must agree. Anything unsure goes to a person'],
      stack: 'Python, NumPy, OpenCV, HOG features' },
    { id: 'finrag', title: 'Financial RAG assistant',
      line: 'Ask questions of financial documents. Answers come only from the text it retrieved.',
      facts: ['Memory use cut 61%, from 950 MB to 370 MB'],
      stack: 'Python, Streamlit, vector search',
      links: [['Live app', 'https://financial-rag-assistant.streamlit.app/'], ['Code', 'https://github.com/yash752-stack/Financial-RAG-Assistant']] }
  ] },
  { id: 'agents', title: 'Software that acts on its own', projects: [
    { id: 'focusguard', title: 'An Android coach that acts, not just chats',
      line: 'Personal launcher and anti-distraction app. Its Gemini coach returns actions and the app carries them out.',
      facts: ['Blocks Reels and Shorts, locks apps behind a PIN', 'Reads a food photo into macros', 'Gym planner with 56 exercises in eight groups'],
      stack: 'Kotlin, Android accessibility service, Gemini API' },
    { id: 'vektor', title: 'Design a house on your plot, in 3D', gl: 'vektor',
      line: 'My own startup idea. Place a house on a plot, watch the real sun move across it, and see the cost as you go.',
      facts: ['three.js viewer with true sun position', 'A floor-plan PDF read into 21 walls and 4 openings', 'An LLM reading of the plan becomes whitelisted build steps'],
      stack: 'three.js, Vite, suncalc, Python, Blender', note: 'Early stage. Cost rates are sample values.' },
    { id: 'jobhunter', title: 'Job search with hard rules',
      line: 'Desktop app that collects jobs from many portals, applies my rules and caps applications and emails per day.',
      facts: ['Feeds from Greenhouse, Lever and Ashby, plus browser-driven portals', 'Never-apply list and a résumé chosen per role', 'Daily caps per portal'],
      stack: 'Python, Flask, pywebview, SQLite, Playwright' },
    { id: 'renewal', title: 'Renewal reminders from a Google Sheet',
      line: 'Alerts 15, 10 and 5 days before a renewal date, on Telegram, WhatsApp, SMS and email.',
      facts: ['Runs every day at 9 AM', 'Skips rows marked renewed or cancelled', 'Every alert is written to a log tab'],
      stack: 'Google Apps Script, Telegram bot, WhatsApp and SMS gateways' }
  ] },
  { id: 'web', title: 'Web and desktop tools', projects: [
    { id: 'camview', title: 'Compliance portal for exam CCTV',
      line: 'Alert workbooks go in. An evidence vault, PDF reports, animated live reports, camera health and tickets come out.',
      facts: ['One template serving about 30 exam bodies with no per-client code', '11 exams matched from Excel to database to live report with zero mismatches', 'Deploys test on a clean copy, health-check and roll back on failure'],
      stack: 'FastAPI, SQLite, Docker, AWS EC2 and S3' },
    { id: 'cardcheck', title: 'Bulk memory-card checker with an audit trail',
      line: 'Windows desktop app that checks many memory cards at once and records who checked what.',
      facts: ['Sign-in, per-card results and a daily mail', 'Logs reach a Google Sheet through an offline outbox', '447 automated tests, and a demo mode with 13 simulated cards'],
      stack: 'C#, WPF, PowerShell installer, Apps Script' },
    { id: 'decks', title: 'Animated decks drawn in code',
      line: 'Product decks where every page is an SVG scene on a timeline, shipped as one HTML file.',
      facts: ['29 slides and about 15 minutes of animation in one deck', 'Every frame is a function of time, so the deck can seek anywhere', 'Built by waves of agents, one per slide, then checked'],
      stack: 'HTML, SVG, JavaScript, Python build scripts' }
  ] }
];

/* Short names for the stations of the 3D world, and the real links between projects (shown as arcs and as "Connected to"). */
const SHORT = { classroom: 'Exam CCTV', callai: 'Call analytics', voicekb: 'Voice bot', eyeside: 'Eye side', finrag: 'Finance RAG', focusguard: 'Focus coach', vektor: 'House in 3D',
  jobhunter: 'Job search', renewal: 'Renewals', camview: 'CCTV portal', cardcheck: 'Card checker', decks: 'Animated decks' };
const LINKS = [
  ['classroom', 'voicekb', 'A second model checks every result'], ['voicekb', 'eyeside', 'Two models must agree'], ['classroom', 'eyeside', 'Computer vision'],
  ['classroom', 'camview', 'Exam CCTV'], ['callai', 'voicekb', 'Hindi helpline audio'], ['voicekb', 'finrag', 'Answers only from retrieved text'],
  ['focusguard', 'vektor', 'LLM output becomes whitelisted actions'], ['focusguard', 'jobhunter', 'Hard rules the software cannot skip'], ['renewal', 'cardcheck', 'Google Sheets and Apps Script'],
  ['camview', 'cardcheck', 'An audit trail for every check'], ['decks', 'vektor', '3D and animation drawn in code'], ['jobhunter', 'renewal', 'Runs to a daily limit or schedule']
];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const all = GROUPS.flatMap(g => g.projects.map(p => ({ ...p, group: g.title })));
const title = id => all.find(p => p.id === id).title;
const BASE = [1, 7, 12];
const stations = [{ id: 'how', name: 'How I work', slot: -1 },
  ...GROUPS.flatMap((g, gi) => g.projects.map((p, i) => ({ id: p.id, name: SHORT[p.id], slot: BASE[gi] + i }))),
  { id: 'hire', name: 'Hire me', slot: 0 }];
const DATA = { stations, links: LINKS, groups: GROUPS.map((g, gi) => ({ title: g.title, slot: BASE[gi] + (g.projects.length - 1) / 2 })) };
/* The three things worth reading about each project: a big figure (or an icon) and a few words. Every figure is taken from that project's `facts`. */
const STATS = {
  classroom: [['24', 'cameras live, 8 centres, 4 GPUs'], ['7 of 14', 'confirmed cheating moments found'], ['$0.27', 'per camera-hour, checks included']],
  callai: [['4,183', 'calls tested, 111 hours'], ['24.1%', 'word error rate'], ['₹0.13', 'per call']],
  voicekb: [['1,941', 'knowledge rows, each with its source'], ['53 of 60', 'real questions: right row in the top 5'], ['2', 'judges must pick the same row']],
  eyeside: [['97.6%', 'cross-validated accuracy'], ['68,235', 'scanner photos sorted'], ['2', 'models must agree']],
  finrag: [['61%', 'less memory, 950 MB to 370 MB'], ['doc', 'Answers only from retrieved text'], ['link', 'Live app you can try']],
  focusguard: [['56', 'exercises in the gym planner'], ['lock', 'Blocks Reels and Shorts'], ['cam', 'Food photo read into macros']],
  vektor: [['21', 'walls read from a floor-plan PDF'], ['4', 'openings found'], ['sun', 'True sun position']],
  jobhunter: [['3', 'job feeds, plus browser portals'], ['lock', 'Never-apply list'], ['clock', 'Daily caps per portal']],
  renewal: [['15·10·5', 'days before the renewal date'], ['4', 'channels'], ['9 AM', 'every day']],
  camview: [['30', 'exam bodies, about, on one template'], ['11', 'exams matched, zero mismatches'], ['undo', 'Rolls back on a failed deploy']],
  cardcheck: [['447', 'automated tests'], ['13', 'simulated cards in demo mode'], ['doc', 'Offline outbox to a Google Sheet']],
  decks: [['29', 'slides in one deck'], ['15 min', 'of animation, about'], ['doc', 'One HTML file']]
};
const GLYPH = { doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>', link: '<path d="M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  undo: '<path d="M4 9h10a6 6 0 010 12H9"/><path d="M8 5L4 9l4 4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>', linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2.500 2.500 0 015 0v4M12 10v7"/>',
  github: '<path d="M9 19c-4 1.300-4-2-6-2.500M15 21v-3.500a3 3 0 00-.800-2.300c2.800-.300 5.800-1.400 5.800-6.200a4.800 4.800 0 00-1.300-3.300 4.500 4.500 0 00-.100-3.300s-1.100-.300-3.500 1.300a12 12 0 00-6.200 0C6.500 2.100 5.400 2.400 5.400 2.400a4.500 4.500 0 00-.100 3.300A4.800 4.800 0 004 9c0 4.800 3 5.900 5.800 6.200A3 3 0 009 17.500V21"/>' };
/* the 3D world floats each station's first figure beside its planet: [figure, caption], only where that entry is a figure (not an icon) */
stations.forEach(s => { const f = STATS[s.id] && STATS[s.id][0]; if (f && !GLYPH[f[0]]) s.stat = [f[0], f[1]]; });
const glyph = (k, sz = 22) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPH[k]}</svg>`;
const stats = id => `<ul class="stats">${STATS[id].map(([a, b]) => GLYPH[a] ? `<li class="ic"><i>${glyph(a, 26)}</i><span>${esc(b)}</span></li>` : `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ul>`;
const filmB = `<button class="film-b" type="button" data-film="1"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg><span>Watch the film</span></button>`;
const back = `<button class="back" type="button" data-map="1"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>All work</button>`;
const conn = id => { const l = LINKS.filter(x => x[0] === id || x[1] === id); return l.length ? `<div class="conn"><p>Connected to</p>${l.map(x => { const o = x[0] === id ? x[1] : x[0]; return `<button type="button" data-go="${o}" title="${esc(x[2])}"><b>${esc(SHORT[o])}</b></button>`; }).join('')}</div>` : ''; };
const ICON = { cv: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>', voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  agents: '<circle cx="5" cy="12" r="2.500"/><circle cx="19" cy="6" r="2.500"/><circle cx="19" cy="18" r="2.500"/><path d="M7.500 11l9-4M7.500 13l9 4"/>', web: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.500h.01M10 6.500h.01"/>' };
const svc = (k, t, d) => `<li><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg><b>${t}</b><span>${d}</span></li>`;

/* One world, one page. The 3D floor is always there; scrolling flies the camera from station to station and each station opens its panel. */
const panel = p => `
  <section class="panel proj" data-id="${p.id}" aria-label="${esc(p.title)}">
    <div class="ptext">
      ${back}
      <p class="pgroup">${esc(p.group)}</p>
      <h2>${esc(p.title)}</h2>
      ${stats(p.id)}
      ${filmB}
      <p class="stack">${p.stack.split(', ').map(t => `<span>${esc(t)}</span>`).join('')}</p>
      ${p.note ? `<p class="pnote">${esc(p.note)}</p>` : ''}
      ${p.links ? `<p class="plinks">${p.links.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</p>` : ''}
      ${conn(p.id)}
    </div>
    <div class="pstage">${p.gl ? `<div class="stage glstage" data-gl="${p.gl}"></div>` : `<div class="stage" data-scene="${p.id}"></div>`}</div>
  </section>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<title>${ME.name} | AI engineer for hire</title>
<meta name="description" content="Computer vision, voice and LLM agents, and the web apps around them. Freelance AI engineer in ${ME.place}.">
<link rel="stylesheet" href="src/scene.css">
<link rel="stylesheet" href="src/site.css">
<script>addEventListener('error', function (e) { document.documentElement.setAttribute('data-err', 'JS' + 'ERR: ' + (e.message || e.type)); });</script>
</head>
<body>
<canvas id="world" aria-hidden="true"></canvas>
<div id="wlabels" aria-hidden="true"></div>
<header class="top">
  <a class="mark" href="#" data-home="1">${ME.name}</a>
  <nav class="nav" aria-label="Sections"><a href="#how" data-go="how">How I work</a><a href="#map" data-map="1">All work</a><a href="#hire" data-go="hire">Hire me</a></nav>
  <a class="btn small" href="mailto:${ME.email}">${glyph('mail', 18)}Email me</a>
</header>

<section class="home" id="home" aria-label="Introduction">
  <h1>I build AI systems that check their own work.</h1>
  <button class="cue" type="button" data-go="how"><span class="cue-l" aria-hidden="true"><i></i></span><span class="cue-t"><b>Scroll to start</b></span></button>
</section>

<main id="panels">
  <section class="panel proj how" data-id="how" aria-label="How I work">
    <div class="ptext">
      ${back}
      <p class="pgroup">How I work</p>
      <h2>One planner, many agents, nothing trusted until it is checked</h2>
      <p class="pline">A planner splits the job. Workers run in parallel. A second, independent model checks each result, and only what passes is merged.</p>
      <p class="pline">The films on this site were built the same way: 15 builder agents, 15 independent reviewers and 5 final checkers.</p>
      ${filmB}
      <p class="stack" id="hero-cap" aria-hidden="true"></p>
    </div>
    <div class="pstage"><div class="stage glstage" data-gl="hero"></div></div>
  </section>
${all.map(panel).join('\n')}

  <section class="panel hire" data-id="hire" aria-label="Hire me">
    <div class="hire-in">
      ${back}
      <h2>Tell me what you need. I reply with a plan and a quote.</h2>
      <ul class="svc">
        ${svc('cv', 'Computer vision', 'Detection, pose and tracking on CCTV or camera feeds, tuned to the hardware you have.')}
        ${svc('voice', 'Voice and chat agents', 'Speech-to-text pipelines, knowledge bases and answer bots that cite their source.')}
        ${svc('agents', 'Agent workflows', 'Multi-step LLM pipelines with a checker on every step and a cost you can read.')}
        ${svc('web', 'Web apps and automation', 'FastAPI portals, dashboards, desktop tools and Google Sheets automations.')}
      </ul>
      <p class="cta"><a class="btn" href="mailto:${ME.email}">${glyph('mail')}${ME.email}</a><a class="btn ghost" href="${ME.linkedin}" target="_blank" rel="noopener">${glyph('linkedin')}LinkedIn</a><a class="btn ghost" href="${ME.github}" target="_blank" rel="noopener">${glyph('github')}GitHub</a></p>
      <p class="fine">${ME.name}, ${ME.place}. Every figure on this page comes from the project's own records. Planet textures: <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, CC BY 4.0.</p>
    </div>
  </section>
</main>

<nav class="bar" id="bar" aria-label="Stops">
  <button class="here" id="here" type="button" aria-expanded="false" aria-controls="index"><svg class="here-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span class="here-tx"><span class="here-n" id="hereN"></span><span class="here-t" id="hereT"></span></span><kbd aria-hidden="true">/</kbd></button>
  <button class="step prev" id="prev" type="button"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span class="step-tx"><span class="step-k">Previous</span><span class="step-t" id="prevT"></span></span></button>
  <ol class="ticks" id="ticks" aria-hidden="true"></ol>
  <button class="step next" id="next" type="button"><span class="step-tx"><span class="step-k">Next</span><span class="step-t" id="nextT"></span></span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
  <span class="sr" id="said" aria-live="polite"></span>
</nav>
<div class="index" id="index" role="dialog" aria-label="All stops" inert>
  <div class="idx-head"><p>All stops</p><button class="idx-x" type="button" id="idxClose">Close<kbd aria-hidden="true">Esc</kbd></button></div>
  <div class="idx-cols" id="idxCols"></div>
</div>
<div id="track" aria-hidden="true">${'<i></i>'.repeat(stations.length + 1)}</div>

<script>window.PF_DATA = ${JSON.stringify(DATA)};</script>
<script src="vendor/three.min.js"></script>
<script src="src/kit.js"></script>
<script src="src/gl.js"></script>
<script src="src/world.js"></script>
${['a', 'b'].filter(k => existsSync(join(root, 'src/world-objects-' + k + '.js'))).map(k => `<script src="src/world-objects-${k}.js"></script>`).join('\n')}
${all.filter(p => !p.gl).map(p => p.id).filter(id => existsSync(join(root, 'src/scenes', id + '.js'))).map(id => `<script src="src/scenes/${id}.js"></script>`).join('\n')}
${['hero', ...all.filter(p => p.gl).map(p => p.gl)].filter(id => existsSync(join(root, 'src/gl', id + '.js'))).map(id => `<script src="src/gl/${id}.js"></script>`).join('\n')}
<script src="src/site.js"></script>
</body>
</html>
`;
/* a new stamp on every build, so browsers never keep serving old scripts or styles after an update */
const stamp = Date.now().toString(36);
writeFileSync(join(root, 'index.html'), html.replace(/((?:src|href)="(?:src|vendor)\/[^"]+\.(?:js|css))"/g, `$1?v=${stamp}"`));
console.log('index.html written, ' + all.length + ' projects');
