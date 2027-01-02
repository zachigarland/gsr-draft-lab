/* Gar's Front Office site shell: one header, nav, prospect search and footer on every page.
   Load with <script src=".../tools/shell.js" defer></script>. Paths work from any folder depth. */
(function(){
  const CONFIG = {
    goatcounter: "garsfrontoffice",   // GoatCounter code: visit counts at garsfrontoffice.goatcounter.com
    substack: "https://garsfrontoffice.substack.com"   // shows "Newsletter" in the nav and footer
  };
  const me = document.currentScript || [...document.scripts].find(s=>/tools\/shell\.js/.test(s.src));
  const BASE = me ? me.src.replace(/tools\/shell\.js.*$/,"") : "/";
  const path = location.href.split(/[?#]/)[0];
  // First row: the three main sections, then the NBA section. Draft pages get a second row.
  const DRAFT = [["", "Big Board"], ["mock/", "Mock Draft"], ["players/", "Prospects"], ["teams/", "Teams"], ["lottery/", "Lottery"], ["games/", "Games Tonight"], ["2028/", "2028 Board"], ["stats/", "Stats"], ["compare/", "Compare"], ["needs/", "Team Needs"], ["draft-picks/", "Pick Tracker"], ["bigboard/", "Board Builder"], ["request/", "Request"]];
  const NBAL = [["nba/", "NBA home"], ["nba/cap/", "Salary cap"], ["nba/contracts/", "Contracts"], ["nba/free-agents/", "Free agents"], ["nba/rumors/", "Rumors"], ["nba/trade-machine/", "Trade machine"], ["nba/scores/", "Scores"], ["nba/teams/", "Teams"], ["nba/players/", "Players"]];
  // The seven parts of the site, plus league info. Each has its own links for the second row and the phone menu.
  const SECT = [
    ["Big Board", "", [["", "2027 Big Board"], ["bigboard/", "Board Builder"], ["2028/", "2028 Board"], ["stats/", "Stats"], ["compare/", "Compare"], ["request/", "Request a player"]]],
    ["Mock Draft", "mock/", [["mock/", "Mock Draft"], ["lottery/", "Lottery"], ["draft-picks/", "Pick Tracker"], ["needs/", "Team Needs"], ["teams/", "Teams"]]],
    ["Scouting", "players/", [["players/", "All prospects"], ["compare/", "Compare players"], ["teams/", "Team fits"]]],
    ["Scores", "games/", [["games/", "Prospect games"], ["nba/scores/", "NBA scores"]]],
    ["NBA GM", "nba-gm/", [["nba-gm/", "NBA GM"]]],
    ["CBB GM", "cbb-gm/", [["cbb-gm/", "CBB GM"]]],
    ["Daily Game", "daily/", [["daily/", "Guess the Prospect"]]],
    ["NBA", "nba/", NBAL]
  ];
  const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const isCurrent = href => { if(/^https?:/.test(href)) return false; if(href==="") return path===BASE || path===BASE+"index.html"; return path.startsWith(BASE+href); };
  const inNBA = path.startsWith(BASE+"nba/"), onDraft = DRAFT.some(([h])=>isCurrent(h));
  const curSect = (()=>{ let best=-1, len=-1; SECT.forEach(([,,L],si)=>L.forEach(([h])=>{ if(isCurrent(h) && h.length>len){ best=si; len=h.length; } })); return best; })();
  const ICON_S = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
  const ICON_M = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';

  if(!document.querySelector('link[rel="icon"]')){ const ic=document.createElement("link"); ic.rel="icon"; ic.type="image/svg+xml"; ic.href=BASE+"tools/favicon.svg"; document.head.appendChild(ic); }
  const css = document.createElement("link"); css.rel="stylesheet"; css.href = BASE+"tools/shell.css?v=20261211a"; document.head.appendChild(css);
  const thc = document.createElement("link"); thc.rel="stylesheet"; thc.href = BASE+"tools/theme.css?v=20270102b"; document.head.appendChild(thc);
  const brc = document.createElement("link"); brc.rel="stylesheet"; brc.href = BASE+"tools/brand.css?v=20270102b"; document.head.appendChild(brc);
  if(!document.querySelector('link[rel="apple-touch-icon"]')){ const at=document.createElement("link"); at.rel="apple-touch-icon"; at.href=BASE+"tools/apple-touch-icon.png"; document.head.appendChild(at); }
  const getTheme = () => { try{ return localStorage.getItem("gsrTheme") || "light"; }catch(e){ return "light"; } };
  const setTheme = t => { document.documentElement.style.background=""; if(t==="dark") document.documentElement.dataset.theme="dark"; else delete document.documentElement.dataset.theme;
    try{ localStorage.setItem("gsrTheme", t); }catch(e){}
    document.querySelectorAll(".gsr-theme").forEach(b=>{ b.innerHTML = themeLabel(t); b.setAttribute("aria-pressed", t==="dark"); }); };
  const themeLabel = t => t==="dark"
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>Light'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>Dark';
  if(getTheme()==="dark") document.documentElement.dataset.theme="dark";

  const signedIn = () => { try{ return !!localStorage.getItem("sb-migxykxxjsmltgbvusif-auth-token"); }catch(e){ return false; } };
  function mount(){
    const hd = document.createElement("header"); hd.className = "gsr-hd";
    hd.innerHTML = `<div class="gsr-in">
      <a class="gsr-logo" href="${BASE}home/"><img src="${BASE}tools/gars-logo.svg" alt="" width="42" height="42"><span class="gsr-wm"><b>Gar's Front Office</b><span>Run the draft. Run the team.</span></span></a>
      <div class="gsr-search" role="search">
        <input type="search" id="gsr-q" placeholder="Search players, teams, pages" aria-label="Search players, teams and pages" autocomplete="off">
        <div class="gsr-res" id="gsr-res" role="listbox" hidden></div>
      </div>
      <button type="button" class="gsr-theme" aria-label="Dark mode" aria-pressed="false"></button>
      <a class="gsr-acct" href="${BASE}account/">${signedIn()?"My saves":"Sign in"}</a>
      <button type="button" class="gfo-sbtn" aria-label="Search" aria-expanded="false">${ICON_S}</button>
      <button type="button" class="gfo-mbtn" aria-label="Menu" aria-expanded="false">${ICON_M}</button>
      <nav class="gsr-nav gsr-main" aria-label="Site">${SECT.map(([t,h,L],i)=>`<div class="gfo-dd"><a class="m" href="${BASE+h}"${i===curSect?' aria-current="page"':''}>${t}</a>${L.length>1?`<div class="gfo-ddm">${L.map(([h2,t2])=>`<a class="d" href="${BASE+h2}">${t2}</a>`).join("")}</div>`:""}</div>`).join("")}</nav>
      ${curSect>=0 && SECT[curSect][2].length>1?`<nav class="gsr-nav gsr-sub2" aria-label="${esc(SECT[curSect][0])} pages">${SECT[curSect][2].map(([h,t])=>`<a href="${BASE+h}"${isCurrent(h)&&!SECT[curSect][2].some(([h2])=>h2.length>h.length&&isCurrent(h2))?' aria-current="page"':''}>${t}</a>`).join("")}</nav>`:""}
    </div>`;
    const dr = document.createElement("div"); dr.className = "gfo-drawer"; dr.hidden = true;
    dr.innerHTML = SECT.map(([t,h,L],i)=>`<div class="gfo-ds${i===curSect?" cur":""}"><a class="gfo-dt" href="${BASE+h}">${t}</a>${L.length>1?`<div>${L.map(([h2,t2])=>`<a href="${BASE+h2}">${t2}</a>`).join("")}</div>`:""}</div>`).join("")
      + `<div class="gfo-dx"><a href="${BASE}home/">Home</a><a href="${BASE}account/">${signedIn()?"My saves":"Sign in"}</a>${CONFIG.substack?`<a href="${CONFIG.substack}" rel="noopener">Newsletter</a>`:""}<button type="button" class="gsr-theme"></button></div>`;
    hd.appendChild(dr);
    document.body.insertBefore(hd, document.body.firstChild);
    const sbar = document.createElement("div"); sbar.className = "gfo-sb"; sbar.hidden = true; sbar.setAttribute("aria-label","Scores");
    document.body.insertBefore(sbar, hd);
    (window.requestIdleCallback || (f=>setTimeout(f,400)))(()=>scoreBar(sbar));
    const mb = hd.querySelector(".gfo-mbtn"), sb = hd.querySelector(".gfo-sbtn");
    const shut = () => { dr.hidden = true; mb.setAttribute("aria-expanded","false"); hd.classList.remove("m-open"); };
    mb.onclick = () => { const o = dr.hidden; hd.classList.remove("s-open"); sb.setAttribute("aria-expanded","false"); dr.hidden = !o; mb.setAttribute("aria-expanded", o); hd.classList.toggle("m-open", o); };
    sb.onclick = () => { shut(); const o = hd.classList.toggle("s-open"); sb.setAttribute("aria-expanded", o); if(o) setTimeout(()=>{ const q=document.getElementById("gsr-q"); if(q) q.focus(); }, 30); };
    addEventListener("keydown", e => { if(e.key==="Escape"){ shut(); hd.classList.remove("s-open"); } });
    // skip link for keyboard and screen reader users
    const tgt = document.querySelector("main") || document.querySelector("h1");
    if(tgt){ if(!tgt.id) tgt.id = "main"; if(!/^(MAIN)$/.test(tgt.tagName)) tgt.setAttribute("tabindex","-1");
      const sk = document.createElement("a"); sk.className = "gsr-skip"; sk.href = "#"+tgt.id; sk.textContent = "Skip to content";
      document.body.insertBefore(sk, hd); }
    hd.querySelectorAll(".gsr-theme").forEach(tb => tb.onclick = () => setTheme(getTheme()==="dark" ? "light" : "dark")); setTheme(getTheme());
    const ft = document.createElement("footer"); ft.className = "gsr-ft";
    ft.innerHTML = `<div class="gsr-in">
      <div><b>Gar's Front Office</b><p><b>Run the draft. Run the team.</b><br>Free 2027 NBA mock draft simulator, big board, GM games and NBA salary tools.</p><p><a href="https://x.com/GarsFrontOffice" rel="noopener">@GarsFrontOffice on X</a></p></div>
      <div><b>NBA Draft</b>${DRAFT.slice(0,12).map(([h,t])=>`<a href="${BASE+h}">${t}</a>`).join("")}</div>
      <div><b>NBA</b>${NBAL.map(([h,t])=>`<a href="${BASE+h}">${t}</a>`).join("")}</div>
      <div><b>Site</b><a href="${BASE}home/">Home</a><a href="${BASE}daily/">Daily Game</a><a href="${BASE}nba-gm/">NBA GM</a><a href="${BASE}cbb-gm/">CBB GM</a><a href="${BASE}about/">About and method</a><a href="${BASE}account/">Your account</a>${CONFIG.substack?`<a href="${CONFIG.substack}" rel="noopener">Newsletter</a>`:""}<a href="${BASE}privacy/">Privacy</a><a href="${BASE}sitemap.xml">Sitemap</a></div>
      ${CONFIG.substack?`<form class="gsr-sub" action="${CONFIG.substack}/subscribe" method="get" target="_blank" rel="noopener"><label for="gsr-sub-e"><b>Newsletter</b><span>Board updates, prospect deep dives and new tools by email. Free.</span></label><div><input type="email" id="gsr-sub-e" name="email" required placeholder="you@email.com" autocomplete="email"><button type="submit">Subscribe</button></div></form>`:""}
      <p class="gsr-fine">Stats and contracts from ESPN, Basketball Reference, RealGM, Spotrac and league sites. Pick rules from the NBA, Hoops Rumors and RealGM. Not affiliated with the NBA or any team.</p>
    </div>`;
    document.body.appendChild(ft);
    const fit = () => { const cs = getComputedStyle(document.body), l = cs.paddingLeft, r = cs.paddingRight;
      [hd, ft].forEach(el=>{ el.style.marginLeft = "-"+l; el.style.marginRight = "-"+r; el.style.paddingLeft = l; el.style.paddingRight = r; });
      document.documentElement.style.setProperty("--gsr-hd", hd.offsetHeight+"px"); };
    fit(); addEventListener("resize", fit); document.body.style.paddingBottom = "0";
    initSearch();
    if(/\/(mock|bigboard|nba-gm|cbb-gm)\//.test(location.pathname)){ const as=document.createElement("script"); as.src=BASE+"tools/acctsave.js?v=20270101a"; document.body.appendChild(as); }
    // one-time notice: saves made on the old zachigarland.github.io address can be brought over
    try{
      const tool = /\/(mock|bigboard|nba-gm|cbb-gm)\//.exec(location.pathname);
      const show = () => {
        const bar = document.createElement("div"); bar.className = "gsr-move";
        bar.innerHTML = `<span>Made saves on the old zachigarland.github.io address? <a href="${BASE}move/">Bring them over</a></span><button type="button" aria-label="Hide this notice">×</button>`;
        bar.querySelector("button").onclick = () => { try{ localStorage.setItem("gfoMoveHide","1"); }catch(e){} bar.remove(); };
        hd.insertAdjacentElement("afterend", bar);
      };
      if(tool && Date.now() < Date.UTC(2027,1,15) && !localStorage.getItem("gfoMoveHide")){
        if(tool[1]==="cbb-gm"){   // CBB GM keeps its game in IndexedDB: show the notice only when there is none here
          const r = indexedDB.open("cbbgm",1); r.onupgradeneeded = () => r.result.createObjectStore("s");
          r.onsuccess = () => { try{ const q = r.result.transaction("s").objectStore("s").get("cbbgmSave3"); q.onsuccess = () => { if(!q.result && !localStorage.getItem("cbbgmSave3")) show(); }; }catch(e){} };
        } else {
          const has = {mock:()=>localStorage.getItem("gsrMock"), bigboard:()=>localStorage.getItem("gsrBoard"), "nba-gm":()=>{ const v=localStorage.getItem("gfo_nbagm_slots"); return v && v!=="[]"; }};
          if(!has[tool[1]]()) show();
        }
      }
    }catch(e){}
    // wide tables that scroll sideways need to be reachable by keyboard
    const scrollRegions = () => document.querySelectorAll(".scrollx,.tablewrap").forEach(el=>{ if(el.scrollWidth>el.clientWidth+2 && !el.hasAttribute("tabindex")){ el.tabIndex = 0; el.setAttribute("role","region"); if(!el.getAttribute("aria-label")) el.setAttribute("aria-label","Scrollable table"); } });
    scrollRegions(); setTimeout(scrollRegions, 2500); addEventListener("resize", scrollRegions);
     hd.querySelectorAll('.gsr-nav a[aria-current]').forEach(c=>{ c.parentElement.scrollLeft = Math.max(0, c.offsetLeft - 60); });
    if(CONFIG.goatcounter){
      const s=document.createElement("script"); s.async=true; s.src="https://gc.zgo.at/count.js";
      s.dataset.goatcounter=`https://${CONFIG.goatcounter}.goatcounter.com/count`; document.body.appendChild(s);
    }
    const want = inNBA ? null : new URLSearchParams(location.search).get("p");
    if(want) getList().then(L=>{ const p=L.find(x=>x.id===want); if(p) go(p, true); });
  }

  // Score bar: today's college games with prospects on the board (live from ESPN), then today's NBA games.
  async function scoreBar(bar){
    const ET = {timeZone:"America/New_York"};
    const ymd = d => d.toLocaleDateString("en-CA", ET).replace(/-/g,"");
    const get = async (url, ttl) => { const k = "gfoSB:"+url; try{ const c = JSON.parse(sessionStorage.getItem(k)||"null"); if(c && Date.now()-c.t < ttl) return c.d; }catch(e){}
      const r = await fetch(url); if(!r.ok) throw 0; const j = await r.json();
      const d = (j.events||[]).map(e=>{ const c=e.competitions[0], st=e.status.type; return {id:e.id, date:e.date, state:st.state, detail:st.shortDetail,
        t:c.competitors.map(x=>({id:x.team.id, ab:x.team.abbreviation||x.team.shortDisplayName, sc:x.score, w:x.winner, ha:x.homeAway})).sort((a,b)=>a.ha==="away"?-1:1)}; });
      try{ sessionStorage.setItem(k, JSON.stringify({t:Date.now(), d})); }catch(e){} return d; };
    let map = null; try{ map = (await fetch(BASE+"data/scorebar.json").then(r=>r.json())).teams; }catch(e){ return; }
    const CBB = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?groups=50&limit=500&dates=";
    const NBA = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard";
    const draw = async () => {
      let col = [], nba = [], day = new Date();
      try{ const pick = L => L.map(g=>({...g, ps:[].concat(...g.t.map(x=>map[x.id]||[])).sort((a,b)=>a[0]-b[0])})).filter(g=>g.ps.length);
        col = pick(await get(CBB+ymd(day), 90000));
        if(!col.length){ day = new Date(Date.now()-864e5); col = pick(await get(CBB+ymd(day), 600000)); } }catch(e){}
      try{ nba = await get(NBA, 90000); }catch(e){}
      if(!col.length && !nba.length) return;
      const ord = g => g.state==="in" ? 0 : g.state==="pre" ? 1 : 2;
      col.sort((a,b)=>ord(a)-ord(b) || (a.state==="pre" ? a.date.localeCompare(b.date) : a.ps[0][0]-b.ps[0][0]));
      nba.sort((a,b)=>ord(a)-ord(b) || a.date.localeCompare(b.date));
      const when = g => g.state==="pre" ? new Date(g.date).toLocaleTimeString("en-US",{...ET,hour:"numeric",minute:"2-digit"}) : g.state==="in" ? g.detail : "Final";
      const card = (g, href, foot) => `<a class="gfo-g${g.state==="in"?" live":""}" href="${href}"><span class="gfo-st">${esc(when(g))}</span>${g.t.map(x=>`<span class="gfo-tm${g.state==="post"&&x.w?" w":""}"><b>${esc(x.ab)}</b>${g.state==="pre"?"":`<i>${esc(x.sc)}</i>`}</span>`).join("")}${foot?`<span class="gfo-ps">${foot}</span>`:""}</a>`;
      const last = n => n.split(" ").filter(w=>!/^(Jr\.|Sr\.|II|III|IV)$/.test(w)).slice(-1)[0];
      const today = ymd(day)===ymd(new Date());
      bar.innerHTML = (col.length?`<a class="gfo-lab" href="${BASE}games/">Prospects<small>${today?"Today":"Yesterday"}</small></a>`+col.map(g=>card(g, `${BASE}players/${g.ps[0][2]}/`, g.ps.slice(0,2).map(p=>`${p[0]} ${esc(last(p[1]))}`).join(", ")+(g.ps.length>2?` +${g.ps.length-2}`:""))).join(""):"")
        + (nba.length?`<a class="gfo-lab" href="${BASE}nba/scores/">NBA<small>Today</small></a>`+nba.map(g=>card(g, `${BASE}nba/scores/`, "")).join(""):"");
      bar.hidden = false;
      if(col.concat(nba).some(g=>g.state==="in")) setTimeout(draw, 60000);
    };
    draw();
  }

  let LIST = null;
  async function getList(){
    if(LIST) return LIST;
    let b = null;
    try{ if(typeof BOARD!=="undefined" && Array.isArray(BOARD)) b = BOARD; }catch(e){}
    if(!b){
      try{ if(window.GSR_DATA && Array.isArray(window.GSR_DATA.BOARD)) b = window.GSR_DATA.BOARD; }catch(e){}
      if(!b) try{
        const t = await fetch(BASE+"data/board.js",{cache:"no-cache"}).then(r=>{ if(!r.ok) throw 0; return r.text(); });
        b = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}")+1)).BOARD || [];
      }catch(e){
        try{
          const h = await fetch(BASE+"index.html",{cache:"no-cache"}).then(r=>r.text());
          const m = h.match(/const BOARD\s*=\s*(\[[\s\S]*?\]);\s*\n/); b = m ? JSON.parse(m[1]) : [];
        }catch(e2){ b = []; }
      }
    }
    LIST = b.map(p=>({id:slug(p.name), name:p.name, team:p.team, pos:p.pos, rank:p.rank, tier:p.tier})).sort((a,b)=>a.rank-b.rank);
    return LIST;
  }
  function go(p, fromLoad){
    const onBoard = (()=>{ try{ return typeof state!=="undefined" && typeof renderBoard==="function"; }catch(e){ return false; } })();
    if(!onBoard){ location.href = BASE + "?p=" + p.id; return; }
    try{ if(typeof showTab==="function") showTab("board"); }catch(e){}
    try{ state.tiers = new Set(Object.keys(TIERS)); }catch(e){}
    state.pos = ""; state.q = ""; const q = document.getElementById("q"); if(q) q.value = "";
    state.open.add(p.rank); renderBoard();
    document.querySelectorAll(".chip[aria-pressed]").forEach(c=>c.setAttribute("aria-pressed","true"));
    const row = document.querySelector(`.row[data-r="${p.rank}"]`);
    if(row){
      const to = () => { const off = (parseInt(getComputedStyle(document.documentElement).getPropertyValue("--gsr-hd"))||0) + 44;
        window.scrollTo({top: row.getBoundingClientRect().top + scrollY - off, behavior: fromLoad?"auto":"smooth"}); };
      to(); if(fromLoad) setTimeout(to, 400);
      row.classList.add("gsr-flash"); setTimeout(()=>row.classList.remove("gsr-flash"),1600); }
  }
  let IDX = null;
  async function getIndex(){ // NBA players, teams and pages
    if(IDX) return IDX;
    try{ IDX = await fetch(BASE+"nba/data/search.json").then(r=>{ if(!r.ok) throw 0; return r.json(); }); }catch(e){ IDX = []; }
    return IDX;
  }
  function initSearch(){
    const q = document.getElementById("gsr-q"), res = document.getElementById("gsr-res");
    let hits = [], sel = 0;
    const draw = () => {
      if(!hits.length){ res.innerHTML = q.value.trim() ? `<div class="gsr-empty">Nothing matches</div>` : ""; res.hidden = !q.value.trim(); return; }
      res.innerHTML = hits.map((p,i)=>`<button type="button" role="option" class="${i===sel?"on":""}" data-i="${i}"><span class="gsr-rk">${esc(p.k)}</span><span class="gsr-nm">${esc(p.n)}</span><span class="gsr-mt">${esc(p.m)}</span></button>`).join("");
      res.hidden = false;
      res.querySelectorAll("button").forEach(b=>b.onmousedown = e=>{ e.preventDefault(); pick(+b.dataset.i); });
    };
    const pick = i => { const p = hits[i]; if(!p) return; q.value=""; hits=[]; draw(); q.blur(); location.href = BASE + p.u; };
    q.addEventListener("focus", ()=>{ getList(); getIndex(); });
    q.addEventListener("input", async ()=>{
      const [L, X] = await Promise.all([getList(), getIndex()]);
      const nz = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/['.]/g,"").toLowerCase(), t = nz(q.value.trim());
      if(!t){ hits = []; sel = 0; draw(); return; }
      const all = L.map(p=>({k:p.rank, n:p.name, m:`2027 prospect, ${p.pos}, ${p.team}`, u:"players/"+p.id+"/", w:1})).concat(X.map(x=>({k:x[0], n:x[1], m:x[2], u:"nba/"+x[3], w:/^[A-Z]{3}$/.test(x[0])?0:2})));
      const sc = p => { const n = nz(p.n), i = n.indexOf(t); if(i===0) return p.w; if(i>0 && n[i-1]===" ") return 3+p.w; if(i>0) return 8+p.w; return t.length>2 && nz(p.m).includes(t) ? 12+p.w : 99; };
      hits = all.map(p=>[sc(p),p]).filter(x=>x[0]<99).sort((a,b)=>a[0]-b[0]).slice(0,10).map(x=>x[1]); sel = 0; draw();
    });
    q.addEventListener("keydown", e=>{
      if(e.key==="ArrowDown"){ sel=Math.min(sel+1,hits.length-1); draw(); e.preventDefault(); }
      else if(e.key==="ArrowUp"){ sel=Math.max(sel-1,0); draw(); e.preventDefault(); }
      else if(e.key==="Enter"){ pick(sel); e.preventDefault(); }
      else if(e.key==="Escape"){ q.value=""; hits=[]; draw(); q.blur(); }
    });
    q.addEventListener("blur", ()=>setTimeout(()=>{ res.hidden = true; },150));
    document.addEventListener("keydown", e=>{ if(e.key==="/" && !/input|textarea|select/i.test(document.activeElement.tagName)){ e.preventDefault(); q.focus(); } });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
