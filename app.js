/* =========================================================
   Unit site: core
   Loads topics.json and workbench.json, and runs the section
   sequence, the explanation panel, theme, maps and dialogs.
   ========================================================= */
(function(){
'use strict';
const STACKED_QUERY='(orientation: portrait) and (max-width: 1100px), (max-width: 599px)'; // keep in sync with style.css
const stackedMQ=window.matchMedia(STACKED_QUERY);
const $=id=>document.getElementById(id);
const store={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
const KEY='nlpm-';

const LEVEL_NAMES=['Overview','Brief','In-depth'];
const App={
  topics:[],T:{},clusters:{},caseData:null,hospital:null,meta:{},
  focusId:null,zoom:0.9,zoomTarget:0.9,level:-1,view:'globe',
  levelOf:z=>z<1.12?0:(z<1.65?1:2),
  theme:()=>document.documentElement.classList.contains('dark')?'dark':'light',
  label:t=>t.short||t.title,
  badge:t=>String(t.section||t.order).split('.').pop(),
  setFocus(id){if(!App.T[id]||id===App.focusId)return;App.focusId=id;renderPanel();},
  goTo(id){if(!App.T[id])return;App.setFocus(id);views[App.view].goTo(id);},
  setZoom(z){App.zoomTarget=Math.max(0.7,Math.min(2.3,z));$('zSlider').value=App.zoomTarget;const lv=App.levelOf(App.zoomTarget);
    document.querySelectorAll('.levels button').forEach((b,i)=>{b.classList.toggle('active',i===lv);b.setAttribute('aria-selected',i===lv);});},
  hideHint(){$('hint').classList.add('gone');}
};
const views={globe:window.GlobeView,hospital:window.HospitalView};

/* ---------------- theme ---------------- */
function applyTheme(t){document.documentElement.classList.toggle('dark',t==='dark');store.set(KEY+'theme',t);
  $('themeIc').textContent=t==='dark'?'☀️':'🌙';
  document.querySelector('meta[name=theme-color]').setAttribute('content',t==='dark'?'#0f1a31':'#ffffff');}
$('themeBtn').onclick=()=>applyTheme(App.theme()==='dark'?'light':'dark');

/* ---------------- maps ---------------- */
const HINTS={globe:['Drag to rotate the globe · scroll to zoom · click a section','Drag to rotate · pinch to zoom · tap a section'],
             hospital:['Click a room to open its section · drag to move around · scroll to zoom','Tap a room · drag to move · pinch to zoom']};
function setView(v){
  if(!views[v])v='globe';App.view=v;store.set(KEY+'view',v);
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

/* ---------------- section sequence ---------------- */
const idx=()=>App.topics.findIndex(t=>t.id===App.focusId);
function step(delta){const i=idx();const n=App.topics[Math.max(0,Math.min(App.topics.length-1,i+delta))];if(!n)return;
  if(App.levelOf(App.zoomTarget)===0)App.setZoom(1.35);App.goTo(n.id);}
function startUnit(){App.setZoom(1.35);App.goTo(App.topics[0].id);if(stackedMQ.matches&&snap<1)applySnap(1);}
$('prevBtn').onclick=()=>step(-1);$('nextBtn').onclick=()=>step(1);

/* ---------------- panel ---------------- */
const shade=(hex,f)=>{const n=parseInt(hex.slice(1),16);f=f||0.62;return `rgb(${Math.round((n>>16)*f)},${Math.round(((n>>8)&255)*f)},${Math.round((n&255)*f)})`;};
const crumbColor=hex=>App.theme()==='dark'?hex:shade(hex,0.7);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function outcomesBox(t){return t.outcomes?`<div class="box obj"><b class="t">Learning outcomes</b><p class="lead">On completing this section, you should be able to:</p><ol>${t.outcomes.map(o=>`<li>${o}</li>`).join('')}</ol></div>`:'';}
function summaryBox(t){return t.summary?`<h4>Summary</h4><ul class="sumlist">${t.summary.map(o=>`<li>${o}</li>`).join('')}</ul>`:'';}
function caseBox(t){return t.case?`<div class="box case"><b class="t">${esc(App.caseData?App.caseData.title:'Case study')}</b><p class="lead"><a href="#" data-opencase>Read the full discharge summary</a></p>${t.case}</div>`:'';}
function questionsBlock(t){if(!t.questions||!t.questions.length)return '';
  return `<h4>Review questions</h4><ol class="qlist">${t.questions.map((q,qi)=>{
    if(q.type==='mcq')return `<li class="q" data-q="${qi}"><p>${q.q}</p><div class="opts-q">${q.options.map((o,oi)=>`<button class="qopt" data-o="${oi}">${String.fromCharCode(97+oi)}) ${o}</button>`).join('')}</div><p class="qfb" hidden></p></li>`;
    return `<li class="q"><p>${q.q}</p><details><summary>Show model answer</summary><p>${q.answer}</p></details></li>`;}).join('')}</ol>`;}
function refsBlock(t){return t.refs&&t.refs.length?`<h4>References</h4><ol class="refs">${t.refs.map(r=>`<li>${r}</li>`).join('')}</ol>`:'';}
function relatedChips(t){const rel=(t.related||[]).filter(id=>App.T[id]);return rel.length?`<h4>Related sections</h4><div class="chips">${rel.map(id=>`<button class="chip" data-go="${id}" style="border-color:${App.clusters[App.T[id].cluster].color}">${App.T[id].section} ${App.T[id].title}</button>`).join('')}</div>`:'';}
function contentsList(){
  let html='<ul class="pathlist">';let lastC=null;
  App.topics.forEach(x=>{const cl=App.clusters[x.cluster];
    if(x.cluster!==lastC){html+=`<li class="grp" style="color:${crumbColor(cl.color)}">${cl.name}</li>`;lastC=x.cluster;}
    html+=`<li class="${x.id===App.focusId?'cur':''}" data-go="${x.id}" role="button" tabindex="0"><span class="n" style="background:${cl.color}">${x.section}</span><span><b>${x.title}</b><span class="o">${x.one}</span></span></li>`;});
  return html+'</ul>';
}
function renderPanel(){
  const t=App.T[App.focusId];if(!t)return;const c=App.clusters[t.cluster]||{name:'',color:'#888888'};const lv=App.level;
  const room=t.room&&App.view==='hospital'?` · ${t.room.name}`:'';
  $('panelHead').innerHTML=`<div class="crumb" style="color:${crumbColor(c.color)}">${esc(App.meta.unit||'')} · Section ${t.section}${room}</div><h2>${t.title}</h2>
    <div class="meta"><span class="pill">Section ${t.order} of ${App.topics.length}</span>${t.minutes?`<span class="pill">About ${t.minutes} minutes</span>`:''}<span class="pill">${LEVEL_NAMES[lv]}</span></div>`;
  let html='';
  if(lv===0){
    html+=`<p class="one">${t.one}</p><button class="btn primary startbtn" data-start>Begin the unit at Section ${App.topics[0].section}</button>
      <h4>Contents</h4>${contentsList()}<p class="zoomnote">Zoom in, or choose <b>Brief</b> or <b>In-depth</b>, to read a section. The in-depth view includes the case study, review questions and references.</p>`;
  } else if(lv===1){
    html+=`<p class="one">${t.one}</p>${outcomesBox(t)}${t.brief}${summaryBox(t)}
      <p class="zoomnote">Zoom in to <b>In-depth</b> for the full notes, the case study, review questions and references.</p>`;
  } else {
    html+=`<p class="one">${t.one}</p>${outcomesBox(t)}${t.deep}${caseBox(t)}${summaryBox(t)}`;
    if(t.lab)html+=`<p><button class="btn lab" data-openlab>Open the practice workbench</button></p>`;
    html+=`${questionsBlock(t)}${refsBlock(t)}${relatedChips(t)}`;
  }
  const body=$('panelBody');body.innerHTML=html;body.scrollTop=0;
  body.querySelectorAll('table').forEach(tb=>{if(tb.parentElement.classList.contains('tw'))return;const w=document.createElement('div');w.className='tw';tb.replaceWith(w);w.appendChild(tb);});
  body.querySelectorAll('[data-go]').forEach(el=>{el.onclick=()=>App.goTo(el.dataset.go);el.onkeydown=e=>{if(e.key==='Enter')App.goTo(el.dataset.go);};});
  body.querySelectorAll('[data-openlab]').forEach(el=>el.onclick=()=>openModal('lab'));
  body.querySelectorAll('[data-opencase]').forEach(el=>el.onclick=e=>{e.preventDefault();openModal('caseModal');});
  body.querySelectorAll('[data-start]').forEach(el=>el.onclick=startUnit);
  body.querySelectorAll('.q[data-q]').forEach(li=>{const q=t.questions[+li.dataset.q];
    li.querySelectorAll('.qopt').forEach(b=>b.onclick=()=>{const o=+b.dataset.o;
      li.querySelectorAll('.qopt').forEach(x=>{x.classList.remove('right','wrong');x.disabled=true;});
      li.querySelectorAll('.qopt')[q.answer].classList.add('right');if(o!==q.answer)b.classList.add('wrong');
      const fb=li.querySelector('.qfb');fb.hidden=false;fb.innerHTML=(o===q.answer?'<b>Correct.</b> ':`<b>Incorrect.</b> The answer is (${String.fromCharCode(97+q.answer)}). `)+q.explain+' <a href="#" class="retry">Try again</a>';
      fb.querySelector('.retry').onclick=e=>{e.preventDefault();li.querySelectorAll('.qopt').forEach(x=>{x.classList.remove('right','wrong');x.disabled=false;});fb.hidden=true;};});});
  const i=idx();$('prevBtn').disabled=i<=0;$('nextBtn').disabled=i>=App.topics.length-1;
  $('pstep').textContent=`Section ${t.section}`;$('pbarFill').style.width=(100*(i+1)/App.topics.length)+'%';
  $('nextBtn').textContent=i>=App.topics.length-1?'End of unit':'Next ›';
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

/* ---------------- dialogs ---------------- */
function openModal(id){$(id).classList.add('open');if(id==='lab')window.Workbench.run();}
function closeModals(){document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));}
$('openLab').onclick=()=>openModal('lab');$('openCase').onclick=()=>openModal('caseModal');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeModals);
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)closeModals();}));
function renderCase(){const c=App.caseData;if(!c)return;
  $('caseTitle').textContent=c.title;
  $('caseBody').innerHTML=`<p class="intro">${c.intro}</p><pre class="note">${esc(c.note)}</pre><p class="disc">${c.disclaimer}</p>
    <p><button class="btn lab" id="caseToLab">Open this note in the practice workbench</button> <button class="btn" id="caseToPath">Follow the case through the unit</button></p>`;
  $('caseToLab').onclick=()=>{closeModals();window.Workbench.load(c.note);openModal('lab');};
  $('caseToPath').onclick=()=>{closeModals();App.setZoom(1.95);App.goTo(App.topics[0].id);};}

/* ---------------- keyboard ---------------- */
window.addEventListener('keydown',e=>{
  if(document.querySelector('.modal.open')){if(e.key==='Escape')closeModals();return;}
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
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
async function getJSON(url){const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(url+' (HTTP '+r.status+')');return r.json();}
async function start(){
  applyTheme(App.theme());
  try{
    const [content,wb]=await Promise.all([getJSON('topics.json'),getJSON('workbench.json')]);
    App.meta={course:content.course,unit:content.unit,title:content.title};
    App.clusters=content.clusters;App.caseData=content.patientCase||null;App.hospital=content.hospital;
    App.topics=content.topics.slice().sort((a,b)=>(a.order||99)-(b.order||99));
    App.topics.forEach((t,i)=>{if(!t.order)t.order=i+1;if(!t.section)t.section=String(t.order);App.T[t.id]=t;});
    $('courseName').textContent=content.course||'';$('unitNo').textContent=(content.unit||'')+(content.unit?':':'');$('unitTitle').textContent=content.title||'';
    document.title=(content.unit?content.unit+': ':'')+(content.title||document.title);
    if(!App.caseData)$('openCase').style.display='none';
    Object.entries(App.clusters).forEach(([k,c])=>{const d=document.createElement('div');d.innerHTML=`<i style="background:${c.color}"></i>${c.name}`;
      d.onclick=()=>{const first=App.topics.find(t=>t.cluster===k);if(first)App.goTo(first.id);};$('legend').appendChild(d);});
    window.Workbench.init(wb);renderCase();
    window.GlobeView.init(App);window.HospitalView.init(App);
    App.focusId=App.topics[0].id;
    onLayout();App.setZoom(0.9);
    setView(store.get(KEY+'view')||'globe');
    $('loading').classList.add('hide');
    setTimeout(App.hideHint,8000);
    requestAnimationFrame(tick);
  }catch(err){
    console.error(err);
    $('loadMsg').innerHTML=location.protocol==='file:'
      ?'Browsers block loading the unit data when the page is opened directly from a file.<br><br>Open it from GitHub Pages, or preview it locally by running <code>python -m http.server 8000</code> in this folder and visiting <code>http://localhost:8000</code>.'
      :'Could not load the unit data (<code>'+String(err.message).replace(/</g,'&lt;')+'</code>). Check that <code>topics.json</code> and <code>workbench.json</code> were uploaded next to <code>index.html</code>.';
    document.querySelector('#loading .spinner').style.display='none';
  }
}
start();
})();
