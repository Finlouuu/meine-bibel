const books=["1. Mose","2. Mose","Psalmen","Sprüche","Matthäus","Markus","Lukas","Johannes","Römer"];
const samples={
"Psalmen":{title:"Ein Psalm des Vertrauens",verses:["Der Herr ist mein Hirte. Nichts wird mir fehlen.","Er lässt mich auf saftigen Wiesen lagern und führt mich zum Ruheplatz am Wasser.","Er gibt mir neue Kraft. Er leitet mich auf sicheren Wegen, weil er sich zu seinem Namen bekennt.","Auch wenn ich durch ein finsteres Tal gehen muss, fürchte ich kein Unglück. Denn du bist bei mir.","Du deckst mir den Tisch vor den Augen meiner Feinde."]},
"Matthäus":{title:"Sorgt euch nicht",verses:["Macht euch keine Sorgen um euer Leben und darum, was ihr essen oder trinken sollt.","Seht euch die Vögel an: Sie säen nicht, sie ernten nicht und sammeln keine Vorräte.","Euer Vater im Himmel sorgt für sie. Seid ihr ihm nicht viel mehr wert?"]},
"Johannes":{title:"Jesus gibt Frieden",verses:["Erschreckt nicht und habt keine Angst!","Frieden hinterlasse ich euch; meinen Frieden gebe ich euch."]},
"1. Mose":{title:"Am Anfang",verses:["Am Anfang schuf Gott Himmel und Erde.","Die Erde war noch leer und dunkel. Aber Gottes Geist schwebte über dem Wasser.","Da sprach Gott: Es werde Licht! Und es wurde Licht."]}
};
let chapter=1,currentTool="pen",activeCanvas=null,history=[];
const $=id=>document.getElementById(id);
const bookSelect=$("bookSelect");
books.forEach(b=>{let o=document.createElement("option");o.value=b;o.textContent=b;bookSelect.append(o)});
bookSelect.value="Psalmen";
function storageKey(canvas){return `studyBible:${bookSelect.value}:${chapter}:${canvas.id}`;}
function drawText(){
 const b=bookSelect.value, data=samples[b]||samples["Psalmen"];
 $("pageBook").textContent=b.toUpperCase();$("pageChapter").textContent=chapter;$("chapterLabel").textContent=`Kapitel ${chapter}`;$("chapterTitle").textContent=data.title;
 $("bibleText").innerHTML=data.verses.map((v,i)=>`<p class="verse"><sup>${i+1}</sup>${v}</p>`).join("");
 document.querySelectorAll("canvas").forEach(c=>{c.width=c.clientWidth*devicePixelRatio;c.height=c.clientHeight*devicePixelRatio;let ctx=c.getContext("2d");ctx.scale(devicePixelRatio,devicePixelRatio);let saved=localStorage.getItem(storageKey(c));if(saved){let img=new Image();img.onload=()=>ctx.drawImage(img,0,0,c.clientWidth,c.clientHeight);img.src=saved;}});
}
bookSelect.addEventListener("change",()=>{chapter=1;drawText()});
$("prevChapter").onclick=()=>{chapter=Math.max(1,chapter-1);drawText()};
$("nextChapter").onclick=()=>{chapter++;drawText()};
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

// Bibel-PDF privat auf diesem Gerät speichern (IndexedDB, nicht in GitHub-Dateien).
const PDF_DB="meine-studienbibel-private", PDF_STORE="documents", PDF_KEY="bible-pdf";
let currentPdfUrl=null;
function openPdfDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(PDF_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(PDF_STORE))req.result.createObjectStore(PDF_STORE);};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function pdfDb(action,value){const db=await openPdfDb();return new Promise((resolve,reject)=>{const tx=db.transaction(PDF_STORE,"readwrite");const store=tx.objectStore(PDF_STORE);let req;if(action==="put")req=store.put(value,PDF_KEY);else if(action==="delete")req=store.delete(PDF_KEY);else req=store.get(PDF_KEY);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onerror=()=>{db.close();reject(tx.error);};});}
const pdfInput=$("biblePdfFile"),pdfStatus=$("biblePdfStatus"),openPdfBtn=$("openBiblePdf"),removePdfBtn=$("removeBiblePdf"),pdfDialog=$("biblePdfDialog"),pdfFrame=$("biblePdfFrame");
function setPdfState(hasPdf,name){openPdfBtn.disabled=!hasPdf;removePdfBtn.disabled=!hasPdf;pdfStatus.textContent=hasPdf?`Auf diesem iPad gespeichert: ${name||"Bibel.pdf"}. Du kannst sie auch offline öffnen.`:"Noch keine Bibel-PDF auf diesem Gerät gespeichert.";}
async function refreshPdfState(){try{const saved=await pdfDb("get");setPdfState(!!saved,saved?.name);}catch(e){pdfStatus.textContent="Der lokale Speicher konnte nicht geöffnet werden. Bitte prüfe Safari-Einstellungen.";}}
$("importBiblePdf").onclick=()=>pdfInput.click();
pdfInput.addEventListener("change",async e=>{const file=e.target.files?.[0];if(!file)return;if(file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf")){pdfStatus.textContent="Bitte wähle eine PDF-Datei aus.";return;}pdfStatus.textContent="Die Bibel-PDF wird auf diesem iPad gespeichert …";try{await pdfDb("put",{blob:file,name:file.name,size:file.size,savedAt:new Date().toISOString()});setPdfState(true,file.name);pdfStatus.textContent=`${file.name} wurde privat auf diesem iPad gespeichert. Du kannst sie jetzt auch offline öffnen.`;}catch(err){pdfStatus.textContent="Speichern fehlgeschlagen. Möglicherweise ist nicht genügend Gerätespeicher frei.";}pdfInput.value="";});
openPdfBtn.onclick=async()=>{try{const saved=await pdfDb("get");if(!saved?.blob){setPdfState(false);return;}if(currentPdfUrl)URL.revokeObjectURL(currentPdfUrl);currentPdfUrl=URL.createObjectURL(saved.blob);pdfFrame.src=currentPdfUrl;pdfDialog.showModal();}catch(e){pdfStatus.textContent="Die gespeicherte PDF konnte nicht geöffnet werden.";}};
function closePdf(){if(pdfDialog.open)pdfDialog.close();pdfFrame.removeAttribute("src");if(currentPdfUrl){URL.revokeObjectURL(currentPdfUrl);currentPdfUrl=null;}}
$("closeBiblePdf").onclick=closePdf;pdfDialog.addEventListener("click",e=>{if(e.target===pdfDialog)closePdf();});
removePdfBtn.onclick=async()=>{if(!confirm("Möchtest du die gespeicherte Bibel-PDF wirklich von diesem iPad entfernen?"))return;try{closePdf();await pdfDb("delete");setPdfState(false);}catch(e){pdfStatus.textContent="Die PDF konnte nicht entfernt werden.";}};
refreshPdfState();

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
