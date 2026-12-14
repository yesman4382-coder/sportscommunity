// 팬 등급(칭호) + MVP 투표
const LEVELS=[[0,"신인 팬"],[30,"응원단원"],[100,"블루 서포터"],[300,"라이온 마니아"],[700,"레전드"]];
let FANS={},fansP=null,fsess=null;
const lvIdx=p=>{let i=0;LEVELS.forEach((l,k)=>{if(p>=l[0])i=k});return i};
const badge=uid=>{const f=FANS[uid];if(!f)return"";const i=lvIdx(f.points);return `<em class="lv lv${i}">${LEVELS[i][1]}</em>`};
const nm=(uid,name)=>esc(name)+badge(uid);
function loadFans(force){
  if(force||!fansP)fansP=retry(()=>sb.from("fan_points").select("uid,nickname,points,posts,comments")).then(r=>{FANS={};(r.data||[]).forEach(f=>FANS[f.uid]=f);return r.data||[]});
  return fansP;
}
function renderFans(list){
  const el=$("fanRank");if(!el)return;
  const top=list.filter(f=>f.points>0).sort((a,b)=>b.points-a.points).slice(0,5);
  el.innerHTML=top.length?top.map((f,i)=>`<div class="fr"><i>${String(i+1).padStart(2,"0")}</i><b>${esc(f.nickname)}</b>${badge(f.uid)}<span>${f.points}P</span></div>`).join(""):`<div class="cm-none">아직 활동한 팬이 없어요. 글을 쓰면 등급이 올라가요.</div>`;
  const me=$("fanMe");if(!me)return;
  const f=fsess&&FANS[fsess.user.id];
  if(!fsess){me.innerHTML=`<p class="fm-t">로그인하고 내 등급을 확인하세요</p><button class="btn" id="fmLogin">로그인 / 가입</button>`;$("fmLogin").onclick=()=>showModal("login");return}
  const p=f?f.points:0,i=lvIdx(p),nx=LEVELS[i+1];
  const pct=nx?Math.round((p-LEVELS[i][0])/(nx[0]-LEVELS[i][0])*100):100;
  me.innerHTML=`<span class="kicker">MY GRADE</span><div class="fm-l">${LEVELS[i][1]}</div><div class="fm-p">${p}P${f?` · 글 ${f.posts} · 댓글 ${f.comments}`:""}</div><div class="bar"><div style="width:${pct}%"></div></div><p class="fm-n">${nx?`다음 등급 '${nx[1]}'까지 ${nx[0]-p}P`:"최고 등급이에요"}</p>`;
}
async function refreshFans(){const l=await loadFans(true);renderFans(l);paintMe()}
function paintMe(){
  const nu=$("navUser"),sp=nu&&nu.querySelector("span");
  const old=$("meLv");if(old)old.remove();
  if(!sp||!fsess)return;
  sp.insertAdjacentHTML("afterend",badge(fsess.user.id).replace("<em",'<em id="meLv"'));
}
new MutationObserver(()=>{if(fsess&&$("navUser").querySelector("span")&&!$("meLv")&&FANS[fsess.user.id])paintMe()}).observe(document.getElementById("navUser"),{childList:true});
async function loadMvp(){
  const box=$("mvpBox");if(!box)return;
  const {data:polls}=await retry(()=>sb.from("mvp_polls").select("*").eq("is_open",true).order("created_at",{ascending:false}).limit(1));
  const poll=polls&&polls[0];
  if(!poll){box.innerHTML=`<div class="cm-none">진행 중인 투표가 없어요.</div>`;return}
  const {data:res}=await retry(()=>sb.from("mvp_results").select("candidate,votes").eq("poll_id",poll.id));
  let mine=null;
  if(fsess){const {data:v}=await sb.from("mvp_votes").select("candidate").eq("poll_id",poll.id).maybeSingle();mine=v&&v.candidate}
  const cnt={};(res||[]).forEach(r=>cnt[r.candidate]=r.votes);
  const total=Object.values(cnt).reduce((a,b)=>a+b,0);
  box.innerHTML=`<h3 class="mv-t">${esc(poll.title)}</h3><p class="mv-s">총 ${total}표 · 한 사람당 1표, 다시 누르면 변경할 수 있어요</p>`+
   poll.candidates.slice().sort((a,b)=>(cnt[b]||0)-(cnt[a]||0)).map(c=>{const v=cnt[c]||0,pct=total?Math.round(v/total*100):0;
   return `<button class="mv${mine===c?" on":""}" data-c="${esc(c)}"><span class="mv-fill" style="width:${pct}%"></span><b>${esc(c)}</b><span class="mv-n">${v}표 · ${pct}%${mine===c?" · 내 선택":""}</span></button>`}).join("");
  box.querySelectorAll(".mv").forEach(btn=>btn.onclick=async()=>{
    if(!fsess)return showModal("login");
    const c=btn.dataset.c;if(c===mine)return;
    const q=mine?sb.from("mvp_votes").update({candidate:c}).eq("poll_id",poll.id):sb.from("mvp_votes").insert({poll_id:poll.id,candidate:c});
    const {error}=await q;if(error)return alert("투표하지 못했어요: "+kr(error));
    loadMvp();refreshFans();
  });
}
function refreshHome(){refreshFans();loadMvp()}
sb.auth.getSession().then(({data})=>{fsess=data.session;refreshHome()});
sb.auth.onAuthStateChange((_e,s)=>{fsess=s;setTimeout(refreshHome,50)});
