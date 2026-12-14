"use strict";
/* RevelUp pilot app.
   One page, no build step. Talks to Supabase when config.js has the keys; otherwise runs in demo mode on one phone. */

const CFG=Object.assign({supabaseUrl:"",supabaseAnonKey:"",orgName:"",city:"Sydney",adminEmail:""},window.REVEL_CONFIG||{});
const DEMO=!(CFG.supabaseUrl&&CFG.supabaseAnonKey&&window.supabase);

/* ===================== reference data ===================== */
const CATS=[["party","Parties & celebrations",330,25],["wedding","Weddings",350,45],["cultural","Cultural & religious",25,55],["community","Community & charity",165,200],["music","Music & nightlife",270,320],["sport","Sport & fitness",110,160],["business","Business & networking",215,250],["food","Food & markets",5,40],["arts","Arts & exhibitions",290,350],["learning","Learning & workshops",195,235],["family","Family & kids",45,95],["online","Online events",185,265],["other","Other (tell us)",230,250]].map(c=>({id:c[0],name:c[1],h:c[2],h2:c[3]}));
const SUBURBS=["Auburn","Bankstown","Blacktown","Bondi","Burwood","Campbelltown","Castle Hill","Chatswood","Coogee","Fairfield","Glebe","Haymarket","Homebush","Liverpool","Manly","Marrickville","Merrylands","Newtown","Parramatta","Penrith","Pyrmont","Redfern","Surry Hills","Sydney CBD","Ultimo","Online"];
const MODES={drive:"Driving",train:"Train, bus or light rail",ride:"Rideshare or taxi",walk:"Walking or cycling"};
const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],MONS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const ICONS={events:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',watch:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',plan:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',plus:'<path d="M12 5v14M5 12h14"/>',pin:'<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',cog:'<circle cx="12" cy="12" r="3"/><path d="M4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4"/>',shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',check:'<path d="M5 12l4 4 10-10"/>',map:'<path d="M5 16l1.5-5h11L19 16M4 16h16v3H4z"/><circle cx="8" cy="16" r="1"/><circle cx="16" cy="16" r="1"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'};
const icon=(n,cls)=>`<svg class="${cls||"ic"}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||""}</svg>`;

/* ===================== helpers ===================== */
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=p=>(p||"id")+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
const cat=id=>CATS.find(c=>c.id===id)||CATS[CATS.length-1];
const catName=e=>e.cat==="other"&&e.custom?e.custom:cat(e.cat).name;
const hues=(h,h2)=>`--h:${h};--h2:${h2==null?(h+45)%360:h2}`;
const evHues=e=>e.cat==="other"?"--h:230;--h2:260;--sat:22%":hues(cat(e.cat).h,cat(e.cat).h2);
function initials(n){const w=String(n||"?").trim().split(/\s+/);return ((w[0]||"?")[0]+(w[1]?w[1][0]:"")).toUpperCase();}
const money=n=>"$"+Number(n||0).toLocaleString("en-AU");
const num=n=>Number(n||0).toLocaleString("en-AU");
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const todayStr=()=>ymd(new Date());
const parseDate=d=>{const p=String(d).split("-").map(Number);return new Date(p[0],p[1]-1,p[2]);};
function fmtDate(d){if(!d)return "Date to be set";const x=parseDate(d);const y=x.getFullYear()!==new Date().getFullYear()?" "+x.getFullYear():"";return `${DAYS[x.getDay()]} ${x.getDate()} ${MONS[x.getMonth()]}${y}`;}
function fmtTime(t){if(!t)return "";const p=t.split(":").map(Number);const ap=p[0]>=12?"pm":"am";const hh=p[0]%12||12;return p[1]?`${hh}:${pad(p[1])} ${ap}`:`${hh} ${ap}`;}
const mins=t=>{const p=String(t||"0:0").split(":").map(Number);return p[0]*60+(p[1]||0);};
const fromMins=n=>{n=((n%1440)+1440)%1440;return `${pad(Math.floor(n/60))}:${pad(n%60)}`;};
function durationText(s,e){if(!s||!e)return "";let d=mins(e)-mins(s);if(d<=0)d+=1440;const h=Math.floor(d/60),m=d%60;return ((h?h+" h":"")+(m?" "+m+" min":"")).trim()||"0 min";}
function daysUntil(d){const t=new Date();t.setHours(0,0,0,0);return Math.round((parseDate(d)-t)/864e5);}
function countdown(d){const n=daysUntil(d);if(n<0)return "Finished";if(n===0)return "Today";if(n===1)return "Tomorrow";return `In ${n} days`;}
const byDate=(a,b)=>(a.date+a.start).localeCompare(b.date+b.start);
function runSorted(e,rows){const s=mins(e.start);const k=r=>mins(r.t)<s?mins(r.t)+1440:mins(r.t);return rows.slice().sort((a,b)=>k(a)-k(b));}
const sydNow=()=>new Date().toLocaleString("sv-SE",{timeZone:"Australia/Sydney"}).slice(0,16);
const hasStarted=e=>sydNow()>=`${e.date} ${(e.start||"00:00").slice(0,5)}`;
const LEVELS=[[0,"Newcomer","🌱"],[30,"Explorer","🧭"],[100,"Regular","⭐"],[250,"Star","🌟"],[500,"Legend","🏆"]];
function levelOf(n){let i=0;LEVELS.forEach((l,k)=>{if(n>=l[0])i=k;});return {i,name:LEVELS[i][1],icon:LEVELS[i][2],next:LEVELS[i+1]||null};}
function pointsCard(pt,compact){
  if(!pt)return "";const n=pt.total||0,lv=levelOf(n),nx=lv.next,from=LEVELS[lv.i][0],pct=nx?Math.round((n-from)/(nx[0]-from)*100):100;
  const head=`<div class="pts-head"><span class="pts-badge">${lv.icon}</span><div><small class="muted">Your level</small><b>${lv.name}</b></div><div class="pts-num"><b>${num(n)}</b><small>points</small></div></div>
  <div class="pts-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
  <p class="muted small">${nx?`${num(nx[0]-n)} more points to ${nx[2]} ${nx[1]}`:"Top level reached. Legend!"}</p>`;
  if(compact)return `<a class="panel pts compact" href="#menu" style="display:block;text-decoration:none;color:inherit">${head}</a>`;
  return `<section class="panel pts">${head}
  <div class="pts-lines">${pt.attended?`<div class="pts-line"><span>Events attended: ${pt.attended}</span><b>+${pt.attend_pts}</b></div>`:""}${pt.friends?`<div class="pts-line"><span>Friends who came with you: ${pt.friends}</span><b>+${pt.friend_pts}</b></div>`:""}${pt.connections?`<div class="pts-line"><span>People you connected with: ${pt.connections}</span><b>+${pt.connect_pts}</b></div>`:""}${pt.hosted_people?`<div class="pts-line"><span>Guests at your events: ${pt.hosted_people}</span><b>+${pt.host_pts}</b></div>`:""}</div>
  <details class="how"><summary>How to earn points</summary><ul><li><b>+10</b> for each event you attend (when you're scanned in at the door)</li><li><b>+5</b> for each friend who comes with you on your ticket</li><li><b>+5</b> for each person you connect with (scan each other's codes)</li><li><b>+3</b> for each guest at an event you host (up to 100 per event)</li></ul><p class="muted small">Levels: 🌱 Newcomer · 🧭 Explorer (30) · ⭐ Regular (100) · 🌟 Star (250) · 🏆 Legend (500). Only you can see your points. Rewards for top levels are coming.</p></details></section>`;
}
const canCheckin=e=>!!e&&(canManage(e)||e.cohost===true);
const canAddPhotos=e=>signedIn()&&(hasStarted(e)||canManage(e));
const photosOpenNote=e=>`<span class="muted small">Photos open when the event starts, ${fmtTime(e.start)} on ${fmtDate(e.date)}.</span>`;
function mapsLink(e,from){if(e.cat==="online"||e.suburb==="Online"||(!e.address&&!e.venue))return "";const dest=encodeURIComponent(e.address?`${e.address}, ${e.suburb||"Sydney"} NSW, Australia`:`${e.venue}, ${e.suburb||"Sydney"} NSW, Australia`);return `https://www.google.com/maps/dir/?api=1&destination=${dest}${from?"&origin="+encodeURIComponent(from+" NSW, Australia"):""}`;}
const leaveBy=(e,plan)=>plan&&plan.minutes?fromMins(mins(e.start)-Number(plan.minutes)-15):"";
const defaultPlan=()=>({travel_from:"",mode:"drive",minutes:0,tasks:[]});
function opts(list,sel,first){let h=first!=null?`<option value="">${esc(first)}</option>`:"";list.forEach(x=>{h+=`<option${x===sel?" selected":""}>${esc(x)}</option>`;});return h;}
function optsKV(pairs,sel,first){let h=first!=null?`<option value="">${esc(first)}</option>`:"";pairs.forEach(p=>{h+=`<option value="${esc(p[0])}"${p[0]===sel?" selected":""}>${esc(p[1])}</option>`;});return h;}
const imgUrl=path=>path?(/^(blob:|data:|https?:)/.test(path)?path:`${String(CFG.supabaseUrl||"").replace(/\/$/,"")}/storage/v1/object/public/images/${path}`):"";
const avatar=(o,cls)=>{const u=o&&(o.avatar_url||imgUrl(o.avatar_path));return u?`<span class="avatar has-photo ${cls||""}" aria-hidden="true"><img src="${esc(u)}" alt="" loading="lazy"></span>`:`<span class="avatar ${cls||""}" style="${hues(o&&o.hue||200)}" aria-hidden="true">${esc(initials(o&&o.name||"?"))}</span>`;};
// Make phone photos smaller before upload (max 1600 px, JPEG). GIFs and small files are kept as they are.
function shrinkImage(file,max){max=max||1600;return new Promise(res=>{if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size<350*1024){res(file);return;}const url=URL.createObjectURL(file);const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height));const c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(b=>res(b?new File([b],"photo.jpg",{type:"image/jpeg"}):file),"image/jpeg",0.85);};im.onerror=()=>{URL.revokeObjectURL(url);res(file);};im.src=url;});}
let toastT;function toast(m){const t=document.getElementById("toast");t.textContent=m;t.className="show";clearTimeout(toastT);toastT=setTimeout(()=>{t.className="";},4500);}
const PREFS=(()=>{try{return JSON.parse(localStorage.getItem("revelup-prefs")||localStorage.getItem("revel-prefs")||"{}")||{};}catch(e){return {};}})();
function savePrefs(){try{localStorage.setItem("revelup-prefs",JSON.stringify(PREFS));}catch(e){}}
function applyTheme(){const r=document.documentElement;const t=PREFS.theme;if(t==="light"||t==="dark")r.setAttribute("data-theme",t);else r.removeAttribute("data-theme");}
const PENDING={get(){try{return localStorage.getItem("revelup-join")||"";}catch(e){return "";}},set(c){try{c?localStorage.setItem("revelup-join",c):localStorage.removeItem("revelup-join");}catch(e){}}};
const PENDING_LINK={get(){try{return localStorage.getItem("revelup-link")||"";}catch(e){return "";}},set(c){try{c?localStorage.setItem("revelup-link",c):localStorage.removeItem("revelup-link");}catch(e){}}};
const FOODS=[["halal","Halal"],["vegetarian","Vegetarian"],["vegan","Vegan"],["no pork","No pork"],["no beef","No beef"],["gluten free","Gluten free"],["nut allergy","Nut allergy"],["dairy free","Dairy free"]];
const foodName=f=>(FOODS.find(x=>x[0]===f)||[f,f])[1];
const inviteUrl=(id,tok)=>location.origin+location.pathname+"#e-"+id+"."+tok;
function qrSvg(text){try{const q=qrcode(0,"M");q.addData(text);q.make();return q.createSvgTag({cellSize:6,margin:2,scalable:true});}catch(e){return `<p class="muted small">QR code didn't load. Show the ticket number instead.</p>`;}}
// start and end for calendars, e.g. 20261216T173000 (Sydney time); no end time means 3 hours
function calRange(e){const st=e.start||"18:00";let en=e.end;if(!en){const hm=st.split(":").map(Number);const t=(hm[0]*60+hm[1]+180)%1440;en=String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");}let d2=e.date;if(en<=st){const x=parseDate(e.date);x.setDate(x.getDate()+1);d2=x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");}const f=(d,t)=>d.replace(/-/g,"")+"T"+t.replace(":","")+"00";return [f(e.date,st),f(d2,en)];}
const evPlace=e=>e.address?[e.address,e.suburb,"NSW"].filter(Boolean).join(", "):[e.venue,e.suburb].filter(Boolean).join(", ");
const evPlaceFull=e=>[e.venue,e.address,e.suburb].filter(Boolean).join(", ");
function gcalLink(e){const r=calRange(e);return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent(e.title)+"&dates="+r[0]+"/"+r[1]+"&ctz=Australia/Sydney&location="+encodeURIComponent(evPlace(e))+"&details="+encodeURIComponent("Where: "+evPlaceFull(e)+"\n\n"+(e.description?e.description+"\n\n":"")+location.origin+location.pathname+"#event-"+e.id);}
function icsDownload(e){const r=calRange(e);const x=v=>String(v||"").replace(/[\\;,]/g,m=>"\\"+m).replace(/\n/g,"\\n");const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//RevelUp//EN","BEGIN:VEVENT","UID:"+e.id+"@getrevelup.com","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z","DTSTART;TZID=Australia/Sydney:"+r[0],"DTEND;TZID=Australia/Sydney:"+r[1],"SUMMARY:"+x(e.title),"LOCATION:"+x(evPlace(e)),"DESCRIPTION:"+x(e.description),"BEGIN:VALARM","TRIGGER:-PT2H","ACTION:DISPLAY","DESCRIPTION:"+x(e.title),"END:VALARM","END:VEVENT","END:VCALENDAR"].join("\r\n");const url=URL.createObjectURL(new Blob([ics],{type:"text/calendar"}));const a=document.createElement("a");a.href=url;a.download="revelup-event.ics";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},1500);}
function copyText(t,okMsg){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(()=>toast(okMsg),()=>toast("Copy blocked. Copy the address bar instead."));return;}}catch(e){}toast("Copy blocked here. Copy the address bar instead.");}

/* ===================== state ===================== */
const S={user:null,profile:null,comms:[],filter:"",events:[],detail:null,plan:null,plans:{},media:[],queue:null,sub:null,signin:{sent:false,email:""},busy:false};
const signedIn=()=>!!S.user;
const role=()=>S.profile&&S.profile.role||"member";
const isAdmin=()=>signedIn()&&role()==="admin";
const isOrganiser=()=>signedIn()&&(role()==="organiser"||role()==="admin");
const isHost=e=>signedIn()&&e.host_id===S.user.id;
const hostOf=cid=>!!cid&&S.comms.some(c=>c.id===cid&&c.role==="host");
const hostComms=()=>S.comms.filter(c=>c.role==="host");
const canCreate=()=>isOrganiser()||hostComms().length>0;
const canManage=e=>isHost(e)||isAdmin()||hostOf(e.community_id);
const myName=()=>S.profile&&S.profile.name||"";

/* ===================== data layer: demo ===================== */
function demoApi(){
  const people={u1:{name:"Amina Khalif",hue:20,suburb:"Ultimo"},u2:{name:"Deng Mabior",hue:200,suburb:"Ultimo"},u3:{name:"Priya Sharma",hue:280,suburb:"Pyrmont"},u4:{name:"Marcus Lee",hue:150,suburb:"Ultimo"},u5:{name:"Thandiwe Ncube",hue:330,suburb:"Glebe"}};
  let comms=[{id:"cscape",name:"Scape",description:"Events for Scape residents",invite_code:"SCAPE-DEMO"}];
  let members=[{community_id:"cscape",user_id:"host-zara",role:"host"},{community_id:"cscape",user_id:"u1",role:"member"},{community_id:"cscape",user_id:"u2",role:"member"},{community_id:"cscape",user_id:"u3",role:"member"},{community_id:"cscape",user_id:"u4",role:"member"},{community_id:"cscape",user_id:"u5",role:"member"}];
  const E=o=>Object.assign({community_id:"cscape",custom:"",vis:"private",address:"",description:"",price:0,link:"",capacity:0,status:"live",host_id:"host-zara",host_name:"Zara (Scape events)"},o);
  const events=[
    E({id:"d1",title:"Scape Rooftop Social: December Edition",cat:"party",date:"2026-12-04",start:"18:30",end:"22:00",venue:"Scape Rooftop, Level 12",suburb:"Ultimo",description:"Welcome drinks, a DJ, and the best view of the city. First drink on us; bring your resident card.",capacity:30}),
    E({id:"d2",title:"Trivia Night in the Lounge",cat:"community",date:"2026-12-11",start:"19:00",end:"21:30",venue:"Resident Lounge, Ground Floor",suburb:"Ultimo",description:"Teams of four. Prizes for first place and best team name. Pizza at half time.",capacity:30}),
    E({id:"d3",vis:"public",title:"Beach Day: Coogee",cat:"sport",date:"2026-12-19",start:"10:00",end:"16:00",venue:"Coogee Beach, north end",address:"Arden St",suburb:"Coogee",description:"We'll travel together from the lobby at 9:15. Bring sunscreen, water and a towel. Swim between the flags.",price:0,capacity:25}),
    E({id:"d4",title:"Residents' Christmas Dinner",cat:"food",date:"2026-12-23",start:"18:00",end:"22:00",venue:"Resident Lounge, Ground Floor",suburb:"Ultimo",description:"A shared dinner for everyone still in Sydney over Christmas. Tell us about allergies when you RSVP.",capacity:30}),
    E({id:"d0",title:"November Games Night",cat:"community",date:"2026-11-13",start:"19:00",end:"22:00",venue:"Resident Lounge, Ground Floor",suburb:"Ultimo",description:"Board games, card games and a Mario Kart bracket.",capacity:30})
  ];
  let rsvps=[{event_id:"d1",user_id:"u1",status:"going"},{event_id:"d1",user_id:"u2",status:"going"},{event_id:"d1",user_id:"u3",status:"interested"},{event_id:"d2",user_id:"u4",status:"going"},{event_id:"d2",user_id:"u5",status:"going"},{event_id:"d3",user_id:"u1",status:"interested"},{event_id:"d0",user_id:"u1",status:"going"},{event_id:"d0",user_id:"u4",status:"going"}];
  let posts=[{id:"p1",event_id:"d1",user_id:"u1",text:"Is there a dress code?",created_at:"2026-11-15T09:00:00Z"},{id:"p2",event_id:"d1",user_id:"host-zara",text:"No dress code. Just bring your resident card for the lift.",created_at:"2026-11-15T10:30:00Z"},{id:"p3",event_id:"d2",user_id:"u4",text:"Team 'Lift Out of Order' is recruiting one more.",created_at:"2026-11-16T12:00:00Z"}];
  let runsheet=[{id:"r1",event_id:"d1",t:"18:30",what:"Doors open, welcome drink",who:"Zara"},{id:"r2",event_id:"d1",t:"19:30",what:"DJ set starts",who:""},{id:"r3",event_id:"d1",t:"21:45",what:"Last song",who:""},{id:"r4",event_id:"d3",t:"09:15",what:"Meet in the lobby",who:"Zara"},{id:"r5",event_id:"d3",t:"10:00",what:"Arrive at the beach",who:""}];
  let media=[{id:"m1",event_id:"d0",user_id:"u1",path:"",url:"",kind:"image",caption:"Mario Kart final",status:"live",created_at:"2026-11-14T08:00:00Z"},{id:"m2",event_id:"d0",user_id:"u4",path:"",url:"",kind:"video",caption:"Winning team celebration",status:"live",created_at:"2026-11-14T09:00:00Z"}];
  let reports=[],plans={};
  const name=id=>id===(S.user&&S.user.id)?(myName()||"You"):id==="host-zara"?"Zara":(people[id]||{}).name||"Someone";
  const hue=id=>id===(S.user&&S.user.id)?(S.profile&&S.profile.hue||200):id==="host-zara"?300:(people[id]||{}).hue||200;
  const sub=id=>id===(S.user&&S.user.id)?(S.profile&&S.profile.suburb||""):(people[id]||{}).suburb||"";
  const commName=id=>(comms.find(c=>c.id===id)||{}).name||"";const iAmIn=cid=>!!(S.user&&members.some(m=>m.community_id===cid&&m.user_id===S.user.id));let tickets=[],access=[],codes={},conns=[],shares={},livePosts=[],liveReacts=[],liveCfg={};const visible=e=>e.vis==='public'||isAdmin()||!!(S.user&&(e.host_id===S.user.id||(e.vis==='link'?access.includes(e.id+":"+S.user.id):(e.community_id?iAmIn(e.community_id):true))));
  const norm=e=>{const rs=rsvps.filter(r=>r.event_id===e.id);const map=r=>({user_id:r.user_id,name:name(r.user_id),hue:hue(r.user_id),suburb:sub(r.user_id),avatar_path:r.user_id===(S.user&&S.user.id)&&S.profile?S.profile.avatar_path||"":""});const mine=S.user?rs.find(r=>r.user_id===S.user.id):null;return Object.assign({},e,{cover_url:imgUrl(e.cover_path||""),community_name:commName(e.community_id),going:rs.filter(r=>r.status==="going").map(map),interested:rs.filter(r=>r.status==="interested").map(map),my:mine?mine.status:null});};
  const ev=id=>events.find(e=>e.id===id);
  const evTitle=id=>(ev(id)||{}).title||"";
  const normMedia=m=>Object.assign({},m,{name:name(m.user_id),event_title:evTitle(m.event_id),event_date:(ev(m.event_id)||{}).date||"",event_cover:imgUrl((ev(m.event_id)||{}).cover_path||"")});
  return {
    demo:true,
    async init(){},
    async signIn(email){S.user={id:"demo-user",email};S.profile={id:"demo-user",name:"",suburb:"",bio:"",interests:[],role:"admin",hue:200,notify_reminders:true};return "demo";},
    hasComms:true,
    async myCommunities(){if(!S.user)return [];return members.filter(m=>m.user_id===S.user.id).map(m=>Object.assign({role:m.role},comms.find(c=>c.id===m.community_id)));},
    async joinCommunity(code){const c=comms.find(x=>x.invite_code.toUpperCase()===String(code).trim().toUpperCase());if(!c)return {ok:false,message:"That invite code doesn't match a community. Check it and try again."};if(!members.some(m=>m.community_id===c.id&&m.user_id===S.user.id))members.push({community_id:c.id,user_id:S.user.id,role:"member"});return {ok:true,id:c.id,name:c.name};},
    async createCommunity(name,description){const c={id:uid("c"),name,description,invite_code:name.replace(/[^A-Za-z]/g,"").slice(0,5).toUpperCase()+"-"+Math.random().toString(36).slice(2,6).toUpperCase()};comms.push(c);members.push({community_id:c.id,user_id:S.user.id,role:"host"});return {ok:true,id:c.id,name:c.name,invite_code:c.invite_code};},
    async newInviteCode(id){const c=comms.find(x=>x.id===id);c.invite_code=c.name.replace(/[^A-Za-z]/g,"").slice(0,5).toUpperCase()+"-"+Math.random().toString(36).slice(2,6).toUpperCase();return c.invite_code;},
    async communityMembers(id){return members.filter(m=>m.community_id===id).map(m=>({user_id:m.user_id,role:m.role,name:name(m.user_id),hue:hue(m.user_id),suburb:sub(m.user_id)}));},
    async setCommunityHost(id,email){return `Demo: ${email} would become a host.`;},
    async leaveCommunity(id){members=members.filter(m=>!(m.community_id===id&&m.user_id===S.user.id));},
    async verifyCode(){},
    async signOut(){S.user=null;S.profile=null;},
    async saveProfile(p){Object.assign(S.profile,p);},
    async uploadImage(file,kind){return URL.createObjectURL(file);},
    async setEventCover(id,path){ev(id).cover_path=path;},
    async listEvents(o){o=o||{};const t=todayStr();return events.filter(e=>(o.past?e.date<t:e.date>=t)&&visible(e)).map(norm).sort((a,b)=>o.past?-byDate(a,b):byDate(a,b));},
    async getEvent(id){const e=ev(id);if(!e||!visible(e))return null;return {ev:norm(e),posts:posts.filter(p=>p.event_id===id).map(p=>Object.assign({},p,{name:name(p.user_id),hue:hue(p.user_id)})).reverse(),runsheet:runsheet.filter(r=>r.event_id===id),media:media.filter(m=>m.event_id===id&&m.status!=="removed").map(normMedia)};},
    async getPlan(id){return plans[id]||defaultPlan();},
    async savePlan(id,p){plans[id]=p;},
    async myPlans(){return plans;},
    async setRsvp(id,status){rsvps=rsvps.filter(r=>!(r.event_id===id&&r.user_id===S.user.id));if(status)rsvps.push({event_id:id,user_id:S.user.id,status});},
    async addPost(id,text){posts.push({id:uid("p"),event_id:id,user_id:S.user.id,text,created_at:new Date().toISOString()});},
    async deletePost(id){posts=posts.filter(p=>p.id!==id);},
    async createEvent(p){const e=E(Object.assign({id:uid("d"),host_id:S.user.id,host_name:myName()||"You",community_id:null},p));events.push(e);return e.id;},
    async updateEvent(id,p){Object.assign(ev(id),p);},
    async setEventStatus(id,status){ev(id).status=status;},
    async addRun(id,r){runsheet.push(Object.assign({id:uid("r"),event_id:id},r));},
    async deleteRun(id){runsheet=runsheet.filter(r=>r.id!==id);},
    async updateRun(id,r){const x=runsheet.find(y=>y.id===id);if(x)Object.assign(x,r);},
    async uploadMedia(id,file,caption){media.push({id:uid("m"),event_id:id,user_id:S.user.id,path:"",url:URL.createObjectURL(file),kind:file.type.indexOf("video/")===0?"video":"image",caption,status:"pending",created_at:new Date().toISOString()});},
    async setMediaStatus(id,status){const m=media.find(x=>x.id===id);if(m)m.status=status;},
    async listMedia(){return media.filter(m=>m.status==="live").map(normMedia).reverse();},
    async adminQueue(){return {media:media.filter(m=>m.status==="pending").map(normMedia),events:events.filter(e=>e.status==="pending").map(norm),reports:reports.filter(r=>r.status==="open").map(r=>({...r,media:r.kind==="media"?(media.filter(m=>m.id===r.target_id).map(normMedia)[0]||null):null}))};},
    async report(kind,target_id,reason,note){reports.push({id:uid("rep"),kind,target_id,reason,note,status:"open",created_at:new Date().toISOString()});},
    async closeReport(id){const r=reports.find(x=>x.id===id);if(r)r.status="closed";},
    async setRole(email,r){return `Demo: ${email} would become ${r}.`;},
    hasTickets:true,
    async myTicket(id){return S.user?tickets.find(t=>t.event_id===id&&t.user_id===S.user.id&&t.status==="active")||null:null;},
    async myTickets(){return S.user?tickets.filter(t=>t.user_id===S.user.id&&t.status==="active").map(t=>{const x=ev(t.event_id);return Object.assign({},t,{events:{id:x.id,title:x.title,date:x.date,start_time:x.start,venue:x.venue}});}):[];},
    async ticketStats(id){const e=ev(id);return {taken:tickets.filter(t=>t.event_id===id&&t.status==="active").reduce((n,t)=>n+1+t.guests,0),capacity:e.capacity||0};},
    async getTicket(id,guests,food,note){const e=ev(id);if(!e||!visible(e))throw new Error("Event not found");if(!e.tickets_on)throw new Error("This event does not use tickets");if(e.price>0)throw new Error("Paid tickets are coming soon");if(guests>(e.max_guests||0))throw new Error(`You can bring up to ${e.max_guests||0} guest(s)`);const used=tickets.filter(t=>t.event_id===id&&t.status==="active"&&t.user_id!==S.user.id).reduce((n,t)=>n+1+t.guests,0);if(e.capacity&&used+1+guests>e.capacity)throw new Error(e.capacity-used<=0?"Sorry, this event is sold out":`Only ${e.capacity-used} place(s) left`);let t=tickets.find(x=>x.event_id===id&&x.user_id===S.user.id);if(t)Object.assign(t,{guests,food,food_note:note,status:"active"});else{t={id:uid("t"),event_id:id,user_id:S.user.id,code:"RU-"+Math.random().toString(36).slice(2,8).toUpperCase(),guests,food,food_note:note,status:"active",checked_in_at:null,amount_cents:0,created_at:new Date().toISOString()};tickets.push(t);}rsvps=rsvps.filter(r=>!(r.event_id===id&&r.user_id===S.user.id));rsvps.push({event_id:id,user_id:S.user.id,status:"going"});return t.code;},
    async cancelTicket(id){const t=tickets.find(x=>x.event_id===id&&x.user_id===S.user.id&&!x.checked_in_at);if(t)t.status="cancelled";rsvps=rsvps.filter(r=>!(r.event_id===id&&r.user_id===S.user.id));},
    async listTickets(id){return tickets.filter(t=>t.event_id===id).map(t=>Object.assign({},t,{name:name(t.user_id)}));},
    async checkIn(id,code,undo){const t=tickets.find(x=>x.event_id===id&&x.code===String(code).trim().toUpperCase());if(!t)throw new Error("No ticket with that number for this event");if(t.status!=="active")throw new Error("This ticket was cancelled");const was=t.checked_in_at;t.checked_in_at=undo?null:(t.checked_in_at||new Date().toISOString());return {code:t.code,name:name(t.user_id),guests:t.guests,food:t.food,status:t.status,checked_in_at:t.checked_in_at,already:!!was&&!undo};},
    async liveCanPost(ev){return !!S.user;},
    async livePost(ev,blob,showName){if(livePosts.some(p=>p.user_id===S.user.id&&Date.now()-p.at<15000))throw new Error("Nice one! Wait a few seconds before posting again");livePosts.push({id:uid("lp"),event_id:ev,user_id:S.user.id,url:URL.createObjectURL(blob),at:Date.now(),show:!!showName});},
    async liveFeed(ev){const now=Date.now();livePosts=livePosts.filter(p=>now-p.at<300000);return livePosts.filter(p=>p.event_id===ev).map(p=>({id:p.id,url:p.url,created_at:new Date(p.at).toISOString(),expires_at:new Date(p.at+300000).toISOString(),mine:S.user&&p.user_id===S.user.id,name:name(p.user_id),show:!!p.show}));},
    async liveReactions(ev,since){return liveReacts.filter(r=>r.event_id===ev&&r.created_at>since);},
    async liveReact(ev,e){liveReacts.push({id:uid("r"),event_id:ev,emoji:e,post_id:(liveCfg[ev]||{}).current||null,created_at:new Date().toISOString()});},
    async liveRemove(id){livePosts=livePosts.filter(p=>p.id!==id);},
    async liveConfig(ev){return liveCfg[ev]||{competition:false,top_n:3};},
    async liveConfigSet(ev,comp,n){liveCfg[ev]=Object.assign(liveCfg[ev]||{},{competition:comp,top_n:n===1?1:3});},
    async liveShowing(ev,pid){liveCfg[ev]=Object.assign(liveCfg[ev]||{competition:false,top_n:3},{current:pid});},
    async liveWinners(ev){const c=liveCfg[ev]||{top_n:3};return livePosts.filter(p=>p.event_id===ev).map(p=>({id:p.id,url:p.url,score:liveReacts.filter(r=>r.post_id===p.id).length,name:p.show?name(p.user_id):""})).filter(w=>w.score>0).sort((a,b)=>b.score-a.score).slice(0,c.top_n);},
    async liveEnd(ev){if(liveCfg[ev])liveCfg[ev].competition=false;},
    async ownerStats(){const t=todayStr();const evs=events.filter(e=>e.status==="live");const act=tickets.filter(x=>x.status==="active");return {as_of:new Date().toISOString(),users:Object.keys(people).length,users_7d:Object.keys(people).length,active_7d:1,events_upcoming:evs.filter(e=>e.date>=t).length,events_past:evs.filter(e=>e.date<t).length,events_waiting:events.filter(e=>e.status==="pending").length,tickets:act.length,people:act.reduce((n,x)=>n+1+x.guests,0),checked_in:act.filter(x=>x.checked_in_at).length,connections:conns.length,photos:0,photos_waiting:0,emails_sent:0,emails_waiting:0,events:evs.map(e=>{const tk=act.filter(x=>x.event_id===e.id);return {id:e.id,title:e.title,date:e.date,start:e.start,vis:e.vis,capacity:e.capacity||0,host:name(e.host_id),tickets:tk.length,people:tk.reduce((n,x)=>n+1+x.guests,0),arrived:tk.filter(x=>x.checked_in_at).reduce((n,x)=>n+1+x.guests,0),going:rsvps.filter(r=>r.event_id===e.id&&r.status==="going").length,photos:0};}),recent_users:Object.keys(people).map(k=>({name:people[k].name||"(no name yet)",email:k+"@demo",joined:new Date().toISOString(),role:"member"}))};},
    async myConnectCode(){codes[S.user.id]=codes[S.user.id]||Math.random().toString(16).slice(2,12).toUpperCase();return codes[S.user.id];},
    async connectPreview(code){const u=Object.keys(codes).find(k=>codes[k]===String(code).toUpperCase());if(!u)return null;return {user_id:u,name:name(u),avatar_path:null,hue:120,already:conns.some(c=>(c.a===u&&c.b===S.user.id)||(c.b===u&&c.a===S.user.id))};},
    async connectWith(code,ev,place){const p=await this.connectPreview(code);if(!p)throw new Error("That code has expired. Ask them to open their code again.");if(p.user_id===S.user.id)throw new Error("That's your own code");if(!p.already)conns.push({id:uid("c"),a:S.user.id,b:p.user_id,event_id:ev||null,place:place||"",created_at:new Date().toISOString()});return p.name||"them";},
    async myConnections(){return conns.filter(c=>c.a===S.user.id||c.b===S.user.id).map(c=>{const o=c.a===S.user.id?c.b:c.a;const e=c.event_id?ev(c.event_id):null;const sh=shares[o]||{};return {id:c.id,other:o,name:name(o),avatar_path:null,hue:120,event_id:c.event_id,event_title:e&&e.title,event_date:e&&e.date,place:c.place,created_at:c.created_at,whatsapp:sh.whatsapp||"",instagram:sh.instagram||"",linkedin:sh.linkedin||""};});},
    async removeConnection(cid){conns=conns.filter(c=>c.id!==cid);},
    async myShares(){return shares[S.user.id]||{};},
    async saveShares(v){shares[S.user.id]=v;},
    async myPoints(){if(!S.user)return null;const mine=tickets.filter(t=>t.user_id===S.user.id&&t.status==="active"&&t.checked_in_at);const g=mine.reduce((n,t)=>n+t.guests,0);const hosted={};tickets.filter(t=>t.status==="active"&&t.checked_in_at&&t.user_id!==S.user.id&&(ev(t.event_id)||{}).host_id===S.user.id).forEach(t=>{hosted[t.event_id]=(hosted[t.event_id]||0)+1+t.guests;});const hp=Object.values(hosted).reduce((n,p)=>n+p,0),hpts=Object.values(hosted).reduce((n,p)=>n+Math.min(100,p*3),0);const cn=conns.filter(c=>c.a===S.user.id||c.b===S.user.id).length;return {attended:mine.length,friends:g,hosted_people:hp,connections:cn,attend_pts:mine.length*10,friend_pts:g*5,host_pts:hpts,connect_pts:cn*5,total:mine.length*10+g*5+hpts+cn*5};},
    async amCohost(id){const e=ev(id);return !!(S.user&&e&&(e.cohosts||[]).includes(S.user.id));},
    async listCohosts(id){return (ev(id).cohosts||[]).map(u=>({user_id:u,name:name(u),email:u+"@demo"}));},
    async addCohost(id,email){const u=String(email).split("@")[0];const e=ev(id);e.cohosts=e.cohosts||[];if(!e.cohosts.includes(u))e.cohosts.push(u);if(!access.includes(id+":"+u))access.push(id+":"+u);return name(u)||"them";},
    async removeCohost(id,u){const e=ev(id);e.cohosts=(e.cohosts||[]).filter(x=>x!==u);},
    async eventLink(id,fresh){const e=ev(id);if(fresh||!e.tok)e.tok=Math.random().toString(36).slice(2,12);return e.tok;},
    async openLink(id,tok){const e=ev(id);if(!e||!S.user||e.tok!==tok)return false;if(!access.includes(id+":"+S.user.id))access.push(id+":"+S.user.id);return true;},
    async eventPreview(id,tok){const e=ev(id);if(!e||(e.vis!=="public"&&e.tok!==tok))return null;return {id:e.id,title:e.title,date:e.date,start_time:e.start,venue:e.venue,suburb:e.suburb,cover_path:e.cover_path||"",host_name:e.host_name||""};},
    _demoBecome(uid2,nm){S.user={id:uid2,email:uid2+"@demo"};S.profile={id:uid2,name:nm||"",suburb:"",bio:"",interests:[],role:"member",hue:120,notify_reminders:true};people[uid2]={name:nm||"",hue:120,suburb:""};},
    subscribe(){},unsubscribe(){}
  };
}

/* ===================== data layer: Supabase ===================== */
function supaApi(){
  // The default cross-tab auth lock can get stuck when several RevelUp tabs are open (the page then sits on "Loading RevelUp…").
// This simple per-tab lock avoids that.
const sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,lock:async(name,acquireTimeout,fn)=>await fn()}});
  const base=CFG.supabaseUrl.replace(/\/$/,"");
  // Event photos are private: ask Supabase for links that work for one hour, only for people allowed to see them.
  async function sign(list){const paths=[...new Set(list.map(m=>m.path).filter(Boolean))];if(!paths.length)return list;try{const {data}=await sb.storage.from("media").createSignedUrls(paths,3600);const map={};(data||[]).forEach(x=>{if(x&&x.signedUrl&&x.path)map[x.path]=x.signedUrl;});list.forEach(m=>{m.url=map[m.path]||"";});}catch(e){}return list;}
  const fail=err=>{throw new Error((err&&err.message)||String(err));};
  let HAS_COMMS=true,HAS_TICKETS=true;
  const EV_BASE="*, host:profiles!events_host_id_fkey(name,avatar_path), rsvps(user_id,status,profiles(name,hue,suburb,avatar_path))";
  const evSel=()=>HAS_COMMS?EV_BASE+", community:communities(name)":EV_BASE;
  function normEvent(e){const rs=e.rsvps||[];const map=r=>({user_id:r.user_id,name:(r.profiles&&r.profiles.name)||"",hue:(r.profiles&&r.profiles.hue)||200,suburb:(r.profiles&&r.profiles.suburb)||"",avatar_path:(r.profiles&&r.profiles.avatar_path)||""});const mine=S.user?rs.find(r=>r.user_id===S.user.id):null;
    return {id:e.id,cover_url:imgUrl(e.cover_path||""),host_avatar:(e.host&&e.host.avatar_path)||"",community_id:e.community_id||null,community_name:(e.community&&e.community.name)||"",host_id:e.host_id,host_name:(e.host&&e.host.name)||"",title:e.title,cat:e.cat,custom:e.custom||"",vis:e.vis,date:e.date,start:(e.start_time||"").slice(0,5),end:(e.end_time||"").slice(0,5),venue:e.venue,address:e.address||"",suburb:e.suburb||"",description:e.description||"",price:Number(e.price)||0,link:e.link||"",capacity:e.capacity||0,status:e.status,tickets_on:!!e.tickets_on,max_guests:e.max_guests||0,ask_food:e.ask_food!==false,going:rs.filter(r=>r.status==="going").map(map),interested:rs.filter(r=>r.status==="interested").map(map),my:mine?mine.status:null};}
  const normPost=p=>({id:p.id,event_id:p.event_id,user_id:p.user_id,name:(p.profiles&&p.profiles.name)||"",hue:(p.profiles&&p.profiles.hue)||200,avatar_path:(p.profiles&&p.profiles.avatar_path)||"",text:p.text,created_at:p.created_at});
  const normMedia=m=>({id:m.id,event_id:m.event_id,user_id:m.user_id,name:(m.profiles&&m.profiles.name)||"",path:m.path,url:"",kind:m.kind,caption:m.caption||"",status:m.status,created_at:m.created_at,event_title:(m.events&&m.events.title)||"",event_date:(m.events&&m.events.date)||"",event_cover:imgUrl((m.events&&m.events.cover_path)||"")});
  const toRow=p=>Object.assign(HAS_COMMS?{community_id:p.community_id||null}:{},{title:p.title,cat:p.cat,custom:p.custom||"",vis:p.vis,date:p.date,start_time:p.start,end_time:p.end||null,venue:p.venue,address:p.address||"",suburb:p.suburb||"",description:p.description||"",price:Number(p.price)||0,link:p.link||"",capacity:Number(p.capacity)||0,status:p.status||"live"},HAS_TICKETS?{tickets_on:!!p.tickets_on,max_guests:Number(p.max_guests)||0,ask_food:p.ask_food!==false}:{});
  async function setSession(session){S.user=session?session.user:null;if(S.user){const {data}=await sb.from("profiles").select("*").eq("id",S.user.id).maybeSingle();S.profile=data||{id:S.user.id,name:"",suburb:"",bio:"",interests:[],role:"member",hue:200,notify_reminders:true};}else S.profile=null;}
  return {
    demo:false,
    get hasComms(){return HAS_COMMS;},
    get hasTickets(){return HAS_TICKETS;},
    async init(){
      const [probe,pt]=await Promise.all([sb.from("communities").select("id").limit(1),sb.from("tickets").select("id").limit(1)]);if(probe.error&&/communities|PGRST205|42P01|schema cache/i.test((probe.error.code||"")+" "+(probe.error.message||"")))HAS_COMMS=false;
      if(pt.error&&(pt.error.code==="PGRST205"||pt.error.code==="42P01"||/schema cache/i.test(pt.error.message||"")))HAS_TICKETS=false; // only "the table doesn't exist yet", not "signed out"
      const {data}=await sb.auth.getSession();await setSession(data.session);
      sb.auth.onAuthStateChange((evt,session)=>{
        if(evt!=="SIGNED_IN"&&evt!=="SIGNED_OUT"&&evt!=="USER_UPDATED")return;
        const uid=session&&session.user?session.user.id:null;
        if(evt==="SIGNED_IN"&&S.user&&S.user.id===uid)return; // already signed in as this person
        // run outside Supabase's auth callback: calling Supabase inside it can freeze the page
        setTimeout(()=>{setSession(session).then(()=>{if(/access_token=|type=magiclink|type=signup|error=/.test(location.hash))location.hash="#events";else render();});},0);
      });
    },
    async signIn(email){const {error}=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}});if(error)fail(error);return "sent";},
    async verifyCode(email,token){const {error}=await sb.auth.verifyOtp({email,token:token.trim(),type:"email"});if(error)fail(error);},
    async signOut(){await sb.auth.signOut();S.user=null;S.profile=null;},
    async myCommunities(){if(!S.user||!HAS_COMMS)return [];const {data,error}=await sb.from("community_members").select("role, communities(id,name,description,invite_code)").eq("user_id",S.user.id);if(error)fail(error);return (data||[]).filter(r=>r.communities).map(r=>Object.assign({role:r.role},r.communities)).sort((a,b)=>a.name.localeCompare(b.name));},
    async joinCommunity(code){const {data,error}=await sb.rpc("join_community",{p_code:code});if(error)fail(error);return data;},
    async createCommunity(name,description){const {data,error}=await sb.rpc("create_community",{p_name:name,p_description:description||""});if(error)fail(error);return data;},
    async newInviteCode(id){const {data,error}=await sb.rpc("new_invite_code",{p_community:id});if(error)fail(error);return data;},
    async communityMembers(id){const {data,error}=await sb.from("community_members").select("user_id,role,profiles(name,hue,suburb,avatar_path)").eq("community_id",id);if(error)fail(error);return (data||[]).map(r=>({user_id:r.user_id,role:r.role,avatar_path:(r.profiles&&r.profiles.avatar_path)||"",name:(r.profiles&&r.profiles.name)||"",hue:(r.profiles&&r.profiles.hue)||200,suburb:(r.profiles&&r.profiles.suburb)||""}));},
    async setCommunityHost(id,email){const {data,error}=await sb.rpc("set_community_host",{p_community:id,p_email:email});if(error)fail(error);return data;},
    async leaveCommunity(id){const {error}=await sb.from("community_members").delete().match({community_id:id,user_id:S.user.id});if(error)fail(error);},
    async saveProfile(p){const {error}=await sb.from("profiles").update(p).eq("id",S.user.id);if(error)fail(error);S.profile=Object.assign({},S.profile,p);},
    async uploadImage(file,kind){const path=`${S.user.id}/${kind}-${Date.now()}.${file.type==="image/png"?"png":file.type==="image/gif"?"gif":file.type==="image/webp"?"webp":"jpg"}`;const up=await sb.storage.from("images").upload(path,file,{contentType:file.type||"image/jpeg",upsert:false});if(up.error)fail(up.error);return path;},
    async setEventCover(id,path){const {error}=await sb.from("events").update({cover_path:path}).eq("id",id);if(error)fail(error);},
    async listEvents(o){o=o||{};const t=todayStr();let q=sb.from("events").select(evSel());q=o.past?q.lt("date",t).order("date",{ascending:false}):q.gte("date",t).order("date",{ascending:true});q=q.order("start_time",{ascending:true});const {data,error}=await q;if(error)fail(error);return (data||[]).map(normEvent).filter(e=>e.status!=="removed");},
    async getEvent(id){
      const [a,b,c,d]=await Promise.all([sb.from("events").select(evSel()).eq("id",id).maybeSingle(),sb.from("posts").select("*, profiles(name,hue,avatar_path)").eq("event_id",id).order("created_at",{ascending:false}),sb.from("runsheet").select("*").eq("event_id",id),sb.from("media").select("*, profiles(name), events(title,date)").eq("event_id",id).order("created_at",{ascending:false})]);
      if(a.error)fail(a.error);if(!a.data)return null;
      return {ev:normEvent(a.data),posts:(b.data||[]).map(normPost),runsheet:(c.data||[]).map(r=>({id:r.id,t:String(r.t).slice(0,5),what:r.what,who:r.who||""})),media:await sign((d.data||[]).map(normMedia))};
    },
    async getPlan(id){if(!S.user)return defaultPlan();const {data,error}=await sb.from("plans").select("*").eq("event_id",id).eq("user_id",S.user.id).maybeSingle();if(error)fail(error);return data?{travel_from:data.travel_from||"",mode:data.mode||"drive",minutes:data.minutes||0,tasks:data.tasks||[]}:defaultPlan();},
    async savePlan(id,p){const {error}=await sb.from("plans").upsert({event_id:id,user_id:S.user.id,travel_from:p.travel_from||"",mode:p.mode||"drive",minutes:Number(p.minutes)||0,tasks:p.tasks||[],updated_at:new Date().toISOString()},{onConflict:"event_id,user_id"});if(error)fail(error);},
    async myPlans(){if(!S.user)return {};const {data}=await sb.from("plans").select("*").eq("user_id",S.user.id);const m={};(data||[]).forEach(p=>{m[p.event_id]={travel_from:p.travel_from||"",mode:p.mode||"drive",minutes:p.minutes||0,tasks:p.tasks||[]};});return m;},
    async setRsvp(id,status){if(!status){const {error}=await sb.from("rsvps").delete().match({event_id:id,user_id:S.user.id});if(error)fail(error);}else{const {error}=await sb.from("rsvps").upsert({event_id:id,user_id:S.user.id,status},{onConflict:"event_id,user_id"});if(error)fail(error);}},
    async addPost(id,text){const {error}=await sb.from("posts").insert({event_id:id,user_id:S.user.id,text});if(error)fail(error);},
    async deletePost(id){const {error}=await sb.from("posts").delete().eq("id",id);if(error)fail(error);},
    async createEvent(p){const {data,error}=await sb.from("events").insert(Object.assign({host_id:S.user.id},toRow(p))).select("id").single();if(error)fail(error);return data.id;},
    async updateEvent(id,p){const row=toRow(p);delete row.status;const {error}=await sb.from("events").update(row).eq("id",id);if(error)fail(error);},
    async setEventStatus(id,status){const {error}=await sb.from("events").update({status}).eq("id",id);if(error)fail(error);},
    async addRun(id,r){const {error}=await sb.from("runsheet").insert({event_id:id,t:r.t,what:r.what,who:r.who||""});if(error)fail(error);},
    async deleteRun(id){const {error}=await sb.from("runsheet").delete().eq("id",id);if(error)fail(error);},
    async updateRun(id,r){const {error}=await sb.from("runsheet").update({t:r.t,what:r.what,who:r.who||""}).eq("id",id);if(error)fail(error);},
    async uploadMedia(id,file,caption){const kind=file.type.indexOf("video/")===0?"video":"image";const safe=(file.name||"file").replace(/[^a-zA-Z0-9._-]/g,"_").slice(-60);const path=`${S.user.id}/${id}/${Date.now()}-${safe}`;const up=await sb.storage.from("media").upload(path,file,{contentType:file.type||undefined,upsert:false});if(up.error)fail(up.error);const {error}=await sb.from("media").insert({event_id:id,user_id:S.user.id,path,kind,caption:caption||"",status:"pending"});if(error)fail(error);},
    async setMediaStatus(id,status){const {error}=await sb.from("media").update({status}).eq("id",id);if(error)fail(error);},
    async listMedia(){const {data,error}=await sb.from("media").select("*, profiles(name), events(title,date,cover_path)").eq("status","live").order("created_at",{ascending:false}).limit(300);if(error)fail(error);return sign((data||[]).map(normMedia));},
    async adminQueue(){const [m,e,r]=await Promise.all([sb.from("media").select("*, profiles(name), events(title,date)").eq("status","pending").order("created_at"),sb.from("events").select(evSel()).eq("status","pending").order("created_at"),sb.from("reports").select("*").eq("status","open").order("created_at")]);const reps=r.data||[];const mids=reps.filter(x=>x.kind==="media").map(x=>x.target_id);if(mids.length){const rm=await sb.from("media").select("*, profiles(name), events(title,date)").in("id",mids);const signed=await sign((rm.data||[]).map(normMedia));reps.forEach(x=>{x.media=signed.find(y=>y.id===x.target_id)||null;});}return {media:await sign((m.data||[]).map(normMedia)),events:(e.data||[]).map(normEvent),reports:reps};},
    async report(kind,target_id,reason,note){const {error}=await sb.from("reports").insert({kind,target_id,user_id:S.user?S.user.id:null,reason,note:note||""});if(error)fail(error);},
    async closeReport(id){const {error}=await sb.from("reports").update({status:"closed"}).eq("id",id);if(error)fail(error);},
    async setRole(email,r){const {data,error}=await sb.rpc("set_role_by_email",{p_email:email,p_role:r});if(error)fail(error);return data;},
    async myTicket(id){if(!S.user||!HAS_TICKETS)return null;const {data}=await sb.from("tickets").select("*").eq("event_id",id).eq("user_id",S.user.id).eq("status","active").maybeSingle();return data||null;},
    async myTickets(){if(!S.user||!HAS_TICKETS)return [];const {data}=await sb.from("tickets").select("*, events(id,title,date,start_time,venue)").eq("user_id",S.user.id).eq("status","active");return (data||[]).filter(t=>t.events);},
    async ticketStats(id){if(!S.user||!HAS_TICKETS)return null;const {data,error}=await sb.rpc("ticket_stats",{ev:id});if(error)return null;return (data&&data[0])||null;},
    async getTicket(id,guests,food,note){const {data,error}=await sb.rpc("get_ticket",{ev:id,n_guests:guests,food_list:food,note:note||""});if(error)fail(error);
      return data;},
    async cancelTicket(id){const {error}=await sb.rpc("cancel_ticket",{ev:id});if(error)fail(error);},
    async listTickets(id){const {data,error}=await sb.from("tickets").select("*, profiles(name)").eq("event_id",id).order("created_at");if(error)fail(error);return (data||[]).map(t=>Object.assign(t,{name:(t.profiles&&t.profiles.name)||""}));},
    async checkIn(id,code,undo){const {data,error}=await sb.rpc("check_in",{ev:id,ticket_code:code,undo:!!undo});if(error)fail(error);return data&&data[0];},
    async liveCanPost(ev){if(!S.user)return false;const {data,error}=await sb.rpc("live_can_post",{ev});return !error&&!!data;},
    async livePost(ev,blob,showName){const path=`${S.user.id}/${ev}-${Date.now()}.jpg`;const up=await sb.storage.from("live").upload(path,blob,{contentType:"image/jpeg",upsert:false});if(up.error)fail(up.error);const {error}=await sb.rpc("live_post",{ev,file_path:path,show_name:!!showName});if(error)fail(error);},
    async liveFeed(ev){const {data,error}=await sb.from("live_posts").select("id,path,created_at,expires_at,user_id,show_name,profiles(name)").eq("event_id",ev).order("created_at");if(error)fail(error);const list=data||[];const need=list.filter(p=>!LIVE_URLS[p.id]);if(need.length){const r=await sb.storage.from("live").createSignedUrls(need.map(p=>p.path),600);(r.data||[]).forEach((x,i)=>{if(x.signedUrl)LIVE_URLS[need[i].id]=x.signedUrl;});}return list.map(p=>({id:p.id,url:LIVE_URLS[p.id]||"",created_at:p.created_at,expires_at:p.expires_at,mine:S.user&&p.user_id===S.user.id,name:(p.profiles&&p.profiles.name)||"",show:!!p.show_name})).filter(p=>p.url);},
    async liveReactions(ev,since){const {data}=await sb.from("live_reactions").select("id,emoji,created_at").eq("event_id",ev).gt("created_at",since).order("created_at");return data||[];},
    async liveReact(ev,e){const {error}=await sb.rpc("live_react",{ev,e});if(error)fail(error);},
    async liveRemove(id){const {error}=await sb.rpc("live_remove",{pid:id});if(error)fail(error);},
    async liveConfig(ev){const {data,error}=await sb.rpc("live_config_get",{ev});if(error||!data)return {competition:false,top_n:3};return data;},
    async liveConfigSet(ev,comp,n){const {error}=await sb.rpc("live_config_set",{ev,comp,n});if(error)fail(error);},
    async liveShowing(ev,pid){await sb.rpc("live_showing",{ev,pid});},
    async liveWinners(ev){const {data,error}=await sb.rpc("live_winners",{ev});if(error)fail(error);const list=(data||[]).filter(w=>Number(w.score)>0);if(list.length){const r=await sb.storage.from("live").createSignedUrls(list.map(w=>w.path),600);(r.data||[]).forEach((x,i)=>{list[i].url=x.signedUrl||"";});}return list.map(w=>({id:w.id,url:w.url||"",score:Number(w.score),name:w.name||""}));},
    async liveEnd(ev){const {error}=await sb.rpc("live_end",{ev});if(error)fail(error);},
    async ownerStats(){const {data,error}=await sb.rpc("owner_stats");if(error)fail(error);return data;},
    async myConnectCode(){const {data,error}=await sb.rpc("my_connect_code");if(error)fail(error);return data;},
    async connectPreview(code){const {data,error}=await sb.rpc("connect_preview",{cd:code});if(error)return null;return (data&&data[0])||null;},
    async connectWith(code,ev,place){const {data,error}=await sb.rpc("connect_with",{cd:code,ev:ev||null,where_text:place||""});if(error)fail(error);return data;},
    async myConnections(){if(!S.user)return [];const {data,error}=await sb.rpc("my_connections");if(error)return [];return data||[];},
    async removeConnection(cid){const {error}=await sb.rpc("remove_connection",{cid});if(error)fail(error);},
    async myShares(){if(!S.user)return {};const {data}=await sb.from("contact_shares").select("whatsapp,instagram,linkedin").eq("user_id",S.user.id).maybeSingle();return data||{};},
    async saveShares(v){const {error}=await sb.from("contact_shares").upsert(Object.assign({user_id:S.user.id,updated_at:new Date().toISOString()},v));if(error)fail(error);},
    async myPoints(){if(!S.user||!HAS_TICKETS)return null;const {data,error}=await sb.rpc("my_points");if(error)return null;return (data&&data[0])||null;},
    async amCohost(id){if(!S.user||!HAS_TICKETS)return false;const {data}=await sb.from("event_cohosts").select("user_id").eq("event_id",id).eq("user_id",S.user.id).maybeSingle();return !!data;},
    async listCohosts(id){const {data,error}=await sb.rpc("list_cohosts",{ev:id});if(error)return [];return data||[];},
    async addCohost(id,email){const {data,error}=await sb.rpc("add_cohost",{ev:id,cohost_email:email});if(error)fail(error);return data;},
    async removeCohost(id,uid2){const {error}=await sb.rpc("remove_cohost",{ev:id,cohost:uid2});if(error)fail(error);},
    async eventLink(id,fresh){const {data,error}=await sb.rpc("event_link",{ev:id,fresh:!!fresh});if(error)fail(error);return data;},
    async openLink(id,tok){const {data,error}=await sb.rpc("open_event_link",{ev:id,tok});if(error)fail(error);return !!data;},
    async eventPreview(id,tok){const {data,error}=await sb.rpc("event_preview",{ev:id,tok});if(error)return null;return (data&&data[0])||null;},
    subscribe(id,cb){this.unsubscribe();try{S.sub=sb.channel("ev-"+id).on("postgres_changes",{event:"*",schema:"public",table:"rsvps",filter:"event_id=eq."+id},cb).on("postgres_changes",{event:"*",schema:"public",table:"posts",filter:"event_id=eq."+id},cb).subscribe();}catch(e){}},
    unsubscribe(){if(S.sub){try{sb.removeChannel(S.sub);}catch(e){}S.sub=null;}}
  };
}
const api=DEMO?demoApi():supaApi();

/* ===================== pieces ===================== */
function visLabel(e){if(e.vis==="link")return "Invite only";if(e.vis!=="private")return "";return e.community_name?`${e.community_name} members only`:"Signed-in people only";}
function eventCard(e,plan){
  const d=parseDate(e.date),lb=leaveBy(e,plan);
  const rsvpBtns=signedIn()?`<button class="btn small ${e.my==="going"?"accent":"primary"}" aria-pressed="${e.my==="going"}" data-act="rsvp" data-id="${e.id}" data-status="going">${e.my==="going"?"Going":"I'm going"}</button><button class="btn small" aria-pressed="${e.my==="interested"}" data-act="rsvp" data-id="${e.id}" data-status="interested">Interested</button>`:`<a class="btn small primary" href="#signin">Sign in to RSVP</a>`;
  return `<article class="card">
    <a class="poster${e.cover_url?" has-cover":""}" href="#event-${e.id}" style="${evHues(e)}">${e.cover_url?`<img src="${esc(e.cover_url)}" alt="" loading="lazy">`:""}<span class="tag">${esc(catName(e))}</span>${e.community_name?`<span class="tag comm" style="top:40px">${esc(e.community_name)}${e.vis==="private"?" · members":""}</span>`:e.vis==="link"?`<span class="tag comm" style="top:40px">Invite only</span>`:""}<span class="datebadge"><b>${d.getDate()}</b><small>${MONS[d.getMonth()]}</small></span>${e.status==="pending"?'<span class="tag right" style="top:58px">Awaiting approval</span>':""}<span class="ptitle">${esc(e.title)}</span></a>
    <div class="body">
      <div class="meta"><span>${fmtDate(e.date)}</span><span>${fmtTime(e.start)}${e.end?" to "+fmtTime(e.end):""}</span></div>
      <div class="meta"><span>${icon("pin")}${esc(e.venue)}${e.suburb?", "+esc(e.suburb):""}</span></div>
      <div class="meta"><span class="pricepill">${e.price?money(e.price):"Free"}</span><span>${num(e.going.length)} going</span>${e.capacity?`<span>${num(e.capacity)} places</span>`:""}${lb?`<span class="badge ok">Leave by ${fmtTime(lb)}</span>`:""}</div>
      <div class="row end">${rsvpBtns}${canManage(e)?`<a class="btn small" href="#manage-${e.id}">Manage</a>`:""}</div>
    </div></article>`;
}
function miniEvent(e){const d=parseDate(e.date);return `<a class="mini" href="#event-${e.id}"><span class="mposter" style="${evHues(e)}">${e.cover_url?`<img src="${esc(e.cover_url)}" alt="" loading="lazy">`:""}<span class="datebadge"><b>${d.getDate()}</b><small>${MONS[d.getMonth()]}</small></span></span><strong>${esc(e.title)}</strong><small>${fmtTime(e.start)} · ${esc(e.venue)}</small></a>`;}
function mediaCard(m){
  const inner=m.url&&m.kind==="image"?`<img src="${esc(m.url)}" alt="${esc(m.caption)}" loading="lazy">`:m.url&&m.kind==="video"?`<video src="${esc(m.url)}" preload="metadata" muted playsinline></video><span class="play"></span>`:`<span class="play"></span>`;
  return `<article class="card"><button class="poster" style="${hues((m.name||"a").length*37%360)}" data-act="view-media" data-id="${m.id}" aria-label="Open">${inner}<span class="tag">${m.kind==="video"?"Clip":"Photo"}</span>${m.status==="pending"?'<span class="tag right">In review</span>':""}</button><div class="body"><strong>${esc(m.caption||m.event_title||"")}</strong><div class="meta"><span>${esc(m.name||"Someone")}</span>${m.event_title?`<a href="#event-${m.event_id}">${esc(m.event_title)}</a>`:""}</div></div></article>`;
}
function timeline(e,rows,editable){
  if(!rows.length)return `<p class="muted small">Nothing on the run sheet yet.</p>`;
  return `<div class="timeline">${runSorted(e,rows).map(r=>`<div class="tl"><span class="t">${fmtTime(r.t)}</span><span class="w">${esc(r.what)}${r.who?`<small>${esc(r.who)}</small>`:""}</span>${editable?`<span class="row"><button class="btn small ghost" data-act="run-edit" data-id="${r.id}" data-t="${esc(String(r.t||"").slice(0,5))}" data-what="${esc(r.what)}" data-who="${esc(r.who||"")}">Edit</button><button class="btn small ghost" data-act="run-del" data-id="${r.id}" aria-label="Remove">${icon("x")}</button></span>`:"<span></span>"}</div>`).join("")}</div>`;
}
function personRow(u,extra){return `<div class="row between"><span class="who">${avatar(u,"tiny")}<span><strong>${esc(u.name||"Someone")}</strong>${u.suburb?`<small>${esc(u.suburb)}</small>`:""}</span></span>${extra||""}</div>`;}
function setupCard(){
  return `<form class="card setup" id="profileForm" novalidate style="margin-bottom:22px"><div class="body"><h2>Welcome to RevelUp</h2><p class="muted">Add your name so people know who's going. You can change it any time in Menu.</p>
    <div class="form"><label class="f">Your name<input name="name" required maxlength="50" autocomplete="name" value="${esc(myName())}"></label><label class="f">Home suburb (optional)<select name="suburb">${opts(SUBURBS.filter(s=>s!=="Online"),S.profile.suburb,"Choose a suburb")}</select></label></div>
    <div class="row"><button class="btn primary" type="submit">Save</button></div></div></form>`;
}
function travelPanel(e,plan,mine){
  const lb=leaveBy(e,plan),arrive=fromMins(mins(e.start)-15),ml=mapsLink(e,plan.travel_from);
  return `<form class="panel" id="travelForm" data-id="${e.id}" novalidate><h3>${icon("map")} Getting there</h3><div class="form">
    <label class="f">Leaving from<select name="travel_from">${opts(SUBURBS.filter(s=>s!=="Online"),plan.travel_from,"Choose a suburb")}</select></label>
    <label class="f">How<select name="mode">${optsKV(Object.keys(MODES).map(k=>[k,MODES[k]]),plan.mode||"drive")}</select></label>
    <label class="f">Travel time in minutes<input name="minutes" type="number" min="0" max="600" inputmode="numeric" value="${plan.minutes||""}" placeholder="Check your maps app"></label></div>
    <div class="tiles">${lb?`<div class="tile"><small>Leave home by</small><b>${fmtTime(lb)}</b></div><div class="tile"><small>Arrive by</small><b>${fmtTime(arrive)}</b></div>`:`<div class="tile"><small>Leave home by</small><b>–</b><span class="muted small">Add your travel time</span></div>`}<div class="tile"><small>Event runs</small><b>${durationText(e.start,e.end)||"–"}</b></div></div>
    <p class="muted small">Includes a 15 minute buffer. ${S.profile&&S.profile.notify_reminders?"You'll get an email the day before with this time.":"Turn on reminders in Menu to get this by email the day before."}</p>
    <div class="row"><button class="btn primary small" type="submit">Save</button>${ml?`<a class="btn small" href="${ml}" target="_blank" rel="noopener">Directions in Google Maps</a>`:""}</div></form>`;
}
function tasksPanel(e,plan){
  const tasks=plan.tasks||[];
  return `<section class="panel"><h3>My checklist</h3>${tasks.length?`<div>${tasks.map((t,i)=>`<label class="task ${t.done?"done":""}"><input type="checkbox" ${t.done?"checked":""} data-act="task-toggle" data-id="${e.id}" data-i="${i}"><span>${esc(t.t)}</span><button type="button" class="btn small ghost" data-act="task-del" data-id="${e.id}" data-i="${i}" aria-label="Remove">${icon("x")}</button></label>`).join("")}</div>`:`<p class="muted small">Tickets, a plate to share, a jacket for later.</p>`}
    <form id="taskForm" data-id="${e.id}" class="row" novalidate><label class="f" style="flex:1;min-width:180px"><input name="t" maxlength="120" placeholder="Add something to bring or do" aria-label="New checklist item"></label><button class="btn small" type="submit">Add</button></form></section>`;
}
function commField(e){
  // organisers' events are their own: no community box (an event already in a community keeps it)
  if(isOrganiser())return `<input type="hidden" name="community_id" value="${esc(e.community_id||"")}">`;
  const list=isAdmin()?S.comms:hostComms();
  if(!api.hasComms||(!list.length&&!e.community_id))return "";
  const pairs=list.map(c=>[c.id,c.name]);if(e.community_id&&!pairs.some(p=>p[0]===e.community_id))pairs.push([e.community_id,e.community_name||"Current community"]);
  return `<label class="f">Community<select name="community_id">${optsKV(pairs,e.community_id||"",isOrganiser()?"None, my own event":null)}</select></label>`;
}
function eventForm(e,isNew){
  if(!e){const cid=S.filter||(isOrganiser()?"":(hostComms()[0]||{}).id||"");e={community_id:cid,title:"",cat:"",custom:"",vis:cid?"private":api.hasTickets?"link":"public",date:"",start:"",end:"",venue:"",address:"",suburb:"",description:"",price:0,link:"",capacity:0,tickets_on:!!api.hasTickets,max_guests:0,ask_food:true};}
  return `<div class="form">
    <label class="f wide">Event name<input name="title" required maxlength="80" value="${esc(e.title)}" placeholder="e.g. Rooftop Social: December Edition"></label>
    <label class="f">Type<select name="cat" required>${optsKV(CATS.map(c=>[c.id,c.name]),e.cat,isNew?"Choose a type":null)}</select></label>
    <label class="f">If "Other", name it<input name="custom" maxlength="40" value="${esc(e.custom)}" placeholder="e.g. Car meet, chess night"></label>
    ${commField(e)}
    <label class="f">Who can see it<select name="vis">${optsKV([["public","Everyone (listed for all)"]].concat(api.hasTickets||e.vis==="link"?[["link","Only people with the invite link"]]:[],(e.community_id||!isOrganiser()?[["private","Members of the community only"]]:[])),e.vis)}</select></label>
    <label class="f">Date<input name="date" type="date" required value="${esc(e.date)}" ${isNew?`min="${todayStr()}"`:""}></label>
    <label class="f">Starts<input name="start" type="time" required value="${esc(e.start)}"></label>
    <label class="f">Ends<input name="end" type="time" value="${esc(e.end)}"></label>
    <label class="f">Venue<input name="venue" required maxlength="60" value="${esc(e.venue)}" placeholder="Hall, rooftop, park, or Online"></label>
    <label class="f">Street address<input name="address" maxlength="80" value="${esc(e.address)}" placeholder="For directions"></label>
    <label class="f">Suburb<select name="suburb">${opts(SUBURBS,e.suburb,"Choose")}</select></label>
    <label class="f">Price per person (0 for free)<input name="price" type="number" min="0" step="1" inputmode="numeric" value="${e.price||0}"></label>
    <label class="f">Places, counting guests (0 for no limit)<input name="capacity" type="number" min="0" inputmode="numeric" value="${e.capacity||0}"></label>
    ${api.hasTickets?`<div class="f wide tixset"><b>Tickets</b><label class="check"><input type="checkbox" name="tickets_on"${e.tickets_on?" checked":""}><span>Use tickets: each person gets a ticket with a QR code to show at the door. Free for now; paid tickets are coming.</span></label><label class="f">Guests each person can bring<select name="max_guests">${optsKV([["0","None, just themselves"],["1","1 guest (+1)"],["2","2 guests"],["3","3 guests"]],String(e.max_guests||0))}</select></label><label class="check"><input type="checkbox" name="ask_food"${e.ask_food!==false?" checked":""}><span>Ask about food needs (halal, vegetarian, allergies)</span></label></div>`:""}
    <label class="f wide">Outside tickets or website link (optional)<input name="link" type="url" maxlength="200" value="${esc(e.link)}" placeholder="https://"></label>
    <label class="f wide">Flyer, banner or photo (optional)<input name="cover" type="file" accept="image/*"><small class="muted">Shown at the top of the event. ${e&&e.cover_url?"Choose a new one to replace the current flyer.":"A poster or photo works best."}</small></label>${e&&e.cover_url?`<label class="check"><input type="checkbox" name="nocover"><span>Remove the current flyer</span></label>`:""}<label class="f wide">Description<textarea name="description" maxlength="800" placeholder="What happens, who it's for, what to bring.">${esc(e.description)}</textarea></label></div>`;
}
function readEventForm(f){const d=n=>{const el=f.elements[n];return el?String(el.value||"").trim():"";};return {community_id:d("community_id")||null,title:d("title"),cat:d("cat")||"other",custom:d("custom"),vis:d("vis")||"public",date:d("date"),start:d("start"),end:d("end"),venue:d("venue"),address:d("address"),suburb:d("suburb"),description:d("description"),price:Number(d("price"))||0,link:d("link"),capacity:Number(d("capacity"))||0,tickets_on:!!(f.elements.tickets_on&&f.elements.tickets_on.checked),max_guests:Number(d("max_guests"))||0,ask_food:f.elements.ask_food?f.elements.ask_food.checked:true};}

/* ===================== views ===================== */
async function vEvents(){
  S.events=await api.listEvents();S.plans=signedIn()?await api.myPlans():{};
  let h="";
  const pend=PENDING.get();if(signedIn()&&pend)h+=`<section class="notice">You have an invite code waiting: <strong>${esc(pend)}</strong>. <a href="#join-${esc(pend)}">Join now</a></section>`;
  if(signedIn()&&!myName())h+=setupCard();
  const mine=S.events.filter(e=>e.my==="going"||isHost(e));
  if(mine.length){const e=mine[0],lb=leaveBy(e,S.plans[e.id]);h+=`<section class="card next" style="margin-bottom:22px"><div class="body"><small>Your next event · ${countdown(e.date)}</small><h3>${esc(e.title)}</h3><p>${fmtDate(e.date)} · ${fmtTime(e.start)} · ${esc(e.venue)}</p><p>${lb?`Leave home by <strong>${fmtTime(lb)}</strong>`:"Add your travel time to get a leave-home reminder"}</p><div class="row" style="margin-top:6px"><a class="btn small" href="#event-${e.id}">Open</a></div></div></section>`;}
  if(S.filter&&!S.comms.some(c=>c.id===S.filter))S.filter="";
  const list=S.events.filter(e=>(e.status==="live"||canManage(e))); // no community filter on the events page
  h+=`<div class="head"><div class="row between"><h2>Upcoming events</h2>${canCreate()?`<a class="btn primary small" href="#create">${icon("plus")}Create</a>`:""}</div><p>Events in ${esc(CFG.city||"Sydney")} and your communities. Tap "I'm going" and the event lands in My plan with a trip planner.</p></div>`;
  if(false)h+=`<div class="chips"><button class="chip" aria-pressed="${!S.filter}" data-act="filter" data-id="">All events</button>${S.comms.map(c=>`<button class="chip" aria-pressed="${S.filter===c.id}" data-act="filter" data-id="${c.id}">${esc(c.name)}</button>`).join("")}<a class="chip" href="#communities" style="text-decoration:none;color:inherit">${S.comms.length?"+ Join another":"+ Join a community"}</a></div>`;
  h+=list.length?`<div class="grid">${list.map(e=>eventCard(e,S.plans[e.id])).join("")}</div>`:`<div class="empty">No upcoming events yet.${canCreate()?` <a href="#create">Create the first one</a>.`:signedIn()&&!S.comms.length?` Got an invite code from your community? <a href="#communities">Join it here</a>.`:""}</div>`;
  h+=`<p class="small" style="margin-top:18px"><a href="#past">Past events and photos</a></p>`;
  return h;
}
async function vPast(){
  const list=await api.listEvents({past:true});
  return `<p class="back"><a href="#events">Upcoming events</a></p><div class="head"><h2>Past events</h2><p>Open one to see the photos and clips, or add your own.</p></div>${list.length?`<div class="grid">${list.map(e=>eventCard(e)).join("")}</div>`:`<div class="empty">Nothing yet.</div>`}`;
}
async function vEvent(id){
  const dt=await api.getEvent(id);if(!dt)return `<div class="empty">That event is not available. <a href="#events">Back to events</a></div>`;
  S.detail=dt;const e=dt.ev;
  if(e.status==="pending"&&!canManage(e))return `<div class="empty">This event is waiting for approval.</div>`;
  const plan=S.plan=signedIn()?await api.getPlan(id):defaultPlan();
  api.subscribe(id,()=>{if(route()==="event-"+id)render();});
  const d=parseDate(e.date),past=daysUntil(e.date)<0,going=e.my==="going",inter=e.my==="interested";
  const live=dt.media.filter(m=>m.status==="live");S.albumIds=live.map(m=>m.id);const minePending=dt.media.filter(m=>m.status==="pending"&&signedIn()&&m.user_id===S.user.id);
  const tk=e.tickets_on&&api.hasTickets;let mine=null,stats=null;
  if(tk&&signedIn()){const r2=await Promise.all([api.myTicket(id),api.ticketStats(id),canManage(e)?false:api.amCohost(id)]);mine=r2[0];stats=r2[1];e.cohost=r2[2];}S.myTicket=mine;
  const left=stats&&stats.capacity?Math.max(0,stats.capacity-stats.taken):null;
  if(e.vis==="link"&&canManage(e)&&api.hasTickets){try{S.invite={id:e.id,tok:await api.eventLink(e.id)};}catch(x){S.invite=null;}}
  const ticketRow=!signedIn()?`<a class="btn primary" href="#signin">Sign in to get a ticket</a>`:mine?`<a class="btn accent" href="#ticket-${e.id}">Your ticket</a><button class="btn" data-act="ticket-dlg" data-id="${e.id}">Change</button>`:e.price>0?`<button class="btn" disabled>Paid tickets coming soon</button>`:left===0?`<button class="btn" disabled>Sold out</button>`:`<button class="btn primary" data-act="ticket-dlg" data-id="${e.id}">Get free ticket</button>`;
  let metHere="";
  if(signedIn()&&(mine||e.my==="going"||canManage(e))&&hasStarted(e)){const cs=(await api.myConnections()).filter(c=>c.event_id===e.id);
    metHere=`<section class="panel"><div class="row between"><h3>People you met here${cs.length?` (${cs.length})`:""}</h3></div>${cs.length?cs.map(connRow).join(""):`<p class="muted small">Met someone? Scan each other's codes to stay connected (+5 points each).</p>`}<div class="row"><button class="btn small primary" data-act="my-code">Show my code</button><a class="btn small" href="#scan">Scan to connect</a></div></section>`;}
  S.metHere=metHere;
  let liveWall="";
  if(signedIn()&&!past&&e.date===todayStr()&&(mine||canManage(e)||e.cohost)){liveWall=`<section class="panel lw-panel"><h3>📸 Live Wall</h3><p class="muted small">Funny photos on the big screen. Each one disappears after 5 minutes.</p><div class="row"><a class="btn primary small" href="#post-${e.id}">Post a funny photo</a>${canManage(e)||e.cohost?`<a class="btn small" href="#live-${e.id}">Open the screen</a>`:""}</div></section>`;}
  if(signedIn()&&!past&&e.date!==todayStr()&&(canManage(e)||e.cohost)){liveWall=`<section class="panel lw-panel"><h3>📸 Live Wall</h3><p class="muted small">On the day, open the screen on a laptop connected to a projector. Guests scan its QR code and post funny photos; each disappears after 5 minutes. You can test it now.</p><div class="row"><a class="btn small" href="#live-${e.id}">Open the screen</a><a class="btn small ghost" href="#post-${e.id}">Test posting</a></div></section>`;}
  const rsvpRow=signedIn()?`<button class="btn ${going?"accent":"primary"}" aria-pressed="${going}" data-act="rsvp" data-id="${e.id}" data-status="going">${going?"You're going":"I'm going"}</button><button class="btn" aria-pressed="${inter}" data-act="rsvp" data-id="${e.id}" data-status="interested">Interested</button>${e.my?`<button class="btn ghost" data-act="rsvp" data-id="${e.id}" data-status="">Can't make it</button>`:""}`:`<a class="btn primary" href="#signin">Sign in to RSVP</a>`;
  let h=`<p class="back"><a href="#events">Events</a>${signedIn()?` · <a href="#plan">My plan</a>`:""}</p>
  ${e.cover_url?`<figure class="flyer"><img src="${esc(e.cover_url)}" alt="Flyer for ${esc(e.title)}"></figure>`:""}
  <section class="hero-ev" style="${evHues(e)}"><span class="datebadge big"><b>${d.getDate()}</b><small>${MONS[d.getMonth()]}</small></span><div><small>${esc(catName(e))}${visLabel(e)?" · "+esc(visLabel(e)):""}${e.status==="pending"?" · awaiting approval":""}</small><h2>${esc(e.title)}</h2><p>${fmtDate(e.date)} · ${fmtTime(e.start)}${e.end?" to "+fmtTime(e.end):""} · ${esc(e.venue)}${e.suburb?", "+esc(e.suburb):""}</p><p class="count">${countdown(e.date)}</p></div></section>
  <div class="row" style="margin-bottom:16px">${past?"":tk?ticketRow:rsvpRow}${!past&&(going||mine)?`<button class="btn" data-act="cal" data-id="${e.id}">Add to calendar</button>`:""}${e.cohost&&!past?`<a class="btn" href="#checkin-${e.id}">Check in at the door</a>`:""}${e.vis==="link"&&!canManage(e)?"":`<button class="btn" data-act="copy-link" data-id="${e.id}">${e.vis==="link"?"Share invite":"Share"}</button>`}${e.link?`<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">${icon("globe")}${e.price?"Tickets":"Website"}</a>`:""}${canManage(e)?`<a class="btn dark" href="#manage-${e.id}">Manage</a>`:""}</div>
  <div class="cols"><div>
    <section class="panel"><h3>Details</h3><p>${esc(e.description)||"No description yet."}</p><div class="facts">
      <div class="fact"><small>Where</small><b>${esc(e.venue)}</b>${e.address?esc(e.address)+", ":""}${esc(e.suburb)}${mapsLink(e)?` · <a href="${mapsLink(e)}" target="_blank" rel="noopener">Directions</a>`:""}</div>
      <div class="fact"><small>When</small><b>${fmtDate(e.date)}</b>${fmtTime(e.start)}${e.end?" to "+fmtTime(e.end)+" · "+durationText(e.start,e.end):""}</div>
      <div class="fact"><small>Price</small><b>${e.price?money(e.price):"Free"}</b></div>
      ${tk&&stats&&stats.capacity?`<div class="fact"><small>Tickets</small><b>${left?num(left)+" left":"Sold out"}</b>of ${num(stats.capacity)} places</div>`:e.capacity?`<div class="fact"><small>Places</small><b>${num(e.capacity)}</b>${num(e.going.length)} going so far${e.going.length>=e.capacity?" · full":""}</div>`:""}
      <div class="fact"><small>Hosted by</small><b>${esc(e.host_name||"Organiser")}</b></div></div></section>
    ${dt.runsheet.length?`<section class="panel"><h3>Programme</h3>${timeline(e,dt.runsheet,false)}</section>`:""}
    ${signedIn()&&going&&!past?travelPanel(e,plan,false)+tasksPanel(e,plan):""}
    ${liveWall}${metHere}
    <section class="panel"><h3>Discussion</h3>${signedIn()?`<form id="postForm" data-id="${e.id}" novalidate><label class="f">Post to everyone going<textarea name="text" maxlength="500" placeholder="Ask a question, offer a lift, say who you're bringing" style="min-height:64px"></textarea></label><div class="row" style="margin-top:8px"><button class="btn small primary" type="submit">Post</button></div></form>`:`<p class="muted small"><a href="#signin">Sign in</a> to join the discussion.</p>`}
      <div class="list">${dt.posts.length?dt.posts.map(p=>`<div class="item"><div class="row between"><span class="row">${avatar(p,"tiny")}<strong>${esc(p.name||"Someone")}</strong><span class="muted small">${esc(String(p.created_at).slice(0,10))}</span></span>${signedIn()&&(p.user_id===S.user.id||canManage(e))?`<button class="btn small ghost" data-act="post-del" data-id="${p.id}">${p.user_id===S.user.id?"Delete":"Hide"}</button>`:signedIn()?`<button class="link small" data-act="report" data-kind="post" data-id="${p.id}">Report</button>`:""}</div><p>${esc(p.text)}</p></div>`).join(""):`<p class="muted small">No posts yet.</p>`}</div></section>
  </div><aside>
    <section class="panel"><h3>Who's going (${num(e.going.length)})</h3>${signedIn()?`<div class="list">${e.going.length?e.going.map(u=>personRow(u)).join(""):`<p class="muted small">${past?"Nobody RSVP'd on RevelUp.":"Be the first."}</p>`}</div>${e.interested.length?`<p class="muted small">${num(e.interested.length)} interested: ${e.interested.map(u=>esc(u.name||"Someone")).join(", ")}</p>`:""}`:`<p class="muted small"><a href="#signin">Sign in</a> to see who's going.</p>`}</section>
    <section class="panel"><div class="row between"><h3>Photos and clips (${live.length})</h3><span class="row">${live.length?`<a class="btn small" href="#album-${e.id}">Open album</a>`:""}${canAddPhotos(e)?`<button class="btn small primary" data-act="album-add" data-id="${e.id}">${icon("plus")}Add photos</button><input type="file" id="albumFile" data-id="${e.id}" accept="image/*,video/*" multiple hidden>`:signedIn()?photosOpenNote(e):""}</span></div>${live.length?`<div class="album-grid">${live.slice(0,6).map((m,i)=>tile(m,i===5&&live.length>6?live.length-6:0)).join("")}</div>`:`<p class="muted small">${past?"No photos yet. Add yours below.":"Photos and clips appear here after the event."}</p>`}
      ${minePending.length?`<p class="muted small">${minePending.length} of yours waiting for approval.</p>`:""}
      ${signedIn()?`<form id="mediaForm" data-id="${e.id}" novalidate><label class="f">Add a photo or short clip<input name="file" type="file" accept="video/*,image/*" required></label><label class="f">Caption (optional)<input name="caption" maxlength="80" placeholder="What's happening"></label><label class="check"><input name="ok" type="checkbox" required><span>Everyone recognisable in this agreed to be shown, and nobody under 18 appears.</span></label><div class="row" style="margin-top:8px"><button class="btn small primary" type="submit" id="mediaBtn">Upload for review</button></div></form>`:""}</section>
    ${signedIn()?`<p class="small"><button class="link" data-act="report" data-kind="event" data-id="${e.id}">Report this event</button></p>`:""}
  </aside></div>`;
  return h;
}
async function vManage(id){
  const dt=await api.getEvent(id);if(!dt)return `<div class="empty">That event is not available.</div>`;S.detail=dt;const e=dt.ev;
  if(!canManage(e))return `<div class="empty">Only the host can manage this event. <a href="#event-${e.id}">Back to the event</a></div>`;
  const pending=dt.media.filter(m=>m.status==="pending");
  let h=`<p class="back"><a href="#event-${e.id}">Event page</a> · <a href="#events">Events</a></p>
  <section class="hero-ev" style="${evHues(e)}"><div><small>Manage${e.status==="pending"?" · awaiting approval by the admin":e.status==="removed"?" · cancelled":""}</small><h2>${esc(e.title)}</h2><p>${fmtDate(e.date)} · ${fmtTime(e.start)}${e.end?" to "+fmtTime(e.end):""} · ${esc(e.venue)}</p><p class="count">${countdown(e.date)}</p></div></section>
  <div class="tiles" style="margin-bottom:16px"><div class="tile"><small>Going</small><b>${num(e.going.length)}</b></div><div class="tile"><small>Interested</small><b>${num(e.interested.length)}</b></div>${e.capacity?`<div class="tile"><small>Places left</small><b>${num(Math.max(0,e.capacity-e.going.length))}</b></div>`:""}<div class="tile"><small>Posts</small><b>${num(dt.posts.length)}</b></div></div>`;
  if(e.vis==="link"&&api.hasTickets){try{S.invite={id:e.id,tok:await api.eventLink(e.id)};}catch(x){S.invite=null;}
    if(S.invite){const url=inviteUrl(e.id,S.invite.tok);h+=`<section class="panel"><h3>Invite link</h3><p class="muted small">Only people you send this link to can see the event and get a ticket. Send it in WhatsApp, a text or email.</p><input class="linkbox" readonly value="${esc(url)}" aria-label="Invite link"><div class="row"><button class="btn small primary" data-act="copy-link" data-id="${e.id}">Share invite</button><a class="btn small" href="https://wa.me/?text=${encodeURIComponent(inviteText(e)+" "+url)}" target="_blank" rel="noopener">WhatsApp</a><button class="btn small ghost" data-act="new-link" data-id="${e.id}">Make a new link</button></div></section>`;}}
  if(e.tickets_on&&api.hasTickets){const tix=await api.listTickets(id);S.tix=tix;const act=tix.filter(t=>t.status==="active");const ppl=t=>1+(t.guests||0);const people=act.reduce((n,t)=>n+ppl(t),0);const arrived=act.filter(t=>t.checked_in_at).reduce((n,t)=>n+ppl(t),0);const fc={};act.forEach(t=>(t.food||[]).forEach(f=>{fc[f]=(fc[f]||0)+1;}));const notes=act.filter(t=>t.food_note);
    h+=`<section class="panel"><div class="row between"><h3>Tickets</h3><a class="btn small primary" href="#checkin-${e.id}">Check in at the door</a></div><div class="tiles"><div class="tile"><small>Tickets</small><b>${num(act.length)}</b></div><div class="tile"><small>People with guests</small><b>${num(people)}</b></div><div class="tile"><small>Arrived</small><b>${num(arrived)}</b></div>${e.capacity?`<div class="tile"><small>Places left</small><b>${num(Math.max(0,e.capacity-people))}</b></div>`:""}</div>
    ${Object.keys(fc).length?`<p><strong>Food needs:</strong> ${Object.keys(fc).map(f=>`${esc(foodName(f))} ${fc[f]}`).join(" · ")}</p>`:e.ask_food?`<p class="muted small">No food needs yet.</p>`:""}${notes.length?`<ul class="notes">${notes.map(t=>`<li><strong>${esc(t.name||"Someone")}:</strong> ${esc(t.food_note)}</li>`).join("")}</ul>`:""}
    ${act.length?`<div class="list">${act.map(t=>`<div class="item row between"><span><strong>${esc(t.name||"Someone")}</strong>${t.guests?` + ${t.guests} guest${t.guests>1?"s":""}`:""}<br><span class="muted small">${esc(t.code)}${(t.food||[]).length?" · "+esc(t.food.map(foodName).join(", ")):""}</span></span>${t.checked_in_at?`<button class="btn small ghost" data-act="checkin-undo" data-id="${e.id}" data-code="${esc(t.code)}">Arrived · Undo</button>`:`<button class="btn small" data-act="checkin-do" data-id="${e.id}" data-code="${esc(t.code)}">Check in</button>`}</div>`).join("")}</div>`:`<p class="muted small">No tickets yet. Share the invite link.</p>`}
    <div class="row"><button class="btn small" data-act="copy-tix" data-id="${e.id}">Copy guest list</button></div></section>`;
    const cos=await api.listCohosts(id);
    h+=`<section class="panel"><h3>Co-hosts</h3><p class="muted small">Co-hosts can see the ticket list and check people in at the door. They can't change the event. They need a RevelUp account first (getting a ticket is enough).</p>
    ${cos.length?`<div class="list">${cos.map(c=>`<div class="item row between"><span><strong>${esc(c.name||"No name yet")}</strong><br><span class="muted small">${esc(c.email||"")}</span></span><button class="btn small ghost" data-act="cohost-remove" data-id="${e.id}" data-uid="${esc(c.user_id)}">Remove</button></div>`).join("")}</div>`:`<p class="muted small">No co-hosts yet.</p>`}
    <form class="row" id="cohostForm" data-id="${e.id}" novalidate><input class="linkbox" name="email" type="email" placeholder="Their RevelUp email" autocomplete="off" style="flex:1;min-width:180px"><button class="btn small primary" type="submit">Add co-host</button></form></section>`;}
  h+=`<section class="panel"><h3>RSVP list</h3>${e.going.length?`<div class="list">${e.going.map(u=>personRow(u)).join("")}</div>`:`<p class="muted small">Nobody yet. Share the link.</p>`}${e.interested.length?`<p class="muted small">Interested: ${e.interested.map(u=>esc(u.name||"Someone")).join(", ")}</p>`:""}<div class="row"><button class="btn small" data-act="copy-list" data-id="${e.id}">Copy names</button><button class="btn small" data-act="copy-link" data-id="${e.id}">Copy event link</button></div></section>`;
  h+=`<form class="panel" id="announceForm" data-id="${e.id}" novalidate><h3>Post an announcement</h3><label class="f"><textarea name="text" maxlength="500" placeholder="Everyone going sees this in the discussion" style="min-height:64px"></textarea></label><div class="row"><button class="btn small primary" type="submit">Post</button></div></form>`;
  h+=`<section class="panel"><h3>${icon("clock")} Run sheet</h3><p class="muted small">How the night goes. Residents see it as the programme.</p>${timeline(e,dt.runsheet,true)}<form id="runForm" data-id="${e.id}" class="form" novalidate><label class="f">Time<input name="t" type="time" required></label><label class="f">What happens<input name="what" required maxlength="80" placeholder="e.g. Doors open"></label><label class="f">Who<input name="who" maxlength="40" placeholder="Optional"></label><div class="row" style="align-self:end"><button class="btn small" type="submit" id="runBtn">Add</button><button class="btn small ghost" type="button" data-act="run-cancel" id="runCancel" hidden>Cancel</button></div></form></section>`;
  if(pending.length)h+=`<section class="panel"><h3>Photos waiting for approval (${pending.length})</h3><div class="grid">${pending.map(mediaCard).join("")}</div><div class="row">${pending.map(m=>`<button class="btn small dark" data-act="media-status" data-id="${m.id}" data-status="live">Approve "${esc(m.caption||m.kind)}"</button><button class="btn small ghost" data-act="media-status" data-id="${m.id}" data-status="removed">Remove</button>`).join("")}</div></section>`;
  h+=`<form class="panel" id="editForm" data-id="${e.id}" novalidate><h3>Event details</h3>${eventForm(e,false)}<p class="err" id="editErr" hidden></p><div class="row"><button class="btn primary small" type="submit">Save details</button></div></form>`;
  h+=`<section class="panel"><h3>Danger zone</h3><p class="muted small">Cancelling hides the event from everyone. It can't be undone from the app.</p><div class="row">${e.status!=="removed"?`<button class="btn small danger" data-act="cancel-event" data-id="${e.id}">Cancel this event</button>`:`<span class="badge bad">Cancelled</span>`}</div></section>`;
  return h;
}
function inviteText(e){return `You're invited to ${e.title} on ${fmtDate(e.date)} at ${fmtTime(e.start)}${e.venue?", "+e.venue:""}. Get your ${e.price>0?"":"free "}ticket on RevelUp:`;}
async function vInvite(arg){
  const k=arg.lastIndexOf(".");const id=arg.slice(0,k),tok=arg.slice(k+1);
  if(!id||!tok)return `<div class="empty">This invite link isn't complete. Ask the host to send it again.</div>`;
  if(signedIn()){const ok=await api.openLink(id,tok);PENDING_LINK.set("");
    if(ok){setTimeout(()=>{try{history.replaceState(null,"",location.pathname+location.search+"#event-"+id);}catch(x){}render();},0);return `<div class="empty">Opening your invite…</div>`;}
    return `<div class="empty">This invite link doesn't work any more. Ask the host to send you the new link.<br><br><a class="btn" href="#events">Go to events</a></div>`;}
  PENDING_LINK.set(arg);const p=await api.eventPreview(id,tok);
  if(!p){PENDING_LINK.set("");return `<div class="empty">This invite link doesn't work any more. Ask the host to send you the new link.</div>`;}
  const cover=p.cover_path?imgUrl(p.cover_path):"";
  return `${cover?`<figure class="flyer"><img src="${esc(cover)}" alt="Flyer for ${esc(p.title)}"></figure>`:""}<section class="panel invite"><small class="muted">You're invited${p.host_name?" by "+esc(p.host_name):""}</small><h2>${esc(p.title)}</h2><p>${fmtDate(p.date)} · ${fmtTime(String(p.start_time||"").slice(0,5))} · ${esc(p.venue)}${p.suburb?", "+esc(p.suburb):""}</p><div class="row"><a class="btn primary" href="#signin">Sign in to get your ticket</a></div><p class="muted small">New to RevelUp? Type your email and we'll send you a 6-digit code. It takes a minute, and this invite will be waiting for you.</p></section>`;
}
async function vTicket(id){
  if(!signedIn())return `<div class="empty">Sign in to see your ticket. <a class="btn primary" href="#signin" style="margin-top:12px">Sign in</a></div>`;
  const dt=await api.getEvent(id);if(!dt)return `<div class="empty">That event is not available. <a href="#events">Back to events</a></div>`;
  S.detail=dt;const e=dt.ev;const t=await api.myTicket(id);S.myTicket=t;
  if(!t)return `<div class="empty">You don't have a ticket for this event yet. <a class="btn primary" href="#event-${e.id}" style="margin-top:12px">Open the event</a></div>`;
  return `<p class="back"><a href="#event-${e.id}">Event page</a> · <a href="#plan">My plan</a></p>
  <section class="ticket"><div class="tk-top" style="${evHues(e)}"><small>RevelUp ticket</small><h2>${esc(e.title)}</h2><p>${fmtDate(e.date)} · ${fmtTime(e.start)}${e.end?" to "+fmtTime(e.end):""}</p><p>${esc(e.venue)}${e.suburb?", "+esc(e.suburb):""}</p></div>
  <div class="tk-body"><div class="qr" role="img" aria-label="QR code for ticket ${esc(t.code)}">${qrSvg(t.code)}</div><p class="code">${esc(t.code)}</p>${t.checked_in_at?`<p><span class="badge ok">Checked in</span> <span class="badge brand">+${10+5*(t.guests||0)} points</span></p>`:`<p class="muted small">Show this at the door.</p>`}
  <div class="facts"><div class="fact"><small>Name</small><b>${esc(myName()||"You")}</b></div><div class="fact"><small>People</small><b>${t.guests?`You + ${t.guests} guest${t.guests>1?"s":""}`:"Just you"}</b></div>${(t.food||[]).length||t.food_note?`<div class="fact"><small>Food needs</small><b>${esc((t.food||[]).map(foodName).join(", ")||"Note")}</b>${esc(t.food_note||"")}</div>`:""}<div class="fact"><small>Price</small><b>${t.amount_cents?money(t.amount_cents/100):"Free"}</b></div></div></div></section>
  <div class="row" style="margin-top:14px"><button class="btn" data-act="cal" data-id="${e.id}">Add to calendar</button>${mapsLink(e)?`<a class="btn" href="${mapsLink(e)}" target="_blank" rel="noopener">Directions</a>`:""}${t.checked_in_at?"":`<button class="btn" data-act="ticket-dlg" data-id="${e.id}">Change</button>`}</div>
  <p class="muted small" style="margin-top:10px">Tip: take a screenshot so you have your ticket even without internet.</p>`;
}
function ticketDlg(e,mine){
  const g=mine?mine.guests:0,food=mine?mine.food||[]:[];const gOpts=[];for(let i=0;i<=(e.max_guests||0);i++)gOpts.push([String(i),i===0?"Just me":`Me + ${i} guest${i>1?"s":""}`]);
  openDlg(`<form id="ticketForm" data-id="${e.id}" novalidate style="display:flex;flex-direction:column;gap:12px">${dlgHead(mine?"Change your ticket":(e.price>0?"Get a ticket":"Get your free ticket"))}<p class="muted small">${esc(e.title)} · ${fmtDate(e.date)} · ${fmtTime(e.start)}</p>
  ${myName()?"":`<label class="f">Your name<input name="myname" maxlength="60" autocomplete="name" placeholder="So the host knows who's coming"></label>`}
  ${e.max_guests?`<label class="f">Who's coming<select name="guests">${optsKV(gOpts,String(g))}</select></label>`:""}
  ${e.ask_food?`<div class="foods"><b>Food needs (optional)</b><div class="foodgrid">${FOODS.map(f=>`<label class="check"><input type="checkbox" name="food" value="${f[0]}"${food.includes(f[0])?" checked":""}><span>${f[1]}</span></label>`).join("")}</div></div><label class="f">Anything else the host should know (optional)<input name="note" maxlength="200" value="${esc(mine?mine.food_note||"":"")}" placeholder="e.g. allergic to sesame"></label><p class="muted small">Only the host sees your food needs.</p>`:""}
  <div class="row"><button class="btn primary" type="submit" id="ticketBtn">${mine?"Save changes":"Get ticket"}</button>${mine?`<button class="btn ghost" type="button" data-act="ticket-cancel" data-id="${e.id}">Cancel my ticket</button>`:""}</div></form>`);
}
const PENDING_NEXT={get(){try{return localStorage.getItem("revelup-next")||"";}catch(e){return "";}},set(c){try{c?localStorage.setItem("revelup-next",c):localStorage.removeItem("revelup-next");}catch(e){}}};
const waLink=n=>{const d=String(n||"").replace(/[^\d+]/g,"").replace(/^0/,"+61").replace(/^\+/,"");return d?"https://wa.me/"+d:"";};
const igLink=h=>{const x=String(h||"").trim().replace(/^@/,"").replace(/^https?:\/\/(www\.)?instagram\.com\//i,"").replace(/\/.*$/,"");return x?"https://instagram.com/"+encodeURIComponent(x):"";};
const liLink=u=>{const x=String(u||"").trim();if(!x)return "";return /^https?:\/\//i.test(x)?(/linkedin\.com/i.test(x)?x:""):"https://www.linkedin.com/in/"+encodeURIComponent(x.replace(/^\/?in\//,""));};
function contactLinks(c){const l=[];if(waLink(c.whatsapp))l.push(`<a class="btn small" href="${esc(waLink(c.whatsapp))}" target="_blank" rel="noopener">WhatsApp</a>`);if(igLink(c.instagram))l.push(`<a class="btn small" href="${esc(igLink(c.instagram))}" target="_blank" rel="noopener">Instagram</a>`);if(liLink(c.linkedin))l.push(`<a class="btn small" href="${esc(liLink(c.linkedin))}" target="_blank" rel="noopener">LinkedIn</a>`);return l.join("");}
function connRow(c){const met=c.event_title?`Met at ${esc(c.event_title)}${c.event_date?" · "+fmtDate(c.event_date):""}`:c.place?`Met at ${esc(c.place)} · ${fmtDate(String(c.created_at).slice(0,10))}`:`Connected ${fmtDate(String(c.created_at).slice(0,10))}`;const links=contactLinks(c);
  return `<div class="person">${avatar({name:c.name,hue:c.hue,avatar_path:c.avatar_path})}<div class="pinfo"><strong>${esc(c.name||"RevelUp member")}</strong><small class="muted">${met}</small>${links?`<div class="row plinks">${links}</div>`:`<small class="muted">Hasn't shared contacts yet.</small>`}</div><button class="btn small ghost" data-act="conn-remove" data-id="${esc(c.id)}" aria-label="Remove ${esc(c.name)}">Remove</button></div>`;}
async function showMyCode(){
  const code=await api.myConnectCode();const url=location.origin+location.pathname+"#connect-"+code;
  openDlg(`${dlgHead("My connect code")}<p class="muted small">Ask the other person to scan this with RevelUp (<b>Scan to connect</b>) or their phone camera. It changes every 15 minutes, so a screenshot won't work later.</p><div class="qr" style="margin:10px auto">${qrSvg(url)}</div><p class="code" style="text-align:center">${esc(code)}</p><div class="row"><button class="btn" data-act="go-scan">Scan theirs instead</button></div>`);
}
async function vPeople(){
  if(!signedIn())return `<div class="empty">Sign in to see the people you've met. <a class="btn primary" href="#signin" style="margin-top:12px">Sign in</a></div>`;
  const [list,sh]=await Promise.all([api.myConnections(),api.myShares()]);
  const groups={};list.forEach(c=>{const k=c.event_title?("e:"+c.event_id):"other";(groups[k]=groups[k]||{title:c.event_title||"Other places",date:c.event_date,items:[]}).items.push(c);});
  let h=`<div class="head"><h2>People I've met</h2><p>Meet someone at an event? Scan each other's codes to stay connected. You both get +5 points.</p></div>
  <div class="row" style="margin-bottom:14px"><button class="btn primary" data-act="my-code">Show my code</button><a class="btn" href="#scan">Scan to connect</a></div>`;
  h+=list.length?Object.values(groups).map(g=>`<section class="panel"><h3>${esc(g.title)}${g.date?` <small class="muted">${fmtDate(g.date)}</small>`:""}</h3>${g.items.map(connRow).join("")}</section>`).join(""):`<div class="empty">No connections yet. At your next event, tap <b>Show my code</b> and let someone scan it.</div>`;
  h+=`<form class="panel" id="sharesForm" novalidate><h3>What I share with people I connect with</h3><p class="muted small">Only people you're connected with can see these. Leave a box empty to keep it private.</p><div class="form">
  <label class="f">WhatsApp number<input name="whatsapp" inputmode="tel" maxlength="30" value="${esc(sh.whatsapp||"")}" placeholder="e.g. 0412 345 678"></label>
  <label class="f">Instagram<input name="instagram" maxlength="40" value="${esc(sh.instagram||"")}" placeholder="@yourname"></label>
  <label class="f wide">LinkedIn<input name="linkedin" maxlength="120" value="${esc(sh.linkedin||"")}" placeholder="linkedin.com/in/yourname"></label></div><div class="row"><button class="btn primary small" type="submit">Save</button></div></form>`;
  return h;
}
async function vConnect(code){
  if(!signedIn()){PENDING_NEXT.set("connect-"+code);return `<div class="empty">Sign in to connect. It takes a minute: type your email and we'll send you a code.<br><br><a class="btn primary" href="#signin">Sign in</a></div>`;}
  const p=await api.connectPreview(code);
  if(!p)return `<div class="empty">That code has expired or isn't right. Ask them to open <b>Show my code</b> again, then scan it.<br><br><a class="btn" href="#scan">Scan again</a></div>`;
  if(S.user&&p.user_id===S.user.id)return `<div class="empty">That's your own code 😄 Ask the other person to scan it.</div>`;
  if(p.already)return `<div class="empty">You're already connected with ${esc(p.name||"them")}. <a href="#people">See people I've met</a></div>`;
  const today=todayStr(),from=(()=>{const d=parseDate(today);d.setDate(d.getDate()-3);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");})();
  const evs=(await api.myTickets()).map(t=>t.events).filter(e=>e&&e.date>=from&&e.date<=today);
  const o=evs.map(e=>[e.id,`${e.title} (${fmtDate(e.date)})`]).concat([["","Somewhere else"]]);
  return `<section class="panel connect"><div class="row" style="gap:14px;align-items:center">${avatar({name:p.name,hue:p.hue,avatar_path:p.avatar_path},"big")}<div><small class="muted">Connect with</small><h2>${esc(p.name||"RevelUp member")}</h2></div></div>
  <form id="connectForm" data-code="${esc(code)}" novalidate style="display:flex;flex-direction:column;gap:12px;margin-top:12px"><label class="f">Where did you meet?<select name="ev">${optsKV(o,evs.length?evs[0].id:"")}</select></label><label class="f">If somewhere else, where? (optional)<input name="place" maxlength="80" placeholder="e.g. UTS library"></label><p class="muted small">You'll see each other's name and photo, and any contacts you each choose to share. Either of you can remove the connection any time.</p><div class="row"><button class="btn primary" type="submit">Connect</button><a class="btn ghost" href="#people">Cancel</a></div></form></section>`;
}
function vScan(){
  if(!signedIn())return `<div class="empty">Sign in to connect with people. <a class="btn primary" href="#signin" style="margin-top:12px">Sign in</a></div>`;
  const cam=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
  if(cam)setTimeout(()=>{if(route()==="scan")startConnectScan();},60);
  return `<p class="back"><a href="#people">People I've met</a></p><div class="head"><h2>Scan to connect</h2><p>Point your camera at the other person's connect code.</p></div>
  ${cam?`<section class="panel"><div class="scan"><video id="scanVideo" playsinline muted></video></div><p class="muted small" id="scanMsg">Allow the camera if your phone asks.</p></section>`:`<p class="notice">This browser can't use the camera. Type their code instead.</p>`}
  <form class="panel" id="codeForm" novalidate><label class="f">Or type their code<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="10 letters and numbers"></label><div class="row"><button class="btn primary" type="submit">Next</button><button class="btn" type="button" data-act="my-code">Show my code instead</button></div></form>`;
}
async function startConnectScan(){
  stopScan();const v=document.getElementById("scanVideo");if(!v)return;
  try{const read=await makeQrReader();const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false});
    if(route()!=="scan"){stream.getTracks().forEach(x=>x.stop());return;}
    v.srcObject=stream;await v.play();SCAN={stream,busy:false,t:0};
    const tick=async()=>{if(!SCAN)return;if(!document.getElementById("scanVideo")){stopScan();return;}
      if(v.readyState>=2){try{const txt=await read(v);if(txt){const m=String(txt).match(/connect-([A-Za-z0-9]{6,20})/)||String(txt).match(/^([A-Fa-f0-9]{10})$/);if(m){stopScan();go("connect-"+m[1].toUpperCase());return;}}}catch(x){}}
      if(SCAN)SCAN.t=setTimeout(tick,250);};
    tick();
  }catch(err){const m=document.getElementById("scanMsg");if(m)m.textContent="The camera isn't available ("+(err.name==="NotAllowedError"?"permission was refused":(err.message||"blocked"))+"). Type their code below instead.";}
}
/* ===================== Live Wall ===================== */
const LIVE_URLS={};let LIVE=null;let LW_CFG={competition:false,top_n:3};
const lwCompLabel=()=>LW_CFG.competition?`Competition: Top ${LW_CFG.top_n}`:"Competition: Off";
const LW_TIMERS=()=>{try{return localStorage.getItem("lwTimers")==="1";}catch(x){return false;}};
const LIVE_EMOJI=["😂","❤️","🔥","👏","🎄"];
const STICKERS=["😂","🤪","😎","🥳","🎄","🎅","🔥","❤️","👑","⭐","🎉","🍗"];
const FRAMES=[["none","No frame"],["xmas","🎄 Christmas"],["party","🎉 Party"],["polaroid","📸 Polaroid"],["revelup","🐾 RevelUp"]];
function stopLive(){if(LIVE){clearInterval(LIVE.poll);clearInterval(LIVE.spin);clearInterval(LIVE.tick);LIVE=null;}document.body.classList.remove("live-mode");}
async function vLiveScreen(id){
  const dt=await api.getEvent(id);if(!dt)return `<div class="empty">That event is not available.</div>`;
  const e=dt.ev;if(!canManage(e))e.cohost=await api.amCohost(id);
  if(!canCheckin(e))return `<div class="empty">Only the host or a co-host can open the Live Wall screen.</div>`;
  const url=location.origin+location.pathname+"#post-"+e.id;
  const cfg=await api.liveConfig(e.id);LW_CFG={ev:e.id,competition:!!cfg.competition,top_n:cfg.top_n===1?1:3};
  setTimeout(()=>startLive(e.id),30);
  return `<div class="lw" id="lw"><div class="lw-stage" id="lwStage"><div class="lw-empty" id="lwEmpty"><b>📸 The Live Wall is ready</b><span>Scan the code and post the funniest photo of the night!</span></div><img id="lwImg" alt="" draggable="false" hidden><div class="lw-by" id="lwBy"></div><div class="lw-floats" id="lwFloats" aria-hidden="true"></div><div class="lw-win" id="lwWin" hidden></div></div>
  <aside class="lw-side"><div class="lw-logo">Revel<span>Up</span> Live</div><div class="lw-title">${esc(e.title)}</div><div class="lw-qr">${qrSvg(url)}</div><div class="lw-cta">Scan to post a funny photo 📸</div><div class="lw-note">Photos disappear after a few minutes</div><div class="lw-count" id="lwCount"></div><div class="lw-strip" id="lwStrip"></div>
  <div class="lw-tools"><button class="btn small" data-act="lw-full">Full screen</button><button class="btn small" data-act="lw-comp" id="lwCompBtn">${lwCompLabel()}</button><button class="btn small" data-act="lw-reveal" id="lwRevealBtn"${LW_CFG.competition?"":" hidden"}>Reveal winners 🏆</button><button class="btn small" data-act="lw-timers" id="lwTimersBtn">${LW_TIMERS()?"Hide timers":"Show timers"}</button><a class="btn small ghost" href="#event-${e.id}">Exit</a></div></aside></div>`;
}
function startLive(ev){
  stopLive();if(route()!=="live-"+ev)return;document.body.classList.add("live-mode");
  LIVE={ev,posts:[],idx:0,shown:null,since:new Date(Date.now()-5000).toISOString(),seen:new Set()};
  const show=()=>{if(!LIVE)return;const img=document.getElementById("lwImg"),by=document.getElementById("lwBy"),empty=document.getElementById("lwEmpty");if(!img)return stopLive();
    const ps=LIVE.posts;if(!ps.length){img.hidden=true;by.textContent="";empty.hidden=false;LIVE.shown=null;return;}
    empty.hidden=true;if(LIVE.idx>=ps.length)LIVE.idx=0;const p=ps[LIVE.idx];if(LIVE.shown!==p.id){api.liveShowing(LIVE.ev,p.id).catch(()=>{});img.classList.remove("in");img.src=p.url;img.hidden=false;void img.offsetWidth;img.classList.add("in");LIVE.shown=p.id;}
    by.textContent=p.show&&p.name?`📸 ${p.name}`:"";};
  const strip=()=>{const el=document.getElementById("lwStrip"),c=document.getElementById("lwCount");if(!el)return;const now=Date.now();
    c.textContent=LIVE.posts.length?`${LIVE.posts.length} photo${LIVE.posts.length>1?"s":""} on the wall`:"";
    el.innerHTML=LIVE.posts.map((p,i)=>{const left=Math.max(0,Math.round((new Date(p.expires_at)-now)/1000));return `<div class="lw-th${i===LIVE.idx?" on":""}"><img src="${esc(p.url)}" alt="" draggable="false">${LW_TIMERS()?`<span>${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}</span>`:""}</div>`;}).join("");};
  const poll=async()=>{if(!LIVE)return;try{const ps=await api.liveFeed(ev);const now=Date.now();const fresh=ps.filter(p=>new Date(p.expires_at)>now);
      const newOnes=fresh.filter(p=>!LIVE.posts.some(q=>q.id===p.id));LIVE.posts=fresh;
      if(newOnes.length){LIVE.idx=fresh.findIndex(p=>p.id===newOnes[newOnes.length-1].id);show();}
      else if(!fresh.some(p=>p.id===LIVE.shown)){show();}
      const rs=await api.liveReactions(ev,LIVE.since);rs.forEach(r=>{if(LIVE.seen.has(r.id))return;LIVE.seen.add(r.id);LIVE.since=r.created_at;floatEmoji(r.emoji);});
    }catch(x){}strip();};
  LIVE.poll=setInterval(poll,3000);LIVE.spin=setInterval(()=>{if(!LIVE||LIVE.posts.length<2)return;LIVE.idx=(LIVE.idx+1)%LIVE.posts.length;show();},7000);LIVE.tick=setInterval(()=>{if(!LIVE)return;const now=Date.now();const before=LIVE.posts.length;LIVE.posts=LIVE.posts.filter(p=>new Date(p.expires_at)>now);if(LIVE.posts.length!==before)show();strip();},1000);
  poll();
}
function floatEmoji(e){const box=document.getElementById("lwFloats");if(!box)return;const s=document.createElement("span");s.textContent=e;s.style.left=(10+Math.random()*80)+"%";s.style.fontSize=(48+Math.random()*40)+"px";box.appendChild(s);setTimeout(()=>s.remove(),4200);}
/* --- the phone side: take a photo, decorate, post --- */
document.addEventListener("contextmenu",ev=>{if(ev.target&&ev.target.closest&&ev.target.closest(".lw,.lp-mod"))ev.preventDefault();});
let ED=null;
async function vPost(id){
  if(!signedIn()){PENDING_NEXT.set("post-"+id);return `<div class="empty">📸 Sign in to post to the Live Wall. It takes a minute: type your email and we'll send you a code.<br><br><a class="btn primary" href="#signin">Sign in</a></div>`;}
  const dt=await api.getEvent(id);if(!dt)return `<div class="empty">That event is not available. Open your invite link first.</div>`;
  const e=dt.ev;S.detail=dt;if(!canManage(e))e.cohost=await api.amCohost(id);
  const ok=await api.liveCanPost(id);
  if(!ok)return `<p class="back"><a href="#event-${e.id}">Event page</a></p><div class="empty">The Live Wall is open to ticket holders during the event.${e.tickets_on&&!S.myTicket?`<br><br><a class="btn primary" href="#event-${e.id}">Get your ticket</a>`:""}</div>`;
  let h=`<p class="back"><a href="#event-${e.id}">Event page</a></p><div class="head"><h2>📸 Live Wall</h2><p>Post a funny photo to the big screen at <b>${esc(e.title)}</b>. It shows for 5 minutes, then it's deleted for good.</p></div>
  <section class="panel" id="lpPick"><div class="row"><button class="btn primary" data-act="lp-camera">📷 Take a photo</button><button class="btn" data-act="lp-gallery">🖼️ Choose from gallery</button></div>
  <input type="file" id="lpCam" accept="image/*" capture="environment" hidden><input type="file" id="lpGal" accept="image/*" hidden></section>
  <section class="panel lp-edit" id="lpEdit" hidden><canvas id="lpCanvas" aria-label="Your photo with frame and stickers"></canvas><p class="muted small">Tap a sticker to add it, then drag it where you want. Everything is optional.</p>
  <div class="lp-row"><b>Frame</b><div class="chips">${FRAMES.map(f=>`<button class="chip${f[0]==="none"?" on":""}" data-act="lp-frame" data-f="${f[0]}">${f[1]}</button>`).join("")}</div></div>
  <div class="lp-row"><b>Stickers</b><div class="lp-stickers">${STICKERS.map(x=>`<button data-act="lp-sticker" data-s="${x}" aria-label="Add ${x}">${x}</button>`).join("")}<button class="btn small ghost" data-act="lp-undo">Undo sticker</button></div></div>
  <label class="f">Caption (optional)<input id="lpCap" maxlength="60" placeholder="e.g. When the chicken is finally ready 🍗"></label>
  <label class="lp-check"><input type="checkbox" id="lpShowName"> Show my name on the screen</label>
  <div class="row"><button class="btn primary" data-act="lp-post" id="lpPostBtn">Post to the screen</button><button class="btn ghost" data-act="lp-reset">Start again</button></div></section>
  <section class="panel">${(await api.liveConfig(e.id)).competition?`<h3>🏆 Vote for the photo on the screen</h3><p class="muted small">It's a competition! Tap a reaction while your favourite photo is on the big screen. The funniest photos win.</p>`:`<h3>React on the screen</h3>`}<div class="lp-react">${LIVE_EMOJI.map(x=>`<button data-act="lp-react" data-e="${x}" data-id="${e.id}" aria-label="React ${x}">${x}</button>`).join("")}</div></section>`;
  if(canCheckin(e)){const ps=await api.liveFeed(e.id);h+=`<section class="panel"><div class="row between"><h3>On the screen now (${ps.length})</h3><a class="btn small" href="#live-${e.id}">Open the screen</a></div>${ps.length?`<div class="lp-mod">${ps.map(p=>`<div><img src="${esc(p.url)}" alt="" draggable="false"><span class="small">${esc(p.name||"")}</span><button class="btn small ghost" data-act="lp-remove" data-id="${p.id}">Remove</button></div>`).join("")}</div>`:`<p class="muted small">Nothing on the wall right now.</p>`}<p class="muted small">Only you and your co-hosts see this list.</p></section>`;}
  ED={ev:e.id,title:e.title,img:null,frame:"none",stickers:[],drag:null};
  return h;
}
function edLoad(file){if(!file)return;const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{ED.img=im;ED.stickers=[];document.getElementById("lpEdit").hidden=false;document.getElementById("lpPick").hidden=true;edBind();edDraw();};im.src=fr.result;};fr.readAsDataURL(file);}
function edLayout(){const im=ED.img,max=1080,sc=Math.min(1,max/Math.max(im.width,im.height));const w=Math.round(im.width*sc),h=Math.round(im.height*sc);const u=Math.round(Math.max(w,h)*0.035);
  if(ED.frame==="polaroid")return {W:w+2*u,H:h+u+Math.round(u*4.2),x:u,y:u,w,h,u};
  if(ED.frame==="none")return {W:w,H:h,x:0,y:0,w,h,u};
  return {W:w+2*u,H:h+2*u,x:u,y:u,w,h,u};}
function edDraw(){const c=document.getElementById("lpCanvas");if(!c||!ED||!ED.img)return;const L=edLayout(),x=c.getContext("2d");c.width=L.W;c.height=L.H;const u=L.u,f=ED.frame;
  if(f==="xmas"){const st=u*1.4;for(let i=-L.H;i<L.W+L.H;i+=st){x.fillStyle=Math.round(i/st)%2?"#ffffff":"#C8102E";x.beginPath();x.moveTo(i,0);x.lineTo(i+st,0);x.lineTo(i+st-L.H,L.H);x.lineTo(i-L.H,L.H);x.fill();}}
  else if(f==="party"){x.fillStyle="#141414";x.fillRect(0,0,L.W,L.H);const cols=["#FF4D4D","#FFD23F","#3BCEAC","#5B8CFF","#F78FB3"];for(let i=0;i<140;i++){x.fillStyle=cols[i%5];x.beginPath();x.arc(((i*97)%L.W),((i*53)%L.H),u*0.28,0,7);x.fill();}}
  else if(f==="polaroid"){x.fillStyle="#fbfbf8";x.fillRect(0,0,L.W,L.H);}
  else if(f==="revelup"){x.fillStyle="#0A0A0A";x.fillRect(0,0,L.W,L.H);x.fillStyle="#D62828";x.fillRect(0,L.H-u*0.35,L.W,u*0.35);}
  x.drawImage(ED.img,L.x,L.y,L.w,L.h);
  if(f==="xmas"||f==="party"){const t=f==="xmas"?"Merry Christmas 🎄":"PARTY TIME 🎉";x.font=`800 ${Math.round(u*1.25)}px Poppins, Arial, sans-serif`;const tw=x.measureText(t).width;x.fillStyle=f==="xmas"?"#C8102E":"#0A0A0A";const bx=(L.W-tw)/2-u*0.6;x.fillRect(bx,L.y+u*0.4,tw+u*1.2,u*1.7);x.fillStyle="#fff";x.textBaseline="middle";x.fillText(t,bx+u*0.6,L.y+u*1.25);}
  if(f==="polaroid"){x.fillStyle="#222";x.font=`600 ${Math.round(u*1.3)}px "Segoe Print", "Bradley Hand", cursive`;x.textAlign="center";x.textBaseline="middle";x.fillText(ED.title.slice(0,40),L.W/2,L.y+L.h+u*2.1);x.textAlign="left";}
  if(f==="revelup"){x.font=`800 ${Math.round(u*1.1)}px Poppins, Arial, sans-serif`;x.textBaseline="middle";const t1="Revel",t2="Up";const w1=x.measureText(t1).width;x.fillStyle="#fff";x.fillText(t1,L.W-u*0.8-w1-x.measureText(t2).width,L.y+L.h-u*1.1);x.fillStyle="#FF4D4D";x.fillText(t2,L.W-u*0.8-x.measureText(t2).width,L.y+L.h-u*1.1);}
  ED.stickers.forEach(s=>{x.font=`${s.size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;x.textAlign="center";x.textBaseline="middle";x.fillText(s.e,s.x,s.y);});x.textAlign="left";
  const cap=(document.getElementById("lpCap")||{}).value||"";if(cap.trim()){let fs=Math.round(L.w/12);x.font=`900 ${fs}px Impact, "Arial Black", sans-serif`;while(x.measureText(cap.toUpperCase()).width>L.w*0.92&&fs>18){fs-=2;x.font=`900 ${fs}px Impact, "Arial Black", sans-serif`;}x.textAlign="center";x.textBaseline="alphabetic";x.lineJoin="round";x.lineWidth=Math.max(3,fs/7);x.strokeStyle="#000";x.fillStyle="#fff";const ty=L.y+L.h-fs*0.45;x.strokeText(cap.toUpperCase(),L.x+L.w/2,ty);x.fillText(cap.toUpperCase(),L.x+L.w/2,ty);x.textAlign="left";}
}
function edBind(){const c=document.getElementById("lpCanvas");if(!c||c.dataset.bound)return;c.dataset.bound="1";
  const pt=ev=>{const r=c.getBoundingClientRect();return {x:(ev.clientX-r.left)*c.width/r.width,y:(ev.clientY-r.top)*c.height/r.height};};
  c.addEventListener("pointerdown",ev=>{const p=pt(ev);let best=-1,bd=1e9;ED.stickers.forEach((s,i)=>{const d=Math.hypot(s.x-p.x,s.y-p.y);if(d<s.size&&d<bd){bd=d;best=i;}});if(best>=0){ED.drag=best;c.setPointerCapture(ev.pointerId);ev.preventDefault();}});
  c.addEventListener("pointermove",ev=>{if(ED.drag==null)return;const p=pt(ev);const s=ED.stickers[ED.drag];s.x=p.x;s.y=p.y;edDraw();});
  const end=()=>{ED.drag=null;};c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);
  const cap=document.getElementById("lpCap");if(cap)cap.addEventListener("input",edDraw);}
let SCAN=null,JSQR=null;
function loadJsQR(){if(window.jsQR)return Promise.resolve(window.jsQR);if(JSQR)return JSQR;JSQR=new Promise((ok,no)=>{const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";sc.onload=()=>ok(window.jsQR);sc.onerror=()=>{JSQR=null;no(new Error("Couldn't load the QR scanner. Check your internet."));};document.head.appendChild(sc);});return JSQR;}
// one QR reader that works everywhere: the phone's own (Android Chrome) or a built-in one (iPhone and others)
async function makeQrReader(){
  if("BarcodeDetector" in window){try{const det=new BarcodeDetector({formats:["qr_code"]});return async v=>{const r=await det.detect(v);return r[0]&&r[0].rawValue;};}catch(x){}}
  const jsQR=await loadJsQR();const cv=document.createElement("canvas");const cx=cv.getContext("2d",{willReadFrequently:true});
  return async v=>{const w=v.videoWidth,h=v.videoHeight;if(!w||!h)return null;const sc=Math.min(1,640/Math.max(w,h));cv.width=Math.round(w*sc);cv.height=Math.round(h*sc);cx.drawImage(v,0,0,cv.width,cv.height);const img=cx.getImageData(0,0,cv.width,cv.height);const r=jsQR(img.data,img.width,img.height,{inversionAttempts:"dontInvert"});return r&&r.data;};
}
function stopScan(){if(SCAN){clearTimeout(SCAN.t);try{SCAN.stream.getTracks().forEach(x=>x.stop());}catch(x){}SCAN=null;}}
async function startScan(id){
  stopScan();const v=document.getElementById("scanVideo");if(!v)return;
  try{const read=await makeQrReader();const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false});
    if(route()!=="checkin-"+id){stream.getTracks().forEach(x=>x.stop());return;}
    v.srcObject=stream;await v.play();SCAN={stream,busy:false,last:"",at:0,t:0};
    const tick=async()=>{if(!SCAN)return;if(!document.getElementById("scanVideo")){stopScan();return;}
      if(!SCAN.busy&&v.readyState>=2){try{const code=await read(v);if(code&&SCAN&&!(code===SCAN.last&&Date.now()-SCAN.at<4000)){SCAN.last=code;SCAN.at=Date.now();SCAN.busy=true;await doCheckin(id,code);if(SCAN)SCAN.busy=false;}}catch(x){}}
      if(SCAN)SCAN.t=setTimeout(tick,250);};
    tick();
  }catch(err){const m=document.getElementById("scanMsg");if(m)m.textContent="The camera isn't available ("+(err.name==="NotAllowedError"?"permission was refused":(err.message||"blocked"))+"). Type the ticket number below instead.";}
}
async function doCheckin(id,code){
  const box=document.getElementById("ciResult");if(!box)return;
  try{const r=await api.checkIn(id,code);const who=`${esc(r.name||"Guest")}${r.guests?` + ${r.guests} guest${r.guests>1?"s":""}`:""}`;
    box.innerHTML=r.already?`<section class="ci warn"><b>Already checked in</b><p>${who} came in at ${new Date(r.checked_in_at).toLocaleTimeString("en-AU",{hour:"numeric",minute:"2-digit"})}.</p><p class="small">${esc(r.code)}</p></section>`:`<section class="ci good"><b>Welcome!</b><p>${who}${(r.food||[]).length?" · "+esc(r.food.map(foodName).join(", ")):""}</p><p class="small">${esc(r.code)}</p></section>`;
    try{navigator.vibrate&&navigator.vibrate(r.already?[80,60,80]:120);}catch(x){}
    try{const act=(await api.listTickets(id)).filter(t=>t.status==="active");const c=document.getElementById("ciCount");if(c)c.textContent=`${act.filter(t=>t.checked_in_at).reduce((n,t)=>n+1+(t.guests||0),0)} of ${act.reduce((n,t)=>n+1+(t.guests||0),0)}`;}catch(x){}
  }catch(err){box.innerHTML=`<section class="ci bad"><b>Not valid</b><p>${esc(err.message||err)}</p></section>`;try{navigator.vibrate&&navigator.vibrate([200,100,200]);}catch(x){}}
}
async function vCheckin(id){
  const dt=await api.getEvent(id);if(dt&&!canManage(dt.ev))dt.ev.cohost=await api.amCohost(id);if(!dt||!canCheckin(dt.ev))return `<div class="empty">Only the host or a co-host can check people in.</div>`;
  S.detail=dt;const e=dt.ev;const act=(await api.listTickets(id)).filter(t=>t.status==="active");
  const inP=act.filter(t=>t.checked_in_at).reduce((n,t)=>n+1+(t.guests||0),0),allP=act.reduce((n,t)=>n+1+(t.guests||0),0);
  const cam=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
  if(cam)setTimeout(()=>{if(route()==="checkin-"+id)startScan(id);},60);
  return `<p class="back">${canManage(e)?`<a href="#manage-${e.id}">Manage</a> · `:""}<a href="#event-${e.id}">Event page</a></p><div class="head"><h2>Check in</h2><p>${esc(e.title)} · <strong id="ciCount">${inP} of ${allP}</strong> people arrived</p></div>
  ${cam?`<section class="panel"><div class="scan"><video id="scanVideo" playsinline muted></video></div><p class="muted small" id="scanMsg">Point the camera at the QR code on the ticket. Allow the camera if your phone asks.</p></section>`:`<p class="notice">This browser can't use the camera. Type the ticket number instead (it's under the QR code).</p>`}
  <div id="ciResult" aria-live="polite"></div>
  <form class="panel" id="checkinForm" data-id="${e.id}" novalidate><label class="f">Or type the ticket number<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RU-ABC234"></label><div class="row"><button class="btn primary" type="submit">Check in</button></div></form>`;
}
function vCreate(){
  if(!canCreate())return `<div class="empty">Only organisers and community hosts can create events. Ask the admin or your community host.</div>`;
  return `<div class="head"><h2>Create an event</h2><p>Any kind of event. Choose who can see it: everyone, or only the people you send the invite link to. If the type isn't listed, pick "Other" and name it.</p></div><form class="panel" id="createForm" novalidate>${eventForm(null,true)}<label class="check"><input name="ok" type="checkbox" required><span>I'm responsible for this event and the details are accurate.</span></label><p class="err" id="createErr" hidden></p><div class="row"><button class="btn primary" type="submit">Create event</button><a class="btn" href="#events">Cancel</a></div></form>`;
}
function tile(m,more){const inner=m.url&&m.kind==="image"?`<img src="${esc(m.url)}" alt="${esc(m.caption)}" loading="lazy">`:m.url&&m.kind==="video"?`<video src="${esc(m.url)}#t=0.5" preload="metadata" muted playsinline></video>`:"";return `<button class="tile" style="${hues((m.name||"a").length*37%360)}" data-act="view-media" data-id="${m.id}" aria-label="${m.kind==="video"?"Play clip":"Open photo"}">${inner}${m.kind==="video"?'<span class="play"></span>':""}${m.status==="pending"?'<span class="tag">In review</span>':""}${more?`<span class="more">+${more}</span>`:""}</button>`;}
function albumsFrom(list){const by={},order=[];list.forEach(m=>{if(!by[m.event_id]){by[m.event_id]={event_id:m.event_id,title:m.event_title,date:m.event_date,cover:m.event_cover||"",items:[]};order.push(m.event_id);}by[m.event_id].items.push(m);});return order.map(id=>by[id]);}
function albumCard(a){const cover=a.items.find(m=>m.kind==="image"&&m.url)||a.items[0];const ph=a.items.filter(m=>m.kind==="image").length,cl=a.items.length-ph;const people=new Set(a.items.map(m=>m.user_id)).size;
  const inner=a.cover?`<img src="${esc(a.cover)}" alt="" loading="lazy">`:cover&&cover.url?(cover.kind==="image"?`<img src="${esc(cover.url)}" alt="" loading="lazy">`:`<video src="${esc(cover.url)}#t=0.5" preload="metadata" muted playsinline></video>`):"";
  const peek=a.items.filter(m=>m.url).slice(0,4);
  const count=[ph?`${ph} photo${ph>1?"s":""}`:"",cl?`${cl} clip${cl>1?"s":""}`:""].filter(Boolean).join(" · ");
  return `<article class="card album"><a class="poster has-cover" href="#album-${a.event_id}" style="${hues((a.title||"a").length*29%360)}">${inner}<span class="stack" aria-hidden="true"></span><span class="tag">${count}</span><span class="ptitle">${esc(a.title||"Event")}</span></a>${peek.length?`<a class="peek" href="#album-${a.event_id}" aria-label="Open album">${peek.map((m,i)=>`<span class="pk">${m.kind==="image"?`<img src="${esc(m.url)}" alt="" loading="lazy">`:`<video src="${esc(m.url)}#t=0.5" preload="metadata" muted playsinline></video><span class="mini-play"></span>`}${i===3&&a.items.length>4?`<span class="more">+${a.items.length-4}</span>`:""}</span>`).join("")}</a>`:""}<div class="body"><div class="meta">${a.date?`<span>${fmtDate(a.date)}</span>`:""}<span>${people} ${people>1?"people":"person"} shared</span></div><div class="row" style="margin-top:8px"><a class="btn small" href="#album-${a.event_id}">Open album</a></div></div></article>`;}
async function vWatch(){
  S.media=await api.listMedia();const albums=albumsFrom(S.media);
  return `<div class="head"><h2>Watch</h2><p>Photos and clips from events, one album per event, posted by the people who were there.</p></div>${albums.length?`<div class="grid">${albums.map(albumCard).join("")}</div>`:`<div class="empty">Nothing yet. After an event, open it and add your photos.</div>`}`;
}
async function vAlbum(id){
  const dt=await api.getEvent(id);if(!dt)return `<div class="empty">That album is not available. <a href="#watch">Back to Watch</a></div>`;
  S.detail=dt;const e=dt.ev;
  const items=dt.media.filter(m=>m.status==="live"||(signedIn()&&m.user_id===S.user.id&&m.status==="pending")||(m.status==="pending"&&canManage(e)));
  const photos=items.filter(m=>m.kind==="image"),videos=items.filter(m=>m.kind==="video");
  S.albumIds=photos.concat(videos).map(m=>m.id);S.albumEvent=e.id;
  const add=signedIn()&&!canAddPhotos(e)?photosOpenNote(e):signedIn()?`<button class="btn primary" data-act="album-add" data-id="${e.id}">${icon("plus")}Add photos or videos</button><input type="file" id="albumFile" data-id="${e.id}" accept="image/*,video/*" multiple hidden>`:`<a class="btn primary" href="#signin">Sign in to add photos</a>`;
  return `<p class="back"><a href="#watch">Watch</a> · <a href="#event-${e.id}">Event page</a></p>
  ${e.cover_url?`<figure class="flyer small"><img src="${esc(e.cover_url)}" alt="Flyer for ${esc(e.title)}"></figure>`:""}
  <div class="head"><div class="row between"><div><h2>${esc(e.title)}</h2><p>${fmtDate(e.date)} · ${esc(e.venue)}</p></div>${add}</div></div>
  <section class="sec"><div class="sechead row between"><h3>Photos (${photos.length})</h3>${signedIn()&&photos.some(m=>m.url)?`<button class="btn small" data-act="dl-all" data-id="${e.id}">Download all photos</button>`:""}</div>${photos.length?`<div class="album-grid big">${photos.map(m=>tile(m)).join("")}</div>`:`<p class="muted small">No photos yet.</p>`}</section>
  <section class="sec"><div class="sechead"><h3>Videos (${videos.length})</h3></div>${videos.length?`<div class="album-grid big">${videos.map(m=>tile(m)).join("")}</div>`:`<p class="muted small">No videos yet.</p>`}</section>`;
}
async function vPlan(){
  if(!signedIn())return `<div class="empty">Sign in to see the events you're going to. <a class="btn primary" href="#signin" style="margin-top:12px">Sign in</a></div>`;
  S.events=await api.listEvents();S.plans=await api.myPlans();
  const going=S.events.filter(e=>e.my==="going"&&!isHost(e)),hosting=S.events.filter(e=>isHost(e)),inter=S.events.filter(e=>e.my==="interested");
  let h=`<div class="head"><h2>My plan</h2><p>Your events, tickets, when to leave home, and what to bring.</p></div>`;
  const pts=await api.myPoints();if(pts)h+=pointsCard(pts,true);
  const tix=(await api.myTickets()).filter(t=>t.events.date>=todayStr()).sort((a,b)=>a.events.date<b.events.date?-1:1);
  if(tix.length)h+=`<section class="sec"><div class="sechead"><h3>My tickets (${tix.length})</h3></div><div class="list">${tix.map(t=>`<a class="who tkrow" href="#ticket-${t.event_id}"><span><strong>${esc(t.events.title)}</strong><br><span class="muted small">${fmtDate(t.events.date)} · ${fmtTime(String(t.events.start_time||"").slice(0,5))} · ${esc(t.code)}</span></span><span class="btn small">Show ticket</span></a>`).join("")}</div></section>`;
  if(hosting.length)h+=`<section class="sec"><div class="sechead"><h3>Hosting (${hosting.length})</h3></div><div class="grid">${hosting.map(e=>eventCard(e,S.plans[e.id])).join("")}</div></section>`;
  h+=`<section class="sec"><div class="sechead"><h3>Going (${going.length})</h3></div>${going.length?`<div class="grid">${going.map(e=>eventCard(e,S.plans[e.id])).join("")}</div>`:`<div class="empty">Tap "I'm going" on an event and it appears here with a trip planner.</div>`}</section>`;
  if(inter.length)h+=`<section class="sec"><div class="sechead"><h3>Interested (${inter.length})</h3></div><div class="strip">${inter.map(miniEvent).join("")}</div></section>`;
  return h;
}
async function vMenu(){
  let h="";
  if(!signedIn())h+=`<section class="panel"><h3>You're not signed in</h3><p class="muted">Sign in with your email to RSVP, post, and plan your trip. No password needed.</p><div class="row"><a class="btn primary" href="#signin">Sign in</a></div></section>`;
  else{
    const p=S.profile;
    h+=`<section class="panel"><div class="row" style="gap:14px">${avatar(p,"big")}<div><h2>${esc(p.name||"Add your name")}</h2><p class="meta"><span>${esc(S.user.email||"")}</span><span class="badge brand">${esc(p.role)}</span></p></div></div></section>`;
    h+=pointsCard(await api.myPoints());
    h+=`<a class="panel menu-link" href="#people"><span>🤝 <b>People I've met</b><br><small class="muted">Connect with people at events, and see who you met where</small></span><span aria-hidden="true">›</span></a>`;
    h+=`<form class="panel" id="profileForm" novalidate><h3>Profile</h3><div class="photo-pick">${avatar(p,"xl")}<label class="f" style="flex:1">Profile photo<input name="photo" type="file" accept="image/*"><small class="muted">Square photos look best. ${(p.avatar_path)?"Choose a new one to replace it.":"Optional."}</small></label>${p.avatar_path?`<label class="check"><input type="checkbox" name="nophoto"><span>Remove my photo</span></label>`:""}</div><div class="form"><label class="f">Name<input name="name" maxlength="50" value="${esc(p.name)}" autocomplete="name"></label><label class="f">Home suburb<select name="suburb">${opts(SUBURBS.filter(s=>s!=="Online"),p.suburb,"Choose a suburb")}</select></label><label class="f wide">Bio<textarea name="bio" maxlength="200" placeholder="A line about you">${esc(p.bio||"")}</textarea></label></div><label class="switch"><span>Email me the day before an event I'm going to, with my leave-by time</span><input type="checkbox" name="notify_reminders" ${p.notify_reminders?"checked":""}></label><div class="row"><button class="btn primary small" type="submit">Save</button></div></form>`;
    if(api.hasComms)h+=`<section class="panel"><h3>${icon("user")} Communities</h3>${S.comms.length?`<div class="list">${S.comms.map(c=>`<a class="who" href="#community-${c.id}"><span class="comm-card"><span class="ci">${esc(initials(c.name))}</span><span><strong>${esc(c.name)}</strong><small>${c.role==="host"?"You host this community":"Member"}</small></span></span></a>`).join("")}</div>`:`<p class="muted small">Join your accommodation, club or group with its invite code to see their private events.</p>`}<div class="row"><a class="btn small primary" href="#communities">${S.comms.length?"Join or create":"Join a community"}</a></div></section>`;
    if(isOrganiser()){const mine=(S.events.length?S.events:await api.listEvents()).filter(e=>isHost(e));S.events=S.events.length?S.events:mine;h+=`<section class="panel"><h3>${icon("briefcase")} Organiser tools</h3><div class="row"><a class="btn primary small" href="#create">${icon("plus")}Create an event</a></div>${mine.length?`<div class="list">${mine.map(e=>`<div class="row between"><a class="who" href="#manage-${e.id}"><span><strong>${esc(e.title)}</strong><small>${fmtDate(e.date)} · ${num(e.going.length)} going${e.status==="pending"?" · awaiting approval":""}</small></span></a><a class="btn small" href="#manage-${e.id}">Manage</a></div>`).join("")}</div>`:`<p class="muted small">You haven't created an event yet.</p>`}</section>`;}
    if(isAdmin())h+=`<section class="panel"><h3>${icon("shield")} Admin</h3><p class="muted small">Approve photos and "Other" events, handle reports, and give people the organiser role.</p><div class="row"><a class="btn small primary" href="#owner">Owner dashboard</a><a class="btn small dark" href="#admin">Open the review queue</a></div></section>`;
  }
  h+=`<section class="panel"><h3>Appearance</h3><div class="row">${[["system","Match my device"],["light","Light"],["dark","Dark"]].map(t=>`<button class="chip" aria-pressed="${(PREFS.theme||"system")===t[0]}" data-act="theme" data-id="${t[0]}">${t[1]}</button>`).join("")}</div></section>`;
  h+=contactPanel();
  h+=`<section class="panel"><h3>About</h3><p class="muted small">RevelUp pilot, ${esc(CFG.city||"Sydney")}. Need help? <a href="mailto:support@getrevelup.com">support@getrevelup.com</a> · <a href="#privacy">Privacy and contact</a>${DEMO?` · <button class="link" data-act="demo-reset">Reset demo</button>`:""}</p>${signedIn()?`<div class="row"><button class="btn small" data-act="signout">Sign out</button></div>`:""}</section>`;
  return h;
}
async function vOwner(){
  if(!isAdmin())return `<div class="empty">Owner only.</div>`;
  const st=await api.ownerStats();const t=todayStr();
  const tile=(label,val,sub)=>`<div class="tile"><small>${label}</small><b>${num(val)}</b>${sub?`<span class="muted small">${sub}</span>`:""}</div>`;
  const up=st.events.filter(e=>e.date>=t),past=st.events.filter(e=>e.date<t).reverse();
  const evRow=e=>{const pct=e.capacity?Math.min(100,Math.round(e.people/e.capacity*100)):0;return `<div class="oe"><div class="row between"><a href="#event-${e.id}"><strong>${esc(e.title)}</strong></a><span class="muted small">${fmtDate(e.date)}${e.start?" · "+fmtTime(String(e.start).slice(0,5)):""}</span></div>
    <div class="muted small">${e.vis==="link"?"Invite only":e.vis==="private"?"Members only":"Public"} · host ${esc(e.host||"?")}</div>
    ${e.tickets||e.capacity?`<div class="pts-bar"><span style="width:${pct}%"></span></div><div class="small">${num(e.people)} ${e.capacity?`of ${num(e.capacity)} places`:"people"} · ${num(e.tickets)} tickets${e.arrived?` · ${num(e.arrived)} arrived`:""}${e.photos?` · ${num(e.photos)} photos`:""}</div>`:`<div class="small">${num(e.going)} going${e.photos?` · ${num(e.photos)} photos`:""}</div>`}
    <div class="row" style="margin-top:6px"><a class="btn small" href="#manage-${e.id}">Manage</a>${e.date>=t?`<a class="btn small ghost" href="#checkin-${e.id}">Check-in</a>`:""}</div></div>`;};
  const ago=d=>{const m=Math.round((Date.now()-new Date(d))/60000);return m<60?`${m} min ago`:m<1440?`${Math.round(m/60)} h ago`:`${Math.round(m/1440)} days ago`;};
  return `<p class="back"><a href="#menu">Menu</a></p><div class="head"><h2>Owner dashboard</h2><p>Everything happening in RevelUp, live. Updated ${new Date(st.as_of).toLocaleTimeString("en-AU",{hour:"numeric",minute:"2-digit"})}.</p></div>
  <div class="row" style="margin-bottom:12px"><button class="btn small" data-act="owner-refresh">Refresh</button>${st.events_waiting||st.photos_waiting?`<a class="btn small primary" href="#admin">Review queue (${st.events_waiting+st.photos_waiting})</a>`:`<a class="btn small ghost" href="#admin">Review queue</a>`}</div>
  <section class="panel"><h3>People</h3><div class="tiles">${tile("Members",st.users,`+${num(st.users_7d)} this week`)}${tile("Active this week",st.active_7d,"signed in")}${tile("Connections",st.connections)}</div></section>
  <section class="panel"><h3>Events and tickets</h3><div class="tiles">${tile("Upcoming events",st.events_upcoming)}${tile("Tickets",st.tickets,`${num(st.people)} people with guests`)}${tile("Checked in",st.checked_in)}${tile("Photos",st.photos)}</div></section>
  <section class="panel"><h3>Emails</h3><div class="tiles">${tile("Sent",st.emails_sent,"tickets, reminders, co-hosts")}${tile("Waiting",st.emails_waiting,st.emails_waiting?"sends within 10 min":"all sent")}</div><p class="muted small">Delivery details: <a href="https://resend.com/emails" target="_blank" rel="noopener">resend.com → Emails</a></p></section>
  <section class="panel"><h3>Upcoming events (${up.length})</h3>${up.length?up.map(evRow).join(""):`<p class="muted small">No upcoming events.</p>`}</section>
  ${past.length?`<section class="panel"><h3>Last 30 days</h3>${past.map(evRow).join("")}</section>`:""}
  <section class="panel"><h3>Newest members</h3><div class="list">${st.recent_users.map(u=>`<div class="item row between"><span><strong>${esc(u.name)}</strong>${u.role&&u.role!=="member"?` <span class="badge brand">${esc(u.role)}</span>`:""}<br><span class="muted small">${esc(u.email||"")}</span></span><span class="muted small">${ago(u.joined)}</span></div>`).join("")}</div><p class="muted small">Emails are private: never share or copy them elsewhere.</p></section>
  <section class="panel"><h3>Your accounts</h3><div class="row wrap"><a class="btn small" href="https://supabase.com/dashboard/project/lexwhdsjrpzpklnxngnc" target="_blank" rel="noopener">Supabase</a><a class="btn small" href="https://dash.cloudflare.com" target="_blank" rel="noopener">Cloudflare</a><a class="btn small" href="https://github.com/lou-mayian/RevelUp" target="_blank" rel="noopener">GitHub</a><a class="btn small" href="https://resend.com" target="_blank" rel="noopener">Resend</a></div></section>`;
}
async function vAdmin(){
  if(!isAdmin())return `<div class="empty">Admins only.</div>`;
  const q=S.queue=await api.adminQueue();
  let h=`<p class="back"><a href="#menu">Menu</a></p><div class="head"><h2>Review queue</h2><p>Nothing here shows to residents until you approve it.</p></div>`;
  h+=`<section class="panel"><h3>Photos and clips (${q.media.length})</h3>${q.media.length?`<div class="grid">${q.media.map(mediaCard).join("")}</div><div class="list">${q.media.map(m=>`<div class="row between"><span><strong>${esc(m.caption||m.kind)}</strong> <span class="muted small">by ${esc(m.name||"Someone")} · ${esc(m.event_title)}</span></span><span class="row"><button class="btn small dark" data-act="media-status" data-id="${m.id}" data-status="live">Approve</button><button class="btn small ghost" data-act="media-status" data-id="${m.id}" data-status="removed">Remove</button></span></div>`).join("")}</div>`:`<p class="muted small">Nothing waiting.</p>`}</section>`;
  h+=`<section class="panel"><h3>Events (${q.events.length})</h3>${q.events.length?`<div class="list">${q.events.map(e=>`<div class="item"><strong>${esc(e.title)} <span class="badge brand">${esc(catName(e))}</span></strong><span class="meta"><span>${fmtDate(e.date)}</span><span>${esc(e.venue)}</span><span>by ${esc(e.host_name)}</span></span><p>${esc(e.description)}</p><div class="row"><button class="btn small dark" data-act="event-status" data-id="${e.id}" data-status="live">Approve</button><button class="btn small ghost" data-act="event-status" data-id="${e.id}" data-status="removed">Decline</button><a class="btn small" href="#event-${e.id}">Open</a></div></div>`).join("")}</div>`:`<p class="muted small">Nothing waiting.</p>`}</section>`;
  h+=`<section class="panel"><h3>Reports (${q.reports.length})</h3>${q.reports.length?`<div class="list">${q.reports.map(r=>`<div class="item"><strong><span class="badge bad">${esc(r.reason)}</span> ${esc(r.kind)}</strong>${r.kind==="media"?(r.media?`<div class="rep-media">${mediaCard(r.media)}<p class="muted small">Posted by ${esc(r.media.name||"someone")} at <a href="#event-${r.media.event_id}">${esc(r.media.event_title||"an event")}</a></p></div>`:`<p class="muted small">This photo or clip has already been deleted. You can close this report.</p>`):""}${r.note?`<p>${esc(r.note)}</p>`:""}<div class="row">${r.kind==="event"?`<a class="btn small" href="#event-${r.target_id}">Open event</a><button class="btn small danger" data-act="event-status" data-id="${r.target_id}" data-status="removed" data-report="${r.id}">Remove event</button>`:r.kind==="media"?`<button class="btn small danger" data-act="media-status" data-id="${r.target_id}" data-status="removed" data-report="${r.id}">Remove media</button>`:`<button class="btn small danger" data-act="post-del" data-id="${r.target_id}" data-report="${r.id}">Delete post</button>`}<button class="btn small ghost" data-act="report-close" data-id="${r.id}">Keep it, close report</button></div></div>`).join("")}</div>`:`<p class="muted small">No open reports.</p>`}</section>`;
  h+=`<form class="panel" id="roleForm" novalidate><h3>Roles</h3><p class="muted small">The person must have signed in to RevelUp once before you can change their role.</p><div class="form"><label class="f">Email<input name="email" type="email" required placeholder="zara@example.com"></label><label class="f">Role<select name="role">${optsKV([["organiser","Organiser: can create and manage events"],["member","Member"],["admin","Admin: everything"]],"organiser")}</select></label></div><div class="row"><button class="btn small primary" type="submit">Set role</button></div></form>`;
  return h;
}
function vSignin(){
  if(signedIn())return `<div class="empty">You're signed in as ${esc(S.user.email||"")}. <a href="#events">Go to events</a></div>`;
  if(S.signin.sent)return `<section class="panel" style="max-width:480px;margin:0 auto"><h2>Check your email</h2><p class="muted">${S.signin.again?"We already sent":"We sent"} a sign-in email to <strong>${esc(S.signin.email)}</strong>. It can take up to a minute to arrive. Tap the link in it once, or type the code from the email here.</p><form id="codeForm" novalidate><label class="f">Code<input name="code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456"></label><p class="err" id="codeErr" hidden></p><div class="row" style="margin-top:10px"><button class="btn primary" type="submit">Sign in</button><button class="btn ghost" type="button" data-act="signin-reset">Use a different email</button></div></form><p class="muted small">No email after a minute? Check spam or Promotions. <button class="link" type="button" data-act="signin-again">Send another email</button></p></section>`;
  const ae=AUTH_ERR;AUTH_ERR="";
  return `${ae?`<div class="notice warn" style="max-width:480px;margin:0 auto 12px">${esc(ae)}</div>`:""}<section class="panel" style="max-width:480px;margin:0 auto"><h2>Sign in</h2><p class="muted">Type your email and we'll send you a link and a code. No password to remember.</p><form id="signinForm" novalidate><label class="f">Email<input name="email" type="email" required autocomplete="email" inputmode="email" placeholder="you@example.com" value="${esc(S.signin.email)}"></label><p class="err" id="signinErr" hidden></p><div class="row" style="margin-top:10px"><button class="btn primary" type="submit">Send me a link</button></div></form><p class="muted small">By signing in you agree to the <a href="#privacy">privacy note</a>. Trouble signing in? Email <a href="mailto:support@getrevelup.com">support@getrevelup.com</a>.${DEMO?" Demo mode: any email signs you in instantly as the admin.":""}</p></section>`;
}
function contactPanel(){
  const row=(e,t)=>`<li><a href="mailto:${e}@getrevelup.com">${e}@getrevelup.com</a> <span class="muted">· ${t}</span></li>`;
  return `<section class="panel"><h3>Contact RevelUp</h3><ul style="margin:0;padding-left:18px;line-height:1.8">${row("support","help with the app or signing in")}${row("tech","technical problems, bugs or something not working")}${row("finance","payments, refunds, donations and receipts")}${row("events","host your community's events on RevelUp")}${row("partners","charities, venues and sponsors")}${row("privacy","your data and your account")}${row("hello","anything else")}</ul></section>`;
}
function vPrivacy(){
  return `<p class="back"><a href="#menu">Menu</a></p><div class="head"><h2>Privacy</h2></div><section class="panel"><h3>What RevelUp keeps</h3><ul style="margin:0;padding-left:18px;color:var(--muted);line-height:1.7"><li>Your email, to sign you in and send reminders you've turned on.</li><li>The name, suburb and bio you choose to add.</li><li>Which events you said you're going to, your posts, and photos or clips you upload.</li><li>Your travel time and checklist for each event, visible only to you.</li></ul></section><section class="panel"><h3>Who sees what</h3><ul style="margin:0;padding-left:18px;color:var(--muted);line-height:1.7"><li>People who can see an event see your name if you're going and on your posts. Members-only events and their discussion are visible only to that community.</li><li>Members of a community you join can see you in its member list.</li><li>Event hosts see the RSVP list for their events.</li><li>Photos show publicly only after an admin approves them.</li><li>Your email is never shown to other residents.</li></ul></section><section class="panel"><h3>Your choices</h3><p class="muted">Turn reminders off in Menu. To see or delete your data, or your whole account, email <a href="mailto:privacy@getrevelup.com">privacy@getrevelup.com</a>. Data is stored with Supabase in Australia. Nothing is sold or shared with advertisers.</p></section>${contactPanel()}`;
}


/* ===================== communities ===================== */
const inviteLink=code=>location.href.split("#")[0]+"#join-"+encodeURIComponent(code);
function joinForm(code){return `<form class="panel" id="joinForm" novalidate><h3>Join with an invite code</h3><p class="muted small">Your host gives you the code, like SCAPE-4F2A. It unlocks the community's members-only events.</p><div class="row"><label class="f" style="flex:1;min-width:180px"><input name="code" class="codebox" maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="SCAPE-1234" value="${esc(code||"")}" aria-label="Invite code"></label><button class="btn primary" type="submit">Join</button></div><p class="err" id="joinErr" hidden></p></form>`;}
async function vCommunities(){
  if(!signedIn())return `<div class="joinhero"><small class="red">Communities</small><h2>Your people, your events</h2><p>Sign in, then join your accommodation, club or group with its invite code.</p><div class="row"><a class="btn primary" href="#signin">Sign in</a></div></div>`;
  if(!api.hasComms)return `<div class="empty">Communities are switched off until the admin runs the database update (update-1-communities.sql).</div>`;
  let h=`<p class="back"><a href="#menu">Menu</a></p><div class="head"><h2>Communities</h2><p>A community is a group like Scape. Its hosts post members-only events, and you join with an invite code.</p></div>`;
  h+=S.comms.length?`<section class="panel"><h3>Yours</h3><div class="list">${S.comms.map(c=>`<div class="row between"><a class="who" href="#community-${c.id}"><span class="comm-card"><span class="ci">${esc(initials(c.name))}</span><span><strong>${esc(c.name)}</strong><small>${c.role==="host"?"Host":"Member"}${c.description?" · "+esc(c.description):""}</small></span></span></a><a class="btn small" href="#community-${c.id}">Open</a></div>`).join("")}</div></section>`:"";
  h+=joinForm("");
  if(isOrganiser())h+=`<form class="panel" id="commForm" novalidate><h3>Start a community</h3><p class="muted small">You become its host and get an invite code to share.</p><div class="form"><label class="f">Name<input name="name" required maxlength="60" placeholder="e.g. Nuer Community Sydney"></label><label class="f">Short description<input name="description" maxlength="120" placeholder="Who it's for"></label></div><div class="row"><button class="btn primary small" type="submit">Create community</button></div></form>`;
  return h;
}
async function vCommunity(id){
  const c=S.comms.find(x=>x.id===id);
  if(!c)return `<div class="empty">You're not in that community. <a href="#communities">Join with an invite code</a></div>`;
  const host=c.role==="host"||isAdmin();
  const [members,all]=await Promise.all([api.communityMembers(id),api.listEvents()]);
  const evs=all.filter(e=>e.community_id===id&&(e.status==="live"||canManage(e)));
  const hosts=members.filter(m=>m.role==="host"),rest=members.filter(m=>m.role!=="host");
  let h=`<p class="back"><a href="#communities">Communities</a> · <a href="#events">Events</a></p>
  <section class="joinhero"><small class="red">${c.role==="host"?"You host this community":"You're a member"}</small><h2>${esc(c.name)}</h2>${c.description?`<p>${esc(c.description)}</p>`:""}<p>${num(members.length)} members · ${num(evs.length)} upcoming events</p>${host?`<div class="row"><a class="btn primary small" href="#create" data-act="set-filter" data-id="${c.id}">${icon("plus")}Create an event</a></div>`:""}</section>`;
  h+=`<section class="panel"><h3>Invite people</h3><p class="muted small">Anyone with this code or link can join and see members-only events. Share it only with ${esc(c.name)} people.</p><div class="row"><span class="codebox">${esc(c.invite_code)}</span><button class="btn small" data-act="copy-invite" data-id="${esc(c.invite_code)}">Copy invite link</button>${host?`<button class="btn small ghost" data-act="new-code" data-id="${c.id}">Make a new code</button>`:""}</div></section>`;
  h+=`<section class="sec"><div class="sechead"><h3>Upcoming events</h3></div>${evs.length?`<div class="grid">${evs.map(e=>eventCard(e,S.plans[e.id])).join("")}</div>`:`<div class="empty">No events yet.${host?` <a href="#create" data-act="set-filter" data-id="${c.id}">Create the first one</a>.`:""}</div>`}</section>`;
  h+=`<section class="panel"><h3>Members (${num(members.length)})</h3><div class="list">${hosts.map(u=>personRow(u,`<span class="badge brand">Host</span>`)).join("")}${rest.map(u=>personRow(u)).join("")}</div></section>`;
  if(host)h+=`<form class="panel" id="hostForm" data-id="${c.id}" novalidate><h3>Add a host</h3><p class="muted small">Hosts can create and manage this community's events, like Zara for Scape. They must have signed in once.</p><div class="row"><label class="f" style="flex:1;min-width:200px"><input name="email" type="email" required placeholder="zara@example.com" aria-label="Email"></label><button class="btn small primary" type="submit">Make host</button></div></form>`;
  h+=`<p class="small"><button class="link" data-act="leave-comm" data-id="${c.id}">Leave this community</button></p>`;
  return h;
}
function vJoin(code){
  code=decodeURIComponent(code||"").toUpperCase();
  if(!signedIn()){PENDING.set(code);return `<div class="joinhero" style="max-width:520px;margin:0 auto"><small class="red">You're invited</small><h2>Join on RevelUp</h2><p>Invite code <span class="codebox" style="color:#0A0A0A;background:#fff">${esc(code)}</span></p><p>Sign in with your email first. We'll add you to the community straight after.</p><div class="row"><a class="btn primary" href="#signin">Sign in to join</a></div></div>`;}
  return `<div style="max-width:520px;margin:0 auto">${joinForm(code)}</div>`;
}
async function joinWith(code){
  const r=await api.joinCommunity(code);
  if(!r||!r.ok)throw new Error((r&&r.message)||"Couldn't join.");
  PENDING.set("");S.comms=await api.myCommunities();S.filter=r.id;
  return r;
}

/* ===================== router ===================== */
const NAV=[["events","Events","events"],["watch","Watch","watch"],["plan","My plan","plan"],["menu","Menu","menu"]];
function withTimeout(p,ms){return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]);}
function route(){const h=(location.hash||"").replace(/^#/,"");return h||"events";}
function activeTab(r){if(/^album-/.test(r))return "watch";if(/^(ticket|checkin)-/.test(r))return "plan";if(r==="people"||r==="scan"||r==="owner"||/^connect-/.test(r))return "menu";if(/^e-/.test(r))return "events";if(/^(event|past)/.test(r))return "events";if(/^manage-/.test(r)||r==="create")return "plan";if(["admin","privacy","signin","communities"].includes(r)||/^(community|join)-/.test(r))return "menu";return r;}
function renderNav(r){
  const a=activeTab(r);
  document.getElementById("orgname").textContent=CFG.city||"Sydney";
  document.getElementById("desknav").innerHTML=NAV.map(n=>`<a href="#${n[0]}"${a===n[0]?' aria-current="page"':""}>${n[1]}</a>`).join("")+(canCreate()?`<a class="btn primary small" href="#create">${icon("plus")}Create</a>`:"");
  const bb=NAV.map(n=>`<a href="#${n[0]}"${a===n[0]?' aria-current="page"':""}>${icon(n[2])}${n[1]}</a>`);
  if(canCreate())bb.splice(2,0,`<a class="fab" href="#create" aria-label="Create an event"><span class="k">${icon("plus")}</span></a>`);
  document.getElementById("bottombar").innerHTML=bb.join("");
  document.getElementById("topactions").innerHTML=signedIn()?`<a class="iconbtn" href="#menu" aria-label="Menu">${avatar(S.profile,"tiny")}</a>`:`<a class="btn small primary" href="#signin">Sign in</a>`;
  document.getElementById("banner").innerHTML=DEMO?`<div class="notice warn">Demo mode: sample data on this phone only. Add the Supabase keys in config.js to make it real.</div>`:"";
}
let seq=0;
async function render(){
  const my=++seq,r=route();
  if(signedIn()&&api.hasComms){try{S.comms=await withTimeout(api.myCommunities(),8000);}catch(e){S.comms=S.comms||[];}}else S.comms=[];
  if(my!==seq)return;
  const pend=PENDING.get();
  const pl=PENDING_LINK.get();if(signedIn()&&pl&&!r.startsWith("e-")){PENDING_LINK.set("");location.hash="#e-"+pl;return;}
  if(!r.startsWith("checkin-")&&r!=="scan")stopScan();
  if(!r.startsWith("live-"))stopLive();
  const nx=PENDING_NEXT.get();if(signedIn()&&nx&&r!==nx){PENDING_NEXT.set("");location.hash="#"+nx;return;}
  if(signedIn()&&pend&&api.hasComms&&!r.startsWith("join-")){try{const j=await joinWith(pend);toast(`Welcome to ${j.name}! Their events are now in your list.`);}catch(e){PENDING.set("");toast(e.message);}}
  renderNav(r);
  if(!r.startsWith("event-"))api.unsubscribe();
  const app=document.getElementById("app");
  const slow=setTimeout(()=>{if(my===seq)app.innerHTML=`<div class="empty">Loading…</div>`;},400);
  try{
    let h;
    if(r==="watch")h=await vWatch();else if(r==="plan")h=await vPlan();else if(r==="menu")h=await vMenu();else if(r==="admin")h=await vAdmin();else if(r==="owner")h=await vOwner();
    else if(r==="create")h=vCreate();else if(r==="signin")h=vSignin();else if(r==="privacy")h=vPrivacy();else if(r==="past")h=await vPast();else if(r==="communities")h=await vCommunities();
    else if(r.startsWith("community-"))h=await vCommunity(r.slice(10));else if(r.startsWith("album-"))h=await vAlbum(r.slice(6));else if(r.startsWith("join-"))h=vJoin(r.slice(5));
    else if(r.startsWith("event-"))h=await vEvent(r.slice(6));else if(r.startsWith("e-"))h=await vInvite(r.slice(2));else if(r.startsWith("ticket-"))h=await vTicket(r.slice(7));else if(r.startsWith("checkin-"))h=await vCheckin(r.slice(8));else if(r==="people")h=await vPeople();else if(r==="scan")h=vScan();else if(r.startsWith("connect-"))h=await vConnect(r.slice(8));else if(r.startsWith("manage-"))h=await vManage(r.slice(7));else if(r.startsWith("live-"))h=await vLiveScreen(r.slice(5));else if(r.startsWith("post-"))h=await vPost(r.slice(5));
    else h=await vEvents();
    clearTimeout(slow);if(my!==seq)return;app.innerHTML=h;
  }catch(err){clearTimeout(slow);if(my!==seq)return;app.innerHTML=`<div class="empty">Something went wrong: ${esc(err.message||err)}<br><br><a class="btn" href="#events">Back to events</a></div>`;}
}
function go(h){if(route()===h)render();else location.hash=h;}

/* ===================== dialogs ===================== */
const dlg=document.getElementById("dlg"),dlgBody=document.getElementById("dlgBody");
function openDlg(html){dlgBody.innerHTML=html;if(!dlg.open){try{dlg.showModal();}catch(e){dlg.setAttribute("open","");}}}
function closeDlg(){dlgBody.innerHTML="";if(dlg.open){try{dlg.close();}catch(e){dlg.removeAttribute("open");}}}
dlg.addEventListener("click",e=>{if(e.target===dlg)closeDlg();});
const dlgHead=t=>`<div class="row"><h3>${t}</h3><button type="button" class="btn small x" data-act="close">Close</button></div>`;
const safeName=t=>String(t||"revelup").replace(/[^\w\- ]+/g,"").trim().replace(/\s+/g,"-").slice(0,40)||"revelup";
const extOf=m=>{const x=String(m.path||"").split("?")[0].split(".").pop().toLowerCase();return /^[a-z0-9]{2,5}$/.test(x)&&x!==String(m.path||"").toLowerCase()?x:(m.kind==="video"?"mp4":"jpg");};
function saveBlob(blob,fname){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=fname;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},3000);}
async function fetchBlob(url){const r=await fetch(url);if(!r.ok)throw new Error("Couldn't download that file. Refresh the page and try again.");return r.blob();}
let ZIPLIB=null;
function loadZip(){if(window.JSZip)return Promise.resolve(window.JSZip);if(ZIPLIB)return ZIPLIB;ZIPLIB=new Promise((ok,no)=>{const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";sc.onload=()=>ok(window.JSZip);sc.onerror=()=>{ZIPLIB=null;no(new Error("Couldn't load the zip tool. Check your internet and try again."));};document.head.appendChild(sc);});return ZIPLIB;}
function findMedia(id){const all=[].concat(S.media||[],S.detail?S.detail.media:[],S.queue?S.queue.media:[]);return all.find(m=>m.id===id);}
function viewMedia(id){const m=findMedia(id);if(!m)return;const ids=S.albumIds||[],k=ids.indexOf(id),prev=k>0?ids[k-1]:"",next=k>=0&&k<ids.length-1?ids[k+1]:"";const nav=ids.length>1&&k>=0?`<div class="row between viewer-nav"><button class="btn small" data-act="view-media" data-id="${prev}" ${prev?"":"disabled"}>‹ Previous</button><span class="muted small">${k+1} of ${ids.length}</span><button class="btn small" data-act="view-media" data-id="${next}" ${next?"":"disabled"}>Next ›</button></div>`:"";const body=m.url?(m.kind==="video"?`<div class="viewer"><video src="${esc(m.url)}" controls autoplay playsinline></video></div>`:`<div class="viewer"><img src="${esc(m.url)}" alt="${esc(m.caption)}"></div>`):`<div class="poster" style="${hues(200)};aspect-ratio:16/9;border-radius:12px"><span class="tag">Demo item, no real file</span></div>`;openDlg(`${dlgHead(esc(m.caption||(m.kind==="video"?"Clip":"Photo")))}${body}<div class="meta"><span>by ${esc(m.name||"Someone")}</span>${m.event_title?`<a href="#album-${m.event_id}" data-act="close-go">${esc(m.event_title)} album</a>`:""}</div>${nav}${signedIn()?`<div class="row">${m.url?`<button class="btn small" data-act="dl-media" data-id="${m.id}">Download</button>`:""}<button class="btn small ghost" data-act="report" data-kind="media" data-id="${m.id}">Report</button></div>`:""}`);}
function reportDlg(kind,id){const reasons=kind==="event"?["Not a real event","Unsafe","Hateful or excludes people","Wrong details or scam","Other"]:["Someone did not agree to appear","A child appears","Offensive or unsafe","Not from this event","Other"];openDlg(`<form id="repForm" data-kind="${kind}" data-id="${id}" novalidate style="display:flex;flex-direction:column;gap:12px">${dlgHead("Report")}<label class="f">What is wrong?<select name="reason">${opts(reasons,reasons[0])}</select></label><label class="f">Anything we should know (optional)<textarea name="note" maxlength="300"></textarea></label><div class="row"><button class="btn primary" type="submit">Send report</button></div></form>`);}
function fail(id,msg){const el=document.getElementById(id);if(el){el.textContent=msg;el.hidden=false;}else toast(msg);}
async function run(fn,okMsg){if(S.busy)return;S.busy=true;try{await fn();if(okMsg)toast(okMsg);}catch(err){toast(err.message||String(err));}finally{S.busy=false;}}

/* ===================== events ===================== */
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act,id=b.dataset.id;
  if(a==="close"){closeDlg();}
  else if(a==="close-go"){closeDlg();}
  else if(a==="signin-again"){const wait=30000-(Date.now()-(S.signin.at||0));if(wait>0){toast(`Please wait ${Math.ceil(wait/1000)} more seconds, then tap again.`);return;}
    run(async()=>{try{await api.signIn(S.signin.email);}catch(err){if(!/after \d+ seconds|rate limit|security purposes/i.test(err.message||""))throw err;}S.signin.at=Date.now();S.signin.again=false;render();},"New email sent.");}
  else if(a==="album-add"){const inp=document.getElementById("albumFile");if(inp){inp.value="";inp.click();}}
  else if(a==="filter"){S.filter=id||"";render();}
  else if(a==="set-filter"){S.filter=id||"";}
  else if(a==="copy-invite"){copyText(inviteLink(id),"Invite link copied. Send it to people in your community.");}
  else if(a==="new-code"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again: the old code stops working";return;}run(async()=>{await api.newInviteCode(id);await render();},"New code made. The old one no longer works.");}
  else if(a==="leave-comm"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again to leave";return;}run(async()=>{await api.leaveCommunity(id);S.filter="";go("communities");},"You left the community.");}
  else if(a==="theme"){PREFS.theme=id;savePrefs();applyTheme();render();}
  else if(a==="copy-link"){const e0=(S.detail&&S.detail.ev.id===id)?S.detail.ev:(S.events||[]).find(x=>x.id===id);
    if(e0&&e0.vis==="link"){if(!S.invite||S.invite.id!==id){toast("This event is invite only. Ask the host to send the link to your friend.");return;}const url=inviteUrl(id,S.invite.tok),text=inviteText(e0);
      if(navigator.share){navigator.share({title:e0.title,text,url}).catch(()=>{});}else copyText(text+" "+url,"Invite link copied. Paste it in WhatsApp or a message.");return;}
    copyText(location.href.split("#")[0]+"#event-"+id,"Link copied. Send it to anyone you want there.");}
  else if(a==="new-link"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again: the old link stops working for new people";return;}run(async()=>{S.invite={id,tok:await api.eventLink(id,true)};await render();},"New invite link made. People who already opened the old one keep access.");}
  else if(a==="ticket-dlg"){if(!signedIn()){go("signin");return;}const e0=S.detail&&S.detail.ev;if(e0)ticketDlg(e0,S.myTicket);}
  else if(a==="ticket-cancel"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again to cancel your ticket";return;}run(async()=>{await api.cancelTicket(id);closeDlg();go("event-"+id);},"Ticket cancelled. Your place is free for someone else.");}
  else if(a==="cal"){const e0=S.detail&&S.detail.ev;if(!e0)return;openDlg(`${dlgHead("Add to calendar")}<p class="muted small">${esc(e0.title)} · ${fmtDate(e0.date)} · ${fmtTime(e0.start)}</p><div class="row"><a class="btn primary" href="${esc(gcalLink(e0))}" target="_blank" rel="noopener">Google Calendar</a><button class="btn" data-act="ics" data-id="${e0.id}">Apple or Outlook</button></div><p class="muted small">On Android, choose Google Calendar.</p>`);}
  else if(a==="dl-media"){const m=findMedia(id);if(!m||!m.url){toast("Open the event album to download this.");return;}const lbl=b.textContent;b.disabled=true;b.textContent="Downloading…";
    run(async()=>{const blob=await fetchBlob(m.url);saveBlob(blob,`${safeName(m.event_title||(S.detail&&S.detail.ev.title))}-${String(m.id).slice(0,6)}.${extOf(m)}`);},"Saved. Look in your Downloads folder or Gallery.").then(()=>{b.disabled=false;b.textContent=lbl;});}
  else if(a==="dl-all"){const dt=S.detail;if(!dt||dt.ev.id!==id)return;const photos=dt.media.filter(m=>m.kind==="image"&&m.url&&S.albumIds&&S.albumIds.includes(m.id));if(!photos.length){toast("No photos to download yet.");return;}
    b.disabled=true;const lbl=b.textContent;
    run(async()=>{const Z=await loadZip();const zip=new Z();const base=safeName(dt.ev.title);let n=0,failed=0;
      for(const m of photos){n++;b.textContent=`Getting ${n} of ${photos.length}…`;try{zip.file(`${base}-${String(n).padStart(3,"0")}.${extOf(m)}`,await fetchBlob(m.url));}catch(x){failed++;}}
      if(failed===photos.length)throw new Error("Couldn't download the photos. Refresh the page and try again.");
      b.textContent="Making the zip…";const blob=await zip.generateAsync({type:"blob",compression:"STORE"});saveBlob(blob,`${base}-photos.zip`);
      if(failed)toast(`Saved ${photos.length-failed} photos. ${failed} couldn't be downloaded.`);},`Saved ${photos.length} photos as a zip in your Downloads folder.`).then(()=>{b.disabled=false;b.textContent=lbl;});}
  else if(a==="ics"){const e0=S.detail&&S.detail.ev;if(e0)icsDownload(e0);}
  else if(a==="owner-refresh"){render();}
  else if(a==="lw-full"){const el=document.getElementById("lw");try{(document.fullscreenElement?document.exitFullscreen():el.requestFullscreen()).catch(()=>{});}catch(x){}}
  else if(a==="lw-comp"){const next=!LW_CFG.competition?[true,1]:LW_CFG.top_n===1?[true,3]:[false,3];run(async()=>{await api.liveConfigSet(LW_CFG.ev,next[0],next[1]);LW_CFG.competition=next[0];LW_CFG.top_n=next[1];b.textContent=lwCompLabel();document.getElementById("lwRevealBtn").hidden=!LW_CFG.competition;},next[0]?`Competition on: the top ${next[1]===1?"photo":"3 photos"} will be kept for the reveal.`:"Competition off: plain showcase.");}
  else if(a==="lw-reveal"){run(async()=>{const ws=await api.liveWinners(LW_CFG.ev);const box=document.getElementById("lwWin");const medals=["🥇","🥈","🥉"];
      box.innerHTML=`<div class="lw-win-in"><h2>🏆 ${ws.length>1?"And the winners are…":"And the winner is…"}</h2>${ws.length?`<div class="lw-win-row">${ws.map((w,i)=>`<figure class="lw-w lw-w${i}"><span class="lw-medal">${medals[i]}</span><img src="${esc(w.url)}" alt="" draggable="false"><figcaption>${w.name?esc(w.name)+" · ":""}${w.score} reaction${w.score===1?"":"s"}</figcaption></figure>`).join("")}</div>`:`<p>No votes yet. Keep reacting! 😂</p>`}<div class="row"><button class="btn small" data-act="lw-win-close">Close</button><button class="btn small" data-act="lw-end">End competition and delete photos</button></div></div>`;
      box.hidden=false;});}
  else if(a==="lw-win-close"){document.getElementById("lwWin").hidden=true;}
  else if(a==="lw-end"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again to end";return;}run(async()=>{await api.liveEnd(LW_CFG.ev);LW_CFG.competition=false;document.getElementById("lwWin").hidden=true;const cb=document.getElementById("lwCompBtn");if(cb)cb.textContent=lwCompLabel();document.getElementById("lwRevealBtn").hidden=true;},"Competition ended. Kept photos are being deleted.");}
  else if(a==="lw-timers"){try{localStorage.setItem("lwTimers",LW_TIMERS()?"0":"1");}catch(x){}b.textContent=LW_TIMERS()?"Hide timers":"Show timers";}
  else if(a==="lp-camera"){document.getElementById("lpCam").click();}
  else if(a==="lp-gallery"){document.getElementById("lpGal").click();}
  else if(a==="lp-frame"){ED.frame=b.dataset.f;document.querySelectorAll('[data-act="lp-frame"]').forEach(x=>x.classList.toggle("on",x===b));edDraw();}
  else if(a==="lp-sticker"){if(!ED||!ED.img)return;const L=edLayout();const n=ED.stickers.length;ED.stickers.push({e:b.dataset.s,x:L.x+L.w*(0.3+0.4*((n*37)%10)/10),y:L.y+L.h*(0.3+0.3*((n*53)%10)/10),size:Math.round(L.w/6)});edDraw();}
  else if(a==="lp-undo"){if(ED&&ED.stickers.length){ED.stickers.pop();edDraw();}}
  else if(a==="lp-reset"){render();}
  else if(a==="lp-post"){const c=document.getElementById("lpCanvas");if(!c||!ED||!ED.img)return;b.disabled=true;b.textContent="Posting…";
    run(async()=>{const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",0.85));await api.livePost(ED.ev,blob,(document.getElementById("lpShowName")||{}).checked);render();},"It's on the big screen! 🎉 It disappears in 5 minutes.").then(()=>{if(b.isConnected){b.disabled=false;b.textContent="Post to the screen";}});}
  else if(a==="lp-react"){api.liveReact(id,b.dataset.e).then(()=>{b.classList.add("pop");setTimeout(()=>b.classList.remove("pop"),400);}).catch(x=>toast(x.message||String(x)));}
  else if(a==="lp-remove"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again";return;}run(async()=>{await api.liveRemove(id);render();},"Removed from the screen and deleted.");}
  else if(a==="my-code"){if(!signedIn()){go("signin");return;}run(showMyCode);}
  else if(a==="go-scan"){closeDlg();go("scan");}
  else if(a==="conn-remove"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again";return;}run(async()=>{await api.removeConnection(id);await render();},"Connection removed.");}
  else if(a==="cohost-remove"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again to remove";return;}run(async()=>{await api.removeCohost(id,b.dataset.uid);await render();},"Co-host removed.");}
  else if(a==="checkin-do"||a==="checkin-undo"){run(async()=>{await api.checkIn(id,b.dataset.code,a==="checkin-undo");await render();},a==="checkin-do"?"Checked in.":"Check-in undone.");}
  else if(a==="copy-tix"){const act=(S.tix||[]).filter(t=>t.status==="active");const fc={};act.forEach(t=>(t.food||[]).forEach(f=>{fc[f]=(fc[f]||0)+1;}));const lines=act.map(t=>`${t.name||"Someone"}${t.guests?" + "+t.guests:""}${(t.food||[]).length?" ("+t.food.map(foodName).join(", ")+")":""}${t.food_note?" - "+t.food_note:""}`);const total=act.reduce((n,t)=>n+1+(t.guests||0),0);copyText(lines.join("\n")+`\n\nTotal people: ${total}`+(Object.keys(fc).length?"\nFood: "+Object.keys(fc).map(f=>foodName(f)+" "+fc[f]).join(", "):""),"Guest list copied.");}
  else if(a==="copy-list"){const dt=S.detail;if(dt)copyText(dt.ev.going.map(u=>u.name||"Someone").join("\n"),"Names copied.");}
  else if(a==="view-media"){viewMedia(id);}
  else if(a==="report"){reportDlg(b.dataset.kind,id);}
  else if(a==="signout"){run(async()=>{await api.signOut();go("events");},"Signed out");}
  else if(a==="signin-reset"){S.signin={sent:false,email:""};render();}
  else if(a==="demo-reset"){location.reload();}
  else if(a==="rsvp"){if(!signedIn()){go("signin");return;}const status=b.dataset.status||null;run(async()=>{const cur=S.events.find(x=>x.id===id)||(S.detail&&S.detail.ev.id===id?S.detail.ev:null);const next=cur&&cur.my===status?null:status;await api.setRsvp(id,next);await render();if(next==="going")toast("You're going. Find it under My plan with a trip planner.");else if(next==="interested")toast("Marked as interested.");else toast("RSVP removed.");});}
  else if(a==="post-del"){run(async()=>{await api.deletePost(id);if(b.dataset.report)await api.closeReport(b.dataset.report);await render();},"Post deleted");}
  else if(a==="run-edit"){const f=document.getElementById("runForm");if(!f)return;f.dataset.edit=id;f.t.value=b.dataset.t;f.what.value=b.dataset.what;f.who.value=b.dataset.who;document.getElementById("runBtn").textContent="Save";document.getElementById("runCancel").hidden=false;f.scrollIntoView({behavior:"smooth",block:"center"});f.what.focus();}
  else if(a==="run-cancel"){const f=document.getElementById("runForm");delete f.dataset.edit;f.reset();document.getElementById("runBtn").textContent="Add";b.hidden=true;}
  else if(a==="run-del"){run(async()=>{await api.deleteRun(id);await render();});}
  else if(a==="task-toggle"||a==="task-del"){run(async()=>{const plan=S.plan||defaultPlan();const i=Number(b.dataset.i);if(a==="task-toggle"){if(plan.tasks[i])plan.tasks[i].done=!plan.tasks[i].done;}else plan.tasks.splice(i,1);await api.savePlan(id,plan);await render();});}
  else if(a==="media-status"){run(async()=>{await api.setMediaStatus(id,b.dataset.status);if(b.dataset.report)await api.closeReport(b.dataset.report);await render();},b.dataset.status==="live"?"Approved. It's now in Watch and on the event page.":"Removed.");}
  else if(a==="event-status"){run(async()=>{await api.setEventStatus(id,b.dataset.status);if(b.dataset.report)await api.closeReport(b.dataset.report);await render();},b.dataset.status==="live"?"Event approved and listed.":"Event removed.");}
  else if(a==="report-close"){run(async()=>{await api.closeReport(id);await render();},"Report closed.");}
  else if(a==="cancel-event"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again to confirm cancelling";return;}run(async()=>{await api.setEventStatus(id,"removed");go("events");},"Event cancelled.");}
});
document.addEventListener("change",ev=>{const t=ev.target;if(t&&(t.id==="lpCam"||t.id==="lpGal")&&t.files&&t.files[0]){edLoad(t.files[0]);t.value="";}});
document.addEventListener("change",e=>{
  const t=e.target;if(!t||t.id!=="albumFile")return;
  const files=[...(t.files||[])];if(!files.length)return;
  const big=files.find(f=>f.size>100*1024*1024);if(big){toast(`"${big.name}" is over 100 MB. Trim the clip and try again.`);return;}
  S.toUpload={eventId:t.dataset.id,files};
  const n=files.length,v=files.filter(f=>f.type.indexOf("video/")===0).length;
  const thumbs=files.slice(0,8).map(f=>f.type.indexOf("image/")===0?`<span class="pk"><img src="${URL.createObjectURL(f)}" alt=""></span>`:`<span class="pk vid"><span class="mini-play"></span></span>`).join("");
  openDlg(`${dlgHead("Add to the album")}<div class="peek static">${thumbs}</div><p>${n} file${n>1?"s":""} chosen${v?` (${v} video${v>1?"s":""})`:""}.</p><form id="albumUpload" novalidate><label class="check"><input type="checkbox" name="ok"><span>Everyone recognisable agreed to be shown, and nobody under 18 appears.</span></label><div class="row" style="margin-top:10px"><button class="btn primary" type="submit" id="albumUpBtn">Upload ${n>1?n+" files":""}</button><button class="btn ghost" type="button" data-act="close">Cancel</button></div></form><p class="muted small">Photos show in the album once the host or admin approves them.</p>`);
});
document.addEventListener("submit",e=>{
  const f=e.target;e.preventDefault();const d=n=>{const el=f.elements[n];return el?String(el.value||"").trim():"";};const checked=n=>!!(f.elements[n]&&f.elements[n].checked);
  if(f.id==="signinForm"){const email=d("email");if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){fail("signinErr","Please enter a valid email address.");return;}
    const btn=f.querySelector('button[type="submit"]');if(btn){btn.disabled=true;btn.textContent="Sending…";}
    run(async()=>{let r;
      try{r=await api.signIn(email);}
      catch(err){ // asked again within a few seconds: the first email is already on its way
        if(/after \d+ seconds|rate limit|over_email_send_rate_limit|security purposes/i.test(err.message||"")){r="sent";S.signin={sent:true,email,again:true,at:Date.now()};render();return;}
        if(btn){btn.disabled=false;btn.textContent="Send me a link";}throw err;}
      S.signin={sent:r!=="demo",email,at:Date.now()};if(r==="demo"){go("events");toast("Demo sign-in. You're the admin here.");}else render();});}
  else if(f.id==="codeForm"){const code=d("code").replace(/\s/g,"");if(code.length<6){fail("codeErr","Enter the full code from the email (all the digits).");return;}run(async()=>{await api.verifyCode(S.signin.email,code);S.signin={sent:false,email:""};go("events");},"Signed in.");}
  else if(f.id==="profileForm"){if(!d("name")){toast("Please add your name.");return;}const photo=f.elements.photo&&f.elements.photo.files&&f.elements.photo.files[0];const noPhoto=f.elements.nophoto&&f.elements.nophoto.checked;run(async()=>{const extra={};if(photo)extra.avatar_path=await api.uploadImage(await shrinkImage(photo,600),"avatar");else if(noPhoto)extra.avatar_path="";await api.saveProfile(Object.assign(extra,{name:d("name"),suburb:d("suburb"),bio:d("bio"),notify_reminders:f.elements.notify_reminders?checked("notify_reminders"):(S.profile?S.profile.notify_reminders:true)}));await render();},"Profile saved");}
  else if(f.id==="postForm"||f.id==="announceForm"){if(!d("text"))return;if(!myName()){toast("Add your name in Menu first so people know who posted.");return;}run(async()=>{await api.addPost(f.dataset.id,d("text"));await render();},"Posted");}
  else if(f.id==="travelForm"){run(async()=>{const plan=S.plan||defaultPlan();plan.travel_from=d("travel_from");plan.mode=d("mode")||"drive";plan.minutes=Number(d("minutes"))||0;await api.savePlan(f.dataset.id,plan);await render();},"Travel saved");}
  else if(f.id==="taskForm"){if(!d("t"))return;run(async()=>{const plan=S.plan||defaultPlan();plan.tasks.push({t:d("t"),done:false});await api.savePlan(f.dataset.id,plan);await render();});}
  else if(f.id==="ticketForm"){const nm=d("myname");if(f.elements.myname&&!nm){toast("Please add your name so the host knows who's coming.");return;}const food=[...f.querySelectorAll('input[name="food"]:checked')].map(x=>x.value);const guests=Number(d("guests"))||0;const btn=document.getElementById("ticketBtn");const label=btn?btn.textContent:"";if(btn){btn.disabled=true;btn.textContent="One moment…";}
    run(async()=>{if(nm)await api.saveProfile({name:nm});await api.getTicket(f.dataset.id,guests,food,d("note"));closeDlg();go("ticket-"+f.dataset.id);},api.demo?"Your ticket is ready.":"Your ticket is ready. We've also emailed it to you.").then(()=>{if(btn&&btn.isConnected){btn.disabled=false;btn.textContent=label;}});}
  else if(f.id==="cohostForm"){const em=d("email");if(!em||!/@/.test(em)){toast("Type their email address.");return;}run(async()=>{const nm=await api.addCohost(f.dataset.id,em);await render();toast(`${nm} is now a co-host. They'll see "Check in at the door" on the event page.`);});}
  else if(f.id==="connectForm"){const ev=d("ev"),place=d("place");run(async()=>{const nm=await api.connectWith(f.dataset.code,ev||null,ev?"":place);go("people");toast(`You're connected with ${nm}! +5 points 🎉`);});}
  else if(f.id==="codeForm"){const c=(d("code")||"").replace(/\s/g,"").toUpperCase();if(!c){toast("Type their code.");return;}go("connect-"+c);}
  else if(f.id==="sharesForm"){run(async()=>{await api.saveShares({whatsapp:d("whatsapp"),instagram:d("instagram"),linkedin:d("linkedin")});},"Saved. Only people you connect with can see these.");}
  else if(f.id==="checkinForm"){const code=d("code");if(!code)return;doCheckin(f.dataset.id,code);f.reset();}
  else if(f.id==="runForm"){if(!d("t")||!d("what")){toast("Add a time and what happens.");return;}const r={t:d("t"),what:d("what"),who:d("who")};run(async()=>{if(f.dataset.edit)await api.updateRun(f.dataset.edit,r);else await api.addRun(f.dataset.id,r);await render();},f.dataset.edit?"Programme updated.":"");}
  else if(f.id==="albumUpload"){if(!f.elements.ok.checked){toast("Please tick the box about consent.");return;}const job=S.toUpload;if(!job)return;const btn=document.getElementById("albumUpBtn");btn.disabled=true;
    run(async()=>{let done=0;for(const file of job.files){btn.textContent=`Uploading ${done+1} of ${job.files.length}…`;const f2=file.type.indexOf("image/")===0?await shrinkImage(file,2000):file;await api.uploadMedia(job.eventId,f2,"");done++;}S.toUpload=null;closeDlg();await render();},`Uploaded ${job.files.length} file${job.files.length>1?"s":""}. They show once the host or admin approves them.`).then(()=>{btn.disabled=false;});}
  else if(f.id==="mediaForm"){const file=f.elements.file&&f.elements.file.files&&f.elements.file.files[0];if(!file){toast("Choose a photo or clip first.");return;}if(!checked("ok")){toast("Please tick the box about consent.");return;}if(file.size>100*1024*1024){toast("That file is over 100 MB. Trim the clip and try again.");return;}const btn=document.getElementById("mediaBtn");if(btn){btn.disabled=true;btn.textContent="Uploading…";}run(async()=>{await api.uploadMedia(f.dataset.id,file,d("caption"));await render();},"Uploaded. It shows once the host or admin approves it.").then(()=>{if(btn){btn.disabled=false;btn.textContent="Upload for review";}});}
  else if(f.id==="createForm"){const p=readEventForm(f);if(!p.title||!p.cat||!p.date||!p.start||!p.venue){fail("createErr","Please fill in the name, type, date, start time and venue.");return;}if(!checked("ok")){fail("createErr","Please tick the box to confirm.");return;}if(!p.community_id&&!isOrganiser()){fail("createErr","Choose the community this event is for.");return;}if(p.tickets_on&&p.price>0){fail("createErr","Paid tickets are coming soon. For now set the price to 0, or untick \"Use tickets\".");return;}p.status=(p.cat==="other"&&p.vis==="public"&&!isAdmin())?"pending":"live";const coverFile=f.elements.cover&&f.elements.cover.files&&f.elements.cover.files[0];run(async()=>{const id=await api.createEvent(p);if(coverFile){try{await api.setEventCover(id,await api.uploadImage(await shrinkImage(coverFile),"flyer"));}catch(err){toast("Event created, but the flyer didn't upload: "+err.message);}}go("manage-"+id);},p.status==="pending"?"Created. It will show once the admin approves it.":"Your event is live. Share the link.");}
  else if(f.id==="editForm"){const p=readEventForm(f);if(!p.title||!p.date||!p.start||!p.venue){fail("editErr","Name, date, start time and venue are required.");return;}if(p.tickets_on&&p.price>0){fail("editErr","Paid tickets are coming soon. For now set the price to 0, or untick \"Use tickets\".");return;}const coverFile=f.elements.cover&&f.elements.cover.files&&f.elements.cover.files[0];const noCover=f.elements.nocover&&f.elements.nocover.checked;run(async()=>{await api.updateEvent(f.dataset.id,p);if(coverFile)await api.setEventCover(f.dataset.id,await api.uploadImage(await shrinkImage(coverFile),"flyer"));else if(noCover)await api.setEventCover(f.dataset.id,"");await render();},"Details saved");}
  else if(f.id==="joinForm"){const code=d("code").toUpperCase();if(code.length<4){fail("joinErr","Type the invite code your host gave you.");return;}run(async()=>{try{const j=await joinWith(code);go("community-"+j.id);toast(`Welcome to ${j.name}!`);}catch(err){fail("joinErr",err.message);}});}
  else if(f.id==="commForm"){if(!d("name")){toast("Give the community a name.");return;}run(async()=>{const c=await api.createCommunity(d("name"),d("description"));S.comms=await api.myCommunities();go("community-"+c.id);},"Community created. Share the invite code.");}
  else if(f.id==="hostForm"){const email=d("email");if(!email)return;run(async()=>{const msg=await api.setCommunityHost(f.dataset.id,email);f.reset();await render();toast(msg||"Done");});}
  else if(f.id==="repForm"){run(async()=>{await api.report(f.dataset.kind,f.dataset.id,d("reason"),d("note"));closeDlg();},"Thanks. The admin will look at it.");}
  else if(f.id==="roleForm"){const email=d("email");if(!email)return;run(async()=>{const msg=await api.setRole(email,d("role"));toast(msg||"Done");f.reset();});}
});
window.addEventListener("hashchange",()=>{closeDlg();render();window.scrollTo(0,0);});

/* ===================== boot ===================== */
applyTheme();
let AUTH_ERR="";
(function(){const h=location.hash||"";if(/error_code=|error_description=|[#&]error=/.test(h)){
  AUTH_ERR=/otp_expired|expired|invalid/i.test(decodeURIComponent(h))?"That sign-in link has already been used or has expired. Each link works once. Type your email below and we'll send a fresh one.":"Sign-in didn't work. Please try again.";
  try{history.replaceState(null,"",location.pathname+location.search+"#signin");}catch(e){location.hash="#signin";}}})();
const bootSlow=setTimeout(()=>{const a=document.getElementById("app");if(a&&/Loading RevelUp/.test(a.textContent))a.innerHTML=`<div class="empty">RevelUp is taking longer than usual to load. <br><br><button class="btn primary" onclick="location.reload()">Reload</button></div>`;},12000);
withTimeout(api.init(),15000).then(()=>{clearTimeout(bootSlow);if(/access_token=/.test(location.hash)){try{history.replaceState(null,"",location.pathname+location.search+"#events");}catch(e){}}render();}).catch(err=>{clearTimeout(bootSlow);document.getElementById("app").innerHTML=`<div class="empty">RevelUp couldn't start${err&&err.message==="timeout"?": the connection is slow.":": "+esc(err.message||err)}<br><br><button class="btn primary" onclick="location.reload()">Try again</button></div>`;});
