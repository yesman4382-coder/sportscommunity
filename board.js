// 게시판: 목록 / 읽기 / 글쓰기 (해시 라우팅: #/board/{key}, #/board/{key}/new, #/board/{key}/{id})
const BOARDS=[["free","자유게시판","수다는 여기서"],["review","직관 후기","오늘의 경기장"],["player","선수 이야기","우리 선수 응원"],["photo","포토","직관샷 자랑"],["goods","굿즈 장터","유니폼·굿즈"],["record","기록실","순위·기록 분석"]];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=d=>{const x=new Date(d),t=new Date();return x.toDateString()===t.toDateString()?x.toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"}):x.toLocaleDateString("ko-KR",{year:"2-digit",month:"2-digit",day:"2-digit"})};
let sess=null;
sb.auth.getSession().then(({data})=>{sess=data.session;route()});
sb.auth.onAuthStateChange((_e,s)=>{sess=s;if(/^#\/board/.test(location.hash))route()});
const bname=k=>(BOARDS.find(b=>b[0]===k)||[])[1]||"";
function setView(board){
  if(!board){loadHot();window.refreshHome&&refreshHome()}
  ["top","home"].forEach(i=>$(i)&&$(i).classList.toggle("hidden",board));
  $("boardPage").classList.toggle("hidden",!board);
}
async function route(){
  const m=location.hash.match(/^#\/board\/(\w+)(?:\/(new|\d+))?$/);
  if(!m||!bname(m[1])){setView(false);const id=location.hash.slice(1);if(id&&!id.startsWith("/")){setTimeout(()=>{const e=document.getElementById(id);e&&e.scrollIntoView()},30)}else window.scrollTo(0,0);return}
  const key=m[1],sub=m[2];
  setView(true);window.scrollTo(0,0);
  $("bpSide").innerHTML=BOARDS.map(b=>`<a href="#/board/${b[0]}" class="${b[0]===key?"on":""}"><b>${b[1]}</b><span>${b[2]}</span></a>`).join("");
  const box=$("bpMain");
  if(sub==="new")return renderWrite(key,box);
  if(sub)return renderPost(key,+sub,box);
  return renderList(key,box);
}
async function renderList(key,box){
  box.innerHTML=`<div class="bp-head"><div><span class="kicker">BOARD</span><h2>${bname(key)}</h2></div><a class="btn" href="#/board/${key}/new">글쓰기</a></div><div class="bp-empty">불러오는 중…</div>`;
  await loadFans();
  const {data,error}=await retry(()=>sb.from("posts").select("id,title,nickname,author_id,views,created_at").eq("board",key).order("created_at",{ascending:false}).limit(50));
  const body=error?`<div class="bp-empty">글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</div>`:
   !data.length?`<div class="bp-empty">아직 글이 없어요. 첫 글의 주인공이 되어 보세요.</div>`:
   `<table class="bp-table"><thead><tr><th>제목</th><th>작성자</th><th>작성일</th><th>조회</th></tr></thead><tbody>${data.map(p=>`<tr onclick="location.hash='#/board/${key}/${p.id}'"><td class="t"><a href="#/board/${key}/${p.id}">${esc(p.title)}</a></td><td>${nm(p.author_id,p.nickname)}</td><td>${fmt(p.created_at)}</td><td>${p.views}</td></tr>`).join("")}</tbody></table>`;
  if(location.hash.indexOf("/board/"+key)>-1)box.querySelector(".bp-empty,.bp-table")?.remove(),box.insertAdjacentHTML("beforeend",body);
}
async function renderPost(key,id,box){
  box.innerHTML=`<div class="bp-empty">불러오는 중…</div>`;
  await loadFans();
  const {data:p,error}=await retry(()=>sb.from("posts").select("*").eq("id",id).eq("board",key).maybeSingle());
  if(error||!p){box.innerHTML=`<div class="bp-empty">글을 찾을 수 없어요.</div><a class="btn" href="#/board/${key}">목록으로</a>`;return}
  sb.rpc("inc_views",{pid:id}).then(()=>{},()=>{});
  const mine=sess&&sess.user.id===p.author_id;
  box.innerHTML=`<span class="kicker">${bname(key)}</span><h2 class="bp-title">${esc(p.title)}</h2>
  <div class="bp-meta"><span>${nm(p.author_id,p.nickname)}</span><span>${new Date(p.created_at).toLocaleString("ko-KR")}</span><span>조회 ${p.views+1}</span></div>
  <div class="bp-content">${esc(p.content)}</div>
  <div class="bp-actions"><a class="btn ghostd" href="#/board/${key}">목록</a>${mine?`<button class="btn danger" id="delPost">삭제</button>`:""}</div>`;
  box.insertAdjacentHTML("beforeend",`<section class="cm"><h3>댓글 <span id="cmN">0</span></h3><div id="cmList"></div><div id="cmForm"></div></section>`);
  loadComments(id);
  if(mine)$("delPost").onclick=async()=>{if(!confirm("이 글을 삭제할까요?"))return;const {error}=await sb.from("posts").delete().eq("id",id);if(error)return alert("삭제하지 못했어요: "+kr(error));location.hash="#/board/"+key};
}
async function loadComments(pid){
  const list=$("cmList");if(!list)return;
  const {data,error}=await retry(()=>sb.from("comments").select("id,content,nickname,author_id,created_at").eq("post_id",pid).order("created_at",{ascending:true}));
  if(!$("cmList"))return;
  if(error){list.innerHTML=`<div class="bp-empty">댓글을 불러오지 못했어요.</div>`;return}
  $("cmN").textContent=data.length;
  list.innerHTML=data.length?data.map(c=>`<div class="cm-i"><div class="cm-h"><b>${esc(c.nickname)}</b>${badge(c.author_id)}<span>${new Date(c.created_at).toLocaleString("ko-KR")}</span>${sess&&sess.user.id===c.author_id?`<button class="cm-d" data-id="${c.id}">삭제</button>`:""}</div><div class="cm-c">${esc(c.content)}</div></div>`).join(""):`<div class="cm-none">첫 댓글을 남겨 보세요.</div>`;
  list.querySelectorAll(".cm-d").forEach(btn=>btn.onclick=async()=>{if(!confirm("댓글을 삭제할까요?"))return;const {error}=await sb.from("comments").delete().eq("id",btn.dataset.id);if(error)return alert("삭제하지 못했어요: "+kr(error));loadComments(pid)});
  const f=$("cmForm");
  if(!sess){f.innerHTML=`<div class="cm-login">댓글을 쓰려면 <button class="link" id="cmLogin" style="display:inline">로그인</button>이 필요해요.</div>`;$("cmLogin").onclick=()=>showModal("login");return}
  f.innerHTML=`<textarea id="cmText" maxlength="1000" rows="3" placeholder="댓글을 입력하세요 (최대 1,000자)"></textarea><p id="cmMsg" class="wmsg"></p><div class="bp-actions" style="margin-top:8px"><button class="btn" id="cmGo">댓글 등록</button></div>`;
  $("cmGo").onclick=async()=>{const content=$("cmText").value.trim();if(!content)return $("cmMsg").textContent="댓글 내용을 입력하세요";$("cmGo").disabled=true;
    const {error}=await retry(()=>sb.from("comments").insert({post_id:pid,content}));$("cmGo").disabled=false;
    if(error)return $("cmMsg").textContent="등록하지 못했어요: "+kr(error);loadComments(pid)};
}
function renderWrite(key,box){
  if(!sess){box.innerHTML=`<span class="kicker">${bname(key)}</span><h2>글쓰기</h2><div class="bp-empty">글을 쓰려면 로그인이 필요해요.</div><button class="btn" id="needLogin">로그인 / 가입</button>`;$("needLogin").onclick=()=>showModal("login");return}
  box.innerHTML=`<span class="kicker">${bname(key)}</span><h2>글쓰기</h2>
  <label class="bp-l">게시판<select id="wBoard">${BOARDS.map(b=>`<option value="${b[0]}"${b[0]===key?" selected":""}>${b[1]}</option>`).join("")}</select></label>
  <label class="bp-l">제목<input id="wTitle" maxlength="100" placeholder="제목을 입력하세요"></label>
  <label class="bp-l">내용<textarea id="wBody" maxlength="5000" rows="12" placeholder="내용을 입력하세요 (최대 5,000자)"></textarea></label>
  <p id="wMsg" class="wmsg"></p>
  <div class="bp-actions"><a class="btn ghostd" href="#/board/${key}">취소</a><button class="btn" id="wGo">등록</button></div>`;
  $("wGo").onclick=async()=>{
    const title=$("wTitle").value.trim(),content=$("wBody").value.trim(),board=$("wBoard").value,w=$("wMsg");
    if(!title)return w.textContent="제목을 입력하세요";
    if(!content)return w.textContent="내용을 입력하세요";
    w.textContent="";$("wGo").disabled=true;
    const {error}=await retry(()=>sb.from("posts").insert({board,title,content}));
    $("wGo").disabled=false;
    if(error)return w.textContent="등록하지 못했어요: "+kr(error);
    location.hash="#/board/"+board;
  };
}
async function loadHot(){
  const el=$("posts");if(!el)return;
  await loadFans();
  const {data,error}=await retry(()=>sb.from("posts").select("id,board,title,nickname,author_id,views,created_at,comments(count)").eq("board","free").order("created_at",{ascending:false}).limit(4));
  if(error){el.innerHTML=`<div class="bp-empty" style="grid-column:1/-1">글을 불러오지 못했어요.</div>`;return}
  if(!data.length){el.innerHTML=`<div class="bp-empty" style="grid-column:1/-1">아직 올라온 글이 없어요. <a href="#/board/free/new" style="color:var(--b);font-weight:700">첫 글 쓰기</a></div>`;return}
  el.innerHTML=data.map(p=>`<a class="post" href="#/board/${p.board}/${p.id}"><div class="cat">${bname(p.board)}</div><h4>${esc(p.title)}</h4><div class="meta"><span>${nm(p.author_id,p.nickname)}</span><span>조회 ${p.views}</span><span>댓글 ${(p.comments&&p.comments[0]&&p.comments[0].count)||0}</span></div></a>`).join("");
}
window.addEventListener("hashchange",route);
route();
