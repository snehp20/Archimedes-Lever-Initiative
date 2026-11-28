/*
 * Builds the two Grand Innovation Challenge PDFs in /prompts:
 *   gic-project-guide.pdf  (full guide: prompts, trifold, model, judging, day of, rules, FAQ)
 *   gic-summary.pdf        (one page overview)
 * Prompt text and checklists come from index.html, so edit them there and rerun:
 *   node tools/make-gic-pdfs.js
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const site = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const grab = (re) => { const m = site.match(re); if (!m) throw new Error('Not found: ' + re); return Function(`return ${m[1]}`)(); };
const PROMPTS = grab(/const PROMPTS = (\{[\s\S]*?\n  \});/);
const GUIDE = grab(/const PROMPT_GUIDE = (\{[\s\S]*?\n  \});/);
const TRACKS = grab(/const TRACKS = (\[[\s\S]*?\n  \])/);
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'apple-touch-icon.png')).toString('base64');
const FORM = 'https://forms.gle/VWP68Qt4KD7oP5n39';
const EMAIL = 'archimedesleverinitiative@gmail.com';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const checks = (items) => `<ul class="chk">${items.map((i) => `<li><span class="box"></span>${esc(i)}</li>`).join('')}</ul>`;
const bullets = (items) => `<ul class="dots">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

/* ---------- Words. Plain, short, no dashes. ---------- */
const MEANS = {
  engineering: 'Look around your school and find something that could work better. Then design a machine or structure that fixes it. Your model has to actually move or hold something, so test it before the day.',
  life_sciences: 'Pick a topic about health or the environment, and make a display that teaches it. Someone should be able to look at your model and understand how it works.',
  entrepreneurship: 'Come up with a new product for kids your age. You are making the product and the package it comes in, plus a logo and a slogan, just like a real company would.',
  economics: 'Make a real board game that people can actually play, where money matters. Players should learn something about earning, saving, spending, or borrowing just by playing.',
  creative_arts: 'Choose a person, event, or idea from your community that people should remember. Design a piece of public art that honours it, then build a smaller model of it.'
};
const THINK = {
  engineering: ['What problem do you see at school almost every day?', 'What does your design need to move or hold?', 'How will you test it before the challenge?'],
  life_sciences: ['Will you focus on health or the environment?', 'What is something kids your age usually do not know about it?', 'How can people touch or try your display?'],
  entrepreneurship: ['What do kids your age wish existed?', 'Who exactly would buy it, and why?', 'What price makes sense for it?'],
  economics: ['Which money lesson will your game teach?', 'How do players earn, save, or lose money?', 'How does someone win?'],
  creative_arts: ['Who or what in your community deserves to be remembered?', 'Would a statue, monument, mural, or something else fit it best?', 'Where in your community would it go?']
};

const FAQ = [
  ['How does the prize work for a team?', 'If your team wins first place, you get one prize and one trophy to share. You and your teammate decide how to split it. If you compete solo, you keep both.'],
  ['Does every student get a certificate?', 'Yes. Every student who competes gets a certificate, no matter how they place.'],
  ['Can we change our track?', `Yes, but you need to tell us before December 7. Email ${EMAIL}.`],
  ['What if my partner cannot come?', 'You can still compete. You will pitch the project by yourself.'],
  ['Does it cost anything?', 'No. The challenge is completely free.'],
  ['Can my parents watch?', 'Unfortunately no. Because of capacity limits at the venue, parents and guardians cannot come inside. Volunteers will supervise students the whole time and make sure no one leaves the building.']
];

/* ---------- Styles ---------- */
const css = `
@import url("https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700;9..40,800&display=swap");
@page{size:Letter;margin:0}
*{box-sizing:border-box}
:root{--ink:#143d42;--deep:#0c282c;--teal:#1f5a60;--tl:#b9d6cf;--cream:#f5f0df;--paper:#fffdf6;--gold:#caa04f;--gl:#e8c77a;--clay:#d26c48;--line:rgba(20,61,66,.16);--soft:rgba(20,61,66,.78)}
body{margin:0;font-family:"DM Sans",sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{position:relative;width:8.5in;height:11in;display:flex;flex-direction:column;background:var(--cream);page-break-after:always;overflow:hidden}
.page:last-child{page-break-after:auto}
.mono{font-family:"DM Mono",monospace;letter-spacing:.12em;text-transform:uppercase}
.label{display:block;font:500 9.5px "DM Mono",monospace;letter-spacing:.13em;text-transform:uppercase;color:var(--clay);margin:0 0 8px}
.top{flex:none;position:relative;overflow:hidden;background:var(--deep);color:var(--cream);padding:.42in .55in .42in}
.top::after{content:"";position:absolute;right:-1.3in;top:-1.5in;width:3.8in;height:3.8in;border-radius:50%;background:radial-gradient(circle,rgba(232,199,122,.26),transparent 70%)}
.brand{position:relative;z-index:1;display:flex;align-items:center;gap:11px;font-weight:700;font-size:12.5px}
.brand img{width:36px;height:36px;border-radius:50%}
.brand .mono{margin-left:auto;font-size:9.5px;color:var(--gl);font-weight:500}
.kicker{margin:.3in 0 6px;font-size:10.5px;color:var(--gl)}
.top h1{position:relative;z-index:1;margin:0;font-size:44px;line-height:.98;letter-spacing:-.045em;font-weight:700}
.top h1 em{font-style:normal;color:var(--gl)}
.lede{position:relative;z-index:1;margin:12px 0 0;max-width:6.2in;font-size:15px;line-height:1.5;color:var(--tl)}
.body{flex:1;display:flex;flex-direction:column;gap:.19in;padding:.32in .55in .2in}
.foot{flex:none;display:flex;justify-content:space-between;padding:0 .55in .28in;font-size:9px;color:rgba(20,61,66,.6)}
.card{padding:16px 18px;border-radius:13px;background:var(--paper);border:1px solid var(--line)}
.card p{margin:0;font-size:13px;line-height:1.55;color:var(--soft)}
.card p+p{margin-top:7px}
.dark{background:var(--ink);border-color:var(--ink);color:var(--cream)}
.dark .label{color:var(--gl)}
.dark p,.dark li{color:var(--tl)}
.dark strong{color:var(--cream)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
h2{margin:0 0 4px;font-size:22px;letter-spacing:-.03em}
h3{margin:0 0 6px;font-size:15px;letter-spacing:-.015em}
ul{list-style:none;margin:0;padding:0;display:grid;gap:7px}
li{font-size:13px;line-height:1.45;color:var(--soft)}
.chk li{display:flex;gap:9px}
.box{flex:none;width:14px;height:14px;margin-top:2px;border:2px solid var(--ink);border-radius:4px}
.show .box{border-color:var(--clay);border-radius:50%}
.dots li{position:relative;padding-left:16px}
.dots li::before{content:"";position:absolute;left:2px;top:7px;width:6px;height:6px;border-radius:2px;background:var(--gold)}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.step{padding:14px;border-radius:13px;background:var(--paper);border:1px solid var(--line)}
.step b{display:grid;place-items:center;width:26px;height:26px;margin-bottom:10px;border-radius:50%;background:var(--ink);color:var(--gl);font:500 11px "DM Mono",monospace}
.step strong{display:block;font-size:14px;margin-bottom:4px}
.step span{font-size:12px;line-height:1.45;color:var(--soft)}
.facts{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-radius:13px;overflow:hidden;border:1px solid var(--line);background:var(--paper)}
.facts div{padding:13px 14px;border-right:1px solid var(--line)}
.facts div:last-child{border-right:0}
.facts .label{margin-bottom:5px;color:var(--teal)}
.facts strong{display:block;font-size:13.5px;line-height:1.35}
.tl{display:grid;gap:0}
.tl-row{display:grid;grid-template-columns:1.25in 1fr;gap:14px;padding:10px 0;border-bottom:1px solid var(--line)}
.tl-row:last-child{border-bottom:0}
.tl-row span{font:500 11px "DM Mono",monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--clay);padding-top:2px}
.tl-row p{margin:0;font-size:13px;line-height:1.45;color:var(--soft)}
.tl-row strong{color:var(--ink)}
/* track page */
.tt{display:flex;align-items:flex-end;gap:16px;position:relative;z-index:1}
.tt .num{font-size:88px;line-height:.78;letter-spacing:-.06em;color:var(--gl)}
.prompt{border-left:6px solid var(--clay)}
.prompt p{font-size:14px;color:var(--ink)}
.q{counter-reset:q}
.q li{counter-increment:q;display:flex;gap:10px}
.q li::before{content:counter(q);flex:none;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--gl);color:var(--deep);font:500 10px "DM Mono",monospace}
/* trifold */
.tri{display:grid;grid-template-columns:1fr 1.35fr 1fr;gap:6px;padding:14px;border-radius:14px;background:#e7dcc0}
.panel{padding:16px 14px;border-radius:8px;background:var(--paper);box-shadow:0 6px 14px rgba(12,40,44,.12);min-height:2.9in;display:flex;flex-direction:column;gap:8px}
.panel.mid{transform:translateY(-6px)}
.panel .label{margin:0}
.panel h3{font-size:16px;margin:0}
.panel p{margin:0;font-size:11.5px;line-height:1.5;color:var(--soft)}
.ph{height:.55in;border-radius:6px;border:1.5px dashed rgba(20,61,66,.3);display:grid;place-items:center;font:500 8.5px "DM Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:rgba(20,61,66,.5)}
.ttl{padding:8px;border-radius:6px;background:var(--ink);color:var(--gl);text-align:center;font-weight:700;font-size:13px}
/* judging table */
.crit{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.crit div{padding:12px 14px;border-radius:12px;background:var(--paper);border:1px solid var(--line)}
.crit strong{display:block;font-size:13.5px;margin-bottom:3px}
.crit span{font-size:12px;line-height:1.45;color:var(--soft)}
.faq{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.faq div{padding:12px 14px;border-radius:12px;background:var(--paper);border:1px solid var(--line)}
.faq strong{display:block;font-size:13px;margin-bottom:4px}
.faq p{margin:0;font-size:12px;line-height:1.5;color:var(--soft)}
.rule{display:flex;gap:12px;align-items:flex-start}
.rule b{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--clay);color:#fff;font-size:15px}
.rule strong{display:block;font-size:14px;color:var(--cream);margin-bottom:2px}
.rule p{font-size:12.5px}
.reg{display:flex;align-items:center;gap:16px}
.qr{flex:none;width:1.05in;height:1.05in;padding:6px;border-radius:10px;background:#fff}
.qr svg{display:block;width:100%;height:100%}
.prizes{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:10px}
.prizes div{padding:10px 8px;border-radius:10px;background:var(--cream);text-align:center;font-size:11.5px;font-weight:600;line-height:1.3}
.prizes i{display:block;font-style:normal;font-size:20px;margin-bottom:4px}
.compact .top{padding:.32in .55in .3in}.compact .kicker{margin-top:.2in}.compact .top h1{font-size:36px}.compact .lede{font-size:13.5px;margin-top:8px}
.compact .body{gap:.13in;padding:.24in .55in .14in}.compact .tl-row{padding:7px 0}.compact .step{padding:10px 12px}.compact .step b{margin-bottom:6px}
.compact .card{padding:13px 16px}.compact .facts div{padding:10px 12px}
.big .prompt p{font-size:16px;line-height:1.6}.big .card p{font-size:14.5px}.big li{font-size:14.5px}.big .body{gap:.24in;padding-top:.4in}.big .box{width:16px;height:16px}
.trk{display:grid;gap:8px}.trk div{display:grid;grid-template-columns:24px 1fr;gap:8px}.trk b{font:500 11px "DM Mono",monospace;color:var(--clay);padding-top:2px}.trk strong{display:block;font-size:13px}.trk span{font-size:12px;color:var(--soft)}
.contents li{display:flex;justify-content:space-between;border-bottom:1px dotted var(--line);padding-bottom:5px}
`;

const brand = (right) => `<div class="brand"><img src="${logo}" alt=""><span>Archimedes' Lever Initiative</span><span class="mono">${right}</span></div>`;
const foot = (left, right) => `<div class="foot"><span>${left}</span><span>${right}</span></div>`;
const page = (cls, top, body, f) => `<section class="page ${cls}"><div class="top">${top}</div><div class="body">${body}</div>${f}</section>`;

const STEPS = `<div class="steps">
  <div class="step"><b>1</b><strong>Register</strong><span>Sign up as a team of 1 or 2 on our website.</span></div>
  <div class="step"><b>2</b><strong>Pick a track</strong><span>Choose one of the five prompts.</span></div>
  <div class="step"><b>3</b><strong>Build at home</strong><span>Make your model and your trifold.</span></div>
  <div class="step"><b>4</b><strong>Present</strong><span>Pitch it to the judges on December 19.</span></div>
</div>`;
const FACTS = `<div class="facts">
  <div><span class="label">When</span><strong>Sat, December 19<br>1:00 to 4:00 PM</strong></div>
  <div><span class="label">Where</span><strong>Toyota Auditorium<br>Cambridge Centre for the Arts</strong></div>
  <div><span class="label">Who</span><strong>Grade 7 and 8<br>Teams of 1 or 2</strong></div>
  <div><span class="label">Cost</span><strong>Free<br>Certificate for all</strong></div>
</div>`;
const RULES = `
  <div class="rule"><b>✕</b><div><strong>No parent help</strong><p>Parents and guardians cannot help build, write, or design your project. It has to be your work.</p></div></div>
  <div class="rule"><b>✕</b><div><strong>No AI help</strong><p>Do not use AI tools like ChatGPT for ideas, writing, or images. Judges want to see what you came up with.</p></div></div>
  <div class="rule"><b>!</b><div><strong>Track changes before December 7</strong><p>You can switch tracks, but you need to email us before December 7.</p></div></div>`;

let QR = '';

function guideCover() {
  return page('', `${brand('Grand Innovation Challenge')}
    <p class="kicker mono">Project guide</p>
    <h1>Everything you need<br>to build your <em>project</em>.</h1>
    <p class="lede">This guide explains each prompt, how to make your trifold and model, how judging works, and what to expect on the day. Keep it close while you work.</p>`,
  `${FACTS}${STEPS}
   <div class="grid2">
     <div class="card"><span class="label">Your timeline</span><div class="tl">
       <div class="tl-row"><span>Now</span><p><strong>Register and pick a track.</strong> Read your prompt carefully.</p></div>
       <div class="tl-row"><span>Before Dec 7</span><p><strong>Lock in your track.</strong> This is the last chance to switch.</p></div>
       <div class="tl-row"><span>Dec 7 to 13</span><p><strong>Build your model.</strong> Test it and fix anything that breaks.</p></div>
       <div class="tl-row"><span>Dec 14 to 17</span><p><strong>Make your trifold.</strong> Add photos of your build.</p></div>
       <div class="tl-row"><span>Dec 18</span><p><strong>Practise your pitch</strong> and pack everything.</p></div>
       <div class="tl-row"><span>Dec 19</span><p><strong>Challenge day.</strong> Arrive by 12:50 PM.</p></div>
     </div></div>
     <div class="card"><span class="label">Inside this guide</span><ul class="contents">
       ${TRACKS.map((t, i) => `<li><span>${t.no} ${esc(t.name)}</span><span>${i + 2}</span></li>`).join('')}
       <li><span>Making your trifold</span><span>7</span></li>
       <li><span>Your model and judging</span><span>8</span></li>
       <li><span>Challenge day, rules, and FAQ</span><span>9</span></li>
     </ul></div>
   </div>`,
  foot('Archimedes\' Lever Initiative', EMAIL));
}

function trackPage(t, i) {
  const g = GUIDE[t.id];
  return page('big', `${brand('Project guide')}
    <p class="kicker mono">Track ${t.no} of 05</p>
    <div class="tt"><span class="num">${t.no}</span><h1>${esc(t.name)}</h1></div>
    <p class="lede">${esc(g.hook)}</p>`,
  `<div class="card prompt"><span class="label">Your prompt</span><p>${esc(PROMPTS[t.id])}</p></div>
   <div class="card"><span class="label">What this means</span><p>${esc(MEANS[t.id])}</p></div>
   <div class="grid2">
     <div class="card"><span class="label" style="color:var(--teal)">What you build</span>${checks(g.build)}</div>
     <div class="card show"><span class="label" style="color:var(--teal)">On your trifold</span>${checks(g.show)}</div>
   </div>
   <div class="card dark"><span class="label">Questions to get you started</span><ul class="q">${THINK[t.id].map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>`,
  foot('Tick each box as you finish it', `Page ${i + 2}`));
}

function trifoldPage() {
  return page('', `${brand('Project guide')}
    <p class="kicker mono">How to make it</p>
    <h1>Your <em>trifold</em></h1>
    <p class="lede">A trifold is a poster board that folds into three panels and stands up on its own. It explains your project, so a judge should understand it even before you start talking.</p>`,
  `<div class="tri">
     <div class="panel"><span class="label">Left panel</span><h3>The idea</h3><p>What prompt did you pick and why? What problem are you solving, or what are you trying to teach?</p><div class="ph">Sketch or photo</div><p>Keep it short. Two or three points is enough.</p></div>
     <div class="panel mid"><div class="ttl">Your project title</div><p style="text-align:center">Team names and your track</p><div class="ph" style="height:1in">Photos of your model</div><h3>How it works</h3><p>Explain your model step by step. Use labels, arrows, or a simple diagram.</p></div>
     <div class="panel"><span class="label">Right panel</span><h3>Why it matters</h3><p>Who does it help? What did you learn? What would you change if you had more time?</p><div class="ph">Photos of you building</div></div>
   </div>
   <div class="grid2">
     <div class="card"><span class="label">Tips</span>${bullets([
       'Make your title big enough to read from across the room.',
       'Use short points, not long paragraphs.',
       'Add photos of you building. Judges like seeing the process.',
       'Answer everything in the "On your trifold" list for your track.',
       'Check your spelling before you glue anything down.'
     ])}</div>
     <div class="card"><span class="label">Getting one</span><p>Trifold boards are sold at dollar stores, office supply stores, and most drugstores. The standard size is about 36 by 48 inches, which is all you need.</p><p>Print or write everything first, lay it out on the board, then glue it down once you like how it looks.</p></div>
   </div>`,
  foot('Archimedes\' Lever Initiative', 'Page 7'));
}

function judgingPage() {
  return page('', `${brand('Project guide')}
    <p class="kicker mono">Building and presenting</p>
    <h1>Your <em>model</em> and judging</h1>
    <p class="lede">The model is the thing you build. Judging works like a science fair, so you also need to explain it well.</p>`,
  `<div class="grid2">
     <div class="card"><span class="label">Building your model</span>${bullets([
       'Use what you have. Cardboard, recycling, and craft supplies work well. It does not need to be expensive.',
       'Make it sturdy enough to carry in and set up yourself.',
       'Test it at home, especially if it has to move or hold something.',
       'Label the important parts so judges know what they are looking at.'
     ])}</div>
     <div class="card dark"><span class="label">How judging works</span><p>You stand at your table with your model and trifold. Judges walk around and visit every team.</p><p>When a judge stops at your table, you give a <strong>quick pitch</strong>, then answer their questions. Each judge scores you, and your final score is the <strong>average</strong> of all of them.</p></div>
   </div>
   <div><span class="label">What judges look for</span><div class="crit">
     <div><strong>Creativity</strong><span>Is your idea original and thoughtful?</span></div>
     <div><strong>Answers the prompt</strong><span>Does your project do what the prompt asks?</span></div>
     <div><strong>Accuracy</strong><span>Are your facts and explanations correct?</span></div>
     <div><strong>Model</strong><span>Is it well built, and does it show your idea clearly?</span></div>
     <div><strong>Trifold</strong><span>Is it clear, organized, and easy to follow?</span></div>
     <div><strong>Pitch</strong><span>Can you explain it and answer questions with confidence?</span></div>
   </div></div>
   <div class="grid2">
     <div class="card"><span class="label">Your pitch</span>${bullets([
       'Keep it quick. Aim for about one minute, since judges are visiting many tables.',
       'Say what you made, how it works, and why it matters.',
       'If you are a team, both of you should talk.',
       'Practise out loud a few times before the day.'
     ])}</div>
     <div class="card"><span class="label">Questions judges might ask</span><ul class="q">${[
       'Can you tell me about your project?', 'Why did you pick this track?', 'How does your model work?', 'What was the hardest part?', 'What would you change with more time?'
     ].map((q) => `<li>${q}</li>`).join('')}</ul></div>
   </div>`,
  foot('Archimedes\' Lever Initiative', 'Page 8'));
}

function dayPage() {
  return page('compact', `${brand('Project guide')}
    <p class="kicker mono">December 19</p>
    <h1>Challenge <em>day</em>, rules, and FAQ</h1>`,
  `<div class="grid2">
     <div class="card"><span class="label">On the day</span><div class="tl">
       <div class="tl-row"><span>12:50 PM</span><p><strong>Arrive at least 10 minutes early.</strong></p></div>
       <div class="tl-row"><span>Check in</span><p>Go to the <strong>check in table</strong> and get your lanyard.</p></div>
       <div class="tl-row"><span>Set up</span><p>Find your table and set up your model and trifold.</p></div>
       <div class="tl-row"><span>1 to 4 PM</span><p>Judges visit, then awards. Every student gets a certificate.</p></div>
     </div></div>
     <div class="card"><span class="label">What to bring</span>${checks(['Your model', 'Your trifold', 'A water bottle'])}
       <p style="margin-top:12px">Unfortunately parents and guardians cannot come inside because of capacity limits at the venue. Volunteers will be there the whole time, making sure students are safe and that no one leaves the building. The event ends at 4:00 PM, so plan your pick up for then.</p></div>
   </div>
   <div class="card dark" style="display:grid;gap:12px"><span class="label" style="margin:0">The rules</span>${RULES}</div>
   <div><span class="label">FAQ</span><div class="faq">${FAQ.map(([q, a]) => `<div><strong>${esc(q)}</strong><p>${esc(a)}</p></div>`).join('')}</div></div>`,
  foot(`Questions? ${EMAIL}`, 'Page 9'));
}

function summaryPage() {
  return page('compact', `${brand('Grand Innovation Challenge')}
    <p class="kicker mono">Summary</p>
    <h1>The Grand Innovation <em>Challenge</em></h1>
    <p class="lede">The final stage of Archimedes' Lever Initiative. Students pick one of five tracks, build a model and a trifold at home, and present it to judges at a science fair style event.</p>`,
  `${FACTS}
   <div class="grid2">
     <div class="card"><span class="label">The five tracks</span><div class="trk">${TRACKS.map((t) => `<div><b>${t.no}</b><p><strong>${esc(t.name)}</strong><span>${esc(GUIDE[t.id].hook)}</span></p></div>`).join('')}</div></div>
     <div class="card"><span class="label">Prizes</span><p><strong style="color:var(--ink)">$1,500 prize pool.</strong> First place in each track wins a glass trophy and a grand prize. Every student gets a certificate.</p>
       <div class="prizes">${[['🏀', 'Signed Shaq jersey'], ['🚁', 'Drone'], ['🔭', 'Telescope'], ['📷', 'Polaroid camera'], ['🎧', 'Beats headphones']].map(([e, n]) => `<div><i>${e}</i>${n}</div>`).join('')}</div>
       <p style="margin-top:10px">Teams that win share one prize and one trophy, and decide how to split it. Solo winners keep both.</p></div>
   </div>
   <div class="grid2">
     <div class="card"><span class="label">On the day</span>${bullets([
       'Arrive at least 10 minutes early.',
       'Get your lanyard at the check in table.',
       'Bring your model, your trifold, and water.',
       'Parents cannot come inside because of venue capacity. Volunteers will be there making sure no one leaves the building.'
     ])}</div>
     <div class="card dark"><span class="label">Rules</span>${bullets([
       '<strong>No parent help.</strong> The project has to be your work.',
       '<strong>No AI help.</strong> No ChatGPT or other AI tools.',
       '<strong>Track changes</strong> must be made before December 7.',
       'If your partner cannot come, you can pitch by yourself.'
     ])}</div>
   </div>
   <div class="card reg"><div class="qr">${QR}</div><div><span class="label">Register your team</span><p><strong style="color:var(--ink);font-size:15px">Scan the code to sign up.</strong></p><p>It is free and takes about five minutes. Questions? Email ${EMAIL}.</p></div></div>`,
  foot('Archimedes\' Lever Initiative', 'Saturday, December 19, 1:00 to 4:00 PM'));
}

const doc = (pages) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${pages}</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage();
  // Use the QR generator that already ships inside index.html.
  await p.goto('file://' + path.join(root, 'index.html'));
  QR = await p.evaluate((url) => { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }, FORM);
  const out = path.join(root, 'prompts');
  fs.mkdirSync(out, { recursive: true });
  const make = async (file, body) => {
    await p.setContent(doc(body), { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll('.page')].map((pg, i) => {
      const body = pg.querySelector('.body');
      const b = Math.min(body.getBoundingClientRect().bottom, pg.querySelector('.foot').getBoundingClientRect().top);
      const worst = Math.max(...[...body.children].map((e) => e.getBoundingClientRect().bottom));
      return worst > b + 1 ? `${i + 1} (+${Math.round(worst - b)}px)` : null;
    }).filter(Boolean));
    if (over.length) console.warn(`  ${file}: page(s) ${over.join(', ')} overflow`);
    await p.pdf({ path: path.join(out, file), format: 'Letter', printBackground: true });
    console.log('wrote prompts/' + file);
  };
  await make('gic-project-guide.pdf', guideCover() + TRACKS.map(trackPage).join('') + trifoldPage() + judgingPage() + dayPage());
  await make('gic-summary.pdf', summaryPage());
  await browser.close();
})();
