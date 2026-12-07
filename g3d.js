"use strict";
/* ===== Modelos 3D das aulas: motor WebGL próprio, sem bibliotecas ===== */
const G3={inst:[]};
/* ---- matrizes 4x4 (coluna principal) ---- */
const g3M={
  id(){return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];},
  mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;},
  persp(f,as,n,fa){const t=1/Math.tan(f/2);return [t/as,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0];},
  look(e,c,u){let z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]];let l=Math.hypot(...z);z=z.map(x=>x/l);let x=[u[1]*z[2]-u[2]*z[1],u[2]*z[0]-u[0]*z[2],u[0]*z[1]-u[1]*z[0]];l=Math.hypot(...x)||1;x=x.map(v=>v/l);
    const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
    return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1];},
  trans(x,y,z){const m=g3M.id();m[12]=x;m[13]=y;m[14]=z;return m;},
  rotX(a){const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];},
  rotY(a){const c=Math.cos(a),s=Math.sin(a);return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];},
  rotZ(a){const c=Math.cos(a),s=Math.sin(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];},
  ap(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];}
};
const g3v={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cr:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nor:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];}};
/* ---- geometria ---- */
function g3Geo(){return {p:[],n:[],i:[]};}
function g3Tubo(P,ra,rb,o){o=o||{};const seg=o.seg||20,g=g3Geo(),ref0=o.ref||[0,0,1];
  const fr=P.map((c,k)=>{const a=P[Math.max(0,k-1)],b=P[Math.min(P.length-1,k+1)];const T=g3v.nor(g3v.sub(b,a));let ref=ref0;if(Math.abs(g3v.dot(T,ref))>0.92)ref=[0,1,0];
    const U=g3v.nor(g3v.cr(ref,T)),Vv=g3v.cr(T,U);return {c,T,U,V:Vv};});
  fr.forEach((f,k)=>{const a=typeof ra==="function"?ra(k/(P.length-1)):ra[k]??ra,b=typeof rb==="function"?rb(k/(P.length-1)):rb[k]??rb;
    for(let j=0;j<seg;j++){const t=j/seg*Math.PI*2,ct=Math.cos(t),st=Math.sin(t);const d=g3v.add(g3v.mul(f.U,a*ct),g3v.mul(f.V,b*st));
      g.p.push(...g3v.add(f.c,d));g.n.push(...g3v.nor(g3v.add(g3v.mul(f.U,ct/Math.max(a,1e-3)),g3v.mul(f.V,st/Math.max(b,1e-3)))));}});
  for(let k=0;k<P.length-1;k++)for(let j=0;j<seg;j++){const a=k*seg+j,b=k*seg+(j+1)%seg,c=a+seg,d=b+seg;g.i.push(a,c,b,b,c,d);}
  const tampa=(k,s)=>{const f=fr[k];const ci=g.p.length/3;g.p.push(...f.c);g.n.push(...g3v.mul(f.T,s));for(let j=0;j<seg;j++){const a=k*seg+j,b=k*seg+(j+1)%seg;s<0?g.i.push(ci,b,a):g.i.push(ci,a,b);}};
  if(o.tampa!==false){tampa(0,-1);tampa(P.length-1,1);}
  return g;}
function g3Elip(c,r,o){o=o||{};const la=o.la||18,lo=o.lo||28,g=g3Geo(),e=o.e||1;
  const sp=(x,ex)=>Math.sign(x)*Math.pow(Math.abs(x),ex);
  for(let i=0;i<=la;i++){const th=i/la*Math.PI-Math.PI/2;for(let j=0;j<=lo;j++){const ph=j/lo*Math.PI*2;
    const x=sp(Math.cos(th),e)*sp(Math.cos(ph),e),y=sp(Math.cos(th),e)*sp(Math.sin(ph),e),z=sp(Math.sin(th),e);
    g.p.push(c[0]+r[0]*x,c[1]+r[1]*y,c[2]+r[2]*z);g.n.push(...g3v.nor([x/r[0],y/r[1],z/r[2]]));}}
  for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const a=i*(lo+1)+j,b=a+1,c2=a+lo+1,d=c2+1;g.i.push(a,b,c2,b,d,c2);}
  return g;}
/* polígono 2D (u,v) extrudado na espessura, num plano dado por origem O, eixos E1 (u), E2 (v) e normal Nn */
function g3Prisma(poly,O,E1,E2,Nn,esp){const g=g3Geo();const n=poly.length;
  const P=(u,v,w)=>g3v.add(g3v.add(g3v.add(O,g3v.mul(E1,u)),g3v.mul(E2,v)),g3v.mul(Nn,w));
  /* ear clipping */
  const idx=[...Array(n).keys()];let area=0;for(let a=0,b=n-1;a<n;b=a++)area+=(poly[b][0]*poly[a][1]-poly[a][0]*poly[b][1]);const ccw=area>0;
  const tri=[];const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let guard=0;while(idx.length>3&&guard++<500){let cut=false;for(let k=0;k<idx.length;k++){const ia=idx[(k+idx.length-1)%idx.length],ib=idx[k],ic=idx[(k+1)%idx.length];const A=poly[ia],B=poly[ib],C=poly[ic];
      const cv=cross(A,B,C);if(ccw?cv<=0:cv>=0)continue;let dentro=false;for(const j of idx){if(j===ia||j===ib||j===ic)continue;const p=poly[j];const c1=cross(A,B,p),c2=cross(B,C,p),c3=cross(C,A,p);if(ccw?(c1>0&&c2>0&&c3>0):(c1<0&&c2<0&&c3<0)){dentro=true;break;}}
      if(dentro)continue;tri.push([ia,ib,ic]);idx.splice(k,1);cut=true;break;}if(!cut)break;}
  if(idx.length===3)tri.push(idx.slice());
  for(const s of [1,-1]){const b=g.p.length/3;poly.forEach(([u,v])=>{g.p.push(...P(u,v,s*esp));g.n.push(...g3v.mul(Nn,s));});
    tri.forEach(([a,c,d])=>{(s>0)===ccw?g.i.push(b+a,b+c,b+d):g.i.push(b+a,b+d,b+c);});}
  for(let a=0;a<n;a++){const b2=(a+1)%n;const [u1,v1]=poly[a],[u2,v2]=poly[b2];let nu=v2-v1,nv=-(u2-u1);if(!ccw){nu=-nu;nv=-nv;}const ln=Math.hypot(nu,nv)||1;
    const nn=g3v.nor(g3v.add(g3v.mul(E1,nu/ln),g3v.mul(E2,nv/ln)));const base=g.p.length/3;
    [[u1,v1,esp],[u2,v2,esp],[u2,v2,-esp],[u1,v1,-esp]].forEach(([u,v,w])=>{g.p.push(...P(u,v,w));g.n.push(...nn);});
    g.i.push(base,base+2,base+1,base,base+3,base+2);}
  return g;}
function g3Juntar(...gs){const g=g3Geo();gs.forEach(x=>{const b=g.p.length/3;g.p.push(...x.p);g.n.push(...x.n);x.i.forEach(i=>g.i.push(i+b));});return g;}
function g3Transf(g,m){const o=g3Geo();for(let k=0;k<g.p.length;k+=3){o.p.push(...g3M.ap(m,[g.p[k],g.p[k+1],g.p[k+2]]));const n=[m[0]*g.n[k]+m[4]*g.n[k+1]+m[8]*g.n[k+2],m[1]*g.n[k]+m[5]*g.n[k+1]+m[9]*g.n[k+2],m[2]*g.n[k]+m[6]*g.n[k+1]+m[10]*g.n[k+2]];o.n.push(...g3v.nor(n));}o.i=g.i.slice();return o;}
/* dente genérico com coroa para cima: centro da junção amelocementária em (0,0,0); x vestíbulo-lingual, y mésio-distal */
function g3Dente(W,L,H,R,nr){
  const coroa=g3Elip([0,0,H*0.45],[L/2,W/2,H*0.62],{e:0.62,la:14,lo:24});
  const corte=g3Geo();for(let k=0;k<coroa.p.length;k+=3){const z=coroa.p[k+2];coroa.p[k+2]=Math.max(z,-0.4);}
  const raizes=[];const rs=nr===1?[[0,0]]:nr===2?[[0,-W*0.25],[0,W*0.25]]:[[-L*0.18,-W*0.24],[-L*0.18,W*0.24],[L*0.22,0]];
  rs.forEach(([x,y])=>{const pts=[];for(let k=0;k<=8;k++){const t=k/8;pts.push([x*(1+t*0.25),y*(1+t*0.25),-t*R]);}
    raizes.push(g3Tubo(pts,t=>Math.max(0.35,(nr===1?L*0.38:L*0.3)*(1-t*0.8)),t=>Math.max(0.35,(nr===1?W*0.36:W*0.17)*(1-t*0.8)),{seg:14,ref:[1,0,0]}));});
  return {coroa,raiz:g3Juntar(...raizes)};}

/* ---- malhas pré-calculadas (data/g3): anatomia esculpida, com oclusão ambiente embutida ---- */
G3.dir="data/g3/";G3.cache={};
function g3B64(t){t=t.replace(/\s+/g,"");const s=atob(t),n=s.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=s.charCodeAt(i);return u.buffer;}
function g3Baixar(nome){if(G3.cache[nome])return G3.cache[nome];
  const pr=(async()=>{const r=await fetch(G3.dir+nome+".txt");if(!r.ok)throw new Error("modelo indisponível");
    let buf=g3B64(await r.text());const b=new Uint8Array(buf);
    if(b[0]===0x1f&&b[1]===0x8b){if(typeof DecompressionStream==="undefined")throw new Error("sem descompressão");buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();}
    const nh=new DataView(buf).getUint32(0,true);const cab=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,nh)));const b0=4+nh;
    cab.meshes.forEach(x=>{const q=new Int16Array(buf,b0+x.p,x.nv*3),n8=new Int8Array(buf,b0+x.n,x.nv*3),a8=new Uint8Array(buf,b0+x.a,x.nv);
      const I=x.i32?new Uint32Array(buf,b0+x.i,x.ni):new Uint16Array(buf,b0+x.i,x.ni);
      const p=new Float32Array(x.nv*3),n=new Float32Array(x.nv*3),a=new Float32Array(x.nv);for(let k=0;k<x.nv*3;k++){p[k]=q[k]/50;n[k]=n8[k]/127;}for(let k=0;k<x.nv;k++)a[k]=a8[k]/255;
      x.g={p,n,a,i:Uint32Array.from(I)};});
    return cab;})();
  G3.cache[nome]=pr;pr.catch(()=>{delete G3.cache[nome];});return pr;}
/* curva suave em 3D (Catmull-Rom) */
function g3Suave(P,n){const o=[];for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)];
  for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;o.push([0,1,2].map(c=>0.5*((2*p1[c])+(-p0[c]+p2[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t2+(-p0[c]+3*p1[c]-3*p2[c]+p3[c])*t3)));}}
  o.push(P[P.length-1].slice());return o;}

/* ---- visualizador ---- */
const G3_VS=`#version 300 es
in vec3 p;in vec3 n;in float ao;uniform mat4 mvp,mo;out vec3 vn;out vec3 vp;out float va;void main(){vn=mat3(mo)*n;vec4 w=mo*vec4(p,1.);vp=w.xyz;va=ao;gl_Position=mvp*vec4(p,1.);}`;
const G3_FS=`#version 300 es
precision highp float;in vec3 vn;in vec3 vp;in float va;uniform vec3 cor,eye;uniform float alfa,sel,brilho;out vec4 o;
void main(){vec3 n=normalize(vn);vec3 v=normalize(eye-vp);if(dot(n,v)<0.0)n=-n;
  vec3 base=pow(cor,vec3(2.2));float a=clamp(va,0.0,1.0);float a2=a*a;
  float hemi=0.5+0.5*n.z;vec3 amb=mix(vec3(0.16,0.17,0.20),vec3(0.46,0.44,0.40),hemi)*mix(0.35,1.0,a2);
  vec3 L1=normalize(v*0.55+vec3(0.35,0.15,0.80));float nl=dot(n,L1);float d1=max(nl,0.0);float wr=max((nl+0.4)/1.4,0.0);
  vec3 L2=normalize(-v*0.2+vec3(-0.65,0.35,-0.25));float d2=max(dot(n,L2),0.0);
  vec3 h=normalize(L1+v);float fr=0.04+0.96*pow(1.0-max(dot(h,v),0.0),5.0);
  float sp=pow(max(dot(n,h),0.0),brilho)*fr*(brilho>40.0?2.2:1.0);
  float rim=pow(1.0-max(dot(n,v),0.0),3.0);
  vec3 c=base*(amb+vec3(1.0,0.96,0.90)*mix(d1,wr,0.45)*0.95*mix(0.6,1.0,a)+vec3(0.50,0.58,0.72)*d2*0.32)
    +vec3(1.0)*sp*0.55*a+vec3(0.55,0.62,0.75)*rim*0.18*a;
  c=pow(c,vec3(1.0/2.2));
  c=mix(c,vec3(0.06,0.75,0.62),sel*0.5)+vec3(0.1,0.9,0.75)*rim*sel*0.55;
  o=vec4(c,alfa);}`;
function g3Viewer(cv,meshes,o){o=o||{};
  const gl=cv.getContext("webgl2",{antialias:true,premultipliedAlpha:false});if(!gl)return null;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x;};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,G3_VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,G3_FS));gl.linkProgram(pg);gl.useProgram(pg);
  const U=n=>gl.getUniformLocation(pg,n);const lp=gl.getAttribLocation(pg,"p"),ln=gl.getAttribLocation(pg,"n"),la=gl.getAttribLocation(pg,"ao");
  const up=m=>{if(m.vao)return;m.vao=gl.createVertexArray();gl.bindVertexArray(m.vao);
    const b1=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b1);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.g.p),gl.STATIC_DRAW);gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,3,gl.FLOAT,false,0,0);
    const b2=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b2);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.g.n),gl.STATIC_DRAW);gl.enableVertexAttribArray(ln);gl.vertexAttribPointer(ln,3,gl.FLOAT,false,0,0);
    const b3=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b3);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.g.i instanceof Uint32Array?m.g.i:new Uint32Array(m.g.i),gl.STATIC_DRAW);m.nI=m.g.i.length;m.bufs=[b1,b2,b3];
    if(la>=0){if(m.g.a){const b4=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b4);gl.bufferData(gl.ARRAY_BUFFER,m.g.a,gl.STATIC_DRAW);gl.enableVertexAttribArray(la);gl.vertexAttribPointer(la,1,gl.FLOAT,false,0,0);m.bufs.push(b4);}
      else{gl.disableVertexAttribArray(la);gl.vertexAttrib1f(la,0.92);}}
    gl.bindVertexArray(null);};
  meshes.forEach(m=>{m.mo=m.mo||g3M.id();up(m);});
  const st={yaw:o.yaw??0.5,pitch:o.pitch??0.25,dist:o.dist||120,alvo:o.alvo||[0,0,0],sel:null,xray:false};
  let VP=null,eye=[0,0,0];
  const render=()=>{const dpr=Math.min(2,window.devicePixelRatio||1);const W=cv.clientWidth||300,H=cv.clientHeight||225;const w=Math.round(W*dpr),h=Math.round(H*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
    gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
    const cy=Math.cos(st.yaw),sy=Math.sin(st.yaw),cp=Math.cos(st.pitch),sp=Math.sin(st.pitch);
    eye=[st.alvo[0]+st.dist*cp*sy,st.alvo[1]-st.dist*cp*cy,st.alvo[2]+st.dist*sp];
    VP=g3M.mul(g3M.persp(0.62,w/h,st.dist*0.05,st.dist*6),g3M.look(eye,st.alvo,[0,0,1]));
    gl.uniform3fv(U("eye"),eye);
    const lista=meshes.filter(m=>!m.oculto);
    const transp=m=>(m.alfa!=null&&m.alfa<1)||(st.xray&&m.osso);
    const des=m=>{gl.bindVertexArray(m.vao);gl.uniformMatrix4fv(U("mvp"),false,g3M.mul(VP,m.mo));gl.uniformMatrix4fv(U("mo"),false,m.mo);gl.uniform3fv(U("cor"),m.cor);gl.uniform1f(U("brilho"),m.brilho||24);if(la>=0&&!m.g.a)gl.vertexAttrib1f(la,0.92);
      gl.uniform1f(U("alfa"),st.xray&&m.osso?0.26:(m.alfa??1));gl.uniform1f(U("sel"),st.sel&&m.zona===st.sel?1:0);gl.drawElements(gl.TRIANGLES,m.nI,gl.UNSIGNED_INT,0);};
    gl.disable(gl.BLEND);gl.depthMask(true);lista.filter(m=>!transp(m)).forEach(des);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    lista.filter(transp).map(m=>{const c=g3M.ap(m.mo,m.c||[0,0,0]);return [m,Math.hypot(c[0]-eye[0],c[1]-eye[1],c[2]-eye[2])];}).sort((a,b)=>b[1]-a[1]).forEach(([m])=>des(m));
    gl.depthMask(true);gl.bindVertexArray(null);};
  meshes.forEach(m=>{let s=[0,0,0];const n=m.g.p.length/3;for(let k=0;k<m.g.p.length;k+=3){s[0]+=m.g.p[k];s[1]+=m.g.p[k+1];s[2]+=m.g.p[k+2];}m.c=s.map(x=>x/n);});
  let raf=0;const pede=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render();});};
  /* clique: raio contra triângulos */
  const pick=(cx,cy)=>{if(!VP)return null;const r=cv.getBoundingClientRect();const x=(cx-r.left)/r.width*2-1,y=1-(cy-r.top)/r.height*2;
    const inv=g3Inv(VP);const a=g3Unp(inv,x,y,-1),b=g3Unp(inv,x,y,1);const d=g3v.nor(g3v.sub(b,a));let best=null,bt=1e9;
    meshes.forEach(m=>{if(m.oculto||!m.zona)return;if(st.xray&&m.osso)return;const P=m.g.p,I=m.g.i;
      for(let k=0;k<I.length;k+=3){const v0=g3M.ap(m.mo,[P[I[k]*3],P[I[k]*3+1],P[I[k]*3+2]]),v1=g3M.ap(m.mo,[P[I[k+1]*3],P[I[k+1]*3+1],P[I[k+1]*3+2]]),v2=g3M.ap(m.mo,[P[I[k+2]*3],P[I[k+2]*3+1],P[I[k+2]*3+2]]);
        const e1=g3v.sub(v1,v0),e2=g3v.sub(v2,v0),h=g3v.cr(d,e2),aa=g3v.dot(e1,h);if(Math.abs(aa)<1e-9)continue;const f=1/aa,s=g3v.sub(a,v0),u=f*g3v.dot(s,h);if(u<0||u>1)continue;const q=g3v.cr(s,e1),v=f*g3v.dot(d,q);if(v<0||u+v>1)continue;const t=f*g3v.dot(e2,q);if(t>0&&t<bt){bt=t;best=m.zona;}}});
    return best;};
  const pts=new Map();let d0=0,mov=0,ini=null;
  const down=e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);mov=0;ini=[e.clientX,e.clientY];if(pts.size===2){const [a,b]=[...pts.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);}e.preventDefault();};
  const move=e=>{if(!pts.has(e.pointerId))return;const old=pts.get(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);mov+=Math.abs(e.clientX-old[0])+Math.abs(e.clientY-old[1]);
    if(pts.size===1){st.yaw-=(e.clientX-old[0])*0.01;st.pitch=Math.max(-1.4,Math.min(1.4,st.pitch+(e.clientY-old[1])*0.01));}
    else if(pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0)st.dist=Math.max(o.dmin||20,Math.min(o.dmax||400,st.dist*d0/d));d0=d;}pede();};
  const upE=e=>{const um=pts.size===1;pts.delete(e.pointerId);if(um&&mov<6&&o.onPick){const z=pick(e.clientX,e.clientY);if(z)o.onPick(z);}};
  const wheel=e=>{e.preventDefault();st.dist=Math.max(o.dmin||20,Math.min(o.dmax||400,st.dist*(e.deltaY>0?1.08:0.93)));pede();};
  cv.addEventListener("pointerdown",down);cv.addEventListener("pointermove",move);cv.addEventListener("pointerup",upE);cv.addEventListener("pointercancel",e=>pts.delete(e.pointerId));cv.addEventListener("wheel",wheel,{passive:false});cv.style.touchAction="none";
  const trocar=(m,g)=>{if(m.vao){gl.deleteVertexArray(m.vao);m.bufs.forEach(b=>gl.deleteBuffer(b));m.vao=null;}m.g=g;up(m);};
  return {render:pede,st,trocar,sel(z){st.sel=z;pede();},xray(b){st.xray=b;pede();},vista(y,p){st.yaw=y;st.pitch=p;pede();},
    destroy(){cancelAnimationFrame(raf);meshes.forEach(m=>{if(m.vao){gl.deleteVertexArray(m.vao);m.bufs.forEach(b=>gl.deleteBuffer(b));m.vao=null;}});const lx=gl.getExtension("WEBGL_lose_context");if(lx)lx.loseContext();}};
}
function g3Inv(m){const a=m,inv=new Array(16);
  inv[0]=a[5]*a[10]*a[15]-a[5]*a[11]*a[14]-a[9]*a[6]*a[15]+a[9]*a[7]*a[14]+a[13]*a[6]*a[11]-a[13]*a[7]*a[10];
  inv[4]=-a[4]*a[10]*a[15]+a[4]*a[11]*a[14]+a[8]*a[6]*a[15]-a[8]*a[7]*a[14]-a[12]*a[6]*a[11]+a[12]*a[7]*a[10];
  inv[8]=a[4]*a[9]*a[15]-a[4]*a[11]*a[13]-a[8]*a[5]*a[15]+a[8]*a[7]*a[13]+a[12]*a[5]*a[11]-a[12]*a[7]*a[9];
  inv[12]=-a[4]*a[9]*a[14]+a[4]*a[10]*a[13]+a[8]*a[5]*a[14]-a[8]*a[6]*a[13]-a[12]*a[5]*a[10]+a[12]*a[6]*a[9];
  inv[1]=-a[1]*a[10]*a[15]+a[1]*a[11]*a[14]+a[9]*a[2]*a[15]-a[9]*a[3]*a[14]-a[13]*a[2]*a[11]+a[13]*a[3]*a[10];
  inv[5]=a[0]*a[10]*a[15]-a[0]*a[11]*a[14]-a[8]*a[2]*a[15]+a[8]*a[3]*a[14]+a[12]*a[2]*a[11]-a[12]*a[3]*a[10];
  inv[9]=-a[0]*a[9]*a[15]+a[0]*a[11]*a[13]+a[8]*a[1]*a[15]-a[8]*a[3]*a[13]-a[12]*a[1]*a[11]+a[12]*a[3]*a[9];
  inv[13]=a[0]*a[9]*a[14]-a[0]*a[10]*a[13]-a[8]*a[1]*a[14]+a[8]*a[2]*a[13]+a[12]*a[1]*a[10]-a[12]*a[2]*a[9];
  inv[2]=a[1]*a[6]*a[15]-a[1]*a[7]*a[14]-a[5]*a[2]*a[15]+a[5]*a[3]*a[14]+a[13]*a[2]*a[7]-a[13]*a[3]*a[6];
  inv[6]=-a[0]*a[6]*a[15]+a[0]*a[7]*a[14]+a[4]*a[2]*a[15]-a[4]*a[3]*a[14]-a[12]*a[2]*a[7]+a[12]*a[3]*a[6];
  inv[10]=a[0]*a[5]*a[15]-a[0]*a[7]*a[13]-a[4]*a[1]*a[15]+a[4]*a[3]*a[13]+a[12]*a[1]*a[7]-a[12]*a[3]*a[5];
  inv[14]=-a[0]*a[5]*a[14]+a[0]*a[6]*a[13]+a[4]*a[1]*a[14]-a[4]*a[2]*a[13]-a[12]*a[1]*a[6]+a[12]*a[2]*a[5];
  inv[3]=-a[1]*a[6]*a[11]+a[1]*a[7]*a[10]+a[5]*a[2]*a[11]-a[5]*a[3]*a[10]-a[9]*a[2]*a[7]+a[9]*a[3]*a[6];
  inv[7]=a[0]*a[6]*a[11]-a[0]*a[7]*a[10]-a[4]*a[2]*a[11]+a[4]*a[3]*a[10]+a[8]*a[2]*a[7]-a[8]*a[3]*a[6];
  inv[11]=-a[0]*a[5]*a[11]+a[0]*a[7]*a[9]+a[4]*a[1]*a[11]-a[4]*a[3]*a[9]-a[8]*a[1]*a[7]+a[8]*a[3]*a[5];
  inv[15]=a[0]*a[5]*a[10]-a[0]*a[6]*a[9]-a[4]*a[1]*a[10]+a[4]*a[2]*a[9]+a[8]*a[1]*a[6]-a[8]*a[2]*a[5];
  const det=a[0]*inv[0]+a[1]*inv[4]+a[2]*inv[8]+a[3]*inv[12];return inv.map(x=>x/det);}
function g3Unp(inv,x,y,z){const v=[inv[0]*x+inv[4]*y+inv[8]*z+inv[12],inv[1]*x+inv[5]*y+inv[9]*z+inv[13],inv[2]*x+inv[6]*y+inv[10]*z+inv[14],inv[3]*x+inv[7]*y+inv[11]*z+inv[15]];return [v[0]/v[3],v[1]/v[3],v[2]/v[3]];}

/* ---- cores ---- */
const G3C={osso:[0.90,0.84,0.72],dente:[0.97,0.96,0.92],raiz:[0.93,0.86,0.70],temporal:[0.86,0.80,0.69],canal:[0.95,0.74,0.24],nervo:[0.98,0.86,0.32],musc:[0.80,0.42,0.38],disco:[0.52,0.72,0.84],retro:[0.86,0.58,0.55]};
/* ---- versões com malhas anatômicas (pré-calculadas) ---- */
function g3DeCab(cab){const ms=cab.meshes.map(x=>({g:x.g,cor:G3C[x.cor]||G3C.osso,zona:x.zona||undefined,osso:!!x.osso,brilho:x.brilho,papel:x.papel}));
  (cab.tubos||[]).forEach(t=>ms.push({g:g3Tubo(g3Suave(t.pts,5),t.r,t.r,{seg:14}),cor:G3C[t.cor]||G3C.canal,zona:t.zona,canal:!!t.canal,brilho:34}));return ms;}
async function g3MandibulaHD(){const cab=await g3Baixar("mandibula");return {ms:g3DeCab(cab),alvo:cab.alvo,dist:cab.dist,yaw:cab.yaw,pitch:cab.pitch};}
async function g3TerceiroHD(){const cab=await g3Baixar("terceiro");
  return {ms:g3DeCab(cab),alvo:cab.alvo,dist:cab.dist,yaw:cab.yaw,pitch:cab.pitch,xray:cab.xray,
    vistas:[["Vestibular",-(Math.PI/2+0.2),0.15],["Oclusal",-Math.PI/2,1.35],["Lingual",Math.PI/2+0.2,0.15]]};}
async function g3AtmHD(){const cab=await g3Baixar("atm");const M=g3Atm();
  const c=cab.meshes.find(x=>x.papel==="condilo"),t=cab.meshes.find(x=>x.papel==="temporal");
  if(c){M.atm.condilo.g=c.g;M.atm.condilo.brilho=c.brilho;}
  const mt=M.ms.find(x=>x.zona==="temporal");if(t&&mt){mt.g=t.g;mt.brilho=t.brilho;mt.cor=G3C.temporal;}
  return M;}
/* ---- mandíbula inteira, com as regiões de Dingman e Natvig ---- */
function g3Mandibula(){
  const A=tcArcada();const smax=A.L[A.L.length-1]-A.mid-0.5;const ms=[];
  const raio=s=>({a:s<12?7.6-s*0.06:s>58?6.4-(s-58)*0.08:6.6,b:s<12?16:14,z:s<12?15:14});
  const seg=(s0,s1,lados,zona)=>{lados.forEach(l=>{const P=[],ra=[],rb=[];for(let s=s0;s<=s1+1e-6;s+=1){const ss=Math.min(s,s1);const p=tcArcPt(A,Math.abs(ss),ss<0?-1:l);const r=raio(Math.abs(ss));P.push([p.x,p.y,r.z]);ra.push(r.a);rb.push(r.b);}
    ms.push({g:g3Tubo(P,ra,rb,{seg:22,tampa:zona!=="corpo"&&zona!=="parassinfise"}),cor:G3C.osso,zona,osso:true});});};
  seg(-4,4,[1],"sinfise");seg(4,14,[-1,1],"parassinfise");seg(14,54,[-1,1],"corpo");seg(54,smax,[-1,1],"angulo");
  const phi=0.16;
  const poli={angulo:[[-13.6,18],[15.5,18],[13,8],[4,0],[-10,2]],ramo:[[-13.6,18],[15.5,18],[19,32],[19.8,50],[14,52],[4,50],[-4,52],[-11,46],[-12.6,30]],
    coronoide:[[-12.6,30],[-11,46],[-4,52],[-3,60],[-8,64],[-12,40]],condilo:[[4,50],[14,52],[19.8,50],[20,58],[18,66],[12,66],[9,57],[3,53]]};
  const ramos=[];
  for(const l of [-1,1]){const O=[l*38.5,58,0],E1=[l*Math.sin(phi),Math.cos(phi),0],E2=[0,0,1],Nn=[Math.cos(phi)*l,-Math.sin(phi),0];ramos.push({O,E1,Nn});
    Object.entries(poli).forEach(([z,pp])=>ms.push({g:g3Prisma(pp,O,E1,E2,Nn,3.4),cor:G3C.osso,zona:z,osso:true}));
    const c=g3v.add(g3v.add(O,g3v.mul(E1,15)),g3v.mul(Nn,-1));ms.push({g:g3Elip([c[0],c[1],68],[10,4.6,5.5]),cor:G3C.osso,zona:"condilo",osso:true});}
  /* processo alveolar */
  for(const l of [-1,1]){const P=[];for(let s=0;s<=62;s+=1.5){const p=tcArcPt(A,s,l);P.push([p.x,p.y,27.2]);}ms.push({g:g3Tubo(P,5.9,2.4,{seg:16}),cor:G3C.osso,zona:"alveolar",osso:true});}
  /* dentes */
  const DI=[[3,5.4,6,9,12,1],[9,5.8,6.2,9,12.5,1],[15.5,7,7.6,10,16,1],[22.5,7,8,8,14,1],[29.5,7.2,8.2,8,14,1],[38.5,11,10.4,7.5,13,2],[49.5,10.4,10,7.2,12.5,2],[60,10,9.6,7,11.5,2]];
  for(const l of [-1,1])DI.forEach(([s,W,L,H,R,nr])=>{const p=tcArcPt(A,s,l);const m=[p.nx,p.ny,0,0,p.tx,p.ty,0,0,0,0,1,0,p.x,p.y,28,1];const d=g3Dente(W,L,H,R,nr);
    ms.push({g:g3Transf(g3Juntar(d.coroa,d.raiz),m),cor:G3C.dente});});
  /* canal mandibular */
  for(const l of [-1,1]){const R=ramos[l<0?0:1];const pa=s=>{const p=tcArcPt(A,s,l);return [p.x-p.nx*0.6,p.y-p.ny*0.6];};
    const f=g3v.add(g3v.add(R.O,g3v.mul(R.E1,-1)),g3v.mul(R.Nn,-2.2));const M=tcArcPt(A,24,l);
    const P=[[f[0],f[1],33],[...pa(64),16],[...pa(56),12],[...pa(48),10.5],[...pa(38),10],[...pa(30),10.5],[...pa(25),12],[M.x+M.nx*6.8,M.y+M.ny*6.8,15.5]];
    const sm=[];for(let i=0;i<P.length-1;i++)for(let k=0;k<4;k++){const t=k/4;sm.push(P[i].map((v,c)=>v+(P[i+1][c]-v)*t));}sm.push(P[P.length-1]);
    ms.push({g:g3Tubo(sm,1.3,1.3,{seg:10}),cor:G3C.canal,canal:true});}
  return {ms,alvo:[0,30,34],dist:180,yaw:0.55,pitch:0.32};}
/* ---- terceiro molar inferior e canal (lado direito, visto de perto) ---- */
function g3Terceiro(){const ms=[];
  const P=[];for(let y=-36;y<=16;y+=2)P.push([0,y,14]);
  ms.push({g:g3Tubo(P,7,14,{seg:24}),cor:G3C.osso,osso:true,zona:"osso"});
  ms.push({g:g3Prisma([[6,20],[12,42],[18,62],[30,64],[34,40],[32,14],[24,2],[10,0],[4,6]],[0,0,0],[0,1,0],[0,0,1],[1,0,0],3.6),cor:G3C.osso,osso:true,zona:"osso"});
  const dente=(W,L,H,R,nr,M,zc,zr)=>{const d=g3Dente(W,L,H,R,nr);ms.push({g:g3Transf(d.coroa,M),cor:G3C.dente,zona:zc});ms.push({g:g3Transf(d.raiz,M),cor:[0.97,0.94,0.86],zona:zr});};
  dente(11,10.4,7.5,13,2,g3M.trans(0,-26,28),"primeiro","primeiro");dente(10.4,10,7.2,12.5,2,g3M.trans(0,-13.5,28),"segundo","segundo");
  dente(10,9.6,7,11.5,2,g3M.mul(g3M.trans(0,2.5,20),g3M.rotX(0.74)),"coroa","raizes");
  const C=[[-1,-38,10],[-1,-20,10],[-1,-4,10.2],[-1,6,10.6],[-1.4,14,13],[-2,20,19],[-2.6,25,28]];
  const sm=[];for(let i=0;i<C.length-1;i++)for(let k=0;k<4;k++){const t=k/4;sm.push(C[i].map((v,c)=>v+(C[i+1][c]-v)*t));}sm.push(C[C.length-1]);
  ms.push({g:g3Tubo(sm,1.4,1.4,{seg:12}),cor:G3C.canal,zona:"canal"});
  const Ln=[[-10,34,40],[-9.6,22,33],[-9.2,10,29.5],[-9,2,28],[-8.6,-10,22],[-6.5,-28,12]];const sl=[];for(let i=0;i<Ln.length-1;i++)for(let k=0;k<4;k++){const t=k/4;sl.push(Ln[i].map((v,c)=>v+(Ln[i+1][c]-v)*t));}sl.push(Ln[Ln.length-1]);
  ms.push({g:g3Tubo(sl,1.05,1.05,{seg:10}),cor:G3C.nervo,zona:"lingual"});
  return {ms,alvo:[0,-6,20],dist:95,yaw:Math.PI/2+0.25,pitch:0.18,xray:true};}
/* ---- ATM: côndilo, disco e eminência, com a abertura animada ---- */
function g3Atm(){const ms=[];
  const fundo=tcSpline([[-34,8],[-26,6],[-18,3.6],[-12,2.2],[-8,4],[-4,8.5],[0,11.8],[4,11],[7,7.5],[10,3.2],[12,3.6],[15,9],[18,12]],5);
  const poly=[...fundo,[18,19],[-34,17]];
  ms.push({g:g3Prisma(poly,[0,0,0],[0,1,0],[0,0,1],[1,0,0],11),cor:[0.84,0.79,0.69],zona:"temporal",osso:true});
  const cab=g3Elip([0,0,0],[10,4.6,5],{la:20,lo:30});
  const col=g3Tubo([[0,0.6,-2.5],[0,1.2,-10],[0,2,-22]],[4.6,4.9,5.6],[3,3.2,3.6],{seg:18});
  const ramo=g3Prisma([[-2.5,-18],[6.5,-18],[9,-44],[-11,-44]],[0,0,0],[0,1,0],[0,0,1],[1,0,0],3);
  const condilo={g:g3Juntar(cab,col,ramo),cor:G3C.osso,zona:"condilo"};ms.push(condilo);
  const pti={g:g3Tubo([[0,-3.8,-1.5],[-3,-16,-2.5],[-6,-30,-4]],2.6,2.2,{seg:12}),cor:G3C.musc,zona:"pterigoide"};ms.push(pti);
  /* disco: casca sobre o côndilo, com banda anterior, zona intermediária fina e banda posterior */
  const dg=g3Geo();const NX=14,NF=26;const espes=f=>0.85+1.75*Math.exp(-(((f-0.33)/0.36)**2))+1.15*Math.exp(-(((f+1.08)/0.24)**2));
  const pt=(x,f,t)=>{const k=Math.sqrt(Math.max(0.04,1-(x/10.2)**2));const y=4.6*k*Math.sin(f),z=5*k*Math.cos(f);const n=g3v.nor([x/100,y/21,z/25]);return g3v.add([x,y,z],g3v.mul(n,0.15+t));};
  for(const lado of [0,1]){const b=dg.p.length/3;for(let i=0;i<=NX;i++){const x=-8.6+17.2*i/NX;const tap=1-Math.pow(Math.abs(x)/9.2,4);
      for(let j=0;j<=NF;j++){const f=-1.5+2.45*j/NF;const t=lado?espes(f)*tap:0;const p=pt(x,f,t);dg.p.push(...p);const n=g3v.nor([p[0]/100,p[1]/21,p[2]/25]);dg.n.push(...(lado?n:g3v.mul(n,-1)));}}
    for(let i=0;i<NX;i++)for(let j=0;j<NF;j++){const a=b+i*(NF+1)+j,c=a+NF+1;dg.i.push(a,c,a+1,a+1,c,c+1);}}
  const disco={g:dg,cor:G3C.disco,zona:"disco"};ms.push(disco);
  const pts={g:g3Tubo([[0,-5.6,2.6],[-3,-16,2.4],[-6,-30,2]],1.7,1.5,{seg:10}),cor:G3C.musc,zona:"pterigoide"};ms.push(pts);
  const retro={g:g3Geo(),cor:G3C.retro,zona:"retro",alfa:0.85};ms.push(retro);
  return {ms,alvo:[0,-7,-2],dist:78,yaw:Math.PI/2,pitch:0.08,atm:{condilo,disco,pti,pts,retro}};}
function g3AtmPose(M,vw,modo,t){
  const a=0.42*Math.min(1,t/0.35);let s=Math.max(0,(t-0.35)/0.65);
  if(modo==="semred")s=Math.min(s,0.16);if(modo==="luxacao")s=s*1.45;
  const C=s<=1?[0,-13.5*s,4.2-7.2*Math.sin(s*Math.PI/2)]:[0,-13.5-12*(s-1),-3+4*(s-1)];
  const Mc=g3M.mul(g3M.trans(...C),g3M.rotX(a));M.condilo.mo=Mc;M.pti.mo=Mc;
  let Md=g3M.mul(g3M.trans(...C),g3M.rotX(a*0.15));let solto=false;
  if(modo==="comred"&&t<0.3){Md=g3M.mul(g3M.trans(0,-5.4,2.6),g3M.rotX(-0.55));solto=true;}
  if(modo==="semred"){Md=g3M.mul(g3M.trans(0,-6.8,1.4),g3M.rotX(-0.7));solto=true;}
  M.disco.mo=Md;M.pts.mo=Md;
  /* tecido retrodiscal: faixa entre a banda posterior do disco e o processo pós-glenoide */
  const g=g3Geo();for(let i=0;i<=6;i++){const x=-7+14*i/6;const a1=g3M.ap(Md,[x,4.4,3.4]),b1=g3M.ap(Md,[x,4.0,2.0]);const a2=[x,12.4,4.2],b2=[x,11.2,1.2];
    [a1,b1,a2,b2].forEach(p=>{g.p.push(...p);g.n.push(1,0,0);});}
  for(let i=0;i<6;i++){const b=i*4,c=b+4;g.i.push(b,b+2,c,c,b+2,c+2,b+1,c+1,b+3,c+1,c+3,b+3,b,c,b+1,b+1,c,c+1);}
  vw.trocar(M.retro,g);
  return {solto,abertura:Math.round(t*100)};}

/* ---- widget das aulas ---- */
const G3_MOD={mandibula:()=>g3MandibulaHD().catch(e=>{console.warn(e);return g3Mandibula();}),terceiro:()=>g3TerceiroHD().catch(e=>{console.warn(e);return g3Terceiro();}),atm:()=>g3AtmHD().catch(e=>{console.warn(e);return g3Atm();})};
const G3_VISTAS={mandibula:[["Frente",0,0.15],["Lado",Math.PI/2,0.1],["De cima",0,1.35],["Por dentro",Math.PI,0.35]],
  terceiro:[["Vestibular",Math.PI/2+0.2,0.15],["Oclusal",Math.PI/2,1.35],["Lingual",-Math.PI/2-0.2,0.15]],atm:[["Lado",Math.PI/2,0.05],["Oblíqua",Math.PI/2+0.7,0.35],["De frente",0.02,0.1]]};
function g3Limpar(){G3.inst=G3.inst.filter(x=>{if(x.el&&x.el.isConnected)return true;try{x.destroy();}catch(e){}return false;});}
function g3Widget(el,s){
  el.innerHTML=`<div class="g3box"><div class="tcload" style="color:var(--muted)">Carregando o modelo 3D…</div></div>`;
  Promise.resolve(G3_MOD[s.modelo]()).then(mod=>{if(el.isConnected)g3Montar(el,s,mod);});}
function g3Montar(el,s,mod){
  const zonas=s.zonas||[];let sel=zonas.length?zonas[0].k:null;const VIS=mod.vistas||G3_VISTAS[s.modelo];
  const atm=s.modelo==="atm";let modo="normal",t=0,play=null;
  el.innerHTML=`<div class="wgrid g3v"><div>
      <div class="g3box"><canvas class="g3cv nosw" aria-label="Modelo 3D: arraste para girar, use dois dedos ou a roda do mouse para aproximar"></canvas><span class="g3dica">Arraste para girar · aproxime com dois dedos</span></div>
      <div class="chips g3ctl">${VIS.map((v,i)=>`<button class="chip" data-vi="${i}">${v[0]}</button>`).join("")}${atm?"":`<button class="chip ${mod.xray?"on":""}" id="g3x" aria-pressed="${!!mod.xray}">Ver por dentro</button>`}</div>
      ${atm?`<div class="chips g3ctl">${[["normal","Normal"],["comred","Com redução"],["semred","Sem redução"],["luxacao","Luxação"]].map(([k,l])=>`<button class="chip ${k===modo?"on":""}" data-md="${k}">${l}</button>`).join("")}</div>
        <div class="g3ab"><button class="btn small" id="g3play">Abrir e fechar</button><label class="tcl" style="color:inherit">Abertura <input type="range" id="g3t" min="0" max="100" value="0"></label></div>`:""}
      ${zonas.length?`<div class="chips" role="group" aria-label="${esc(s.titulo)}">${zonas.map(z=>`<button class="chip ${z.k===sel?"on":""}" data-z="${z.k}" aria-pressed="${z.k===sel}">${esc(z.nome)}</button>`).join("")}</div>`:""}</div>
    <div class="winfo" aria-live="polite"><span class="pill pri">No modelo</span><h3 id="g3n"></h3><p style="margin:0" id="g3d"></p><p class="muted" id="g3e" style="margin:10px 0 0;font-size:14px"></p></div></div>`;
  const cv=el.querySelector(".g3cv");
  const mostrar=()=>{const z=zonas.find(x=>x.k===sel);el.querySelector("#g3n").textContent=z?z.nome:"";el.querySelector("#g3d").textContent=z?z.texto:"";
    el.querySelectorAll("[data-z]").forEach(b=>{b.classList.toggle("on",b.dataset.z===sel);b.setAttribute("aria-pressed",b.dataset.z===sel);});if(vw)vw.sel(sel);};
  let vw=null;
  try{vw=g3Viewer(cv,mod.ms,{alvo:mod.alvo,dist:mod.dist,yaw:mod.yaw,pitch:mod.pitch,dmin:mod.dist*0.35,dmax:mod.dist*2.5,onPick:z=>{if(zonas.some(x=>x.k===z)){sel=z;mostrar();}}});}catch(e){vw=null;}
  if(!vw){el.querySelector(".g3box").innerHTML=`<div class="tcload" style="color:var(--muted)">Este aparelho não tem WebGL 2, necessário para o modelo 3D.</div>`;}
  else{if(mod.xray)vw.xray(true);G3.inst.push({el,destroy(){if(play)cancelAnimationFrame(play);vw.destroy();}});}
  el.querySelectorAll("[data-z]").forEach(b=>b.onclick=()=>{sel=b.dataset.z;mostrar();});
  el.querySelectorAll("[data-vi]").forEach(b=>b.onclick=()=>{const v=VIS[+b.dataset.vi];if(vw)vw.vista(v[1],v[2]);});
  const bx=el.querySelector("#g3x");if(bx)bx.onclick=()=>{const on=bx.getAttribute("aria-pressed")!=="true";bx.setAttribute("aria-pressed",on);bx.classList.toggle("on",on);if(vw)vw.xray(on);};
  if(atm&&vw){const ex=el.querySelector("#g3e"),rg=el.querySelector("#g3t");
    const TX={normal:"O côndilo gira nos primeiros milímetros e depois desliza para a frente pela eminência, com o disco acompanhando sobre ele.",
      comred:"Boca fechada: disco à frente. No meio da abertura, o côndilo passa sobre a banda posterior e o disco volta para cima dele: é o estalido.",
      semred:"O disco fica preso à frente e o côndilo não consegue deslizar: a abertura para cedo.",luxacao:"O côndilo passa à frente da eminência e fica preso ali."};
    const pose=()=>{const r=g3AtmPose(mod.atm,vw,modo,t);vw.render();ex.textContent=`${TX[modo]} Abertura: ${r.abertura}%.${modo==="comred"?(r.solto?" Disco ainda à frente.":" Disco reduzido (já sobre o côndilo)."):""}`;rg.value=Math.round(t*100);};
    el.querySelectorAll("[data-md]").forEach(b=>b.onclick=()=>{modo=b.dataset.md;el.querySelectorAll("[data-md]").forEach(x=>x.classList.toggle("on",x===b));pose();});
    rg.oninput=()=>{t=rg.value/100;if(play){cancelAnimationFrame(play);play=null;}pose();};
    el.querySelector("#g3play").onclick=()=>{if(play){cancelAnimationFrame(play);play=null;return;}const t0=performance.now();const t1=t;
      const step=now=>{const k=((now-t0)/3600)%1;t=k<0.5?k*2:2-k*2;pose();if(!el.isConnected){play=null;return;}play=requestAnimationFrame(step);};play=requestAnimationFrame(step);};
    pose();}
  mostrar();if(vw)vw.render();
}
