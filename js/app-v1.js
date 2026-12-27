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
let currentMood="Sleepy confident";
function applyMood(b,quiet){
 document.querySelectorAll(".mood").forEach(x=>x.classList.remove("on"));
 if(b)b.classList.add("on");
 if(!b)return;
 currentMood=b.dataset.m;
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
 applyMood(b,false);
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
let playing=false,score=0,timeLeft=20,spawnTimer=null,clockTimer=null,lastScore=0;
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
  e.preventDefault();const pts=pink?2:1;score+=pts;$("score").textContent=score;
  const plus=document.createElement("span");plus.className="plus";plus.textContent="+"+pts;
  plus.style.left=orb.style.left;plus.style.top=(orb.offsetTop+8)+"px";
  arena.appendChild(plus);setTimeout(()=>plus.remove(),820);
  mini.classList.add("pop");setTimeout(()=>mini.classList.remove("pop"),260);orb.remove();
 },{once:true});
 orb.addEventListener("animationend",()=>orb.remove());
 arena.appendChild(orb);
}
if($("startGame"))$("startGame").addEventListener("click",()=>{
 if(playing)return;
 playing=true;score=0;timeLeft=20;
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
document.querySelectorAll(".trait").forEach(b=>b.addEventListener("click",()=>{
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
  $("walletExplorer").style.display="inline-flex";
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
  localStorage.setItem("orvyn-waitlist",v);$("waitInput").value="";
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
