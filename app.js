const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $=i=>document.getElementById(i);let signup=false;
const msg=t=>$("msg").textContent=t||"";
$("toggle").onclick=()=>{signup=!signup;$("title").textContent=signup?"회원가입":"로그인";
$("go").textContent=signup?"가입하기":"로그인";$("nick").classList.toggle("hidden",!signup);
$("toggle").textContent=signup?"이미 계정이 있어요":"계정이 없으신가요? 회원가입";msg()};
$("go").onclick=async()=>{msg();const email=$("email").value.trim(),password=$("pw").value;
if(!email||password.length<6)return msg("이메일과 6자 이상 비밀번호를 입력하세요");
if(signup){const nickname=$("nick").value.trim();if(!nickname)return msg("닉네임을 입력하세요");
const{data,error}=await sb.auth.signUp({email,password,options:{data:{nickname}}});
if(error)return msg(error.message);if(!data.session)msg("가입 완료! 이메일 인증 후 로그인하세요.")}
else{const{error}=await sb.auth.signInWithPassword({email,password});if(error)msg("로그인 실패: "+error.message)}};
$("out").onclick=()=>sb.auth.signOut();
async function render(session){const on=!!session;$("authBox").classList.toggle("hidden",on);$("home").classList.toggle("hidden",!on);
if(on){const{data}=await sb.from("profiles").select("nickname").eq("id",session.user.id).single();
$("hello").textContent=`${data?data.nickname:session.user.email}님 환영합니다 ⚾`}}
sb.auth.onAuthStateChange((_e,s)=>render(s));
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");
