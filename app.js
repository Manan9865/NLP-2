/* =========================================================
   NLP in Healthcare — Interactive Course (core)
   Loads topics.json + lab.json, runs the learning path,
   the explanation panel, theme, views (globe / hospital) and modals.
   ========================================================= */
(function(){
'use strict';
const STACKED_QUERY='(orientation: portrait) and (max-width: 1100px), (max-width: 599px)'; // keep in sync with style.css
const stackedMQ=window.matchMedia(STACKED_QUERY);
const $=id=>document.getElementById(id);
const store={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};

const LEVEL_NAMES=['One-liner','Brief','In-depth'];
const App={
  topics:[],T:{},clusters:{},caseData:null,
  focusId:null,zoom:0.9,zoomTarget:0.9,level:-1,view:'globe',
  levelOf:z=>z<1.12?0:(z<1.65?1:2),
  theme:()=>document.documentElement.classList.contains('dark')?'dark':'light',
  setFocus(id){if(!App.T[id]||id===App.focusId)return;App.focusId=id;renderPanel();},
  goTo(id){if(!App.T[id])return;App.setFocus(id);views[App.view].goTo(id);},
  setZoom(z){App.zoomTarget=Math.max(0.7,Math.min(2.3,z));$('zSlider').value=App.zoomTarget;const lv=App.levelOf(App.zoomTarget);
    document.querySelectorAll('.levels button').forEach((b,i)=>{b.classList.toggle('active',i===lv);b.setAttribute('aria-selected',i===lv);});},
  hideHint(){$('hint').classList.add('gone');}
};
const views={globe:window.GlobeView,hospital:window.HospitalView};

/* ---------------- theme ---------------- */
function applyTheme(t){document.documentElement.classList.toggle('dark',t==='dark');store.set('nlph-theme',t);
  $('themeIc').textContent=t==='dark'?'☀️':'🌙';
  document.querySelector('meta[name=theme-color]').setAttribute('content',t==='dark'?'#0f1a31':'#ffffff');}
$('themeBtn').onclick=()=>applyTheme(App.theme()==='dark'?'light':'dark');

/* ---------------- views ---------------- */
const HINTS={globe:['Drag to rotate in any direction · scroll to zoom · click a topic','Drag to rotate · pinch to zoom · tap a topic'],
             hospital:['Click a room to enter · drag to move around · scroll to zoom','Tap a room · drag to move · pinch to zoom']};
function setView(v){
  if(!views[v])v='globe';App.view=v;store.set('nlph-view',v);
  Object.entries(views).forEach(([k,V])=>k===v?V.show():V.hide());
  document.body.classList.toggle('view-hospital',v==='hospital');
  document.querySelectorAll('#viewHud button').forEach(b=>{const on=b.dataset.view===v;b.classList.toggle('active',on);b.setAttribute('aria-selected',on);});
  $('hintMouse').textContent=HINTS[v][0];$('hintTouch').textContent=HINTS[v][1];
  if(App.focusId){views[v].goTo(App.focusId);renderPanel();}
}
document.querySelectorAll('#viewHud button').forEach(b=>b.onclick=()=>setView(b.dataset.view));

/* ---------------- controls ---------------- */
$('zSlider').addEventListener('input',e=>App.setZoom(+e.target.value));
$('zIn').onclick=()=>App.setZoom(App.zoomTarget+0.25);
$('zOut').onclick=()=>App.setZoom(App.zoomTarget-0.25);
document.querySelectorAll('.levels button').forEach(b=>b.onclick=()=>App.setZoom(+b.dataset.z));
document.querySelectorAll('[data-rot]').forEach(b=>b.onclick=()=>window.GlobeView.rotate(b.dataset.rot));
$('spinBtn').onclick=()=>{const on=window.GlobeView.toggleSpin();$('spinBtn').classList.toggle('on',on);$('spinBtn').setAttribute('aria-pressed',on);};
$('resetBtn').onclick=()=>{window.GlobeView.reset();App.setZoom(0.9);};

/* ---------------- learning path ---------------- */
const idx=()=>App.topics.findIndex(t=>t.id===App.focusId);
function step(delta){const i=idx();const n=App.topics[Math.max(0,Math.min(App.topics.length-1,i+delta))];if(!n)return;
  if(App.levelOf(App.zoomTarget)===0)App.setZoom(1.35);App.goTo(n.id);}
function startPath(){App.setZoom(1.35);App.goTo(App.topics[0].id);if(stackedMQ.matches&&snap<1)applySnap(1);}
$('prevBtn').onclick=()=>step(-1);$('nextBtn').onclick=()=>step(1);

/* ---------------- panel ---------------- */
const shade=(hex,f)=>{const n=parseInt(hex.slice(1),16);f=f||0.62;return `rgb(${Math.round((n>>16)*f)},${Math.round(((n>>8)&255)*f)},${Math.round((n&255)*f)})`;};
const crumbColor=hex=>App.theme()==='dark'?hex:shade(hex,0.7);
function objectivesBox(t){return t.objectives?`<div class="box obj"><b class="t">After this topic you should be able to</b><ol>${t.objectives.map(o=>`<li>${o}</li>`).join('')}</ol></div>`:'';}
function summaryBox(t){return t.summary?`<div class="box sum"><b class="t">Summary: 3 things to remember</b><ul>${t.summary.map(o=>`<li>${o}</li>`).join('')}</ul></div>`:'';}
function caseBox(t){return t.case?`<div class="box case"><b class="t">🩺 Follow the patient case: Mr. R.K.</b><div class="who">One fictional discharge summary, followed through every topic. <a href="#" data-opencase>Read the full note</a></div>${t.case}</div>`:'';}
function relatedChips(t){return `<h4>Related topics</h4><div class="chips">${(t.related||[]).filter(id=>App.T[id]).map(id=>`<button class="chip" data-go="${id}" style="border-color:${App.clusters[App.T[id].cluster].color}">${App.T[id].order}. ${App.T[id].title}</button>`).join('')}</div>`;}
function pathList(){
  let html='<ul class="pathlist">';let lastC=null;
  App.topics.forEach(x=>{const cl=App.clusters[x.cluster];
    if(x.cluster!==lastC){html+=`<li class="grp" style="color:${crumbColor(cl.color)}">${cl.name}</li>`;lastC=x.cluster;}
    html+=`<li class="${x.id===App.focusId?'cur':''}" data-go="${x.id}" role="button" tabindex="0"><span class="n" style="background:${cl.color}">${x.order}</span><span><b>${x.title}</b><span class="o">${x.one}</span></span></li>`;});
  return html+'</ul>';
}
function renderPanel(){
  const t=App.T[App.focusId];if(!t)return;const c=App.clusters[t.cluster]||{name:'',color:'#888888'};const lv=App.level;
  $('panelHead').innerHTML=`<div class="crumb" style="color:${crumbColor(c.color)}">${t.room&&App.view==='hospital'?(t.room.icon+' '+t.room.name+' · '):''}${c.name}</div><h2>${t.title}</h2>
    <div class="meta"><span class="pill">Step ${t.order} of ${App.topics.length}</span>${t.minutes?`<span class="pill">≈ ${t.minutes} min read</span>`:''}<span class="pill">${LEVEL_NAMES[lv]} view · ${lv<2?'zoom in for more':'zoom out for less'}</span></div>`;
  let html='';
  if(lv===0){
    html+=`<p class="one">${t.one}</p><button class="btn primary startbtn" data-startpath>▶ Start the learning path</button>
      <h4>The learning path</h4>${pathList()}<div class="zoomnote">Zoom in (pinch, scroll, “+”, or the <b>Brief</b> / <b>In-depth</b> buttons) for the explanation. In-depth notes follow one patient case through every topic.</div>`;
  } else if(lv===1){
    html+=`<p class="one" style="font-size:16px"><b>${t.one}</b></p>${objectivesBox(t)}${t.brief}${summaryBox(t)}
      <div class="zoomnote">Zoom in to <b>In-depth</b> for full notes, clinical tables and how this topic applies to the patient case of Mr. R.K.</div>`;
  } else {
    html+=`<p class="one" style="font-size:16px"><b>${t.one}</b></p>${objectivesBox(t)}${t.deep}${caseBox(t)}${summaryBox(t)}`;
    if(t.lab)html+=`<p><button class="btn lab" data-openlab>🧪 Try it in the Pipeline Lab</button></p>`;
    html+=`${relatedChips(t)}<div class="zoomnote">Zoom out for a brief summary or for the whole learning path.</div>`;
  }
  const body=$('panelBody');body.innerHTML=html;body.scrollTop=0;
  body.querySelectorAll('table').forEach(tb=>{if(tb.parentElement.classList.contains('tw'))return;const w=document.createElement('div');w.className='tw';tb.replaceWith(w);w.appendChild(tb);});
  body.querySelectorAll('[data-go]').forEach(el=>{el.onclick=()=>App.goTo(el.dataset.go);el.onkeydown=e=>{if(e.key==='Enter')App.goTo(el.dataset.go);};});
  body.querySelectorAll('[data-openlab]').forEach(el=>el.onclick=()=>openModal('lab'));
  body.querySelectorAll('[data-opencase]').forEach(el=>el.onclick=e=>{e.preventDefault();openModal('caseModal');});
  body.querySelectorAll('[data-startpath]').forEach(el=>el.onclick=startPath);
  const i=idx();$('prevBtn').disabled=i<=0;$('nextBtn').disabled=i>=App.topics.length-1;
  $('pstep').textContent=`Step ${t.order} of ${App.topics.length}`;$('pbarFill').style.width=(100*(i+1)/App.topics.length)+'%';
  $('nextBtn').textContent=i>=App.topics.length-1?'Done ✓':'Next ›';
}

/* ---------------- bottom sheet (phones / tablet portrait) ---------------- */
const SNAPS=[0.30,0.52,0.88];let snap=1;
const panel=$('panel'),mainEl=$('main');
function setSheet(px,animate=true){document.body.classList.toggle('sheet-dragging',!animate);document.documentElement.style.setProperty('--sheet-h',px+'px');}
function applySnap(i){snap=Math.max(0,Math.min(SNAPS.length-1,i));setSheet(Math.round(mainEl.clientHeight*SNAPS[snap]));}
function onLayout(){if(stackedMQ.matches)applySnap(snap);else document.documentElement.style.removeProperty('--sheet-h');}
stackedMQ.addEventListener?stackedMQ.addEventListener('change',onLayout):stackedMQ.addListener(onLayout);
window.addEventListener('resize',()=>{if(stackedMQ.matches)applySnap(snap);});
(function(){
  let startY=null,startH=0,moved=false;
  const down=e=>{if(!stackedMQ.matches)return;startY=e.clientY;startH=panel.getBoundingClientRect().height;moved=false;try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}};
  const move=e=>{if(startY===null)return;const dy=startY-e.clientY;if(Math.abs(dy)>4)moved=true;if(!moved)return;
    setSheet(Math.max(mainEl.clientHeight*0.18,Math.min(mainEl.clientHeight*0.92,startH+dy)),false);};
  const up=()=>{if(startY===null)return;
    if(!moved)applySnap(snap===SNAPS.length-1?0:snap+1);
    else{const frac=panel.getBoundingClientRect().height/mainEl.clientHeight;let bi=0,bd=9;SNAPS.forEach((s,i)=>{const d=Math.abs(s-frac);if(d<bd){bd=d;bi=i;}});applySnap(bi);}
    startY=null;};
  [$('sheetHandle'),$('panelHead')].forEach(el=>{el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);});
})();
function onLevelChange(lv){if(!stackedMQ.matches)return;if(lv===2&&snap<1)applySnap(1);if(lv===0&&snap>1)applySnap(1);}

/* ---------------- modals ---------------- */
function openModal(id){$(id).classList.add('open');if(id==='lab')window.Lab.run();}
function closeModals(){document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));}
$('openLab').onclick=()=>openModal('lab');$('openCase').onclick=()=>openModal('caseModal');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeModals);
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)closeModals();}));
function renderCase(){const c=App.caseData;if(!c)return;const esc=s=>s.replace(/[&<>]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[ch]));
  $('caseTitle').textContent=c.title;
  $('caseBody').innerHTML=`<p class="intro">${c.intro}</p><pre class="note">${esc(c.note)}</pre><p class="disc">${c.disclaimer}</p>
    <p><button class="btn lab" id="caseToLab">🧪 Run this note through the Pipeline Lab</button> <button class="btn" id="caseToPath">▶ Follow it on the learning path</button></p>`;
  $('caseToLab').onclick=()=>{closeModals();window.Lab.load(c.note);openModal('lab');};
  $('caseToPath').onclick=()=>{closeModals();App.setZoom(1.95);App.goTo(App.topics[0].id);};}

/* ---------------- keyboard ---------------- */
window.addEventListener('keydown',e=>{
  if(document.querySelector('.modal.open')){if(e.key==='Escape')closeModals();return;}
  if(/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  const rot={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',f:'flip',F:'flip'};
  if(rot[e.key]&&App.view==='globe'){e.preventDefault();window.GlobeView.rotate(rot[e.key]);}
  else if(e.key==='+'||e.key==='=')App.setZoom(App.zoomTarget+0.25);
  else if(e.key==='-'||e.key==='_')App.setZoom(App.zoomTarget-0.25);
  else if(e.key==='n'||e.key==='N'||e.key==='PageDown')step(1);
  else if(e.key==='p'||e.key==='P'||e.key==='PageUp')step(-1);
  else if((e.key==='r'||e.key==='R')&&App.view==='globe')$('resetBtn').click();
  else if((e.key==='s'||e.key==='S')&&App.view==='globe')$('spinBtn').click();});
['gesturestart','gesturechange'].forEach(ev=>document.addEventListener(ev,e=>e.preventDefault(),{passive:false}));

/* ---------------- main loop ---------------- */
function tick(){
  App.zoom+=(App.zoomTarget-App.zoom)*0.15;
  const lv=App.levelOf(App.zoomTarget);
  if(lv!==App.level){App.level=lv;renderPanel();onLevelChange(lv);}
  views[App.view].frame();
  requestAnimationFrame(tick);
}

/* ---------------- start ---------------- */
async function getJSON(url){const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(url+' → HTTP '+r.status);return r.json();}
async function start(){
  applyTheme(App.theme());
  try{
    const [content,lab]=await Promise.all([getJSON('topics.json'),getJSON('lab.json')]);
    App.clusters=content.clusters;App.caseData=content.patientCase||null;
    App.topics=content.topics.slice().sort((a,b)=>(a.order||99)-(b.order||99));
    App.topics.forEach((t,i)=>{if(!t.order)t.order=i+1;App.T[t.id]=t;});
    if(content.subtitle)$('subtitle').textContent=content.subtitle;
    if(!App.caseData)$('openCase').style.display='none';
    Object.entries(App.clusters).forEach(([k,c])=>{const d=document.createElement('div');d.innerHTML=`<i style="background:${c.color}"></i>${c.name}`;
      d.onclick=()=>{const first=App.topics.find(t=>t.cluster===k);if(first)App.goTo(first.id);};$('legend').appendChild(d);});
    window.Lab.init(lab);renderCase();
    window.GlobeView.init(App);window.HospitalView.init(App);
    App.focusId=App.topics[0].id;
    onLayout();App.setZoom(0.9);
    setView(store.get('nlph-view')||'globe');
    $('loading').classList.add('hide');
    setTimeout(App.hideHint,8000);
    requestAnimationFrame(tick);
  }catch(err){
    console.error(err);
    $('loadMsg').innerHTML=location.protocol==='file:'
      ?'Browsers block loading the course data when the page is opened directly from a file.<br><br>Open it from GitHub Pages, or preview it locally by running <code>python -m http.server 8000</code> in this folder and visiting <code>http://localhost:8000</code>.'
      :'Could not load the course data (<code>'+String(err.message).replace(/</g,'&lt;')+'</code>). Check that <code>topics.json</code> and <code>lab.json</code> were uploaded next to <code>index.html</code>.';
    document.querySelector('#loading .spinner').style.display='none';
  }
}
start();
})();
