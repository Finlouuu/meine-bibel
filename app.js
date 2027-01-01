let bibleData=null;
let books=["1. Mose","2. Mose","Psalmen","Sprüche","Matthäus","Markus","Lukas","Johannes","Römer"];
let chapter=1,currentTool="pen",activeCanvas=null,history=[];
const $=id=>document.getElementById(id);
const bookSelect=$("bookSelect");
const BIBLE_DB="studyBibleLocal", BIBLE_STORE="bible", BIBLE_KEY="imported";
function openBibleDb(){return new Promise((resolve,reject)=>{const r=indexedDB.open(BIBLE_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(BIBLE_STORE))r.result.createObjectStore(BIBLE_STORE);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function saveBible(data){const db=await openBibleDb();return new Promise((resolve,reject)=>{const tx=db.transaction(BIBLE_STORE,"readwrite");tx.objectStore(BIBLE_STORE).put(data,BIBLE_KEY);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
async function loadBible(){const db=await openBibleDb();return new Promise((resolve,reject)=>{const tx=db.transaction(BIBLE_STORE,"readonly"),r=tx.objectStore(BIBLE_STORE).get(BIBLE_KEY);r.onsuccess=()=>{db.close();resolve(r.result||null);};r.onerror=()=>{db.close();reject(r.error);};});}
function populateBooks(){const previous=bookSelect.value;bookSelect.innerHTML="";books.forEach(b=>{const o=document.createElement("option");o.value=b;o.textContent=b;bookSelect.append(o);});bookSelect.value=books.includes(previous)?previous:(books.includes("Psalmen")?"Psalmen":books[0]);}
function storageKey(canvas){return `studyBible:${bookSelect.value}:${chapter}:${canvas.id}`;}
function drawText(){
 const b=bookSelect.value, chapterData=bibleData?.[b]?.[chapter];
 $("pageBook").textContent=b.toUpperCase();$("pageChapter").textContent=chapter;$("chapterLabel").textContent=`Kapitel ${chapter}`;
 $("chapterTitle").textContent=chapterData?.title||"";
 const verses=chapterData?.verses||[];
 const footnotes=chapterData?.footnotes||[];
 $("bibleText").innerHTML=(verses.map(v=>`<p class="verse"><sup>${v.n}</sup>${escapeHtml(v.text)}</p>`).join("") || '<p class="verse">Bitte importiere deine Bibel-PDF, damit der Text hier erscheint.</p>') + (footnotes.length?`<div class="bible-footnotes">${footnotes.map(n=>`<p>${escapeHtml(n)}</p>`).join("")}</div>`:"");
 const max=Object.keys(bibleData?.[b]||{}).length||1;
 $("prevChapter").disabled=chapter<=1;$("nextChapter").disabled=chapter>=max;
 requestAnimationFrame(()=>document.querySelectorAll("canvas").forEach(c=>{const w=c.clientWidth,h=c.clientHeight;c.width=Math.max(1,w*devicePixelRatio);c.height=Math.max(1,h*devicePixelRatio);let ctx=c.getContext("2d");ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);let saved=localStorage.getItem(storageKey(c));if(saved){let img=new Image();img.onload=()=>ctx.drawImage(img,0,0,w,h);img.src=saved;}}));
}
const CANONICAL_BOOKS=["1. Mose","2. Mose","3. Mose","4. Mose","5. Mose","Josua","Richter","Rut","1. Samuel","2. Samuel","1. Könige","2. Könige","1. Chronik","2. Chronik","Esra","Nehemia","Ester","Hiob","Psalmen","Sprüche","Prediger","Hohelied","Jesaja","Jeremia","Klagelieder","Hesekiel","Daniel","Hosea","Joel","Amos","Obadja","Jona","Micha","Nahum","Habakuk","Zefanja","Haggai","Sacharja","Maleachi","Matthäus","Markus","Lukas","Johannes","Apostelgeschichte","Römer","1. Korinther","2. Korinther","Galater","Epheser","Philipper","Kolosser","1. Thessalonicher","2. Thessalonicher","1. Timotheus","2. Timotheus","Titus","Philemon","Hebräer","Jakobus","1. Petrus","2. Petrus","1. Johannes","2. Johannes","3. Johannes","Judas","Offenbarung"];
function canonicalBookName(raw){
 const name=String(raw||"").trim().replace(/\s+/g," ");
 // PDF-Inhaltsverzeichnisse bzw. erkannte Überschriften hängen gelegentlich
 // die Kapitelnummer an den Buchnamen (z.B. "Jesaja 1"). Diese gehört nicht
 // zum Buch und wird hier entfernt.
 const match=CANONICAL_BOOKS.slice().sort((a,b)=>b.length-a.length).find(book=>name===book || new RegExp("^"+book.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\s+\\d{1,3}$").test(name));
 return match||name;
}
function normalizeBibleBooks(data){
 const normalized={};
 for(const [rawBook,chapters] of Object.entries(data||{})){
   const book=canonicalBookName(rawBook);
   if(!normalized[book])normalized[book]={};
   for(const [ch,content] of Object.entries(chapters||{})) if(!normalized[book][ch]) normalized[book][ch]=content;
 }
 return normalized;
}
function migrateBookAnnotations(){
 // Vorhandene Stiftspuren von versehentlich doppelt angelegten Buchnamen behalten.
 for(let i=localStorage.length-1;i>=0;i--){
   const key=localStorage.key(i);if(!key||!key.startsWith("studyBible:"))continue;
   const parts=key.split(":");if(parts.length<4)continue;
   const canonical=canonicalBookName(parts[1]);if(canonical===parts[1])continue;
   const target=[parts[0],canonical,...parts.slice(2)].join(":");
   if(localStorage.getItem(target)===null){localStorage.setItem(target,localStorage.getItem(key));}
   localStorage.removeItem(key);
 }
}
const READING_KEY="studyBible:readingPosition";
function readReadingPosition(){try{return JSON.parse(localStorage.getItem(READING_KEY)||"{}")}catch(_){return {}}}
function saveReadingPosition(){const state=readReadingPosition();state.book=bookSelect.value;state.chapter=chapter;state.perBook=state.perBook||{};if(bookSelect.value)state.perBook[bookSelect.value]=chapter;localStorage.setItem(READING_KEY,JSON.stringify(state));}
function restoreReadingPosition(){const state=readReadingPosition();if(state.book&&books.includes(state.book))bookSelect.value=state.book;const perBook=state.perBook||{};const wanted=Number(perBook[bookSelect.value]||state.chapter||1);const max=Object.keys(bibleData?.[bookSelect.value]||{}).length||1;chapter=Math.max(1,Math.min(max,wanted));}
function applyBible(data){bibleData=normalizeBibleBooks(data);books=Object.keys(bibleData);migrateBookAnnotations();populateBooks();restoreReadingPosition();drawText();$("biblePdfStatusIdle").textContent=`Bibel ist eingerichtet: ${books.length} Bücher. Du kannst jetzt direkt im Text schreiben und markieren.`;}
bookSelect.addEventListener("change",()=>{const state=readReadingPosition();state.perBook=state.perBook||{};if(state.book)state.perBook[state.book]=chapter;chapter=Number(state.perBook[bookSelect.value]||1);state.book=bookSelect.value;state.chapter=chapter;state.perBook[bookSelect.value]=chapter;localStorage.setItem(READING_KEY,JSON.stringify(state));drawText();});
$("prevChapter").onclick=()=>{chapter=Math.max(1,chapter-1);drawText();saveReadingPosition()};
$("nextChapter").onclick=()=>{const max=Object.keys(bibleData?.[bookSelect.value]||{}).length||1;chapter=Math.min(max,chapter+1);drawText();saveReadingPosition()};

// PDF.js liest die ausgewählte Datei ausschließlich im Browser dieses iPads.
// Textteile werden anhand ihrer PDF-Position verbunden: so entstehen keine
// künstlichen Leerzeichen mitten in Wörtern.
function joinPdfLine(parts){
 const sorted=parts.sort((a,b)=>a.x-b.x);let out="",previous=null;
 for(const part of sorted){
   let value=String(part.s||"");
   if(!value)continue;
   if(previous){
     const gap=part.x-(previous.x+(previous.width||0));
     const threshold=Math.max(1.25,Math.min(2.4,(part.size||15)*0.13));
     if(gap>threshold&&!/\s$/.test(out)&&!/^\s/.test(value))out+=" ";
   }
   out+=value;previous=part;
 }
 return out.replace(/[\u00a0\t]+/g," ").replace(/\s{2,}/g," ").trim();
}
async function readBiblePdf(file){
 const progress=$("bibleImportProgress"),status=$("biblePdfStatus"),bar=$("bibleProgressBar");progress.hidden=false;$("biblePdfStatusIdle").hidden=true;
 const set=(pct,msg)=>{bar.style.width=pct+"%";status.textContent=msg;};
 set(1,"PDF-Bibliothek wird geladen …");
 const pdfjs=await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
 pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
 const bytes=await file.arrayBuffer();const pdf=await pdfjs.getDocument({data:bytes}).promise;
 const chapters=[];let current=null;
 const marker=/^\s*\/\^\\?\s*(.+?)\s+(\d{1,3})\s*$/;
 for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
   const page=await pdf.getPage(pageNo),content=await page.getTextContent();
   const lines=[];
   for(const item of content.items){
     if(!item.str||!item.str.trim())continue;
     const y=Math.round(item.transform[5]);let line=lines.find(x=>Math.abs(x.y-y)<=2);
     if(!line){line={y,parts:[]};lines.push(line);}
     line.parts.push({x:item.transform[4],width:item.width||0,size:Math.hypot(item.transform[0]||0,item.transform[1]||0)||item.height||15,s:item.str});
   }
   lines.sort((a,b)=>b.y-a.y);
   const texts=lines.map(l=>joinPdfLine(l.parts));
   for(let i=0;i<texts.length;i++){
     const line=texts[i];const m=line.match(marker);
     if(m){if(current)chapters.push(current);current={book:m[1].trim(),chapter:Number(m[2]),title:"",body:[],footnotes:[]};
       let t=texts[i+1]||"";if(t&&!/^\d+[,.:]/.test(t)&&!/^\d+\s/.test(t)){current.title=t;i++;}continue;}
     if(current&&line){
       // Kleine Erläuterungen am Seitenfuß beginnen mit der Versreferenz (z.B. 24,62:).
       if(/^\d{1,3},\d{1,3}:/.test(line))current.footnotes.push(line);
       else current.body.push(line);
     }
   }
   if(pageNo%20===0||pageNo===pdf.numPages)set(3+Math.round(pageNo/pdf.numPages*80),`Lese PDF: Seite ${pageNo} von ${pdf.numPages} …`);
 }
 if(current)chapters.push(current);
 if(!chapters.length)throw new Error("Keine Kapitelüberschriften erkannt. Die PDF hat möglicherweise ein anderes Layout.");
 const result={};
 for(const ch of chapters){
   const book=canonicalBookName(ch.book);if(!result[book])result[book]={};
   const clean=ch.body.join(" ").replace(/\s+/g," ").trim();
   const matches=[];const re=/(?:^|\s)(\d{1,3})\s+(?=[A-Za-zÄÖÜäöüß„\"(])/g;let m;
   while((m=re.exec(clean))!==null)matches.push({n:Number(m[1]),at:m.index+(m[0].length-m[0].trimStart().length)+m[1].length+1});
   const verses=[];let expected=1;
   for(let i=0;i<matches.length;i++){
     const hit=matches[i];if(hit.n!==expected)continue;
     const next=matches.slice(i+1).find(x=>x.n===expected+1);const end=next?next.at-String(next.n).length-1:clean.length;
     let v=clean.slice(hit.at,end).trim();
     v=v.replace(/\s+\d{1,3},\d{1,3}:.*$/," ").replace(/\*/g,"").replace(/\s+/g," ").replace(/\s+([,.;:!?])/g,"$1").trim();
     if(v)verses.push({n:expected,text:v});expected++;
   }
   if(verses.length)result[book][ch.chapter]={title:ch.title,verses,footnotes:ch.footnotes};
 }
 const usable=Object.fromEntries(Object.entries(result).filter(([b,c])=>Object.keys(c).length));
 if(Object.keys(usable).length<50)throw new Error(`Es wurden nur ${Object.keys(usable).length} Bücher erkannt. Bitte nicht abbrechen oder die PDF löschen; wir prüfen das Format.`);
 set(88,"Texte werden lokal auf diesem iPad gespeichert …");await saveBible(usable);set(100,"Fertig! Deine Bibeltexte sind jetzt im Studienbibel-Layout.");applyBible(usable);
}
$("importBiblePdf").onclick=()=>$("biblePdfFile").click();
$("biblePdfFile").addEventListener("change",async e=>{const f=e.target.files?.[0];if(!f)return;try{await readBiblePdf(f);}catch(err){console.error(err);$("biblePdfStatus").textContent="Import fehlgeschlagen: "+(err.message||"Unbekannter Fehler");}e.target.value="";});
populateBooks();
loadBible().then(data=>{if(data)applyBible(data);else{restoreReadingPosition();drawText();}}).catch(()=>{restoreReadingPosition();drawText();});

function setupCanvas(canvas){
 const ctx=canvas.getContext("2d",{desynchronized:true,alpha:true});
 let drawing=false,last=null,lastMid=null,activePointerId=null,smoothedPressure=.5,markerLayer=null,markerCtx=null,markerPoints=[],markerBase=null;
 const point=e=>{
   const r=canvas.getBoundingClientRect();
   return {x:e.clientX-r.left,y:e.clientY-r.top,pressure:e.pressure>0?e.pressure:.5};
 };
 const widthFor=p=>{
   const base=Number($("inkWidth").value);
   if(currentTool==="eraser")return Math.max(12,base*4.8);
   if(currentTool==="marker")return Math.max(10,base*3.0);
   return Math.max(1.55,base*(.94+(p.pressure||.5)*.12));
 };
 const strokeColor=()=>$("inkColor").value;
 const paintSample=p=>{
   if(!last){last=p;return;}
   smoothedPressure=smoothedPressure*.72+p.pressure*.28;p.pressure=smoothedPressure;
   const mid={x:(last.x+p.x)/2,y:(last.y+p.y)/2};
   if(currentTool==="marker"){
     markerPoints.push({x:p.x,y:p.y});
   }else{
     ctx.globalCompositeOperation=currentTool==="eraser"?"destination-out":"source-over";
     ctx.strokeStyle=strokeColor();ctx.lineWidth=widthFor(p);ctx.lineCap="round";ctx.lineJoin="round";
     ctx.beginPath();ctx.moveTo(lastMid?lastMid.x:last.x,lastMid?lastMid.y:last.y);
     ctx.quadraticCurveTo(last.x,last.y,mid.x,mid.y);ctx.stroke();
   }
   last=p;lastMid=mid;
 };
 canvas.addEventListener("pointerdown",e=>{
   if(e.pointerType==="touch")return;
   e.preventDefault();e.stopImmediatePropagation();
   try{canvas.setPointerCapture(e.pointerId);}catch(_){}
   drawing=true;activePointerId=e.pointerId;activeCanvas=canvas;last=point(e);lastMid=null;smoothedPressure=last.pressure;markerPoints=[];markerBase=ctx.getImageData(0,0,canvas.width,canvas.height);
   history.push(ctx.getImageData(0,0,canvas.width,canvas.height));
   if(currentTool==="marker"){
     markerLayer=document.createElement("canvas");markerLayer.width=canvas.width;markerLayer.height=canvas.height;markerCtx=markerLayer.getContext("2d");
     markerCtx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
     markerCtx.strokeStyle=strokeColor();markerCtx.lineWidth=Math.max(10,Number($("inkWidth").value)*3);markerCtx.lineCap="butt";markerCtx.lineJoin="round";markerPoints.push({x:last.x,y:last.y});
   }else{
     ctx.globalCompositeOperation=currentTool==="eraser"?"destination-out":"source-over";ctx.fillStyle=strokeColor();ctx.beginPath();ctx.arc(last.x,last.y,Math.max(.8,widthFor(last)/2),0,Math.PI*2);ctx.fill();
   }
 },{passive:false,capture:true});
 canvas.addEventListener("pointermove",e=>{
   if(!drawing||e.pointerId!==activePointerId)return;
   e.preventDefault();e.stopImmediatePropagation();
   const events=typeof e.getCoalescedEvents==="function"?e.getCoalescedEvents():[e];
   for(const sample of events)paintSample(point(sample));
   if(currentTool==="marker"&&markerLayer&&markerPoints.length){
     markerCtx.clearRect(0,0,canvas.clientWidth,canvas.clientHeight);
     markerCtx.beginPath();markerCtx.moveTo(markerPoints[0].x,markerPoints[0].y);
     for(let i=1;i<markerPoints.length-1;i++){const mid={x:(markerPoints[i].x+markerPoints[i+1].x)/2,y:(markerPoints[i].y+markerPoints[i+1].y)/2};markerCtx.quadraticCurveTo(markerPoints[i].x,markerPoints[i].y,mid.x,mid.y);}
     if(markerPoints.length>1){const end=markerPoints[markerPoints.length-1];markerCtx.lineTo(end.x,end.y);}else{markerCtx.lineTo(markerPoints[0].x+.01,markerPoints[0].y);}
     markerCtx.strokeStyle=strokeColor();markerCtx.lineWidth=Math.max(10,Number($("inkWidth").value)*3);markerCtx.lineCap="butt";markerCtx.lineJoin="round";markerCtx.stroke();
     ctx.putImageData(markerBase,0,0);ctx.save();ctx.globalAlpha=.13;ctx.globalCompositeOperation="source-over";ctx.drawImage(markerLayer,0,0,canvas.width,canvas.height);ctx.restore();
   }
 },{passive:false,capture:true});
 const finish=e=>{
   if(!drawing||(e&&e.pointerId!==activePointerId))return;
   if(last&&currentTool!=="marker"){ctx.globalCompositeOperation=currentTool==="eraser"?"destination-out":"source-over";ctx.strokeStyle=strokeColor();ctx.lineWidth=widthFor(last);ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();if(lastMid){ctx.moveTo(lastMid.x,lastMid.y);ctx.lineTo(last.x,last.y);}else{ctx.moveTo(last.x-.01,last.y);ctx.lineTo(last.x+.01,last.y);}ctx.stroke();}
   if(currentTool==="marker"&&markerLayer&&markerPoints.length){
     // Keep the live preview as the final result; only redraw the final cap, without round blobs.
     ctx.putImageData(markerBase,0,0);ctx.save();ctx.globalAlpha=.13;ctx.globalCompositeOperation="source-over";ctx.drawImage(markerLayer,0,0,canvas.width,canvas.height);ctx.restore();
     markerLayer=null;markerCtx=null;markerPoints=[];markerBase=null;
   }
   drawing=false;activePointerId=null;last=null;lastMid=null;ctx.globalCompositeOperation="source-over";
   try{localStorage.setItem(storageKey(canvas),canvas.toDataURL("image/png"));$("saveStatus").textContent="Gespeichert ✓";}catch(err){$("saveStatus").textContent="Speicher voll – bitte Sicherung erstellen";}
 };
 canvas.addEventListener("pointerup",finish,{capture:true});canvas.addEventListener("pointercancel",finish,{capture:true});canvas.addEventListener("lostpointercapture",finish,{capture:true});
}
function hexToRgba(hex,a){let n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`;}
document.querySelectorAll("canvas").forEach(setupCanvas);
document.querySelectorAll(".tool[data-tool]").forEach(btn=>btn.onclick=()=>{currentTool=btn.dataset.tool;document.querySelectorAll(".tool[data-tool]").forEach(x=>x.classList.toggle("active",x===btn));});
document.querySelectorAll(".meaning-swatch").forEach(btn=>btn.onclick=()=>{
  $("inkColor").value=btn.dataset.color;
  document.querySelectorAll(".meaning-swatch").forEach(x=>x.classList.toggle("active",x===btn));
}); 
$("inkColor").addEventListener("input",()=>{
  document.querySelectorAll(".meaning-swatch").forEach(x=>x.classList.toggle("active",x.dataset.color.toLowerCase()===$("inkColor").value.toLowerCase()));
});
$("undoBtn").onclick=()=>{if(!activeCanvas)return;const ctx=activeCanvas.getContext("2d");let snap=history.pop();if(snap)ctx.putImageData(snap,0,0);localStorage.setItem(storageKey(activeCanvas),activeCanvas.toDataURL("image/png"));};
document.querySelectorAll("canvas").forEach(c=>c.addEventListener("pointerdown",()=>activeCanvas=c));
document.querySelectorAll(".navitem").forEach(btn=>btn.onclick=()=>{document.querySelectorAll(".navitem").forEach(x=>x.classList.toggle("selected",x===btn));document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===btn.dataset.view));});
let prayers=JSON.parse(localStorage.getItem("studyBible:prayers")||"[]");
function renderPrayers(){$("prayerList").innerHTML=prayers.map((p,i)=>{const date=p.createdAt?new Date(p.createdAt).toLocaleString("de-DE",{dateStyle:"long",timeStyle:"short"}):p.date||"Ohne Datum";return `<article class="prayer-entry"><strong>${escapeHtml(p.title||"Mein Gebet")}</strong><small> · ${escapeHtml(date)}</small><p>${escapeHtml(p.body)}</p><button class="tool" data-delete="${i}">Löschen</button></article>`;}).join("");document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{prayers.splice(Number(b.dataset.delete),1);savePrayers();});}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function savePrayers(){localStorage.setItem("studyBible:prayers",JSON.stringify(prayers));renderPrayers();}
$("savePrayer").onclick=()=>{let body=$("prayerBody").value.trim();if(!body)return;$("journalStatus").textContent="Gespeichert";prayers.unshift({id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())),title:$("prayerTitle").value.trim(),body,createdAt:new Date().toISOString(),date:new Date().toLocaleDateString("de-DE")});savePrayers();$("prayerTitle").value="";$("prayerBody").value="";};
renderPrayers();

$("installHelp").onclick=()=>$("installDialog").showModal();$("closeDialog").onclick=$("okDialog").onclick=()=>$("installDialog").close();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
drawText();

// Private Datensicherung: alle lokalen Studienbibel-Daten exportieren/importieren.
$("exportBackup").onclick=()=>{
  const data={app:"Meine Studienbibel",version:1,createdAt:new Date().toISOString(),items:{}};
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(key && key.startsWith("studyBible:")) data.items[key]=localStorage.getItem(key);
  }
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=`meine-studienbibel-sicherung-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  $("backupStatus").textContent="Sicherung erstellt. Speichere die JSON-Datei in der Dateien-App.";
};
$("importBackup").onclick=()=>$("backupFile").click();
$("backupFile").addEventListener("change",async e=>{
  const file=e.target.files && e.target.files[0];if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(data.app!=="Meine Studienbibel" || !data.items || typeof data.items!=="object") throw new Error("Ungültige Sicherungsdatei");
    if(!confirm("Die vorhandenen Studienbibel-Daten auf diesem Gerät werden durch die Sicherung ersetzt. Möchtest du fortfahren?")){e.target.value="";return;}
    Object.keys(localStorage).filter(k=>k.startsWith("studyBible:")).forEach(k=>localStorage.removeItem(k));
    for(const [key,value] of Object.entries(data.items)){
      if(key.startsWith("studyBible:") && typeof value==="string") localStorage.setItem(key,value);
    }
    $("backupStatus").textContent="Sicherung wiederhergestellt. Die Studienbibel wird neu geladen …";
    setTimeout(()=>location.reload(),700);
  }catch(err){
    $("backupStatus").textContent="Diese Datei konnte nicht als Studienbibel-Sicherung gelesen werden.";
  }
  e.target.value="";
});

// Verhindert die blaue Safari-Textauswahl in der Werkzeugleiste, ohne Schaltflächen zu blockieren.
const fixedToolrail = document.getElementById("fixedToolrail");
if (fixedToolrail) {
  fixedToolrail.addEventListener("selectstart", e => e.preventDefault());
  fixedToolrail.addEventListener("contextmenu", e => e.preventDefault());
}

// Verhindert, dass Safari eine alte oder neue Textauswahl im Bibelbereich stehen lässt.
document.addEventListener("selectionchange",()=>{
  const sel=window.getSelection();
  if(!sel||sel.isCollapsed)return;
  const node=sel.anchorNode;
  const el=node&&(node.nodeType===1?node:node.parentElement);
  if(el&&el.closest&&el.closest(".paper")){sel.removeAllRanges();}
});
document.querySelectorAll(".paper").forEach(p=>{
  p.addEventListener("pointerdown",()=>{const sel=window.getSelection();if(sel&&!sel.isCollapsed)sel.removeAllRanges();},{capture:true});
  p.addEventListener("contextmenu",e=>e.preventDefault());
});
