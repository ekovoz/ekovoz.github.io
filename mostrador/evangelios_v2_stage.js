import{escapeHtml as H}from "./bridge_and_chapter.js";import*as C from "./evangelios_v2_core.js";import{formatLocalizedNumeralWeb as F}from "./i18n.js";import{resolveLanguageCapabilities}from "./language_capability_core.js";import{renderImpositionDuplexSvgDiagram}from "./print_imposition_and_duplex_svg.js";
const CS=new Set(["Arab","Hebr","Deva","Mymr","Beng","Thai","Khmr","Laoo","Taml","Telu","Knda","Mlym","Sinh","Orya","Gujr","Guru"]),CSS='.e2{max-width:720px;margin:auto;padding:8px;color:#1C1917;background:#F8F5F0;font:16px/1.5 sans-serif}.e2lg{font-size:18px}.e2b,.e2s{min-height:48px;min-width:48px;padding:8px;border:1px solid #C8C1B4;border-radius:8px;background:#FFF;color:#1C1917;font:inherit}.e2p,.e2k.on,[aria-pressed=true]{background:#69300C;color:#FFF;border-color:#69300C}[disabled]{opacity:.45}.e2g,.e2dg{display:grid;grid-template-columns:1fr 1fr;gap:8px}.e2cbx,.e2e,.e2sh,.e2tip{padding:8px;border:1px solid #D6CFC2;background:#FFF;margin:6px 0}.e2c{width:100%;display:flex;flex-direction:column;border:0;background:0;color:inherit;text-align:inherit;min-height:48px}.e2h,.e2bar,.e2a,.e2r,.e2pl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between}.e2pl{justify-content:flex-start}.e2pl *{flex:1}.e2an{border-top:1px solid #69300C;border-bottom:1px solid #69300C;padding:4px 0}.e2dc{float:inline-start;font:700 2em/.8 serif;margin-inline-end:6px}.e2cb{padding:2px 6px;border:1px solid #69300C;font-weight:700;margin-inline-end:4px}.e2e{border-inline-start:3px solid #69300C}.e2d{display:inline-flex;gap:3px}.e2d i{width:7px;height:7px;background:#D6CFC2}.e2d i.on{background:#69300C}.e2n,.e2dc,.e2cb{color:#69300C}.e2n{font-weight:600;margin-inline-end:4px}.e2t{font-size:13px;color:#57534E}';
const T=(s,e,a)=>s.uiLocale==="en"?e:a,B=(c,a,l)=>`<button type=button class="e2b${c?" "+c:""}" ${a}>${l}</button>`;
const S=(k,o,u)=>`<select class=e2s data-eva-control="${k}">${o.map(([v,t])=>`<option value="${H(v)}"${v===u?" selected":""}>${H(t)}</option>`).join("")}</select>`;
const P=(k,o,u)=>`<div class=e2pl data-eva-control="${k}">${o.map(([v,t,d])=>B("",`data-eva-set="${H(k)}:${H(v)}" aria-pressed="${v===u}"${d?" disabled":""}`,H(t))).join("")}</div>`;
const U=(i,s)=>`<svg width=${s} height=${s}><use href="#${H(i)}"/></svg>`,BL=(s,b)=>C.resolveBookLabel(b,s.bN,s.guarda,s.lang,s.lp);
const PB=(s)=>B("e2p",'id="evaV2PrintBtn" data-eva-action="toggle-print"',T(s,"Print / Configure","Imprimir / Configurar"));
const qB=(s)=>s.printBook||s.activeEncounter?.book||s.shelf?.books?.[0]?.book||"MRK",FA=(a)=>a?.languages?{...a,languages:Object.fromEntries(Object.entries(a.languages).map(([l,bs])=>[l,Object.fromEntries(Object.entries(bs||{}).filter(([,e])=>(e?.engine_rev||1)>=2))]).filter(([,k])=>Object.keys(k).length))}:null;
export function renderEvangeliosShelfHtml(st){
const h2=st.shelf.productMode==="full_series"?T(st,"Complete Series (4 Manuals)","Serie Completa (4 Manuales)"):T(st,"Gospels","Manuales"),lo=st.langOptions?.length?st.langOptions:[[st.lang,st.lang]];
const cs=(st.shelf.books||[]).map((b)=>`<div class=e2cbx><button type=button class=e2c data-eva-open-enc="${H(b.firstEncounterId)}" data-eva-book="${H(b.book)}"><span class=e2r>${U(C.EVA_BOOK_EMBLEMS[b.book]||"ico-book",20)}<strong>${H(BL(st,b.book))}</strong>${b.isPortion?`<span class=e2t>${T(st,"Portion","Porción")}</span>`:""}</span><span>${b.encounterCount} · ${b.totalVerses} vv.</span></button>${B("",`data-eva-print-book="${H(b.book)}"`,T(st,"Print","Imprimir"))}</div>`).join("");
return `<section class=e2 data-eva-screen="shelf" dir="${st.guarda?.rtl?"rtl":"ltr"}"><header class=e2h><h2>${H(h2)}</h2>${S("lang",lo,st.lang)}</header><div class=e2g>${cs}</div><div class=e2bar>${PB(st)}</div>${st.printOpen?renderEvangeliosPrintSheetHtml(st):""}</section>`;
}
export function renderEvangeliosReaderHtml(st){
const e=st.activeEncounter,g=st.guarda||{},sc=g.sc||"Latn",nf=(n)=>F(st.lang,n),hdr=C.formatHumanRange(BL(st,e.book),e,st.lang,nf);
const dots=`<span class=e2d>${[1,2,3,4,5,6].map((n)=>`<i${n<=e.station?" class=on":""}></i>`).join("")}</span><span class=e2t>${H(nf(e.station)+(e.sub?`·${nf(e.sub)}`:""))}</span>`;
const eo=(st.bookEncounters||[e]).map((x)=>[x.id,`${nf(x.n)} · ${C.formatHumanRange("",x,st.lang,nf)}`]);
const rV=(a,l)=>`<div class=e2v>${(a||[]).map((v)=>`<p${v.isAnchor?" class=e2an":""}>${v.verse===1?`<span class=${CS.has(sc)?"e2cb":"e2dc"}>${H(F(l,v.chapter))}</span>`:""}<span class=e2n>${H(F(l,v.verse))}</span>${H(v.text)}${v.isAnchor?" ★":""}</p>`).join("")}</div>`;
const vv=st.cfg?.diglossic?`<div class="e2dg">${rV(st.verses,st.lang)}${rV(st.vehVerses||[],st.vehLang||"es")}</div>`:rV(st.verses,st.lang);
const ic=g.marks?.icons||["★","?","→"],sm=st.marks||{},mks=ic.map((m,i)=>B(`e2k${sm[i]?" on":""}`,`data-eva-chip="${i}" aria-pressed="${!!sm[i]}"`,`${m} ${H([g.r,g.st][i]||"")}`)).join("");
const tip=st.activeTip!=null?`<aside class=e2tip data-eva-mark-tip="1">${H([`1 · ${g.r||"Recontar"}`,`2 · ${ic.join(" ")}`,`${ic[2]} ${g.st||""}`][st.activeTip]||"")}</aside>`:"";
return `<section class="e2${+st.cfg?.fontPt>=13?" e2lg":""}" data-eva-screen="reader" dir="${g.rtl?"rtl":"ltr"}"><header class=e2h>${B("",'data-eva-action="back-shelf"',`← ${T(st,"Books","Manuales")}`)}<strong>${H(hdr)}</strong>${S("encounter",eo,e.id)}</header><div class=e2r>${U(e.symbolId,22)}${dots}<span class=e2t>${H(g.r||"Recontar")}</span></div><aside class=e2e><strong>${H(st.echo?.label||"")}</strong><p>${H(st.echo?.text||"")}</p></aside>${vv}<div class=e2h>${mks}</div>${tip}<div class=e2bar>${st.prevId?B("",`data-eva-open-enc="${H(st.prevId)}"`,"‹"):""}${PB(st)}${st.nextId?B("",`data-eva-open-enc="${H(st.nextId)}"`,"›"):""}${st.onOpenBible?B("",`data-eva-open-bible="${H(e.startRef)}"`,T(st,"Bible","Biblia")):""}</div>${st.printOpen?renderEvangeliosPrintSheetHtml(st):""}</section>`;
}
export function renderEvangeliosPrintSheetHtml(st){
const c=st.cfg||{pace:"1y",fontPt:11.5,diglossic:false,booklet4n:false,paper:"a4"},bks=st.shelf?.books||[],cur=qB(st),bI=bks.find((b)=>b.book===cur),por=!!bI?.isPortion;
const rec=st.advice||C.computeBookletPartsRecommendation({totalVerses:bI?.totalVerses||900,booklet4n:c.booklet4n,fontPt:c.fontPt,diglossic:c.diglossic}),bv=`${c.booklet4n?"4n":"book"}-${c.paper}`,lb=(k,en,es,o,u)=>`<label class=e2t>${T(st,en,es)}${P(k,o,u)}</label>`;
const bkS=bks.length?`<label class=e2t>${T(st,"Gospel","Evangelio")}<div class=e2pl data-eva-book-selector="1">${bks.map((b)=>B("",`data-eva-set-book="${H(b.book)}" aria-pressed="${b.book===cur}"`,H(BL(st,b.book)))).join("")}</div></label>`:"";
const adv=c.booklet4n&&rec.recommendLibro1N?`<p class=e2t>${rec.estimatedParts}×4N — ${T(st,"Libro 1..N","conviene Libro 1..N")}</p>`:"";
const dup=c.booklet4n?renderImpositionDuplexSvgDiagram({uiLocale:st.uiLocale,dir:st.guarda?.rtl?"rtl":"ltr",impositionMode:"booklet_4n",foliationMode:"saddle_stitch",orientation:"landscape",paperFormat:c.paper==="letter"?"letter":"a4",duplex:true,totalPages:4,simpleCaption:true}):"";
const cta=st.route?.mode==="fast-path"?`<a class="e2b e2p" href="${H(st.route.url)}" target=_blank rel=noopener>${T(st,"Ready PDF","PDF · 1 clic")}</a>`:B("e2p",'data-eva-action="run-wasm-pdf"',T(st,"Compile locally","Compilar local"));
return `<div id="evaV2PrintSheet" class=e2sh>${bkS}${lb("pace","Pace","Ritmo",[["1y",`1 ${T(st,"yr","año")}`,por],["2y",`2 ${T(st,"yrs","años")}`]],por?"2y":c.pace)}${lb("fontPt","Font","Letra",[["11.5","11.5 pt"],["13","13.0 pt"]],+c.fontPt>=13?"13":"11.5")}${lb("diglossic","Diglossic","Diglósico",[["0","No"],["1",T(st,"Yes","Sí")]],c.diglossic?"1":"0")}${lb("binding","Format","Formato",[["book-a4","1..N A4"],["book-letter","1..N Carta"],["4n-a4","4N A4"],["4n-letter","4N Carta"]],bv)}${adv}${dup}<div class=e2a>${cta}${B("",'data-eva-action="run-wasm-single"',"2–4p")}${(st.pdfLinks||[]).map((p)=>`<a class=e2b href="${H(p.url)}" download="${H(p.name)}">${H(p.label)}</a>`).join("")}${st.wasmStatus?`<span class=e2t>${H(st.wasmStatus)}</span>`:""}</div></div>`;
}
export async function mountEvangeliosV2Stage({rootEl,dataLayer:dL,dispatchWorker:dw=null,lang="es",uiLocale="es",initialEncounterId:iE="",initialWeek:iW="",catalog=null,doc:dA=null,onOpenBible=null,onChangeLang=null}={}){
const doc=dA||rootEl?.ownerDocument||globalThis.document,inj=(id,tag,p,fn)=>{if(p&&doc?.createElement&&!doc.getElementById?.(id)){const x=doc.createElement(tag);x.id=id;fn(x);p.appendChild(x);}},q=(p)=>p?.catch(()=>null);
inj("evaV2Style","style",doc?.head,(s)=>{s.textContent=CSS;});
const[plan,gD,aR,bN,sR,lD]=await Promise.all([dL.loadEvangeliosV2Plan(),dL.loadEvangeliosV2Guarda(),q(dL.loadEvangeliosV2ArchiveIndex?.()),q(dL.loadBookNames?.(lang)),q(dL.loadEvangeliosV2SymbolDefs?.()),q(dL.loadJson?.("data/evangelios/lang_profiles_v2.json"))]);
const lp=C.resolveLangProfileV2(lang,lD),arch=FA(aR),vL=lp.br||"es",defs=C.sanitizeInlineSymbolsSvg(sR||"");
if(defs)inj("evaV2Symbols","div",doc?.body,(d)=>{d.hidden=1;d.innerHTML=defs;});
const all=(plan.encounters||[]).map(C.expandPlanEncounter),cap=resolveLanguageCapabilities(lang,{catalog}).evangelios,gB=(b)=>all.filter((x)=>x.book===b);
const bks=dL.loadEvangeliosManualBooksBatched?await dL.loadEvangeliosManualBooksBatched(lang,cap.availableBooks?.filter((b)=>C.EVA_BOOK_EMBLEMS[b]),3):{};
const chC=new Map(),lC=async(l,b)=>{const k=`${l}:${b}`;if(!chC.has(k)){const r=await q(dL.loadBookText?.(l,b));chC.set(k,r?.data?.chapters||r?.chapters||null);}return chC.get(k);};
for(const[b,p]of Object.entries(bks))chC.set(`${lang}:${b}`,p?.data?.chapters||p?.chapters||null);
const bP={};for(const b of Object.keys(bks)){const c=chC.get(`${lang}:${b}`);bP[b]=new Set(gB(b).filter((e)=>C.resolveEncounterVersesTolerant(e,c).verses.length>0).map((e)=>e.id));}
const shelf=C.summarizeEvangeliosShelf(all,cap,arch,lang),fE=(id)=>all.find((x)=>x.id===id),enc0=fE(iE)||(iW?all.find((x)=>x.id.startsWith("mrk-")):null);
const st={lang,uiLocale,lp,vehLang:vL,bN,guarda:C.resolveGuardaForLocale(gD,lang,uiLocale,lD),langOptions:Object.values(catalog?.packs||catalog||{}).flatMap((x)=>x?.lang?[[x.lang,x.autonym||x.name||x.lang]]:[]),shelf,screen:enc0?"reader":"shelf",activeEncounter:enc0,printBook:enc0?.book||shelf.books[0]?.book||"MRK",marks:{},activeTip:null,printOpen:false,cfg:{pace:"1y",fontPt:11.5,diglossic:false,booklet4n:false,paper:"a4"},wasmStatus:"",pdfLinks:[],onOpenBible:!!onOpenBible},fB=(bk)=>shelf.books.find((x)=>x.book===bk),sb=(b)=>{st.printBook=b;st.pdfLinks=[];};
const openEnc=(id)=>{const x=fE(id);if(x){st.activeEncounter=x;st.printBook=x.book;st.screen="reader";st.activeTip=null;}};
const mkE=async(e,v,cL)=>C.resolveEchoCascade4Level(e,{lookupRangeText:async(b,r)=>C.extractRangeVerses(r,await lC(cL,b)),lookupVehicularRangeText:st.cfg.diglossic&&vL!==cL?async(b,r)=>C.extractRangeVerses(r,await lC(vL,b)):null,resolveEchoBookTitle:(b)=>C.resolveBookLabel(b,bN,gD,cL,lD),guardaLocale:st.guarda,anchorText:v.find((x)=>x.isAnchor)?.text||""});
async function paint(){
const e=st.activeEncounter,bk=qB(st),sB=fB(bk);if(sB?.isPortion)st.cfg.pace="2y";
if(e){
const r=C.resolveEncounterVersesTolerant(e,await lC(lang,e.book));st.verses=r.verses;
st.vehVerses=st.cfg.diglossic&&vL!==lang?C.resolveEncounterVersesTolerant(e,await lC(vL,e.book)).verses:[];
st.echo=await mkE(e,r.verses,lang);
const bkE=C.filterEncountersByPace(gB(e.book),st.cfg.pace,{isPortion:!!sB?.isPortion,presentIds:bP[e.book]||null}),idx=bkE.findIndex((x)=>x.id===e.id);
st.bookEncounters=bkE;st.prevId=idx>0?bkE[idx-1].id:"";st.nextId=idx>=0&&idx<bkE.length-1?bkE[idx+1].id:"";
}
st.route=C.resolveHybridPdfRoute({lang,bookCode:bk,archiveIndex:arch,online:globalThis.navigator?.onLine!==false,...st.cfg});
rootEl.innerHTML=st.screen==="reader"?renderEvangeliosReaderHtml(st):renderEvangeliosShelfHtml(st);
}
async function runExport(single){
if(!dw){st.wasmStatus="!worker";return paint();}
const bk=qB(st),sB=fB(bk),encs=single&&st.activeEncounter?[st.activeEncounter]:C.filterEncountersByPace(gB(bk),st.cfg.pace,{isPortion:!!sB?.isPortion,presentIds:bP[bk]});
const chs=await lC(lang,bk),vC=st.cfg.diglossic&&vL!==lang?await lC(vL,bk):null;
const req=async(c,l)=>Promise.all(encs.map(async(e)=>{const r=C.resolveEncounterVersesTolerant(e,c),ec=await mkE(e,r.verses,l);return{...e,rangeLabel:C.formatHumanRange("",e,l).trim(),echoLabel:ec.label,echoText:ec.text,verses:r.verses};}));
st.wasmStatus="...";await paint();
const res=await dw({type:"RENDER_EVANGELIOS_V2",langCode:lang,vehicularLangCode:vL,bookCode:bk,bookTitle:BL(st,bk),script:st.guarda.sc,marksMode:lp.m,editionId:st.cfg.diglossic?18:17,booklet4n:!single&&st.cfg.booklet4n,letter:st.cfg.paper==="letter",largePrint13pt:st.cfg.fontPt>=13,guarda:{stepLabel:st.guarda.marks?.icons?.[1]||"?",retell:st.guarda.r,shine:st.guarda.sh,question:st.guarda.q,step:st.guarda.st,isRtl:st.guarda.rtl},encounters:await req(chs,lang),vehicularEncounters:vC?await req(vC,vL):undefined});
const ps=res?.parts||(res?.pdfBytes?[res]:[]);
st.pdfLinks=ps.map((p,i)=>({url:URL.createObjectURL(new Blob([p.pdfBytes],{type:"application/pdf"})),name:`${lang}_${bk.toLowerCase()}${single?`_${st.activeEncounter?.id||"e"}`:`_p${i+1}`}.pdf`,label:ps.length>1?`P${i+1}`:"PDF"}));
st.wasmStatus=res?.ok?`${ps.length} PDF`:res?.error||"Err";await paint();
}
rootEl._evaAc?.abort?.();const ac=new AbortController();rootEl._evaAc=ac;
rootEl.addEventListener("change",async(ev)=>{const k=ev.target?.dataset?.evaControl,v=ev.target?.value;if(k==="lang"){await onChangeLang?.(v);return;}if(k==="encounter")openEnc(v);await paint();},{signal:ac.signal});
rootEl.addEventListener("click",async(ev)=>{
const t=ev.target?.closest?.("[data-eva-open-enc],[data-eva-print-book],[data-eva-set-book],[data-eva-set],[data-eva-action],[data-eva-open-bible],[data-eva-chip]"),d=t?.dataset;if(!d)return;
if(d.evaOpenEnc)openEnc(d.evaOpenEnc);
else if(d.evaPrintBook){sb(d.evaPrintBook);st.printOpen=1;}
else if(d.evaSetBook)sb(d.evaSetBook);
else if(d.evaSet){const[k,v]=d.evaSet.split(":");if(k==="pace")st.cfg.pace=v;else if(k==="fontPt")st.cfg.fontPt=+v>=13?13:11.5;else if(k==="diglossic")st.cfg.diglossic=v==="1";else if(k==="binding"){st.cfg.booklet4n=v.startsWith("4n");st.cfg.paper=v.endsWith("letter")?"letter":"a4";}}
else if(d.evaAction==="back-shelf"){st.screen="shelf";st.activeTip=null;}
else if(d.evaAction==="toggle-print")st.printOpen=!st.printOpen;
else if(d.evaAction?.startsWith("run-wasm"))await runExport(d.evaAction.endsWith("single"));
else if(d.evaOpenBible&&onOpenBible)onOpenBible(d.evaOpenBible);
else if(d.evaChip!=null){st.marks[d.evaChip]=!st.marks[d.evaChip];st.activeTip=st.activeTip===+d.evaChip?null:+d.evaChip;}
await paint();
},{signal:ac.signal});
await paint();return{getState:()=>st,paint,unmount:()=>ac.abort()};
}
