function renderStartScreen(){
  const teamOptions = TEAMS.slice().sort((a,b)=>a.city.localeCompare(b.city))
    .map(t=>`<option value="${t.key}">${t.city} ${t.name}</option>`).join('');
  return `
  <div class="gm-start">
    <div class="kicker">Gar's Front Office</div>
    <h1>NBA <span style="color:var(--accent)">GM</span></h1>
    <p class="intro">Take over any NBA team. Real 2026-27 rosters and contracts, the real cap, tax and both aprons, trades, free agency and a full season sim. The 2027 draft runs off the Gar's Scouting Report big board.</p>
    <div class="facts">
      <div><b>${fmtM(CBA.CAP)}</b><span>Salary cap</span></div>
      <div><b>${fmtM(CBA.TAX)}</b><span>Luxury tax</span></div>
      <div><b>${fmtM(CBA.APRON1)}</b><span>1st apron</span></div>
      <div><b>${fmtM(CBA.APRON2)}</b><span>2nd apron</span></div>
    </div>
    ${BOOT_ERROR ? `<p class="small" style="color:var(--gm-bad);background:var(--gm-bad-bg);padding:8px 10px">${BOOT_ERROR}</p>` : ''}
    <div class="card">
      ${hasSave() ? `<div class="flexrow" style="margin:0 0 16px">
          <button class="primary" id="btnContinue">Continue Saved Game</button>
          <button class="danger" id="btnDeleteSave">Delete Save</button>
        </div><hr style="border:0;border-top:1px solid var(--line);margin:0 0 16px">`:''}
      <h3 style="margin-top:0">Start a new game</h3>
      <p class="small muted">Pick the team you will run. The CPU runs the other 29.</p>
      <div class="flexrow">
        <select id="newTeamSelect" class="teamselect">${teamOptions}</select>
        <button class="primary" id="btnNewGame">Start Season</button>
      </div>
      <p class="tiny muted" style="margin-top:16px">Ratings come from real 2025-26 box score and advanced stats. Rosters and contracts as of Dec. 18, 2026. Your save lives in this browser.</p>
      <p class="legalNote" style="margin-top:10px;padding:0">Unofficial fan project. Not affiliated with, endorsed by or sponsored by the NBA, the NBPA or any team. Real player names and stats are used for the sim only.</p>
    </div>
  </div>`;
}
