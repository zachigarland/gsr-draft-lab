/* "Save to my account" button on Mock Draft, Board Builder, NBA GM and CBB GM.
   Loaded by shell.js on those pages only. supabase-js loads on the first click. */
(function(){
  const SB_URL = "https://migxykxxjsmltgbvusif.supabase.co";
  const SB_KEY = "sb_publishable_BfQ4aTvlp6la7m_v6iiLgw_X6mQzImp";
  const TOKEN = "sb-migxykxxjsmltgbvusif-auth-token";
  const me = document.currentScript;
  const BASE = me ? me.src.replace(/tools\/acctsave\.js.*$/,"") : "/";
  const m = /\/(mock|bigboard|nba-gm|cbb-gm)\//.exec(location.pathname); if(!m) return;
  const KIND = {mock:"mock", bigboard:"board", "nba-gm":"nbagm", "cbb-gm":"cbbgm"}[m[1]];
  const ls = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const signedIn = () => !!ls(TOKEN);

  function idbOpen(name, store){ return new Promise((res,rej)=>{ const r=indexedDB.open(name,1); r.onupgradeneeded=()=>r.result.createObjectStore(store); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); }
  async function idbGet(name, store, k){ const db=await idbOpen(name,store); return new Promise((res,rej)=>{ const q=db.transaction(store).objectStore(store).get(k); q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); }); }
  async function gz(str){ const cs=new Blob([str]).stream().pipeThrough(new CompressionStream("gzip")); const buf=new Uint8Array(await new Response(cs).arrayBuffer()); let bin=""; for(let i=0;i<buf.length;i+=32768) bin+=String.fromCharCode.apply(null,buf.subarray(i,i+32768)); return btoa(bin); }

  // what to save from this page, in the same format the account page restores
  async function grab(){
    if(KIND==="mock"){ const v=ls("gsrMock"); if(!v) throw new Error("Make some picks first, then save."); return {name:"Mock draft "+new Date().toLocaleDateString(), data:{gsrMock:v, gsrCustomOrder:ls("gsrCustomOrder"), gsrLottery:ls("gsrLottery")}}; }
    if(KIND==="board"){ const v=ls("gsrBoard"); if(!v) throw new Error("Move some players on your board first, then save."); return {name:"My board "+new Date().toLocaleDateString(), data:{gsrBoard:v}}; }
    if(KIND==="nbagm"){
      if(typeof STATE==="undefined" || !STATE || !STATE.userTeam) throw new Error("Open a league first, then save it.");
      if(typeof saveGameNow==="function") await saveGameNow();
      const id=STATE.slotId; let idx=[]; try{ idx=JSON.parse(ls("gfo_nbagm_slots")||"[]"); }catch(e){}
      const meta=idx.find(s=>s.id===id) || {id, name:STATE.leagueName||"League"};
      const st=await idbGet("gfo_nbagm","saves","slot:"+id); if(!st) throw new Error("Couldn't read this league. Try again in a moment.");
      return {name:[meta.name, meta.season].filter(Boolean).join(" "), data:{meta, z:await gz(JSON.stringify(st))}};
    }
    if(KIND==="cbbgm"){
      const C=window.CBB, G=C&&C.G;
      if(!G) throw new Error("Start or load a game first, then save it.");
      await C.save();
      let s=null; try{ s=await idbGet("cbbgm","s","cbbgmSave3"); }catch(e){} if(!s) s=ls("cbbgmSave3");
      if(!s) throw new Error("Couldn't read this game. Try again in a moment.");
      let name="CBB GM game"; try{ const T=G.teams[G.user]; name=T.loc+" "+T.nick+" "+(G.year-1)+"-"+String(G.year).slice(2); }catch(e){}
      return {name, data:{z:s}};
    }
  }

  let sbp=null;
  function client(){
    if(sbp) return sbp;
    sbp = new Promise((res,rej)=>{
      const go=()=>res(window.supabase.createClient(SB_URL, SB_KEY));
      if(window.supabase) return go();
      const s=document.createElement("script"); s.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";
      s.onload=go; s.onerror=()=>{ sbp=null; rej(new Error("Accounts couldn't load. Check your connection and try again.")); }; document.head.appendChild(s);
    });
    return sbp;
  }

  const btn=document.createElement("button"); btn.type="button"; btn.className="gsr-acctsave";
  const label=()=>{ btn.textContent = signedIn() ? "Save to my account" : "Sign in to save"; };
  const note=(t,bad)=>{ let n=document.querySelector(".gsr-acctnote"); if(!n){ n=document.createElement("div"); n.className="gsr-acctnote"; n.setAttribute("role","status"); document.body.appendChild(n); }
    n.innerHTML=t; n.classList.toggle("bad",!!bad); n.hidden=false; clearTimeout(note.t); note.t=setTimeout(()=>{n.hidden=true;}, 6000); };
  btn.onclick = async () => {
    if(!signedIn()){ location.href = BASE+"account/"; return; }
    btn.disabled=true; const old=btn.textContent; btn.textContent="Saving…";
    try{
      const g = await grab();
      const name = prompt("Name this save", g.name); if(name===null){ btn.disabled=false; btn.textContent=old; return; }
      const sb = await client();
      const {data:{session}} = await sb.auth.getSession();
      if(!session){ note(`Your sign-in ran out. <a href="${BASE}account/">Sign in again</a> to save.`, true); return; }
      const {error} = await sb.from("saves").insert({kind:KIND, name:name.trim()||g.name, data:g.data});
      if(error) throw error;
      note(`Saved to your account. <a href="${BASE}account/">See your saves</a>`);
    }catch(e){ note(String((e&&e.message)||e).replace(/[<>&]/g,""), true); }
    btn.disabled=false; label();
  };
  label();
  const mount=()=>document.body.appendChild(btn);
  if(document.body) mount(); else addEventListener("DOMContentLoaded", mount);
})();
