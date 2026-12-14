// 메인(히어로) 사진 슬라이드
// - 화살표·점·스와이프로 넘기고, 6초마다 자동으로 넘어감(마우스를 올리면 멈춤)
// - 관리자는 사진 여러 장 추가, 문구 수정, 순서 변경, 삭제 가능
// 저장 형태: site_settings key='hero', value={slides:[{url,w,h,caption}]}
(function(){
  const fig=document.querySelector(".hphoto");if(!fig)return;
  const MAX=2400,MIN_W=1200,LIMIT=10,AUTO=6000,BUCKET="site-images";
  const DEF=[{url:"hero.webp",w:384,h:268,caption:"푸른 피의 함성",alt:"삼성 라이온즈 선수단이 마운드에서 WE ARE THE LIONS 응원 세리머니를 하는 모습",def:true}];
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let slides=DEF,idx=0,admin=false,timer=null,busy=false;

  const he=x=>String(x==null?"":x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const norm=v=>!v?null:Array.isArray(v.slides)?v.slides.filter(s=>s&&s.url):(v.url?[v]:null);
  const pathOf=u=>{const p=String(u||"").split("/"+BUCKET+"/")[1];return p?decodeURIComponent(p):null};

  // ---------- 화면 ----------
  fig.innerHTML=`<div class="hs-track"></div><figcaption></figcaption>
  <button type="button" class="hs-nav prev" aria-label="이전 사진">&#8249;</button>
  <button type="button" class="hs-nav next" aria-label="다음 사진">&#8250;</button>
  <div class="hs-dots"></div>`;
  const track=fig.querySelector(".hs-track"),cap=fig.querySelector("figcaption"),dots=fig.querySelector(".hs-dots");
  const many=()=>slides.length>1;

  function render(){
    if(idx>=slides.length)idx=Math.max(0,slides.length-1);
    track.innerHTML=slides.map((s,i)=>`<img src="${he(s.url)}" alt="${he(s.alt||s.caption||"메인 사진")}"${s.w?` width="${s.w}" height="${s.h}"`:""} ${i===0?'fetchpriority="high"':'loading="lazy"'} class="${i===idx?"on":""}">`).join("");
    dots.innerHTML=many()?slides.map((_,i)=>`<button type="button" class="hs-dot${i===idx?" on":""}" data-i="${i}" aria-label="${i+1}번째 사진"></button>`).join(""):"";
    fig.classList.toggle("multi",many());
    show();adminUi();
  }
  function show(){
    track.querySelectorAll("img").forEach((im,i)=>im.classList.toggle("on",i===idx));
    dots.querySelectorAll(".hs-dot").forEach((d,i)=>d.classList.toggle("on",i===idx));
    const s=slides[idx]||{};cap.textContent=s.caption||"";cap.hidden=!s.caption;
    const c=$("hsCount");if(c)c.textContent=`${idx+1} / ${slides.length}`;
  }
  function go(n){if(!slides.length)return;idx=(n+slides.length)%slides.length;show()}
  function play(){clearInterval(timer);if(!reduce&&many())timer=setInterval(()=>go(idx+1),AUTO)}
  function stop(){clearInterval(timer)}

  fig.querySelector(".prev").onclick=()=>{go(idx-1);play()};
  fig.querySelector(".next").onclick=()=>{go(idx+1);play()};
  dots.onclick=e=>{const d=e.target.closest(".hs-dot");if(d){go(+d.dataset.i);play()}};
  fig.addEventListener("mouseenter",stop);fig.addEventListener("mouseleave",play);
  fig.addEventListener("focusin",stop);fig.addEventListener("focusout",play);
  let sx=null;
  track.addEventListener("touchstart",e=>{sx=e.touches[0].clientX},{passive:true});
  track.addEventListener("touchend",e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx;sx=null;if(Math.abs(dx)>40){go(idx+(dx<0?1:-1));play()}});

  // ---------- 불러오기 ----------
  function setSlides(list,keep){
    slides=list&&list.length?list:DEF;
    if(!keep)idx=0;
    render();play();
  }
  async function load(){
    const {data,error}=await retry(()=>sb.from("site_settings").select("value").eq("key","hero").maybeSingle());
    if(error)return;
    const list=norm(data&&data.value);
    try{list&&list.length?localStorage.heroCache=JSON.stringify({slides:list}):localStorage.removeItem("heroCache")}catch(e){}
    setSlides(list);
  }
  async function save(list){
    const {data:{session}}=await sb.auth.getSession();
    const {error}=await retry(()=>sb.from("site_settings").upsert({key:"hero",value:{slides:list},updated_at:new Date().toISOString(),updated_by:session&&session.user.id}));
    if(error)throw error;
    try{list.length?localStorage.heroCache=JSON.stringify({slides:list}):localStorage.removeItem("heroCache")}catch(e){}
  }

  // 사진을 긴 변 2400px 이하로 줄이고 WebP 90%(미지원 브라우저는 JPEG 92%)로 저장
  async function encode(file){
    const bmp=await createImageBitmap(file);
    const s=Math.min(1,MAX/Math.max(bmp.width,bmp.height));
    const c=document.createElement("canvas");
    c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
    const g=c.getContext("2d");g.imageSmoothingQuality="high";
    g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);
    let blob=await new Promise(r=>c.toBlob(r,"image/webp",.9));
    if(!blob||blob.type!=="image/webp")blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.92));
    if(!blob)throw new Error("사진을 처리하지 못했어요");
    return {blob,w:c.width,h:c.height,srcW:bmp.width,ext:blob.type==="image/webp"?"webp":"jpg"};
  }

  // ---------- 관리자 도구 ----------
  function adminUi(){
    let bar=$("hsAdmin");
    if(!admin){if(bar)bar.remove();return}
    if(!bar){
      fig.insertAdjacentHTML("beforeend",`<div class="hs-admin" id="hsAdmin">
        <span class="hs-count" id="hsCount"></span>
        <label class="hs-b add">+ 사진 추가<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label>
        <button type="button" class="hs-b" data-a="cap">문구</button>
        <button type="button" class="hs-b" data-a="left" aria-label="앞으로 이동">&#9664; 순서</button>
        <button type="button" class="hs-b" data-a="right" aria-label="뒤로 이동">순서 &#9654;</button>
        <button type="button" class="hs-b del" data-a="del">삭제</button></div>`);
      bar=$("hsAdmin");
      bar.querySelector("input").onchange=e=>{const fs=[...e.target.files];e.target.value="";addPhotos(fs)};
      bar.onclick=e=>{const b=e.target.closest("button[data-a]");if(b)act(b.dataset.a)};
    }
    const def=slides[0]&&slides[0].def;
    bar.querySelectorAll("button[data-a]").forEach(b=>{
      const a=b.dataset.a;
      b.hidden=def||((a==="left"||a==="right")&&!many());
    });
    show();
  }
  function lock(on,text){
    busy=on;const bar=$("hsAdmin");if(!bar)return;
    bar.classList.toggle("busy",on);
    const c=$("hsCount");if(c&&text)c.textContent=text;
    if(!on)show();
  }
  async function addPhotos(files){
    if(busy||!files.length)return;
    const real=slides[0]&&slides[0].def?[]:slides.slice();
    const room=LIMIT-real.length;
    if(room<=0)return alert(`메인 사진은 최대 ${LIMIT}장까지 올릴 수 있어요`);
    const bad=files.filter(f=>!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>30*1024*1024);
    if(bad.length)alert("jpg, png, webp 형식의 30MB 이하 사진만 올릴 수 있어요. 해당하지 않는 사진은 건너뛸게요.");
    let ok=files.filter(f=>!bad.includes(f));
    if(ok.length>room){alert(`최대 ${LIMIT}장이라 앞의 ${room}장만 올릴게요`);ok=ok.slice(0,room)}
    if(!ok.length)return;
    const added=[],paths=[],small=[];
    try{
      for(let i=0;i<ok.length;i++){
        lock(true,`올리는 중… ${i+1}/${ok.length}`);
        const out=await encode(ok[i]);
        if(out.srcW<MIN_W)small.push(ok[i].name);
        const path=`hero/${Date.now()}-${i}.${out.ext}`;
        const up=await sb.storage.from(BUCKET).upload(path,out.blob,{contentType:out.blob.type,cacheControl:"31536000"});
        if(up.error)throw up.error;
        paths.push(path);
        added.push({url:sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,w:out.w,h:out.h,caption:""});
      }
      const list=real.concat(added);
      await save(list);
      slides=list;idx=real.length;render();play();
      if(small.length)alert(`가로 ${MIN_W}px보다 작은 사진이 있어 흐리게 보일 수 있어요:\n${small.join("\n")}`);
    }catch(err){
      if(paths.length)sb.storage.from(BUCKET).remove(paths).then(()=>{},()=>{});
      alert("사진을 올리지 못했어요: "+kr(err));
    }finally{lock(false)}
  }
  async function act(a){
    if(busy)return;
    const s=slides[idx];if(!s||s.def)return;
    let list=slides.slice(),ni=idx,gone=null;
    if(a==="cap"){
      const t=prompt("이 사진 아래 문구 (비우면 문구 없이 표시, 최대 40자)",s.caption||"");
      if(t===null)return;
      list[idx]={...s,caption:t.trim().slice(0,40)};
    }else if(a==="left"||a==="right"){
      const j=a==="left"?idx-1:idx+1;if(j<0||j>=list.length)return;
      [list[idx],list[j]]=[list[j],list[idx]];ni=j;
    }else if(a==="del"){
      if(!confirm(list.length===1?"마지막 사진이에요. 삭제하면 기본 사진이 보여요. 삭제할까요?":"이 사진을 삭제할까요?"))return;
      gone=s;list.splice(idx,1);ni=Math.min(idx,list.length-1);
    }else return;
    lock(true,"저장 중…");
    try{
      await save(list);
      slides=list.length?list:DEF;idx=Math.max(0,ni);render();play();
      const p=gone&&pathOf(gone.url);
      if(p)sb.storage.from(BUCKET).remove([p]).then(()=>{},()=>{});
    }catch(err){alert("저장하지 못했어요: "+kr(err))}
    finally{lock(false)}
  }
  async function check(s){
    let a=false;
    if(s){const {data}=await sb.rpc("is_admin");a=data===true}
    if(a!==admin){admin=a;render()}
  }

  // 처음 표시: 저장해 둔 목록이 있으면 바로 사용, 이후 서버 값으로 갱신
  let cached=null;try{cached=norm(JSON.parse(localStorage.heroCache||"null"))}catch(e){}
  setSlides(cached);
  load();
  sb.auth.getSession().then(({data})=>check(data.session));
  sb.auth.onAuthStateChange((_e,s)=>check(s));
})();
