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
 const ctx=canvas.getContext("2d");let drawing=false,last=null;
 const point=e=>{const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top,pressure:e.pressure||.5}};
 canvas.addEventListener("pointerdown",e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);drawing=true;last=point(e);history.push(ctx.getImageData(0,0,canvas.width,canvas.height));ctx.beginPath();ctx.moveTo(last.x,last.y);});
 canvas.addEventListener("pointermove",e=>{if(!drawing)return;e.preventDefault();let p=point(e);ctx.lineCap="round";ctx.lineJoin="round";ctx.globalCompositeOperation=currentTool==="eraser"?"destination-out":"source-over";ctx.strokeStyle=currentTool==="marker"?hexToRgba($("inkColor").value,.28):$("inkColor").value;ctx.lineWidth=Number($("inkWidth").value)*(currentTool==="marker"?4:1)*(e.pointerType==="pen"?(0.5+p.pressure):1);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.beginPath();ctx.moveTo(p.x,p.y);last=p;});
 const end=()=>{if(!drawing)return;drawing=false;ctx.closePath();ctx.globalCompositeOperation="source-over";localStorage.setItem(storageKey(canvas),canvas.toDataURL("image/png"));$("saveStatus").textContent="Gespeichert ✓";};
 canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
}
function hexToRgba(hex,a){let n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`;}
document.querySelectorAll("canvas").forEach(setupCanvas);
document.querySelectorAll(".tool[data-tool]").forEach(btn=>btn.onclick=()=>{currentTool=btn.dataset.tool;document.querySelectorAll(".tool[data-tool]").forEach(x=>x.classList.toggle("active",x===btn));});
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