/* ESPN Analytics BPI draft-pick projections, entered by hand from ESPN's published tables (Dec 15, 2026).
   Renders into any element with id="bpi". Values are percentages; "<1" and ">99" kept as published. */
(function(){
  const ASOF = "Dec 15, 2026";
  // team, projected starting order, expected lottery balls, relegation zone %, lottery %, keep own pick %
  const LOTTO = [
    ["SAC",1.2,2,">99",">99","100"],["MIL",2.1,2.05,"95",">99","0"],["NOP",4.1,2.55,"45",">99","55"],["LAC",4.9,2.74,"26",">99","1"],
    ["BKN",5.8,2.86,"13",">99","<1"],["WAS",6.4,2.89,"9",">99","100"],["CHA",6.7,2.89,"7",">99","100"],["UTA",7.3,2.96,"3",">99","43"],
    ["CHI",7.8,2.9,"3",">99","100"],["PHX",10.1,2.8,"<1",">99","0"],["DAL",13.4,1.69,"<1","85","10"],["CLE",13.5,1.85,"<1","92","0"],
    ["IND",14.6,1.35,"<1","75","100"],["DEN",14.8,1.29,"<1","72","20"],["MEM",16.9,0.84,"<1","52","100"],["ORL",17,0.68,"<1","44","100"],
    ["TOR",18.2,0.4,"<1","27","18"],["POR",18.3,0.6,"<1","39","100"],["PHI",18.3,0.4,"<1","28","100"],["GSW",18.7,0.53,"<1","34","100"],
    ["ATL",19,0.31,"<1","22","0"],["NYK",21.2,0.1,"<1","8","0"],["OKC",21.8,0.19,"<1","13","14"],["MIA",22.4,0.05,"<1","4","3"],
    ["LAL",24.3,0.05,"<1","4","<1"],["DET",24.5,0.01,"<1","<1","100"],["HOU",26.7,0.01,"<1","<1","<1"],["BOS",27.9,0,"<1","<1","100"],
    ["MIN",27.9,0,"<1","<1","0"],["SAS",29.4,0,"<1","<1","0"]];
  // team, projected first-round picks owned, chance of No. 1, top 5, top 10 (after trades)
  const OWN = [
    ["MEM",3,"9","38","92"],["CHA",2.9,"9","51","84"],["OKC",2.8,"9","41","78"],["HOU",2,"18","66","93"],["NOP",2,"15","58","90"],
    ["BKN",1.1,"<1","2","4"],["WAS",1,"<1","41","72"],["CHI",1,"9","41","72"],["SAC",1,"6","30","61"],["IND",1,"4","21","40"],
    ["UTA",1,"<1","<1","38"],["ORL",1,"2","11","21"],["POR",1,"2","9","19"],["GSW",1,"2","8","17"],["LAC",1,"1","6","13"],
    ["PHI",1,"1","6","13"],["SAS",1,"1","5","10"],["DET",1,"<1","<1","<1"],["TOR",1,"<1","<1","<1"],["PHX",1,"<1","<1","<1"],
    ["BOS",1,"<1","<1","<1"],["ATL",0.9,"<1","4","33"],["DEN",0.2,"4","20","20"],["DAL",0.1,"5","10","10"],["MIA",0,"<1","<1","2"],
    ["LAL",0,"<1","<1","<1"],["CLE",0,"<1","<1","<1"],["MIL",0,"<1","<1","<1"],["MIN",0,"<1","<1","<1"],["NYK",0,"<1","<1","<1"]];
  const num = v => v === ">99" ? 99.5 : v === "<1" ? 0.5 : +v;
  const heat = (v, rgb) => { const a = Math.min(1, num(v)/100) * 0.55; return a > 0.02 ? `style="background:rgba(${rgb},${a.toFixed(2)})"` : ""; };
  const pct = v => v === ">99" || v === "<1" ? v + "%" : v + "%";
  function render(el){
    el.innerHTML = `
      <h2>ESPN BPI projections <span class="small" style="font-weight:400">(${ASOF})</span></h2>
      <p class="note" style="margin-top:4px">ESPN Analytics' Basketball Power Index simulates the rest of the season and the lottery. The first table is each team's own pick. The second counts every pick a team owns after trades.</p>
      <div class="bpi-grid">
        <div class="scrollx"><table class="tbl bpi">
          <thead><tr><th>#</th><th>Team</th><th class="num">Proj. order</th><th class="num">Exp. balls</th><th class="num">Relegation</th><th class="num">Lottery</th><th class="num">Keeps own pick</th></tr></thead>
          <tbody>${LOTTO.map((r,i)=>`<tr><td class="num">${i+1}</td><td><b>${r[0]}</b></td><td class="num">${r[1]}</td><td class="num">${r[2]}</td>
            <td class="num" ${heat(r[3],"200,56,46")}>${pct(r[3])}</td><td class="num" ${heat(r[4],"200,56,46")}>${pct(r[4])}</td><td class="num" ${heat(r[5],"200,56,46")}>${pct(r[5])}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="scrollx"><table class="tbl bpi">
          <thead><tr><th>Team</th><th class="num">Proj. 1st-round picks</th><th class="num">No. 1</th><th class="num">Top 5</th><th class="num">Top 10</th></tr></thead>
          <tbody>${OWN.map(r=>`<tr><td><b>${r[0]}</b></td><td class="num">${r[1]}</td>
            <td class="num" ${heat(r[2],"31,95,168")}>${pct(r[2])}</td><td class="num" ${heat(r[3],"31,95,168")}>${pct(r[3])}</td><td class="num" ${heat(r[4],"31,95,168")}>${pct(r[4])}</td></tr>`).join("")}</tbody>
        </table></div>
      </div>
      <p class="small">Source: ESPN Analytics BPI draft odds, ${ASOF}. Pick protections match the rules this site uses.</p>`;
  }
  const css = document.createElement("style");
  css.textContent = `.bpi-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:18px;align-items:start}.bpi td,.bpi th{padding:5px 8px;white-space:nowrap}
    @media (max-width:900px){.bpi-grid{grid-template-columns:1fr}}`;
  document.head.appendChild(css);
  const go = () => { const el = document.getElementById("bpi"); if(el) render(el); };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go();
})();
