/* Gar's Scouting Report site shell: one header, nav, prospect search and footer on every page.
   Load with <script src=".../tools/shell.js" defer></script>. Paths work from any folder depth. */
(function(){
  const CONFIG = {
    goatcounter: "",          // set to the GoatCounter code (e.g. "garsscouting") to turn on visit counting
    substack: "https://garsscoutingreport.substack.com"   // shows "Newsletter" in the nav and footer
  };
  const me = document.currentScript || [...document.scripts].find(s=>/tools\/shell\.js/.test(s.src));
  const BASE = me ? me.src.replace(/tools\/shell\.js.*$/,"") : "/";
  const path = location.href.split(/[?#]/)[0];
  const NAV = [
    ["home/", "Home"], ["", "Big Board"], ["2028/", "2028 Board"], ["players/", "Prospects"], ["stats/", "Stats"], ["games/", "Games"], ["stock/", "Stock Watch"], ["compare/", "Compare"], ["teams/", "Teams"], ["needs/", "Team Needs"], ["draft-picks/", "Pick Tracker"], ["mock/", "Mock Draft"], ["bigboard/", "Board Builder"], ["lottery/", "Lottery"], ["nba-gm/", "NBA GM"], ["cbb-gm/", "CBB GM"], ["request/", "Request"], ["about/", "About"]
  ];
  if(CONFIG.substack) NAV.push([CONFIG.substack, "Newsletter"]);
  const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const isCurrent = href => { if(/^https?:/.test(href)) return false; if(href==="") return path===BASE || path===BASE+"index.html"; return path.startsWith(BASE+href); };

  if(!document.querySelector('link[rel="icon"]')){ const ic=document.createElement("link"); ic.rel="icon"; ic.type="image/svg+xml"; ic.href=BASE+"tools/favicon.svg"; document.head.appendChild(ic); }
  const css = document.createElement("link"); css.rel="stylesheet"; css.href = BASE+"tools/shell.css?v=20261211a"; document.head.appendChild(css);
  const thc = document.createElement("link"); thc.rel="stylesheet"; thc.href = BASE+"tools/theme.css?v=20261215c"; document.head.appendChild(thc);
  const brc = document.createElement("link"); brc.rel="stylesheet"; brc.href = BASE+"tools/brand.css?v=20261219a"; document.head.appendChild(brc);
  if(!document.querySelector('link[rel="apple-touch-icon"]')){ const at=document.createElement("link"); at.rel="apple-touch-icon"; at.href=BASE+"tools/apple-touch-icon.png"; document.head.appendChild(at); }
  const getTheme = () => { try{ return localStorage.getItem("gsrTheme") || "light"; }catch(e){ return "light"; } };
  const setTheme = t => { document.documentElement.style.background=""; if(t==="dark") document.documentElement.dataset.theme="dark"; else delete document.documentElement.dataset.theme;
    try{ localStorage.setItem("gsrTheme", t); }catch(e){}
    document.querySelectorAll(".gsr-theme").forEach(b=>{ b.innerHTML = themeLabel(t); b.setAttribute("aria-pressed", t==="dark"); }); };
  const themeLabel = t => t==="dark"
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>Light'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>Dark';
  if(getTheme()==="dark") document.documentElement.dataset.theme="dark";

  function mount(){
    const hd = document.createElement("header"); hd.className = "gsr-hd";
    hd.innerHTML = `<div class="gsr-in">
      <a class="gsr-logo" href="${BASE}home/"><img src="${BASE}tools/gars-logo.svg" alt="" width="42" height="42"><span class="gsr-wm"><b>Gar's Scouting Report</b><span>@GarsFrontOffice</span></span></a>
      <div class="gsr-search" role="search">
        <input type="search" id="gsr-q" placeholder="Search prospects" aria-label="Search prospects" autocomplete="off">
        <div class="gsr-res" id="gsr-res" role="listbox" hidden></div>
      </div>
      <button type="button" class="gsr-theme" aria-label="Dark mode" aria-pressed="false"></button>
      <nav class="gsr-nav" aria-label="Site">${NAV.map(([h,t])=>{ const ext=/^https?:/.test(h); return `<a href="${ext?h:BASE+h}"${isCurrent(h)?' aria-current="page"':''}${ext?' rel="noopener"':''}>${t}</a>`; }).join("")}</nav>
    </div>`;
    document.body.insertBefore(hd, document.body.firstChild);
    // skip link for keyboard and screen reader users
    const tgt = document.querySelector("main") || document.querySelector("h1");
    if(tgt){ if(!tgt.id) tgt.id = "main"; if(!/^(MAIN)$/.test(tgt.tagName)) tgt.setAttribute("tabindex","-1");
      const sk = document.createElement("a"); sk.className = "gsr-skip"; sk.href = "#"+tgt.id; sk.textContent = "Skip to content";
      document.body.insertBefore(sk, hd); }
    const tb = hd.querySelector(".gsr-theme"); tb.onclick = () => setTheme(getTheme()==="dark" ? "light" : "dark"); setTheme(getTheme());
    const ft = document.createElement("footer"); ft.className = "gsr-ft";
    ft.innerHTML = `<div class="gsr-in">
      <div><b>Gar's Scouting Report</b><p>Independent NBA Draft scouting. Big boards, reports, comps and draft tools.</p><p><a href="https://x.com/GarsFrontOffice" rel="noopener">@GarsFrontOffice on X</a></p></div>
      <div><b>Draft</b>${NAV.slice(1,10).map(([h,t])=>`<a href="${BASE+h}">${t}</a>`).join("")}</div>
      <div><b>Site</b><a href="${BASE}about/">About and method</a>${CONFIG.substack?`<a href="${CONFIG.substack}" rel="noopener">Newsletter</a>`:""}<a href="${BASE}privacy/">Privacy</a><a href="${BASE}sitemap.xml">Sitemap</a></div>
      ${CONFIG.substack?`<form class="gsr-sub" action="${CONFIG.substack}/subscribe" method="get" target="_blank" rel="noopener"><label for="gsr-sub-e"><b>Newsletter</b><span>Board updates and draft notes by email. Free.</span></label><div><input type="email" id="gsr-sub-e" name="email" required placeholder="you@email.com" autocomplete="email"><button type="submit">Subscribe</button></div></form>`:""}
      <p class="gsr-fine">Stats from ESPN, RealGM and league sites. Pick rules from the NBA, Hoops Rumors and RealGM. Not affiliated with the NBA or any team.</p>
    </div>`;
    document.body.appendChild(ft);
    const fit = () => { const cs = getComputedStyle(document.body), l = cs.paddingLeft, r = cs.paddingRight;
      [hd, ft].forEach(el=>{ el.style.marginLeft = "-"+l; el.style.marginRight = "-"+r; el.style.paddingLeft = l; el.style.paddingRight = r; });
      document.documentElement.style.setProperty("--gsr-hd", hd.offsetHeight+"px"); };
    fit(); addEventListener("resize", fit); document.body.style.paddingBottom = "0";
    initSearch();
    // wide tables that scroll sideways need to be reachable by keyboard
    const scrollRegions = () => document.querySelectorAll(".scrollx,.tablewrap").forEach(el=>{ if(el.scrollWidth>el.clientWidth+2 && !el.hasAttribute("tabindex")){ el.tabIndex = 0; el.setAttribute("role","region"); if(!el.getAttribute("aria-label")) el.setAttribute("aria-label","Scrollable table"); } });
    scrollRegions(); setTimeout(scrollRegions, 2500); addEventListener("resize", scrollRegions);
    const cur = hd.querySelector('.gsr-nav a[aria-current]'); if(cur){ const nv = cur.parentElement; nv.scrollLeft = Math.max(0, cur.offsetLeft - 12); }
    if(CONFIG.goatcounter){
      const s=document.createElement("script"); s.async=true; s.src="https://gc.zgo.at/count.js";
      s.dataset.goatcounter=`https://${CONFIG.goatcounter}.goatcounter.com/count`; document.body.appendChild(s);
    }
    const want = new URLSearchParams(location.search).get("p");
    if(want) getList().then(L=>{ const p=L.find(x=>x.id===want); if(p) go(p, true); });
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
  function initSearch(){
    const q = document.getElementById("gsr-q"), res = document.getElementById("gsr-res");
    let hits = [], sel = 0;
    const draw = () => {
      if(!hits.length){ res.innerHTML = q.value.trim() ? `<div class="gsr-empty">No prospects match</div>` : ""; res.hidden = !q.value.trim(); return; }
      res.innerHTML = hits.map((p,i)=>`<button type="button" role="option" class="${i===sel?"on":""}" data-i="${i}"><span class="gsr-rk">${p.rank}</span><span class="gsr-nm">${esc(p.name)}</span><span class="gsr-mt">${esc(p.pos)} · ${esc(p.team)}</span></button>`).join("");
      res.hidden = false;
      res.querySelectorAll("button").forEach(b=>b.onmousedown = e=>{ e.preventDefault(); pick(+b.dataset.i); });
    };
    const pick = i => { const p = hits[i]; if(!p) return; q.value=""; hits=[]; draw(); q.blur(); location.href = BASE + "players/" + p.id + "/"; };
    q.addEventListener("focus", ()=>getList());
    q.addEventListener("input", async ()=>{
      const L = await getList(), t = q.value.trim().toLowerCase();
      const nz = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(); const tt = nz(t);
      hits = t ? L.filter(p=>nz(p.name+" "+p.team+" "+p.pos).includes(tt)).slice(0,8) : []; sel = 0; draw();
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
