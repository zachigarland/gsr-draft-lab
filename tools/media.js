/* Photos, film and posts on player pages. Everything comes from tools/media.json, which Zach edits on GitHub.
   Every player already has an entry with empty slots, listed in board order. Fill in what you have:
     "photo": {"url": "https://...", "credit": "Photographer", "license": "CC BY-SA 4.0", "license_url": "https://..."}
        A photo replaces the initials picture next to his name and shows with its credit in "Film and posts".
        Only photos you have the right to use (your own, written permission, or Wikimedia Commons with credit and license).
     "instagram": ["https://www.instagram.com/p/POST_ID/"]   embeds of posts (the account that posted keeps the credit)
     "x": ["https://x.com/user/status/123"]                    embeds of X posts
     "youtube": [{"id": "VIDEO_ID", "title": "Highlights vs Duke"}]
   Empty slots are ignored, so a player with nothing filled in shows no media section. */
(function(){
  const box = document.getElementById("media"); if(!box) return;
  const slug = box.dataset.slug;
  const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  fetch("../../tools/media.json",{cache:"no-cache"})
  .then(r=>r.ok?r.json():{}).catch(()=>({})).then(all=>{
    const m = all[slug]; if(!m) return;
    const hasPhoto = !!(m.photo && /^https:\/\/\S+$/.test(m.photo.url||""));
    if(hasPhoto){ // use the licensed photo as the picture next to his name
      const av = document.querySelector(".ph svg.av, .nmrow svg.av");
      if(av){ const im = document.createElement("img"); im.className = "av avphoto"; im.src = m.photo.url; im.alt = m.photo.alt || av.getAttribute("aria-label") || "";
        im.width = 84; im.height = 84; im.style.cssText = "width:84px;height:84px;object-fit:cover;object-position:50% 20%;border-radius:14px;flex:0 0 auto";
        av.replaceWith(im); }
    }
    const has = hasPhoto || (m.youtube||[]).some(v=>v&&v.id) || (m.x||[]).length || (m.instagram||[]).length;
    if(!has) return;
    let h = "<h2>Film and posts</h2><p class=\"small\">Clips embedded from the accounts that posted them. The video and words belong to those accounts.</p>";
    if(hasPhoto) h += `<figure class="phot"><img src="${esc(m.photo.url)}" alt="${esc(m.photo.alt||"")}" loading="lazy"><figcaption>Photo: ${esc(m.photo.credit||"")}${m.photo.license_url?`, <a href="${esc(m.photo.license_url)}" target="_blank" rel="noopener">${esc(m.photo.license||"license")}</a>`:""}</figcaption></figure>`;
    (m.youtube||[]).forEach(v=>{ if(!/^[\w-]{6,20}$/.test(v.id||"")) return; h += `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}" title="${esc(v.title||"Highlights")}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>${v.note?`<p class="small">${esc(v.note)}</p>`:""}</div>`; });
    const xs = (m.x||[]).filter(u=>/^https:\/\/(x|twitter)\.com\/\w+\/status\/\d+/.test(u));
    xs.forEach(u=>{ h += `<blockquote class="twitter-tweet"><a href="${esc(u)}"></a></blockquote>`; });
    const igs = (m.instagram||[]).filter(u=>/^https:\/\/www\.instagram\.com\/(p|reel)\/[\w-]+\/?$/.test(u));
    igs.forEach(u=>{ h += `<blockquote class="instagram-media" data-instgrm-permalink="${esc(u)}" data-instgrm-version="14" style="max-width:540px;width:100%"><a href="${esc(u)}">View on Instagram</a></blockquote>`; });
    box.innerHTML = h; box.hidden = false;
    if(igs.length){ const si=document.createElement("script"); si.async=true; si.src="https://www.instagram.com/embed.js"; document.body.appendChild(si); }
    if(xs.length){ const sc=document.createElement("script"); sc.async=true; sc.src="https://platform.twitter.com/widgets.js"; document.body.appendChild(sc); }
  });
})();
