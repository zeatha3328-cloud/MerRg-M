const starterMovies = [
 {id:1,title:"Midnight Story",type:"movie",genre:"Drama",year:"2026",poster:"",video:"",description:"រឿងគំរូសម្រាប់បង្ហាញរបៀបរៀបចំភាពយន្តនៅលើ MER RG VIP។"},
 {id:2,title:"Red Horizon",type:"movie",genre:"Action",year:"2026",poster:"",video:"",description:"ភាពយន្តគំរូប្រភេទ Action។"},
 {id:3,title:"Love in Seoul",type:"series",genre:"Romance",year:"2025",poster:"",video:"",description:"រឿងភាគគំរូប្រភេទ Romance។"},
 {id:4,title:"The Last Promise",type:"series",genre:"Drama",year:"2025",poster:"",video:"",description:"រឿងភាគគំរូប្រភេទ Drama។"},
 {id:5,title:"Funny Days",type:"movie",genre:"Comedy",year:"2025",poster:"",video:"",description:"ភាពយន្តគំរូប្រភេទ Comedy។"}
];
let movies = JSON.parse(localStorage.getItem("merMovies") || "null") || starterMovies;
let saved = JSON.parse(localStorage.getItem("merSaved") || "[]");
let currentPage = "home", currentCategory = "ទាំងអស់", currentAccess = "all", authMode = "login";
let currentUser = JSON.parse(localStorage.getItem("merCurrentUser") || "null");
let appLanguage = localStorage.getItem("merLanguage") || "km";
const users = JSON.parse(localStorage.getItem("merUsers") || "[]");
// Six-digit account IDs are generated per registered account (browser-local demo).
function generateUniqueAccountId(){
 const used=new Set(users.map(u=>String(u.userId||"")).filter(id=>/^\d{6}$/.test(id)));
 let id="";do{id=String(Math.floor(100000+Math.random()*900000));}while(used.has(id));return id;
}
let usersNeedSave=false;
const seenAccountIds=new Set();
users.forEach(u=>{
 if(!/^\d{6}$/.test(String(u.userId||""))||seenAccountIds.has(String(u.userId))){u.userId=generateUniqueAccountId();usersNeedSave=true;}
 seenAccountIds.add(String(u.userId));
});
if(usersNeedSave)localStorage.setItem("merUsers",JSON.stringify(users));
if(currentUser){
 const matched=users.find(u=>u.phone===currentUser.phone || (currentUser.email && u.email===currentUser.email));
 if(matched){currentUser={...currentUser,name:matched.name,userId:matched.userId,phone:matched.phone};localStorage.setItem("merCurrentUser",JSON.stringify(currentUser));}
}
// Demo-only gate: client-side passwords are visible to anyone inspecting downloaded source.
const ADMIN_PASSWORD = ""; // Disabled: Admin access must be verified by Supabase.
let adminUnlocked = false;
const $ = id => document.getElementById(id);
const persist = () => { localStorage.setItem("merMovies",JSON.stringify(movies)); localStorage.setItem("merSaved",JSON.stringify(saved)); };
function movieCard(m){
 const isSaved=saved.includes(m.id);
 return `<article class="movie-card" data-id="${m.id}">
 <div class="poster">${m.poster?`<img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" onerror="this.style.display='none'">`:`<div class="poster-placeholder">${escapeHtml(m.title)}</div>`}
 <span class="poster-badge">${(m.access||"free")==="vip"?"VIP":"FREE"}</span>
 <button class="save-btn ${isSaved?"saved":""}" data-save="${m.id}" aria-label="Save">${isSaved?"♥":"♡"}</button></div>
 <div class="movie-info"><h3>${escapeHtml(m.title)}</h3><p>${escapeHtml(m.genre||"General")} · ${m.year||"2026"}</p></div></article>`;
}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(){
 let list=movies.filter(m=>currentPage==="series"?m.type==="series":currentPage==="movies"?m.type==="movie":currentPage==="saved"?saved.includes(m.id):true);
 if(currentAccess!=="all") list=list.filter(m=>(m.access||"free")==currentAccess);
 const q=$("searchInput").value.trim().toLowerCase();
 if(q) list=list.filter(m=>(m.title+" "+m.genre).toLowerCase().includes(q));
 if(currentCategory!=="ទាំងអស់")list=list.filter(m=>m.genre.toLowerCase().includes(currentCategory.toLowerCase()));
 $("movieGrid").innerHTML=list.map(movieCard).join("");
 $("movieCount").textContent=`${list.length} រឿង`;
 $("emptyState").classList.toggle("hidden",list.length!==0);
 $("sectionTitle").textContent=currentPage==="series"?"រឿងភាគ":currentPage==="movies"?"ភាពយន្ត":currentPage==="saved"?"រឿងដែលបានរក្សាទុក":"រឿងពេញនិយម";
 $("categoryChips").classList.toggle("hidden",currentPage==="saved");
 document.querySelectorAll(".desktop-nav a").forEach(a=>a.classList.toggle("active",a.dataset.page===currentPage));
}
function navigate(page){
 if(page==="admin" && !adminUnlocked){
  if(window.MER_SUPABASE_MODE && window.MER_ADMIN_LOGIN){ window.MER_ADMIN_LOGIN(); return; }
  $("adminPasswordModal").classList.remove("hidden");
  $("adminPasswordInput").value="";
  $("adminPasswordError").classList.add("hidden");
  setTimeout(()=>$("adminPasswordInput").focus(), 0);
  return;
 }
 currentPage=page; $("appMain").classList.remove("hidden"); $("adminView").classList.add("hidden"); $("mobileMenu").classList.remove("open");
 if(page==="profile"){renderProfilePanel();$("mobileMenu").classList.add("open");$("drawerBackdrop").classList.add("show");return;}
 if(page==="admin"){$("appMain").classList.add("hidden");$("adminView").classList.remove("hidden");updateAdmin();return;}
 render(); window.scrollTo({top:0,behavior:"smooth"});
}
function openLogin(){ $("loginModal").classList.remove("hidden"); }

function getVipExpiry(){
 const now=Date.now();
 const active=orders.filter(o=>o.status==="approved" && currentUser && (o.phone===currentUser.phone || o.userId===currentUser.userId)).map(o=>new Date(o.activatedAt||o.createdAt).getTime()+Number(o.days)*86400000).filter(t=>t>now);
 return active.length?Math.max(...active):0;
}
function formatCountdown(ms){if(ms<=0)return appLanguage==="en"?"Expired":"ផុតកំណត់ហើយ";const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000);return `${d}d ${h}h ${m}m`;}
function renderProfilePanel(){
 const box=$("drawerProfileContent");if(!box)return;const en=appLanguage!=="km";
 if(!currentUser){box.innerHTML=`<div class="profile-guest"><div class="guest-avatar">👤</div><h3>${en?"Welcome to MER RG VIP":"សូមស្វាគមន៍មកកាន់ MER RG VIP"}</h3><p>${en?"Sign in to view your profile and VIP status.":"ចូលគណនីដើម្បីមើលព័ត៌មាន Profile និងស្ថានភាព VIP។"}</p><button class="primary-btn full" id="drawerLogin">${en?"Log In / Register":"ចូលគណនី / បង្កើតគណនី"}</button></div>`;$("drawerLogin").onclick=()=>{closeDrawer();openLogin();};return;}
 const expiry=getVipExpiry(),isVip=expiry>Date.now();
 box.innerHTML=`<section class="profile-card-drawer"><div class="profile-identity"><div class="avatar-wrap">${currentUser.avatar?`<img class="profile-avatar" src="${currentUser.avatar}" alt="Profile">`:`<div class="profile-avatar avatar-placeholder">${escapeHtml((currentUser.name||"U").slice(0,1).toUpperCase())}</div>`}<label class="avatar-edit" for="profileAvatarInput" title="Change photo">✎</label><input id="profileAvatarInput" class="hidden" type="file" accept="image/*"></div><div class="profile-names"><h2>${escapeHtml(currentUser.name)}</h2><span class="vip-pill ${isVip?"active":"free"}">${isVip?"✦ VIP":"FREE"}</span><p>✉ ${escapeHtml(currentUser.email||currentUser.phone||"")}</p><p>♟ ${en?"Account ID":"លេខសម្គាល់"}: ${escapeHtml(currentUser.userId||"—")}</p></div></div>
 <div class="profile-status"><div><small>${en?"VIP Status":"ស្ថានភាព VIP"}</small><strong class="${isVip?"gold-text":""}">${isVip?"VIP":"FREE"}</strong></div><div><small>${en?"Expire Date":"ថ្ងៃផុតកំណត់"}</small><strong>${isVip?new Date(expiry).toLocaleDateString(en?"en-GB":"km-KH"):"—"}</strong></div></div>
 <div class="profile-countdown ${isVip?"":"expired"}" ${isVip?`data-vip-expiry="${expiry}"`:""}>◷ <span>${isVip?formatCountdown(expiry-Date.now()):(en?"No active VIP plan":"មិនមានគម្រោង VIP សកម្ម")}</span></div>
 <div class="profile-actions"><div class="profile-vip-row"><button data-profile-action="vip">♛ <span>${en?"My VIP History":"ប្រវត្តិ VIP របស់ខ្ញុំ"}</span><b>›</b></button><button data-profile-action="buyvip">✦ <span>${appLanguage==="zh"?"购买 VIP":appLanguage==="ko"?"VIP 구매":en?"Buy VIP":"ទិញ VIP"}</span><b>›</b></button></div><button data-profile-action="payments">▣ <span>${en?"Payment History":"ប្រវត្តិការទូទាត់"}</span><b>›</b></button><button data-profile-action="edit">⚙ <span>${en?"Edit Profile":"កែប្រវត្តិរូប"}</span><b>›</b></button><button data-profile-action="password">▣ <span>${en?"Change Password":"ប្ដូរពាក្យសម្ងាត់"}</span><b>›</b></button><button data-profile-action="logout">⇥ <span>${en?"Log Out":"ចាកចេញ"}</span><b>›</b></button></div><div class="profile-history" id="profileHistory"></div><div class="profile-language"><button data-language="km">🇰🇭 ខ្មែរ</button><button data-language="en">🇬🇧 English</button><button data-language="zh">🇨🇳 中文</button><button data-language="ko">🇰🇷 한국어</button></div><a class="profile-support" href="https://t.me/woo_ken" target="_blank" rel="noopener noreferrer"><span class="support-telegram" aria-hidden="true">➤</span><span class="support-copy"><strong>${appLanguage==="zh"?"联系管理员":appLanguage==="ko"?"관리자에게 문의":en?"Contact Admin":"ទាក់ទងទៅ Admin"}</strong><small>${appLanguage==="zh"?"遇到问题？请联系管理员":appLanguage==="ko"?"문제가 있나요? 관리자에게 문의하세요":en?"Having a problem? Message our admin":"មានបញ្ហា? សូមផ្ញើសារទៅ Admin"}</small></span><span class="support-link">${appLanguage==="zh"?"联系":appLanguage==="ko"?"문의하기":en?"Open Telegram":"ទាក់ទង"} ↗</span></a></section>`;
 if(!window.MER_SUPABASE_MODE) $("profileAvatarInput").onchange=e=>{const file=e.target.files&&e.target.files[0];if(!file)return;if(file.size>2*1024*1024){alert(en?"Choose an image under 2 MB.":"សូមជ្រើសរើសរូបភាពតូចជាង 2MB។");return;}const reader=new FileReader();reader.onload=()=>{currentUser.avatar=reader.result;localStorage.setItem("merCurrentUser",JSON.stringify(currentUser));const u=users.find(x=>x.phone===currentUser.phone);if(u){u.avatar=currentUser.avatar;saveUsers();}renderProfilePanel();};reader.readAsDataURL(file);};
 box.querySelectorAll("[data-profile-action]").forEach(btn=>btn.onclick=()=>handleProfileAction(btn.dataset.profileAction));box.querySelectorAll("[data-language]").forEach(btn=>btn.onclick=()=>setLanguage(btn.dataset.language));
}
function closeDrawer(){$("mobileMenu").classList.remove("open");$("drawerBackdrop").classList.remove("show");}
function handleProfileAction(action){
 const en=appLanguage!=="km";
 if(action==="buyvip"){closeDrawer();navigate("plans");return;}
 if(action==="vip"||action==="payments") {const list=orders.filter(o=>o.phone===currentUser.phone||o.userId===currentUser.userId);const title=action==="vip"?(en?"VIP History":"ប្រវត្តិ VIP"):(en?"Payment History":"ប្រវត្តិបង់ប្រាក់");const rows=list.length?list.slice().reverse().map(o=>`<p><b>${escapeHtml(o.plan)}</b> · $${escapeHtml(o.price)} · ${escapeHtml(o.status)}<br><small>${new Date(o.createdAt).toLocaleString()}</small></p>`).join(""):`<p class="muted">${en?"No history yet.":"មិនទាន់មានប្រវត្តិនៅឡើយទេ។"}</p>`;$("profileHistory").innerHTML=`<h4>${title}</h4>${rows}`;return;}
 if(action==="edit"){const name=prompt(en?"Enter your account name:":"បញ្ចូលឈ្មោះគណនីថ្មី៖",currentUser.name);if(name===null||!name.trim())return;currentUser.name=name.trim();const u=users.find(x=>x.phone===currentUser.phone);if(u){u.name=currentUser.name;saveUsers();}localStorage.setItem("merCurrentUser",JSON.stringify(currentUser));renderProfilePanel();return;}
 if(action==="password"){const oldPass=prompt(en?"Enter current password:":"បញ្ចូលពាក្យសម្ងាត់ចាស់៖");if(oldPass===null)return;const u=users.find(x=>x.phone===currentUser.phone);if(!u||u.password!==oldPass){alert(en?"Current password is incorrect.":"ពាក្យសម្ងាត់ចាស់មិនត្រឹមត្រូវទេ។");return;}const next=prompt(en?"Enter new password (at least 6 characters):":"បញ្ចូលពាក្យសម្ងាត់ថ្មី (យ៉ាងតិច 6 តួអក្សរ)៖");if(!next)return;if(next.length<6){alert(en?"Password must be at least 6 characters.":"ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួអក្សរ។");return;}u.password=next;saveUsers();alert(en?"Password updated in this browser.":"បានប្ដូរពាក្យសម្ងាត់ក្នុង Browser នេះហើយ។");return;}
 if(action==="logout"){if(!confirm(en?"Log out of this account?":"តើអ្នកចង់ចាកចេញពីគណនីមែនទេ?"))return;currentUser=null;localStorage.removeItem("merCurrentUser");updateLoginButton();renderProfilePanel();}
}

async function openPlayer(m){
 $("playerTitle").textContent=m.title;
 const v=$("videoPlayer"); v.pause(); v.removeAttribute("src"); v.load();
 $("playerModal").classList.remove("hidden");
 if(m.videoPath && window.MER_DB){
  $("playerNote").textContent="កំពុងពិនិត្យសិទ្ធិ និងរៀបចំវីដេអូ...";
  try{
   const {data,error}=await window.MER_DB.storage.from("mer-rg-videos").createSignedUrl(m.videoPath,300);
   if(error) throw error;
   v.src=data.signedUrl; v.load();
   $("playerNote").textContent="តំណមើលវីដេអូមានសុពលភាព 5 នាទី។";
  }catch(error){$("playerNote").textContent="មិនអាចបើកវីដេអូបានទេ៖ "+(error.message||"សូមពិនិត្យសិទ្ធិ VIP ឬការតភ្ជាប់។");}
 }else if(m.video){v.src=m.video;$("playerNote").textContent="ប្រសិនបើវីដេអូមិនដំណើរការ សូមពិនិត្យ URL និងសិទ្ធិប្រើប្រាស់។";}
 else{$("playerNote").textContent="មិនទាន់មានវីដេអូទេ។ Admin អាច Upload MP4 តាមផ្ទាំងគ្រប់គ្រង។";}
}
function hasActiveVip(){
 const now=Date.now();
 return orders.some(o=>o.status==="approved" && new Date(o.activatedAt || o.createdAt).getTime()+Number(o.days)*86400000>now);
}
function openDetails(m){
 const locked=(m.access||"free")==="vip" && !hasActiveVip();
 $("detailContent").innerHTML=`<div class="detail-layout">${m.poster?`<img src="${escapeHtml(m.poster)}" alt="">`:`<div class="poster-placeholder">${escapeHtml(m.title)}</div>`}<div><span class="eyebrow">${m.type==="series"?"SERIES":"MOVIE"} · ${escapeHtml(m.genre)} · ${(m.access||"free")==="vip"?"VIP":"FREE"}</span><h2>${escapeHtml(m.title)}</h2><p>${escapeHtml(m.description||"មិនទាន់មានការពិពណ៌នា។")}</p><button class="primary-btn" id="detailPlay">${locked?"🔒 ទិញគម្រោង VIP ដើម្បីមើល":"▶ មើលរឿង"}</button></div></div>`;
 $("detailModal").classList.remove("hidden");
 $("detailPlay").onclick=()=>{
  $("detailModal").classList.add("hidden");
  if(locked){navigate("plans");alert("រឿងនេះសម្រាប់សមាជិក VIP ប៉ុណ្ណោះ។ សូមជ្រើសរើសគម្រោង VIP។");}
  else openPlayer(m);
 };
}
$("movieGrid").addEventListener("click",e=>{
 const saveBtn=e.target.closest("[data-save]");
 if(saveBtn){const id=String(saveBtn.dataset.save);saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];persist();render();updateAdmin();return;}
 const card=e.target.closest("[data-id]");if(card){const m=movies.find(x=>String(x.id)===String(card.dataset.id));if(m)openDetails(m);}
});
document.querySelectorAll("[data-page]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();closeDrawer();navigate(a.dataset.page);}));
$("menuBtn").onclick=()=>{renderProfilePanel();$("mobileMenu").classList.add("open");$("drawerBackdrop").classList.add("show");};
$("drawerClose").onclick=closeDrawer;$("drawerBackdrop").onclick=closeDrawer;
$("searchToggle").onclick=()=>{$("searchPanel").classList.toggle("hidden");$("searchInput").focus();};
$("searchClose").onclick=()=>{$("searchPanel").classList.add("hidden");$("searchInput").value="";render();};
$("searchInput").addEventListener("input",render);
$("categoryChips").addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(!b)return;currentCategory=b.dataset.category;document.querySelectorAll("#categoryChips .chip").forEach(x=>x.classList.toggle("selected",x===b));render();});
$("accessChips").addEventListener("click",e=>{const b=e.target.closest("[data-access]");if(!b)return;currentAccess=b.dataset.access;document.querySelectorAll("#accessChips .chip").forEach(x=>x.classList.toggle("selected",x===b));render();});
$("heroExplore").onclick=()=>$("movieGrid").scrollIntoView({behavior:"smooth"});
$("heroInfo").onclick=()=>openDetails(movies[0]);
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).classList.add("hidden"));
["playerModal","loginModal","detailModal"].forEach(id=>$(id).addEventListener("click",e=>{if(e.target.id===id)$(id).classList.add("hidden");}));
function saveUsers(){localStorage.setItem("merUsers",JSON.stringify(users));}
function setCurrentUser(user){if(!window.MER_SUPABASE_MODE && !/^\d{6}$/.test(String(user.userId||""))){user.userId=generateUniqueAccountId();saveUsers();}currentUser={name:user.name||"MER RG User",email:user.email||"",phone:user.phone||"",userId:user.userId||"",avatar:user.avatar||""};localStorage.setItem("merCurrentUser",JSON.stringify(currentUser));updateLoginButton();renderProfilePanel();}
function updateLoginButton(){ renderProfilePanel(); }
function refreshAuthForm(){
 const registering=authMode==="register";
 $("authLoginTab").classList.toggle("active",!registering);$("authRegisterTab").classList.toggle("active",registering);
 $("authSubmit").textContent=registering?(appLanguage==="en"?"Create Account":"បង្កើតគណនី"):(appLanguage==="en"?"Log In":"ចូលគណនី");
 $("authTitle").textContent=registering?(appLanguage==="en"?"Create Account":"បង្កើតគណនី"):(appLanguage==="en"?"Log In":"ចូលគណនី");
 $("authNameLabel").classList.toggle("hidden",!registering);
 $("authName").required=registering;
 $("authPassword").autocomplete=registering?"new-password":"current-password";
 $("authEmail").placeholder=appLanguage==="en"?"example@gmail.com":"ឧ. example@gmail.com";
 $("authSwitch").firstChild.textContent=registering?(appLanguage==="en"?"Already have an account? ":"មានគណនីរួចហើយ? "):(appLanguage==="en"?"No account yet? ":"មិនទាន់មានគណនី? ");
 $("switchAuth").textContent=registering?(appLanguage==="en"?"Log In":"ចូលគណនី"):(appLanguage==="en"?"Register":"ចុះឈ្មោះ");
}
$("switchAuth").onclick=()=>{authMode=authMode==="login"?"register":"login";refreshAuthForm();};
$("authLoginTab").onclick=()=>{authMode="login";refreshAuthForm();};
$("authRegisterTab").onclick=()=>{authMode="register";refreshAuthForm();};
$("forgotPassword").onclick=()=>alert(appLanguage==="en"?"Password recovery will be available after secure authentication is connected. Please contact the app administrator for now.":"មុខងារស្ដារពាក្យសម្ងាត់នឹងដំណើរការបន្ទាប់ពីភ្ជាប់ប្រព័ន្ធ Authentication មានសុវត្ថិភាព។ សូមទាក់ទង Admin ជាបណ្ដោះអាសន្ន។");
$("googleAuth").onclick=()=>alert(appLanguage==="en"?"Google sign-in needs Google OAuth and backend configuration before it can work.":"ការចូលតាម Google ត្រូវការកំណត់ Google OAuth និង Backend ជាមុនសិន ទើបអាចដំណើរការបាន។");
const rememberedEmail=localStorage.getItem("merRememberedEmail");if(rememberedEmail){$("authEmail").value=rememberedEmail;$("rememberAccount").checked=true;}

$("authForm").onsubmit=e=>{
 e.preventDefault();
 const email=$("authEmail").value.trim().toLowerCase();
 const password=$("authPassword").value;
 if($("rememberAccount").checked)localStorage.setItem("merRememberedEmail",email);else localStorage.removeItem("merRememberedEmail");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){alert(appLanguage==="en"?"Enter a valid email address.":"សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលឱ្យបានត្រឹមត្រូវ។");return;}
 if(authMode==="register"){
  const name=$("authName").value.trim();
  if(!name){alert(appLanguage==="en"?"Enter your account name.":"សូមបញ្ចូលឈ្មោះគណនី។");return;}
  if(users.some(u=>u.email===email)){alert(appLanguage==="en"?"This email is already registered.":"អ៊ីមែលនេះមានគណនីរួចហើយ។");return;}
  users.push({name,email,password,userId:generateUniqueAccountId(),createdAt:new Date().toISOString()});saveUsers();setCurrentUser(users[users.length-1]);
 }else{
  const user=users.find(u=>u.email===email&&u.password===password);
  if(!user){alert(appLanguage==="en"?"Email or password is incorrect.":"អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវទេ។");return;}
  setCurrentUser(user);
 }
 // Registration signs the new account in immediately; close the modal without a blocking alert.
 $("loginModal").classList.add("hidden");$("authForm").reset();
 updateLoginButton();
};
$("backHome").onclick=()=>navigate("home");
$("adminPasswordForm").onsubmit=e=>{
 e.preventDefault();
 if(!window.MER_SUPABASE_MODE && ADMIN_PASSWORD && $("adminPasswordInput").value===ADMIN_PASSWORD){
  adminUnlocked=true;
  $("adminPasswordModal").classList.add("hidden");
  $("adminPasswordError").classList.add("hidden");
  navigate("admin");
 }else{
  $("adminPasswordError").classList.remove("hidden");
  $("adminPasswordInput").select();
 }
};
$("adminPasswordClose").onclick=()=>$("adminPasswordModal").classList.add("hidden");
$("adminPasswordModal").addEventListener("click",e=>{if(e.target.id==="adminPasswordModal")$("adminPasswordModal").classList.add("hidden");});
$("adminLogout").onclick=()=>{
 adminUnlocked=false;
 $("adminView").classList.add("hidden");
 $("appMain").classList.remove("hidden");
 $("hero").classList.remove("hidden");
 $("movieGrid").parentElement.classList.remove("hidden");
 $("plansView").classList.add("hidden");
 navigate("home");
};
let editingMovieId = null;
$("movieForm").onsubmit=e=>{
 e.preventDefault();
 const videoUrl=$("newVideo").value.trim();
 try { const parsed=new URL(videoUrl); if(!["http:","https:"].includes(parsed.protocol)) throw new Error(); }
 catch { alert("សូមបញ្ចូល Video URL ដែលត្រឹមត្រូវ (https://...)"); return; }
 const data={title:$("newTitle").value.trim(),type:$("newType").value,access:$("newAccess").value,genre:$("newGenre").value.trim()||"General",year:String(new Date().getFullYear()),poster:$("newPoster").value.trim(),video:videoUrl,description:$("newDescription").value.trim()};
 if(editingMovieId!==null){
   const index=movies.findIndex(m=>m.id===editingMovieId);
   if(index>=0) movies[index]={...movies[index],...data};
   editingMovieId=null;
   $("movieForm").querySelector('button[type="submit"]').textContent="＋ បន្ថែមរឿង";
   alert("បានកែសម្រួលព័ត៌មានរឿងរួចរាល់។");
 } else {
   movies.unshift({id:Date.now(),...data});
   alert("បានបន្ថែមរឿងក្នុង Browser នេះហើយ។");
 }
 persist();e.target.reset();updateAdmin();render();
};
function renderAdminMovies(){
 const box=$("adminMovieList"); if(!box)return;
 if(!movies.length){box.innerHTML='<p class="muted">មិនទាន់មានរឿងទេ។</p>';return;}
 box.innerHTML=movies.map(m=>`<div class="admin-movie-row">
   <div class="admin-movie-main"><strong>${escapeHtml(m.title)}</strong><small>${m.type==="series"?"រឿងភាគ":"ភាពយន្ត"} · ${escapeHtml(m.genre||"General")} · ${(m.access||"free")==="vip"?"VIP":"FREE"}</small><small class="muted">${m.video?"មាន Video URL":"មិនទាន់មាន Video URL"}</small></div>
   <div class="admin-order-actions"><button data-edit-movie="${m.id}">កែសម្រួល</button><button class="reject" data-delete-movie="${m.id}">លុប</button></div>
 </div>`).join("");
}
$("adminMovieList").addEventListener("click",e=>{
 const edit=e.target.closest("[data-edit-movie]");
 const del=e.target.closest("[data-delete-movie]");
 if(edit){
   const m=movies.find(x=>x.id===Number(edit.dataset.editMovie));if(!m)return;
   editingMovieId=m.id;
   $("newTitle").value=m.title;$("newType").value=m.type;$("newAccess").value=m.access||"free";$("newGenre").value=m.genre||"";
   $("newPoster").value=m.poster||"";$("newVideo").value=m.video||"";$("newDescription").value=m.description||"";
   $("movieForm").querySelector('button[type="submit"]').textContent="រក្សាទុកការកែប្រែ";
   $("movieForm").scrollIntoView({behavior:"smooth",block:"start"});
 }
 if(del){
   const id=Number(del.dataset.deleteMovie);const m=movies.find(x=>x.id===id);if(!m)return;
   if(!confirm(`តើអ្នកពិតជាចង់លុបរឿង "${m.title}" មែនទេ?`))return;
   movies=movies.filter(x=>x.id!==id);saved=saved.filter(x=>x!==id);persist();updateAdmin();render();
 }
});
function updateAdmin(){$("statMovies").textContent=movies.length;$("statSaved").textContent=saved.length;renderAdminMovies();}
render();updateAdmin();


// VIP subscription demo flow (local browser only; server verification comes later)
let selectedPlan = null;
let orders = JSON.parse(localStorage.getItem("merOrders") || "[]");
const DEFAULT_PAYMENT_CONFIG = {
 khqrImageUrl: "assets-aba-khqr.png",
 abaAccountName: "VUTHEA HUOR",
 abaAccountInfo: "KHQR / KHR: 967 393 513 · USD: 967 393 512"
};
let savedPaymentConfig = {};
try { savedPaymentConfig = JSON.parse(localStorage.getItem("merPaymentConfig") || "{}"); } catch (_) {}
let paymentConfig = {
 ...DEFAULT_PAYMENT_CONFIG,
 ...savedPaymentConfig,
 khqrImageUrl: savedPaymentConfig.khqrImageUrl || DEFAULT_PAYMENT_CONFIG.khqrImageUrl,
 abaAccountName: savedPaymentConfig.abaAccountName || DEFAULT_PAYMENT_CONFIG.abaAccountName,
 abaAccountInfo: savedPaymentConfig.abaAccountInfo || DEFAULT_PAYMENT_CONFIG.abaAccountInfo
};
const saveOrders = () => localStorage.setItem("merOrders", JSON.stringify(orders));
const savePaymentConfig = () => localStorage.setItem("merPaymentConfig", JSON.stringify(paymentConfig));

function renderPaymentInstructions(){
 const box=$("paymentInstructions");
 const qr=paymentConfig.khqrImageUrl ? `<img src="${escapeHtml(paymentConfig.khqrImageUrl)}" alt="Official KHQR" onerror="this.style.display='none'">` : "";
 const aba=(paymentConfig.abaAccountName||paymentConfig.abaAccountInfo) ? `<p><strong>ABA Bank</strong><br>${escapeHtml(paymentConfig.abaAccountName||"")}<br>${escapeHtml(paymentConfig.abaAccountInfo||"")}</p>` : "";
 if(!qr&&!aba){
  box.innerHTML="<p>Admin មិនទាន់កំណត់ KHQR ឬព័ត៌មាន ABA ផ្លូវការនៅឡើយទេ។ សូមកុំផ្ទេរប្រាក់ មុនពេលឃើញព័ត៌មានផ្លូវការ។</p>";
 }else{
  box.innerHTML=`<p><strong>សូមពិនិត្យឈ្មោះអ្នកទទួលប្រាក់ឱ្យត្រឹមត្រូវ មុនបង់ប្រាក់។</strong></p>${qr}${aba}<p>បន្ទាប់ពីបង់ប្រាក់ Admin នឹងពិនិត្យដោយដៃ។ អ្នកអាចភ្ជាប់តំណរូបបង្កាន់ដៃជាជម្រើស។</p>`;
 }
}
function orderStatusText(status){return status==="pending"?"កំពុងរង់ចាំការត្រួតពិនិត្យ":status==="approved"?"បានអនុម័ត · VIP សកម្ម":"បានបដិសេធ";}
function getOrderExpiry(o){
 const start=new Date(o.activatedAt||o.createdAt).getTime();
 const days=Number(o.days);
 if(!Number.isFinite(start)||!Number.isFinite(days)||days<=0)return null;
 return start+days*86400000;
}
function formatRemaining(ms){
 if(ms<=0)return "ផុតកំណត់ហើយ";
 const total=Math.floor(ms/1000),days=Math.floor(total/86400),hours=Math.floor((total%86400)/3600),minutes=Math.floor((total%3600)/60),seconds=total%60;
 return `${days} ថ្ងៃ ${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")}`;
}
function updateVipCountdowns(){
 const now=Date.now();
 document.querySelectorAll("[data-vip-expiry]").forEach(el=>{
  const remaining=Number(el.dataset.vipExpiry)-now;
  const label=el.querySelector("span") || el;
  label.textContent=remaining>0?`នៅសល់៖ ${formatRemaining(remaining)}`:"VIP ផុតកំណត់ហើយ";
  el.classList.toggle("vip-expired",remaining<=0);
 });
}
function renderMyOrders(){
 const mine=$("myOrders");
 if(!mine)return;
 if(!orders.length){mine.innerHTML='<p class="muted">មិនទាន់មានការបញ្ជាទិញទេ។</p>';return;}
 mine.innerHTML=orders.slice().reverse().map(o=>{
  const expiry=o.status==="approved"?getOrderExpiry(o):null;
  const countdown=expiry?`<br><small class="vip-countdown" data-vip-expiry="${expiry}">កំពុងគណនា...</small><br><small class="muted">ថ្ងៃផុតកំណត់៖ ${new Date(expiry).toLocaleString()}</small>`:"";
  return `<div class="order-row"><span><strong>${escapeHtml(o.plan)}</strong> · $${o.price} · ${o.days} ថ្ងៃ<br><small>លេខបញ្ជាទិញ៖ ${escapeHtml(o.orderCode||String(o.id))}</small><br><small class="muted">${new Date(o.createdAt).toLocaleString()}</small>${countdown}</span><span class="status-${o.status}">${orderStatusText(o.status)}</span></div>`;
 }).join("");
 updateVipCountdowns();
}
function renderAdminOrders(){
 const box=$("adminOrders");
 if(!box)return;
 if(window.MER_SUPABASE_MODE){box.innerHTML="<p class=muted>ការអនុម័ត VIP ត្រូវធ្វើតាម Server/Admin ដែលមានសុវត្ថិភាព។ មិនអាចអនុម័តពី Browser នេះបានទេ។</p>";return;}
 if(!orders.length){box.innerHTML='<p class="muted">មិនទាន់មានការស្នើសុំទេ។</p>';return;}
 box.innerHTML=orders.slice().reverse().map(o=>`<div class="order-row"><div><strong>${escapeHtml(o.plan)} · $${o.price} · ${o.days} ថ្ងៃ</strong><br><small>លេខបញ្ជាទិញ៖ ${escapeHtml(o.orderCode||String(o.id))}</small><br><small>អ្នកទិញ៖ ${escapeHtml(o.accountName||o.contact||"—")} · ${escapeHtml(o.userId||o.phone||"")}</small>${o.receiptUrl?`<br><small><a href="${escapeHtml(o.receiptUrl)}" target="_blank" rel="noopener noreferrer">មើលបង្កាន់ដៃ</a></small>`:""}<br><small class="muted">${new Date(o.createdAt).toLocaleString()}</small><br><span class="status-${o.status}">${orderStatusText(o.status)}</span>${o.activatedAt?`<br><small>អនុម័ត៖ ${new Date(o.activatedAt).toLocaleString()}</small>`:""}</div><div class="admin-order-actions">${o.status==="pending"?`<button class="approve" data-order-status="approved" data-order-id="${o.id}">អនុម័ត</button><button class="reject" data-order-status="rejected" data-order-id="${o.id}">បដិសេធ</button>`:"<small class=muted>បានដំណើរការ</small>"}</div></div>`).join("");
}
function checkoutLabels(){
 return ({km:{title:"ព័ត៌មានគណនី",name:"ឈ្មោះគណនី",id:"លេខសម្គាល់គណនី (៦ ខ្ទង់)",hint:"លេខសម្គាល់នេះត្រូវបានបង្កើតសម្រាប់គណនីរបស់អ្នក"},en:{title:"Account details",name:"Account Name",id:"Account ID (6 digits)",hint:"This ID is assigned to your account"},zh:{title:"账户信息",name:"账户名称",id:"账户 ID（6 位数字）",hint:"此 ID 专属于您的账户"},ko:{title:"계정 정보",name:"계정 이름",id:"계정 ID (6자리)",hint:"이 ID는 회원님의 계정에 할당되었습니다"}})[appLanguage]||{title:"ព័ត៌មានគណនី",name:"ឈ្មោះគណនី",id:"លេខសម្គាល់គណនី (៦ ខ្ទង់)",hint:"លេខសម្គាល់នេះត្រូវបានបង្កើតសម្រាប់គណនីរបស់អ្នក"};
}
function renderCheckoutAccount(){
 if(!currentUser){$("checkoutAccount").innerHTML="";return;}
 const l=checkoutLabels();
 $("checkoutAccount").innerHTML=`<div class="checkout-heading">${l.title}</div><label class="checkout-field"><span>👤 ${l.name} <b>*</b></span><input id="checkoutAccountName" type="text" value="${escapeHtml(currentUser.name)}" required readonly></label><label class="checkout-field"><span>🛡️ ${l.id} <b>*</b></span><input id="checkoutAccountId" type="text" value="${escapeHtml(currentUser.userId)}" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" required readonly></label><small class="checkout-id-hint">${l.hint}</small>`;
}
function openPlan(plan,price,days){
 if(!currentUser){openLogin();alert(appLanguage==="en"?"Please log in before purchasing a VIP plan.":"សូមចូលគណនីជាមុនសិន មុនពេលទិញគម្រោង VIP។");return;}
 if(!/^\d{6}$/.test(String(currentUser.userId||""))){const u=users.find(x=>x.phone===currentUser.phone);if(u){u.userId=generateUniqueAccountId();saveUsers();setCurrentUser(u);}else{alert("សូមចូលគណនីម្ដងទៀត។");return;}}
 selectedPlan={plan,price:Number(price),days:Number(days)};
 $("selectedPlanInfo").innerHTML=`<strong>${escapeHtml(plan)}</strong> · $${price} · ${days} ${appLanguage==="en"?"days":"ថ្ងៃ"}`;
 renderCheckoutAccount();
 $("receiptUrl").value="";
 renderPaymentInstructions();
 $("paymentModal").classList.remove("hidden");
}
document.querySelectorAll(".choose-plan").forEach(b=>b.addEventListener("click",()=>openPlan(b.dataset.plan,b.dataset.price,b.dataset.days)));
$("orderForm").addEventListener("submit",e=>{
 e.preventDefault();if(window.MER_SUPABASE_MODE){window.MER_SUPABASE_ORDER(e);return;}if(!selectedPlan)return;
 if(!currentUser){alert(appLanguage==="en"?"Please log in again.":"សូមចូលគណនីម្ដងទៀត។");return;}
 const accountName=$("checkoutAccountName")?.value.trim()||"";
 const accountId=$("checkoutAccountId")?.value.trim()||"";
 if(!accountName||!/^[0-9]{6}$/.test(accountId)||accountName!==currentUser.name||accountId!==currentUser.userId){alert(appLanguage==="en"?"Please check your account name and six-digit Account ID.":"សូមពិនិត្យឈ្មោះគណនី និងលេខសម្គាល់ ៦ ខ្ទង់របស់អ្នក។");return;}
 const id=Date.now();
 orders.push({id,orderCode:"MER-"+id.toString().slice(-8),...selectedPlan,accountName,userId:accountId,phone:currentUser.phone,receiptUrl:$("receiptUrl").value.trim(),createdAt:new Date().toISOString(),status:"pending"});
 saveOrders();renderMyOrders();renderAdminOrders();
setInterval(updateVipCountdowns,1000);$("paymentModal").classList.add("hidden");
 alert("បានផ្ញើសំណើទិញគម្រោងហើយ។ ស្ថានភាព៖ កំពុងរង់ចាំ Admin ពិនិត្យប្រាក់ចូល។ VIP មិនទាន់សកម្មទេ។");
});
$("paymentSettingsForm").onsubmit=e=>{
 e.preventDefault();
 paymentConfig={khqrImageUrl:$("khqrImageUrl").value.trim(),abaAccountName:$("abaAccountName").value.trim(),abaAccountInfo:$("abaAccountInfo").value.trim()};
 savePaymentConfig();alert("បានរក្សាទុកព័ត៌មានទូទាត់ក្នុង Browser នេះ។");
};
$("adminOrders").addEventListener("click",e=>{
 const b=e.target.closest("[data-order-status]");if(!b)return;
 const o=orders.find(x=>x.id===Number(b.dataset.orderId));if(!o||o.status!=="pending")return;
 const nextStatus=b.dataset.orderStatus;
 if(nextStatus==="approved"){
  if(!confirm(`សូមបញ្ជាក់ថាបានឃើញប្រាក់ $${o.price} ចូលគណនីពិតប្រាកដ សម្រាប់លេខយោង ${o.userId||o.phone||"—"} មុនអនុម័ត។ តើបន្តទេ?`))return;
  o.status="approved";o.activatedAt=new Date().toISOString();
 }else{
  if(!confirm("តើអ្នកពិតជាចង់បដិសេធសំណើនេះមែនទេ?"))return;
  o.status="rejected";o.rejectedAt=new Date().toISOString();
 }
 saveOrders();renderAdminOrders();renderMyOrders();
});
const originalNavigate = navigate;
navigate = function(page){
 if(page==="plans"){
  currentPage="plans";$("appMain").classList.remove("hidden");$("adminView").classList.add("hidden");
  $("hero").classList.add("hidden");$("movieGrid").parentElement.classList.add("hidden");
  $("plansView").classList.remove("hidden");$("mobileMenu").classList.remove("open");
  renderMyOrders();return;
 }
 $("hero").classList.remove("hidden");$("movieGrid").parentElement.classList.remove("hidden");$("plansView").classList.add("hidden");
 originalNavigate(page);
};
$("backHome").addEventListener("click",()=>{$("hero").classList.remove("hidden");$("movieGrid").parentElement.classList.remove("hidden");$("plansView").classList.add("hidden");});

// Khmer / English language switch for the main navigation, account and checkout screens.
const translations={
 "ទំព័រដើម":"Home","ភាពយន្ត":"Movies","រឿងភាគ":"Series","រឿងដែលបានរក្សាទុក":"Saved","ទិញ VIP":"Buy VIP","ចូលគណនី":"Log In","ស្វែងរកឈ្មោះរឿង...":"Search movies...","បិទ":"Close","ស្វែងរកភាពយន្ត និងរឿងភាគដែលអ្នកចូលចិត្ត នៅកន្លែងតែមួយ។":"Discover movies and series you love, all in one place.","▶ រកមើលរឿង":"▶ Explore Movies","ព័ត៌មានបន្ថែម":"More Info","រឿងពេញនិយម":"Popular Movies","រឿងទាំងអស់":"All Movies","រឿង FREE":"FREE Movies","រឿង VIP":"VIP Movies","ទាំងអស់":"All","មិនទាន់មានរឿងនៅឡើយទេ។ សូមសាកល្បងស្វែងរកម្ដងទៀត។":"No movies yet. Try another search.","ជ្រើសរើសគម្រោង VIP":"Choose a VIP Plan","ប្រវត្តិការបញ្ជាទិញរបស់ខ្ញុំ":"My Orders","ឈ្មោះគណនី":"Account Name","លេខទូរសព្ទ":"Phone Number","ពាក្យសម្ងាត់":"Password","បន្ត":"Continue","ចុះឈ្មោះ":"Register","បង្កើតគណនី":"Create Account","ចូលគណនី":"Log In","មើលរឿង":"Watch Movie","មើលឥតគិតថ្លៃ":"Watch Free","រក្សាទុករឿង":"Save Movie","រឿងបានរក្សាទុក":"Saved Movies","រឿងសរុប":"Total Movies","បន្ថែមរឿងថ្មី":"Add New Movie","កែសម្រួល":"Edit","លុប":"Delete","អនុម័ត":"Approve","បដិសេធ":"Reject","កំពុងរង់ចាំការត្រួតពិនិត្យ":"Pending Review","បានអនុម័ត · VIP សកម្ម":"Approved · VIP Active","បានបដិសេធ":"Rejected","ថ្ងៃ":"days","ជ្រើសរើស":"Select"
};
const uiTranslations={
 "ទំព័រដើម":"Home","ភាពយន្ត":"Movies","រឿងភាគ":"Series","រឿងដែលបានរក្សាទុក":"Saved Movies","ទិញ VIP":"Buy VIP","គណនីខ្ញុំ":"My Account","ចូលគណនី":"Log In","បិទ":"Close","ស្វែងរកឈ្មោះរឿង...":"Search movie titles...","ស្វែងរកភាពយន្ត និងរឿងភាគដែលអ្នកចូលចិត្ត នៅកន្លែងតែមួយ។":"Discover movies and series you love, all in one place.","▶ រកមើលរឿង":"▶ Explore Movies","ព័ត៌មានបន្ថែម":"More Info","រឿងពេញនិយម":"Popular Movies","រឿងទាំងអស់":"All Movies","រឿង FREE":"FREE Movies","រឿង VIP":"VIP Movies","ទាំងអស់":"All","មិនទាន់មានរឿងនៅឡើយទេ។ សូមសាកល្បងស្វែងរកម្ដងទៀត។":"No movies yet. Try another search.","ជ្រើសរើសគម្រោង VIP":"Choose a VIP Plan","ប្រវត្តិការបញ្ជាទិញរបស់ខ្ញុំ":"My Orders","ឈ្មោះគណនី":"Account Name","លេខទូរសព្ទ":"Phone Number","ពាក្យសម្ងាត់":"Password","បន្ត":"Continue","ចុះឈ្មោះ":"Register","បង្កើតគណនី":"Create Account","រកមើលរឿង":"Explore Movies","មើលរឿង":"Watch Movie","ទិញគម្រោង VIP ដើម្បីមើល":"Buy a VIP plan to watch","រឿងនេះសម្រាប់សមាជិក VIP ប៉ុណ្ណោះ។ សូមជ្រើសរើសគម្រោង VIP។":"This title is for VIP members only. Please choose a VIP plan.","មិនទាន់មានការបញ្ជាទិញទេ។":"No orders yet.","អ្នកទិញ៖":"Buyer:","មើលបង្កាន់ដៃ":"View receipt","អនុម័ត":"Approve","បដិសេធ":"Reject","កំពុងរង់ចាំការត្រួតពិនិត្យ":"Pending review","បានអនុម័ត · VIP សកម្ម":"Approved · VIP active","បានបដិសេធ":"Rejected","ថ្ងៃ":"days","ជ្រើសរើស":"Select","ពេញនិយម":"Popular","ចូលប្រើមាតិកា VIP":"Access VIP content","សុពលភាព":"Validity","ងាយស្រួលមើល":"Easy to Watch","រក្សាទុករឿង":"Save Movies","រឿងសរុប":"Total Movies","រឿងបានរក្សាទុក":"Saved Movies","Admin":"Admin","ទំព័រដើម":"Home"
};
const extraTranslations={
 zh:{"ទំព័រដើម":"首页","ភាពយន្ត":"电影","រឿងភាគ":"电视剧","រឿងដែលបានរក្សាទុក":"收藏","ទិញ VIP":"购买 VIP","ម៉ឺនុយកម្មវិធី":"应用菜单","ស្វែងរកឈ្មោះរឿង...":"搜索影片名称...","បិទ":"关闭","រឿងពេញនិយម":"热门电影","រឿងទាំងអស់":"全部电影","រឿង FREE":"免费电影","រឿង VIP":"VIP 电影","ទាំងអស់":"全部","ចូលគណនី":"登录","ចូលគណនី / បង្កើតគណនី":"登录 / 注册","បង្កើតគណនី":"创建账户","ចុះឈ្មោះ":"注册","ឈ្មោះគណនី":"账户名称","លេខទូរសព្ទ":"电话号码","ពាក្យសម្ងាត់":"密码","ប្រវត្តិ VIP របស់ខ្ញុំ":"我的 VIP 历史","ប្រវត្តិការទូទាត់":"付款记录","កែប្រវត្តិរូប":"编辑个人资料","ប្ដូរពាក្យសម្ងាត់":"更改密码","ចាកចេញ":"退出登录","ស្ថានភាព VIP":"VIP 状态","ថ្ងៃផុតកំណត់":"到期日期","មិនមានគម្រោង VIP សកម្ម":"没有有效的 VIP 套餐","សូមស្វាគមន៍មកកាន់ MER RG VIP":"欢迎来到 MER RG VIP","ព័ត៌មានបន្ថែម":"更多信息","▶ រកមើលរឿង":"▶ 浏览电影","រឿងសរុប":"电影总数","រឿងបានរក្សាទុក":"已收藏电影","ភាសាខ្មែរ":"高棉语"},
 ko:{"ទំព័រដើម":"홈","ភាពយន្ត":"영화","រឿងភាគ":"드라마","រឿងដែលបានរក្សាទុក":"저장한 콘텐츠","ទិញ VIP":"VIP 구매","ម៉ឺនុយកម្មវិធី":"앱 메뉴","ស្វែងរកឈ្មោះរឿង...":"영화 제목 검색...","បិទ":"닫기","រឿងពេញនិយម":"인기 영화","រឿងទាំងអស់":"전체 영화","រឿង FREE":"무료 영화","រឿង VIP":"VIP 영화","ទាំងអស់":"전체","ចូលគណនី":"로그인","ចូលគណនី / បង្កើតគណនី":"로그인 / 회원가입","បង្កើតគណនី":"계정 만들기","ចុះឈ្មោះ":"가입","ឈ្មោះគណនី":"계정 이름","លេខទូរសព្ទ":"전화번호","ពាក្យសម្ងាត់":"비밀번호","ប្រវត្តិ VIP របស់ខ្ញុំ":"내 VIP 내역","ប្រវត្តិការទូទាត់":"결제 내역","កែប្រវត្តិរូប":"프로필 수정","ប្ដូរពាក្យសម្ងាត់":"비밀번호 변경","ចាកចេញ":"로그아웃","ស្ថានភាព VIP":"VIP 상태","ថ្ងៃផុតកំណត់":"만료일","មិនមានគម្រោង VIP សកម្ម":"활성 VIP 요금제가 없습니다","សូមស្វាគមន៍មកកាន់ MER RG VIP":"MER RG VIP에 오신 것을 환영합니다","ព័ត៌មានបន្ថែម":"더 보기","▶ រកមើលរឿង":"▶ 영화 둘러보기","រឿងសរុប":"전체 영화","រឿងបានរក្សាទុក":"저장한 영화","ភាសាខ្មែរ":"크메르어"}
};
function translateVisibleText(){
 const allMaps=[uiTranslations,extraTranslations.zh,extraTranslations.ko];
 const toKhmer={};allMaps.forEach(dict=>Object.entries(dict).forEach(([km,value])=>{toKhmer[value]=km;}));
 const target=appLanguage==="km"?{}:appLanguage==="en"?uiTranslations:(extraTranslations[appLanguage]||{});
 const translate=value=>{const khmer=toKhmer[value]||value;return target[khmer]||khmer;};
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let node;while((node=walker.nextNode())){const raw=node.nodeValue;const trimmed=raw.trim();const converted=translate(trimmed);if(converted!==trimmed)node.nodeValue=raw.replace(trimmed,converted);}
 document.querySelectorAll("input[placeholder],textarea[placeholder]").forEach(el=>{const v=el.getAttribute("placeholder");const converted=translate(v);if(converted!==v)el.setAttribute("placeholder",converted);});
 document.querySelectorAll("[data-language]").forEach(b=>b.classList.toggle("active",b.dataset.language===appLanguage));
}

function setLanguage(lang){
 appLanguage=lang;localStorage.setItem("merLanguage",lang);
 $("languageToggle").textContent="🌐";
 $("languageMenu").classList.add("hidden");$("languageToggle").setAttribute("aria-expanded","false");
 document.documentElement.lang=({km:"km",en:"en",zh:"zh-CN",ko:"ko"})[lang]||"km";
 document.querySelectorAll(".desktop-nav a,.mobile-menu a").forEach(a=>{if(!a.dataset.original)a.dataset.original=a.textContent.trim();a.textContent=lang==="en"?(translations[a.dataset.original]||a.dataset.original):a.dataset.original;});
 document.querySelectorAll("#accessChips .chip").forEach(b=>{if(!b.dataset.original)b.dataset.original=b.textContent.trim();b.textContent=lang==="en"?(translations[b.dataset.original]||b.dataset.original):b.dataset.original;});
 const ids={heroExplore:lang==="en"?"▶ Explore Movies":"▶ រកមើលរឿង",heroInfo:lang==="en"?"More Info":"ព័ត៌មានបន្ថែម",searchClose:lang==="en"?"Close":"បិទ",authPassword:lang==="en"?"Password":"ពាក្យសម្ងាត់"};
 Object.entries(ids).forEach(([id,v])=>{const el=$(id);if(el&&el.tagName!=="INPUT")el.textContent=v;});
 $("searchInput").placeholder=lang==="en"?"Search movie titles...":"ស្វែងរកឈ្មោះរឿង...";
 $("authName").placeholder=lang==="en"?"Account name":"ឈ្មោះគណនី";
 $("authEmail").parentElement.childNodes[0].textContent=lang==="en"?"Email (Gmail)":"អ៊ីមែល (Gmail)";
 $("authPassword").previousElementSibling.childNodes[0].textContent=lang==="en"?"Password":"ពាក្យសម្ងាត់";
 $("authNameLabel").childNodes[0].textContent=lang==="en"?"Account Name":"ឈ្មោះគណនី";
 $("authPassword").placeholder=lang==="en"?"At least 6 characters":"យ៉ាងតិច 6 តួអក្សរ";
 refreshAuthForm();updateLoginButton();renderProfilePanel();translateVisibleText();
 if(!$("paymentModal").classList.contains("hidden"))renderCheckoutAccount();
}
$("languageToggle").addEventListener("click",()=>{const menu=$("languageMenu");menu.classList.toggle("hidden");$("languageToggle").setAttribute("aria-expanded",String(!menu.classList.contains("hidden")));});
document.querySelectorAll("#languageMenu [data-language]").forEach(btn=>btn.addEventListener("click",()=>setLanguage(btn.dataset.language)));
document.addEventListener("click",e=>{if(!e.target.closest(".language-picker-wrap")){$("languageMenu").classList.add("hidden");$("languageToggle").setAttribute("aria-expanded","false");}});
const languageObserver=new MutationObserver(()=>translateVisibleText());
languageObserver.observe(document.body,{childList:true,subtree:true});
updateLoginButton();refreshAuthForm();setLanguage(appLanguage);renderProfilePanel();

if(paymentConfig.khqrImageUrl)$("khqrImageUrl").value=paymentConfig.khqrImageUrl;
if(paymentConfig.abaAccountName)$("abaAccountName").value=paymentConfig.abaAccountName;
if(paymentConfig.abaAccountInfo)$("abaAccountInfo").value=paymentConfig.abaAccountInfo;
renderMyOrders();renderAdminOrders();
