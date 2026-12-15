/* =========================================================
   Practice workbench: a small, transparent dictionary- and
   rule-based system for teaching. Data come from workbench.json.
   ========================================================= */
(function(){
'use strict';
let W=null, tab='ner', ann=null, cache={text:null,res:null};
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isW=c=>/[a-z0-9]/i.test(c||'');

/* ---------- core: sentences, tokens, entities ---------- */
const ABBR=/(?:^|\s)(?:mrs|mr|dr|ms|prof|st|vs|e\.g|i\.e|[a-z])$/i;
function sentences(text){const out=[];let start=0;
  const push=end=>{const raw=text.slice(start,end);const lead=raw.length-raw.trimStart().length;const t=raw.trim();if(t.length>1)out.push({start:start+lead,end:start+lead+t.length,text:t});start=end;};
  for(let i=0;i<text.length;i++){const c=text[i];
    if(c==='\n'){push(i);continue;}
    if('.!?'.includes(c)){const next=text.slice(i+1);if(!/^\s+["'(]?[A-Z0-9]/.test(next)&&!/^\s*$/.test(next))continue;
      if(c==='.'&&ABBR.test(text.slice(Math.max(0,i-6),i)))continue;push(i+1);}}
  push(text.length);return out;}
function tokens(text,offset){const out=[];const re=/[A-Za-z0-9]+(?:[-'.\/][A-Za-z0-9]+)*|[^\sA-Za-z0-9]/g;let m;while((m=re.exec(text)))out.push({start:offset+m.index,end:offset+m.index+m[0].length,text:m[0]});return out;}
function findEntities(text){
  const lower=text.toLowerCase(), taken=new Uint8Array(text.length), ents=[];
  const terms=W.entities.slice().sort((a,b)=>b[0].length-a[0].length);
  terms.forEach(([term,type,key])=>{let i=0;while((i=lower.indexOf(term,i))>=0){const j=i+term.length;
    if(!isW(lower[i-1])&&!isW(lower[j])){let free=true;for(let k=i;k<j;k++)if(taken[k]){free=false;break;}
      if(free){for(let k=i;k<j;k++)taken[k]=1;ents.push({start:i,end:j,text:text.slice(i,j),type,key});}}
    i=j;}});
  Object.entries(W.attributes).forEach(([type,src])=>{const re=new RegExp(src,'gi');let m;while((m=re.exec(text))){const i=m.index,j=i+m[0].length;let free=true;for(let k=i;k<j;k++)if(taken[k]){free=false;break;}
    if(free){for(let k=i;k<j;k++)taken[k]=1;ents.push({start:i,end:j,text:m[0],type,key:null});}}});
  ents.sort((a,b)=>a.start-b.start);
  const sents=sentences(text);
  ents.forEach(e=>{const s=sents.find(s=>e.start>=s.start&&e.start<s.end);e.sent=s?sents.indexOf(s):0;
    const prefix=s?text.slice(s.start,e.start).toLowerCase():'';
    const words=prefix.split(/\s+/).filter(Boolean);const near=' '+words.slice(-6).join(' ')+' ';
    const cut=Math.max(near.lastIndexOf(' but '),near.lastIndexOf(' however '));const scope=cut>=0?near.slice(cut):near;
    e.neg=['DISEASE','SYMPTOM'].includes(e.type)&&W.negation.some(c=>scope.includes(' '+c+' '));
    e.fam=['DISEASE','SYMPTOM'].includes(e.type)&&W.family.some(c=>(' '+prefix+' ').includes(' '+c+' '));});
  return {ents,sents};
}
function analyse(){const text=$('wbText').value;if(cache.text!==text){cache={text,res:findEntities(text)};ann=null;}return cache.res;}
const typeColor=t=>(W.types[t]||{}).color||'#888888';
const typeLabel=t=>(W.types[t]||{}).label||t;
const status=e=>e.fam?'Family member':(e.neg?'Negated':'Present');
function legend(types){return `<div class="wb-legend">${types.map(t=>`<span><i style="background:${typeColor(t)}"></i>${typeLabel(t)}</span>`).join('')}</div>`;}
function marked(text,ents,from,to){from=from||0;to=to==null?text.length:to;let out='',pos=from;
  ents.filter(e=>e.start>=from&&e.end<=to).forEach(e=>{out+=esc(text.slice(pos,e.start));
    out+=`<mark class="ent${e.neg?' neg':''}" style="--c:${typeColor(e.type)}" title="${esc(typeLabel(e.type))}${e.neg?' (negated)':''}${e.fam?' (family member)':''}">${esc(e.text)}<sup>${e.type.slice(0,3)}</sup></mark>`;pos=e.end;});
  return out+esc(text.slice(pos,to));}

/* ---------- 1. entity recognition ---------- */
function viewNER(){const text=$('wbText').value,{ents,sents}=analyse();
  const types=[...new Set(ents.map(e=>e.type))];
  let h=`<p class="why">Entities are found by longest-match lookup in a small dictionary, and doses, routes and frequencies by regular expressions. Negation and family history are assigned from trigger words earlier in the same sentence.</p>${legend(types)}<div class="wb-text">${marked(text,ents)}</div>`;
  const counts=types.map(t=>`${typeLabel(t)}: ${ents.filter(e=>e.type===t).length}`).join(' · ');
  h+=`<p class="why">${ents.length} entities found. ${counts}</p>`;
  h+=`<h4>BIO labels for one sentence</h4><select id="wbSent" class="wb-select">${sents.map((s,i)=>`<option value="${i}">${i+1}. ${esc(s.text.slice(0,70))}${s.text.length>70?'…':''}</option>`).join('')}</select><div id="wbBio"></div>`;
  $('wbOut').innerHTML=h;
  const best=sents.map((s,i)=>[ents.filter(e=>e.sent===i).length,i]).sort((a,b)=>b[0]-a[0])[0];
  $('wbSent').value=best?best[1]:0;
  const drawBio=()=>{const s=sents[+$('wbSent').value];if(!s){$('wbBio').innerHTML='';return;}
    const tk=tokens(s.text,s.start);
    const lab=tk.map(t=>{const e=ents.find(e=>t.start>=e.start&&t.end<=e.end);if(!e)return 'O';const first=!tk.some(o=>o.start>=e.start&&o.end<=e.end&&o.start<t.start);return (first?'B-':'I-')+e.type;});
    $('wbBio').innerHTML=`<div class="tw"><table class="t bio"><tr><th>Token</th>${tk.map(t=>`<td>${esc(t.text)}</td>`).join('')}</tr><tr><th>Label</th>${lab.map(l=>`<td class="${l==='O'?'o':''}" style="${l==='O'?'':'color:'+typeColor(l.slice(2))}">${l}</td>`).join('')}</tr></table></div>`;};
  $('wbSent').onchange=drawBio;drawBio();}

/* ---------- 2. learner annotation ---------- */
function viewAnnotate(){const text=$('wbText').value,{ents,sents}=analyse();
  if(!ann){const best=sents.map((s,i)=>[ents.filter(e=>e.sent===i).length,i]).sort((a,b)=>b[0]-a[0])[0];ann={sent:best?best[1]:0,spans:[],sel:null,checked:false};}
  const s=sents[ann.sent];if(!s){$('wbOut').innerHTML='<p class="why">Enter some text first.</p>';return;}
  const tk=tokens(s.text,s.start);
  const ref=ents.filter(e=>e.sent===ann.sent).map(e=>{const idx=tk.map((t,i)=>t.start>=e.start&&t.end<=e.end?i:-1).filter(i=>i>=0);return idx.length?{s:idx[0],e:idx[idx.length-1],type:e.type}:null;}).filter(Boolean);
  const own=$('wbText').value.trim()===W.samples[0].text.trim();
  let h=`<p class="why">Annotate the passage yourself. Tap the first word of an entity and then its last word, and choose a type. Tap an annotated word to remove that annotation. Then compare your annotation with the ${own?'reference annotation':'workbench dictionary output (for your own text this is only an approximate reference)'}.</p>
  <select id="wbAnnSent" class="wb-select">${sents.map((x,i)=>`<option value="${i}">${i+1}. ${esc(x.text.slice(0,70))}${x.text.length>70?'…':''}</option>`).join('')}</select>
  <div class="wb-tokens">${tk.map((t,i)=>{const a=ann.spans.find(sp=>i>=sp.s&&i<=sp.e);const sel=ann.sel&&i>=Math.min(ann.sel.a,ann.sel.b)&&i<=Math.max(ann.sel.a,ann.sel.b);
    return `<button class="wtok${sel?' sel':''}${a?' ann':''}" data-i="${i}" style="${a?'--c:'+typeColor(a.type):''}">${esc(t.text)}${a&&i===a.s?`<sup>${a.type.slice(0,3)}</sup>`:''}</button>`;}).join('')}</div>
  <div class="wb-types">${Object.keys(W.types).map(t=>`<button class="btn small" data-type="${t}" style="border-color:${typeColor(t)}" ${ann.sel?'':'disabled'}>${typeLabel(t)}</button>`).join('')}</div>
  <p><button class="btn primary" id="wbCheck">Compare with reference</button> <button class="btn" id="wbClear">Clear</button></p><div id="wbScore"></div>`;
  $('wbOut').innerHTML=h;$('wbAnnSent').value=ann.sent;
  $('wbAnnSent').onchange=e=>{ann={sent:+e.target.value,spans:[],sel:null,checked:false};viewAnnotate();};
  $('wbOut').querySelectorAll('.wtok').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;const hit=ann.spans.findIndex(sp=>i>=sp.s&&i<=sp.e);
    if(hit>=0&&!ann.sel){ann.spans.splice(hit,1);ann.checked=false;viewAnnotate();return;}
    if(!ann.sel)ann.sel={a:i,b:i,n:1};else if(ann.sel.n===1){ann.sel.b=i;ann.sel.n=2;}else ann.sel={a:i,b:i,n:1};viewAnnotate();});
  $('wbOut').querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>{if(!ann.sel)return;const s0=Math.min(ann.sel.a,ann.sel.b),e0=Math.max(ann.sel.a,ann.sel.b);
    ann.spans=ann.spans.filter(sp=>sp.e<s0||sp.s>e0);ann.spans.push({s:s0,e:e0,type:b.dataset.type});ann.sel=null;ann.checked=false;viewAnnotate();});
  $('wbClear').onclick=()=>{ann.spans=[];ann.sel=null;ann.checked=false;viewAnnotate();};
  $('wbCheck').onclick=()=>{ann.checked=true;viewAnnotate();};
  if(ann.checked){
    const words=sp=>tk.slice(sp.s,sp.e+1).map(t=>t.text).join(' ');
    const exact=(a,b)=>a.s===b.s&&a.e===b.e&&a.type===b.type, part=(a,b)=>a.type===b.type&&a.s<=b.e&&b.s<=a.e;
    const score=f=>{const tp=ann.spans.filter(a=>ref.some(r=>f(a,r))).length;const fp=ann.spans.length-tp;const fn=ref.filter(r=>!ann.spans.some(a=>f(a,r))).length;
      const p=tp+fp?tp/(tp+fp):0,r=tp+fn?tp/(tp+fn):0,f1=p+r?2*p*r/(p+r):0;return {tp,fp,fn,p,r,f1};};
    const E=score(exact),P=score(part),fmt=x=>x.toFixed(2);
    $('wbScore').innerHTML=`<div class="tw"><table class="t"><tr><th>Matching</th><th>TP</th><th>FP</th><th>FN</th><th>Precision</th><th>Recall</th><th>F1</th></tr>
      <tr><td>Exact</td><td>${E.tp}</td><td>${E.fp}</td><td>${E.fn}</td><td>${fmt(E.p)}</td><td>${fmt(E.r)}</td><td>${fmt(E.f1)}</td></tr>
      <tr><td>Partial</td><td>${P.tp}</td><td>${P.fp}</td><td>${P.fn}</td><td>${fmt(P.p)}</td><td>${fmt(P.r)}</td><td>${fmt(P.f1)}</td></tr></table></div>
      <p><b>Reference:</b> ${ref.map(r=>`<span class="pilltag" style="--c:${typeColor(r.type)}">${esc(words(r))} · ${typeLabel(r.type)}</span>`).join(' ')||'none'}</p>
      ${ref.filter(r=>!ann.spans.some(a=>exact(a,r))).length?`<p><b>Missed or differently marked:</b> ${ref.filter(r=>!ann.spans.some(a=>exact(a,r))).map(r=>esc(words(r))).join('; ')}</p>`:''}
      ${ann.spans.filter(a=>!ref.some(r=>exact(a,r))).length?`<p><b>Not in the reference (exact match):</b> ${ann.spans.filter(a=>!ref.some(r=>exact(a,r))).map(a=>esc(words(a))+' ('+typeLabel(a.type)+')').join('; ')}</p>`:''}
      <p class="why">A difference is not always your error: the reference follows one set of guidelines, and a boundary choice such as “oedema” versus “pitting oedema” is exactly the kind of decision annotation guidelines must settle.</p>`;}
}

/* ---------- 3. normalization ---------- */
function trigrams(s){s='  '+s.toLowerCase()+'  ';const g=new Set();for(let i=0;i<s.length-2;i++)g.add(s.slice(i,i+3));return g;}
function sim(a,b){const A=trigrams(a),B=trigrams(b);let n=0;A.forEach(x=>{if(B.has(x))n++;});return n/(A.size+B.size-n);}
function viewNorm(){const {ents}=analyse();
  const groups={};ents.filter(e=>e.key).forEach(e=>{(groups[e.key]=groups[e.key]||new Set()).add(e.text.toLowerCase());});
  const rows=Object.entries(groups).map(([k,m])=>{const c=W.concepts[k];return `<tr><td>${[...m].map(esc).join(', ')}</td><td>${esc(c[0])}</td><td>${c[1]||'<span class="muted">look up</span>'}</td><td>${c[2]||'<span class="muted">look up</span>'}</td><td>${esc(c[3])}</td></tr>`;}).join('');
  $('wbOut').innerHTML=`<p class="why">Each recognised mention is linked to a concept. Mentions with different wording but the same meaning share one row. Where no identifier is shown, find it in the UMLS Metathesaurus Browser or a SNOMED CT browser as an exercise.</p>
  <div class="tw"><table class="t"><tr><th>Mentions in text</th><th>Concept</th><th>UMLS CUI</th><th>SNOMED CT</th><th>Semantic type</th></tr>${rows||'<tr><td colspan="5">No dictionary concepts found.</td></tr>'}</table></div>
  <p class="small">Identifiers are given for teaching. Confirm them in the current release before using them in coursework or research.</p>
  <h4>Candidate generation and ranking</h4><p class="why">Type a term, including a misspelling or a synonym. Candidates are generated by comparing character trigrams with every name in the dictionary and ranked by similarity (Jaccard coefficient).</p>
  <div class="wb-row"><input id="wbTerm" class="wb-input" value="breathlesness"><button class="btn primary" id="wbNormGo">Find candidates</button></div><div id="wbCands"></div>`;
  const go=()=>{const q=$('wbTerm').value.trim();if(!q){$('wbCands').innerHTML='';return;}const best={};
    W.entities.forEach(([term,type,key])=>{const s=sim(q,term);if(!best[key]||s>best[key].s)best[key]={s,term,type};});
    const top=Object.entries(best).sort((a,b)=>b[1].s-a[1].s).slice(0,5);
    $('wbCands').innerHTML=`<div class="tw"><table class="t"><tr><th>Rank</th><th>Concept</th><th>Closest name</th><th>Similarity</th></tr>${top.map(([k,v],i)=>`<tr><td>${i+1}</td><td>${esc(W.concepts[k][0])}</td><td>${esc(v.term)}</td><td>${v.s.toFixed(2)}</td></tr>`).join('')}</table></div>
      <p class="why">${top.length&&top[0][1].s<0.3?'No candidate is close; in a real system this mention might be labelled CUI-less (NIL).':'The top candidate would be chosen unless context suggested otherwise.'}</p>`;};
  $('wbNormGo').onclick=go;$('wbTerm').addEventListener('keydown',e=>{if(e.key==='Enter')go();});go();}

/* ---------- 4. relations ---------- */
function extractRelations(text,ents,sents){const rels=[];
  sents.forEach((s,si)=>{const E=ents.filter(e=>e.sent===si);const low=text.slice(s.start,s.end).toLowerCase();const rel=(a,type,b,note)=>rels.push({a,type,b,note,si});
    // drug attributes
    const ATTR=['DOSE','ROUTE','FREQUENCY'];
    const preDrug=k=>E[k+1]&&E[k+1].type==='DRUG'&&/^\s*$/.test(text.slice(E[k].end,E[k+1].start)); // e.g. "oral furosemide"
    E.forEach((e,i)=>{if(e.type!=='DRUG')return;
      if(i>0&&E[i-1].type==='ROUTE'&&preDrug(i-1))rel(e.text,'has route',E[i-1].text);
      for(let j=i+1;j<E.length&&E[j].type!=='DRUG';j++){const t=E[j].type;if(ATTR.includes(t)&&!(t==='ROUTE'&&preDrug(j)))rel(e.text,'has '+t.toLowerCase(),E[j].text);}});
    // treats: DRUG ... for ... DISEASE/SYMPTOM
    E.forEach(e=>{if(e.type!=='DRUG')return;const after=E.filter(x=>x.start>e.end&&['DISEASE','SYMPTOM'].includes(x.type));
      for(const x of after){const between=text.slice(e.end,x.start).toLowerCase();if(/\bfor\b/.test(between)&&!E.some(d=>d.type==='DRUG'&&d.start>e.end&&d.start<x.start&&!/\bfor\b/.test(text.slice(d.end,x.start).toLowerCase()))){rel(e.text,'treats',x.text);break;}}});
    // possible adverse drug event
    const hedge=/\b(may have|possibly|probably|likely|might|suspected)\b/.test(low);
    if(/\b(stopped|withheld|discontinued|switched)\b/.test(low)&&/\b(after|because|due to|contributed|caused)\b/.test(low)){
      const drugs=E.filter(e=>e.type==='DRUG'),effects=E.filter(e=>['SYMPTOM','DISEASE'].includes(e.type)&&!e.neg&&!/\bfor\s*$/.test(text.slice(s.start,e.start).toLowerCase()));
      if(drugs.length&&effects.length)rel(drugs[0].text,'possibly causes',effects[effects.length-1].text,hedge?'hedged wording (“may have”)':'drug stopped after the symptom');}
    const dev=low.match(/developed (?:an? )?([a-z ]+?) after (?:starting |taking )?([a-z]+)/);
    if(dev){const eff=E.find(e=>['SYMPTOM','DISEASE'].includes(e.type)&&dev[1].includes(e.text.toLowerCase()));const dr=E.find(e=>e.type==='DRUG'&&e.text.toLowerCase()===dev[2]);if(eff&&dr&&!rels.some(r=>r.si===si&&r.type==='possibly causes'&&r.b.toLowerCase()===eff.text.toLowerCase()))rel(dr.text,'possibly causes',eff.text,'symptom developed after starting the drug');}
    // test reveals
    E.forEach(e=>{if(e.type!=='TEST')return;const rest=text.slice(e.end,s.end);const m=rest.match(/^\s*(showed|shows|revealed|demonstrated)\s+([^.;]+)/i);if(m)rel(e.text,'reveals',m[2].trim());});
    // family history
    if(W.family.some(c=>(' '+low+' ').includes(' '+c+' ')))E.filter(e=>e.fam&&e.type==='DISEASE').forEach(e=>rel('family member','has history of',e.text));
  });return rels;}
function viewRel(){const text=$('wbText').value,{ents,sents}=analyse();const rels=extractRelations(text,ents,sents);
  $('wbOut').innerHTML=`<p class="why">Relations are extracted with simple rules: attributes that follow a drug are attached to it; “DRUG … for CONDITION” gives <i>treats</i>; a drug that is stopped or withheld after or because of a symptom gives a possible adverse effect; “TEST showed …” gives <i>reveals</i>. Compare the output with your own reading. Rules of this kind are precise for common phrasings but miss relations that are worded differently.</p>
  <div class="tw"><table class="t"><tr><th>Entity 1</th><th>Relation</th><th>Entity 2</th><th>Sentence</th></tr>${rels.map(r=>`<tr><td>${esc(r.a)}</td><td><b>${esc(r.type)}</b>${r.note?`<br><span class="muted">${esc(r.note)}</span>`:''}</td><td>${esc(r.b)}</td><td class="small">${esc(sents[r.si].text)}</td></tr>`).join('')||'<tr><td colspan="4">No relations found.</td></tr>'}</table></div>
  <p class="small">An extracted adverse-effect relation records what the note says. It is a signal for clinical review, not an assessment of causality.</p>`;}

/* ---------- 5. classification and sentiment ---------- */
const PHENO=[['Heart failure',['hf','hfref']],['Type 2 diabetes mellitus',['t2dm']],['Hypertension',['htn']],['Asthma',['asthma']],['Chronic kidney disease',['ckd']],['Pneumonia',['pna']],['Myocardial infarction',['mi']]];
function smoking(text){for(const [label,src] of W.smoking.slice().reverse()){const m=text.match(new RegExp(src,'i'));if(m)return [label,m[0]];}return ['unknown','no mention of smoking'];}
function scoreClause(clause,health){const S=W.sentiment;const words=clause.toLowerCase().match(/[a-z']+/g)||[];const used=new Array(words.length).fill(false);const parts=[];let total=0;
  if(health){Object.entries(S.healthPhrases).sort((a,b)=>b[0].split(' ').length-a[0].split(' ').length).forEach(([ph,v])=>{const p=ph.split(' ');
    for(let i=0;i+p.length<=words.length;i++){if(p.every((w,k)=>words[i+k]===w&&!used[i+k])){for(let k=0;k<p.length;k++)used[i+k]=true;total+=v;parts.push([ph,v]);}}});}
  words.forEach((w,i)=>{if(used[i])return;let v=S.general[w];if(v===undefined)return;
    if(S.intensifiers[words[i-1]])v*=S.intensifiers[words[i-1]];
    if(words.slice(Math.max(0,i-3),i).some(x=>S.negators.includes(x)))v=-v;
    if(v!==0){total+=v;parts.push([w,v]);}});
  return {total,parts};}
const polarity=v=>v>0.5?'positive':(v<-0.5?'negative':'neutral');
function sentimentHTML(txt){const clauses=txt.split(/,?\s*\b(?:but|however|although)\b\s*/i).map(c=>c.trim()).filter(Boolean);
  const row=(c,h)=>{const r=scoreClause(c,h);return `<td><span class="pol ${polarity(r.total)}">${polarity(r.total)}</span> <span class="muted">(${r.total.toFixed(1)})</span><br><span class="small">${r.parts.map(([w,v])=>`${esc(w)} ${v>0?'+':''}${v.toFixed(1)}`).join(', ')||'no scored words'}</span></td>`;};
  return `<div class="tw"><table class="t"><tr><th>Clause</th><th>General lexicon</th><th>Health-adjusted lexicon</th></tr>${clauses.map(c=>`<tr><td>${esc(c)}</td>${row(c,false)}${row(c,true)}</tr>`).join('')}</table></div>
  ${clauses.length>1?'<p class="why">The sentence was split at a contrast word (but, however, although), so each part can carry its own sentiment, as in aspect-based analysis.</p>':''}`;}
function viewCls(){const text=$('wbText').value,{ents}=analyse();
  const rows=PHENO.map(([name,keys])=>{const m=ents.filter(e=>keys.includes(e.key));const pos=m.filter(e=>!e.neg&&!e.fam);
    const lab=pos.length?'Positive':(m.some(e=>e.fam)?'Family history only':(m.some(e=>e.neg)?'Negated':'Not mentioned'));
    return m.length?`<tr><td>${name}</td><td><b>${lab}</b></td><td class="small">${m.map(e=>esc(e.text)+' ('+status(e).toLowerCase()+')').join('; ')}</td></tr>`:'';}).join('');
  const [sm,ev]=smoking(text);
  $('wbOut').innerHTML=`<h4>Document classification</h4><p class="why">A rule-based phenotype classifier labels the document positive for a condition when at least one mention is present and is neither negated nor about a family member.</p>
  <div class="tw"><table class="t"><tr><th>Phenotype</th><th>Label</th><th>Evidence</th></tr>${rows||'<tr><td colspan="3">No phenotype concepts found.</td></tr>'}
  <tr><td>Smoking status</td><td><b>${sm}</b></td><td class="small">${esc(ev)}</td></tr></table></div>
  <h4>Sentiment</h4><p class="why">Compare a general-purpose sentiment lexicon with one adjusted for health language. Edit the sentence or choose an example.</p>
  <textarea id="wbSentText" class="wb-input" rows="2">${esc(W.sentiment.samples[0])}</textarea>
  <div class="samples">${W.sentiment.samples.map((s,i)=>`<button class="btn small" data-ss="${i}">Example ${i+1}</button>`).join('')}</div><div id="wbSentOut"></div>`;
  const go=()=>{$('wbSentOut').innerHTML=sentimentHTML($('wbSentText').value);};
  $('wbSentText').addEventListener('input',go);
  $('wbOut').querySelectorAll('[data-ss]').forEach(b=>b.onclick=()=>{$('wbSentText').value=W.sentiment.samples[+b.dataset.ss];go();});go();}

/* ---------- shell ---------- */
const VIEWS={ner:viewNER,ann:viewAnnotate,norm:viewNorm,rel:viewRel,cls:viewCls};
function run(){if(!W)return;document.querySelectorAll('#wbTabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));VIEWS[tab]();}
function setTab(t){tab=t;run();}
function load(text){$('wbText').value=text;cache.text=null;run();}
function init(data){W=data;
  $('wbText').value=W.samples[0].text;
  $('wbSamples').innerHTML=W.samples.map((s,i)=>`<button class="btn small" data-sample="${i}">${esc(s.label)}</button>`).join('');
  $('wbSamples').querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>load(W.samples[+b.dataset.sample].text));
  let t=null;$('wbText').addEventListener('input',()=>{clearTimeout(t);t=setTimeout(run,250);});
  document.querySelectorAll('#wbTabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));}
window.Workbench={init,run,load,setTab};
})();
