/* Photos, film and posts on player pages. Everything comes from tools/media.json, which Zach edits.
   Only add photos you have the right to use (your own, permission from the school or player, or a
   Wikimedia Commons file with its credit and license). Format:
   { "quentin-coleman": {
       "photo": {"url": "https://...", "credit": "Photographer name", "license": "CC BY-SA 4.0", "license_url": "https://...", "alt": "Quentin Coleman"},
       "youtube": [{"id": "VIDEO_ID", "title": "Highlights vs Duke", "note": "What to watch for"}],
       "x": ["https://x.com/NBATOPSCOUT/status/123"] } } */
(function(){
  const box = document.getElementById("media"); if(!box) return;
  const slug = box.dataset.slug;
  const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  fetch("../../tools/media.json",{cache:"no-cache"})
  .then(r=>r.ok?r.json():{}).catch(()=>({})).then(all=>{
    const m = all[slug]; if(!m) return;
    let h = "<h2>Photos, film and posts</h2>";
    if(m.photo && m.photo.url) h += `<figure class="phot"><img src="${esc(m.photo.url)}" alt="${esc(m.photo.alt||"")}" loading="lazy"><figcaption>Photo: ${esc(m.photo.credit||"")}${m.photo.license_url?`, <a href="${esc(m.photo.license_url)}" target="_blank" rel="noopener">${esc(m.photo.license||"license")}</a>`:""}</figcaption></figure>`;
    (m.youtube||[]).forEach(v=>{ if(!/^[\w-]{6,20}$/.test(v.id||"")) return; h += `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}" title="${esc(v.title||"Highlights")}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>${v.note?`<p class="small">${esc(v.note)}</p>`:""}</div>`; });
    const xs = (m.x||[]).filter(u=>/^https:\/\/(x|twitter)\.com\/\w+\/status\/\d+/.test(u));
    xs.forEach(u=>{ h += `<blockquote class="twitter-tweet"><a href="${esc(u)}"></a></blockquote>`; });
    box.innerHTML = h; box.hidden = false;
    if(xs.length){ const sc=document.createElement("script"); sc.async=true; sc.src="https://platform.twitter.com/widgets.js"; document.body.appendChild(sc); }
  });
})();
