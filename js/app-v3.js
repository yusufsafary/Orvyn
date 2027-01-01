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
  x.strokeStyle="#b6e61e";x.lineWidth=4;x.strokeRect(26,26,1148,623);
  const img=new Image();img.src="/img/character-v1.webp";
  await img.decode();
  x.drawImage(img,640,70,500,466);
  x.fillStyle="#b6e61e";x.font="900 26px sans-serif";
  x.fillText("ORVYN · BABY KRAKEN OF INK",64,110);
  x.fillStyle="#fff";x.font="900 92px sans-serif";
  x.fillText(currentMood.split(" ")[0].toUpperCase(),64,215);
  x.fillStyle="#c4a6ff";x.font="italic 44px serif";
  x.fillText("all mood, live on Ink",64,278);
  x.fillStyle="#efe9ff";x.font="700 30px sans-serif";
  x.fillText("Ink Tide Index  "+t.score+"/100 · "+t.label,64,360);
  if(d.volume24hUsd)x.fillText("Top pool volume  "+fmtUsd(d.volume24hUsd),64,412);
  if(d.topSymbol)x.fillText("Loudest pool  $"+d.topSymbol,64,464);
  x.fillStyle="#b6e61e";x.font="900 30px sans-serif";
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
let orbChoice="Lime";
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
