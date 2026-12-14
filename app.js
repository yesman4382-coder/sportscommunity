// URL에 경로(/rest/v1/ 등)나 끝 슬래시가 섞여도 프로젝트 주소(origin)만 사용
const SB_URL=new URL(String(SUPABASE_URL).trim()).origin;
const sb=supabase.createClient(SB_URL,String(SUPABASE_ANON_KEY).trim());
const $=i=>document.getElementById(i);
// mode: login | signup | reset(비밀번호 찾기) | newpw(새 비밀번호 설정)
let mode="login";
const msg=(t,ok)=>{const m=$("msg");m.textContent=t||"";m.style.color=ok?"#0a7a2f":"#c00"};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// 일시적 네트워크/서버 오류("Failed to fetch", 5xx)는 자동 재시도
async function retry(fn,n=3){
  let last;
  for(let i=0;i<n;i++){
    try{
      const r=await fn();
      const st=r&&r.error&&r.error.status;
      const m=r&&r.error&&r.error.message||"";
      if(r&&r.error&&(/fetch|network/i.test(m)||st>=500||st===0)){last=r;await sleep(1200*(i+1));continue}
      return r;
    }catch(e){last={error:e};await sleep(1200*(i+1))}
  }
  return last;
}
function kr(e){
  const m=(e&&e.message)||"";
  if(/invalid path/i.test(m))return "접속 주소 설정이 오래된 화면이에요. Ctrl+Shift+R(강력 새로고침) 후 다시 시도해 주세요.";
  if(/fetch|network/i.test(m))return "서버에 연결하지 못했어요. 잠시 후(10~20초) 다시 시도해 주세요.";
  if(/already registered|already been registered/i.test(m))return "이미 가입된 이메일이에요. 로그인하거나 '비밀번호 찾기'를 이용해 주세요.";
  if(/invalid login/i.test(m))return "이메일 또는 비밀번호가 맞지 않아요.";
  if(/email not confirmed/i.test(m))return "이메일 인증이 필요해요. 메일함을 확인해 주세요.";
  if(/rate limit|too many|seconds/i.test(m))return "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.";
  if(/password.*(short|least|6)/i.test(m))return "비밀번호는 6자 이상이어야 해요.";
  if(/invalid.*email|valid email/i.test(m))return "이메일 형식이 올바르지 않아요.";
  return m||"알 수 없는 오류가 발생했어요.";
}
function ensureExtras(){
  if($("forgot"))return;
  const b=document.createElement("button");b.className="link";b.id="forgot";b.type="button";
  b.textContent="비밀번호를 잊으셨나요?";b.onclick=()=>setMode("reset");
  $("toggle").after(b);
}
function setMode(m){
  mode=m;ensureExtras();msg();
  const T={login:["로그인","로그인"],signup:["회원가입","가입하기"],reset:["비밀번호 찾기","재설정 메일 보내기"],newpw:["새 비밀번호 설정","비밀번호 변경"]}[m];
  $("title").textContent=T[0];$("go").textContent=T[1];
  $("nick").classList.toggle("hidden",m!=="signup");
  $("email").classList.toggle("hidden",m==="newpw");
  $("pw").classList.toggle("hidden",m==="reset");
  $("pw").placeholder=m==="newpw"?"새 비밀번호(6자 이상)":"비밀번호(6자 이상)";
  $("toggle").textContent=m==="signup"?"이미 계정이 있어요":(m==="login"?"계정이 없으신가요? 회원가입":"로그인으로 돌아가기");
  $("toggle").style.display=m==="newpw"?"none":"";
  $("forgot").style.display=(m==="login"||m==="signup")?"":"none";
}
const showModal=m=>{setMode(m);$("modal").classList.remove("hidden")};
$("openLogin").onclick=()=>showModal("login");
$("heroJoin").onclick=()=>showModal("signup");
$("closeM").onclick=()=>$("modal").classList.add("hidden");
$("toggle").onclick=()=>setMode(mode==="login"?"signup":"login");
["email","pw","nick"].forEach(id=>$(id).addEventListener("keydown",e=>{if(e.key==="Enter")$("go").click()}));
const redirect=location.origin+location.pathname;
$("go").onclick=async()=>{
  msg();
  const email=$("email").value.trim(),password=$("pw").value;
  const btn=$("go");
  try{
    if(mode==="reset"){
      if(!email)return msg("가입한 이메일을 입력하세요");
      btn.disabled=true;
      const r=await retry(()=>sb.auth.resetPasswordForEmail(email,{redirectTo:redirect}));
      if(r.error)return msg(kr(r.error));
      return msg("재설정 메일을 보냈어요. 메일함(스팸함 포함)의 링크를 눌러 주세요.",true);
    }
    if(mode==="newpw"){
      if(password.length<6)return msg("비밀번호는 6자 이상이어야 해요");
      btn.disabled=true;
      const r=await retry(()=>sb.auth.updateUser({password}));
      if(r.error)return msg(kr(r.error));
      msg("비밀번호가 변경됐어요!",true);setTimeout(()=>$("modal").classList.add("hidden"),1200);return;
    }
    if(!email||password.length<6)return msg("이메일과 6자 이상 비밀번호를 입력하세요");
    btn.disabled=true;
    if(mode==="signup"){
      const nickname=$("nick").value.trim();
      if(!nickname)return msg("닉네임을 입력하세요");
      const r=await retry(()=>sb.auth.signUp({email,password,options:{data:{nickname},emailRedirectTo:redirect}}));
      if(r.error)return msg(kr(r.error));
      // 이미 가입된 이메일은 identities가 비어 있음
      if(r.data.user&&r.data.user.identities&&r.data.user.identities.length===0)return msg("이미 가입된 이메일이에요. 로그인하거나 '비밀번호 찾기'를 이용해 주세요.");
      if(!r.data.session)return msg("가입 완료! 메일로 보낸 인증 링크를 누른 뒤 로그인해 주세요.",true);
      msg("가입 완료! 환영해요 💙",true);
    }else{
      const r=await retry(()=>sb.auth.signInWithPassword({email,password}));
      if(r.error)return msg("로그인 실패: "+kr(r.error));
    }
  }catch(e){msg(kr(e))}finally{btn.disabled=false}
};
async function render(s){
  const nu=$("navUser");
  if(s){
    $("modal").classList.add("hidden");
    let nick=null;
    try{const {data}=await sb.from("profiles").select("nickname").eq("id",s.user.id).single();nick=data&&data.nickname}catch(e){}
    nu.innerHTML=`<span>💙 ${nick||s.user.user_metadata?.nickname||s.user.email}님</span><button class="btn sm" id="out">로그아웃</button>`;
    $("out").onclick=()=>sb.auth.signOut();
  }else{
    nu.innerHTML=`<button class="btn sm" id="openLogin">로그인 / 가입</button>`;
    $("openLogin").onclick=()=>showModal("login");
  }
}
sb.auth.onAuthStateChange((ev,s)=>{
  if(ev==="PASSWORD_RECOVERY"){showModal("newpw");return}
  render(s);
});
const posts=[["직관 후기","오늘 라팍 분위기 미쳤습니다 🔥","푸른피팬",128,34],["선수 이야기","올 시즌 MVP는 누가 될까요?","대구토박이",96,58],["자유게시판","첫 직관 가는데 꿀팁 있나요?","뉴비라이온",75,41],["포토","오늘 노을 진 라팍 사진 공유해요","블루스카이",210,19]];
$("posts").innerHTML=posts.map(p=>`<div class="post"><div class="cat">${p[0]}</div><h4>${p[1]}</h4><div class="meta"><span>✍️ ${p[2]}</span><span>👁 ${p[3]}</span><span>💬 ${p[4]}</span></div></div>`).join("");
let n=+localStorage.cheer||0;$("cheerN").textContent=n;
$("cheerBtn").onclick=()=>{n++;localStorage.cheer=n;$("cheerN").textContent=n};
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");
