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
 $("bibleText").innerHTML=verses.map(v=>`<p class="verse"><sup>${v.n}</sup>${escapeHtml(v.text)}</p>`).join("") || '<p class="verse">Bitte importiere deine Bibel-PDF, damit der Text hier erscheint.</p>';
 const max=Object.keys(bibleData?.[b]||{}).length||1;
 $("prevChapter").disabled=chapter<=1;$("nextChapter").disabled=chapter>=max;
 requestAnimationFrame(()=>document.querySelectorAll("canvas").forEach(c=>{const w=c.clientWidth,h=c.clientHeight;c.width=Math.max(1,w*devicePixelRatio);c.height=Math.max(1,h*devicePixelRatio);let ctx=c.getContext("2d");ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);let saved=localStorage.getItem(storageKey(c));if(saved){let img=new Image();img.onload=()=>ctx.drawImage(img,0,0,w,h);img.src=saved;}}));
}
function applyBible(data){bibleData=data;books=Object.keys(data);populateBooks();chapter=1;drawText();$("biblePdfStatusIdle").textContent=`Bibel ist eingerichtet: ${books.length} Bücher. Du kannst jetzt direkt im Text schreiben und markieren.`;}
bookSelect.addEventListener("change",()=>{chapter=1;drawText()});
$("prevChapter").onclick=()=>{chapter=Math.max(1,chapter-1);drawText()};
$("nextChapter").onclick=()=>{const max=Object.keys(bibleData?.[bookSelect.value]||{}).length||1;chapter=Math.min(max,chapter+1);drawText()};

// PDF.js liest die ausgewählte Datei ausschließlich im Browser dieses iPads.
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
   const lines=[];for(const item of content.items){if(!item.str||!item.str.trim())continue;const y=Math.round(item.transform[5]);let line=lines.find(x=>Math.abs(x.y-y)<=2);if(!line){line={y,parts:[]};lines.push(line);}line.parts.push({x:item.transform[4],s:item.str});}
   lines.sort((a,b)=>b.y-a.y);const texts=lines.map(l=>l.parts.sort((a,b)=>a.x-b.x).map(p=>p.s).join(" ").replace(/\s+/g," ").trim());
   for(let i=0;i<texts.length;i++){
     const m=texts[i].match(marker);
     if(m){if(current)chapters.push(current);current={book:m[1].trim(),chapter:Number(m[2]),title:"",body:[]};
       let t=texts[i+1]||"";if(t&&!/^\d+[,.:]/.test(t)&&!/^\d+\s/.test(t)){current.title=t;i++;}continue;}
     if(current)current.body.push(texts[i]);
   }
   if(pageNo%20===0||pageNo===pdf.numPages)set(3+Math.round(pageNo/pdf.numPages*80),`Lese PDF: Seite ${pageNo} von ${pdf.numPages} …`);
 }
 if(current)chapters.push(current);
 if(!chapters.length)throw new Error("Keine Kapitelüberschriften erkannt. Die PDF hat möglicherweise ein anderes Layout.");
 const result={};for(const ch of chapters){if(!result[ch.book])result[ch.book]={};const text=ch.body.join(" ").replace(/\s+/g," ");
   // Verse werden anhand der fortlaufenden Versnummern getrennt. Fußnoten werden ausgelassen.
   const clean=text;
   const matches=[];const re=/(?:^|\s)(\d{1,3})\s+(?=[A-Za-zÄÖÜäöüß„"(])/g;let m;while((m=re.exec(clean))!==null)matches.push({n:Number(m[1]),at:m.index+(m[0].length-m[0].trimStart().length)+m[1].length+1});
   const verses=[];let expected=1;for(let i=0;i<matches.length;i++){const hit=matches[i];if(hit.n!==expected)continue;const next=matches.slice(i+1).find(x=>x.n===expected+1);const end=next?next.at-String(next.n).length-1:clean.length;let v=clean.slice(hit.at,end).trim();v=v.replace(/\s+\d{1,3},\d{1,3}:.*$/," ").replace(/\*/g,"").replace(/\s+/g," ").replace(/\s+([,.;:!?])/g,"$1");if(v)verses.push({n:expected,text:v});expected++;}
   if(verses.length)result[ch.book][ch.chapter]={title:ch.title,verses};
 }
 const usable=Object.fromEntries(Object.entries(result).filter(([b,c])=>Object.keys(c).length));
 if(Object.keys(usable).length<50)throw new Error(`Es wurden nur ${Object.keys(usable).length} Bücher erkannt. Bitte nicht abbrechen oder die PDF löschen; wir prüfen das Format.`);
 set(88,"Texte werden lokal auf diesem iPad gespeichert …");await saveBible(usable);set(100,"Fertig! Deine Bibeltexte sind jetzt im Studienbibel-Layout.");applyBible(usable);
}
$("importBiblePdf").onclick=()=>$("biblePdfFile").click();
$("biblePdfFile").addEventListener("change",async e=>{const f=e.target.files?.[0];if(!f)return;try{await readBiblePdf(f);}catch(err){console.error(err);$("biblePdfStatus").textContent="Import fehlgeschlagen: "+(err.message||"Unbekannter Fehler");}e.target.value="";});
populateBooks();
loadBible().then(data=>{if(data)applyBible(data);else drawText();}).catch(()=>drawText());

function setupCanvas(canvas){
 const ctx=canvas.getContext("2d",{desynchronized:true});
 let drawing=false,last=null,lastMid=null,activePointerId=null;
 const point=e=>{
   const r=canvas.getBoundingClientRect();
   return {x:e.clientX-r.left,y:e.clientY-r.top,pressure:e.pressure>0?e.pressure:.5};
 };
 const widthFor=p=>{
   const base=Number($("inkWidth").value);
   if(currentTool==="eraser")return Math.max(10,base*4.5);
   if(currentTool==="marker")return Math.max(5,base*1.8);
   return Math.max(1.25,base*(.72+(p.pressure||.5)*.56));
 };
 const strokeColor=()=>currentTool==="marker"?hexToRgba($("inkColor").value,.075):$("inkColor").value;
 const paintSegment=p=>{
   if(!last){last=p;return;}
   const mid={x:(last.x+p.x)/2,y:(last.y+p.y)/2};
   ctx.globalCompositeOperation=currentTool==="eraser"?"destination-out":"source-over";
   ctx.strokeStyle=strokeColor();
   ctx.lineWidth=widthFor(p);ctx.lineCap="round";ctx.lineJoin="round";
   ctx.beginPath();ctx.moveTo(last.x,last.y);
   ctx.quadraticCurveTo(last.x,last.y,mid.x,mid.y);ctx.stroke();
   last=p;lastMid=mid;
 };
 canvas.addEventListener("pointerdown",e=>{
   // Apple Pencil (pen) and mouse draw; finger gestures are not mistaken for ink.
   if(e.pointerType==="touch")return;
   e.preventDefault();
   try{canvas.setPointerCapture(e.pointerId);}catch(_){}
   drawing=true;activeCanvas=canvas;last=point(e);lastMid=null;
   history.push(ctx.getImageData(0,0,canvas.width,canvas.height));
   ctx.globalCompositeOperation=currentTool==="eraser"?"destination-out":"source-over";
   ctx.fillStyle=strokeColor();
   ctx.beginPath();ctx.arc(last.x,last.y,Math.max(.7,widthFor(last)/2),0,Math.PI*2);ctx.fill();
 });
 canvas.addEventListener("pointermove",e=>{
   if(!drawing)return;
   e.preventDefault();
   const events=typeof e.getCoalescedEvents==="function"?e.getCoalescedEvents():[e];
   for(const sample of events)paintSegment(point(sample));
 });
 const finish=()=>{
   if(!drawing)return;
   if(last){
     ctx.globalCompositeOperation=currentTool==="eraser"?"destination-out":"source-over";
     ctx.strokeStyle=strokeColor();ctx.lineWidth=widthFor(last);
     ctx.lineCap="round";ctx.lineJoin="round";
     ctx.beginPath();ctx.moveTo(lastMid?lastMid.x:last.x,lastMid?lastMid.y:last.y);
     ctx.lineTo(last.x,last.y);ctx.stroke();
   }
   drawing=false;last=null;lastMid=null;ctx.globalCompositeOperation="source-over";
   try{localStorage.setItem(storageKey(canvas),canvas.toDataURL("image/png"));$("saveStatus").textContent="Gespeichert ✓";}
   catch(err){$("saveStatus").textContent="Speicher voll – bitte Sicherung erstellen";}
 };
 canvas.addEventListener("pointerup",finish);
 canvas.addEventListener("pointercancel",finish);
 canvas.addEventListener("lostpointercapture",finish);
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
function renderPrayers(){$("prayerList").innerHTML=prayers.map((p,i)=>`<article class="prayer-entry"><strong>${escapeHtml(p.title||"Mein Gebet")}</strong><small> · ${p.date}</small><p>${escapeHtml(p.body)}</p><button class="tool" data-delete="${i}">Löschen</button></article>`).join("");document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{prayers.splice(Number(b.dataset.delete),1);savePrayers();});}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function savePrayers(){localStorage.setItem("studyBible:prayers",JSON.stringify(prayers));renderPrayers();}
$("savePrayer").onclick=()=>{let body=$("prayerBody").value.trim();if(!body)return;$("journalStatus").textContent="Gespeichert";prayers.unshift({title:$("prayerTitle").value,body,date:new Date().toLocaleDateString("de-DE")});savePrayers();$("prayerTitle").value="";$("prayerBody").value="";};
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
