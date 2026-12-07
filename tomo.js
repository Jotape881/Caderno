"use strict";
/* ===== Tomografia: volume simulado dos maxilares, leitor DICOM e visualizador ===== */
/* Volume: Int16Array em unidades parecidas com Hounsfield. x = direita->esquerda do paciente, y = anterior->posterior, z = inferior->superior. */
const TC={cache:{},casos:{}};
function tcRng(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
/* spline Catmull-Rom 2D */
function tcSpline(pts,n){const out=[];
  for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
    for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;
      out.push([0,1].map(c=>0.5*((2*p1[c])+(-p0[c]+p2[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t2+(-p0[c]+3*p1[c]-3*p2[c]+p3[c])*t3)));}}
  out.push(pts[pts.length-1].slice());return out;}
/* curva da arcada inferior (centro do corpo da mandíbula), de um ângulo ao outro, com comprimento de arco acumulado */
function tcArcada(){
  const half=[[0,-6],[13,-1],[20,7],[25,17],[28.5,28],[31.5,39],[34.5,50],[38.5,60],[41,66]];
  const pts=half.slice().reverse().map(p=>[-p[0],p[1]]).concat(half.slice(1));
  const c=tcSpline(pts,10);const L=[0];for(let i=1;i<c.length;i++)L.push(L[i-1]+Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]));
  const mid=L[Math.floor(c.length/2)];return {c,L,mid};}
/* ponto da arcada a uma distância s (mm) da linha média; lado -1 = direita do paciente, +1 = esquerda */
function tcArcPt(A,s,lado){const alvo=A.mid+lado*s;let i=1;while(i<A.L.length-1&&A.L[i]<alvo)i++;
  const t=(alvo-A.L[i-1])/((A.L[i]-A.L[i-1])||1);const p=[A.c[i-1][0]+(A.c[i][0]-A.c[i-1][0])*t,A.c[i-1][1]+(A.c[i][1]-A.c[i-1][1])*t];
  let tx=A.c[i][0]-A.c[i-1][0],ty=A.c[i][1]-A.c[i-1][1];const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;if(lado<0){tx=-tx;ty=-ty;}
  /* normal para fora (vestibular) */
  let nx=ty,ny=-tx;if(nx*p[0]+ny*(p[1]-25)<0){nx=-nx;ny=-ny;}
  return {x:p[0],y:p[1],tx,ty,nx,ny};}
function tcNovoVol(nx,ny,nz,h,x0,y0,z0){const N=nx*ny*nz;return {nx,ny,nz,h:[h,h,h],o:[x0,y0,z0],v:new Int16Array(N).fill(-1000),nome:"",fonte:"sim"};}


/* ---------- exames simulados pré-calculados (data/tc): anatomia esculpida em alta resolução ---------- */
TC.dir="data/tc/";TC.vols={};TC.ordem=[];
async function tcDescomp(buf){const b=new Uint8Array(buf);if(b.length<2||b[0]!==0x1f||b[1]!==0x8b)return buf;
  if(typeof DecompressionStream==="undefined")throw new Error("Este navegador não descompacta arquivos.");
  return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();}
/* os exames vêm como texto base64 de um arquivo gzip */
function tcB64(t){t=t.replace(/\s+/g,"");const s=atob(t),n=s.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=s.charCodeAt(i);return u.buffer;}
async function tcBaixarGz(arq){
  const r=await fetch(TC.dir+arq);if(!r.ok)throw new Error("Não consegui baixar "+arq+".");
  return new Uint8Array(await tcDescomp(tcB64(await r.text())));}
async function tcMeta(){if(!TC.meta){const r=await fetch(TC.dir+"meta.json");if(!r.ok)throw new Error("Sem metadados do exame.");TC.meta=await r.json();}return TC.meta;}
function tcBase(){if(!TC.base)TC.base=tcBaixarGz("base.txt").catch(e=>{TC.base=null;throw e;});return TC.base;}
async function tcCaso(caso){
  if(TC.vols[caso])return TC.vols[caso];
  const M=await tcMeta();const [nx,ny,nz]=M.n;const C=M.casos[caso]||{};
  const [base,bloco]=await Promise.all([tcBase(),C.arq?tcBaixarGz(C.arq):Promise.resolve(null)]);
  if(base.length!==nx*ny*nz)throw new Error("Exame incompleto.");
  const V={nx,ny,nz,h:[M.h,M.h,M.h],o:M.o.slice(),v:new Int16Array(nx*ny*nz),nome:(TC_CASOS[caso]||{}).nome||caso,caso,fonte:"sim"};
  const v=V.v,ka=M.escala[0],kb=M.escala[1];
  /* ruído do aparelho (determinístico, perto de gaussiano) */
  let s=(2166136261^caso.length*16777619)>>>0||7;
  for(let q=0;q<v.length;q++){s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;
    const n=((s&1023)+((s>>>10)&1023)+((s>>>20)&1023)-1534.5)*0.066;v[q]=base[q]*ka+kb+n;}
  if(bloco){const [i0,j0,k0,ni,nj,nk]=C.caixa;let p=0;
    for(let k=0;k<nk;k++)for(let j=0;j<nj;j++){const b=i0+nx*((j0+j)+ny*(k0+k));for(let i=0;i<ni;i++,p++){s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;
      const n=((s&1023)+((s>>>10)&1023)+((s>>>20)&1023)-1534.5)*0.066;v[b+i]=bloco[p]*ka+kb+n;}}}
  V.arcada={c:M.arcada};V.canais=C.canais||M.canais;V.alvo=C.alvo||null;V.trz=M.trz;
  TC.vols[caso]=V;TC.ordem=TC.ordem.filter(x=>x!==caso);TC.ordem.push(caso);
  while(TC.ordem.length>2){delete TC.vols[TC.ordem.shift()];}
  return V;}

/* ---------- gerador antigo (reserva, se o navegador não conseguir abrir os arquivos) ---------- */
const TC_CASOS={
  normal:{nome:"Exame normal",desc:"Dentes completos, canal mandibular, seios e fossas nasais sem alterações."},
  "terceiro-molar":{nome:"Terceiro molar incluso",desc:"Terceiro molar inferior direito mesioangular, com as raízes encostadas no canal mandibular."},
  cisto:{nome:"Cisto na mandíbula",desc:"Lesão hipodensa unilocular, bem delimitada, no ápice do primeiro molar inferior esquerdo."},
  implante:{nome:"Implante",desc:"Implante na região do primeiro molar inferior esquerdo, com artefato de metal."},
  seio:{nome:"Sinusite odontogênica",desc:"Seio maxilar esquerdo com espessamento da mucosa e nível líquido, ligado a lesão no ápice do primeiro molar superior."},
  fratura:{nome:"Fratura da mandíbula",desc:"Traço de fratura na parassínfise direita."}
};
function tcGerar(caso){
  if(TC.cache[caso])return TC.cache[caso];
  const h=0.75,X0=-48,Y0=-22,Z0=-8,nx=128,ny=128,nz=134;
  const V=tcNovoVol(nx,ny,nz,h,X0,Y0,Z0);V.nome=TC_CASOS[caso].nome;V.caso=caso;
  const N=nx*ny*nz,v=V.v;
  const dep=new Float32Array(N).fill(-9);/* profundidade dentro do osso, em mm */
  const id=(i,j,k)=>i+nx*(j+ny*k);
  const I=x=>Math.round((x-X0)/h),J=y=>Math.round((y-Y0)/h),K=z=>Math.round((z-Z0)/h);
  const clampI=(a,n)=>a<0?0:a>=n?n-1:a;
  const A=tcArcada();V.arcada=A;
  /* 1. partes moles */
  for(let k=0;k<nz;k++){const z=Z0+k*h;if(z<-5)continue;const shrink=z<8?1-(8-z)*0.025:1;
    for(let j=0;j<ny;j++){const y=Y0+j*h;for(let i=0;i<nx;i++){const x=X0+i*h;
      const e=(x/(50*shrink))**2+((y-36)/(56*shrink))**2;if(e<1)v[id(i,j,k)]=40;
      if(((x/9)**2+((y-71)/5.5)**2)<1&&z>-3)v[id(i,j,k)]=-1000;}}}
  /* 2. corpo da mandíbula: varre a curva e grava a profundidade */
  const stampTubo=(P,tx,ty,zc,a,b,slab)=>{
    const i0=clampI(I(P.x-a-1.5),nx),i1=clampI(I(P.x+a+1.5),nx),j0=clampI(J(P.y-a-1.5),ny),j1=clampI(J(P.y+a+1.5),ny),k0=clampI(K(zc-b-1),nz),k1=clampI(K(zc+b+1),nz);
    for(let k=k0;k<=k1;k++){const dz=Z0+k*h-zc;for(let j=j0;j<=j1;j++){const dy=Y0+j*h-P.y;for(let i=i0;i<=i1;i++){const dx=X0+i*h-P.x;
      const w=dx*tx+dy*ty;if(w>slab||w<-slab)continue;const u=dx*(-ty)+dy*tx;
      const d=Math.sqrt((u/a)**2+(dz/b)**2);const dd=(1-d)*Math.min(a,b);const q=id(i,j,k);if(dd>dep[q])dep[q]=dd;}}}};
  const smax=A.L[A.L.length-1]-A.mid;
  for(const lado of [-1,1])for(let s=0;s<=smax;s+=0.3){const P=tcArcPt(A,s,lado);
    const a=s<12?7.6-s*0.06:s>58?6.4-(s-58)*0.08:6.6,b=s<12?16:14,zc=s<12?15:14;stampTubo(P,P.tx,P.ty,zc,a,b,0.5);}
  /* 3. ramos (placas) com processo coronoide e côndilo */
  const ramo=[[-14,20],[-12,40],[-8,64],[-3,60],[3,53],[9,57],[12,66],[18,66],[20,58],[19,32],[13,8],[4,0],[-10,2]];
  const ptIn=(px,pz,poly)=>{let c=false;for(let a=0,b=poly.length-1;a<poly.length;b=a++){const [xa,za]=poly[a],[xb,zb]=poly[b];if(((za>pz)!==(zb>pz))&&(px<(xb-xa)*(pz-za)/(zb-za)+xa))c=!c;}return c;};
  const dSeg=(px,pz,poly)=>{let m=1e9;for(let a=0,b=poly.length-1;a<poly.length;b=a++){const [xa,za]=poly[b],[xb,zb]=poly[a];const ex=xb-xa,ez=zb-za;let t=((px-xa)*ex+(pz-za)*ez)/(ex*ex+ez*ez);t=t<0?0:t>1?1:t;const d=Math.hypot(px-xa-ex*t,pz-za-ez*t);if(d<m)m=d;}return m;};
  V.ramos=[];
  for(const lado of [-1,1]){const phi=0.16;const O=[lado*38.5,58];const e1=[lado*Math.sin(phi),Math.cos(phi)],nrm=[Math.cos(phi)*lado,-Math.sin(phi)];
    V.ramos.push({O,e1,nrm});
    for(let k=0;k<nz;k++){const z=Z0+k*h;if(z<-2||z>76)continue;for(let j=0;j<ny;j++){const y=Y0+j*h;for(let i=0;i<nx;i++){const x=X0+i*h;
      const dx=x-O[0],dy=y-O[1];const w=dx*nrm[0]+dy*nrm[1];const th=3.4;if(w>th||w<-th)continue;const r=dx*e1[0]+dy*e1[1];
      if(r<-16||r>22)continue;if(!ptIn(r,z,ramo))continue;const de=dSeg(r,z,ramo);const dd=Math.min(th-Math.abs(w),de);const q=id(i,j,k);if(dd>dep[q])dep[q]=dd;}}}
    /* côndilo */
    const cx=O[0]+e1[0]*15+nrm[0]*-1,cy=O[1]+e1[1]*15+nrm[1]*-1,cz=68;
    for(let k=K(cz-7);k<=K(cz+7);k++)for(let j=J(cy-8);j<=J(cy+8);j++)for(let i=I(cx-11);i<=I(cx+11);i++){if(i<0||j<0||k<0||i>=nx||j>=ny||k>=nz)continue;
      const x=X0+i*h-cx,y=Y0+j*h-cy,z=Z0+k*h-cz;const d=Math.sqrt((x/10)**2+(y/4.6)**2+(z/5.5)**2);const dd=(1-d)*4.6;const q=id(i,j,k);if(dd>dep[q])dep[q]=dd;}
  }
  /* 4. maxila: processo alveolar, palato e corpo */
  for(const lado of [-1,1])for(let s=0;s<=46;s+=0.3){const P=tcArcPt(A,s,lado);const Q={x:P.x+P.nx*1.2,y:P.y+P.ny*1.2};stampTubo(Q,P.tx,P.ty,52,6.6,8,0.5);}
  for(let k=K(54);k<=K(90);k++){const z=Z0+k*h;for(let j=0;j<ny;j++){const y=Y0+j*h;for(let i=0;i<nx;i++){const x=X0+i*h;
    const e=Math.sqrt((x/35)**2+((y-26)/32)**2+((z-72)/17)**2);if(e<1){const dd=(1-e)*12;const q=id(i,j,k);if(dd>dep[q])dep[q]=dd;}}}}
  /* 5. classifica o osso: cortical perto da superfície, medular por dentro */
  const rnd=tcRng(caso.length*7919+13);
  for(let q=0;q<N;q++){const d=dep[q];if(d>0)v[q]=d<1.5?1350+((rnd()*120)|0):430+((rnd()*160)|0);}
  /* 6. cavidades da maxila: seios, fossas nasais, canal incisivo */
  const elip=(cx,cy,cz,rx,ry,rz,fn)=>{for(let k=clampI(K(cz-rz-1),nz);k<=clampI(K(cz+rz+1),nz);k++)for(let j=clampI(J(cy-ry-1),ny);j<=clampI(J(cy+ry+1),ny);j++)for(let i=clampI(I(cx-rx-1),nx);i<=clampI(I(cx+rx+1),nx);i++){
    const x=X0+i*h-cx,y=Y0+j*h-cy,z=Z0+k*h-cz;const e=Math.sqrt((x/rx)**2+(y/ry)**2+(z/rz)**2);fn(id(i,j,k),e,x,y,z);}};
  for(const lado of [-1,1])elip(lado*21,30,72,11,15,11,(q,e,x,y,z)=>{if(e<1){v[q]=e>0.9?60:-1000;}else if(e<1.1&&dep[q]>0)v[q]=1250;});
  for(let k=K(60);k<=K(85);k++){const z=Z0+k*h;for(let j=J(-4);j<=J(56);j++){const y=Y0+j*h;for(let i=I(-10);i<=I(10);i++){const x=X0+i*h;const q=id(i,j,k);
    if(Math.abs(x)<0.9)v[q]=900;else{v[q]=-1000;const tz=Math.abs(z-66)<3&&Math.abs(Math.abs(x)-8)<2.5;if(tz)v[q]=60;}}}}
  for(let k=K(50);k<=K(60);k++){const z=Z0+k*h;const yc=2+(z-50)*0.5;for(let j=J(yc-3);j<=J(yc+3);j++)for(let i=I(-3);i<=I(3);i++){const x=X0+i*h,y=Y0+j*h;const r=Math.hypot(x,y-yc);const q=id(i,j,k);if(r<1.6)v[q]=40;else if(r<2.3&&dep[q]>0)v[q]=1300;}}
  /* ar entre a língua e o palato */
  for(let k=K(38.5);k<=K(41);k++)for(let j=0;j<ny;j++){const y=Y0+j*h;for(let i=0;i<nx;i++){const x=X0+i*h;if(y<4||y>50)continue;const lim=Math.min(18,6+y*0.36);if(Math.abs(x)<lim)v[id(i,j,k)]=-1000;}}
  /* 7. canal mandibular e forame mentual */
  const canal=[],mentual={};
  const tubo=(pts,r1,r2,valIn,soEmOsso)=>{for(let p=0;p<pts.length-1;p++){const a=pts[p],b=pts[p+1];
    const mn=[0,1,2].map(c=>Math.min(a[c],b[c])-r2-1),mx=[0,1,2].map(c=>Math.max(a[c],b[c])+r2+1);
    const ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],L2=ex*ex+ey*ey+ez*ez;
    for(let k=clampI(K(mn[2]),nz);k<=clampI(K(mx[2]),nz);k++)for(let j=clampI(J(mn[1]),ny);j<=clampI(J(mx[1]),ny);j++)for(let i=clampI(I(mn[0]),nx);i<=clampI(I(mx[0]),nx);i++){
      const x=X0+i*h,y=Y0+j*h,z=Z0+k*h;let t=((x-a[0])*ex+(y-a[1])*ey+(z-a[2])*ez)/L2;t=t<0?0:t>1?1:t;
      const d=Math.hypot(x-a[0]-ex*t,y-a[1]-ey*t,z-a[2]-ez*t);const q=id(i,j,k);
      if(d<r1)v[q]=valIn;else if(d<r2&&(!soEmOsso||dep[q]>0)&&v[q]>200)v[q]=Math.max(v[q],1250);}}};
  for(const lado of [-1,1]){const R=V.ramos[lado<0?0:1];const f=[R.O[0]+R.e1[0]*-1+R.nrm[0]*-2.2,R.O[1]+R.e1[1]*-1+R.nrm[1]*-2.2,33];
    const pa=s=>{const P=tcArcPt(A,s,lado);return [P.x-P.nx*0.6,P.y-P.ny*0.6];};
    const zc=caso==="terceiro-molar"&&lado<0?{64:15,56:12.5,50:11}:{};
    const pts=[f,[...pa(64),zc[64]||16],[...pa(56),zc[56]||12],[...pa(48),zc[50]||10.5],[...pa(38),10],[...pa(30),10.5],[...pa(25),12]];
    canal.push(pts);tubo(pts,1.3,1.95,60,true);
    const M=tcArcPt(A,24,lado);const fm=[M.x+M.nx*6.8,M.y+M.ny*6.8,15.5];mentual[lado]=fm;tubo([pts[pts.length-1],fm],1.2,1.8,60,true);
    tubo([pts[pts.length-1],[...pa(14),12.5],[...pa(5),13]],0.6,1.0,90,true);}
  V.canal=canal;V.mentual=mentual;
  /* 8. dentes */
  const DI=[[3,5.4,6,9,12,1],[9,5.8,6.2,9,12.5,1],[15.5,7,7.6,10,16,1],[22.5,7,8,8,14,1],[29.5,7.2,8.2,8,14,1],[38.5,11,10.4,7.5,13,2],[49.5,10.4,10,7.2,12.5,2],[60,10,9.6,7,11.5,2]];
  const DS=[[3.5,8.6,7,10.5,13,1],[11,6.6,6.4,9,13,1],[17.5,7.6,8,10,17,1],[24.5,7,9,8,14,1],[31.5,6.8,9,8,14,1],[40,10.2,11,7.2,13,3],[50.5,9.4,10.6,7,12.5,3],[60.5,8.6,10,6.6,11,3]];
  const lesoes=[];
  const dente=(P,zCej,dir,W,L,H,R,nr,o)=>{o=o||{};
    const ca=Math.cos(o.tilt||0),sa=Math.sin(o.tilt||0);
    const ext=Math.max(W,L)/2+3,zr=[zCej-dir*(R+2),zCej+dir*(H+2)];
    const zmin=Math.min(...zr),zmax=Math.max(...zr);
    for(let k=clampI(K(zmin-6),nz);k<=clampI(K(zmax+6),nz);k++)for(let j=clampI(J(P.y-ext-6),ny);j<=clampI(J(P.y+ext+6),ny);j++)for(let i=clampI(I(P.x-ext-6),nx);i<=clampI(I(P.x+ext+6),nx);i++){
      const x=X0+i*h-P.x,y=Y0+j*h-P.y;let zz=(Z0+k*h-zCej)*dir;
      let a=x*P.tx+y*P.ty,b=x*P.nx+y*P.ny;
      if(o.tilt){const a2=a*ca-zz*sa,z2=a*sa+zz*ca;a=a2;zz=z2;}
      const q=id(i,j,k);
      if(zz>=0&&zz<=H){const sh=zz>H*0.65?1-(zz-H*0.65)/(H*0.35)*0.28:1;const rw=W/2*sh,rl=L/2*sh;
        const e=Math.pow(Math.pow(Math.abs(a)/rw,4)+Math.pow(Math.abs(b)/rl,4),0.25);
        const topo=zz>H-1.2?Math.sqrt(Math.max(0,1-((zz-(H-1.2))/1.2)**2)):1;
        if(e<topo){const den=e<topo-1.2/Math.min(rw,rl)&&zz<H-1.2;const pul=Math.pow(Math.pow(Math.abs(a)/(rw*0.35),2)+Math.pow(Math.abs(b)/(rl*0.35),2),0.5)<1&&zz<H*0.55;
          v[q]=pul?120:den?1850:2900;continue;}}
      if(zz<0&&zz>-R-0.9){const t=-zz/R;const roots=nr===1?[[0,W*0.36,L*0.4]]:nr===2?[[-W*0.25,W*0.17,L*0.38],[W*0.25,W*0.16,L*0.36]]:[[-W*0.24,W*0.15,L*0.2,-L*0.15],[W*0.24,W*0.14,L*0.19,-L*0.15],[0,W*0.18,L*0.17,L*0.25]];
        let best=9;for(const r of roots){const tt=Math.min(1,t);const sc=1-tt*0.82;const ra=r[1]*sc+0.25,rb=r[2]*sc+0.25;const ob=r[3]||0;
          const e=Math.sqrt(((a-r[0]*(1+tt*0.25))/ra)**2+((b-ob*tt)/rb)**2);const d=(e-1)*Math.min(ra,rb);if(d<best)best=d;}
        if(t<=1&&best<0){v[q]=best>-0.45*(1-t*0.6)||t>0.98?1800:(best<-Math.min(W,L)*0.12?110:1800);continue;}
        if(best<0.35&&t<=1.05&&v[q]>200){v[q]=70;continue;}
        if(best<0.95&&t<=1.08&&v[q]>200){v[q]=Math.max(v[q],1300);}}
    }};
  for(const lado of [-1,1])DI.forEach(([s,W,L,H,R,nr],n)=>{
    if(caso==="implante"&&lado>0&&n===5)return;
    const P=tcArcPt(A,s,lado);
    if(caso==="terceiro-molar"&&lado<0&&n===7){const Q=tcArcPt(A,61,lado);dente(Q,20.5,1,W,L,H,R,nr,{tilt:-0.78});return;}
    dente(P,28,1,W,L,H,R,nr);});
  for(const lado of [-1,1])DS.forEach(([s,W,L,H,R,nr])=>{const P=tcArcPt(A,s,lado);const Q={x:P.x+P.nx*1.2,y:P.y+P.ny*1.2,tx:P.tx,ty:P.ty,nx:P.nx,ny:P.ny};dente(Q,46.5,-1,W,L,H,R,nr);});
  /* 9. alterações de cada caso */
  if(caso==="cisto"){const P=tcArcPt(A,39,1);const c=[P.x-P.nx*0.4,P.y-P.ny*0.4,13];V.alvo=c;
    elip(c[0],c[1],c[2],8,8.5,7.5,(q,e)=>{if(e<1&&v[q]<2000)v[q]=e>0.9?1300:28;});}
  if(caso==="implante"){const P=tcArcPt(A,38.5,1);V.alvo=[P.x,P.y,22];
    for(let k=K(17);k<=K(32);k++){const z=Z0+k*h;for(let j=J(P.y-4);j<=J(P.y+4);j++)for(let i=I(P.x-4);i<=I(P.x+4);i++){const x=X0+i*h-P.x,y=Y0+j*h-P.y;const r=Math.hypot(x,y);
      const rr=z>28?2.3:2.05+0.25*Math.sin(z*5.2);const ap=z<18.5?2.05*Math.sqrt(Math.max(0,(z-17)/1.5)):rr;if(r<ap)v[id(i,j,k)]=3400;}}
    /* artefato de metal: raias claras e escuras saindo do implante */
    for(let k=K(17);k<=K(32);k++)for(let j=0;j<ny;j++){const y=Y0+j*h-P.y;for(let i=0;i<nx;i++){const x=X0+i*h-P.x;const r=Math.hypot(x,y);if(r<2.5||r>34)continue;const q=id(i,j,k);if(v[q]>3000)continue;
      const th=Math.atan2(y,x);const s=Math.cos(th*9)*0.55+Math.cos(th*2)*0.9;v[q]=Math.max(-1000,Math.min(3000,v[q]+Math.round(s*950*Math.exp(-r/13))));}}}
  if(caso==="seio"){const c=[21,30,72];V.alvo=[21,32,60];
    elip(c[0],c[1],c[2],11,15,11,(q,e,x,y,z)=>{if(e<0.98&&(z<-3||e>0.72))v[q]=e>0.72&&z>=-3?55:22;});
    const P=tcArcPt(A,40,1);elip(P.x+P.nx*1.2-1.5,P.y+P.ny*1.2,61.5,2.6,2.6,2.8,(q,e)=>{if(e<1)v[q]=30;});}
  if(caso==="fratura"){const P=tcArcPt(A,10,-1);V.alvo=[P.x,P.y,16];const nxp=P.tx,nyp=P.ty;
    for(let q=0;q<N;q++){if(dep[q]<=0)continue;const k=(q/(nx*ny))|0,r=q-k*nx*ny,j=(r/nx)|0,i=r-j*nx;const x=X0+i*h-P.x,y=Y0+j*h-P.y,z=Z0+k*h-15;
      const d=x*nxp+y*nyp+z*0.28;if(Math.abs(d)<0.55&&v[q]<1700)v[q]=50;}}
  if(caso==="terceiro-molar"){const Q=tcArcPt(A,61,-1);V.alvo=[Q.x,Q.y,17];}
  if(!V.alvo){const P=tcArcPt(A,30,1);V.alvo=[P.x,P.y,20];}
  /* 10. borra levemente (efeito de volume parcial) e põe ruído */
  tcBorrar(V);const r2=tcRng(caso.length*31+7);
  for(let q=0;q<N;q++){const n=(r2()+r2()+r2()-1.5)*70;v[q]=Math.max(-1024,Math.min(3071,Math.round(v[q]+n)));}
  TC.cache[caso]=V;return V;
}
function tcBorrar(V){const {nx,ny,nz,v}=V;const t=new Float32Array(v.length);
  const pass=(src,dst,st,n,cnt)=>{for(let q=0;q<src.length;q++){const c=((q/st)|0)%n;const a=c>0?src[q-st]:src[q],b=c<n-1?src[q+st]:src[q];dst[q]=(a+2*src[q]+b)/4;}};
  const f=Float32Array.from(v);pass(f,t,1,nx);pass(t,f,nx,ny);pass(f,t,nx*ny,nz);for(let q=0;q<v.length;q++)v[q]=Math.round(t[q]);}

/* ---------- visualizador ---------- */
const TC_COR={ax:"#4FC3F7",co:"#7BD88F",sa:"#FFB454"};
const TC_JAN={osso:[700,3200],dente:[1300,3400],moles:[60,500],amplo:[900,4400],auto:null};
function tcMinMax(V){if(V.min!=null)return;let a=1e9,b=-1e9;const v=V.v;for(let q=0;q<v.length;q++){const x=v[q];if(x<a)a=x;if(x>b)b=x;}V.min=a;V.max=b;
  if(V.fonte!=="sim"){const n=Math.min(4096,b-a+1),hs=new Uint32Array(n),k=(n-1)/((b-a)||1);for(let q=0;q<v.length;q+=3)hs[Math.round((v[q]-a)*k)]++;let tot=0;for(const x of hs)tot+=x;const pc=f=>{let c=0;for(let i=0;i<n;i++){c+=hs[i];if(c>=tot*f)return a+i/k;}return b;};
    const p1=pc(0.01),p995=pc(0.995);V.auto=[Math.round((p1+p995)/2),Math.max(50,Math.round(p995-p1))];V.r3d=[pc(0.005),pc(0.999)];
    const ar=a+(b-a)*0.12,i0=Math.round((ar-a)*k);let tn=0;for(let i=i0;i<n;i++)tn+=hs[i];const pn=f=>{let c=0;for(let i=i0;i<n;i++){c+=hs[i];if(c>=tn*f)return a+i/k;}return b;};V.lim3d=Math.round((pn(0.4)+pn(0.9))/2);}}
function tcLut(V,wl,ww){tcMinMax(V);const lo=V.min,n=V.max-V.min+1,L=new Uint8ClampedArray(n);const a=wl-ww/2;for(let t=0;t<n;t++)L[t]=((lo+t-a)/ww)*255;return L;}
/* corte em coordenadas de voxel; devolve {w,h,px:Uint8ClampedArray(w*h), sx, sy (mm por pixel)} */
function tcCorte(V,plano,idx,L){const {nx,ny,nz,v}=V,lo=V.min;let w,h,px,sx,sy;
  if(plano==="ax"){w=nx;h=ny;px=new Uint8ClampedArray(w*h);const b=nx*ny*idx;for(let q=0;q<w*h;q++)px[q]=L[v[b+q]-lo];sx=V.h[0];sy=V.h[1];}
  else if(plano==="co"){w=nx;h=nz;px=new Uint8ClampedArray(w*h);for(let r=0;r<h;r++){const k=nz-1-r,b=nx*(idx+ny*k);for(let i=0;i<w;i++)px[r*w+i]=L[v[b+i]-lo];}sx=V.h[0];sy=V.h[2];}
  else{w=ny;h=nz;px=new Uint8ClampedArray(w*h);for(let r=0;r<h;r++){const k=nz-1-r;for(let j=0;j<w;j++)px[r*w+j]=L[v[idx+nx*(j+ny*k)]-lo];}sx=V.h[1];sy=V.h[2];}
  return {w,h,px,sx,sy};}
function tcPintar(cv,img){const dpr=window.devicePixelRatio||1;const W=cv.clientWidth||300,H=cv.clientHeight||300;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  const ctx=cv.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle="#000";ctx.fillRect(0,0,W,H);
  const pw=img.w*img.sx,ph=img.h*img.sy;const sc=Math.min(W/pw,H/ph)*0.98;const dw=pw*sc,dh=ph*sc,ox=(W-dw)/2,oy=(H-dh)/2;
  const oc=document.createElement("canvas");oc.width=img.w;oc.height=img.h;const octx=oc.getContext("2d");const id=octx.createImageData(img.w,img.h);
  for(let q=0,p=0;q<img.px.length;q++,p+=4){const g=img.px[q];id.data[p]=g;id.data[p+1]=g;id.data[p+2]=g;id.data[p+3]=255;}
  octx.putImageData(id,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(oc,ox,oy,dw,dh);
  return {ctx,ox,oy,mx:dw/img.w,my:dh/img.h,W,H,sc};}
/* amostragem bilinear num corte axial */
function tcAmostra(V,x,y,k){const {nx,ny,v}=V;if(x<0||y<0||x>nx-1.001||y>ny-1.001)return V.min;const i=x|0,j=y|0,fx=x-i,fy=y-j,b=nx*ny*k;
  const a=v[b+i+nx*j],c=v[b+i+1+nx*j],d=v[b+i+nx*(j+1)],e=v[b+i+1+nx*(j+1)];return a*(1-fx)*(1-fy)+c*fx*(1-fy)+d*(1-fx)*fy+e*fx*fy;}
/* curva da panorâmica em coordenadas de voxel (x,y) com normal; passo em mm */
function tcCurva(V,pts,passo){const out=[];const P=tcSpline(pts,12);let acc=0;out.push({x:P[0][0],y:P[0][1]});
  for(let i=1;i<P.length;i++){const d=Math.hypot((P[i][0]-P[i-1][0])*V.h[0],(P[i][1]-P[i-1][1])*V.h[1]);acc+=d;while(acc>=passo){acc-=passo;const t=1-acc/(d||1);out.push({x:P[i-1][0]+(P[i][0]-P[i-1][0])*t,y:P[i-1][1]+(P[i][1]-P[i-1][1])*t});}}
  for(let i=0;i<out.length;i++){const a=out[Math.max(0,i-1)],b=out[Math.min(out.length-1,i+1)];let tx=(b.x-a.x)*V.h[0],ty=(b.y-a.y)*V.h[1];const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;out[i].nx=ty;out[i].ny=-tx;}
  const cx=out.reduce((s,p)=>s+p.x,0)/out.length,cy=out.reduce((s,p)=>s+p.y,0)/out.length;
  for(const p of out){if((p.nx*(p.x-cx)+p.ny*(p.y-cy))<0){p.nx=-p.nx;p.ny=-p.ny;}}
  out.passo=passo;return out;}
function tcPanoramica(V,C,L,esp){const nz=V.nz,w=C.length,h=nz,px=new Uint8ClampedArray(w*h);const st=V.h[0];const n=Math.max(0,Math.round(esp/2/st));
  const acc=new Float32Array(w*h);
  for(let c=0;c<w;c++){const p=C[c];for(let t=-n;t<=n;t++){const off=t*st;const x=p.x+p.nx*off/V.h[0],y=p.y+p.ny*off/V.h[1];
    for(let r=0;r<h;r++)acc[r*w+c]+=tcAmostra(V,x,y,nz-1-r);}}
  const d=2*n+1;for(let q=0;q<w*h;q++)px[q]=L[Math.round(acc[q]/d)-V.min]||0;
  return {w,h,px,sx:C.passo||0.75,sy:V.h[2]};}
function tcTransversal(V,p,L,meia,k0,k1){const nz=V.nz;k0=Math.max(0,k0||0);k1=Math.min(nz-1,k1==null?nz-1:k1);const st=0.3,w=Math.round(2*meia/st),h=k1-k0+1,px=new Uint8ClampedArray(w*h);
  for(let c=0;c<w;c++){const off=-meia+c*st;const x=p.x-p.nx*off/V.h[0],y=p.y-p.ny*off/V.h[1];for(let r=0;r<h;r++){px[r*w+c]=L[Math.round(tcAmostra(V,x,y,k1-r))-V.min]||0;}}
  return {w,h,px,sx:st,sy:V.h[2]};}

function tcViewer(el,o){o=o||{};
  const S={V:null,cur:[0,0,0],wl:TC_JAN.osso[0],ww:TC_JAN.osso[1],L:null,modo:null,med:{},vista:o.vista||(o.compacto?"ax":"grade"),curvaPts:null,desenhando:false,panoPos:0.5,v3d:null,lim3d:500,esp:10,canal:false,m3:"sup"};
  const compacto=!!o.compacto;
  const vistas=o.vistas||["ax","co","sa","pano","3d"];
  const NOMES={ax:"Axial",co:"Coronal",sa:"Sagital",pano:"Panorâmica",grade:"Todos","3d":"3D"};
  el.classList.add("tcv");if(compacto)el.classList.add("tcc");
  el.innerHTML=`<div class="tcbar">
      ${!compacto&&o.casos!==false?`<label class="tcsel">Exame <select id="tcCaso">${Object.entries(TC_CASOS).map(([k,c])=>`<option value="${k}">${esc(c.nome)}</option>`).join("")}<option value="__dicom">Abrir exame DICOM…</option></select></label>`:""}
      <div class="tctabs" role="tablist">${(compacto?vistas:["grade",...vistas]).map(k=>`<button class="tct" data-v="${k}" role="tab">${NOMES[k]}</button>`).join("")}</div>
      <span class="tcsp"></span>
      <div class="tcjan" role="group" aria-label="Janela">${[["osso","Osso"],["dente","Dente"],["moles","Partes moles"],["auto","Automática"]].map(([k,l])=>`<button class="tcb${k==="auto"?" tcauto":""}" data-j="${k}">${l}</button>`).join("")}</div>
      <button class="tcb" id="tcRegua" aria-pressed="false">Régua</button>
    </div>
    <div class="tcarea" id="tcArea"></div>
    <div class="tcinfo" id="tcInfo" aria-live="polite"></div>
    ${!compacto?`<input type="file" id="tcFile" multiple hidden accept=".dcm,application/dicom,*/*">`:""}`;
  const area=el.querySelector("#tcArea"),info=el.querySelector("#tcInfo");
  const painel=(k)=>`<div class="tcp" data-p="${k}"><div class="tch"><span class="tcdot" style="background:${TC_COR[k]||"#ccc"}"></span>${NOMES[k]}<span class="tcsp"></span><span class="tcpos" id="tcPos-${k}"></span></div><canvas class="tccv nosw" data-c="${k}"></canvas><input type="range" class="tcr" data-r="${k}" min="0" max="10" value="5" aria-label="Corte ${NOMES[k]}"></div>`;
  const montar=()=>{
    el.querySelectorAll(".tct").forEach(b=>{b.classList.toggle("on",b.dataset.v===S.vista);b.setAttribute("aria-selected",b.dataset.v===S.vista);});
    if(S.v3d){S.v3d.destroy();S.v3d=null;}
    if(S.vista==="grade")area.innerHTML=`<div class="tcg">${painel("ax")}${painel("co")}${painel("sa")}<div class="tcp" data-p="3d"><div class="tch"><span class="tcdot" style="background:#fff"></span>3D<span class="tcsp"></span></div><canvas class="tccv nosw" data-c="3d"></canvas>${ctrl3d()}</div></div>`;
    else if(S.vista==="pano")area.innerHTML=`<div class="tcpano"><div class="tcp" data-p="pano"><div class="tch">Panorâmica reconstruída<span class="tcsp"></span><span class="tcpos" id="tcPos-pano"></span></div><canvas class="tccv nosw" data-c="pano"></canvas><input type="range" class="tcr" data-r="pano" min="0" max="1000" value="${Math.round(S.panoPos*1000)}" aria-label="Posição do corte transversal"></div>
      <div class="tcrow tcpctl"><span class="tcrl">Espessura</span><div class="tcseg" role="group" aria-label="Espessura da panorâmica">${[[1,"Fina"],[10,"Média"],[20,"Espessa"]].map(([e,l])=>`<button class="tcb${S.esp===e?" on":""}" data-esp="${e}" aria-pressed="${S.esp===e}">${l}</button>`).join("")}</div>${S.V&&S.V.canais?`<button class="tcb${S.canal?" on":""}" data-canal aria-pressed="${S.canal}">Mostrar o canal</button>`:""}</div>
      <div class="tcpd">${S.desenhando?"":painel("ax")}<div class="tcp" data-p="tr"><div class="tch">Corte transversal<span class="tcsp"></span><span class="tcpos">vestibular à esquerda</span></div><canvas class="tccv nosw" data-c="tr"></canvas></div></div>
      ${S.V&&S.V.fonte!=="sim"?`<div class="tcrow"><button class="tcb" id="tcCurva">${S.curvaPts?"Desenhar a curva de novo":"Desenhar a curva no axial"}</button><span class="muted" style="font-size:13px">Toque nos dentes do corte axial, de um lado ao outro, e depois em Pronto.</span></div>`:""}</div>`;
    else if(S.vista==="3d")area.innerHTML=`<div class="tcp" data-p="3d"><div class="tch">Reconstrução 3D<span class="tcsp"></span><span class="tcpos">arraste para girar</span></div><canvas class="tccv tcbig nosw" data-c="3d"></canvas>${ctrl3d()}</div>`;
    else area.innerHTML=`<div class="tcone">${painel(S.vista)}</div>`;
    bindArea();desenhar();
  };
  const ctrl3d=()=>`<div class="tcrow"><label class="tcl">Limiar <input type="range" class="tcr3" min="${S.V&&S.V.fonte!=="sim"?Math.round(S.V.r3d[0]):-200}" max="${S.V&&S.V.fonte!=="sim"?Math.round(S.V.r3d[1]):2400}" value="${S.lim3d}" aria-label="Limiar da reconstrução 3D"></label>${[["sup","Superfície"],["vol","Volume"],["mip","MIP"]].map(([k,l])=>`<button class="tcb${S.m3===k?" on":""}" data-m3="${k}">${l}</button>`).join("")}</div>`;
  const maxIdx=k=>k==="ax"?S.V.nz-1:k==="co"?S.V.ny-1:S.V.nx-1;
  const idxDe=k=>k==="ax"?S.cur[2]:k==="co"?S.cur[1]:S.cur[0];
  const setIdx=(k,val)=>{val=Math.max(0,Math.min(maxIdx(k),val|0));if(k==="ax")S.cur[2]=val;else if(k==="co")S.cur[1]=val;else S.cur[0]=val;};
  const mm=(k)=>{const V=S.V;if(k==="ax")return (V.o[2]+S.cur[2]*V.h[2]).toFixed(1);if(k==="co")return (V.o[1]+S.cur[1]*V.h[1]).toFixed(1);return (V.o[0]+S.cur[0]*V.h[0]).toFixed(1);};
  const geo={};
  const desenha2d=(k)=>{const cv=area.querySelector(`canvas[data-c="${k}"]`);if(!cv)return;const img=tcCorte(S.V,k,idxDe(k),S.L);const g=tcPintar(cv,img);g.img=img;geo[k]=g;
    const {ctx,ox,oy,mx,my}=g;const V=S.V;
    const linha=(cor,x1,y1,x2,y2)=>{ctx.strokeStyle=cor;ctx.lineWidth=1.2;ctx.globalAlpha=.85;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.globalAlpha=1;};
    const W=img.w*mx,H=img.h*my;
    if(k==="ax"){const X=ox+(S.cur[0]+.5)*mx,Y=oy+(S.cur[1]+.5)*my;linha(TC_COR.sa,X,oy,X,oy+H);linha(TC_COR.co,ox,Y,ox+W,Y);
      if(S.curva){ctx.strokeStyle="#FFE066";ctx.lineWidth=1.4;ctx.setLineDash([4,3]);ctx.beginPath();S.curva.forEach((p,i)=>{const px=ox+(p.x+.5)*mx,py=oy+(p.y+.5)*my;i?ctx.lineTo(px,py):ctx.moveTo(px,py);});ctx.stroke();ctx.setLineDash([]);
        const p=S.curva[Math.round(S.panoPos*(S.curva.length-1))];if(p){const a={x:p.x+p.nx*12/V.h[0],y:p.y+p.ny*12/V.h[1]},b={x:p.x-p.nx*12/V.h[0],y:p.y-p.ny*12/V.h[1]};linha("#FF6B6B",ox+(a.x+.5)*mx,oy+(a.y+.5)*my,ox+(b.x+.5)*mx,oy+(b.y+.5)*my);}}
      if(S.desenhando&&S.curvaPts){ctx.fillStyle="#FFE066";S.curvaPts.forEach(p=>{ctx.beginPath();ctx.arc(ox+(p[0]+.5)*mx,oy+(p[1]+.5)*my,3.5,0,7);ctx.fill();});}}
    if(k==="co"){const X=ox+(S.cur[0]+.5)*mx,Y=oy+(V.nz-1-S.cur[2]+.5)*my;linha(TC_COR.sa,X,oy,X,oy+H);linha(TC_COR.ax,ox,Y,ox+W,Y);}
    if(k==="sa"){const X=ox+(S.cur[1]+.5)*mx,Y=oy+(V.nz-1-S.cur[2]+.5)*my;linha(TC_COR.co,X,oy,X,oy+H);linha(TC_COR.ax,ox,Y,ox+W,Y);}
    if(k==="ax"&&S.canal)canalAx(g);
    rotulos(ctx,k,g);desenhaMed(k);
    const pos=el.querySelector("#tcPos-"+k);if(pos)pos.textContent=mm(k)+" mm";
    const r=area.querySelector(`input[data-r="${k}"]`);if(r){r.max=maxIdx(k);r.value=idxDe(k);}
  };
  const rotulos=(ctx,k,g)=>{ctx.font="600 11px system-ui,sans-serif";ctx.fillStyle="rgba(255,255,255,.75)";const {ox,oy,W:Wc,H:Hc}=g;const w=g.img.w*g.mx,h=g.img.h*g.my;
    const t=(s,x,y,al)=>{ctx.textAlign=al||"center";ctx.fillText(s,x,y);};
    if(k==="ax"){t("A",ox+w/2,oy+13);t("P",ox+w/2,oy+h-5);t("D",ox+8,oy+h/2,"left");t("E",ox+w-8,oy+h/2,"right");}
    if(k==="co"){t("S",ox+w/2,oy+13);t("I",ox+w/2,oy+h-5);t("D",ox+8,oy+h/2,"left");t("E",ox+w-8,oy+h/2,"right");}
    if(k==="sa"){t("S",ox+w/2,oy+13);t("I",ox+w/2,oy+h-5);t("A",ox+8,oy+h/2,"left");t("P",ox+w-8,oy+h/2,"right");}};
  const desenhaMed=(k)=>{const m=S.med[k];const g=geo[k];if(!m||!g||!m.b)return;const {ctx,ox,oy,mx,my}=g;const p=a=>[ox+a[0]*mx,oy+a[1]*my];
    const [x1,y1]=p(m.a),[x2,y2]=p(m.b);ctx.strokeStyle="#FFE066";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    ctx.fillStyle="#FFE066";[[x1,y1],[x2,y2]].forEach(([x,y])=>{ctx.beginPath();ctx.arc(x,y,3,0,7);ctx.fill();});
    const d=Math.hypot((m.b[0]-m.a[0])*g.img.sx,(m.b[1]-m.a[1])*g.img.sy);const lab=d.toFixed(1).replace(".",",")+" mm";
    ctx.font="700 13px system-ui,sans-serif";const tw=ctx.measureText(lab).width;const lx=(x1+x2)/2+8,ly=(y1+y2)/2-8;ctx.fillStyle="rgba(0,0,0,.7)";ctx.fillRect(lx-4,ly-14,tw+8,19);ctx.fillStyle="#FFE066";ctx.textAlign="left";ctx.fillText(lab,lx,ly);
    if(k===S.ultimaMed)info.textContent="Medida: "+lab+". Toque em Régua de novo para medir outra coisa.";};
  const desenhaPano=()=>{const V=S.V;const cv=area.querySelector('canvas[data-c="pano"]');if(!cv)return;
    if(!S.curva){const g=tcPintar(cv,{w:2,h:2,px:new Uint8ClampedArray(4),sx:1,sy:1});g.ctx.fillStyle="#bbb";g.ctx.font="600 13px system-ui";g.ctx.textAlign="center";g.ctx.fillText("Desenhe a curva no corte axial para gerar a panorâmica.",g.W/2,g.H/2);return;}
    const pk=S.wl+"|"+S.ww+"|"+S.esp;if(!S.panoImg||S.panoKey!==pk)S.panoImg=tcPanoramica(V,S.curva,S.L,S.esp),S.panoKey=pk;
    const g=tcPintar(cv,S.panoImg);g.img=S.panoImg;geo.pano=g;const X=g.ox+(S.panoPos*(S.curva.length-1)+.5)*g.mx;g.ctx.strokeStyle="#FF6B6B";g.ctx.lineWidth=1.5;g.ctx.beginPath();g.ctx.moveTo(X,g.oy);g.ctx.lineTo(X,g.oy+S.panoImg.h*g.my);g.ctx.stroke();
    g.ctx.font="600 11px system-ui";g.ctx.fillStyle="rgba(255,255,255,.75)";g.ctx.textAlign="left";g.ctx.fillText("D",g.ox+6,g.oy+14);g.ctx.textAlign="right";g.ctx.fillText("E",g.ox+S.panoImg.w*g.mx-6,g.oy+14);
    const p=S.curva[Math.round(S.panoPos*(S.curva.length-1))];const tv=area.querySelector('canvas[data-c="tr"]');
    if(S.canal)canalPano(g);
    if(tv&&p){const kz=V.fonte==="sim"?(V.trz?[Math.round((V.trz[0]-V.o[2])/V.h[2]),Math.round((V.trz[1]-V.o[2])/V.h[2])]:[Math.round((-8-V.o[2])/V.h[2]),Math.round((62-V.o[2])/V.h[2])]):[0,V.nz-1];const img=tcTransversal(V,p,S.L,18,kz[0],kz[1]);const g2=tcPintar(tv,img);g2.img=img;g2.kz=kz;geo.tr=g2;rotT(g2);if(S.canal)canalTr(g2,p,kz);desenhaMed("tr");desenhaMed("pano");}
    const pos=el.querySelector("#tcPos-pano");if(pos)pos.textContent=Math.round(S.panoPos*100)+"% da curva";};
  /* canal mandibular sobreposto (para estudar o trajeto) */
  const CAN="#E04BD6";
  const mmVox=(q)=>[(q[0]-S.V.o[0])/S.V.h[0],(q[1]-S.V.o[1])/S.V.h[1],(q[2]-S.V.o[2])/S.V.h[2]];
  const canalPano=(g)=>{const V=S.V,C=S.curva;if(!V.canais||!C)return;const {ctx,ox,oy,mx,my}=g;ctx.save();ctx.strokeStyle=CAN;ctx.lineWidth=2.6;ctx.lineCap="round";ctx.lineJoin="round";ctx.globalAlpha=.9;
    for(const lin of V.canais){ctx.beginPath();let on=false;for(const q of lin){const [vx,vy,vz]=mmVox(q);let bi=0,bd=1e9;for(let i=0;i<C.length;i+=2){const d=(C[i].x-vx)**2+(C[i].y-vy)**2;if(d<bd){bd=d;bi=i;}}
      if(Math.sqrt(bd)*V.h[0]>22){on=false;continue;}const X=ox+(bi+.5)*mx,Y=oy+(V.nz-1-vz+.5)*my;if(on)ctx.lineTo(X,Y);else{ctx.moveTo(X,Y);on=true;}}ctx.stroke();}
    ctx.restore();};
  const canalTr=(g,p,kz)=>{const V=S.V;if(!V.canais)return;const {ctx,ox,oy,mx,my}=g;const P=[V.o[0]+p.x*V.h[0],V.o[1]+p.y*V.h[1]];const n=[p.nx,p.ny],t=[-p.ny,p.nx];
    for(const lin of V.canais)for(let i=0;i<lin.length-1;i++){const a=lin[i],b=lin[i+1];const da=(a[0]-P[0])*t[0]+(a[1]-P[1])*t[1],db=(b[0]-P[0])*t[0]+(b[1]-P[1])*t[1];if(da*db>0||da===db)continue;
      const f=da/(da-db);const q=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];const nd=(q[0]-P[0])*n[0]+(q[1]-P[1])*n[1];if(Math.abs(nd)>18||Math.abs((q[0]-P[0])*t[0]+(q[1]-P[1])*t[1])>2)continue;
      const off=-nd;const cx=ox+((off+18)/0.3)*mx,cy=oy+(kz[1]-(q[2]-V.o[2])/V.h[2]+.5)*my;ctx.save();ctx.strokeStyle=CAN;ctx.lineWidth=2;ctx.globalAlpha=.95;ctx.beginPath();ctx.arc(cx,cy,Math.max(4,1.6/0.3*mx),0,7);ctx.stroke();ctx.restore();}};
  const canalAx=(g)=>{const V=S.V;if(!V.canais)return;const {ctx,ox,oy,mx,my}=g;const z=V.o[2]+S.cur[2]*V.h[2];
    for(const lin of V.canais)for(let i=0;i<lin.length-1;i++){const a=lin[i],b=lin[i+1];if((a[2]-z)*(b[2]-z)>0||a[2]===b[2])continue;const f=(z-a[2])/(b[2]-a[2]);const q=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
      const X=ox+((q[0]-V.o[0])/V.h[0]+.5)*mx,Y=oy+((q[1]-V.o[1])/V.h[1]+.5)*my;ctx.save();ctx.strokeStyle=CAN;ctx.lineWidth=2;ctx.beginPath();ctx.arc(X,Y,Math.max(4,1.6/V.h[0]*mx),0,7);ctx.stroke();ctx.restore();}};
  const rotT=(g)=>{g.ctx.font="600 11px system-ui";g.ctx.fillStyle="rgba(255,255,255,.75)";g.ctx.textAlign="left";g.ctx.fillText("V",g.ox+6,g.oy+g.img.h*g.my/2);g.ctx.textAlign="right";g.ctx.fillText("L",g.ox+g.img.w*g.mx-6,g.oy+g.img.h*g.my/2);};
  const desenhar=()=>{if(!S.V)return;
    if(S.vista==="grade"){["ax","co","sa"].forEach(desenha2d);inicia3d();}
    else if(S.vista==="pano")desenhaPano();
    else if(S.vista==="3d")inicia3d();
    else desenha2d(S.vista);
    if(S.vista==="pano"&&area.querySelector('canvas[data-c="ax"]'))desenha2d("ax");};
  const inicia3d=()=>{const cv=area.querySelector('canvas[data-c="3d"]');if(!cv)return;
    if(!S.v3d){S.v3d=tc3d(cv,S.V);if(!S.v3d){const c=cv.getContext("2d");cv.width=cv.clientWidth;cv.height=cv.clientHeight;c.fillStyle="#000";c.fillRect(0,0,cv.width,cv.height);c.fillStyle="#ccc";c.font="13px system-ui";c.textAlign="center";c.fillText("Este aparelho não tem WebGL 2 para a reconstrução 3D.",cv.width/2,cv.height/2);return;}}
    S.v3d.lim(S.lim3d);S.v3d.janela(S.wl,S.ww);S.v3d.modo(S.m3);S.v3d.render();};
  /* converte clique no canvas para coordenadas do corte */
  const ptCorte=(k,e)=>{const g=geo[k];if(!g)return null;const r=e.target.getBoundingClientRect();const x=(e.clientX-r.left-g.ox)/g.mx,y=(e.clientY-r.top-g.oy)/g.my;if(x<0||y<0||x>g.img.w||y>g.img.h)return null;return [x,y];};
  const aplicaClique=(k,p)=>{const V=S.V;if(k==="ax"){S.cur[0]=Math.min(V.nx-1,p[0]|0);S.cur[1]=Math.min(V.ny-1,p[1]|0);}
    if(k==="co"){S.cur[0]=Math.min(V.nx-1,p[0]|0);S.cur[2]=Math.max(0,V.nz-1-(p[1]|0));}
    if(k==="sa"){S.cur[1]=Math.min(V.ny-1,p[0]|0);S.cur[2]=Math.max(0,V.nz-1-(p[1]|0));}};
  const bindArea=()=>{
    area.querySelectorAll("input.tcr").forEach(r=>r.oninput=()=>{const k=r.dataset.r;if(k==="pano"){S.panoPos=r.value/1000;desenhaPano();if(area.querySelector('canvas[data-c="ax"]'))desenha2d("ax");return;}setIdx(k,+r.value);desenhar();});
    area.querySelectorAll("canvas.tccv").forEach(cv=>{const k=cv.dataset.c;if(k==="3d")return;
      let arr=false;
      cv.addEventListener("pointerdown",e=>{const p=ptCorte(k,e);if(!p)return;e.preventDefault();
        if(S.desenhando&&k==="ax"){S.curvaPts.push(p);desenha2d("ax");return;}
        if(S.modo==="regua"){S.med[k]={a:p,b:null};S.ultimaMed=k;arr=true;cv.setPointerCapture(e.pointerId);return;}
        if(k==="pano"){S.panoPos=Math.max(0,Math.min(1,p[0]/(S.curva.length-1)));const r=area.querySelector('input[data-r="pano"]');if(r)r.value=Math.round(S.panoPos*1000);desenhaPano();return;}
        if(k==="tr")return;
        aplicaClique(k,p);arr=true;cv.setPointerCapture(e.pointerId);desenhar();});
      cv.addEventListener("pointermove",e=>{if(!arr)return;const p=ptCorte(k,e);if(!p)return;if(S.modo==="regua"){S.med[k].b=p;if(k==="pano"||k==="tr")desenhaPano();else desenha2d(k);}else{aplicaClique(k,p);desenhar();}});
      cv.addEventListener("pointerup",()=>{arr=false;});
      cv.addEventListener("wheel",e=>{if(k==="pano"||k==="tr")return;e.preventDefault();setIdx(k,idxDe(k)+(e.deltaY>0?-1:1));desenhar();},{passive:false});
    });
    area.querySelectorAll("[data-esp]").forEach(b=>b.onclick=()=>{S.esp=+b.dataset.esp;area.querySelectorAll("[data-esp]").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-pressed",x===b);});desenhaPano();});
    const bcn=area.querySelector("[data-canal]");if(bcn)bcn.onclick=()=>{S.canal=!S.canal;bcn.classList.toggle("on",S.canal);bcn.setAttribute("aria-pressed",S.canal);desenhar();};
    const r3=area.querySelector(".tcr3");if(r3)r3.oninput=()=>{S.lim3d=+r3.value;if(S.v3d){S.v3d.lim(S.lim3d);S.v3d.render();}};
    area.querySelectorAll("[data-m3]").forEach(b=>b.onclick=()=>{S.m3=b.dataset.m3;if(S.v3d){S.v3d.modo(S.m3);S.v3d.render();}area.querySelectorAll("[data-m3]").forEach(x=>x.classList.toggle("on",x===b));});
    const bc=area.querySelector("#tcCurva");if(bc)bc.onclick=()=>{if(!S.desenhando){S.desenhando=true;S.curvaPts=[];bc.textContent="Pronto";S.vistaAnt="pano";area.querySelector(".tcpano").insertAdjacentHTML("afterbegin",`<div class="tcone" id="tcAxCurva">${painel("ax")}</div>`);bindArea();desenha2d("ax");info.textContent="Toque nos dentes do corte axial, de um lado ao outro. Depois toque em Pronto.";}
      else{S.desenhando=false;if(S.curvaPts.length>=3){S.curva=tcCurva(S.V,S.curvaPts,0.6);S.panoImg=null;}montar();}};
  };
  const setJanela=(k)=>{[S.wl,S.ww]=k==="auto"?(S.V.auto||TC_JAN.amplo):TC_JAN[k];if(S.v3d){S.v3d.janela(S.wl,S.ww);S.v3d.render();}S.L=tcLut(S.V,S.wl,S.ww);S.panoImg=null;el.querySelectorAll("[data-j]").forEach(b=>b.classList.toggle("on",b.dataset.j===k));desenhar();};
  el.querySelectorAll(".tct").forEach(b=>b.onclick=()=>{S.vista=b.dataset.v;montar();});
  el.querySelectorAll("[data-j]").forEach(b=>b.onclick=()=>setJanela(b.dataset.j));
  const br=el.querySelector("#tcRegua");br.onclick=()=>{S.modo=S.modo==="regua"?null:"regua";br.classList.toggle("on",S.modo==="regua");br.setAttribute("aria-pressed",S.modo==="regua");
    info.textContent=S.modo==="regua"?"Régua ligada: arraste sobre um corte para medir.":"";if(S.modo==="regua")S.med={};desenhar();};
  const carregar=(V,alvo)=>{S.V=V;tcMinMax(V);if(V.fonte!=="sim"){[S.wl,S.ww]=V.auto;S.lim3d=V.lim3d;}else if(S.wl===(V.auto||[])[0]){[S.wl,S.ww]=TC_JAN.osso;}S.L=tcLut(V,S.wl,S.ww);S.med={};S.panoImg=null;el.querySelectorAll(".tcauto").forEach(b=>b.hidden=V.fonte==="sim");
    const a=alvo||V.alvo;if(a){S.cur=[Math.round((a[0]-V.o[0])/V.h[0]),Math.round((a[1]-V.o[1])/V.h[1]),Math.round((a[2]-V.o[2])/V.h[2])].map((x,i)=>Math.max(0,Math.min([V.nx,V.ny,V.nz][i]-1,x)));}
    else S.cur=[V.nx>>1,V.ny>>1,V.nz>>1];
    S.curva=null;S.curvaPts=null;
    if(V.fonte==="sim"&&V.arcada){const pts=[];const A=V.arcada;for(let i=0;i<A.c.length;i+=6)pts.push([(A.c[i][0]-V.o[0])/V.h[0],(A.c[i][1]-V.o[1])/V.h[1]]);S.curva=tcCurva(V,pts,Math.max(0.4,V.h[0]));
      if(V.alvo){let best=0,bd=1e9;S.curva.forEach((p,i)=>{const d=Math.hypot(p.x-S.cur[0],p.y-S.cur[1]);if(d<bd){bd=d;best=i;}});S.panoPos=best/(S.curva.length-1);}}
    if(S.v3d){S.v3d.destroy();S.v3d=null;}
    if(o.lim3d!=null)S.lim3d=o.lim3d;
    info.textContent=V.fonte==="sim"?(TC_CASOS[V.caso]||{}).desc||"":`${V.nome||"Exame"}: ${V.nx} × ${V.ny} × ${V.nz} voxels de ${V.h.map(x=>x.toFixed(2).replace(".",",")).join(" × ")} mm.`;
    montar();};
  const abrirCaso=(caso)=>{info.textContent="Abrindo o exame…";area.innerHTML=`<div class="tcload">Abrindo o exame simulado…</div>`;const tok=S.tok=(S.tok||0)+1;
    tcCaso(caso).then(V=>{if(tok===S.tok)carregar(V,o.alvo);}).catch(err=>{console.warn("Exame pré-calculado indisponível:",err);setTimeout(()=>{if(tok===S.tok)carregar(tcGerar(caso));},30);});};
  const sel=el.querySelector("#tcCaso");
  if(sel){sel.value=o.caso||"normal";sel.onchange=()=>{if(sel.value==="__dicom"){el.querySelector("#tcFile").click();sel.value=S.V&&S.V.caso||"normal";return;}abrirCaso(sel.value);};}
  const fi=el.querySelector("#tcFile");
  if(fi)fi.onchange=async()=>{const fs=[...fi.files];if(!fs.length)return;area.innerHTML=`<div class="tcload">Lendo ${fs.length} arquivo(s)…</div>`;
    try{const V=await tcLerDicom(fs,(t)=>{area.innerHTML=`<div class="tcload">${esc(t)}</div>`;});if(sel){let op=sel.querySelector('option[value="__arq"]');if(!op){op=document.createElement("option");op.value="__arq";sel.insertBefore(op,sel.lastElementChild);}op.textContent=V.nome;sel.value="__arq";}carregar(V);}
    catch(err){area.innerHTML=`<div class="tcload err">${esc(err.message||String(err))}</div>`;}fi.value="";};
  let ro=null;if(window.ResizeObserver){let t=null;ro=new ResizeObserver(()=>{clearTimeout(t);t=setTimeout(()=>{if(S.V)desenhar();},120);});ro.observe(el);}
  if(o.vol)carregar(o.vol);else abrirCaso(o.caso||"normal");
  return {abrir:abrirCaso,carregar,destroy(){if(ro)ro.disconnect();if(S.v3d)S.v3d.destroy();}};
}

/* ---------- reconstrução 3D por raymarching (WebGL 2, sem bibliotecas) ---------- */
const TC_VS=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0.,1.);}`;
const TC_FS=`#version 300 es
precision highp float;precision highp sampler3D;
uniform sampler3D vol;uniform vec3 box,cP,cF,cR,cU;uniform float asp,thr,steps,zoom;uniform int mode;uniform vec2 win;
in vec2 uv;out vec4 o;
float S(vec3 p){return texture(vol,p/box+0.5).r;}
void main(){
  vec2 q=uv*2.0-1.0;vec3 rd=normalize(cF*zoom+q.x*asp*cR+q.y*cU);vec3 ro=cP;
  vec3 inv=1.0/rd;vec3 t0=(-box*0.5-ro)*inv,t1=(box*0.5-ro)*inv;vec3 mn=min(t0,t1),mx=max(t0,t1);
  float a=max(max(mn.x,mn.y),mn.z),b=min(min(mx.x,mx.y),mx.z);
  vec3 fundo=mix(vec3(0.03,0.05,0.06),vec3(0.10,0.14,0.15),uv.y);
  if(a>b||b<0.0){o=vec4(fundo,1.);return;}
  a=max(a,0.0);float dt=(b-a)/steps;
  if(mode==2){vec4 acc=vec4(0.0);vec3 Lv=normalize(-rd+cU*0.6+cR*0.3);float e2=1.6/160.0;
    for(float i=0.0;i<900.0;i++){if(i>=steps||acc.a>0.97)break;vec3 p=ro+rd*(a+dt*(i+0.5));float v=S(p);
      float al=smoothstep(thr-0.07,thr+0.16,v)*0.085+smoothstep(0.66,0.80,v)*0.22+smoothstep(0.235,0.262,v)*0.0011;
      if(al<0.002)continue;
      float sh=clamp(0.62+(v-S(p+Lv*e2))*5.5,0.25,1.25);
      vec3 col=mix(vec3(0.42,0.25,0.14),vec3(0.86,0.63,0.42),smoothstep(thr-0.04,thr+0.22,v));
      col=mix(col,vec3(1.0,0.96,0.88),smoothstep(0.68,0.84,v));
      acc.rgb+=(1.0-acc.a)*al*col*sh;acc.a+=(1.0-acc.a)*al;}
    o=vec4(fundo*(1.0-acc.a)+acc.rgb,1.0);return;}
  if(mode==1){float m=0.0;for(float i=0.0;i<900.0;i++){if(i>=steps)break;m=max(m,S(ro+rd*(a+dt*(i+0.5))));}
    float g=clamp((m-win.x)/(win.y-win.x),0.0,1.0);o=vec4(vec3(g),1.);return;}
  float tt=a,pr=a;bool hit=false;
  for(float i=0.0;i<900.0;i++){if(i>=steps)break;tt=a+dt*i;if(S(ro+rd*tt)>thr){hit=true;break;}pr=tt;}
  if(!hit){o=vec4(fundo,1.);return;}
  float lo=pr,hi=tt;for(int k=0;k<6;k++){float m=(lo+hi)*0.5;if(S(ro+rd*m)>thr)hi=m;else lo=m;}
  vec3 p=ro+rd*hi;float e=1.2*max(box.x,max(box.y,box.z))/160.0;
  vec3 n=normalize(vec3(S(p-vec3(e,0,0))-S(p+vec3(e,0,0)),S(p-vec3(0,e,0))-S(p+vec3(0,e,0)),S(p-vec3(0,0,e))-S(p+vec3(0,0,e)))+1e-6);
  vec3 L=normalize(-rd+cU*0.5+cR*0.35);float dif=max(dot(n,L),0.0);float dif2=max(dot(n,normalize(-cU+cR*-0.4)),0.0);
  vec3 h=normalize(L-rd);float sp=pow(max(dot(n,h),0.0),28.0);
  float v=S(p+rd*e*1.5);
  vec3 base=mix(vec3(0.92,0.86,0.74),vec3(1.0,0.99,0.95),smoothstep(0.68,0.82,v));
  if(v>0.985)base=vec3(0.62,0.72,0.82);
  vec3 c=base*(0.22+0.72*dif+0.12*dif2)+vec3(0.22)*sp;
  float fog=clamp((hi-a)/(length(box)*1.2),0.0,1.0);
  o=vec4(mix(c,c*0.75,fog),1.);
}`;
function tc3d(cv,V){
  const gl=cv.getContext("webgl2",{antialias:false,preserveDrawingBuffer:true});if(!gl)return null;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x;};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,TC_VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,TC_FS));gl.linkProgram(pg);
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pg));
  gl.useProgram(pg);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const lp=gl.getAttribLocation(pg,"p");gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
  /* reduz para no máximo 256 por eixo */
  const f=Math.max(1,Math.ceil(Math.max(V.nx,V.ny,V.nz)/256));const tx=Math.floor(V.nx/f),ty=Math.floor(V.ny/f),tz=Math.floor(V.nz/f);
  const data=new Uint8Array(tx*ty*tz);const v=V.v,nx=V.nx,ny=V.ny;const r3=V.r3d||[-1024,3056],r0=r3[0],rk=255/(r3[1]-r3[0]);const nrm=hu=>Math.max(0,Math.min(1,(hu-r0)/(r3[1]-r3[0])));
  for(let k=0;k<tz;k++)for(let j=0;j<ty;j++)for(let i=0;i<tx;i++){let s=0,c=0;for(let dk=0;dk<f;dk++)for(let dj=0;dj<f;dj++)for(let di=0;di<f;di++){s+=v[(i*f+di)+nx*((j*f+dj)+ny*(k*f+dk))];c++;}
    const hu=s/c;data[i+tx*(j+ty*k)]=Math.max(0,Math.min(255,(hu-r0)*rk));}
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,tx,ty,tz,0,gl.RED,gl.UNSIGNED_BYTE,data);
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(p=>gl.texParameteri(gl.TEXTURE_3D,p,gl.LINEAR));
  [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R].forEach(p=>gl.texParameteri(gl.TEXTURE_3D,p,gl.CLAMP_TO_EDGE));
  const ex=[V.nx*V.h[0],V.ny*V.h[1],V.nz*V.h[2]],m=Math.max(...ex),box=ex.map(x=>x/m);
  const U=n=>gl.getUniformLocation(pg,n);
  const st={yaw:0.0,pitch:0.12,dist:1.75,thr:nrm(500),mode:0,win:[nrm(0),nrm(2600)]};
  const render=()=>{const dpr=Math.min(2,window.devicePixelRatio||1);const W=cv.clientWidth||300,H=cv.clientHeight||300;const sc=Math.min(1,700/Math.max(W,H))*dpr;
    const w=Math.max(1,Math.round(W*sc)),h=Math.max(1,Math.round(H*sc));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    gl.viewport(0,0,w,h);
    const cy=Math.cos(st.yaw),sy=Math.sin(st.yaw),cp=Math.cos(st.pitch),sp=Math.sin(st.pitch);
    const F=[sy*cp,cy*cp,-sp];const P=[-F[0]*st.dist,-F[1]*st.dist,-F[2]*st.dist];
    let R=[F[1]*1-F[2]*0,F[2]*0-F[0]*1,0];/* F x Z */R=[F[1],-F[0],0];const rl=Math.hypot(...R)||1;R=R.map(x=>x/rl);
    const Up=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]];
    gl.uniform3fv(U("box"),box);gl.uniform3fv(U("cP"),P);gl.uniform3fv(U("cF"),F);gl.uniform3fv(U("cR"),R);gl.uniform3fv(U("cU"),Up);
    gl.uniform1f(U("asp"),w/h);gl.uniform1f(U("thr"),st.thr);gl.uniform1f(U("steps"),Math.min(880,Math.round(Math.max(tx,ty,tz)*1.7)));gl.uniform1f(U("zoom"),1.9);
    gl.uniform1i(U("mode"),st.mode);gl.uniform2f(U("win"),st.win[0],st.win[1]);gl.uniform1i(U("vol"),0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);};
  let raf=0;const pede=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render();});};
  const pts=new Map();let d0=0;
  const down=e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const [a,b]=[...pts.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);}e.preventDefault();};
  const move=e=>{if(!pts.has(e.pointerId))return;const old=pts.get(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===1){st.yaw+=(e.clientX-old[0])*0.01;st.pitch=Math.max(-1.45,Math.min(1.45,st.pitch+(e.clientY-old[1])*0.01));}
    else if(pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0)st.dist=Math.max(1.1,Math.min(5,st.dist*d0/d));d0=d;}pede();};
  const up=e=>{pts.delete(e.pointerId);};
  const wheel=e=>{e.preventDefault();st.dist=Math.max(1.1,Math.min(5,st.dist*(e.deltaY>0?1.08:0.93)));pede();};
  cv.addEventListener("pointerdown",down);cv.addEventListener("pointermove",move);cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);cv.addEventListener("wheel",wheel,{passive:false});
  cv.style.touchAction="none";
  return {render:pede,lim(hu){st.thr=nrm(hu);},janela(wl,ww){st.win=[nrm(wl-ww/2),nrm(wl+ww/2)];},modo(m){st.mode=m==="mip"?1:m==="vol"?2:0;},girar(y,p){st.yaw=y;st.pitch=p;pede();},
    destroy(){cancelAnimationFrame(raf);cv.removeEventListener("pointerdown",down);cv.removeEventListener("pointermove",move);cv.removeEventListener("wheel",wheel);const lx=gl.getExtension("WEBGL_lose_context");if(lx)lx.loseContext();}};
}

/* ---------- leitor DICOM (sem compressão), tudo no próprio aparelho ---------- */
const TC_VRL=new Set(["OB","OD","OF","OL","OW","SQ","UC","UR","UT","UN","OV","SV","UV"]);
const TC_TAGS={"00020010":"ts","00280010":"rows","00280011":"cols","00280100":"bits","00280103":"rep","00280030":"px","00180050":"esp","00180088":"entre","00200032":"pos","00200037":"ori","00200013":"inst","00281052":"inter","00281053":"incl","00280008":"frames","00280002":"amostras","00080060":"mod","0020000E":"serie"};
function tcDicom(buf){
  const dv=new DataView(buf);const n=buf.byteLength;let off=0;
  const temDICM=n>132&&dv.getUint8(128)===68&&dv.getUint8(129)===73&&dv.getUint8(130)===67&&dv.getUint8(131)===77;if(temDICM)off=132;
  const out={};let ts=temDICM?null:"1.2.840.10008.1.2";
  const txt=(o,l)=>{let s="";for(let i=0;i<l;i++){const c=dv.getUint8(o+i);if(c)s+=String.fromCharCode(c);}return s.trim();};
  const tagHex=(g,e)=>(g.toString(16).padStart(4,"0")+e.toString(16).padStart(4,"0")).toUpperCase();
  const lerEl=(o,expl)=>{if(o+8>n)return null;const g=dv.getUint16(o,true),e=dv.getUint16(o+2,true);
    if(g===0xFFFE)return {g,e,vr:null,len:dv.getUint32(o+4,true),d:o+8};
    if(expl){const vr=String.fromCharCode(dv.getUint8(o+4),dv.getUint8(o+5));if(TC_VRL.has(vr))return {g,e,vr,len:dv.getUint32(o+8,true),d:o+12};return {g,e,vr,len:dv.getUint16(o+6,true),d:o+8};}
    return {g,e,vr:null,len:dv.getUint32(o+4,true),d:o+8};};
  const UNDEF=0xFFFFFFFF;
  const pularSeq=(o,expl)=>{while(o<n){const el=lerEl(o,expl);if(!el)return n;
      if(el.g===0xFFFE&&el.e===0xE0DD)return el.d;
      if(el.g===0xFFFE&&el.e===0xE000){o=el.len===UNDEF?pularItem(el.d,expl):el.d+el.len;continue;}
      return n;}return n;};
  const pularItem=(o,expl)=>{while(o<n){const el=lerEl(o,expl);if(!el)return n;if(el.g===0xFFFE&&el.e===0xE00D)return el.d;
      o=el.len===UNDEF?pularSeq(el.d,expl):el.d+el.len;}return n;};
  let o=off;
  while(o<n){const meta=dv.getUint16(o,true)===0x0002;const expl=meta?true:ts!=="1.2.840.10008.1.2";
    const el=lerEl(o,expl);if(!el)break;
    const key=tagHex(el.g,el.e);
    if(key==="7FE00010"){if(el.len===UNDEF)throw new Error("comprimido");out.pix={o:el.d,len:el.len};break;}
    if(el.len===UNDEF){o=pularSeq(el.d,expl);continue;}
    const nome=TC_TAGS[key];
    if(nome){if(["rows","cols","bits","rep","amostras"].includes(nome))out[nome]=el.len>=2?dv.getUint16(el.d,true):0;
      else out[nome]=txt(el.d,el.len);
      if(nome==="ts"){ts=out.ts.replace(/\0/g,"");}}
    o=el.d+el.len;
    if(meta&&dv.getUint16(o,true)!==0x0002&&!ts)ts="1.2.840.10008.1.2.1";}
  out.ts=ts||"1.2.840.10008.1.2";out.buf=buf;
  return out;}
const TC_TS_OK=new Set(["1.2.840.10008.1.2","1.2.840.10008.1.2.1"]);
async function tcLerDicom(files,prog){
  const lidos=[];let compr=0,semPix=0;
  for(let i=0;i<files.length;i++){const f=files[i];if(i%20===0&&prog)prog(`Lendo ${i+1} de ${files.length} arquivos…`);
    if(f.size<200)continue;let d;try{d=tcDicom(await f.arrayBuffer());}catch(e){if(/comprimido/.test(e.message))compr++;continue;}
    if(!d.pix||!d.rows){semPix++;continue;}if(!TC_TS_OK.has(d.ts)){compr++;continue;}if((d.amostras||1)!==1)continue;lidos.push(d);}
  if(!lidos.length)throw new Error(compr?"As imagens deste exame estão comprimidas (JPEG ou JPEG 2000), e o caderno só lê DICOM sem compressão. No programa do tomógrafo, exporte de novo escolhendo DICOM sem compressão.":"Não encontrei imagens DICOM nos arquivos escolhidos. Escolha os arquivos dos cortes (em geral, todos os arquivos da pasta do exame).");
  /* fica com a série que tem mais imagens */
  const series={};lidos.forEach(d=>{const k=d.serie||"s";(series[k]=series[k]||[]).push(d);});
  let S=Object.values(series).sort((a,b)=>b.reduce((s,d)=>s+(+d.frames||1),0)-a.reduce((s,d)=>s+(+d.frames||1),0))[0];
  const d0=S[0];const rows=d0.rows,cols=d0.cols;S=S.filter(d=>d.rows===rows&&d.cols===cols);
  const nums=s=>(s||"").split("\\").map(Number);
  const ori=nums(d0.ori);const rn=ori.length===6?[ori[1]*ori[5]-ori[2]*ori[4],ori[2]*ori[3]-ori[0]*ori[5],ori[0]*ori[4]-ori[1]*ori[3]]:[0,0,1];
  const px=nums(d0.px);const sx=px[1]||px[0]||1,sy=px[0]||1;
  let fatias=[];
  S.forEach(d=>{const fr=+d.frames||1;const bpp=(d.bits||16)/8;const plano=rows*cols*bpp;
    const p=nums(d.pos);const z=p.length===3?p[0]*rn[0]+p[1]*rn[1]+p[2]*rn[2]:(+d.inst||0);
    for(let f=0;f<fr;f++)fatias.push({d,off:d.pix.o+f*plano,z:fr>1?f:z,inst:+d.inst||0});});
  const temPos=S.every(d=>nums(d.pos).length===3)&&S.length>1;
  fatias.sort((a,b)=>temPos?a.z-b.z:a.inst-b.inst||a.z-b.z);
  let sz=+d0.entre||+d0.esp||sx;
  if(temPos&&fatias.length>1){const ds=[];for(let i=1;i<fatias.length;i++)ds.push(Math.abs(fatias[i].z-fatias[i-1].z));ds.sort((a,b)=>a-b);const med=ds[ds.length>>1];if(med>0.01)sz=med;}
  /* reduz exames muito grandes para caber na memória do aparelho */
  let f=1;while(Math.max(cols,rows,fatias.length)/f>384||(cols/f)*(rows/f)*(fatias.length/f)>48e6)f++;
  const nx=Math.floor(cols/f),ny=Math.floor(rows/f),nz=Math.floor(fatias.length/f);
  if(prog)prog(`Montando o volume (${nx} × ${ny} × ${nz})…`);
  const V=tcNovoVol(nx,ny,nz,1,0,0,0);V.h=[sx*f,sy*f,sz*f];V.fonte="dicom";V.nome=`Exame aberto (${fatias.length} cortes)`;V.mod=d0.mod||"";
  const v=V.v;
  for(let k=0;k<nz;k++){const acc=new Float32Array(nx*ny);
    for(let dk=0;dk<f;dk++){const fa=fatias[k*f+dk];const d=fa.d;const dv=new DataView(d.buf);const bits=d.bits||16,sig=d.rep===1;
      const sl=+d.incl||1,ic=+d.inter||0;
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let s=0;for(let dj=0;dj<f;dj++)for(let di=0;di<f;di++){const q=(j*f+dj)*cols+(i*f+di);
        const raw=bits===8?dv.getUint8(fa.off+q):sig?dv.getInt16(fa.off+q*2,true):dv.getUint16(fa.off+q*2,true);s+=raw;}
        acc[i+nx*j]+=(s/(f*f))*sl+ic;}}
    for(let q=0;q<nx*ny;q++)v[q+nx*ny*k]=Math.max(-32768,Math.min(32767,Math.round(acc[q]/f)));
    if(k%24===0&&prog){prog(`Montando o volume: ${Math.round(k/nz*100)}%`);await new Promise(r=>setTimeout(r,0));}}
  return V;}

/* ---------- integração com o caderno ---------- */
TC.inst=[];
function tcAbrir(el,o){const x=tcViewer(el,o);x.el=el;TC.inst.push(x);return x;}
function tcLimpar(){TC.inst=TC.inst.filter(x=>{if(x.el&&x.el.isConnected)return true;try{x.destroy();}catch(e){}return false;});}
function tcWidget(el,s){tcAbrir(el,{compacto:true,caso:s.caso||"normal",vista:s.vista||"ax",vistas:s.vistas,alvo:s.alvo,lim3d:s.lim3d});}
