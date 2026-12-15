/* =========================================================
   Hospital view — topics as rooms on a hospital floor plan.
   Landscape and portrait floor plans; drag to pan, pinch/scroll
   to zoom (zoom also sets the depth of explanation).
   ========================================================= */
(function(){
'use strict';
const NS='http://www.w3.org/2000/svg';
let app, svg, visible=false, layoutKey='', built='', vb=null, pan={x:0,y:0};

const LAYOUTS={
  land:{w:1000,h:600,
    rooms:{pre:[30,70,175,130],tok:[215,70,175,130],stem:[400,70,175,130],lem:[585,70,175,130],
           jargon:[30,345,175,130],abbr:[215,345,175,130],unstr:[400,345,175,130],hub:[585,345,175,130],
           ehr:[795,70,175,118],notes:[795,198,175,118],lit:[795,326,175,118],pgd:[795,454,175,118]},
    wings:[{x:30,y:30,t:'NLP LABORATORY',s:'Basics of NLP',c:'basics'},{x:30,y:305,t:'CLINICAL FLOOR',s:'Key challenges in healthcare text',c:'chal'},{x:795,y:30,t:'RECORDS & WARDS',s:'Types of healthcare data',c:'data'}],
    corridors:[[30,212,740,120],[772,70,16,502]],
    entrance:{x:672,y:500,up:true}},
  port:{w:600,h:965,
    rooms:{hub:[175,62,250,110],
           pre:[30,232,265,118],tok:[305,232,265,118],stem:[30,360,265,118],lem:[305,360,265,118],
           jargon:[30,545,175,128],abbr:[213,545,175,128],unstr:[396,545,174,128],
           ehr:[30,735,265,105],notes:[305,735,265,105],lit:[30,850,265,105],pgd:[305,850,265,105]},
    wings:[{x:30,y:200,t:'NLP LABORATORY',s:'Basics of NLP',c:'basics'},{x:30,y:513,t:'CLINICAL FLOOR',s:'Key challenges in healthcare text',c:'chal'},{x:30,y:703,t:'RECORDS & WARDS',s:'Types of healthcare data',c:'data'}],
    corridors:[[30,182,540,14],[30,490,540,14],[30,683,540,14]],
    entrance:{x:300,y:36,up:false}}
};
const THEME={
  light:{floor:'#fbfaf6',floorLine:'#d8d2c2',corr:'#eee8da',text:'#1d2433',muted:'#5b6475',route:'#1d2433',pin:'#1f4e79'},
  dark:{floor:'#111b31',floorLine:'#2a3754',corr:'#172544',text:'#e6eaf2',muted:'#a3adc2',route:'#ffffff',pin:'#e8b04a'}
};
function mix(hexA,hexB,t){const a=parseInt(hexA.slice(1),16),b=parseInt(hexB.slice(1),16);
  const c=[16,8,0].map(s=>Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t));return `rgb(${c[0]},${c[1]},${c[2]})`;}
function el(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e;}
function wrapText(str,maxChars){const out=[];let cur='';str.split(' ').forEach(w=>{const t=cur?cur+' '+w:w;if(t.length>maxChars&&cur){out.push(cur);cur=w;}else cur=t;});if(cur)out.push(cur);return out;}
function currentLayout(){const r=svg.getBoundingClientRect();if(r.width<600)return 'port';return r.width>=r.height*0.95?'land':'port';}
function fMin(){const r=svg.getBoundingClientRect();return r.width<600?0.4:0.56;}

function build(){
  const L=LAYOUTS[layoutKey], th=THEME[app.theme()], lv=app.levelOf(app.zoomTarget);
  built=[layoutKey,app.theme(),app.focusId,lv].join('|');
  svg.innerHTML='';
  const defs=el('defs',{},svg);
  const f=el('filter',{id:'sh',x:'-10%',y:'-10%',width:'120%',height:'130%'},defs);
  el('feDropShadow',{dx:0,dy:2,stdDeviation:3,'flood-color':'#000','flood-opacity':app.theme()==='dark'?0.45:0.12},f);
  el('rect',{x:10,y:10,width:L.w-20,height:L.h-20,rx:18,fill:th.floor,stroke:th.floorLine,'stroke-width':2},svg);
  L.corridors.forEach(([x,y,w,h])=>el('rect',{x,y,width:w,height:h,rx:6,fill:th.corr},svg));
  // wing labels
  L.wings.forEach(wg=>{const col=app.clusters[wg.c].color;
    const t=el('text',{x:wg.x,y:wg.y,'font-size':13,'font-weight':800,'letter-spacing':1.5,fill:col},svg);t.textContent=wg.t;
    const s=el('text',{x:wg.x,y:wg.y+16,'font-size':11.5,fill:th.muted},svg);s.textContent=wg.s;});
  // entrance
  const E=L.entrance;const et=el('text',{x:E.x,y:E.y,'text-anchor':'middle','font-size':12.5,'font-weight':700,fill:th.muted},svg);et.textContent=E.up?'▲ Main entrance':'Main entrance ▼';
  // learning-path route (dashed, under the rooms)
  const centers=app.topics.map(t=>{const r=L.rooms[t.id];return r?[r[0]+r[2]/2,r[1]+r[3]/2]:null;}).filter(Boolean);
  el('polyline',{points:centers.map(c=>c.join(',')).join(' '),fill:'none',stroke:th.route,'stroke-opacity':0.22,'stroke-width':2.5,'stroke-dasharray':'2 7','stroke-linecap':'round'},svg);
  // rooms
  const fs=layoutKey==='land'?15:15.5;
  app.topics.forEach(t=>{const r=L.rooms[t.id];if(!r)return;const [x,y,w,h]=r;
    const col=app.clusters[t.cluster].color, isF=t.id===app.focusId;
    const g=el('g',{class:'room','data-id':t.id,role:'button','aria-label':t.title,tabindex:0},svg);
    el('rect',{class:'body',x,y,width:w,height:h,rx:12,fill:mix(col,th.floor,app.theme()==='dark'?0.78:0.86),stroke:col,'stroke-width':isF?4:1.6,filter:isF?'url(#sh)':''},g);
    el('rect',{x,y,width:w,height:30,rx:12,fill:col,'fill-opacity':app.theme()==='dark'?0.35:0.22},g);
    el('rect',{x,y:y+18,width:w,height:12,fill:col,'fill-opacity':app.theme()==='dark'?0.35:0.22},g);
    const room=t.room||{name:t.title,icon:'',hint:''};
    const label=(room.icon?room.icon+' ':'')+room.name.toUpperCase();const avail=w-46;
    const rn=el('text',{x:x+10,y:y+20,'font-size':11.5,'font-weight':800,'letter-spacing':.6,fill:th.text},g);rn.textContent=label;
    if(label.length*8.4>avail){rn.setAttribute('textLength',avail);rn.setAttribute('lengthAdjust','spacingAndGlyphs');}
    // step badge
    el('circle',{cx:x+w-16,cy:y+15,r:11,fill:col},g);
    const bn=el('text',{x:x+w-16,y:y+19.5,'text-anchor':'middle','font-size':12,'font-weight':800,fill:'#fff'},g);bn.textContent=t.order;
    // topic title
    const maxC=Math.floor((w-20)/(fs*0.55));
    const lines=wrapText(t.title,maxC).slice(0,3);
    lines.forEach((ln,i)=>{const tt=el('text',{x:x+10,y:y+52+i*(fs+3),'font-size':fs,'font-weight':isF?800:700,fill:th.text},g);tt.textContent=ln;});
    // analogy hint (shown when zoomed in)
    if(lv>=1&&room.hint){const hl=wrapText(room.hint,Math.floor((w-20)/(11*0.52)));const top=y+52+lines.length*(fs+3)+4;
      hl.slice(0,Math.max(1,Math.floor((y+h-8-top)/13.5))).forEach((ln,i)=>{const ht=el('text',{x:x+10,y:top+i*13.5,'font-size':11,'font-style':'italic',fill:th.muted},g);ht.textContent=ln;});}
    if(isF){ // "you are here" pin
      const px=x+w/2,py=y-4;
      el('circle',{cx:px,cy:py-16,r:15,fill:th.pin,'fill-opacity':0.18},svg);
      el('path',{d:`M${px} ${py} C ${px-9} ${py-11} ${px-9} ${py-15} ${px-9} ${py-18} A 9 9 0 1 1 ${px+9} ${py-18} C ${px+9} ${py-15} ${px+9} ${py-11} ${px} ${py} Z`,fill:th.pin},svg);
      el('circle',{cx:px,cy:py-18,r:3.5,fill:'#fff'},svg);}
  });
}
function targetBox(){
  const L=LAYOUTS[layoutKey], z=app.zoomTarget;
  const fm=fMin();const f=z<0.9?Math.min(1.08,1+(0.9-z)*0.4):1-(1-fm)*Math.min(1,(z-0.9)/1.2);
  const w=L.w*f,h=L.h*f;
  const t=Math.max(0,Math.min(1,(1-f)/(1-fm)));
  const r=L.rooms[app.focusId];let cx=L.w/2,cy=L.h/2;
  if(r){cx=cx+(r[0]+r[2]/2-cx)*t;cy=cy+(r[1]+r[3]/2-cy)*t;}
  cx+=pan.x;cy+=pan.y;
  return [cx-w/2,cy-h/2,w,h];
}
function frame(){
  if(!visible)return;
  const lk=currentLayout();if(lk!==layoutKey){layoutKey=lk;vb=null;pan={x:0,y:0};}
  const key=[layoutKey,app.theme(),app.focusId,app.levelOf(app.zoomTarget)].join('|');
  if(key!==built)build();
  const tb=targetBox();
  if(!vb)vb=tb.slice();else for(let i=0;i<4;i++)vb[i]+=(tb[i]-vb[i])*0.15;
  svg.setAttribute('viewBox',vb.map(v=>v.toFixed(2)).join(' '));
}

/* ---------- interaction ---------- */
let pointers=new Map(),pinchStart=null,dragging=false,last=null,downPos=null;
function bind(){
  svg.addEventListener('pointerdown',e=>{svg.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});app.hideHint();
    if(pointers.size===2){const [a,b]=[...pointers.values()];pinchStart={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:app.zoomTarget};dragging=false;return;}
    dragging=true;last={x:e.clientX,y:e.clientY};downPos={...last};});
  svg.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2&&pinchStart){const [a,b]=[...pointers.values()];app.setZoom(pinchStart.z*Math.hypot(a.x-b.x,a.y-b.y)/pinchStart.d);return;}
    if(!dragging)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};
    if(downPos&&Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y)>6)svg.classList.add('dragging');
    const rc=svg.getBoundingClientRect();const s=Math.max(vb[2]/rc.width,vb[3]/rc.height);
    const L=LAYOUTS[layoutKey];pan.x=Math.max(-L.w/2,Math.min(L.w/2,pan.x-dx*s));pan.y=Math.max(-L.h/2,Math.min(L.h/2,pan.y-dy*s));});
  const end=e=>{const tol=e.pointerType==='touch'?10:6;const wasTap=dragging&&downPos&&Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y)<tol;
    pointers.delete(e.pointerId);if(pointers.size<2)pinchStart=null;
    if(pointers.size===1){last={...[...pointers.values()][0]};downPos=null;dragging=true;return;}
    dragging=false;svg.classList.remove('dragging');
    if(wasTap){const hit=document.elementsFromPoint(e.clientX,e.clientY).map(n=>n.closest&&n.closest('.room')).find(Boolean);if(hit)app.goTo(hit.dataset.id);}};
  svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
  svg.addEventListener('wheel',e=>{e.preventDefault();app.setZoom(app.zoomTarget*Math.exp(-e.deltaY*0.0012));},{passive:false});
  svg.addEventListener('keydown',e=>{if(e.key==='Enter'){const r=e.target.closest&&e.target.closest('.room');if(r)app.goTo(r.dataset.id);}});
}

window.HospitalView={
  init(a){app=a;svg=document.getElementById('hospital');svg.setAttribute('preserveAspectRatio','xMidYMid meet');bind();},
  show(){visible=true;svg.removeAttribute('hidden');layoutKey='';built='';},
  hide(){visible=false;svg.setAttribute('hidden','');},
  frame,
  goTo(){pan={x:0,y:0};},
  reset(){pan={x:0,y:0};}
};
})();
