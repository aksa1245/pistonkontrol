/* OpenCV runs in this worker. No video, audio or detection results leave the device. */
'use strict';
let cvapi, rings, fixture, scene, old, frozenSince, frameNo=0, lastContext={}, sharpen=false;
function init() {
  try {
    importScripts('opencv.js','rings.js','fixture.js','context.js');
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
function reset(mode) {
  fixture?.destroy();
  rings=mode==='fixture'?null:new Rings(cvapi);
  fixture=mode==='rings'?null:new Fixture(cvapi);
  scene=new Context(cvapi);
  frameNo=0;old=null;frozenSince=null;lastContext={};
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
onmessage=({data:d})=>{
  let src,soft;
  try {
    if(d.kind==='start'){reset(d.mode);sharpen=!!d.sharpen;return}
    if(d.kind==='stop'){fixture?.destroy();fixture=rings=scene=old=null;return}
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
      if(rings&&d.rings!==false)a=rings.update(src,t);
      if(fixture)b=fixture.update(src,t);
    }
    const tool=['base','loaded','cap','cw','ccw'].some(k=>b[k]>=.65);
    const part=['piston','inner_black','outer_black','inner_green','outer_green'].some(k=>a[k]>=.65);
    const box=tool?b.box:part?a.box:null;
    const scores={...lastContext,...a,...b};delete scores.box;
    postMessage({kind:'result',id,t,scores,box,blocked,frozen,ms:Math.round((performance.now()-t0)*10)/10});
  } catch(e){failed(e)} finally{src?.delete();soft?.delete()}
};
init();
