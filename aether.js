/* AetherHub: login, Google sign-in, saved history, flow animation. Config lives in config.js */
(()=>{"use strict";
const CFG=window.AH_CONFIG||{};
let cloud=!!(CFG.firebase&&CFG.firebase.apiKey),fbAuth=null,fbDb=null,user=null,hist=[],saveT,lastFocus,pending=null;
const MAX=200;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const LS={get(k,d){try{const v=localStorage.getItem("ah_"+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem("ah_"+k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem("ah_"+k)}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ICON={Summarizer:"✦","Prompt refiner":"✎",Password:"🔑","Word counter":"Aa",JSON:"{}","Loan EMI":"◈","Income split":"◔","Percent change":"%",Focus:"◎",Water:"💧",Habit:"✓",Targets:"◐"};
const hkey=()=>"hist_"+(user?user.uid:"guest");
const merge=(a,b)=>{const m=new Map();[...a,...b].forEach(e=>m.set(e.id,e));return[...m.values()].sort((x,y)=>y.t-x.t).slice(0,MAX)};
const ago=t=>{const s=(Date.now()-t)/1000,d=new Date(t);if(s<60)return"just now";if(s<3600)return Math.floor(s/60)+" min ago";if(s<86400)return Math.floor(s/3600)+" h ago";return d.toLocaleDateString(undefined,{day:"numeric",month:"short"})+" "+d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})};

/* ---------- toast ---------- */
let toastEl,toastT;
function toast(m){if(!toastEl){toastEl=document.createElement("div");toastEl.className="ah-toast";toastEl.setAttribute("role","status");document.body.appendChild(toastEl)}toastEl.textContent=m;toastEl.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>toastEl.classList.remove("show"),2200)}

/* ---------- history ---------- */
function persist(){hist=hist.slice(0,MAX);LS.set(hkey(),hist);cloudSave()}
function log(tool,title,detail){
 if(!title)return;
 const e={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t:Date.now(),tool:String(tool),title:String(title).slice(0,120),detail:String(detail||"").slice(0,400)};
 const l=hist[0];if(l&&l.tool===e.tool&&l.title===e.title&&l.detail===e.detail)return;
 hist.unshift(e);persist();renderHist();toast(user?"Saved to your history":"Saved to history");
}
function cloudSave(){if(!fbDb||!user)return;clearTimeout(saveT);saveT=setTimeout(()=>fbDb.collection("users").doc(user.uid).set({history:hist,updated:Date.now()},{merge:true}).catch(()=>{}),700)}
async function cloudLoad(){if(!fbDb||!user)return;try{const d=await fbDb.collection("users").doc(user.uid).get();if(d.exists&&Array.isArray(d.data().history))hist=merge(hist,d.data().history)}catch(e){}}

async function applyUser(u){
 user=u;hist=LS.get(hkey(),[]);
 if(u){const g=LS.get("hist_guest",[]);if(g.length){hist=merge(hist,g);LS.del("hist_guest")}await cloudLoad();persist()}
 renderNav();renderHist();
}

/* ---------- auth: Firebase (real) or on-device accounts (fallback) ---------- */
const MSG={"auth/invalid-credential":"Wrong email or password.","auth/wrong-password":"Wrong email or password.","auth/user-not-found":"No account with this email.","auth/email-already-in-use":"An account with this email already exists.","auth/weak-password":"Password must be at least 6 characters.","auth/invalid-email":"Enter a valid email address.","auth/popup-closed-by-user":"Google sign-in was closed.","auth/cancelled-popup-request":"","auth/too-many-requests":"Too many attempts. Try again later.","auth/network-request-failed":"Network error. Check your connection.","auth/unauthorized-domain":"This domain is not authorised in Firebase (Authentication, Settings, Authorized domains)."};
const fe=e=>e&&e.code&&MSG[e.code]!==undefined?MSG[e.code]:(e&&e.message)||"Something went wrong.";
const fromFb=f=>f?{uid:f.uid,name:f.displayName||(f.email||"").split("@")[0],email:f.email||"",photo:f.photoURL||""}:null;
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
async function initFirebase(){
 const b="https://www.gstatic.com/firebasejs/10.12.2/firebase-";
 await loadScript(b+"app-compat.js");await Promise.all([loadScript(b+"auth-compat.js"),loadScript(b+"firestore-compat.js")]);
 firebase.initializeApp(CFG.firebase);fbAuth=firebase.auth();fbDb=firebase.firestore();
 fbAuth.onAuthStateChanged(f=>{pending=f&&!f.emailVerified?f:null;applyUser(pending?null:fromFb(f))});
}
const users=()=>LS.get("users",{});
const newSalt=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
async function hash(pw,salt){
 if(window.crypto&&crypto.subtle){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);const b=await crypto.subtle.deriveBits({name:"PBKDF2",salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:100000,hash:"SHA-256"},k,256);return btoa(String.fromCharCode(...new Uint8Array(b)))}
 let h=5381;for(const c of salt+pw)h=((h<<5)+h+c.charCodeAt(0))>>>0;return"x"+h;
}
const lSess=(k,r)=>{const s={uid:"l_"+k,name:r.name||k.split("@")[0],email:k,photo:""};LS.set("session",s);return s};
async function lUp(name,email,pw){const k=email.toLowerCase(),u=users();if(u[k])throw new Error("An account with this email already exists.");const salt=newSalt();u[k]={name,salt,h:await hash(pw,salt)};LS.set("users",u);return lSess(k,u[k])}
async function lIn(email,pw){const k=email.toLowerCase(),r=users()[k];if(!r||r.h!==await hash(pw,r.salt))throw new Error("Wrong email or password.");return lSess(k,r)}

/* ---------- UI: modal ---------- */
const G='<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.8 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
let ov,box,dr,sc,menu;
function build(){
 ov=document.createElement("div");ov.className="ah-ov";ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");ov.setAttribute("aria-labelledby","ahT");
 ov.innerHTML=`<div class="ah-box" data-mode="in"><button class="ah-x" type="button" aria-label="Close">✕</button>
 <h2 id="ahT">Welcome back</h2><p class="sub" id="ahS">Sign in to keep your history on your account.</p>
 <button class="ah-g" type="button" id="ahGg">${G}<span>Continue with Google</span></button>
 <div class="ah-or"><span>or use email</span></div>
 <div class="ah-f"><label class="ah-nm">Name<input id="ahN" autocomplete="name" maxlength="40"></label>
 <label>Email<input id="ahE" type="email" autocomplete="email" inputmode="email"></label>
 <label>Password<input id="ahP" type="password" autocomplete="current-password" minlength="6"></label></div>
 <div class="ah-er" id="ahEr" role="alert"></div>
 <div class="ah-vf"><button class="btn ah-go" type="button" id="ahVd">I've verified my email</button><div class="ah-vs"><button class="ah-lk" type="button" id="ahVr">Resend email</button><button class="ah-lk" type="button" id="ahVc">Use another email</button></div></div>
 <button class="btn ah-go" type="button" id="ahGo">Sign in</button>
 <div class="ah-sw"><span><span id="ahSwT">New here?</span> <button class="ah-lk" type="button" id="ahSw">Create account</button></span><button class="ah-lk ah-fg" type="button" id="ahFg">Forgot password?</button></div>
 <p class="ah-nt">${cloud?"Your history is saved to your account and follows you across devices.":"Accounts are saved on this device only."}</p></div>`;
 document.body.appendChild(ov);box=$(".ah-box",ov);

 sc=document.createElement("div");sc.className="ah-sc";document.body.appendChild(sc);
 dr=document.createElement("aside");dr.className="ah-dr";dr.setAttribute("aria-label","History");dr.setAttribute("aria-hidden","true");
 dr.innerHTML=`<div class="ah-dh"><h2>History</h2><button class="ah-x" style="position:static" type="button" id="ahDx" aria-label="Close history">✕</button></div>
 <div class="ah-dn" id="ahDn" hidden>History is saved on this device. <button class="ah-lk" type="button" id="ahDs">Sign in</button> to keep it on your account.</div>
 <div class="ah-dq"><input type="search" id="ahQ" placeholder="Search history" aria-label="Search history"></div>
 <ul id="ahList"></ul>
 <div class="ah-df"><button class="btn g" type="button" id="ahEx">Export</button><button class="btn g" type="button" id="ahCl">Clear all</button></div>`;
 document.body.appendChild(dr);

 menu=document.createElement("div");menu.className="ah-menu";menu.innerHTML=`<div class="who"><b id="ahMn"></b><span id="ahMe"></span></div><button type="button" id="ahMh">History</button><button type="button" id="ahMo">Sign out</button>`;
 document.body.appendChild(menu);

 ov.addEventListener("click",e=>{if(e.target===ov)closeAuth()});
 $(".ah-x",ov).onclick=closeAuth;
 $("#ahSw").onclick=()=>setMode(box.dataset.mode==="in"?"up":"in");
 $("#ahGo").onclick=submit;
 $$("input",ov).forEach(i=>i.addEventListener("keydown",e=>{if(e.key==="Enter")submit()}));
 $("#ahGg").onclick=google;
 $("#ahFg").onclick=forgot;
 $("#ahVd").onclick=verified;$("#ahVr").onclick=resend;$("#ahVc").onclick=async()=>{if(fbAuth)await fbAuth.signOut();pending=null;setMode("up")};
 sc.onclick=closeHist;$("#ahDx").onclick=closeHist;
 $("#ahDs").onclick=()=>{closeHist();openAuth()};
 $("#ahQ").addEventListener("input",renderHist);
 $("#ahList").addEventListener("click",e=>{const b=e.target.closest(".ah-del");if(!b)return;hist=hist.filter(x=>x.id!==b.dataset.id);persist();renderHist()});
 $("#ahCl").onclick=()=>{if(hist.length&&confirm("Delete all saved history?")){hist=[];persist();renderHist()}};
 $("#ahEx").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(hist,null,2)],{type:"application/json"}));a.download="aetherhub-history.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 $("#ahMh").onclick=()=>{menu.classList.remove("open");openHist()};
 $("#ahMo").onclick=signOut;
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeAuth();closeHist();menu.classList.remove("open")}});
 document.addEventListener("click",e=>{if(menu.classList.contains("open")&&!e.target.closest(".ah-menu,#authBtn"))menu.classList.remove("open")});
}
function setMode(m){box.dataset.mode=m;const up=m==="up";$("#ahT").textContent=up?"Create your account":"Welcome back";$("#ahS").textContent=up?"Free, takes ten seconds.":"Sign in to keep your history on your account.";$("#ahGo").textContent=up?"Create account":"Sign in";$("#ahSwT").textContent=up?"Already have an account?":"New here?";$("#ahSw").textContent=up?"Sign in":"Create account";$("#ahP").autocomplete=up?"new-password":"current-password";err("")}
const err=m=>{$("#ahEr").textContent=m};
function showVerify(email){box.dataset.mode="verify";$("#ahT").textContent="Check your Gmail";$("#ahS").textContent="We sent a verification link to "+email+". Open it (check Spam too), then come back and tap the button below.";err("")}
async function verified(){
 const f=fbAuth&&fbAuth.currentUser;if(!f)return err("Please sign in again.");
 err("");$("#ahVd").disabled=true;
 try{await f.reload();if(f.emailVerified){await f.getIdToken(true);pending=null;await applyUser(fromFb(f));closeAuth();toast("Email verified. Welcome!")}else err("Not verified yet. Open the link in your email, then tap again.")}
 catch(e){err(fe(e))}finally{$("#ahVd").disabled=false}
}
async function resend(){try{await fbAuth.currentUser.sendEmailVerification();err("");toast("Verification email sent again")}catch(e){err(fe(e))}}
function openAuth(m){lastFocus=document.activeElement;if(pending)showVerify(pending.email);else setMode(m||"in");ov.classList.add("open");setTimeout(()=>{if(box.dataset.mode!=="verify")$(box.dataset.mode==="up"?"#ahN":"#ahE").focus()},120)}
function closeAuth(){if(!ov.classList.contains("open"))return;ov.classList.remove("open");lastFocus&&lastFocus.focus&&lastFocus.focus()}
const busy=b=>{$("#ahGo").disabled=b;$("#ahGg").disabled=b};
async function submit(){
 const up=box.dataset.mode==="up",name=$("#ahN").value.trim(),email=$("#ahE").value.trim(),pw=$("#ahP").value;
 if(!/^\S+@\S+\.\S+$/.test(email))return err("Enter a valid email address.");
 if(pw.length<6)return err("Password must be at least 6 characters.");
 err("");busy(true);
 try{
  if(cloud){
   if(up){const c=await fbAuth.createUserWithEmailAndPassword(email,pw);if(name)await c.user.updateProfile({displayName:name});await c.user.sendEmailVerification();pending=c.user;showVerify(email);return}
   const c=await fbAuth.signInWithEmailAndPassword(email,pw);if(!c.user.emailVerified){pending=c.user;showVerify(email);return}
  }else await applyUser(up?await lUp(name,email,pw):await lIn(email,pw));
  $("#ahP").value="";closeAuth();toast("Signed in as "+(user?user.name:email));
 }catch(e){err(fe(e))}finally{busy(false)}
}
async function google(){
 if(!cloud)return err("Google sign-in isn't set up yet. Site owner: add your Firebase keys in config.js.");
 err("");busy(true);
 try{await fbAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider());closeAuth();toast("Signed in with Google")}catch(e){err(fe(e))}finally{busy(false)}
}
async function forgot(){
 const email=$("#ahE").value.trim();
 if(!cloud)return err("Password reset needs cloud login. Create a new account instead.");
 if(!/^\S+@\S+\.\S+$/.test(email))return err("Type your email above first.");
 try{await fbAuth.sendPasswordResetEmail(email);err("");toast("Reset link sent to "+email)}catch(e){err(fe(e))}
}
async function signOut(){menu.classList.remove("open");if(cloud&&fbAuth)await fbAuth.signOut();else{LS.del("session");await applyUser(null)}toast("Signed out")}

/* ---------- UI: nav + history ---------- */
function mountNav(){
 const nv=$(".nv");if(!nv)return;const th=$("#thm");
 const h=document.createElement("button");h.className="ib";h.id="hisBtn";h.type="button";h.setAttribute("aria-label","Open history");h.innerHTML='<span aria-hidden="true">⟲</span><span class="ah-nmx">History</span><span class="ah-bd2" id="ahCt">0</span>';
 const a=document.createElement("button");a.className="ib";a.id="authBtn";a.type="button";
 nv.insertBefore(h,th);nv.insertBefore(a,th);
 h.onclick=openHist;
 a.onclick=()=>{if(!user)return openAuth();menu.classList.toggle("open")};
}
function renderNav(){
 const a=$("#authBtn");if(!a)return;
 if(user){const ini=(user.name||"?").trim().charAt(0).toUpperCase();a.innerHTML=`<span class="ah-av">${user.photo?`<img alt="" referrerpolicy="no-referrer" src="${esc(user.photo)}">`:esc(ini)}</span><span class="ah-nmx">${esc(user.name.split(" ")[0])}</span>`;a.setAttribute("aria-label","Account menu");$("#ahMn").textContent=user.name;$("#ahMe").textContent=user.email}
 else{a.textContent="Sign in";a.setAttribute("aria-label","Sign in")}
}
function renderHist(){
 const L=$("#ahList");if(!L)return;
 const q=($("#ahQ").value||"").trim().toLowerCase(),items=hist.filter(e=>!q||(e.tool+" "+e.title+" "+e.detail).toLowerCase().includes(q));
 L.innerHTML=items.length?items.map((e,i)=>`<li class="ah-it" style="--i:${Math.min(i,10)}"><div class="ah-ic" aria-hidden="true">${esc(ICON[e.tool]||"•")}</div><div class="ah-bdy"><div class="ah-tt"><span class="tag">${esc(e.tool)}</span><time>${ago(e.t)}</time></div><b>${esc(e.title)}</b>${e.detail?`<p>${esc(e.detail)}</p>`:""}</div><button class="ah-del" type="button" data-id="${esc(e.id)}" aria-label="Delete entry">✕</button></li>`).join(""):`<li class="ah-empty">${hist.length?"No matches.":"Nothing saved yet. Use any tool and your results will appear here."}</li>`;
 const c=$("#ahCt");if(c){c.textContent=hist.length>99?"99+":hist.length;c.classList.toggle("on",hist.length>0)}
 $("#ahDn").hidden=!!user;
}
function openHist(){lastFocus=document.activeElement;renderHist();dr.classList.add("open");sc.classList.add("open");dr.setAttribute("aria-hidden","false");setTimeout(()=>$("#ahQ").focus(),200)}
function closeHist(){if(!dr.classList.contains("open"))return;dr.classList.remove("open");sc.classList.remove("open");dr.setAttribute("aria-hidden","true");lastFocus&&lastFocus.focus&&lastFocus.focus()}

/* ---------- flow animation helpers ---------- */
function flow(){
 [".hero>*",".hub .lk",".go a",".tp",".hab",".about>*"].forEach(sel=>$$(sel).forEach((el,i)=>{el.setAttribute("data-ah-i","");el.style.setProperty("--i",Math.min(i,8))}));
 document.addEventListener("click",e=>{
  const a=e.target.closest("a[href]");
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||a.target==="_blank"||a.hasAttribute("download"))return;
  let u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(u.origin!==location.origin||u.pathname===location.pathname||!/\.html?$/.test(u.pathname))return;
  e.preventDefault();document.documentElement.classList.add("ah-leave");setTimeout(()=>{location.href=a.href},240);
 });
 window.addEventListener("pageshow",e=>{if(e.persisted)document.documentElement.classList.remove("ah-leave")});
 const fit=()=>$$(".adc").forEach(c=>c.style.setProperty("--s",Math.min(1,c.clientWidth/728)));fit();window.addEventListener("resize",fit);
}

/* ---------- start ---------- */
function start(){
 build();mountNav();flow();
 const s=LS.get("session",null);
 hist=LS.get("hist_guest",[]);renderNav();renderHist();
 if(cloud){initFirebase().catch(()=>{cloud=false;fbAuth=fbDb=null;if(s)applyUser(s)})}
 else if(s&&users()[s.email])applyUser(s);
}
window.AH={log,open:openAuth,openHistory:openHist,user:()=>user};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
