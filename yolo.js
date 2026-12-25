'use strict';
// YOLO işçisi (kullanıcı, 22.12.2026): pistonun çevresine yakından bakar; iki ayrı modeli vardır: O-ring modeli (siyah, kahverengi, piston)
// ve teflon modeli (iç turkuaz, dış turkuaz, piston). Hangi adım bekleniyorsa o model çalışır (d.model: 'o' ya da 't').
// Modeller yolo/oring.onnx ve yolo/teflon.onnx (YOLOX, Apache 2.0) ONNX Runtime Web (MIT) ile bu bilgisayarda çalışır. Görüntü dışarı gitmez.
// Analiz motorundan ayrı çalışır; YOLO yüklenemezse program eski hareket kurallarıyla sürer.
const TW=416,TH=352,ESIK=.3;
let oturum=null,teflon=null,ayir=null;const girdi=new Float32Array(3*TW*TH),izgara=[];
for(const s of [8,16,32])for(let y=0;y<TH/s;y++)for(let x=0;x<TW/s;x++)izgara.push([x,y,s]);
async function yukle(){
  importScripts('yolo/ort.js');
  const kok=new URL('yolo/',self.location.href).href;
  // Bilgisayar sürümünde (sunucu.ps1 yalıtım başlıklarını verir) bakış 4 çekirdeğe bölünür: 24.12.2026 kayıtlarında halka 2 sn'de takılıyor, tek
  // çekirdekle bir bakış ~250 ms sürdüğü için parçaya yalnız 3–4 kez bakılabiliyordu. Yalıtım yoksa (site, telefon) eskisi gibi tek çekirdek.
  ort.env.wasm.numThreads=self.crossOriginIsolated?Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)>>1)):1;ort.env.wasm.wasmPaths={mjs:kok+'ort-yardimci.js'};
  const [w,r,f]=await Promise.all([fetch('yolo/ort.wasm'),fetch('yolo/oring.onnx'),fetch('yolo/teflon.onnx')]);if(!w.ok||!r.ok||!f.ok)throw Error('model '+w.status+'/'+r.status+'/'+f.status);
  ort.env.wasm.wasmBinary=await w.arrayBuffer();
  oturum=await ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()),{executionProviders:['wasm']});
  teflon=await ort.InferenceSession.create(new Uint8Array(await f.arrayBuffer()),{executionProviders:['wasm']});
  // Ayırıcı (23.12.2026): "şu an takılan hangi parça" sorusunu ayrıca yanıtlar. Yüklenemezse program onsuz, eski kurallarla sürer.
  try{const a=await fetch('yolo/ayirici.onnx');if(a.ok)ayir=await ort.InferenceSession.create(new Uint8Array(await a.arrayBuffer()),{executionProviders:['wasm']})}catch(e){ayir=null}
  postMessage({kind:'ready'});
}
const hazir=yukle().catch(e=>postMessage({kind:'failed',detail:String(e?.message||e).slice(0,160)}));
// Piston kutusunun çevresi (224x224) ayırıcıya verilir; sonuç [hiçbiri, siyah, iç teflon, kahverengi, dış teflon] olasılıklarıdır.
const AK=224,kesit=new Float32Array(3*AK*AK);
async function parcaBak(a){
  const x0=Math.round((a[2]+a[4])/2-AK/2),y0=Math.round((a[3]+a[5])/2-AK/2),n=TW*TH;kesit.fill(114);
  for(let y=Math.max(0,-y0);y<AK&&y+y0<TH;y++)for(let x=Math.max(0,-x0);x<AK&&x+x0<TW;x++){
    const i=y*AK+x,j=(y+y0)*TW+x+x0;kesit[i]=girdi[j];kesit[AK*AK+i]=girdi[n+j];kesit[2*AK*AK+i]=girdi[2*n+j]}
  const o=(await ayir.run({g:new ort.Tensor('float32',kesit,[1,3,AK,AK])})).c.data,m=Math.max(...o),e=Array.from(o,v=>Math.exp(v-m)),t=e.reduce((p,q)=>p+q,0);
  return e.map(v=>v/t);
}
const kesisim=(a,b)=>Math.max(0,Math.min(a[4],b[4])-Math.max(a[2],b[2]))*Math.max(0,Math.min(a[5],b[5])-Math.max(a[3],b[3]));
const alan=a=>(a[4]-a[2])*(a[5]-a[3]);
onmessage=async({data:d})=>{
  await hazir;if(!oturum||!teflon)return;
  try{
    const t0=performance.now(),p=new Uint8ClampedArray(d.rgba),n=TW*TH;
    for(let i=0,j=0;i<n;i++,j+=4){girdi[i]=p[j+2];girdi[n+i]=p[j+1];girdi[2*n+i]=p[j]}
    const c=(await (d.model==='t'?teflon:oturum).run({g:new ort.Tensor('float32',girdi,[1,3,TH,TW])})).c.data,ham=[];
    for(let i=0;i<izgara.length;i++){
      const o=i*8;let k=0;if(c[o+6]>c[o+5])k=1;if(c[o+7]>c[o+5+k])k=2;
      const g=c[o+4]*c[o+5+k];if(g<ESIK)continue;
      const [x,y,s]=izgara[i],X=(c[o]+x)*s,Y=(c[o+1]+y)*s,W=Math.exp(c[o+2])*s/2,H=Math.exp(c[o+3])*s/2;
      ham.push([k,g,X-W,Y-H,X+W,Y+H]);
    }
    ham.sort((a,b)=>b[1]-a[1]);const son=[];
    for(const a of ham)if(!son.some(b=>b[0]===a[0]&&kesisim(a,b)/(alan(a)+alan(b)-kesisim(a,b))>.5))son.push(a);
    if(ayir)for(const a of son.filter(q=>q[0]===2&&q[1]>=.4).sort((p,q)=>Math.hypot(p[2]+p[4]-TW,p[3]+p[5]-TH)-Math.hypot(q[2]+q[4]-TW,q[3]+q[5]-TH)).slice(0,2))a.push(await parcaBak(a));
    postMessage({kind:'gordu',id:d.id,model:d.model,t:d.t,kes:d.kes,list:son,ms:Math.round(performance.now()-t0)});
  }catch(e){postMessage({kind:'error',id:d.id,detail:String(e?.message||e).slice(0,160)})}
};
