/* =========================================================
   Globe view — a rotatable 3D globe of topics (canvas 2D).
   The topic facing the viewer is the one explained.
   ========================================================= */
(function(){
'use strict';
const D2R=Math.PI/180;
const fromLatLon=(lat,lon)=>{const a=lat*D2R,b=lon*D2R;return [Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)];};
function mul(A,B){const C=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i][j]=A[i][0]*B[0][j]+A[i][1]*B[1][j]+A[i][2]*B[2][j];return C;}
const apply=(M,v)=>[M[0][0]*v[0]+M[0][1]*v[1]+M[0][2]*v[2],M[1][0]*v[0]+M[1][1]*v[1]+M[1][2]*v[2],M[2][0]*v[0]+M[2][1]*v[1]+M[2][2]*v[2]];
function axisAngle([x,y,z],ang){const c=Math.cos(ang),s=Math.sin(ang),t=1-c;
  return [[t*x*x+c,t*x*y-s*z,t*x*z+s*y],[t*x*y+s*z,t*y*y+c,t*y*z-s*x],[t*x*z-s*y,t*y*z+s*x,t*z*z+c]];}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
function orthonormalize(M){const x=norm(M[0]);let y=M[1];const d=x[0]*y[0]+x[1]*y[1]+x[2]*y[2];y=norm([y[0]-d*x[0],y[1]-d*x[1],y[2]-d*x[2]]);return [x,y,cross(x,y)];}
function slerp(a,b,t){const d=Math.min(1,Math.max(-1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2]));const w=Math.acos(d);if(w<1e-5)return a;const s=Math.sin(w);
  const k1=Math.sin((1-t)*w)/s,k2=Math.sin(t*w)/s;return [a[0]*k1+b[0]*k2,a[1]*k1+b[1]*k2,a[2]*k1+b[2]*k2];}
const hexA=(hex,a)=>{const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`;};

const PAL={
  light:{sph:['rgba(255,255,255,0.95)','rgba(214,226,242,0.92)','rgba(160,184,218,0.95)'],rim:'rgba(50,80,130,0.45)',gridB:'rgba(40,70,120,0.07)',gridF:'rgba(40,70,120,0.26)',eqB:'rgba(190,130,20,0.12)',eqF:'rgba(190,130,20,0.6)',
    pill:'rgba(255,255,255,0.94)',pillLine:'rgba(30,50,90,0.15)',text:'#1d2433',caption:'#33415c',pole:'#33415c',ret:'rgba(30,50,90,0.25)',ring:'#1d2433',nodeLine:'rgba(255,255,255,0.95)'},
  dark:{sph:['rgba(64,110,170,0.55)','rgba(25,45,85,0.55)','rgba(10,18,36,0.9)'],rim:'rgba(140,180,230,0.35)',gridB:'rgba(150,180,230,0.07)',gridF:'rgba(170,200,245,0.28)',eqB:'rgba(255,210,120,0.12)',eqF:'rgba(255,210,120,0.45)',
    pill:'rgba(10,18,36,0.75)',pillLine:'rgba(255,255,255,0.08)',text:'#ffffff',caption:'#d2deef',pole:'#ffffff',ret:'rgba(255,255,255,0.2)',ring:'#ffffff',nodeLine:'rgba(255,255,255,0.7)'}
};

let app, canvas, ctx, W=0, H=0, DPR=1, R, projected=[];
let vel={x:0,y:0}, spin=false, flyTo=null, flyFlipped=false, queued=[], visible=true;
const initialR=mul(axisAngle([1,0,0],-12*D2R),axisAngle([0,1,0],10*D2R));

function resize(){DPR=Math.min(2,window.devicePixelRatio||1);const r=canvas.getBoundingClientRect();W=r.width;H=r.height;canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);}
const CAM=4.2;
function proj(v,r,cx,cy){const s=apply(R,v);const k=CAM/(CAM-s[2]);return {x:cx+s[0]*r*k,y:cy-s[1]*r*k,z:s[2],k};}
function roundRect(x,y,w,h,rr){ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w,y,x+w,y+h,rr);ctx.arcTo(x+w,y+h,x,y+h,rr);ctx.arcTo(x,y+h,x,y,rr);ctx.arcTo(x,y,x+w,y,rr);ctx.closePath();}
function wrap(text,maxW){const out=[];let cur='';text.split(' ').forEach(w=>{const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>maxW&&cur){out.push(cur);cur=w;}else cur=t;});if(cur)out.push(cur);
  if(out.length>3){out.length=3;out[2]=out[2].replace(/\W*\w*$/,'')+'…';}return out;}

function draw(){
  if(!W||!H)return;
  const P=PAL[app.theme()];
  const small=Math.min(W,H)<520, ui=Math.max(0.78,Math.min(1,Math.min(W,H)/620));
  const zoom=app.zoom;
  const cx=W/2, cy=H/2+(small?14:4);
  const r=Math.min(W,H)*(small?0.34:0.32)*(0.55+0.45*zoom);
  ctx.clearRect(0,0,W,H);
  const g=ctx.createRadialGradient(cx-r*0.35,cy-r*0.4,r*0.1,cx,cy,r*1.05);
  g.addColorStop(0,P.sph[0]);g.addColorStop(0.6,P.sph[1]);g.addColorStop(1,P.sph[2]);
  ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=P.rim;ctx.lineWidth=1.2;ctx.stroke();

  const back=new Path2D(),front=new Path2D(),eqF=new Path2D(),eqB=new Path2D();
  const line=(pts,isEq)=>{for(let i=0;i<pts.length-1;i++){const a=proj(pts[i],r,cx,cy),b=proj(pts[i+1],r,cx,cy);const Pp=(a.z+b.z)/2>0?(isEq?eqF:front):(isEq?eqB:back);Pp.moveTo(a.x,a.y);Pp.lineTo(b.x,b.y);}};
  for(let lat=-60;lat<=60;lat+=30){const pts=[];for(let lon=0;lon<=360;lon+=6)pts.push(fromLatLon(lat,lon));line(pts,lat===0);}
  for(let lon=0;lon<360;lon+=30){const pts=[];for(let lat=-90;lat<=90;lat+=6)pts.push(fromLatLon(lat,lon));line(pts,false);}
  ctx.lineWidth=1;ctx.strokeStyle=P.gridB;ctx.stroke(back);ctx.strokeStyle=P.eqB;ctx.stroke(eqB);
  ctx.strokeStyle=P.gridF;ctx.stroke(front);ctx.lineWidth=1.6;ctx.strokeStyle=P.eqF;ctx.stroke(eqF);

  [['N',[0,1,0]],['S',[0,-1,0]]].forEach(([lab,v])=>{const p=proj(v,r*1.07,cx,cy);if(p.z>-0.15){ctx.globalAlpha=0.45+0.5*Math.max(0,p.z);ctx.fillStyle=P.pole;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(lab,p.x,p.y);ctx.globalAlpha=1;}});

  const topics=app.topics, hub=topics.find(t=>t.cluster==='core')||topics[0];
  // learning-path route (thin dotted line in path order)
  for(let k=0;k<topics.length-1;k++){const A=topics[k],B=topics[k+1];
    for(let i=0;i<16;i++){const a=slerp(A.v,B.v,i/16),b=slerp(A.v,B.v,(i+1)/16);const pa=proj(a,r*1.01,cx,cy),pb=proj(b,r*1.01,cx,cy);if((pa.z+pb.z)/2<0)continue;
      ctx.strokeStyle=hexA(app.theme()==='dark'?'#ffffff':'#1d2433',0.08+0.18*((pa.z+pb.z)/2));ctx.lineWidth=1;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(pa.x,pa.y);ctx.lineTo(pb.x,pb.y);ctx.stroke();}}
  ctx.setLineDash([]);
  // arcs hub → topics
  topics.forEach(t=>{if(t===hub)return;const col=(app.clusters[t.cluster]||{}).color||'#888888';
    for(let i=0;i<24;i++){const a=slerp(hub.v,t.v,i/24),b=slerp(hub.v,t.v,(i+1)/24);const lift=1+0.06*Math.sin(Math.PI*(i+0.5)/24);
      const pa=proj(a,r*lift,cx,cy),pb=proj(b,r*lift,cx,cy),z=(pa.z+pb.z)/2;
      ctx.strokeStyle=hexA(col,z>0?0.25+0.4*z:0.06);ctx.lineWidth=z>0?1.7:1;ctx.beginPath();ctx.moveTo(pa.x,pa.y);ctx.lineTo(pb.x,pb.y);ctx.stroke();}});

  projected=topics.map(t=>({t,p:proj(t.v,r,cx,cy)})).sort((a,b)=>a.p.z-b.p.z);
  const lv=app.levelOf(zoom);
  projected.forEach(({t,p})=>{
    const col=(app.clusters[t.cluster]||{}).color||'#888888', isFront=p.z>0, isF=t.id===app.focusId;
    const rad=(t.cluster==='core'?10:8)*(0.75+0.35*zoom)*(0.65+0.35*Math.max(0,p.z))*p.k*ui;
    if(isF){ctx.beginPath();ctx.arc(p.x,p.y,rad+8,0,Math.PI*2);ctx.strokeStyle=P.ring;ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(p.x,p.y,rad+14,0,Math.PI*2);ctx.strokeStyle=hexA(col,0.45);ctx.lineWidth=4;ctx.stroke();}
    ctx.beginPath();ctx.arc(p.x,p.y,rad,0,Math.PI*2);ctx.fillStyle=hexA(col,isFront?0.95:0.25);ctx.fill();
    if(isFront){ctx.lineWidth=1.5;ctx.strokeStyle=P.nodeLine;ctx.stroke();
      // path step number inside the node
      if(rad>7){ctx.fillStyle='#ffffff';ctx.font=`700 ${Math.round(rad*1.05)}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(app.badge(t),p.x,p.y+0.5);}}
    const labelCut=small?0.15:-0.05;
    if(p.z>labelCut||isF){
      const alpha=Math.min(1,0.3+Math.max(0,p.z)*1.1);
      const fs=Math.round((isF?15:12.5)*(0.85+0.18*zoom)*ui);
      ctx.font=`${isF?'700':'600'} ${fs}px system-ui,-apple-system,"Segoe UI",sans-serif`;
      const lbl=app.label(t);const tw=ctx.measureText(lbl).width, ly=p.y-rad-12;
      const lx=Math.max(tw/2+8,Math.min(W-tw/2-8,p.x));
      ctx.globalAlpha=alpha;ctx.fillStyle=P.pill;roundRect(lx-tw/2-7,ly-fs/2-5,tw+14,fs+10,7);ctx.fill();ctx.strokeStyle=P.pillLine;ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle=P.text;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(lbl,lx,ly);
      if(lv===0&&(small?isF:p.z>0.55)){
        ctx.font=`${Math.round(12*ui)}px system-ui,sans-serif`;const maxW=Math.min(230,W*0.6);
        wrap(t.one,maxW).forEach((ln,i)=>{const cxl=Math.max(maxW/2+6,Math.min(W-maxW/2-6,p.x));ctx.fillStyle=P.caption;ctx.fillText(ln,cxl,p.y+rad+14+i*15);});
      }
      ctx.globalAlpha=1;
    }
  });
  ctx.strokeStyle=P.ret;ctx.lineWidth=1;ctx.setLineDash([4,5]);ctx.beginPath();ctx.arc(cx,cy,30*ui,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
}

const rotateScreen=(axis,ang)=>{R=orthonormalize(mul(axisAngle(axis,ang),R));};
function frame(){
  if(!visible)return;
  if(queued.length){const q=queued[0];const st=Math.sign(q.remaining)*Math.min(Math.abs(q.remaining),0.07);rotateScreen(q.axis,st);q.remaining-=st;if(Math.abs(q.remaining)<1e-4)queued.shift();}
  if(flyTo){ // rotate towards a target orientation: chosen topic at the front, north kept up (or down, if flipped)
    const v=app.T[flyTo].v, N=[0,1,0], d=N[0]*v[0]+N[1]*v[1]+N[2]*v[2];
    let y=norm([N[0]-d*v[0],N[1]-d*v[1],N[2]-d*v[2]]);if(flyFlipped)y=y.map(c=>-c);
    const x=cross(y,v), Tm=[x,y,v];
    const Rt=[[R[0][0],R[1][0],R[2][0]],[R[0][1],R[1][1],R[2][1]],[R[0][2],R[1][2],R[2][2]]];
    const D=mul(Tm,Rt);const tr=D[0][0]+D[1][1]+D[2][2];const ang=Math.acos(Math.max(-1,Math.min(1,(tr-1)/2)));
    if(ang<0.002){R=Tm;flyTo=null;}
    else{let ax=[D[2][1]-D[1][2],D[0][2]-D[2][0],D[1][0]-D[0][1]];
      if(Math.hypot(...ax)<1e-6)ax=[Math.sqrt(Math.max(0,(D[0][0]+1)/2)),Math.sqrt(Math.max(0,(D[1][1]+1)/2)),Math.sqrt(Math.max(0,(D[2][2]+1)/2))];
      rotateScreen(norm(ax),Math.min(ang,Math.max(0.012,ang*0.12)));}}
  if(!dragging&&(Math.abs(vel.x)>1e-4||Math.abs(vel.y)>1e-4)){rotateScreen([0,1,0],vel.x);rotateScreen([1,0,0],vel.y);vel.x*=0.93;vel.y*=0.93;}
  if(spin&&!dragging)rotateScreen([0,1,0],0.004);
  // when not flying to a chosen topic, the front-most topic becomes the focus
  if(!flyTo){let best=null,bz=-2;app.topics.forEach(t=>{const z=apply(R,t.v)[2];if(z>bz){bz=z;best=t.id;}});if(best!==app.focusId)app.setFocus(best,'globe');}
  const up=apply(R,[0,1,0])[1];document.getElementById('orientTxt').textContent=up<-0.35?'Upside down':(up<0.35?'Sideways':'Upright');
  draw();
}

/* ---------- interaction ---------- */
let dragging=false,last=null,downPos=null,pointers=new Map(),pinchStart=null;
function bind(){
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});app.hideHint();
    if(pointers.size===2){const [a,b]=[...pointers.values()];pinchStart={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:app.zoomTarget};dragging=false;return;}
    dragging=true;flyTo=null;last={x:e.clientX,y:e.clientY};downPos={...last};vel={x:0,y:0};canvas.classList.add('dragging');});
  canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2&&pinchStart){const [a,b]=[...pointers.values()];app.setZoom(pinchStart.z*Math.hypot(a.x-b.x,a.y-b.y)/pinchStart.d);return;}
    if(!dragging)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};
    const k=0.006/app.zoom;rotateScreen([0,1,0],dx*k);rotateScreen([1,0,0],dy*k);vel={x:dx*k,y:dy*k};});
  const end=e=>{const tol=e.pointerType==='touch'?10:6;const wasTap=dragging&&downPos&&Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y)<tol;
    pointers.delete(e.pointerId);if(pointers.size<2)pinchStart=null;
    if(pointers.size===1){last={...[...pointers.values()][0]};downPos=null;dragging=true;return;}
    dragging=false;canvas.classList.remove('dragging');
    if(wasTap){vel={x:0,y:0};const rect=canvas.getBoundingClientRect();const mx=e.clientX-rect.left,my=e.clientY-rect.top;
      let hit=null,hd=e.pointerType==='touch'?36:26;projected.forEach(({t,p})=>{if(p.z<0)return;const d=Math.hypot(p.x-mx,p.y-my);if(d<hd){hd=d;hit=t.id;}});if(hit)app.goTo(hit);}};
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
  canvas.addEventListener('wheel',e=>{e.preventDefault();app.setZoom(app.zoomTarget*Math.exp(-e.deltaY*0.0012));},{passive:false});
}

const STEP=30*D2R;
window.GlobeView={
  init(a){app=a;canvas=document.getElementById('globe');ctx=canvas.getContext('2d');R=initialR.map(r=>r.slice());
    app.topics.forEach(t=>t.v=fromLatLon(t.lat,t.lon));new ResizeObserver(resize).observe(canvas);resize();bind();},
  show(){visible=true;canvas.removeAttribute('hidden');resize();},
  hide(){visible=false;canvas.setAttribute('hidden','');},
  frame,
  goTo(id){queued=[];vel={x:0,y:0};flyFlipped=apply(R,[0,1,0])[1]<-0.2;flyTo=id;},
  rotate(kind){flyTo=null;vel={x:0,y:0};const m={up:[[1,0,0],-STEP],down:[[1,0,0],STEP],left:[[0,1,0],-STEP],right:[[0,1,0],STEP],flip:[[0,0,1],Math.PI]}[kind];if(m)queued.push({axis:m[0],remaining:m[1]});},
  toggleSpin(){spin=!spin;return spin;},
  reset(){queued=[];flyTo=null;vel={x:0,y:0};R=initialR.map(r=>r.slice());}
};
})();
