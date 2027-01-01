const $=id=>document.getElementById(id);
const API="https://orvyn-api.houseartbase.workers.dev";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path,opts){
 const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),12000);
 try{const r=await fetch(API+path,{...opts,signal:ctl.signal});
  const d=await r.json().catch(()=>({ok:false,error:"Bad response"}));
  if(!r.ok||d.ok===false)throw new Error(d.error||("Request failed "+r.status));
  return d}finally{clearTimeout(t)}}
const fmtUsd=n=>"$"+Math.round(n).toLocaleString("en-US");

/* Mobile menu */
const menuBtn=$("menuBtn"),mobileMenu=$("mobileMenu");
if(menuBtn){menuBtn.addEventListener("click",()=>{
 const open=mobileMenu.classList.toggle("open");
 menuBtn.setAttribute("aria-expanded",open);menuBtn.textContent=open?"✕":"☰"});
 mobileMenu.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{
  mobileMenu.classList.remove("open");menuBtn.textContent="☰";menuBtn.setAttribute("aria-expanded","false")}))}

/* Marquee */
if($("track")){
 const words=["SLEEPY","CURIOUS","PUMPED","GRUMPY","GLOWING","ORVYN REACTS LIVE"];
 $("track").innerHTML=(words.map(w=>`<span>${w} <b>●</b></span>`).join("")).repeat(4);
}

/* Mood engine + votes */
function setMeters(e,j,g){
 [["fillE","outE",e],["fillJ","outJ",j],["fillG","outG",g]].forEach(([f,o,v])=>{
  if($(f)){$(f).style.width=v+"%";$(o).textContent=v}});
}
setMeters(24,96,38);
let currentMood="Sleepy confident",currentMoodKey="sleepy";
function applyMood(b,quiet){
 document.querySelectorAll(".mood").forEach(x=>x.classList.remove("on"));
 if(b)b.classList.add("on");
 if(!b)return;
 currentMood=b.dataset.m;currentMoodKey=b.dataset.key;
 document.documentElement.style.setProperty("--accent",b.dataset.a);
 const swap=()=>{
  if($("moodName"))$("moodName").textContent=b.dataset.m+".";
  if($("moodText"))$("moodText").textContent=b.dataset.t;
  if($("badgeMood"))$("badgeMood").textContent=b.dataset.m;
  if($("speechText"))$("speechText").textContent=b.dataset.s;
  if($("moodP"))$("moodP").style.opacity=1;
  if($("speech"))$("speech").style.transform="";
 };
 if(quiet)swap();
 else{if($("moodP"))$("moodP").style.opacity=0;
  if($("speech"))$("speech").style.transform="translateY(5px) scale(.98)";
  setTimeout(swap,190)}
 if($("heroImg"))$("heroImg").style.filter=b.dataset.f+" drop-shadow(0 38px 46px rgba(0,0,0,.6))";
 setMeters(+b.dataset.e,+b.dataset.j,+b.dataset.g);
}
function renderVotes(v){
 if(!$("voteLine")||!v)return;
 $("voteLine").innerHTML="Community mood votes · Sleepy <b>"+(v.sleepy||0)+"</b> · Curious <b>"+(v.curious||0)+
  "</b> · Pumped <b>"+(v.pumped||0)+"</b> · Grumpy <b>"+(v.grumpy||0)+"</b>";
}
document.querySelectorAll(".mood").forEach(b=>b.addEventListener("click",async()=>{
 applyMood(b,false);earnStamp("mood");popSound(520);
 const key=b.dataset.key;const day=new Date().toISOString().slice(0,10);
 const voted=JSON.parse(localStorage.getItem("orvyn-voted")||"{}");
 if(voted[day]===key)return;
 voted[day]=key;localStorage.setItem("orvyn-voted",JSON.stringify(voted));
 try{const d=await api("/vote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mood:key})});
  renderVotes(d.votes)}catch(e){}
}));

/* Live Ink mood */
async function loadLiveMood(){
 if(!$("liveMood"))return;
 $("liveMood").textContent="Reading Ink…";
 try{
  const d=await api("/mood");
  $("liveMood").innerHTML=esc(d.label)+"<i>.</i>";
  $("liveSpeech").textContent=d.speech;
  $("liveVolume").textContent=fmtUsd(d.volume24hUsd);
  $("livePools").textContent=d.gainers+" / "+d.pools+" pools green in 24h";
  $("liveMedian").textContent=(d.medianChange24hPct>0?"+":"")+d.medianChange24hPct+"%";
  $("liveTop").textContent="$"+d.topSymbol;
  $("liveTopVol").textContent=fmtUsd(d.topVolume24hUsd)+" volume in 24h";
  $("liveUpdated").textContent="Updated "+new Date(d.updatedAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+" · Hookit discover snapshot";
  window.__live=d;renderTide(d);
  const btn=document.querySelector('.mood[data-key="'+d.mood+'"]');
  if(btn)applyMood(btn,true);
 }catch(e){
  $("liveMood").textContent="Resting";
  $("liveSpeech").textContent="Live Ink feed paused. Tap refresh in a moment.";
  $("liveUpdated").textContent=e.message;
 }
}
if($("refreshMood"))$("refreshMood").addEventListener("click",loadLiveMood);
loadLiveMood();

/* Pointer parallax, desktop only */
const stage=$("stage"),heroImg=$("heroImg");
if(stage&&heroImg&&matchMedia("(hover:hover) and (pointer:fine)").matches){
 stage.addEventListener("pointermove",e=>{
  const r=stage.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  heroImg.style.transform=`perspective(900px) rotateY(${x*7}deg) rotateX(${-y*5}deg)`;
 });
 stage.addEventListener("pointerleave",()=>heroImg.style.transform="");
}

/* Daily Splash game + leaderboard */
const arena=$("arena"),mini=$("miniOrvyn");
let playing=false,score=0,timeLeft=20,spawnTimer=null,clockTimer=null,lastScore=0,combo=0;
let best=+(localStorage.getItem("orvyn-best")||0);
if($("best"))$("best").textContent=best;
function renderBoard(rows){
 if(!$("board"))return;
 if(!rows||!rows.length){$("board").innerHTML='<div class="board-empty">No scores yet. First splash takes rank one.</div>';return}
 $("board").innerHTML=rows.map((r,i)=>`<div class="board-row"><span class="rank">#${i+1}</span><span>${esc(r.name)}</span><span class="pts">${r.score}</span></div>`).join("");
}
async function loadState(){
 try{const d=await api("/state");renderBoard(d.scores);renderVotes(d.votes);
  if($("waitCount"))$("waitCount").textContent=d.waitlistCount;
  if($("waitCountLine"))$("waitCountLine").textContent=d.waitlistCount+" already waiting. Contract address appears here first at launch.";
 }catch(e){if($("board"))$("board").innerHTML='<div class="board-empty">Leaderboard resting. Refresh soon.</div>'}
}
loadState();
function endGame(){
 playing=false;clearInterval(spawnTimer);clearInterval(clockTimer);lastScore=score;
 arena.querySelectorAll(".orb-btn").forEach(o=>o.remove());
 if(score>best){best=score;localStorage.setItem("orvyn-best",best);$("best").textContent=best}
 const streakKey="orvyn-streak";const today=new Date().toISOString().slice(0,10);
 let st=JSON.parse(localStorage.getItem(streakKey)||'{"day":"","count":0}');
 if(st.day!==today){const y=new Date(Date.now()-864e5).toISOString().slice(0,10);
  st={day:today,count:st.day===y?st.count+1:1};localStorage.setItem(streakKey,JSON.stringify(st))}
 if(score>=1)earnStamp("splash");
 $("gameHint").style.display="grid";
 $("gameHint").innerHTML=`<div><b>${score} points.</b>${score>=18?"Orvyn glows. Elite tentacle work.":score>=10?"Orvyn approves, barely.":"Orvyn saw every miss."}<br>Streak ${st.count} day${st.count===1?"":"s"}.</div>`;
 $("startGame").textContent="Splash again";
 if($("submitScore"))$("submitScore").disabled=score<1;
 if($("scoreMsg"))$("scoreMsg").textContent=score>=1?"Add a display name and post "+score+" points to leaderboard.":"";
}
function spawnOrb(){
 if(!playing)return;
 const pink=Math.random()<.24;
 const orb=document.createElement("button");
 orb.type="button";orb.className="orb-btn"+(pink?" pink":"");
 orb.setAttribute("aria-label",pink?"Catch pink orb, two points":"Catch orb, one point");
 orb.style.left=(8+Math.random()*78)+"%";orb.style.top="-64px";
 orb.style.animationDuration=(1.5+Math.random()*1.15)+"s";
 orb.addEventListener("pointerdown",e=>{
  e.preventDefault();combo++;renderCombo();const pts=(pink?2:1)*(combo>=5?2:1);score+=pts;$("score").textContent=score;popSound(pink?880:640);
  const plus=document.createElement("span");plus.className="plus";plus.textContent="+"+pts;
  plus.style.left=orb.style.left;plus.style.top=(orb.offsetTop+8)+"px";
  arena.appendChild(plus);setTimeout(()=>plus.remove(),820);
  mini.classList.add("pop");setTimeout(()=>mini.classList.remove("pop"),260);orb.remove();
 },{once:true});
 orb.addEventListener("animationend",()=>{if(orb.isConnected){combo=0;renderCombo()}orb.remove()});
 arena.appendChild(orb);
}
if($("startGame"))$("startGame").addEventListener("click",()=>{
 if(playing)return;
 playing=true;score=0;timeLeft=20;combo=0;renderCombo();
 $("score").textContent=0;$("timer").textContent=timeLeft;
 $("gameHint").style.display="none";$("startGame").textContent="Splashing…";
 if($("submitScore"))$("submitScore").disabled=true;
 spawnOrb();spawnTimer=setInterval(spawnOrb,520);
 clockTimer=setInterval(()=>{timeLeft--;$("timer").textContent=Math.max(timeLeft,0);
  if(timeLeft<=0)endGame()},1000);
});
if($("scoreForm"))$("scoreForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const name=$("scoreName").value.trim();const msg=$("scoreMsg");
 if(lastScore<1){msg.textContent="Play Daily Splash first, then post a score.";msg.classList.add("err");return}
 if(name.length<2){msg.textContent="Add a display name, 2+ characters.";msg.classList.add("err");return}
 $("submitScore").disabled=true;msg.classList.remove("err");msg.textContent="Posting score…";
 try{const d=await api("/score",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({name,score:lastScore})});
  renderBoard(d.scores);msg.textContent="Rank #"+d.rank+" saved. Orvyn remembers.";
  localStorage.setItem("orvyn-name",name);
 }catch(err){msg.textContent=err.message;msg.classList.add("err");$("submitScore").disabled=false}
});
if($("scoreName")&&localStorage.getItem("orvyn-name"))$("scoreName").value=localStorage.getItem("orvyn-name");

/* Trait lab */
document.querySelectorAll(".trait").forEach(b=>b.addEventListener("click",()=>{earnStamp("trait");popSound(460);updateTraitCode();
 document.querySelectorAll(".trait").forEach(x=>x.classList.remove("on"));b.classList.add("on");
 const img=$("traitImg");if(!img)return;
 img.style.transform="scale(.965) rotate(-1.2deg)";
 setTimeout(()=>{img.style.filter=b.dataset.f+" drop-shadow(0 28px 36px rgba(0,0,0,.6))";
  img.style.transform="";$("traitName").textContent=b.dataset.n;$("traitRarity").textContent=b.dataset.r},170);
}));

/* Wallet mood check, read-only via Orvyn backend Ink RPC */
if($("walletForm"))$("walletForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const raw=$("walletInput").value.trim();
 const m=raw.match(/0x[a-fA-F0-9]{40}/);
 const msg=$("walletMsg"),out=$("walletResult");
 if(!m){msg.textContent="Paste a valid Ink wallet address.";msg.classList.add("err");out.innerHTML="";return}
 const addr=m[0];msg.classList.remove("err");msg.textContent="Orvyn is reading Ink…";out.innerHTML="";
 try{
  const d=await api("/wallet?address="+addr);
  const bal=d.balanceEth,tx=d.transactions;
  const mood=tx===0?"Sleepy":tx<10?"Curious":bal>0.05?"Pumped":"Grumpy";
  msg.textContent=tx===0?"Fresh address. Orvyn yawns with respect.":
   tx<10?"Early splashes detected. Tentacles up.":
   bal>0.05?"Gas ready, orb glowing. Dignity optional.":
   "Active history, low gas. Orvyn keeps receipts.";
  out.innerHTML=`<div class="result"><small>Type</small><b>${esc(d.kind)}</b></div>
   <div class="result"><small>Balance</small><b>${bal.toFixed(4)} ETH</b></div>
   <div class="result"><small>Transactions</small><b>${tx.toLocaleString("en-US")} · ${mood}</b></div>`;
  $("walletExplorer").href="https://explorer.inkonchain.com/address/"+addr;
  $("walletExplorer").style.display="inline-flex";earnStamp("wallet");
 }catch(err){msg.textContent=err.message;msg.classList.add("err")}
});

/* Waitlist, real backend */
if($("waitForm"))$("waitForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const v=$("waitInput").value.trim();const msg=$("waitMsg");
 const ok=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)||/^0x[a-fA-F0-9]{40}$/.test(v);
 if(!ok){msg.textContent="Add a valid email or Ink wallet.";msg.classList.add("err");$("waitInput").focus();return}
 msg.classList.remove("err");msg.textContent="Saving spot…";
 try{const d=await api("/waitlist",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({contact:v,website:$("waitHoney").value})});
  msg.textContent=(d.already?"Already waiting. ":"Spot saved. ")+"You are #"+d.spot+" of "+d.waitlistCount+".";
  if($("waitCount"))$("waitCount").textContent=d.waitlistCount;
  localStorage.setItem("orvyn-waitlist",v);$("waitInput").value="";earnStamp("waitlist");
 }catch(err){msg.textContent=err.message;msg.classList.add("err")}
});
if($("waitStatusBtn"))$("waitStatusBtn").addEventListener("click",async()=>{
 const v=$("waitInput").value.trim()||localStorage.getItem("orvyn-waitlist")||"";
 const msg=$("waitMsg");
 if(!v){msg.textContent="Add email or wallet first, then check spot.";msg.classList.add("err");return}
 msg.classList.remove("err");msg.textContent="Checking spot…";
 try{const d=await api("/waitlist/status?contact="+encodeURIComponent(v));
  msg.textContent=d.joined?"Spot #"+d.spot+" of "+d.waitlistCount+" confirmed.":"No spot found yet. Join waitlist above.";
 }catch(err){msg.textContent=err.message;msg.classList.add("err")}
});

/* Share + copy */
function shareX(text){
 const url="https://twitter.com/intent/tweet?text="+encodeURIComponent(text);
 window.open(url,"_blank","noopener,width=640,height=560")}
if($("shareMood"))$("shareMood").addEventListener("click",()=>{
 shareX("Orvyn feels "+currentMood.toLowerCase()+" on @inkonchain.\nHalf resin. Half glass. All mood.\nhttps://orvyn.ltd")});
if($("shareScore"))$("shareScore").addEventListener("click",()=>{
 shareX("I scored "+Math.max(lastScore,best)+" in Orvyn Daily Splash on @inkonchain.\nBaby kraken judged every orb.\nhttps://orvyn.ltd/#splash")});
document.querySelectorAll("[data-copy]").forEach(b=>b.addEventListener("click",async()=>{
 const text=b.dataset.copy;
 try{await navigator.clipboard.writeText(text);const old=b.textContent;b.textContent="Copied ✓";
  setTimeout(()=>b.textContent=old,1800)}catch(e){b.textContent=text}
}));

/* Docs live API try */
document.querySelectorAll("[data-api]").forEach(b=>b.addEventListener("click",async()=>{
 const out=$("apiOut");out.textContent="Calling "+b.dataset.api+" …";
 try{const d=await api(b.dataset.api);out.textContent=JSON.stringify(d,null,2).slice(0,1800)}
 catch(e){out.textContent=e.message}
}));

/* Reveal on scroll, fallback visible */
const reveals=document.querySelectorAll(".reveal");
if("IntersectionObserver" in window){
 const io=new IntersectionObserver(es=>es.forEach(e=>{
  if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.08});
 reveals.forEach(el=>io.observe(el));
 setTimeout(()=>reveals.forEach(el=>el.classList.add("in")),3500);
}else reveals.forEach(el=>el.classList.add("in"));

/* ===== ORVYN V2 ===== */
/* Scroll progress */
(function(){const bar=document.createElement("div");bar.id="progress";document.body.appendChild(bar);
 addEventListener("scroll",()=>{const h=document.documentElement;
  bar.style.width=(h.scrollTop/Math.max(h.scrollHeight-innerHeight,1)*100)+"%"},{passive:true})})();

/* Sound, off by default toggle */
let soundOn=localStorage.getItem("orvyn-sound")==="1",audioCtx=null;
function popSound(freq){
 if(!soundOn)return;
 try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
  const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type="sine";o.frequency.setValueAtTime(freq||560,audioCtx.currentTime);
  o.frequency.exponentialRampToValueAtTime((freq||560)*1.6,audioCtx.currentTime+.12);
  g.gain.setValueAtTime(.12,audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.16);
  o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.17)}catch(e){}
}
const soundBtn=$("soundBtn");
function renderSound(){if(soundBtn){soundBtn.textContent=soundOn?"Sound on":"Sound off";
 soundBtn.setAttribute("aria-pressed",soundOn)}}
renderSound();
if(soundBtn)soundBtn.addEventListener("click",()=>{soundOn=!soundOn;
 localStorage.setItem("orvyn-sound",soundOn?"1":"0");renderSound();popSound(720)});

/* Mood Passport stamps */
const STAMPS=["mood","oracle","splash","trait","wallet","waitlist"];
function stampSet(){try{return JSON.parse(localStorage.getItem("orvyn-stamps")||"[]")}catch(e){return[]}}
function renderStamps(){
 const got=stampSet();
 document.querySelectorAll("[data-stamp]").forEach(el=>{
  el.classList.toggle("got",got.includes(el.dataset.stamp))});
 if($("passportLine"))$("passportLine").textContent=got.length+" / 6 stamps collected."+
  (got.length===6?" Passport complete. Orvyn salutes with one tentacle.":" Keep splashing.");
}
function earnStamp(key){
 const got=stampSet();
 if(!got.includes(key)){got.push(key);localStorage.setItem("orvyn-stamps",JSON.stringify(got))}
 renderStamps();
}
renderStamps();

/* Ink Tide Index + pool heat */
function tideFrom(d){
 if(Number.isFinite(d.tideScore))return{score:d.tideScore,label:d.tideLabel||"Rising tide"};
 const ratio=d.pools?d.gainers/d.pools:.5;
 const score=Math.max(2,Math.min(98,Math.round(50+d.medianChange24hPct*1.2+(ratio-.5)*40)));
 const label=score<25?"Low tide":score<45?"Slack water":score<62?"Rising tide":score<80?"High tide":"King tide";
 return{score,label};
}
function renderTide(d){
 const t=tideFrom(d);window.__tide=t;
 if($("tideScore"))$("tideScore").innerHTML=t.score+"<i>/100</i>";
 if($("tideLabel"))$("tideLabel").textContent=t.label;
 if($("tideNeedle"))$("tideNeedle").style.transform="rotate("+(-80+t.score*1.6)+"deg)";
 if($("heatGrid")&&Array.isArray(d.topPools)&&d.topPools.length){
  $("heatGrid").innerHTML=d.topPools.slice(0,8).map(p=>{
   const up=p.change24hPct>=0;
   return `<div class="heat-tile"><b>$${esc(p.symbol)}</b><div class="chg ${up?"up":"down"}">${up?"+":"-"}${Math.abs(p.change24hPct)>999?"999+":Math.abs(p.change24hPct).toFixed(1)}%</div><span>${fmtUsd(p.volume24hUsd)} vol · 24h</span></div>`}).join("");
 }
}

/* Mood Card PNG generator */
if($("cardBtn"))$("cardBtn").addEventListener("click",async()=>{
 const msg=$("cardMsg");msg.textContent="Drawing card…";
 try{
  const d=window.__live||{},t=window.__tide||{score:"--",label:"Rising tide"};
  const c=document.createElement("canvas");c.width=1200;c.height=675;
  const x=c.getContext("2d");
  x.fillStyle="#070014";x.fillRect(0,0,1200,675);
  x.strokeStyle="rgba(196,166,255,.35)";x.lineWidth=2;
  for(let i=0;i<1200;i+=72){x.beginPath();x.moveTo(i,0);x.lineTo(i,675);x.stroke()}
  x.strokeStyle="#e879f9";x.lineWidth=4;x.strokeRect(26,26,1148,623);
  const img=new Image();img.src="/img/character-v1.webp";
  await img.decode();
  x.drawImage(img,640,70,500,466);
  x.fillStyle="#e879f9";x.font="900 26px sans-serif";
  x.fillText("ORVYN · BABY KRAKEN OF INK",64,110);
  x.fillStyle="#fff";x.font="900 92px sans-serif";
  x.fillText(currentMood.split(" ")[0].toUpperCase(),64,215);
  x.fillStyle="#c4a6ff";x.font="italic 44px serif";
  x.fillText("all mood, live on Ink",64,278);
  x.fillStyle="#efe9ff";x.font="700 30px sans-serif";
  x.fillText("Ink Tide Index  "+t.score+"/100 · "+t.label,64,360);
  if(d.volume24hUsd)x.fillText("Top pool volume  "+fmtUsd(d.volume24hUsd),64,412);
  if(d.topSymbol)x.fillText("Loudest pool  $"+d.topSymbol,64,464);
  x.fillStyle="#e879f9";x.font="900 30px sans-serif";
  x.fillText("orvyn.ltd",64,580);
  x.fillStyle="#b9a8d9";x.font="700 22px sans-serif";
  x.fillText(new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}),64,618);
  const a=document.createElement("a");
  a.download="orvyn-mood-card.png";a.href=c.toDataURL("image/png");a.click();
  msg.textContent="Mood card saved. Share Orvyn anywhere.";
  popSound(760);
 }catch(e){msg.textContent="Card drawing paused. Try again."}
});

/* Orvyn Oracle */
const ORACLE={
 sleepy:["Half awake answer: wait, watch, judge quietly. Ink rewards patience today.",
  "Orvyn yawns at urgency. Small splash, long nap, check again later.",
  "Sleepy tentacles say no big moves. Guard gas, guard mood."],
 curious:["Tentacles up. Fresh splashes reward early eyes, not late FOMO.",
  "Curious ink swirls toward new launches. Verify contract, then decide.",
  "Something splashed. Orvyn leans in, orb first, dignity second."],
 pumped:["Orb glowing. Volume feels real, cheeks pink. Size with care anyway.",
  "Pumped mood, loud pools. Ride attention, never chase vertical candles blindly.",
  "King tide energy. Orvyn dances, receipts still open."],
 grumpy:["Ink cloud incoming. Protect capital, distrust loud promises today.",
  "Grumpy verdict: rugs leave receipts. Read contract before splashing.",
  "Orvyn sulks for a reason. Slow down, verify twice, splash once."]};
let oracleAnswer="";
function askOracle(q){
 const out=$("oracleOut");if(!out)return;
 const mood=(window.__live&&window.__live.mood)||currentMoodKey||"sleepy";
 const pool=ORACLE[mood]||ORACLE.sleepy;
 let h=0;const seed=q+new Date().toISOString().slice(0,10)+mood;
 for(const ch of seed)h=(h*31+ch.charCodeAt(0))>>>0;
 oracleAnswer=pool[h%pool.length];
 earnStamp("oracle");popSound(600);
 out.textContent="";
 let i=0;const tick=setInterval(()=>{out.textContent=oracleAnswer.slice(0,++i);
  if(i>=oracleAnswer.length)clearInterval(tick)},16);
}
if($("oracleForm"))$("oracleForm").addEventListener("submit",e=>{
 e.preventDefault();
 const q=$("oracleInput").value.trim();
 if(q.length<3){$("oracleOut").textContent="Ask a real question, three letters minimum. Orvyn judges brevity.";return}
 askOracle(q);
});
document.querySelectorAll("[data-oracle-q]").forEach(b=>b.addEventListener("click",()=>{
 if($("oracleInput"))$("oracleInput").value=b.dataset.oracleQ;askOracle(b.dataset.oracleQ)}));
if($("oracleShare"))$("oracleShare").addEventListener("click",()=>{
 shareX("Orvyn Oracle says: "+(oracleAnswer||"Half awake. Fully judging.")+"\nBaby kraken reads Ink mood live.\nhttps://orvyn.ltd/#oracle")});

/* Trait combinator */
let orbChoice="Violet";
function updateTraitCode(){
 const trait=document.querySelector(".trait.on b")?.textContent||"Glass";
 const code="ORV-"+trait.slice(0,2).toUpperCase()+"-"+orbChoice.slice(0,2).toUpperCase()+"-"+currentMoodKey.slice(0,2).toUpperCase();
 if($("traitCode"))$("traitCode").textContent=code;
 return code;
}
document.querySelectorAll("[data-orb]").forEach(b=>b.addEventListener("click",()=>{
 document.querySelectorAll("[data-orb]").forEach(x=>x.classList.remove("on"));
 b.classList.add("on");orbChoice=b.dataset.orb;earnStamp("trait");popSound(500);
 const stage=document.querySelector(".trait-stage");
 if(stage)stage.style.boxShadow="inset 0 0 90px "+b.dataset.glow;
 updateTraitCode();
}));
if($("traitRandom"))$("traitRandom").addEventListener("click",()=>{
 const traits=[...document.querySelectorAll(".trait")];
 const orbs=[...document.querySelectorAll("[data-orb]")];
 traits[Math.floor(Math.random()*traits.length)].click();
 if(orbs.length)orbs[Math.floor(Math.random()*orbs.length)].click();
 updateTraitCode();
});
if($("traitCopy"))$("traitCopy").addEventListener("click",async()=>{
 const code=updateTraitCode();
 try{await navigator.clipboard.writeText("My Orvyn build: "+code+" · https://orvyn.ltd/#traits");
  $("traitCopy").textContent="Copied ✓";setTimeout(()=>$("traitCopy").textContent="Copy build code",1800)}
 catch(e){$("traitCopy").textContent=code}
});
updateTraitCode();

/* Game combo display */
function renderCombo(){if($("combo"))$("combo").textContent=combo>=5?"x2 · "+combo:combo}
renderCombo();

/* v4 mysterious home: tap Orvyn, drifting motes */
(function(){
 const char=$("abyssChar"),line=$("abyssLine");
 if(char&&line){
  const lines=["Something woke under Ink.","It remembers every tide.","No cage. No plate. Just Orvyn.","Orvyn is watching.","Half awake. Fully judging.","Come closer. Orvyn allows it."];
  let i=0;
  char.addEventListener("click",()=>{
   i=(i+1)%lines.length;
   line.classList.add("swap");
   char.classList.remove("wake");void char.offsetWidth;char.classList.add("wake");
   setTimeout(()=>{line.textContent=lines[i];line.classList.remove("swap")},240);
   if(typeof popSound==="function")popSound(392+i*36);
  });
 }
 const cv=$("motes");
 if(cv&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
  const ctx=cv.getContext("2d");let W,H,parts=[];
  const size=()=>{W=cv.width=cv.offsetWidth*devicePixelRatio;H=cv.height=cv.offsetHeight*devicePixelRatio;
   parts=Array.from({length:Math.min(90,W/14)},()=>({x:Math.random()*W,y:Math.random()*H,
    r:(Math.random()*1.7+.5)*devicePixelRatio,s:(Math.random()*.32+.08)*devicePixelRatio,
    o:Math.random()*.55+.14,ph:Math.random()*6.28}))};
  size();addEventListener("resize",size);
  (function tick(t){
   ctx.clearRect(0,0,W,H);
   for(const p of parts){
    p.y-=p.s;p.x+=Math.sin(t/1600+p.ph)*.18*devicePixelRatio;
    if(p.y<-6){p.y=H+6;p.x=Math.random()*W}
    ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.29);
    ctx.fillStyle=`rgba(216,180,254,${p.o*(0.65+0.35*Math.sin(t/900+p.ph))})`;ctx.fill();
   }
   requestAnimationFrame(tick);
  })(0);
 }
})();

/* v6: Orvyn living 3D. Gaze follows pointer, idle wander, blink, tentacle
   waves per side, fin sway, breathing, glass liquid flow, tap wake. Camera still. */
(function(){
 const cv=$("abyssChar"); if(!cv||cv.tagName!=="CANVAS")return;
 const gl=cv.getContext("webgl",{alpha:true,antialias:true});
 if(!gl){cv.outerHTML='<img class="abyss-char" id="abyssChar" src="/img/character-v6.webp" alt="Orvyn baby kraken">';return}
 const VS=`precision mediump float;attribute vec2 p;varying vec2 vUv;
 uniform float t;uniform vec2 look;uniform float wake;
 void main(){vUv=p*.5+.5;vec2 q=p;
  float br=sin(t*1.35);
  q.x*=1.+.011*br; q.y*=1.+.008*sin(t*1.35+.7);
  float headW=smoothstep(-.20,.80,q.y);
  float idle=.13*sin(t*.42)+.05*sin(t*.97+1.3);
  float turn=(idle+look.x*.34)*headW;
  float dx=q.x+.08;
  float dep=max(0.,1.-pow(length(vec2(dx*1.12,(q.y-.16)*1.22)),2.));
  q.x=-.08+dx*cos(turn)+dep*.40*sin(turn);
  q.x+=look.x*.045*headW;
  q.y+=look.y*.030*headW;
  float nod=.020*sin(t*.85)+look.y*.035;
  q.y-=nod*headW*max(0.,q.y);
  float tentW=1.-smoothstep(-.88,-.16,q.y);
  float side=step(0.,q.x);
  float ph=mix(0.,2.4,side);
  q.x+=sin(t*2.05+q.y*6.8+ph)*.034*tentW;
  q.y+=cos(t*1.75+q.x*5.4+ph)*.016*tentW;
  float tipW=tentW*smoothstep(.25,.85,abs(q.x));
  q.x+=sin(t*2.7+ph*1.7)*.020*tipW;
  float finW=smoothstep(.60,.96,vUv.y)*smoothstep(.36,.74,vUv.x);
  q.x+=sin(t*1.65)*.040*finW; q.y+=cos(t*1.65+.5)*.018*finW;
  q.y+=.018*sin(t*1.02)+wake*.05*sin(wake*9.42);
  float sq=1.+wake*.045*sin(wake*6.28);
  q.x*=sq; q.y/=sqrt(sq);
  gl_Position=vec4(q*.95,0.,1.);}`;
 const FS=`precision mediump float;varying vec2 vUv;uniform sampler2D tex;
 uniform float t;uniform vec2 look;uniform float wake;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){
  vec2 uv=vUv;
  vec2 eL=vec2(.300,.522),eR=vec2(.487,.522);
  float inL=1.-smoothstep(.045,.078,length((uv-eL)*vec2(1.,2.6)));
  float inR=1.-smoothstep(.045,.078,length((uv-eR)*vec2(1.,2.6)));
  float eye=max(inL,inR);
  uv.x+=(look.x*.011+.004*sin(t*.55))*eye;
  uv.y+=(look.y*.006)*eye;
  vec4 c=texture2D(tex,uv);
  if(c.a<.02)discard;
  float glass=smoothstep(.54,.70,vUv.x)*smoothstep(.06,.30,vUv.y)*(1.-smoothstep(.86,1.02,vUv.y));
  float flow=sin(vUv.y*30.-t*2.2+sin(vUv.x*24.+t*.7)*2.4);
  float flow2=sin(vUv.y*11.+vUv.x*17.-t*1.15);
  c.rgb+=glass*(.050+.045*flow+.032*flow2)*vec3(.72,.42,1.12);
  float sweep=pow(max(0.,1.-abs(vUv.x+vUv.y*.6-.95-.35*sin(t*.38))),6.);
  c.rgb+=glass*sweep*.20*vec3(.85,.65,1.);
  vec2 bp=vec2(vUv.x*52.,vUv.y*52.+t*1.6);
  float bub=step(.987,hash(floor(bp)))*glass;
  c.rgb+=bub*.32*vec3(.85,.7,1.);
  float cyc=mod(t,4.3);
  float blink=smoothstep(0.,.06,cyc)*(1.-smoothstep(.13,.22,cyc));
  float cyc2=mod(t+2.15,8.6);
  blink=max(blink,smoothstep(0.,.06,cyc2)*(1.-smoothstep(.13,.22,cyc2))*.85);
  blink=max(blink,wake*.9);
  float lidL=1.-smoothstep(.028,.060,length((vUv-eL)*vec2(1.,2.2)));
  float lidR=1.-smoothstep(.028,.060,length((vUv-eR)*vec2(1.,2.2)));
  float lid=max(lidL,lidR)*blink;
  c.rgb=mix(c.rgb,vec3(.60,.40,.86),lid*.92);
  float glow=.5+.5*sin(t*1.35);
  c.rgb+=vec3(.10,.04,.16)*glow*smoothstep(.35,.95,vUv.y)*.35;
  gl_FragColor=vec4(c.rgb,c.a);}`;
 function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(s));return s}
 const pr=gl.createProgram();
 gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));
 gl.linkProgram(pr);gl.useProgram(pr);
 const N=140,verts=[],idx=[];
 for(let y=0;y<=N;y++)for(let x=0;x<=N;x++)verts.push(x/N*2-1,y/N*2-1);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const a=y*(N+1)+x,b=a+1,c=a+N+1,d=c+1;idx.push(a,c,b,b,c,d)}
 const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 const img=new Image();let ready=false;
 img.onload=()=>{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);ready=true};
 img.src="/img/character-v6.webp";
 const uT=gl.getUniformLocation(pr,"t"),uLook=gl.getUniformLocation(pr,"look"),uWake=gl.getUniformLocation(pr,"wake");
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 let tx=0,ty=0,lx=0,ly=0,wakeT=-9,lastMove=0;
 addEventListener("pointermove",e=>{
  tx=Math.max(-1,Math.min(1,(e.clientX/innerWidth-.5)*2));
  ty=Math.max(-1,Math.min(1,(.5-e.clientY/innerHeight)*2));
  lastMove=performance.now();
 },{passive:true});
 cv.addEventListener("click",()=>{wakeT=performance.now()/1000});
 function frame(ms){
  const t=ms/1000;
  const dpr=Math.min(devicePixelRatio||1,2),s=Math.round(cv.clientWidth*dpr);
  if(cv.width!==s){cv.width=s;cv.height=s;gl.viewport(0,0,s,s)}
  const idle=ms-lastMove>3500;
  const gx=idle?.45*Math.sin(t*.31)+.2*Math.sin(t*.83):tx;
  const gy=idle?.25*Math.sin(t*.47+1.1):ty;
  lx+=(gx-lx)*.045; ly+=(gy-ly)*.045;
  const wake=Math.max(0,1-(t-wakeT)/.9);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  if(ready){gl.uniform1f(uT,reduced?1.2:t);gl.uniform2f(uLook,reduced?0:lx,reduced?0:ly);
   gl.uniform1f(uWake,reduced?0:wake);
   gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0)}
  if(!reduced)requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
})();
