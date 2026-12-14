// 메인(히어로) 사진: 관리자가 올린 고화질 사진을 site_settings('hero')에서 불러와 표시
// 저장 형태: {url, w, h, caption}
(function(){
  const fig=document.querySelector(".hphoto"),img=fig&&fig.querySelector("img"),cap=fig&&fig.querySelector("figcaption");
  if(!img)return;
  const MAX=2400;      // 긴 변 최대 픽셀 (고해상도 화면에서도 선명하게)
  const MIN_W=1200;    // 이보다 작으면 흐리게 보일 수 있다고 안내
  let cur=null,admin=false;

  function apply(v){
    if(!v||!v.url)return;
    cur=v;
    if(img.getAttribute("src")!==v.url){
      const n=new Image();
      n.onload=()=>{img.src=v.url;if(v.w&&v.h){img.width=v.w;img.height=v.h}};
      n.src=v.url;
    }
    if(cap){cap.textContent=v.caption||"";cap.hidden=!v.caption}
  }
  async function load(){
    const {data,error}=await retry(()=>sb.from("site_settings").select("value").eq("key","hero").maybeSingle());
    if(error)return;
    if(!data||!data.value){try{localStorage.removeItem("heroCache")}catch(e){}return}
    try{localStorage.heroCache=JSON.stringify(data.value)}catch(e){}
    apply(data.value);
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

  function ui(){
    let b=document.getElementById("heroEdit");
    if(!admin){if(b)b.remove();return}
    if(b)return;
    fig.insertAdjacentHTML("beforeend",`<label class="hero-edit" id="heroEdit"><input type="file" accept="image/jpeg,image/png,image/webp" hidden>메인 사진 변경</label>`);
    b=document.getElementById("heroEdit");
    b.querySelector("input").onchange=async e=>{
      const file=e.target.files[0];e.target.value="";
      if(!file)return;
      if(!/^image\/(jpeg|png|webp)$/.test(file.type))return alert("jpg, png, webp 사진만 올릴 수 있어요");
      if(file.size>30*1024*1024)return alert("30MB 이하 사진만 올릴 수 있어요");
      b.classList.add("busy");b.lastChild.textContent="올리는 중…";
      try{
        const out=await encode(file);
        if(out.srcW<MIN_W&&!confirm(`사진 가로가 ${out.srcW}px로 작아서 흐리게 보일 수 있어요.\n가로 ${MIN_W}px 이상 사진을 권장해요. 그래도 올릴까요?`))return;
        const caption=prompt("사진 아래 문구 (비우면 문구 없이 표시)",cur?cur.caption||"":(cap?cap.textContent:""));
        if(caption===null)return;
        const path=`hero/${Date.now()}.${out.ext}`;
        const up=await sb.storage.from("site-images").upload(path,out.blob,{contentType:out.blob.type,cacheControl:"31536000"});
        if(up.error)throw up.error;
        const url=sb.storage.from("site-images").getPublicUrl(path).data.publicUrl;
        const value={url,w:out.w,h:out.h,caption:caption.trim().slice(0,40)};
        const {data:{session}}=await sb.auth.getSession();
        const {error}=await retry(()=>sb.from("site_settings").upsert({key:"hero",value,updated_at:new Date().toISOString(),updated_by:session&&session.user.id}));
        if(error){sb.storage.from("site-images").remove([path]);throw error}
        const old=cur&&cur.url&&cur.url.split("/site-images/")[1];
        if(old)sb.storage.from("site-images").remove([decodeURIComponent(old)]).then(()=>{},()=>{});
        try{localStorage.heroCache=JSON.stringify(value)}catch(e){}
        apply(value);
      }catch(err){alert("메인 사진을 바꾸지 못했어요: "+kr(err))}
      finally{b.classList.remove("busy");b.lastChild.textContent="메인 사진 변경"}
    };
  }
  async function check(s){
    admin=false;
    if(s){const {data}=await sb.rpc("is_admin");admin=data===true}
    ui();
  }

  load();
  sb.auth.getSession().then(({data})=>check(data.session));
  sb.auth.onAuthStateChange((_e,s)=>check(s));
})();
