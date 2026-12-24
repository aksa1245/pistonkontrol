/* OpenCV runs in this worker. No video, audio or detection results leave the device. */
'use strict';
let heldW=0, heldSeen=-9, pend=null, seat=null, held=null, cvapi, rings, zoomRings, fixture, scene, old, frozenSince, frameNo=0, lastContext={}, sharpen=false, ust=null;
function init() {
  try {
    importScripts('opencv.js','rings.js','fixture.js','seat.js','context.js','ust.js');
    Promise.resolve(self.cv).then(c=>{
      cvapi=c;
      if(typeof c.Mat!=='function')throw Error('OpenCV');
      postMessage({kind:'ready'});
    }).catch(failed);
  } catch(e){failed(e)}
}
function failed(e){
  postMessage({kind:'error',detail:String(e?.message||e).slice(0,160)});
}
function reset(mode,view,next) {
  const keep=next&&view==='ust'?ust:null;
  fixture?.destroy();
  // Aparat bölümünde piston izleme denendi (16.12.2026): elde tutulan kamerada çerçeve aparat, boş silindir ve tepsi arasında atlıyor; sabit kamerayla yeniden ele alınacak.
  rings=mode==='fixture'?null:new Rings(cvapi);
  zoomRings=rings?new Rings(cvapi):null;
  held=null;pend=null;heldSeen=-9;heldW=0;
  fixture=mode==='rings'?null:new Fixture(cvapi);
  seat=mode==='rings'?null:new Seat(cvapi);
  scene=new Context(cvapi);
  frameNo=0;old=null;frozenSince=null;lastContext={};
  // Üstten sabit kamera (fabrika, 21.12.2026): yandan/elde kamera için yazılan halka, aparat ve yuva algılaması
  // bu açıda çalışmıyor (mavi tezgâh dış teflon sanılıyordu). Yalnız ust.js aparat adımlarını üretir.
  ust=null;
  if(view==='ust'){fixture?.destroy();rings=zoomRings=fixture=seat=null;ust=keep||new Ust(cvapi);keep?.next()}
}
function health(data,w,h,t) {
  const tiny=new Uint8Array(64*48);
  let n=0,mean=0,sq=0,diff=0;
  for(let j=0;j<48;j++)for(let i=0;i<64;i++){
    const idx=4*(Math.floor((j+.5)*h/48)*w+Math.floor((i+.5)*w/64));
    const gray=(data[idx]*77+data[idx+1]*150+data[idx+2]*29)>>8;
    mean+=gray;sq+=gray*gray;tiny[n]=gray;
    if(old)diff+=Math.abs(old[n]-gray);
    n++;
  }
  if(old&&diff/n<.03)frozenSince??=t;else frozenSince=null;
  old=tiny;
  return {blocked:Math.sqrt(Math.max(0,sq/n-(mean/n)**2))<7||mean/n<12,frozen:frozenSince!==null&&t-frozenSince>2.5};
}
// Otomatik odak: operatör pistonu kameradan uzakta tutunca piston küçük kalır ve halka
// bulucu onu kaçırır (16.17.24 videosu: piston ~70 nokta, gereken 88–110). Kırmızı eldivenin
// ortası bulunur, çevresi 1,6 kat büyütülüp ikinci bir halka bulucuyla incelenir; iki sonuçtan
// yüksek olan kullanılır. Eldiven yoksa bu adım atlanır.
const FOCUS=1.6;
function focus(src,t){
  const w=src.cols,h=src.rows,px=src.data;
  let n=0,sx=0,sy=0,all=0;
  for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){
    const i=4*(y*w+x),r=px[i],g=px[i+1],b=px[i+2];all++;
    // Kırmızı eldiven: yeşil payı düşük (turuncu pense saplarında yeşil daha yüksek, r<2,2g).
    if(r>90&&r>2.2*g&&r>1.6*b){n++;sx+=x;sy+=y}
  }
  if(n<all*.004)return null;
  const cw=Math.round(w/FOCUS),ch=Math.round(h/FOCUS);
  const x0=Math.max(0,Math.min(w-cw,Math.round(sx/n-cw/2))),y0=Math.max(0,Math.min(h-ch,Math.round(sy/n-ch/2)));
  let roi,big;
  try{
    roi=src.roi(new cvapi.Rect(x0,y0,cw,ch));big=new cvapi.Mat();
    cvapi.resize(roi,big,new cvapi.Size(w,h),0,0,cvapi.INTER_LINEAR);
    const r=zoomRings.update(big,t,[x0,y0,cw/w]);
    if(r.box)r.box=[(x0+r.box[0]*cw)/w,(y0+r.box[1]*ch)/h,r.box[2]*cw/w,r.box[3]*ch/h];
    return r;
  }finally{roi?.delete();big?.delete()}
}
onmessage=({data:d})=>{
  let src,soft;
  try {
    if(d.kind==='dbg'){globalThis.__TDBG=true;return}
    if(d.kind==='start'){reset(d.mode,d.view,d.next);sharpen=!!d.sharpen;return}
    if(d.kind==='stop'){fixture?.destroy();fixture=seat=rings=zoomRings=scene=old=held=pend=ust=null;return}
    if(d.kind==='yolo'){ust?.yolo(d);return}
    if(d.kind==='onay'){ust?.onay(d.k,d.t);return}
    if(d.kind!=='frame'||!scene)return;
    const t0=performance.now(),{w,h,t,id}=d,bytes=new Uint8ClampedArray(d.rgba);
    const {blocked,frozen}=health(bytes,w,h,t);
    let a={},b={};
    if(!blocked&&!frozen){
      src=new cvapi.Mat(h,w,cvapi.CV_8UC4);
      src.data.set(bytes);
      if(sharpen){
        // Bulanık kamera: keskinleştirme maskesi (görüntü - bulanık kopya) ile kenarları belirginleştir.
        soft=new cvapi.Mat();
        cvapi.blur(src,soft,new cvapi.Size(5,5));
        cvapi.addWeighted(src,1.8,soft,-.8,0,src);
      }
      if(frameNo++%4===0)lastContext=scene.update(src,t);
      if(rings&&d.rings!==false){
        a=rings.update(src,t);
        const b2=focus(src,t);
        // Odak işlenen pistonda kalır (kullanıcı): eldivendeki piston odaktır; masaya bırakılınca da
        // son yerinde izlenir, yanındaki başka pistonlara geçmez.
        // 16.12.2026 (01.01.15 videosu): odak 0,4 sn'de üstteki metal buton ve kabloya atlıyor, iç O-ring oradan
        // yanlış onaylanıyordu. Artık odak yeni bir yere ancak eldiven orada 5 kare (~0,5 sn) kalırsa geçer
        // ve adım kanıtı yalnızca odaktaki pistondan alınır.
        const same=(p,q)=>{const[hx,hy,hw,hh]=p,[x,y,w,h]=q,k=w/hw;return Math.abs(x+w/2-hx-hw/2)<.25*hw&&Math.abs(y+h/2-hy-hh/2)<.25*hh&&k>.75&&k<1.33};
        const fb=b2&&b2.piston>=.4&&b2.box?b2.box:null;
        // İzlenen piston hâlâ görülüyorsa (0,5 sn içinde) odak başka yere geçmez (01.01.15: 1 sn'de butona atlıyordu).
        if(fb&&(!held||same(held,fb))){if(!held)heldW=fb[2];held=fb;pend=null;heldSeen=t}
        // Piston ölçüsü bellidir (kullanıcı): odak yalnız izlenen pistona benzer büyüklükte (0,6–1,6 kat) bir şekle geçer;
        // 01.01.15'te iki kat büyük buton/kablo bölgesine atlıyordu.
        // 16.12.2026 (16.17.24, 2,5 sn): ilk yakalanan pistonun 1,5 katı büyüklükteki buton/kablo bölgesine geçiyordu;
        // boy artık ilk yakalanan pistona göre (0,7–1,4 kat) ölçülür.
        // Halka kanıtı olan (O-ring/teflon görülen) şekil, eski kural (o anki çerçevenin 0,6–1,6 katı) ile de kabul edilir:
        // 09.52.42'de ilk yakalanan şekil küçük olduğu için elindeki gerçek piston 1,4 sınırına takılıyordu.
        else if(fb&&b2.near>=.2&&t-heldSeen>=.5&&(!held||(fb[2]/heldW>.7&&fb[2]/heldW<1.4)||(fb[2]/held[2]>.6&&fb[2]/held[2]<1.6&&Math.max(b2.inner_black||0,b2.inner_green||0,b2.outer_green||0)>=.65))){
          if(pend&&same(pend.box,fb))pend.n++;else pend={box:fb,n:1};
          if(pend.n>=5){held=fb;heldW=fb[2];pend=null}
        }
        else if(held&&a.box&&same(held,a.box)){held=a.box;heldSeen=t}
        if(held&&a.box&&same(held,a.box))heldSeen=t;
        const onHeld=q=>!held||(!!q&&same(held,q));
        // Odak şartı yalnız iç O-ringde (yanlış onay orada görüldü). Teflon ve dış O-ring odaktan bağımsızdır;
        // sıra kuralı iç O-ringden önce teflonu zaten onaylatmaz (16.17.24'te teflon odak şartıyla kaçıyordu).
        if(!onHeld(a.box)){a.inner_black=0;delete a.hands_inner_black}
        a.box=held;
        if(b2){
          // Büyütülmüş görüntü teflon ve zayıf dış O-ring çizgisi için kullanılır: büyütmede boş oluğun gölgesi siyah O-ring sanılabiliyor
          // (16.13.01 videosunda 4,5 sn, 09.52.42 videosunda 7,6 sn erken onay).
          if(b2.hands_outer_black&&b2.outer_black>(a.outer_black||0)){a.outer_black=b2.outer_black;a.hands_outer_black=1}
          for(const k of ['inner_green','outer_green']){
            if(!(b2[k]>(a[k]||0)))continue;
            a[k]=b2[k];
            a.piston=Math.max(a.piston||0,b2.piston||0);
          }
        }
      }
      if(ust){b=ust.update(src,t,d.hi?{...d.hi,data:new Uint8ClampedArray(d.hi.data)}:null);delete b.ust;for(const k of ['inner_green','outer_green','inner_black','outer_black','hands_inner_black','hands_outer_black'])if(k in b){a[k]=b[k];delete b[k]}}
      if(fixture)b=fixture.update(src,t);
      // Yeni aparat kuralı (seat.js) eski şablon eşleştirmesiyle birlikte çalışır; yüksek olan kullanılır.
      if(seat){
        const s=seat.update(src,t);
        for(const k of ['loaded','cap','cw','ccw'])b[k]=Math.max(b[k]||0,s[k]);
        if(s.loaded>=.65&&s.box&&!(b.box&&['base','cap'].some(k=>b[k]>=.65)))b.box=s.box;
      }
    }
    const tool=['base','loaded','cap','cw','ccw'].some(k=>b[k]>=.65);
    const part=['piston','inner_black','outer_black','inner_green','outer_green'].some(k=>a[k]>=.65);
    // Yeşil çerçeve izlenen pistondadır; piston yoksa aparat kutusu.
    // Üstten kamerada kare yalnız ust.js'ten gelir: eldeki piston, piston aparata girince aparattaki piston (kullanıcı 22.12.2026).
    const box=ust?(b.box||null):a.box||(tool?b.box:part?a.box:null);
    const scores={...lastContext,...a,...b};delete scores.box;
    postMessage({kind:'result',id,t,scores,box,blocked,frozen,ms:Math.round((performance.now()-t0)*10)/10});
  } catch(e){
    // Tek karedeki hata motoru durdurmaz (inceleme 20.12.2026): kare atlanır, program sürer.
    // Üst üste çok hata olursa uygulama motoru yeniden başlatır.
    if(d?.kind==='frame')postMessage({kind:'frameerror',id:d.id,t:d.t,detail:String(e?.message||e).slice(0,160)});
    else failed(e);
  } finally{src?.delete();soft?.delete()}
};
init();
