const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $=i=>document.getElementById(i);let signup=false;
const msg=t=>$("msg").textContent=t||"";
function toggleMode(keep){if(!keep)signup=!signup;
$("title").textContent=signup?"팬 회원가입":"로그인";$("go").textContent=signup?"가입하기":"로그인";
$("nick").classList.toggle("hidden",!signup);
$("toggle").textContent=signup?"이미 계정이 있어요":"계정이 없으신가요? 회원가입";msg()}
const showModal=m=>{signup=m;toggleMode(true);$("modal").classList.remove("hidden")};
$("openLogin").onclick=()=>showModal(false);
$("heroJoin").onclick=()=>showModal(true);
$("closeM").onclick=()=>$("modal").classList.add("hidden");
$("toggle").onclick=()=>toggleMode();
$("go").onclick=async()=>{msg();const email=$("email").value.trim(),password=$("pw").value;
if(!email||password.length<6)return msg("이메일과 6자 이상 비밀번호를 입력하세요");
if(signup){const nickname=$("nick").value.trim();if(!nickname)return msg("닉네임을 입력하세요");
const{data,error}=await sb.auth.signUp({email,password,options:{data:{nickname}}});
if(error)return msg(error.message);if(!data.session)msg("가입 완료! 이메일 인증 후 로그인하세요.")}
else{const{error}=await sb.auth.signInWithPassword({email,password});if(error)msg("로그인 실패: "+error.message)}};
async function render(s){const nu=$("navUser");
if(s){$("modal").classList.add("hidden");
const{data}=await sb.from("profiles").select("nickname").eq("id",s.user.id).single();
nu.innerHTML=`<span>💙 ${(data&&data.nickname)||s.user.email}님</span><button class="btn sm" id="out">로그아웃</button>`;
$("out").onclick=()=>sb.auth.signOut()}
else{nu.innerHTML=`<button class="btn sm" id="openLogin">로그인 / 가입</button>`;$("openLogin").onclick=()=>showModal(false)}}
sb.auth.onAuthStateChange((_e,s)=>render(s));
const posts=[["직관 후기","오늘 라팍 분위기 미쳤습니다 🔥","푸른피팬",128,34],["선수 이야기","올 시즌 MVP는 누가 될까요?","대구토박이",96,58],["자유게시판","첫 직관 가는데 꿀팁 있나요?","뉴비라이온",75,41],["포토","오늘 노을 진 라팍 사진 공유해요","블루스카이",210,19]];
$("posts").innerHTML=posts.map(p=>`<div class="post"><div class="cat">${p[0]}</div><h4>${p[1]}</h4><div class="meta"><span>✍️ ${p[2]}</span><span>👁 ${p[3]}</span><span>💬 ${p[4]}</span></div></div>`).join("");
let n=+localStorage.cheer||0;$("cheerN").textContent=n;
$("cheerBtn").onclick=()=>{n++;localStorage.cheer=n;$("cheerN").textContent=n};
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");
