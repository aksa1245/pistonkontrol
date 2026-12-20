'use strict';
// Yüz bulma işçisi (kullanıcı, 20.12.2026). Windows'taki Edge'de tarayıcının kendi yüz bulma özelliği yok
// ("Face Detection not implemented"); bu yüzden yüzler programın içindeki OpenCV ve YuNet modeliyle
// (yuz-modeli.onnx, MIT lisanslı, OpenCV deposundan) bu bilgisayarda bulunur. Görüntü dışarı gitmez.
// Analiz motorundan ayrı çalışır; montaj analizini yavaşlatmaz.
let det=null,size=[0,0];
async function load(){
  importScripts('opencv.js');
  if(self.cv instanceof Promise)self.cv=await self.cv;
  else if(!self.cv?.Mat)await new Promise(r=>{self.cv.onRuntimeInitialized=r});
  const buf=new Uint8Array(await (await fetch('yuz-modeli.onnx')).arrayBuffer());
  cv.FS_createDataFile('/','yuz.onnx',buf,true,false,false);
  // Güven eşiği 0,6: yan dönmüş yüzler de yakalansın; fazladan kapanan bir kutu, açık kalan yüzden iyidir.
  det=new cv.FaceDetectorYN('/yuz.onnx','',new cv.Size(320,320),.6,.3,20);
  postMessage({kind:'ready'});
}
const ready=load().catch(e=>postMessage({kind:'failed',detail:String(e?.message||e)}));
onmessage=async({data:d})=>{
  await ready;
  let src=null,bgr=null,out=null;
  try{
    if(!det)throw Error('yüz modeli yüklenmedi');
    src=cv.matFromImageData(d.img);bgr=new cv.Mat();cv.cvtColor(src,bgr,cv.COLOR_RGBA2BGR);
    if(size[0]!==d.img.width||size[1]!==d.img.height){size=[d.img.width,d.img.height];det.setInputSize(new cv.Size(size[0],size[1]))}
    out=new cv.Mat();det.detect(bgr,out);
    const list=[];
    for(let i=0;i<out.rows;i++){const f=out.data32F.subarray(i*out.cols,i*out.cols+4);list.push([f[0],f[1],f[2],f[3]])}
    postMessage({kind:'faces',id:d.id,list});
  }catch(e){postMessage({kind:'error',id:d.id,detail:String(e?.message||e).slice(0,160)})}
  finally{src?.delete();bgr?.delete();out?.delete()}
};
