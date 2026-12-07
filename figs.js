"use strict";
/* Figuras interativas das aulas da residência.
   Cada figura recebe sel (a zona escolhida) ou null (capa: tudo à mostra) e devolve um <svg> de 640 x 400.
   Elementos clicáveis ficam em <g class="fz" data-z="chave">. */
const FGM=["bad","ink","pri","muted","ok","warn","odo"].map(c=>`<marker id="fm-${c}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--${c})"/></marker>`).join("");
const FIGS={};
function fgZ(k,sel,inner){return `<g class="fz${sel==null?" all":k===sel?" on":""}" data-z="${k}">${inner}</g>`;}
function fgSvg(lbl,inner,defs){return `<svg viewBox="0 0 640 400" role="img" aria-label="${lbl}"><defs>${FGM}${defs||""}</defs>${inner}</svg>`;}
const fgMir=s=>`${s}<g transform="matrix(-1 0 0 1 640 0)">${s}</g>`;
const fgT=(x,y,t,an,cls)=>`<text class="${cls||"zt"}" x="${x}" y="${y}"${an&&an!=="start"?` text-anchor="${an}"`:""}>${t}</text>`;
const fgP=(cls,d,st)=>`<path class="${cls}" d="${d}"${st?` style="${st}"`:""}/>`;
const fgA=(d,c,w,dash)=>`<path d="${d}" fill="none" style="stroke:var(--${c||"pri"});marker-end:url(#fm-${c||"pri"})${dash?";stroke-dasharray:"+dash:""}" stroke-width="${w||3}" stroke-linecap="round"/>`;
const fgA2=(d,c,w)=>`<path d="${d}" fill="none" style="stroke:var(--${c||"pri"});marker-start:url(#fm-${c||"pri"});marker-end:url(#fm-${c||"pri"})" stroke-width="${w||2}" stroke-linecap="round"/>`;
const fgE=(cls,cx,cy,rx,ry,st)=>`<ellipse class="${cls}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${st?` style="${st}"`:""}/>`;
const fgX=(x,y,r,c)=>`<path d="M${x-r} ${y-r}L${x+r} ${y+r}M${x+r} ${y-r}L${x-r} ${y+r}" style="stroke:var(--${c||"bad"})" stroke-width="3.2" stroke-linecap="round"/>`;
function figWidget(el,s){
  let sel=s.zonas[0].k;
  const F=FIGS[s.fig];
  const draw=()=>{
    const z=s.zonas.find(x=>x.k===sel)||s.zonas[0];
    el.innerHTML=`<div class="wgrid"><div><div class="wfig">${F(sel)}</div>
      <div class="chips" role="group" aria-label="${esc(s.titulo)}">${s.zonas.map(x=>`<button class="chip ${x.k===sel?"on":""}" data-z="${x.k}" aria-pressed="${x.k===sel}">${esc(x.nome)}</button>`).join("")}</div></div>
      <div class="winfo" aria-live="polite"><span class="pill pri">Na figura</span><h3>${esc(z.nome)}</h3><p style="margin:0">${esc(z.texto)}</p></div></div>`;
    el.querySelectorAll("[data-z]").forEach(b=>b.addEventListener("click",()=>{const k=b.getAttribute("data-z");if(s.zonas.some(x=>x.k===k)){sel=k;draw();}}));
  };
  draw();
}

/* ---------- dentes ---------- */
/* molar inferior com a coroa para cima; centro da linha cervical em (0,0), largura 96 */
const FG_MOLAR_R="M-46 -4C-46 40 -44 82 -36 116C-32 124 -22 122 -20 114C-16 84 -10 50 -2 24Q0 20 2 24C10 50 16 84 22 112C24 120 34 122 36 114C44 80 46 40 46 -4Z";
const FG_MOLAR_C="M-48 0C-50 -20 -50 -40 -44 -52C-40 -60 -30 -62 -24 -56C-18 -64 -8 -64 -2 -56C4 -64 14 -64 20 -56C26 -62 38 -60 44 -52C50 -40 50 -20 48 0Z";
function fgMolar(x,y,rot,sc,o){o=o||{};
  return `<g transform="translate(${x} ${y}) rotate(${rot||0}) scale(${sc||1})"${o.st?` style="${o.st}"`:""}>
  <path class="raiz" d="${FG_MOLAR_R}" style="opacity:1"/>${o.polpa?`<path class="polpa" d="M-26 -30C-26 -42 26 -42 26 -30L26 -6C20 -2 -20 -2 -26 -6Z"/><path d="M-20 -4C-22 40 -26 80 -29 110M20 -4C22 40 25 80 28 108" fill="none" style="stroke:var(--bad)" stroke-opacity=".45" stroke-width="3"/>`:""}
  <path class="dente" d="${FG_MOLAR_C}"/></g>`;}
/* dente unirradicular (incisivo em corte sagital): vestibular à esquerda, coroa para cima, ápice em y=150 */
const FG_INC_R="M-24 -4C-22 50 -12 110 0 150C12 110 22 50 24 -4Z";
const FG_INC_C="M-24 0C-26 -30 -14 -64 -4 -76L4 -76C12 -62 22 -30 24 0Z";
function fgInc(x,y,rot,o){o=o||{};
  return `<g transform="translate(${x} ${y}) rotate(${rot||0})"${o.st?` style="${o.st}"`:""}>
  <path class="raiz" d="${FG_INC_R}" style="opacity:1"/>${o.polpa!==false?`<path class="polpa" d="M-7 -38C-6 -50 6 -50 7 -38L6 0C4 50 2 110 0 140C-2 110 -4 50 -6 0Z"/>`:""}
  <path class="dente" d="${FG_INC_C}"/></g>`;}

/* ---------- crânio de frente (metade esquerda espelhada) ---------- */
const FG_CF_OUT="M320 12C254 12 204 42 191 96C184 126 184 152 188 172L176 190C168 200 170 220 186 228C193 262 196 300 201 330C205 350 216 362 238 372C264 384 292 391 320 392";
const FG_ORB="M234 117C254 107 292 108 303 119C313 130 312 168 304 182C294 195 250 197 234 187C221 177 220 129 234 117Z";
const FG_PIR="M320 198C309 199 302 213 298 229C294 245 297 258 307 263L320 263";
function fgDentesF(){
  const up=[[304,320,286,318],[291,304,288,314],[279,291,284,318,1],[269,279,290,315],[260,269,292,314],[248,260,296,313]];
  const lo=[[308,320,312,336],[297,308,312,335],[286,297,310,334,1],[276,286,311,332],[266,276,311,330],[254,266,310,328]];
  const sup=up.map(([a,b,t,e,c])=>c?`<path class="dente" d="M${a} ${t}L${a} ${e-8}Q${(a+b)/2} ${e+2} ${b} ${e-8}L${b} ${t}Z"/>`:`<path class="dente" d="M${a} ${t}L${a} ${e-5}Q${a} ${e} ${a+4} ${e}L${b-4} ${e}Q${b} ${e} ${b} ${e-5}L${b} ${t}Z"/>`).join("");
  const inf=lo.map(([a,b,t,g,c])=>c?`<path class="dente" d="M${a} ${g}L${a} ${t+7}Q${(a+b)/2} ${t-3} ${b} ${t+7}L${b} ${g}Z"/>`:`<path class="dente" d="M${a} ${g}L${a} ${t+4}Q${a} ${t} ${a+4} ${t}L${b-4} ${t}Q${b} ${t} ${b} ${t+4}L${b} ${g}Z"/>`).join("");
  return inf+sup;
}
function fgCranioF(o){o=o||{};
  const half=`<path class="osf" d="${FG_CF_OUT}Z"/>`+
    `<path class="cav" d="${FG_ORB}"/>`+
    fgP("sut","M284 150C276 156 262 160 250 160")+fgP("sut","M250 175C266 177 284 173 296 166")+`<circle cx="292" cy="146" r="3" style="fill:var(--bone-line)" opacity=".5"/>`+
    `<path class="cavf" d="${FG_PIR}Z"/>`+fgP("oss",FG_PIR)+
    fgP("sut","M309 127L320 129")+fgP("sut","M307 133C305 160 303 182 304 198")+
    fgP("sut","M224 127L210 131")+fgP("sut","M253 193C249 206 245 222 241 238")+fgP("sut","M192 178C200 190 200 212 190 226")+
    fgP("sut","M248 314C232 312 214 306 198 298")+
    fgE("forame",265,212,6,4.5)+fgE("forame",264,107,3.6,2.6)+fgP("fino","M257 111C259 105 269 105 271 111")+fgE("forame",266,352,6,4.5)+
    fgP("oss",FG_CF_OUT);
  return fgMir(half+(o.dentes===false?"":fgDentesF()))+`<path class="fino" d="M320 204L320 262"/>`;
}

/* ---------- maxila e mandíbula de perfil (coordenadas da mandíbula, reduzidas) ---------- */
const FG_JW="translate(76 128) scale(.74)";
const fgYo=x=>139+(x-62)*.08;
function fgDentesSup(skip){skip=skip||[];
  const U=[[46,68,34,"i",6],[69,87,30,"i",4],[89,113,38,"c",2],[117,143,30,"p",0],[147,173,30,"p",0],[178,224,28,"m",0],[229,271,27,"m",0],[276,314,25,"m",0]];
  const r=n=>Math.round(n*10)/10;
  return U.map(([a,b,h,t,ex],i)=>{if(skip.includes(i))return "";const xm=(a+b)/2,ye=r(fgYo(xm)+ex),yt=r(ye-h-14),w=b-a;
    if(t==="c")return `<path class="dente" d="M${a} ${yt}L${a} ${r(ye-h*.45)}Q${a+2} ${r(ye-h*.12)} ${xm} ${ye}Q${b-2} ${r(ye-h*.12)} ${b} ${r(ye-h*.45)}L${b} ${yt}Z"/>`;
    const dip=t==="m"?5:t==="p"?4:1.5;
    return `<path class="dente" d="M${a} ${yt}L${a} ${r(ye-8)}Q${a} ${ye} ${r(a+w*.3)} ${ye}Q${xm} ${r(ye-dip)} ${r(b-w*.3)} ${ye}Q${b} ${ye} ${b} ${r(ye-8)}L${b} ${yt}Z"/>`;}).join("");
}
const FG_SK="M26 -220C30 -190 34 -168 44 -150C36 -130 22 -108 8 -86C18 -70 30 -50 34 -32C30 -14 22 10 4 40C20 48 30 56 34 70C40 86 44 98 46 110L68 112L113 117L178 121L224 124L271 129L314 134C328 136 340 130 346 116C350 100 350 80 352 56C354 40 360 30 372 28L500 30C510 30 516 34 520 40C526 28 540 22 552 22C566 22 576 28 580 36C586 44 596 58 600 70C604 90 610 104 618 106C628 96 650 60 680 20C720 -40 760 -120 780 -220Z";
const FG_ZIG="M184 -66C220 -60 256 -64 278 -74C288 -100 292 -128 298 -150C308 -146 314 -138 316 -126C314 -100 314 -80 320 -62C350 -46 410 -34 470 -26C500 -22 516 -18 526 -10C530 4 530 18 524 28C500 32 430 30 380 30C340 32 308 46 286 60C262 76 244 90 232 100C222 80 214 50 206 20C200 -8 192 -36 184 -66Z";
/* raízes dos dentes inferiores (mesmas posições do dentesSVG) */
const FG_DI=[[62,80,30,"i",62],[81,99,30,"i",62],[101,123,36,"c",84],[127,153,30,"p",70],[157,183,30,"p",70],[188,232,27,"m",64],[237,279,26,"m",62],[284,324,24,"m",56]];
const fgYc=x=>168+(x-64)*.0659;
function fgRaizesInf(skip,cls){skip=skip||[];const r=n=>Math.round(n*10)/10;
  return FG_DI.map(([a,b,h,t,L],i)=>{if(skip.includes(i))return "";const xm=(a+b)/2,yb=r(fgYc(xm)+5),w=b-a;
    const one=(cx,hw,len)=>`<path class="${cls||"raiz"}" d="M${r(cx-hw)} ${yb}C${r(cx-hw)} ${r(yb+len*.5)} ${r(cx-hw*.5)} ${r(yb+len*.9)} ${r(cx)} ${r(yb+len)}C${r(cx+hw*.5)} ${r(yb+len*.9)} ${r(cx+hw)} ${r(yb+len*.5)} ${r(cx+hw)} ${yb}Z"/>`;
    if(t==="m")return one(a+w*.27,w*.17,L)+one(b-w*.27,w*.16,L-4);
    return one(xm,w*.34,L);}).join("");
}
function fgDentesInf(skip){skip=skip||[];
  const r=n=>Math.round(n*10)/10;
  return FG_DI.map(([a,b,h,t],i)=>{if(skip.includes(i))return "";const xm=(a+b)/2,yb=r(fgYc(xm)+7),top=r(yb-h-7),w=b-a;
    if(t==="c")return `<path class="dente" d="M${a} ${yb}L${a} ${r(top+h*.45)}Q${a+2} ${r(top+h*.12)} ${xm} ${top}Q${b-2} ${r(top+h*.12)} ${b} ${r(top+h*.45)}L${b} ${yb}Z"/>`;
    const dip=t==="m"?5:t==="p"?4:1.5;
    return `<path class="dente" d="M${a} ${yb}L${a} ${r(top+8)}Q${a} ${top} ${r(a+w*.3)} ${top}Q${xm} ${r(top+dip)} ${r(b-w*.3)} ${top}Q${b} ${top} ${b} ${r(top+8)}L${b} ${yb}Z"/>`;}).join("");
}
/* mandíbula sozinha, em escala real (coordenadas do MAND_D) */
function fgMand(o){o=o||{};
  return `${fgDentesInf(o.skip)}<path class="osso" d="${MAND_D}"/>${o.raizes?fgRaizesInf(o.skipR||o.skip):""}
  <path class="canal" d="M470 175C430 210 400 250 340 268C280 284 220 280 178 268"/><ellipse class="forame" cx="170" cy="268" rx="7" ry="5"/>`;
}
/* perfil completo: crânio cortado em cima, maxila, zigoma e mandíbula */
function fgJaws(o){o=o||{};
  return `<g transform="${FG_JW}">${fgDentesSup(o.skipSup)}
  <path class="osf" d="${FG_SK}"/>
  ${o.seio!==false?`<ellipse cx="250" cy="30" rx="82" ry="46" class="trc" style="opacity:.7"/>`:""}
  ${o.raizesSup?o.raizesSup:""}
  <path class="oss" d="${FG_SK}"/>
  <path class="osf" d="${FG_ZIG}"/><path class="oss" d="${FG_ZIG}"/>
  <ellipse class="cav" cx="215" cy="-112" rx="58" ry="46"/><ellipse class="forame" cx="196" cy="-38" rx="7" ry="5"/>
  <circle class="cav" cx="604" cy="40" r="15"/>
  <path class="fino" d="M352 60C356 90 360 120 356 150" opacity=".7"/>
  ${o.antesMand||""}
  ${fgDentesInf(o.skipInf)}<path class="osso" d="${MAND_D}"/>${o.raizesInf?fgRaizesInf(o.skipInf):""}
  <path class="canal" d="M470 175C430 210 400 250 340 268C280 284 220 280 178 268"/><ellipse class="forame" cx="170" cy="268" rx="7" ry="5"/>
  ${o.extra||""}</g>`;
}
/* ponto em coordenadas da mandíbula -> coordenadas da figura */
const fgJx=x=>Math.round(76+x*.74),fgJy=y=>Math.round(128+y*.74);

/* ===== Bases da cirurgia ===== */
FIGS["face-pilares"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const lead=(x1,y1,x2,y2)=>`<path class="fino" d="M${x1} ${y1}L${x2} ${y2}" opacity=".45"/>`;
  return fgSvg("Crânio de frente: terços da face, pilares e forames",
    fgCranioF()+
    Z("tercos",`<path class="zf" d="M150 118L490 118M150 264L490 264" style="stroke:var(--pri)"/>${fgT(486,62,"terço superior")}${fgT(486,184,"terço médio")}${fgT(486,334,"terço inferior")}<path class="hit" d="M150 118L490 118M150 264L490 264"/>`)+
    Z("nasomax",fgMir(`<path class="zb" d="M302 268C296 242 298 214 306 196C309 170 307 140 306 118C306 100 304 86 300 70"/>`)+lead(344,226,480,222)+fgT(486,227,"nasomaxilar"))+
    Z("zigomax",fgMir(`<path class="zb" d="M250 300C246 276 242 256 238 236C232 214 226 196 224 180C222 160 222 140 222 124"/>`)+lead(404,270,480,280)+fgT(486,285,"zigomaticomaxilar"))+
    Z("forames",fgMir(`<path class="zf" d="M265 96L265 364" style="stroke:var(--pri);stroke-width:2"/><circle cx="264" cy="107" r="9" class="zd" fill="none" style="stroke:var(--pri)" stroke-width="2.5"/><circle cx="265" cy="212" r="11" class="zd" fill="none" style="stroke:var(--pri)" stroke-width="2.5"/><circle cx="266" cy="352" r="11" class="zd" fill="none" style="stroke:var(--pri)" stroke-width="2.5"/>`)+
      lead(150,107,252,107)+lead(150,212,252,212)+lead(150,352,253,352)+fgT(146,112,"supraorbital","end")+fgT(146,217,"infraorbital","end")+fgT(146,357,"mentual","end"))+
    Z("orbita",fgMir(`<path class="zb" d="M238 188C258 196 292 194 304 182C311 168 312 132 303 120" style="stroke:var(--bad)"/>`)+lead(150,160,232,176)+fgT(146,165,"assoalho","end"))
  );
};
FIGS["jaws-nervos"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const lead=(x1,y1,x2,y2)=>`<path class="fino" d="M${x1} ${y1}L${x2} ${y2}" opacity=".45"/>`;
  const geo=
    Z("ian",`<path class="zb" d="M474 168C430 210 400 250 340 268C280 284 220 280 178 268"/><ellipse cx="474" cy="168" rx="13" ry="10" fill="none" style="stroke:var(--pri);stroke-dasharray:4 3" stroke-width="2.5"/>
      <g class="zd"><path d="M250 98L462 160" style="stroke:#6B7B7E" stroke-width="3.5"/><rect x="150" y="72" width="104" height="22" rx="5" class="metal" transform="rotate(16 202 83)"/></g>`)+
    Z("lingual",`<path class="zb" d="M462 150C430 172 384 192 340 198C300 206 262 228 226 246" style="stroke-dasharray:2 14"/>`)+
    Z("bucal",`<path class="zb" d="M436 118C420 140 400 160 364 176C336 188 304 194 272 196"/>`)+
    Z("mentual",`<path class="zb" d="M170 268C150 258 134 248 118 238M170 268C150 270 130 272 110 274M170 268C152 282 136 294 124 306"/>`)+
    Z("asp",`<path class="zb" d="M392 6C372 28 354 48 342 68C322 90 292 100 262 104"/><circle cx="346" cy="64" r="11" fill="none" style="stroke:var(--pri);stroke-dasharray:4 3" stroke-width="2.5"/>`)+
    Z("infra",`<path class="zb" d="M300 -70C270 -66 232 -54 196 -38M196 -38C180 -48 166 -56 152 -62M196 -38C178 -30 162 -22 148 -14M196 -38C190 -20 184 -4 176 12"/>`);
  return fgSvg("Perfil da face com os nervos da anestesia",
    fgJaws({extra:geo})+
    Z("ian",lead(436,254,500,254)+fgT(504,259,"alveolar inferior"))+
    Z("lingual",lead(334,276,500,288)+fgT(504,293,"lingual"))+
    Z("bucal",lead(360,254,410,226)+lead(410,226,500,222)+fgT(504,227,"bucal"))+
    Z("mentual",lead(118,330,198,326)+fgT(112,335,"mentual","end"))+
    Z("asp",fgT(448,118,"alveolar superior"))+fgZ("asp",sel,fgT(448,136,"posterior")+lead(446,128,336,172))+
    Z("infra",lead(92,92,216,99)+fgT(86,97,"infraorbital","end"))
  );
};
function fgBox(x,y,w,h,linhas,o){o=o||{};const lh=o.lh||17,y0=y+h/2-(linhas.length-1)*lh/2+5;
  return `<rect class="cx" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"${o.st?` style="${o.st}"`:""}/>`+linhas.map((t,i)=>`<text class="${i===0&&!o.todas?"cxt":o.todas?"cxt":"cxs"}" x="${x+w/2}" y="${y0+i*lh}" text-anchor="middle">${t}</text>`).join("");}
FIGS["cascata"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const bloq=(x,y,w,t,an)=>`<path d="M${x-w/2} ${y}L${x+w/2} ${y}" style="stroke:var(--bad)" stroke-width="5" stroke-linecap="round"/>${fgT(an==="end"?x-w/2-8:x+w/2+8,y+5,t,an||"start","zt")}`;
  return fgSvg("Cascata do ácido araquidônico e onde agem os anti-inflamatórios",
    fgBox(205,10,230,40,["Fosfolipídios da membrana"],{todas:1})+
    fgA("M320 52L320 104","muted",3)+
    Z("pla2",`<rect class="za" x="150" y="56" width="340" height="46" rx="10"/>${fgT(330,76,"fosfolipase A2","start","lbl2")}${bloq(320,90,46,"corticoides","end")}`)+
    fgBox(205,108,230,40,["Ácido araquidônico"],{todas:1})+
    fgA("M282 150L130 214","muted",3)+fgA("M320 150L320 214","muted",3)+fgA("M358 150L520 214","muted",3)+
    Z("cox1",`<rect class="za" x="18" y="160" width="200" height="232" rx="14"/>${fgBox(40,218,160,42,["COX-1"],{todas:1})}${fgA("M120 262L120 298","muted",3)}${fgBox(28,302,184,80,["Prostaglandinas que","protegem estômago","e rim; tromboxano"],{todas:0,lh:18})}${bloq(176,190,40,"AINEs")}`)+
    Z("cox2",`<rect class="za" x="226" y="160" width="188" height="232" rx="14"/>${fgBox(240,218,160,42,["COX-2"],{todas:1})}${fgA("M320 262L320 298","muted",3)}${fgBox(234,302,172,80,["Prostaglandinas","da dor, da febre e","da inflamação"],{lh:18})}${bloq(320,182,40,"AINEs e coxibes")}`)+
    Z("lox",`<rect class="za" x="422" y="160" width="200" height="232" rx="14"/>${fgBox(440,218,170,42,["Lipoxigenase"],{todas:1})}${fgA("M525 262L525 298","muted",3)}${fgBox(436,302,178,80,["Leucotrienos:","broncoconstrição","e quimiotaxia"],{lh:18})}`)
  );
};
FIGS["pressao"]=function(sel){
  const cx=320,cy=322,R=178,r=112;
  const pt=(a,rad)=>[cx+rad*Math.cos(a*Math.PI/180),cy-rad*Math.sin(a*Math.PI/180)].map(n=>Math.round(n*10)/10);
  const arco=(a1,a2,cor,k)=>{const [x1,y1]=pt(a1,R),[x2,y2]=pt(a2,R),[x3,y3]=pt(a2,r),[x4,y4]=pt(a1,r);
    const on=sel==null||sel===k;return `<path d="M${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 0 0 ${x4} ${y4}Z" style="fill:${cor};opacity:${on?1:.28};stroke:var(--surface);stroke-width:3"/>`;};
  const seg=[["n",180,135,"#3E9C6C","abaixo de 140/90"],["e1",135,90,"#D8B03A","140 a 159 / 90 a 99"],["e2",90,45,"#DB7A2C","160 a 179 / 100 a 109"],["c",45,0,"var(--bad)","180/110 ou mais"]];
  const ang=(seg.find(s=>s[0]===sel)||seg[0]);const am=(ang[1]+ang[2])/2;const [nx,ny]=pt(am,R-18);
  return fgSvg("Mostrador da pressão arterial com as faixas de conduta",
    seg.map(([k,a1,a2,c,t])=>{const [lx,ly]=pt((a1+a2)/2,R+20);const an=lx<cx-20?"end":lx>cx+20?"start":"middle";
      return fgZ(k,sel,arco(a1,a2,c,k)+fgT(lx,ly+5,t,an))}).join("")+
    (sel!=null?`<path d="M${cx} ${cy}L${nx} ${ny}" style="stroke:var(--ink)" stroke-width="6" stroke-linecap="round"/>`:"")+
    `<circle cx="${cx}" cy="${cy}" r="16" style="fill:var(--ink)"/>`+fgT(cx,cy+46,"mmHg","middle","lbl2")
  );
};
function fgPessoa(j,cls){cls=cls||"pes";
  return `<path class="${cls}" d="${j.map(s=>"M"+s.join("L")).join("")}"/><circle class="${cls}h" cx="${j.cab[0]}" cy="${j.cab[1]}" r="23"/>`;}
function fgPes(pts,cab,cls){const j=pts;j.cab=cab;return fgPessoa(j,cls);}
FIGS["posicoes"]=function(sel){
  const k=sel||"sincope";const chao=`<path d="M30 340L610 340" style="stroke:var(--bone-line)" stroke-width="2" opacity=".5"/>`;
  let d="";
  if(k==="sincope")d=chao+`<rect x="440" y="250" width="110" height="90" rx="8" class="cx"/>`+
    fgPes([["170 316","330 316"],["330 316","420 286","520 244"],["200 324","300 326"]],[138,310])+
    fgA("M480 200L520 228","pri",3)+fgT(460,190,"pernas elevadas","middle")+fgT(250,372,"deitado, de barriga para cima","middle","lbl2");
  if(k==="dispneia")d=chao+`<path d="M410 120L410 300M250 262L414 262M262 262L262 340M400 262L400 340" style="stroke:var(--bone-line)" stroke-width="7" stroke-linecap="round" opacity=".55"/>`+
    fgPes([["370 158","372 252"],["372 252","282 252","282 334"],["368 176","330 218","292 230"]],[366,124])+fgT(470,190,"sentado, ereto","start");
  if(k==="heimlich")d=chao+fgPes([["262 114","262 230"],["262 230","248 334"],["262 230","280 334"],["262 140","236 190"]],[262,82])+
    fgPes([["340 112","336 234"],["336 234","326 336"],["336 234","356 336"],["336 136","300 176","262 194"]],[342,78],"pes2")+
    `<circle cx="258" cy="196" r="11" style="fill:#AFC2BD"/>`+fgA("M196 214L240 196","bad",3.5)+fgT(186,232,"para dentro e para cima","end");
  if(k==="lateral")d=chao+fgPes([["176 306","332 300"],["332 300","500 318"],["332 300","404 260","470 318"],["196 300","162 326"],["200 300","250 330"]],[146,300])+fgT(330,380,"decúbito lateral, cabeça apoiada","middle","lbl2");
  if(k==="pcr")d=chao+fgPes([["160 326","330 326"],["330 326","520 330"],["190 334","300 336"]],[128,320])+
    fgPes([["290 196","300 300"],["300 300","360 300","360 336"],["282 216","252 300"],["298 214","262 300"]],[286,162],"pes2")+
    fgA2("M222 240L222 296","bad",3)+fgT(212,262,"5 a 6 cm","end")+fgT(212,282,"100 a 120/min","end")+fgT(470,250,"superfície rígida","middle","lbl2");
  return fgSvg("Posição do paciente em cada emergência",d);
};
FIGS["retalhos"]=function(sel){
  const k=sel||"trapezoidal";
  const D=[[60,140,"i"],[140,226,"c"],[226,306,"p"],[306,386,"p"],[386,540,"m"]];
  const gum=x=>{for(const [a,b] of D){if(x>=a&&x<=b){const t=(x-a)/(b-a);return 150-Math.sin(t*Math.PI)*0+(-26*Math.sin(t*Math.PI))+0;}}return 150;};
  let crowns="",marg="M40 128";
  D.forEach(([a,b,t])=>{const m=(a+b)/2,top=t==="c"?44:t==="i"?56:62;
    crowns+=t==="c"?`<path class="dente" d="M${a+4} 186L${a+4} 86Q${m} ${top-18} ${b-4} 86L${b-4} 186Z"/>`:`<path class="dente" d="M${a+4} 186L${a+4} ${top+14}Q${a+4} ${top} ${a+18} ${top}L${b-18} ${top}Q${b-4} ${top} ${b-4} ${top+14}L${b-4} 186Z"/>`;
    marg+=`L${a+2} 126Q${m} 176 ${b-2} 126`;});
  marg+="L600 126";
  const gengiva=`<path class="muc" d="${marg}L600 340C500 352 140 352 40 340Z"/>`+
    `<path d="M40 214C200 220 440 220 600 214" class="trc" style="opacity:.6"/>`+fgT(596,208,"junção mucogengival","end","lbl2")+
    `<ellipse class="forame" cx="306" cy="300" rx="9" ry="6"/>`+fgT(320,322,"forame mentual","start","lbl2");
  const sulco=(a,b)=>{let s="";D.forEach(([x0,x1])=>{if(x1<=a||x0>=b)return;s+=`M${Math.max(x0,a)+2} ${x0+2>=a?126:gumY(Math.max(x0,a))}Q${(x0+x1)/2} 176 ${Math.min(x1,b)-2} 126`;});return s;};
  const gumY=x=>126;
  const inc=k==="envelope"?`<path class="zf" style="opacity:1" d="${sulco(140,540)}"/>`:
    k==="triangular"?`<path class="zf" style="opacity:1" d="${sulco(140,540)}M144 128L118 300"/>`:
    `<path class="zf" style="opacity:1" d="${sulco(140,470)}M144 128L112 300M464 132L500 300"/>`;
  const area=k==="envelope"?`<path class="za" style="fill-opacity:.18;fill:var(--pri)" d="M142 128Q183 176 224 128Q266 176 306 128Q346 176 386 128Q463 176 538 128L538 210L142 210Z"/>`:
    k==="triangular"?`<path style="fill:var(--pri);fill-opacity:.18" d="M144 128Q183 176 224 128Q266 176 306 128Q346 176 386 128Q463 176 538 128L538 220L118 300Z"/>`:
    `<path style="fill:var(--pri);fill-opacity:.18" d="M144 128Q183 176 224 128Q266 176 306 128Q346 176 386 128L464 132L500 300L112 300Z"/>`;
  let extra="";
  if(k==="base")extra=fgA("M180 330L190 230","ok",3)+fgA("M306 334L306 236","ok",3)+fgA("M440 330L420 232","ok",3)+fgT(306,380,"a irrigação entra pela base","middle")+
    `<path d="M150 128L190 300M470 132L430 300" style="stroke:var(--bad);stroke-dasharray:6 6" stroke-width="2.5" fill="none" opacity=".7"/>`+fgT(470,334,"base estreita: isquemia","middle","lbl2");
  if(k==="osso")extra=`<circle cx="266" cy="246" r="34" class="les" style="stroke-dasharray:5 4"/>`+fgT(266,252,"defeito","middle","lbl2")+fgT(306,388,"as incisões ficam longe do defeito e do forame","middle");
  return fgSvg("Desenho de retalhos na gengiva vestibular",crowns+gengiva+area+inc+extra);
};

/* ===== Cirurgia oral ===== */
FIGS["exo-aberta"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const osso=`<path class="osso" d="M0 214C60 210 90 206 110 210C130 216 140 222 160 222C200 222 220 210 250 206C290 202 350 202 390 206C420 210 440 222 480 222C500 222 510 216 530 210C560 206 600 210 640 214L640 400L0 400Z"/>`;
  const geng=`<path class="muc" d="M0 196C60 192 90 184 108 190C124 198 140 206 160 206C196 206 214 192 246 186L252 210C220 214 196 228 160 228C138 228 124 220 108 214C90 210 60 214 0 216Z"/><path class="muc" d="M640 196C580 192 550 184 532 190C516 198 500 206 480 206C444 206 426 192 394 186L388 210C420 214 444 228 480 228C502 228 516 220 532 214C550 210 580 214 640 216Z"/>`;
  return fgSvg("Molar inferior na técnica aberta: retalho, osteotomia, odontossecção e alavanca",
    fgMolar(120,200,0,1.3)+fgMolar(520,200,0,1.3)+fgMolar(320,198,0,1.4,{polpa:1})+osso+fgRaizesMolarSob(320,198,1.4)+geng+
    Z("retalho",`<path class="zf" d="M150 204C200 204 230 190 252 184C300 178 340 178 390 184L392 200M150 204L128 330"/><path class="za" d="M150 204C200 204 230 190 252 184L262 236L136 330L128 330Z"/>${fgT(60,370,"retalho","start")}<path class="fino" d="M110 360L132 332" opacity=".5"/>`)+
    Z("osteo",`<path class="za" d="M252 206C290 200 350 200 390 206L392 262C350 270 290 270 250 262Z"/><path d="M252 262C290 270 350 270 392 262" class="zf" style="stroke:var(--pri)"/>${fgT(470,300,"osteotomia","start")}<path class="fino" d="M466 294L394 256" opacity=".5"/>`)+
    Z("secc",`<path class="zf" d="M320 104L320 232"/>${fgT(330,64,"odontossecção","middle")}<path class="fino" d="M322 72L320 100" opacity=".5"/>`)+
    Z("alav",`<g class="zd"><path d="M470 30L332 156" style="stroke:#6B7B7E" stroke-width="9" stroke-linecap="round"/><path d="M332 156L322 176" style="stroke:#6B7B7E" stroke-width="5" stroke-linecap="round"/></g>${fgA("M356 210C376 196 380 176 372 160","pri",3)}${fgT(486,26,"alavanca","start")}`)
  );
};
const FG_MOLAR_R2="M-46 6C-46 40 -44 82 -36 116C-32 124 -22 122 -20 114C-16 84 -10 50 -2 24Q0 20 2 24C10 50 16 84 22 112C24 120 34 122 36 114C44 80 46 40 46 6Z";
/* raízes por cima do osso (como numa radiografia), para o molar central */
function fgRaizesMolarSob(x,y,sc){return `<g transform="translate(${x} ${y}) scale(${sc})" opacity=".55"><path class="raiz" d="${FG_MOLAR_R2}"/></g>`;}

FIGS["terceiro-molar"]=function(sel){
  const k=sel||"mesio";
  const osso=`<path class="osso" d="M0 206L250 204C300 204 336 198 366 178C396 150 424 100 452 40L466 0L640 0L640 400L0 400Z"/>`;
  const canal=`<path class="canal" d="M640 150C560 200 480 300 380 336C280 368 140 372 0 360"/>`;
  const pos={mesio:[318,256,-42],vertical:[338,236,0],horizontal:[330,282,-90],disto:[352,250,28],pg:[380,236,0]};
  const [x,y,r]=pos[k];
  let ref="";
  if(k==="pg")ref=`<path d="M40 124L600 124" class="trc" style="opacity:.9"/><path d="M40 204L600 204" class="trc" style="opacity:.9"/>`+
    fgT(606,129,"A","start","zt")+fgT(606,170,"B","start","zt")+fgT(606,240,"C","start","zt")+
    `<path d="M386 40L386 380" style="stroke:var(--pri);stroke-dasharray:6 5" stroke-width="2.5"/>`+fgT(392,30,"borda anterior do ramo","start","lbl2")+
    fgT(150,112,"plano oclusal","middle","lbl2")+fgT(150,196,"linha cervical","middle","lbl2");
  const nome={mesio:"mesioangular",vertical:"vertical",horizontal:"horizontal",disto:"distoangular",pg:"classe II, posição B"}[k];
  return fgSvg("Terceiro molar inferior incluso: "+nome,
    fgMolar(4,200,0,1.25)+fgMolar(150,200,0,1.25)+fgMolar(x,y,r,1.1)+osso+
    `<g opacity=".55"><g transform="translate(4 200) scale(1.25)"><path class="raiz" d="${FG_MOLAR_R2}"/></g><g transform="translate(150 200) scale(1.25)"><path class="raiz" d="${FG_MOLAR_R2}"/></g></g>`+
    `<g transform="translate(${x} ${y}) rotate(${r}) scale(1.1)"><path class="raiz" d="${FG_MOLAR_R}" style="opacity:.85"/><path class="dente" d="${FG_MOLAR_C}"/></g>`+
    canal+ref+fgT(150,40,"segundo molar","middle","lbl2")+fgT(560,384,nome,"middle","zt")
  );
};
function fgRaizesSup(){
  const U=[[117,143,30,"p",0],[147,173,30,"p",0],[178,224,28,"m",0],[229,271,27,"m",0],[276,314,25,"m",0]];
  const r=n=>Math.round(n*10)/10;
  return U.map(([a,b,h,t])=>{const xm=(a+b)/2,ye=fgYo(xm),yb=r(ye-h),w=b-a;
    const one=(cx,hw,len)=>`<path class="raiz" d="M${r(cx-hw)} ${yb}C${r(cx-hw)} ${r(yb-len*.5)} ${r(cx-hw*.5)} ${r(yb-len*.9)} ${r(cx)} ${r(yb-len)}C${r(cx+hw*.5)} ${r(yb-len*.9)} ${r(cx+hw)} ${r(yb-len*.5)} ${r(cx+hw)} ${yb}Z" style="opacity:.75"/>`;
    return t==="m"?one(a+w*.27,w*.16,66)+one(b-w*.27,w*.15,60):one(xm,w*.32,62);}).join("");
}
FIGS["jaws-riscos"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const lead=(x1,y1,x2,y2)=>`<path class="fino" d="M${x1} ${y1}L${x2} ${y2}" opacity=".45"/>`;
  const geo=
    Z("seio",`<ellipse class="za" cx="250" cy="30" rx="82" ry="46"/>`)+
    Z("tuber",`<path class="zf" d="M300 70C318 80 334 96 344 120"/><circle class="za" cx="330" cy="112" r="30"/>`)+
    Z("infratemp",`<g class="zd">${fgA("M300 96C330 70 360 50 392 40","bad",4)}</g>`)+
    Z("canal",`<path class="zb" d="M470 175C430 210 400 250 340 268C280 284 220 280 178 268"/>`)+
    Z("lingual",`<path class="zb" d="M462 150C430 172 384 192 340 198C300 206 262 228 226 246" style="stroke-dasharray:2 14"/>`)+
    Z("angulo",`<path class="zf" d="M384 196L404 346"/>`);
  return fgSvg("Perfil da face com os pontos de risco na exodontia",
    fgJaws({raizesSup:fgRaizesSup(),raizesInf:true,extra:geo})+
    Z("seio",lead(100,136,236,150)+fgT(6,141,"seio maxilar"))+
    Z("tuber",lead(332,214,400,232)+fgT(404,237,"tuberosidade"))+
    Z("infratemp",fgT(442,186,"fossa","middle"))+fgZ("infratemp",sel,fgT(442,203,"infratemporal","middle"))+
    Z("canal",lead(330,330,500,330)+fgT(504,335,"canal mandibular"))+
    Z("lingual",lead(334,276,500,294)+fgT(504,299,"nervo lingual"))+
    Z("angulo",lead(380,370,500,370)+fgT(504,375,"ângulo"))
  );
};
FIGS["rebordos"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const maxHalf=`<path class="osso" d="M320 4L120 4C110 50 118 96 146 128C158 142 174 150 190 148C204 146 212 132 222 118C250 92 290 86 320 86Z" style="stroke:none"/><path class="oss" d="M120 4C110 50 118 96 146 128C158 142 174 150 190 148C204 146 212 132 222 118C250 92 290 86 320 86"/>`+
    `<path class="muc" d="M146 128C158 142 174 150 190 148C204 146 212 132 222 118C250 92 290 86 320 86L320 96C292 96 256 102 230 126C218 140 208 158 190 160C170 162 152 152 138 136Z" style="stroke-width:1"/>`;
  const mandE=`<path class="osso" d="M130 396C118 344 128 296 156 262C168 248 180 240 192 240C206 242 216 254 220 272C226 306 230 350 234 396Z"/>`;
  const mandD=`<path class="osso" d="M510 396C522 344 516 300 494 262C482 236 470 200 462 196C452 200 446 236 432 272C420 306 416 350 410 396Z"/>`;
  return fgSvg("Corte frontal dos rebordos desdentados com os achados da cirurgia pré-protética",
    fgMir(maxHalf)+
    `<path class="muc" d="M234 260C260 210 380 210 406 260C420 300 400 330 320 334C240 330 220 300 234 260Z"/>`+fgT(320,286,"língua","middle","lbl2")+
    mandE+mandD+
    `<path class="musc" d="M222 318C260 340 300 352 320 356C340 352 380 340 424 318L428 330C384 352 344 366 320 370C296 366 256 352 218 330Z"/>`+fgT(320,392,"milo-hióideo","middle","lbl2")+
    Z("toruspal",`<ellipse class="osso" cx="320" cy="98" rx="38" ry="20"/><ellipse class="za" cx="320" cy="98" rx="44" ry="26"/>${fgT(320,58,"tórus palatino","middle")}`)+
    Z("torusmand",`<path class="osso" d="M218 262C238 258 246 272 238 284C232 292 222 292 220 288Z"/><circle class="za" cx="232" cy="276" r="22"/>${fgT(196,206,"tórus mandibular","middle")}<path class="fino" d="M206 212L226 264" opacity=".5"/>`)+
    Z("hfi",`<path class="metal" d="M176 236C184 230 196 230 204 236L200 248C186 246 168 256 156 280C146 274 150 252 176 236Z" style="fill:#E8C3BE;stroke:#9B5A50"/><path class="muc" d="M120 286C126 276 136 278 140 288C146 278 156 280 158 292C150 300 128 300 120 286Z" style="fill:#E79C90"/><circle class="za" cx="146" cy="282" r="30"/>${fgT(108,330,"hiperplasia","end")}<path class="fino" d="M112 322L132 296" opacity=".5"/>`)+
    Z("lamina",`<circle class="za" cx="462" cy="210" r="26"/>${fgT(500,170,"rebordo em","start")}${fgT(500,188,"lâmina de faca","start")}<path class="fino" d="M498 186L476 200" opacity=".5"/>`)+
    Z("milo",`<path class="zb" d="M426 300L440 318" style="stroke:var(--bad)"/>${fgT(530,322,"crista","start")}${fgT(530,340,"milo-hióidea","start")}<path class="fino" d="M526 326L440 314" opacity=".5"/>`)
  );
};
FIGS["biopsia"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const les=`<path d="M150 170C170 140 230 136 262 150C296 162 304 196 290 222C276 250 226 262 190 252C150 242 132 200 150 170Z" style="fill:var(--surface);stroke:#9AA6A4" stroke-width="2"/>
    <path d="M168 186C190 180 220 192 244 184M176 214C200 208 234 222 266 210M196 160C214 166 236 160 254 170" fill="none" style="stroke:#B9C3C1" stroke-width="2"/>`;
  return fgSvg("Mucosa com uma lesão e os tipos de biópsia",
    `<rect class="muc" x="20" y="34" width="400" height="330" rx="34"/>`+les+
    Z("exc",`<ellipse class="zf" cx="220" cy="200" rx="128" ry="86" transform="rotate(-8 220 200)"/><ellipse class="za" cx="220" cy="200" rx="128" ry="86" transform="rotate(-8 220 200)"/>${fgT(220,318,"excisional: a lesão inteira, com margem","middle")}`)+
    Z("inc",`<ellipse class="zf" cx="294" cy="196" rx="40" ry="17" transform="rotate(-70 294 196)" style="stroke:var(--odo)"/><ellipse class="za" cx="294" cy="196" rx="40" ry="17" transform="rotate(-70 294 196)"/>${fgT(330,112,"incisional: borda","start")}${fgT(330,130,"com tecido normal","start")}<path class="fino" d="M330 136L304 168" opacity=".5"/>`)+
    Z("anest",[[56,74],[384,74],[56,330],[384,330]].map(([x,y])=>fgX(x,y,8,"pri")).join("")+fgT(220,60,"anestesia longe da lesão","middle"))+
    Z("formol",`<path class="cx" d="M470 150L470 340C470 356 482 366 498 366L572 366C588 366 600 356 600 340L600 150Z"/><rect x="462" y="128" width="146" height="26" rx="6" class="metal"/>
      <path d="M472 206L598 206L598 340C598 354 588 364 572 364L498 364C482 364 472 354 472 340Z" style="fill:var(--odo);fill-opacity:.18"/><ellipse cx="536" cy="300" rx="20" ry="10" style="fill:var(--surface);stroke:#9AA6A4" stroke-width="2"/>
      ${fgT(535,104,"formol a 10%","middle")}${fgT(535,388,"10 a 20 vezes o volume","middle","lbl2")}`)
  );
};

/* ===== Infecções ===== */
FIGS["espacos-molar"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  return fgSvg("Corte frontal na região dos molares: espaços para onde a infecção se espalha",
    `<path class="pele" d="M150 0C84 110 84 290 150 400L640 400L640 0Z" style="stroke-width:2.2"/>`+
    `<path class="osso" d="M176 0L640 0L640 116L360 124C346 136 336 150 326 160L242 160C232 140 222 112 212 84C202 54 190 26 176 0Z"/>`+
    `<ellipse class="cav" cx="300" cy="60" rx="62" ry="38"/>`+fgT(300,64,"seio","middle","lbl2")+
    `<path class="muc" d="M326 158L640 126L640 138L332 170Z"/>`+
    fgMolar(284,160,180,.8,{polpa:1})+`<g transform="translate(284 160) rotate(180) scale(.8)" opacity=".55"><path class="raiz" d="${FG_MOLAR_R2}"/></g>`+
    fgMolar(284,258,0,.8,{polpa:1})+
    `<path class="osso" d="M230 264C214 296 210 340 218 372C228 398 336 398 348 372C356 340 354 296 340 264Z"/>`+
    `<g transform="translate(284 258) scale(.8)" opacity=".55"><path class="raiz" d="${FG_MOLAR_R2}"/></g>`+
    `<path class="musc" d="M232 104C150 160 150 270 222 318L212 324C136 272 136 156 222 98Z"/>`+fgT(126,140,"bucinador","middle","lbl2")+
    `<path class="muc" d="M352 196C390 170 560 166 640 176L640 300C560 304 440 300 380 292C356 282 348 230 352 196Z"/>`+fgT(520,240,"língua","middle","lbl2")+
    `<path class="musc" d="M350 318C420 336 520 364 640 382L640 396C520 380 420 352 346 332Z"/>`+fgT(630,372,"milo-hióideo","end","lbl2")+
    Z("vestibulo",`<path class="za" d="M224 106C164 160 164 268 218 316L232 300C238 286 236 272 232 264L242 214L240 160C234 140 230 122 224 106Z"/>${fgA("M238 292L206 282","pri",3)}${fgA("M242 130L210 140","pri",3)}${fgT(200,226,"vestíbulo","middle")}`)+
    Z("bucal",`<path class="za" d="M222 98C136 156 136 272 212 324L150 400C84 290 84 110 150 0L176 0C196 34 212 66 222 98Z"/>${fgA("M262 64C220 66 180 80 150 104","pri",3)}${fgA("M270 352C240 360 196 356 160 330","pri",3)}${fgT(166,384,"espaço bucal","middle")}`)+
    Z("sublingual",`<path class="za" d="M350 262C352 290 352 310 350 318C420 336 520 362 640 380L640 300C560 304 440 300 380 292C362 286 354 276 350 262Z"/>${fgA("M350 300L414 314","pri",3)}${fgT(480,326,"sublingual","middle")}`)+
    Z("submand",`<path class="za" d="M346 332C420 352 520 380 640 396L640 400L330 400C340 386 346 360 346 332Z"/>${fgA("M300 352C318 372 340 384 372 390","pri",3)}${fgT(450,394,"submandibular","middle")}`)+
    Z("palato",`<ellipse class="za" cx="380" cy="150" rx="30" ry="14"/>${fgA("M306 92C330 110 352 128 370 144","pri",3)}${fgT(430,186,"palato","middle")}`)
  );
};
FIGS["assoalho"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const alta=sel==null||sel==="lingua";
  const lingua=alta?`<path class="muc" d="M204 128C226 78 414 78 436 128C442 178 420 232 382 248L258 248C220 232 198 178 204 128Z"/>`:`<path class="muc" d="M204 150C226 96 414 96 436 150C442 200 420 254 382 270L258 270C220 254 198 200 204 150Z"/>`;
  const mandE=`<path class="osso" d="M140 150C120 200 116 260 132 312C142 334 190 338 200 314C210 270 208 200 192 150C182 132 150 132 140 150Z"/>`;
  return fgSvg("Corte frontal do assoalho da boca na angina de Ludwig",
    `<path class="pele" d="M40 20L600 20C600 220 540 370 320 396C100 370 40 220 40 20Z"/>`+
    `<path class="osso" d="M48 20L592 20L592 56C480 78 400 88 320 88C240 88 160 78 48 56Z"/>`+fgT(320,50,"palato","middle","lbl2")+
    fgMir(fgMolar(156,74,180,.42)+fgMolar(166,150,0,.42)+mandE)+
    lingua+fgT(320,alta?168:190,"língua","middle","lbl2")+
    `<path class="musc" d="M200 286C250 312 290 326 320 330C350 326 390 312 440 286L444 298C394 324 352 340 320 344C288 340 246 324 196 298Z"/>`+
    `<ellipse class="musc" cx="306" cy="312" rx="13" ry="8"/><ellipse class="musc" cx="334" cy="312" rx="13" ry="8"/>`+
    `<ellipse class="musc" cx="292" cy="362" rx="12" ry="9"/><ellipse class="musc" cx="348" cy="362" rx="12" ry="9"/>`+
    fgT(560,300,"milo-hióideo","end","lbl2")+
    Z("sublingual",fgMir(`<path class="za" d="M202 196L202 290C240 310 280 322 300 326L300 270L258 262C226 250 206 226 202 196Z"/>`)+fgT(252,240,"sublingual","middle"))+
    Z("submand",fgMir(`<path class="za" d="M150 330C170 350 200 346 202 300C250 326 290 340 300 344L288 372C250 382 200 382 160 366C150 356 146 344 150 330Z"/>`)+fgT(204,376,"submandibular","middle"))+
    Z("submento",`<path class="za" d="M300 348C312 352 328 352 340 348L346 392C330 396 310 396 294 392Z"/>`+fgT(320,392,"submentual","middle"))+
    Z("lingua",`<path class="zd" d="M320 168L320 104" style="stroke:var(--bad);marker-end:url(#fm-bad)" stroke-width="4" stroke-linecap="round"/>${fgT(632,370,"língua empurrada","end")}${fgT(632,388,"para cima e para trás","end")}`)
  );
};
FIGS["aaoms"]=function(sel){
  const k=sel||"e2";
  const geng=`<path d="M60 166L120 170L188 175M234 178L330 184L398 188" fill="none" style="stroke:#E3A99F" stroke-width="7" stroke-linecap="round"/>`;
  const exp=`<path class="nec" d="M186 178C192 170 206 172 212 176C220 170 232 172 236 180C238 192 234 204 226 210C214 216 196 212 190 204C184 196 182 186 186 178Z"/><circle cx="204" cy="190" r="2.4" style="fill:#8A7A4A"/><circle cx="218" cy="196" r="2" style="fill:#8A7A4A"/><circle cx="210" cy="182" r="1.8" style="fill:#8A7A4A"/>`;
  let d="",t1="",t2="";
  if(k==="e0"){d=`<path d="M188 178L234 182" fill="none" style="stroke:#E3A99F" stroke-width="7" stroke-linecap="round"/><ellipse cx="210" cy="236" rx="32" ry="26" fill="none" style="stroke:var(--bone-line);stroke-dasharray:3 4" stroke-width="2"/><circle cx="246" cy="196" r="5" fill="none" style="stroke:var(--bad)" stroke-width="2.5"/>`;t1="sem osso exposto";t2="dor, fístula sem osso, alteração na imagem";}
  if(k==="e1"){d=exp;t1="osso exposto";t2="sem dor e sem infecção";}
  if(k==="e2"){d=`<ellipse cx="211" cy="192" rx="36" ry="22" fill="none" style="stroke:var(--bad)" stroke-width="6" opacity=".5"/>`+exp+`<circle cx="240" cy="204" r="4" style="fill:#E2C75A"/><circle cx="182" cy="202" r="3.4" style="fill:#E2C75A"/>`;t1="osso exposto com dor e infecção";t2="vermelhidão, secreção";}
  if(k==="e3"){d=`<path class="nec" d="M184 178C194 168 230 170 238 180C250 220 262 280 270 330C250 344 200 346 166 336C176 290 180 230 184 178Z"/><path class="zf" d="M246 236L226 340"/>`+fgA("M206 344L196 388","bad",3.5)+`<ellipse cx="211" cy="192" rx="36" ry="22" fill="none" style="stroke:var(--bad)" stroke-width="6" opacity=".5"/>`;t1="além do processo alveolar";t2="fratura patológica, fístula extraoral, osteólise";}
  const nome={e0:"Estágio 0",e1:"Estágio 1",e2:"Estágio 2",e3:"Estágio 3"}[k];
  return fgSvg("Osteonecrose dos maxilares: "+nome,
    fgMand({skip:[5],raizes:true})+geng+d+fgT(24,40,nome,"start","zt")+fgT(24,62,t1,"start","lbl")+fgT(24,82,t2,"start","lbl2")+
    (k==="e3"?fgT(186,396,"fístula extraoral","end","lbl2"):""));
};
function fgPreDown(x,y,o){o=o||{};
  return `<g transform="translate(${x} ${y})"><path class="raiz" d="M-20 4C-20 -40 -12 -86 0 -${o.L||104}C12 -86 20 -40 20 4Z" style="opacity:${o.op||1}"/><path class="dente" d="M-24 -2L-24 34Q-24 50 -8 52L8 52Q24 50 24 34L24 -2Z"/></g>`;}
FIGS["seio-sagital"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const SEIO="M110 74C200 58 440 58 540 78C572 94 582 140 574 190C566 230 540 252 500 254L150 254C120 254 100 236 96 200C92 150 94 100 110 74Z";
  return fgSvg("Seio maxilar visto de lado, com os dentes posteriores",
    fgPreDown(90,306)+fgPreDown(160,306)+fgMolar(380,306,180,.95)+fgMolar(486,306,180,.9)+
    `<path class="osso" d="M20 30L620 30L620 220C616 270 596 300 566 306L20 306Z"/>`+
    `<path d="M20 44L620 44" style="stroke:var(--bone-line)" stroke-width="1.4" opacity=".5"/>`+fgT(26,24,"assoalho da órbita","start","lbl2")+
    `<path class="cav" d="${SEIO}"/>`+
    `<path class="cav" d="M246 306L246 266C246 258 256 252 268 252L300 252C312 252 320 258 320 266L320 306Z" style="stroke:none"/>`+
    `<path d="M150 254L246 254M320 254L500 254" style="stroke:var(--bone-line)" stroke-width="2" fill="none"/><path d="M246 306L246 262M320 306L320 262" style="stroke:var(--bone-line)" stroke-width="2"/>`+
    `<path class="muc" d="M246 306L230 306L230 318L340 318L340 306L320 306" style="stroke:none"/>`+
    `<path d="M600 150C560 140 540 160 500 150C460 140 440 160 400 150C360 140 340 160 300 150C260 140 240 160 200 150C170 144 150 152 130 150" fill="none" style="stroke:var(--bad)" stroke-width="2" opacity=".45"/>`+fgT(604,166,"artéria alveolar superior posterior","end","lbl2")+
    `<g opacity=".6"><g transform="translate(380 306) rotate(180) scale(.95)"><path class="raiz" d="${FG_MOLAR_R2}"/></g><g transform="translate(486 306) rotate(180) scale(.9)"><path class="raiz" d="${FG_MOLAR_R2}"/></g></g>`+
    Z("ostio",`<circle cx="150" cy="96" r="17" fill="none" style="stroke:var(--pri);stroke-dasharray:4 3" stroke-width="3"/><g class="zd">${fgA("M330 240C250 236 190 200 160 116","pri",2.5,"6 5")}</g>${fgT(176,90,"óstio","start")}`)+
    Z("membrana",`<path class="zb" d="${SEIO}" style="stroke-width:8"/>${fgT(540,112,"membrana","end")}`)+
    Z("apices",`<ellipse class="za" cx="432" cy="216" rx="96" ry="40"/>${fgT(432,206,"ápices no seio","middle")}`)+
    Z("comunic",`<rect class="za" x="240" y="244" width="86" height="70" rx="8"/><g class="zd">${fgA("M283 300L283 232","bad",3)}<circle cx="270" cy="226" r="5" fill="none" style="stroke:var(--bad)" stroke-width="2"/><circle cx="296" cy="214" r="4" fill="none" style="stroke:var(--bad)" stroke-width="2"/></g>${fgT(283,348,"comunicação","middle")}`)+
    Z("raiz",`<path class="raiz" d="M-7 -2C-7 -16 -4 -30 0 -38C4 -30 7 -16 7 -2Z" transform="translate(300 140) rotate(68) scale(1.3)"/><circle class="za" cx="296" cy="138" r="26"/>${fgT(296,110,"raiz no seio","middle")}`)
  );
};

/* ===== Trauma ===== */
FIGS["via-aerea"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const vert=[0,1,2,3,4,5,6].map(i=>`<rect x="352" y="${186+i*31}" width="40" height="26" rx="6" class="osso"/><path class="osso" d="M392 ${193+i*31}L428 ${200+i*31}L428 ${208+i*31}L392 ${206+i*31}Z"/>`).join("");
  return fgSvg("Corte sagital da cabeça e do pescoço com a via aérea",
    `<path class="pele" d="M150 18C110 20 82 40 74 80C70 100 72 112 66 124C58 150 44 168 40 182C40 190 46 196 58 196C62 204 62 210 66 214C58 222 58 230 66 236C62 244 62 252 70 260C74 276 80 292 92 300C118 306 150 306 176 314C196 322 206 340 212 400L470 400C460 340 470 280 490 230C520 160 520 80 470 40C420 8 250 8 150 18Z"/>`+
    `<path class="cavf" d="M100 64C120 34 400 24 450 82C470 120 462 158 432 174C380 168 300 158 250 150L150 132C120 126 100 100 100 64Z"/>`+fgT(300,90,"cérebro","middle","lbl2")+
    `<path d="M150 132L250 150C300 158 380 168 432 174" fill="none" style="stroke:var(--bone-line)" stroke-width="5" stroke-linecap="round"/>`+
    `<path class="cav" d="M66 150L200 136C240 140 272 150 292 166L294 190C260 182 200 180 92 186Z" style="fill-opacity:.06"/>`+
    vert+
    `<path class="muc" d="M318 168L350 168L350 400L318 400Z" style="stroke:none"/>`+
    `<path class="osso" d="M90 186L234 188L234 196L92 196Z"/><path class="muc" d="M232 190C256 194 274 204 282 226C284 236 278 240 272 236C266 222 252 206 232 198Z"/>`+
    `<path class="dente" d="M80 196L96 196L94 222L84 222Z"/><path class="dente" d="M84 226L96 226L98 246L86 246Z"/>`+
    `<path class="osso" d="M82 246C80 272 86 292 100 300C140 304 190 296 230 284L236 262C200 258 150 254 110 248Z"/>`+
    `<path class="muc" d="M100 232C120 214 200 205 250 215C285 225 300 255 300 285C298 300 290 310 280 316C250 300 200 290 150 282C120 276 104 260 100 232Z"/>`+
    `<path d="M296 318C298 306 304 298 310 296" fill="none" style="stroke:#B0665B" stroke-width="5" stroke-linecap="round"/>`+
    `<path d="M272 330L266 400M312 330L316 400" style="stroke:var(--bone-line)" stroke-width="2.4" fill="none"/>`+
    `<path class="cx" d="M262 322L284 322L276 352L256 352Z" style="fill:#E7DCC4"/><rect x="256" y="360" width="22" height="9" rx="3" class="cx" style="fill:#E7DCC4"/>`+
    fgT(180,236,"língua","middle","lbl2")+fgT(300,396,"traqueia","end","lbl2")+
    Z("lingua",`<path class="za" d="M100 232C120 214 200 205 250 215C285 225 300 255 300 285C298 300 290 310 280 316C250 300 200 290 150 282C120 276 104 260 100 232Z"/><path class="zf" d="M92 248L104 300"/><g class="zd">${fgA("M250 262L306 262","bad",4)}</g>${fgT(30,330,"língua cai para trás","start")}`)+
    Z("maxila",`<rect class="za" x="80" y="180" width="160" height="22" rx="6"/><path class="zf" d="M80 176L236 178"/><g class="zd">${fgA("M200 176C232 180 260 196 280 214","bad",4)}</g>${fgT(160,170,"maxila deslocada","middle")}`)+
    Z("coluna",`<rect class="za" x="346" y="180" width="88" height="220" rx="10"/>${fgT(520,250,"coluna","middle")}`)+fgZ("coluna",sel,fgT(520,268,"cervical","middle"))+
    Z("crico",`<circle class="za" cx="258" cy="356" r="14"/><g class="zd">${fgA("M200 372L246 360","pri",3.5)}</g>${fgT(196,378,"membrana","end")}`)+fgZ("crico",sel,fgT(196,395,"cricotireóidea","end"))+
    Z("nasal",`<path class="zf" d="M50 176C100 168 140 152 170 120" style="stroke-width:5"/>${fgX(170,118,9)}${fgT(40,120,"sonda nasal","start")}`)
  );
};
FIGS["luxacoes"]=function(sel){
  const k=sel||"normal";
  const osso=`<path class="osso" d="M90 400L90 214C150 206 230 200 280 196C300 196 306 214 304 236L300 400ZM550 400L550 214C490 206 410 200 360 196C340 196 334 214 336 236L340 400Z"/>`;
  const alv=`<path d="M284 196C290 262 304 336 320 390C336 336 350 262 356 196Z" class="cav"/>`;
  const geng=`<path class="muc" d="M90 214L90 194C170 186 250 176 286 172L290 200C230 204 160 208 90 214Z"/><path class="muc" d="M550 214L550 194C470 186 390 176 354 172L350 200C410 204 480 208 550 214Z"/>`;
  const tr={normal:"",concussao:"",sub:"",extr:"translate(0 -44)",lat:"rotate(12 320 300)",intr:"translate(0 34)",avul:"translate(-206 -118) rotate(-64 320 180)"}[k];
  let extra="";
  if(k==="concussao")extra=`<path d="M300 50L310 64M320 42L320 60M340 50L330 64" style="stroke:var(--bad)" stroke-width="3" stroke-linecap="round"/>${fgT(320,32,"impacto","middle","lbl2")}`;
  if(k==="sub")extra=fgA2("M236 116L404 116","pri",3)+`<circle cx="294" cy="196" r="6" class="coag"/>`+fgT(320,98,"mobilidade, sem deslocamento","middle","lbl2");
  if(k==="extr")extra=fgA("M420 150L420 100","pri",3)+fgT(430,124,"para fora do alvéolo","start","lbl2");
  if(k==="lat")extra=`<path class="zf" d="M300 260L286 316"/>`+fgT(250,340,"fratura da tábua","end","lbl2")+fgA("M380 110L420 120","pri",3);
  if(k==="intr")extra=fgA("M420 90L420 140","pri",3)+fgT(430,120,"para dentro do osso","start","lbl2");
  if(k==="avul")extra=`<path class="coag" d="M288 200C294 262 306 334 320 384C334 334 346 262 352 200Z"/>`+fgT(150,50,"segure pela coroa","middle","lbl2");
  const pdl=(k==="concussao"||k==="sub")?`<path d="M284 196C290 262 304 336 320 390C336 336 350 262 356 196" fill="none" style="stroke:var(--bad)" stroke-width="${k==="sub"?7:4}" opacity=".45"/>`:"";
  return fgSvg("Dente permanente e as luxações",
    osso+alv+pdl+`<g transform="${tr}"><g transform="translate(320 180) scale(1.35) translate(-320 -180)">${fgInc(320,180,0)}</g></g>`+geng+extra+
    fgT(110,250,"osso alveolar","start","lbl2")+fgT(540,182,"gengiva","end","lbl2")+fgT(538,300,"ligamento","end","lbl2")+fgT(538,316,"periodontal","end","lbl2")+`<path class="fino" d="M462 304L354 300" opacity=".4"/>`
  );
};
FIGS["lefort"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  return fgSvg("Crânio de frente com as fraturas de Le Fort, do zigoma e naso-órbito-etmoidal",
    fgCranioF()+
    Z("lf1",fgMir(`<path class="zf" d="M307 262C284 266 248 270 214 268"/><path class="hit" d="M307 262C284 266 248 270 214 268"/>`)+fgT(486,276,"Le Fort I"))+
    Z("lf2",fgMir(`<path class="zf" d="M320 138L305 141C303 160 298 178 286 188L256 194C250 206 244 222 238 240C234 252 228 260 220 264"/><path class="hit" d="M320 138L305 141C303 160 298 178 286 188L256 194C250 206 244 222 238 240"/>`)+fgT(486,232,"Le Fort II"))+
    Z("lf3",fgMir(`<path class="zf" d="M320 126L306 126C298 150 286 174 262 184C240 178 228 154 224 128L208 133M176 192L188 214"/><path class="hit" d="M320 126L306 126C298 150 286 174 262 184C240 178 228 154 224 128"/>`)+fgT(486,132,"Le Fort III"))+
    Z("zigoma",`<path class="za" d="M222 126L214 134C206 150 196 170 186 180L174 194C168 204 172 220 186 228L238 238L242 228L253 193C238 194 228 190 224 182C220 160 220 140 222 126Z"/><path class="zf" d="M226 124L208 133M246 189L258 198M230 232L248 240M176 194L188 214"/>${fgT(150,214,"zigoma","end")}`)+
    Z("noe",`<path class="za" d="M306 122L334 122L338 196L302 196Z"/>${fgT(150,150,"NOE","end")}<path class="fino" d="M154 146L300 150" opacity=".45"/>`)
  );
};
FIGS["orbita-coronal"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const ORB="M150 60C190 26 330 22 384 52L398 72L404 214C380 222 366 226 360 230L250 230C200 226 170 206 158 168C148 130 142 90 150 60Z";
  const cel=[0,1,2,3,4,5].map(i=>[0,1,2].map(j=>`<rect x="${410+j*22}" y="${66+i*25}" width="18" height="21" rx="4" class="cavf" style="stroke:var(--bone-line);stroke-width:1"/>`).join("")).join("");
  return fgSvg("Corte frontal da órbita com fratura do assoalho (blow-out)",
    `<rect x="0" y="0" width="640" height="400" class="osso" style="stroke:none"/>`+
    `<path d="${ORB}" class="gord" style="fill-opacity:.55;stroke:var(--bone-line);stroke-width:2.2"/>`+cel+
    `<path class="cav" d="M480 20L604 20L604 390L480 390C476 300 470 240 476 150C478 100 476 60 480 20Z"/><path class="osso" d="M480 196C510 200 530 214 536 232C520 230 500 226 480 226Z"/><path class="osso" d="M480 290C514 292 540 306 548 326C526 324 500 320 480 318Z"/>`+fgT(560,60,"nariz","middle","lbl2")+
    `<path class="cav" d="M170 252C220 244 380 244 440 252L470 300C470 340 450 370 410 380C330 392 250 388 200 370C170 350 160 300 170 252Z"/>`+fgT(400,360,"seio maxilar","middle","lbl2")+
    `<path d="M440 260L478 250" style="stroke:var(--bone-line)" stroke-width="3" opacity=".5"/>`+
    `<circle cx="275" cy="122" r="60" class="cx"/><circle cx="275" cy="122" r="20" class="cavf"/>`+
    fgE("musc",275,48,26,9)+fgE("musc",370,124,9,24)+fgE("musc",176,120,9,24)+fgE("musc",350,60,8,8)+
    `<path class="gord" d="M252 232C262 264 300 290 330 284C350 278 362 258 362 234Z"/>`+fgE("musc",304,246,24,10)+
    `<path d="M248 232L268 272M362 232L352 264" style="stroke:var(--bone-line)" stroke-width="7" stroke-linecap="round"/>`+
    `<circle cx="214" cy="238" r="8" class="cx"/><circle cx="214" cy="238" r="3.5" style="fill:#C9A437"/>`+
    Z("assoalho",`<path class="zf" d="M246 232L268 274M362 232L350 266"/><path class="za" d="M252 232C262 264 300 290 330 284C350 278 362 258 362 234Z"/>${fgT(70,300,"assoalho","middle")}`)+
    Z("reto",`<ellipse class="za" cx="304" cy="246" rx="36" ry="20"/>${fgT(560,160,"reto inferior","end")}<path class="fino" d="M484 166L330 240" opacity=".5"/>`)+
    Z("nervo",`<circle class="za" cx="214" cy="238" r="18"/>${fgT(70,240,"nervo","middle")}`)+fgZ("nervo",sel,fgT(70,258,"infraorbitário","middle"))+
    Z("medial",`<path class="zb" d="M398 74L404 214"/>${fgT(470,250,"","middle")}`)+fgZ("medial",sel,fgT(404,42,"parede medial","middle"))+
    Z("volume",`<path class="za" d="${ORB}"/>${fgT(70,100,"órbita","middle")}`)
  );
};
FIGS["placas"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const recon=(()=>{const pts=[[118,318],[146,324],[176,329],[208,333],[240,335],[272,336],[304,337],[336,337]];
    return `<path d="M${pts.map(p=>p.join(" ")).join("L")}" class="placa" style="stroke-width:13"/>`+pts.map(([x,y])=>`<circle class="furo" cx="${x}" cy="${y}" r="4.5"/>`).join("");})();
  return fgSvg("Mandíbula com miniplaca, placa de reconstrução, parafusos lag e barra",
    fgMand()+
    Z("champy",`<path class="zf" d="M384 196L404 346"/><g class="zd">${placa(346,216,428,164)}</g>${fgT(470,140,"miniplaca","start")}<path class="fino" d="M466 136L428 168" opacity=".5"/>`)+
    Z("recon",`<path class="zf" d="M214 186L222 330M232 190L244 300L256 334M220 260L250 270"/><g class="zd">${recon}</g>${fgT(228,384,"placa de reconstrução","middle")}`)+
    Z("lag",`<path class="zf" d="M62 186L104 330"/><g class="zd"><path d="M46 228L122 254" style="stroke:#6B7B7E" stroke-width="5" stroke-linecap="round"/><path d="M50 276L126 300" style="stroke:#6B7B7E" stroke-width="5" stroke-linecap="round"/><path d="M92 244L96 238M100 247L104 241M108 250L112 244M98 292L102 286M106 295L110 289M114 298L118 292" style="stroke:#6B7B7E" stroke-width="2"/><circle cx="46" cy="228" r="6" class="metal"/><circle cx="50" cy="276" r="6" class="metal"/></g>${fgT(20,384,"lag screws","start")}`)+
    Z("barra",`<g class="zd"><path d="M64 160L120 164L190 169L238 172L285 175L326 178" fill="none" style="stroke:#7C8A8D" stroke-width="4"/>${[72,90,112,140,170,210,258,304].map(x=>`<circle cx="${x}" cy="${Math.round(160+(x-64)*.068)}" r="5" fill="none" style="stroke:#7C8A8D" stroke-width="1.8"/>`).join("")}</g>${fgT(200,112,"barra de Erich","middle")}`)
  );
};

/* ===== Patologia, ATM e deformidades ===== */
FIGS["cistos"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const incl=`<g transform="translate(350 252) rotate(-26) scale(.68)"><path class="raiz" d="${FG_MOLAR_R}"/><path class="dente" d="${FG_MOLAR_C}"/></g>`;
  return fgSvg("Mandíbula com os principais cistos",
    fgMand({skip:[5,7],raizes:true})+incl+
    Z("radicular",`<ellipse class="les" cx="140" cy="258" rx="20" ry="17"/><ellipse class="za" cx="140" cy="258" rx="26" ry="23"/>${fgT(140,306,"radicular","middle")}`)+
    Z("residual",`<ellipse class="les" cx="210" cy="232" rx="20" ry="16"/><ellipse class="za" cx="210" cy="232" rx="26" ry="22"/>${fgT(214,126,"residual","middle")}<path class="fino" d="M212 132L210 214" opacity=".45"/>`)+
    Z("dentigero",`<g transform="translate(350 252) rotate(-26) scale(.68)"><path class="les" d="M-62 0C-74 -40 -62 -96 0 -100C62 -96 74 -40 62 0Z"/><path class="dente" d="${FG_MOLAR_C}"/></g><circle class="za" cx="334" cy="218" r="54"/>${fgT(330,126,"dentígero","middle")}<path class="fino" d="M330 132L332 166" opacity=".45"/>`)+
    Z("cerato",`<path class="les" d="M410 258C416 226 452 214 482 226C500 206 540 214 544 244C550 270 528 292 500 286C470 302 422 294 410 270Z"/><path d="M482 226C478 246 486 270 500 286M452 222C446 246 452 274 466 292" fill="none" style="stroke:var(--bone-line)" stroke-width="1.2" opacity=".6"/><ellipse class="za" cx="478" cy="256" rx="76" ry="48"/>${fgT(478,328,"ceratocisto","middle")}`)+
    Z("simples",`<path class="les" d="M60 262C58 246 64 236 72 240C76 226 86 226 88 240C92 226 104 226 106 242C114 250 114 266 104 274C92 284 68 282 60 262Z"/><ellipse class="za" cx="84" cy="256" rx="36" ry="30"/>${fgT(24,388,"cisto ósseo simples","start")}<path class="fino" d="M70 372L80 288" opacity=".45"/>`)
  );
};
FIGS["tumores"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const r3=`<path class="raiz" d="M290 188L292 224L306 224L306 188Z"/><path class="raiz" d="M304 188L304 222L318 222L318 188Z"/>`;
  return fgSvg("Mandíbula com os principais tumores odontogênicos",
    fgMand({raizes:true,skipR:[7]})+r3+
    Z("amelo",`<g><circle class="les" cx="330" cy="262" r="26"/><circle class="les" cx="372" cy="246" r="22"/><circle class="les" cx="368" cy="290" r="24"/><circle class="les" cx="410" cy="268" r="26"/><circle class="les" cx="440" cy="236" r="18"/><circle class="les" cx="300" cy="236" r="16"/></g><path class="zf" d="M288 224L320 224" style="stroke-dasharray:none"/><ellipse class="za" cx="370" cy="262" rx="100" ry="56"/>${fgT(370,346,"ameloblastoma","middle")}`)+
    Z("odontoma",`<ellipse class="les" cx="88" cy="262" rx="28" ry="22"/>${[[78,256],[92,252],[86,268],[100,266],[74,270]].map(([x,y])=>`<path class="dente" d="M${x-4} ${y+5}L${x-4} ${y-2}Q${x} ${y-7} ${x+4} ${y-2}L${x+4} ${y+5}Z"/>`).join("")}<ellipse class="za" cx="88" cy="262" rx="36" ry="30"/>${fgT(24,388,"odontoma composto","start")}<path class="fino" d="M72 372L84 294" opacity=".45"/>`)+
    Z("cemento",`<circle cx="200" cy="254" r="24" class="les"/><circle cx="200" cy="254" r="17" class="opq"/><path d="M190 246L208 262M188 256L202 268M196 240L212 256" style="stroke:var(--bone-line)" stroke-width="1.2" opacity=".6"/><circle class="za" cx="200" cy="254" r="32"/>${fgT(206,126,"cementoblastoma","middle")}<path class="fino" d="M206 132L202 220" opacity=".45"/>`)+
    Z("mixoma",`<ellipse class="les" cx="500" cy="190" rx="40" ry="62"/><path d="M466 166L534 166M462 194L538 194M466 222L534 222M486 132L486 248M514 136L514 246" style="stroke:var(--bone-line)" stroke-width="1.4" opacity=".6" clip-path="url(#cpMix)"/><ellipse class="za" cx="500" cy="190" rx="48" ry="70"/>${fgT(560,280,"mixoma","start")}<path class="fino" d="M558 274L530 244" opacity=".45"/>`),
    `<clipPath id="cpMix"><ellipse cx="500" cy="190" rx="40" ry="62"/></clipPath>`
  );
};
FIGS["glandulas"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const lead=(x1,y1,x2,y2)=>`<path class="fino" d="M${x1} ${y1}L${x2} ${y2}" opacity=".45"/>`;
  const geo=
    Z("submand",`<path class="glan" d="M300 330C320 300 400 296 452 316C482 330 486 360 466 380C430 404 340 398 306 372C292 360 292 344 300 330Z" style="fill-opacity:.75;stroke-dasharray:6 4"/><path class="za" d="M300 330C320 300 400 296 452 316C482 330 486 360 466 380C430 404 340 398 306 372C292 360 292 344 300 330Z"/>`)+
    Z("wharton",`<path d="M330 320C280 280 200 240 140 216C110 206 92 200 80 192" fill="none" style="stroke:#7D4F87;stroke-dasharray:7 5" stroke-width="5"/><ellipse cx="196" cy="236" rx="9" ry="6" style="fill:#5D5148"/><path class="zb" d="M330 320C280 280 200 240 140 216C110 206 92 200 80 192"/>`)+
    Z("sublingual",`<path class="glan" d="M96 212C120 196 200 200 240 222C250 232 240 244 222 244C180 244 120 236 100 228C92 224 90 216 96 212Z" style="fill-opacity:.7;stroke-dasharray:6 4"/><path class="za" d="M96 212C120 196 200 200 240 222C250 232 240 244 222 244C180 244 120 236 100 228C92 224 90 216 96 212Z"/>`)+
    Z("parotida",`<path class="glan" d="M480 34C520 20 600 24 630 50C650 90 650 170 630 230C612 280 580 320 548 330C520 300 500 250 490 200C484 150 478 90 480 34Z" style="fill-opacity:.55"/><path class="za" d="M480 34C520 20 600 24 630 50C650 90 650 170 630 230C612 280 580 320 548 330C520 300 500 250 490 200C484 150 478 90 480 34Z"/>`)+
    Z("stensen",`<path d="M486 92C420 92 340 94 300 100C280 106 262 118 252 140" fill="none" style="stroke:#7D4F87" stroke-width="7" stroke-linecap="round"/><path class="zb" d="M486 92C420 92 340 94 300 100C280 106 262 118 252 140"/>`);
  return fgSvg("Perfil da face com as glândulas salivares maiores",
    fgJaws({seio:false,extra:geo})+
    Z("parotida",lead(504,200,560,256)+fgT(564,262,"parótida"))+
    Z("stensen",lead(330,200,330,60)+fgT(330,52,"ducto parotídeo","middle"))+
    Z("submand",lead(420,390,500,330)+fgT(504,326,"submandibular"))+
    Z("wharton",lead(190,302,110,352)+fgT(4,366,"ducto submandibular"))+fgZ("wharton",sel,fgT(4,383,"e cálculo"))+
    Z("sublingual",lead(130,288,84,296)+fgT(4,300,"sublingual"))
  );
};
FIGS["atm"]=function(sel){
  const k=sel||"normal";
  const temp=`<path class="osso" d="M0 0L640 0L640 150L474 160C462 176 452 192 440 192C432 192 428 182 420 170C400 140 360 112 320 118C270 128 240 170 212 196C198 206 186 208 170 204C120 190 60 170 0 168Z"/><circle class="cav" cx="520" cy="172" r="30"/>`;
  const cond=(t)=>`<path class="osso" d="M262 400C262 330 256 280 254 240C252 200 270 160 312 158C352 156 372 186 372 220C372 256 362 300 360 400Z" transform="${t||""}"/>`;
  const DISCO="M252 214C254 186 276 162 312 156C340 154 360 166 368 184C372 160 356 136 326 134C300 134 288 148 278 158C266 168 248 176 244 198C242 208 246 214 252 214Z";
  const disco=(t)=>`<path d="${DISCO}" transform="${t||""}" style="fill:#8EB7C9;stroke:#2F5F73" stroke-width="1.6"/>`;
  const retro=(d)=>`<path d="${d}" fill="none" style="stroke:#B0665B;stroke-dasharray:4 4" stroke-width="2.2"/>`;
  const pter=`<path class="musc" d="M246 202C200 210 120 230 20 250L20 270C120 252 200 232 250 218Z"/><path class="musc" d="M256 236C200 250 120 280 20 300L20 330C120 306 200 276 258 262Z"/>`;
  let d="",lbl="";
  if(k==="normal"){d=pter+cond()+disco()+retro("M368 170C392 176 412 184 432 192M366 182C388 190 404 198 420 210");
    lbl=fgT(150,240,"eminência","middle","lbl2")+fgT(320,100,"fossa","middle","lbl2")+fgT(310,320,"côndilo","middle","lbl2")+fgT(214,126,"disco","middle","zt")+`<path class="fino" d="M226 132L290 150" opacity=".5"/>`+
      fgT(470,260,"tecido retrodiscal","start","lbl2")+`<path class="fino" d="M468 256L404 196" opacity=".5"/>`+fgT(20,360,"pterigoideo lateral","start","lbl2")+fgT(520,226,"meato acústico","middle","lbl2");}
  if(k==="comred"){d=pter+cond()+disco("translate(-46 26) rotate(-18 300 170)")+retro("M336 156C350 150 380 164 432 192");
    lbl=fgT(24,40,"boca fechada: disco à frente","start","zt")+fgT(24,62,"ao abrir, o côndilo pula sobre a banda posterior (estalido)","start","lbl2");}
  if(k==="semred"){d=pter+cond()+disco("translate(-74 40) rotate(-30 300 170) scale(1 .9)")+retro("M312 156C340 146 380 160 432 192")+fgA("M372 260L300 260","bad",3)+fgX(282,260,9);
    lbl=fgT(24,40,"disco preso à frente do côndilo","start","zt")+fgT(24,62,"o côndilo não translada: abertura limitada e desvio para o lado afetado","start","lbl2");}
  if(k==="luxacao"){d=pter+cond("translate(-176 42)")+disco("translate(-170 44)")+fgA("M380 300L230 300","bad",3);
    lbl=fgT(24,40,"côndilo à frente da eminência","start","zt")+fgT(24,62,"boca aberta, sem conseguir fechar","start","lbl2");}
  return fgSvg("Articulação temporomandibular em corte sagital",temp+`<g transform="translate(0 12)">${d}</g>`+lbl);
};
FIGS["osteotomias"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const lead=(x1,y1,x2,y2)=>`<path class="fino" d="M${x1} ${y1}L${x2} ${y2}" opacity=".45"/>`;
  const geo=
    Z("lf1",`<path class="zf" d="M28 42C120 48 240 54 352 60" style="stroke-width:4"/><path class="hit" d="M28 42C120 48 240 54 352 60"/>`)+
    Z("sagital",`<path d="M492 150L432 140" style="stroke:var(--bad);stroke-dasharray:3 6" stroke-width="3.5" fill="none" class="zd"/><path class="zf" d="M432 140C404 170 364 192 330 202L322 342" style="stroke-width:4"/><path class="hit" d="M432 140C404 170 364 192 330 202L322 342"/>`)+
    Z("vertical",`<path class="zf" d="M494 112C502 180 512 260 522 336" style="stroke-width:4;stroke:var(--odo)"/><path class="hit" d="M494 112C502 180 512 260 522 336"/>`)+
    Z("mento",`<path class="zf" d="M58 296C100 300 150 304 192 312" style="stroke-width:4"/><path class="hit" d="M58 296C100 300 150 304 192 312"/>`);
  return fgSvg("Perfil da face com as osteotomias da cirurgia ortognática",
    fgJaws({extra:geo})+
    Z("lf1",lead(86,160,100,160)+fgT(80,165,"Le Fort I","end"))+
    Z("sagital",lead(316,314,420,370)+fgT(424,378,"sagital do ramo"))+
    Z("vertical",lead(470,330,520,300)+fgT(524,296,"vertical"))+fgZ("vertical",sel,fgT(524,313,"do ramo"))+
    Z("mento",lead(110,350,130,358)+fgT(104,362,"mento","end"))
  );
};
FIGS["distancias"]=function(sel){
  const Z=(k,i)=>fgZ(k,sel,i);
  const imp=(x,y,w,h)=>{let t="";for(let i=1;i<9;i++)t+=`<path d="M${x} ${y+i*h/9}L${x+w} ${y+i*h/9-6}" style="stroke:#4B5A5D" stroke-width="1.4"/>`;
    return `<path class="metal" d="M${x} ${y}L${x+w} ${y}L${x+w} ${y+h-14}Q${x+w/2} ${y+h+6} ${x} ${y+h-14}Z"/>${t}`;};
  return fgSvg("Distâncias mínimas para instalar implantes",
    `<path class="osso" d="M20 150L340 150L340 392L20 392Z"/><path class="muc" d="M20 134L340 134L340 150L20 150Z" style="stroke:none"/>`+
    `<path class="raiz" d="M44 150C44 220 56 280 72 312C88 280 100 220 100 150Z"/><path class="dente" d="M38 150L38 92Q38 70 60 68L84 68Q106 70 106 92L106 150Z"/>`+
    imp(124,150,64,160)+imp(236,150,64,160)+
    `<path d="M20 334C120 334 240 334 340 334M20 358C120 358 240 358 340 358" style="stroke:var(--bone-line);stroke-dasharray:6 5" stroke-width="1.6" fill="none"/>`+fgT(30,376,"canal mandibular","start","lbl2")+
    `<path class="osso" d="M386 392C380 300 388 220 414 170C432 140 490 140 508 170C534 220 542 300 536 392Z"/><path class="muc" d="M408 168C428 132 494 132 514 168L506 176C490 150 432 150 416 176Z" style="stroke:none"/>`+imp(434,152,48,150)+fgT(390,128,"vestibular","middle","lbl2")+fgT(534,128,"lingual","middle","lbl2")+fgT(460,104,"corte do rebordo","middle","lbl2")+
    Z("dente",`<rect class="za" x="96" y="160" width="32" height="150" rx="6"/>${fgA2("M100 190L124 190","pri",2.5)}${fgT(112,40,"1,5 mm","middle")}<path class="fino" d="M112 46L112 186" opacity=".45"/>`)+
    Z("entre",`<rect class="za" x="186" y="160" width="52" height="150" rx="6"/>${fgA2("M188 190L236 190","pri",2.5)}${fgT(212,40,"3 mm","middle")}<path class="fino" d="M212 46L212 186" opacity=".45"/>`)+
    Z("canal",`<rect class="za" x="232" y="306" width="74" height="30" rx="6"/>${fgA2("M268 310L268 334","pri",2.5)}${fgT(312,300,"2 mm","start")}`)+
    Z("vest",`<rect class="za" x="408" y="160" width="28" height="60" rx="6"/>${fgA2("M412 196L432 196","pri",2.5)}${fgT(400,236,"1,5 a 2 mm","end")}<path class="fino" d="M402 230L420 200" opacity=".45"/>`)
  );
};
