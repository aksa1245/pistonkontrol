'use strict';
const $=id=>document.getElementById(id);
const feed=$('feed'),stage=$('viewer'),still=$('last'),canvas=document.createElement('canvas');
const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
const hiCanvas=document.createElement('canvas'),hc=hiCanvas.getContext('2d',{alpha:false,willReadFrequently:true});
const icon=n=>'<svg aria-hidden="true"><use href="#'+n+'"/></svg>';
const time=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const stamp=t=>time(t)+','+Math.floor((t+.00001)*10)%10;
const text=(tag,val,cl='')=>{const e=document.createElement(tag);e.textContent=val;e.className=cl;return e};
const scope=()=>$('mode').value;
let worker,online=false,seq=new Sequence(),source='',stream,url,run=0,started=0,lastSeen=0,frameTime=0,frameCount=0,ticks=[];
let timer,watchdog,preparing=false,processing=false,pendingEnd=false,alertCount=0,ac,meter,lock,peaks=[],lastPeak=-5,soundLevel=null,sim=false,results=[],lastBeep=0,msList=[],slowSince=null,ringPhase=false,prevT=null,gapMax=0,gapLong=0,note='',wide=false,softRun=false;
// Bulanık kamera tercihi bu cihazda hatırlanır.
try{$('soft').checked=localStorage.getItem('pk-soft')==='1'}catch{}
$('soft').onchange=()=>{try{localStorage.setItem('pk-soft',$('soft').checked?'1':'0')}catch{}};
// Yakınlaştırma: kamera destekliyorsa donanım zoom'u, yoksa görüntünün ortası kesilerek dijital zoom.
// Dijital zoom'da analiz de aynı kesilmiş görüntüyü kullanır; ekranda görünen ile analiz edilen aynıdır.
let mag=1,hwZoom=null;
try{mag=Math.min(3,Math.max(1,Number(localStorage.getItem('pk-zoom'))||1))}catch{}
function digitalZoom(){return stream&&hwZoom?1:mag}
function applyZoom(){
  $('magLevel').value=mag;$('magVal').textContent=mag.toFixed(1).replace('.',',')+'×';
  const track=stream?.getVideoTracks()[0];
  if(track&&hwZoom){
    feed.style.transform='';
    track.applyConstraints({advanced:[{zoom:Math.min(hwZoom.max,Math.max(hwZoom.min,mag))}]}).catch(()=>{});
  }else feed.style.transform=mag>1?'scale('+mag+')':'';
}
function setZoom(z){
  mag=Math.round(Math.min(3,Math.max(1,z))*10)/10;
  try{localStorage.setItem('pk-zoom',String(mag))}catch{}
  applyZoom();
}
$('magLevel').oninput=()=>setZoom(Number($('magLevel').value));
$('magOut').onclick=()=>setZoom(mag-.2);
$('magIn').onclick=()=>setZoom(mag+.2);
function warn(msg=''){note=msg;show()}
function show(){const m=wide?'Telefonu dik tutun. Analiz dik görüntüye göre ayarlı.':note;$('err').hidden=!m;$('err').textContent=m}
// "Telefonu dik tutun" yalnız telefonda. Bilgisayardaki web kamerası doğal olarak yatay çeker (kullanıcı, 20.12.2026);
// orada bu uyarı sürekli çıkıp diğer uyarıları (ör. yüz gizleme) örtüyordu.
function orient(){wide=!DESKTOP&&!!source&&feed.videoWidth>feed.videoHeight;show()}
function status(kind,title,desc){
  const b=$('status');b.className=kind;b.replaceChildren(text('strong',title),text('span',desc));
}
function resetSequence(mode=scope()){
  seq=new Sequence(mode);
  ticks=[];msList=[];slowSince=prevT=null;gapMax=gapLong=0;ringPhase=seq.remaining().some(k=>MODES.rings.includes(k));alertCount=frameCount=frameTime=0;sim=false;soundLevel=null;peaks=[];lastPeak=-5;
  $('timer').textContent='00:00';$('box').hidden=true;stage.classList.remove('alert');
}
// Işıklı uyarı (kullanıcı, 16.12.2026): işitme engelli çalışanlar için alarmda tam ekran kırmızı yanıp sönme.
// Dokununca ya da 10 sn sonra kapanır; yeni alarm gelirse yeniden başlar.
// Işıklı kule lambası (kullanıcı, 16.12.2026): yalnız bilgisayar sürümünde; yerel sunucu isik.json ile COM portuna yazar.
// Çevrim başlayınca söner, alarmda hemen kırmızı, alarmsız bitince yeşil; renk sonraki çevrime kadar kalır. Lamba yoksa sessizce geçilir.
let lampNow="";
function lamp(state){
  if(!(location.hostname==="localhost"&&location.port==="8765")||lampNow===state)return;
  lampNow=state;fetch("/isik/"+state,{method:"POST"}).catch(()=>{});
}
let flashTimer=null;
// Ekran uyarısı varsayılan kapalı (kullanıcı 22.12.2026: "ekrana uyarı işareti gelmesin, yeşil ve kırmızı ışık USB ile takılacak").
// Uyarı ışık kulesine, olay kaydına ve CSV'ye gider; Ayarlar'dan yeniden açılabilir (yeni anahtar: eski açık tercih taşınmaz).
try{$('flash').checked=localStorage.getItem('pk-flash2')==='1'}catch{$('flash').checked=false}
$('flash').onchange=()=>{try{localStorage.setItem('pk-flash2',$('flash').checked?'1':'0')}catch{}};
function flashStop(){clearTimeout(flashTimer);$('flashOv').hidden=true}
function flashAlarm(msg){
  if(!$('flash').checked)return;
  $('flashMsg').textContent=msg||'';$('flashOv').hidden=false;
  clearTimeout(flashTimer);flashTimer=setTimeout(flashStop,10000);
}
$('flashOv').onclick=flashStop;
// Kamera ve hoparlör seçimi (kullanıcı, 16.12.2026): bilgisayara takılı web kamerası ve hoparlör listeden seçilir.
// Seçim bu cihazda saklanır. Cihaz adları kamera izni verildikten sonra görünür.
const saved=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const canSink=!!(window.AudioContext&&AudioContext.prototype.setSinkId);
async function listDevices(){
  if(!navigator.mediaDevices?.enumerateDevices)return;
  let all=[];try{all=await navigator.mediaDevices.enumerateDevices()}catch{return}
  const fill=(sel,kind,first,name,key)=>{
    const list=all.filter(d=>d.kind===kind&&d.deviceId&&d.deviceId!=='default'&&d.deviceId!=='communications');
    sel.replaceChildren(new Option(first,''));
    list.forEach((d,i)=>sel.append(new Option(d.label||name+' '+(i+1),d.deviceId)));
    const want=saved(key);if(want&&list.some(d=>d.deviceId===want))sel.value=want;
    return list.length;
  };
  const cams=fill($('camsel'),'videoinput','Otomatik','Kamera','pk-cam');
  $('camRow').hidden=!cams;
  const spks=canSink?fill($('spksel'),'audiooutput','Varsayılan','Hoparlör','pk-spk'):0;
  $('spkRow').hidden=!spks;
}
function applySink(){if(ac&&canSink)ac.setSinkId($('spksel').value||'').catch(()=>{})}
$('camsel').onchange=()=>{try{localStorage.setItem('pk-cam',$('camsel').value)}catch{}};
$('spksel').onchange=()=>{try{localStorage.setItem('pk-spk',$('spksel').value)}catch{};enableAudio();applySink()};
navigator.mediaDevices?.addEventListener?.('devicechange',listDevices);
listDevices();
function enableAudio(){
  try{const A=window.AudioContext||window.webkitAudioContext;if(A){if(!ac){ac=new A();applySink()}if(ac.state!=='running')ac.resume().catch(()=>{})}}catch{}
  try{if(navigator.audioSession)navigator.audioSession.type=$('mic').checked?'auto':'playback'}catch{}
}
function signal(){
  if(!($('sound').checked))return;
  if(performance.now()-lastBeep<2000&&lastBeep)return;
  lastBeep=performance.now();
  try{navigator.vibrate?.([200,120,200])}catch{}
  if(!ac){warn('Ses başlatılamadı. Işık kulesini ve ekrandaki adım listesini takip edin.');return}
  const play=()=>{
    // Yumuşak üç notalı zil (kullanıcı isteği: eski sert kare dalga bip sinir bozucuydu).
    [988,784,988].forEach((freq,i)=>{
      const start=ac.currentTime+i*.38,g=ac.createGain(),o=ac.createOscillator();
      o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(.5,start+.03);
      g.gain.exponentialRampToValueAtTime(.001,start+.55);o.connect(g).connect(ac.destination);o.start(start);o.stop(start+.56);
    });
  };
  if(ac.state==='running')play();else ac.resume().then(play).catch(()=>warn(DESKTOP?'Uyarı sesi engellendi. Bilgisayarın ses düzeyini ve Ayarlar\'daki hoparlörü kontrol edin.':'Uyarı sesi engellendi. Telefonun ses ayarını kontrol edin.'));
}
// Şifreli elle onay (kullanıcı, 16.12.2026): kamera bir adımı algılayamazsa çevrim tıkanmasın diye sıradaki adımın
// yanında "Onayla" düğmesi çıkar; şifre girilince adım onaylanır ve kayıtta "Elle onaylandı" olarak kalır.
// Şifre ilk kullanımda yetkili tarafından belirlenir; yalnız özeti (SHA-256) bu cihazda saklanır, depoda şifre yoktur.
const DIRS=['cw','ccw'];
function canManual(k,todo){
  return !!source&&!seq.done&&!(k in seq.found)&&(k===todo[0]||(DIRS.includes(todo[0])&&DIRS.includes(k)));
}
const hex=a=>[...new Uint8Array(a)].map(b=>b.toString(16).padStart(2,'0')).join('');
async function pinHash(pin){
  // Eski biçim (16.12.2026, tuzsuz SHA-256): yalnız daha önce kaydedilmiş şifreyi doğrulamak için.
  return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pistonkontrol:'+pin)));
}
// Şifre koruması (kullanıcı, 20.12.2026): en az 6 hane; her şifreye rastgele tuz ve yavaş özet (PBKDF2),
// 5 yanlış denemede 5 dakika kilit (sayfa yenilense de sürer). Yanlış denemeler olay kaydına yazılır.
async function pinDerive(pin,salt){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:150000,hash:'SHA-256'},key,256));
}
async function pinMake(pin){const salt=hex(crypto.getRandomValues(new Uint8Array(16)));return 'v2:'+salt+':'+await pinDerive(pin,salt)}
async function pinCheck(pin){
  const s=saved('pk-pin');
  if(s.startsWith('v2:')){const [,salt,h]=s.split(':');return await pinDerive(pin,salt)===h}
  return await pinHash(pin)===s;
}
const PIN_TRIES=5,PIN_LOCK_MS=5*60*1000;
function pinLockLeft(){return Math.max(0,(Number(saved('pk-pin-lock'))||0)-Date.now())}
function pinWeak(n){return /^(\d)\1+$/.test(n)||'01234567890'.includes(n)||'09876543210'.includes(n)}
let pinMode='',pinKey='';
function askPin(mode,key=''){
  const has=!!saved('pk-pin');pinMode=has?mode:(mode==='confirm'?'create-confirm':'create');pinKey=key;
  const confirmMode=mode==='confirm';
  $('pinTitle').textContent=confirmMode?'Elle onay · '+LABEL[key]:'Elle onay şifresi';
  $('pinText').textContent=!has?'Henüz şifre yok. Yetkili kişi en az 6 haneli bir şifre belirlesin.'+(confirmMode?' Sonra adım onaylanır.':'')
    :confirmMode?'Kamera bu adımı göremediyse yetkili şifresiyle onaylayın. Kayıtta "Elle onaylandı" olarak kalır.':'Önce mevcut şifreyi, sonra yeni şifreyi girin.';
  $('pinOldRow').hidden=!has;$('pinNewRow').hidden=$('pinNew2Row').hidden=has&&confirmMode;
  for(const id of ['pinOld','pinNew','pinNew2'])$(id).value='';
  $('pinErr').hidden=true;$('pinOk').textContent=confirmMode?'Onayla':'Kaydet';
  $('pinD').showModal();setTimeout(()=>(has?$('pinOld'):$('pinNew')).focus(),50);
}
function pinError(m){$('pinErr').textContent=m;$('pinErr').hidden=false}
$('pinForm').onsubmit=async e=>{
  e.preventDefault();
  const has=!!saved('pk-pin'),left=pinLockLeft();
  if(left){pinError('Çok fazla yanlış deneme. '+Math.ceil(left/60000)+' dakika sonra tekrar deneyin.');return}
  if(has&&!await pinCheck($('pinOld').value)){
    const fails=(Number(saved('pk-pin-fail'))||0)+1;$('pinOld').value='';
    if(source)seq.event(frameTime,'note','pin','Elle onay · yanlış şifre ('+fails+'. deneme)');
    try{
      if(fails>=PIN_TRIES){localStorage.setItem('pk-pin-lock',String(Date.now()+PIN_LOCK_MS));localStorage.setItem('pk-pin-fail','0');pinError('Şifre '+PIN_TRIES+' kez yanlış girildi. Elle onay 5 dakika kilitlendi.');if(source)seq.event(frameTime,'note','pin','Elle onay 5 dakika kilitlendi');render();return}
      localStorage.setItem('pk-pin-fail',String(fails));
    }catch{}
    pinError('Şifre yanlış. Kalan deneme: '+(PIN_TRIES-fails)+'.');render();return;
  }
  try{localStorage.setItem('pk-pin-fail','0')}catch{}
  if(pinMode!=='confirm'){
    const n=$('pinNew').value;
    if(n.length<6){pinError('Şifre en az 6 haneli olmalı.');return}
    if(pinWeak(n)){pinError('Bu şifre tahmin edilmesi çok kolay (ör. 111111, 123456). Başka bir şifre seçin.');return}
    if(n!==$('pinNew2').value){pinError('Yeni şifreler aynı değil.');return}
    try{localStorage.setItem('pk-pin',await pinMake(n))}catch{pinError('Şifre kaydedilemedi.');return}
  }
  $('pinD').close();
  if(pinMode==='confirm'||pinMode==='create-confirm'){
    if(source&&seq.manual(pinKey,frameTime)){worker?.postMessage({kind:'onay',k:pinKey,t:frameTime});render()}else warn('Adım onaylanamadı: çevrim bitmiş ya da adım sırası değişmiş.');
  }else warn('Elle onay şifresi kaydedildi.');
};
// Liste saniyede birkaç kez yeniden çizildiği için düğmeye basış pointerdown ile yakalanır.
$('steps').addEventListener('pointerdown',e=>{const b=e.target.closest('.manual');if(b){e.preventDefault();askPin('confirm',b.dataset.key)}});
$('pinChange').onclick=()=>askPin('change');
function render(){
  const todo=seq.remaining(),found=Object.keys(seq.found).length;
  // Sarı hedef çerçevesi kaldırıldı (kullanıcı isteği, 16.12.2026).
  $('target').hidden=true;
  $('count').textContent=found+' / '+seq.steps.length;
  $('steps').replaceChildren();$('progress').replaceChildren();
  seq.steps.forEach((k,i)=>{
    if(k==='inner_black'||k==='loaded')$('steps').append(text('h3',k==='loaded'?'ALIŞTIRMA APARATI':'HALKA MONTAJI'));
    const hit=k in seq.found,missing=!hit&&(seq.done||seq.skipped.has(k));
    const cl=hit?'ok':missing?'bad':todo[0]===k?'current':'';
    const row=text('div','','step '+cl),mark=text('i',i+1);
    if(hit||missing)mark.innerHTML=icon(hit?'done':'close');
    row.append(mark,text('span',LABEL[k]),text('small',hit?stamp(seq.found[k]):missing?'Görülmedi':cl==='current'?'Sırada':'—'));
    if(canManual(k,todo)){const b=text('button','✓ Onayla','manual');b.type='button';b.dataset.key=k;b.title='Kamera göremediyse şifreyle onayla';row.append(b)}
    $('steps').append(row);$('progress').append(text('i','',cl));
  });
  const alarms=seq.events.filter(e=>e.kind==='alarm');
  // Kullanıcı (22.12.2026): uyarı ekranda gösterilmez, yalnız ışık kulesi ve sesle; kırmızı kenar yalnız ekran uyarısı açıkken.
  stage.classList.toggle('alert',!!alarms.length&&$('flash').checked);
  if(alarms.length>alertCount){signal();flashAlarm(alarms[alarms.length-1].message);if(source)lamp("kirmizi");alertCount=alarms.length}
  if(sim){
    status('alarm','Deneme uyarısı · Sağa dönüş eksik','Örnek senaryoda kol yalnızca sola çevrildi. Bu bir kamera sonucu değildir.');
  }else if(alarms.length){
    const last=alarms[alarms.length-1];
    const reason=seq.flags.has('no_tool')?'Aparat kullanımı doğrulanamadı. '+(found<4&&seq.mode==='full'?'Halka adımlarını da kontrol edin.':'Pistonun aparata yerleşmesini ve iki yönde dönüşü kontrol edin.'):last.message;
    status('alarm','Operasyonu kontrol et',reason);
    if(source){$('tag').textContent='Operasyonu kontrol et'+(seq.flags.has('slow')?' · Düşük hız':'')}
  }else if(!todo.length)status('review','Adımlar gözlendi','Parça adedi ve tam oturma için fiziksel kontrol yapın.');
  else if(source)status('','Sıradaki · '+(todo[0]==='cw'?'Sağa ve sola dönüş':LABEL[todo[0]]),seq.mode==='top'?'Montaja devam edin; adımlar kendiliğinden onaylanır, 8 adım bitince yeni piston kendiliğinden başlar.':'Parçayı pistona yaklaştırıp kameraya gösterin. İşlem bittiğinde çevrimi bitirin.');
  else status('','İlk adım · '+LABEL[todo[0]],seq.mode==='fixture'?'Pistonu aparata yerleştirip kolun iki yöndeki hareketini net gösterin.':'');
  $('log').replaceChildren();$('history').hidden=!seq.events.length&&!results.length;
  for(const e of [...seq.events].reverse()){
    const row=text('div','','event '+e.kind);row.append(text('small',stamp(e.t)),text('span',e.message));$('log').append(row);
  }
  $('save').disabled=!results.length||!!source;
  $('mode').disabled=!!source||preparing;$('prefs').disabled=!!source||preparing;
  $('finish').hidden=!source;$('extras').hidden=!!source;$('start').hidden=!!source;
  $('start').disabled=$('choose').disabled=!online||preparing;
  $('trial').disabled=preparing;
  $('start').querySelector('span').textContent=preparing?'Kamera bekleniyor…':seq.done&&!sim?'Yeni çevrim başlat':'Kamerayı başlat';
}
function fit(){
  const w=feed.hidden?still.width:feed.videoWidth,h=feed.hidden?still.height:feed.videoHeight;
  if(!w||!h)return;
  const factor=Math.min(stage.clientWidth/w,stage.clientHeight/h);
  $('surface').style.width=w*factor+'px';$('surface').style.height=h*factor+'px';
  // Hedef çerçevesi: kısa kenarın %40'ı. Halka ve aparat tanıma bu büyüklüğe göre ayarlı.
  const side=Math.round(.4*Math.min(w,h)*factor)+'px';
  $('target').style.width=side;$('target').style.height=side;
}
new ResizeObserver(fit).observe(stage);feed.onloadedmetadata=fit;
function box(b){
  $('box').hidden=!b;
  if(!b)return;
  const [x,y,w,h]=b,clipped=[x,y,Math.min(w,1-x),Math.min(h,1-y)];
  ['left','top','width','height'].forEach((k,i)=>$('box').style[k]=Math.max(0,clipped[i])*100+'%');
}
// Yüz gizleme (kullanıcı, 16.12.2026): operatör yüzleri ekranda ve video kayıtlarında görünmez.
// Yüz bulma bu cihazda yapılır (aşağıdaki faceSetup); görüntü dışarı gitmez.
// Bulunan yüz 1,5 sn boyunca kapalı tutulur; kayıtta mozaik, ekranda bulanık kutu olur. Analiz motoru ham kareyi kullanır.
// Windows'taki Edge'de tarayıcının yüz bulma özelliği yok ("Face Detection not implemented", gerçek web kamerasıyla
// görüldü, 20.12.2026). Bilgisayar sürümünde ve özelliği olmayan tarayıcıda yüzler programın kendi yüz bulucusuyla
// (yuz.js: OpenCV + YuNet modeli, bu cihazda) bulunur. Telefonda tarayıcının özelliği varsa o kullanılır.
let faceDet=null;
function ownFaceDetector(){
  const w=new Worker('yuz.js');let ready=false,failed=null,seq=0;const wait=new Map();
  const fail=m=>{failed=m;wait.forEach(p=>p.no(Error(m)));wait.clear()};
  w.onmessage=({data:d})=>{
    if(d.kind==='ready'){ready=true;return}
    if(d.kind==='failed'){fail(d.detail);return}
    const p=wait.get(d.id);if(!p)return;wait.delete(d.id);
    d.kind==='faces'?p.ok(d.list.map(([x,y,width,height])=>({boundingBox:{x,y,width,height}}))):p.no(Error(d.detail));
  };
  w.onerror=e=>fail(e.message||'yuz.js');
  return{own:true,
    detect(cv){
      if(failed)return Promise.reject(Error(failed));
      if(!ready)return Promise.resolve([]); // model yüklenirken (yarım saniye kadar) boş geçer
      const id=++seq,img=cv.getContext('2d').getImageData(0,0,cv.width,cv.height);
      return new Promise((ok,no)=>{wait.set(id,{ok,no});w.postMessage({id,img})});
    }};
}
function faceSetup(){
  if(faceDet)return;
  if(!DESKTOP&&'FaceDetector' in window){try{faceDet=new FaceDetector({fastMode:true,maxDetectedFaces:6});return}catch{}}
  try{faceDet=ownFaceDetector()}catch{faceDet=null}
}
let faces=[],faceAt=-9,faceBusy=false,faceWarned=false;
// Hızlı harekette yüz kutudan kaçıyordu (kullanıcı, gerçek web kamerası, 20.12.2026): yüze saniyede 3 kez bakılıyordu,
// kayıt saniyede 25 kare. Şimdi yüz küçültülmüş karede (en çok 320 piksel, ~4 kat hızlı) her analiz karesinde aranır
// ve kutu, son iki bulgu arasındaki kayma kadar her yöne büyütülür; yüz hareket ederken de kapalı kalır.
const faceCv=document.createElement('canvas');
function findFaces(){
  if(!faceDet||faceBusy||!canvas.width)return;
  const k=Math.min(1,320/Math.max(canvas.width,canvas.height));
  faceCv.width=Math.round(canvas.width*k);faceCv.height=Math.round(canvas.height*k);
  faceCv.getContext('2d',{willReadFrequently:true}).drawImage(canvas,0,0,faceCv.width,faceCv.height);
  faceBusy=true;const W=faceCv.width,H=faceCv.height,old=liveFaces();
  faceDet.detect(faceCv).then(list=>{
    // Yüzün çevresi de (saç, kulak) kapansın: kutu %80 büyütülür.
    faces=list.map(f=>{
      const b=f.boundingBox,m=.4,box=[(b.x-b.width*m)/W,(b.y-b.height*m)/H,b.width*(1+2*m)/W,b.height*(1+2*m)/H];
      const cx=box[0]+box[2]/2,cy=box[1]+box[3]/2;
      const p=old.map(o=>[o,Math.hypot(o[0]+o[2]/2-cx,o[1]+o[3]/2-cy)]).sort((a,b)=>a[1]-b[1])[0];
      if(!p||p[1]>box[2]*2)return box;
      const dx=Math.abs(p[0][0]+p[0][2]/2-cx),dy=Math.abs(p[0][1]+p[0][3]/2-cy);
      return[box[0]-dx,box[1]-dy,box[2]+2*dx,box[3]+2*dy];
    });
    if(faces.length)faceAt=performance.now();
  }).catch(e=>{if(!faceDet.own&&e?.name==='NotSupportedError'){faceDet=ownFaceDetector();return}if(rec)rec.noFace=true;if(source&&!faceWarned){faceWarned=true;warn('Yüz gizleme hata verdi; kayıtta yüzler görünebilir.');seq.event(frameTime,'note','face','Yüz gizleme hata verdi')}}).finally(()=>{faceBusy=false});
}
function liveFaces(){return performance.now()-faceAt<1500?faces:[]}
function faceBoxes(){
  const list=liveFaces(),host=$('surface');
  host.querySelectorAll('.faceblur').forEach((e,i)=>{if(i>=list.length)e.remove()});
  list.forEach((f,i)=>{
    let e=host.querySelectorAll('.faceblur')[i];
    if(!e){e=document.createElement('div');e.className='faceblur';host.append(e)}
    ['left','top','width','height'].forEach((k,j)=>e.style[k]=f[j]*100+'%');
  });
}
// Kayıt ve son kare için: kutuları kaba mozaikle kapatır. sx,sy,sw,sh: analiz karesinin çizilen görüntüdeki yeri.
const tiny=document.createElement('canvas');
function mosaic(g,sx,sy,sw,sh){
  for(const [x,y,w,h] of liveFaces()){
    const X=Math.max(0,sx+x*sw),Y=Math.max(0,sy+y*sh),Wd=Math.min(g.canvas.width-X,w*sw),Hd=Math.min(g.canvas.height-Y,h*sh);
    if(Wd<2||Hd<2)continue;
    tiny.width=8;tiny.height=Math.max(2,Math.round(8*Hd/Wd));
    const t=tiny.getContext('2d');t.drawImage(g.canvas,X,Y,Wd,Hd,0,0,tiny.width,tiny.height);
    g.save();g.imageSmoothingEnabled=false;g.drawImage(tiny,0,0,tiny.width,tiny.height,X,Y,Wd,Hd);g.restore();
  }
}
function idle(){
  feed.hidden=true;still.hidden=true;$('surface').hidden=true;$('blueprint').hidden=false;
  $('tag').textContent='Kamera kapalı';$('quality').textContent=online?'Analiz hazır':'Analiz yükleniyor…';
}
function focusMode(on){document.body.classList.toggle('focus',on);fit()}
$('zoom').onclick=()=>focusMode(!document.body.classList.contains('focus'));
document.addEventListener('keydown',e=>{if(e.key==='Escape')focusMode(false)});
$('mode').onchange=()=>{warn();resetSequence();idle();render()};
$('guide').onclick=()=>$('guideD').showModal();
$('prefs').onclick=()=>{listDevices();$('settingsD').showModal()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('trial').onclick=()=>{
  enableAudio();warn();idle();resetSequence('fixture');sim=true;
  let t=0;
  for(const k of ['loaded','ccw'])for(let i=0;i<7;i++)seq.observe(t+=.1,{[k]:1,...(k==='ccw'?{cap:1}:{})});
  seq.close(t,'Deneme');$('tag').textContent='Uyarı denemesi';$('quality').textContent=$('sound').checked?'Ses testi':'Ses kapalı';
  render();
};
// Canlı kamera kaydı (kullanıcı, 16.12.2026): çevrim bitince video İndirilenler klasörüne kaydedilir;
// sonra "Video seç" ile tekrar oynatılıp kurallar ayarlanabilir. Kayıt cihazdan dışarı gönderilmez.
let rec=null,recDir=null,recTarget=null,recServer="";
// Bilgisayar sürümünde yerel sunucu kayıt klasörünü bildirir; sitede bu adres yoktur.
if(location.hostname==='localhost')fetch('/kayit-durum').then(r=>r.ok?r.json():null).then(j=>{if(j&&j.klasor){recServer=j.klasor;$('recdirRow').hidden=$('recdirNote').hidden=true}}).catch(()=>{});
// Kayıt klasörü (kullanıcı: İndirilenler yerine masaüstünde bir klasör). Tarayıcı kendiliğinden klasöre
// yazamaz; kullanıcı Ayarlar'dan bir kez seçer, seçim IndexedDB'de saklanır (yalnız Chrome/Edge bilgisayar).
function idb(op,val){
  return new Promise(res=>{try{
    const q=indexedDB.open('pk',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');
    q.onsuccess=()=>{const tx=q.result.transaction('kv',op==='get'?'readonly':'readwrite'),s=tx.objectStore('kv');
      const r=op==='get'?s.get('recdir'):s.put(val,'recdir');r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)};
    q.onerror=()=>res(null);
  }catch{res(null)}});
}
function recDirLabel(){$('recdir').textContent=recDir?recDir.name:'Klasör seç'}
if(window.showDirectoryPicker){
  $('recdirRow').hidden=$('recdirNote').hidden=false;
  idb('get').then(h=>{if(h){recDir=h;recDirLabel()}});
  $('recdir').onclick=async()=>{
    try{recDir=await showDirectoryPicker({id:'pk-kayit',mode:'readwrite',startIn:'desktop'});await idb('put',recDir);recDirLabel()}catch{}
  };
}
// Kamerayı başlat tıklamasında çağrılır: tarayıcı yeniden açıldıysa klasör izni bir kez tekrar sorulur.
async function recDirReady(){
  if(!recDir)return false;
  try{
    if(await recDir.queryPermission({mode:'readwrite'})==='granted')return true;
    return await recDir.requestPermission({mode:'readwrite'})==='granted';
  }catch{return false}
}
let recSeq=0;
function fileStamp(d=new Date()){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+p(d.getHours())+'-'+p(d.getMinutes())+'-'+p(d.getSeconds())}
// Kayıt parçası diske eklenir; olmazsa bir kez daha denenir. Sunucu disk boşluğunu korur (en az 20 GB):
// eski kayıtları sildiyse ya da disk doluysa ekranda yazılır.
async function recSend(r,blob){
  for(let i=0;i<2;i++){
    try{
      const q=await fetch('/ekle/'+encodeURIComponent(r.tmp),{method:'POST',body:blob});
      if(q.ok){const n=Number(q.headers.get('X-Silinen'))||0;if(n)warn('Disk dolmak üzere: en eski '+n+' kayıt silindi. Boş yer: '+(q.headers.get('X-Bos')||'?')+' GB.');return true}
      if(q.status===507){if(!r.full){r.full=true;warn('Disk dolu: kayıt diske yazılamıyor. Bilgisayarda yer açın.')}return false}
    }catch{}
    await new Promise(s=>setTimeout(s,500));
  }
  if(!r.lost){r.lost=true;warn('Kaydın bir bölümü diske yazılamadı. Programı PistonKontrol.bat ile açtığınızı kontrol edin.')}
  return false;
}
function recStart(){
  if(!window.MediaRecorder||!stream)return;
  try{
    // VP8: VP9 kodlaması zayıf bilgisayarda işlemciyi çok yorar (fabrika bilgisayarı, 21.12.2026).
    const mime=["video/webm;codecs=vp8","video/webm;codecs=vp9","video/webm","video/mp4"].find(m=>MediaRecorder.isTypeSupported(m));
    // Yüz bulma varsa kayıt, yüzleri mozaiklenmiş kopyadan alınır (saniyede 25 kare, en çok 1280 piksel).
    let track=stream.getVideoTracks(),rc=null,draw=null;
    if(faceDet){
      rc=document.createElement('canvas');const g=rc.getContext('2d',{alpha:false});
      draw=()=>{
        if(!feed.videoWidth)return;
        const vw=feed.videoWidth,vh=feed.videoHeight,k=Math.min(1,1280/Math.max(vw,vh));
        if(rc.width!==Math.round(vw*k)){rc.width=Math.round(vw*k);rc.height=Math.round(vh*k)}
        // Yakınlaştırmada kayda da ekranda görünen bölge girer (denetim 22.12.2026: yüz yalnız bu bölgede aranıyor; tam kare
        // kaydedilince kenardaki yüzler mozaiklenmeden kayda giriyordu). Kayıt boyutu değişmez, bölge tam kareye büyütülür.
        const dz=digitalZoom(),sw=vw/dz,sh=vh/dz;
        g.drawImage(feed,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,rc.width,rc.height);
        mosaic(g,0,0,rc.width,rc.height);
      };
      draw();track=rc.captureStream(25).getVideoTracks();
    }
    const r=new MediaRecorder(new MediaStream(track),mime?{mimeType:mime,videoBitsPerSecond:4e6}:{videoBitsPerSecond:4e6});
    // Bilgisayar sürümünde kayıt 2 sn'de bir diske eklenir (inceleme 20.12.2026): elektrik kesilse ya da program
    // çökse en çok birkaç saniye kaybolur. Yarım kalan dosyayı sunucu sonraki açılışta "yarim" adıyla kayıt klasörüne koyar.
    r.ext=(mime||'').includes('mp4')?'.mp4':'.webm';r.live=!!recServer;r.q=Promise.resolve();
    r.tmp='PistonKontrol-kayit-'+fileStamp()+'-'+(++recSeq)+r.ext;
    r.chunks=[];r.t0=frameTime;r.dir=recTarget;r.noFace=!faceDet;
    r.ondataavailable=e=>{if(!e.data.size)return;if(r.live){const b=e.data;r.q=r.q.then(()=>recSend(r,b))}else r.chunks.push(e.data)};
    r.start(r.live?2000:1000);rec=r;
    // Yüz gizlemeli kaydın kendi görüntü izi kayıt bitince kapatılır (uzun vardiyada birikmesin).
    if(rc){r.own=track;const loop=setInterval(()=>{if(rec!==r){clearInterval(loop);return}draw()},40)}
    // Uzun çevrimde dosya çok büyümesin: kayıt 10 dakikada bir "parca" olarak yazılır, çevrim sürer.
    r.split=setTimeout(()=>{if(rec===r&&source==="live"){recStop(recLabel("parca"));recStart()}},6e5);
  }catch{rec=null}
}
function recStop(label,log=true){
  const r=rec;rec=null;if(!r)return;clearTimeout(r.split);
  const name="PistonKontrol-kayit-"+fileStamp()+"-"+label;
  // Olay kaydı (kullanıcı, 16.12.2026): bilgisayar sürümünde videonun yanına aynı adla .csv kendiliğinden yazılır
  // (adımların ve uyarıların saniyeleri, elle onaylar). "Video saniyesi" kaydın kendi süresidir.
  if(log&&recServer){
    const t0=r.t0||0,q=v=>'"'+String(v).replaceAll('"','""')+'"',sec=x=>x.toFixed(1).replace('.',',');
    const rows=[['Video saniyesi','Kamera saniyesi','Tür','Olay'].map(q).join(';')]
      .concat(r.noFace?[['','','Not','Yüz gizleme bu kayıtta çalışmadı; yüzler görünebilir.'].map(q).join(';')]:[])
      // 10 dakikalık parçada yalnız o parçanın olayları yazılır (inceleme 20.12.2026: önceki olaylar tekrar ediyordu).
      .concat(seq.events.filter(e=>e.t>=t0-.05).map(e=>[sec(Math.max(0,e.t-t0)),sec(e.t),({step:'Adım',alarm:'Uyarı',manual:'Elle onay',cycle:'Çevrim',note:'Not',context:'Ortam',sound:'Ses'})[e.kind]||e.kind,e.message].map(q).join(';')))
      // Bilgisayarın hızı da yazılır: fabrika bilgisayarında parçaya kaç ms'de bir bakılabildiği kayıttan görülsün (24.12.2026).
      .concat([[ '','','Hız','Analiz '+stats().hz+' kare/sn · parça bakışı '+(yoloMs.length?[...yoloMs].sort((a,b)=>a-b)[yoloMs.length>>1]:0)+' ms'].map(q).join(';')])
      .concat([[ '','','Sonuç',seq.flags.size?'Operasyonu kontrol et':'Tamam'].map(q).join(';')]);
    fetch('/kayit/'+encodeURIComponent(name+'.csv'),{method:'PUT',keepalive:true,body:new Blob(['\ufeff',rows.join('\r\n')],{type:'text/csv;charset=utf-8'})}).catch(()=>{});
  }
  // Pencere kapanıyorsa kaydın bitmesi beklenemez: dosya hemen son adına taşınır; geç gelen son parçayı
  // sunucu taşınmış dosyanın sonuna ekler.
  if(r.live&&unloading)fetch('/bitir/'+encodeURIComponent(r.tmp)+'/'+encodeURIComponent(name+r.ext),{method:'POST',keepalive:true}).catch(()=>{});
  const dir=r.dir;
  r.onstop=async()=>{
    r.own?.forEach(k=>k.stop());
    if(r.live){
      // Parçalar zaten diskte; dosya adını alır ve sonuca göre Tamam/Kontrol/Elle-Onay klasörüne taşınır.
      await r.q;const file=name+r.ext;
      try{const q=await fetch('/bitir/'+encodeURIComponent(r.tmp)+'/'+encodeURIComponent(file),{method:'POST',keepalive:true});
        if(q.ok){warn("Video kaydı masaüstündeki "+recServer+" klasörüne kaydedildi: "+file);return}
        if(q.status===404)return;}catch{}
      warn('Video kaydı yerine taşınamadı. Program yeniden açılınca kayıt klasörüne "yarim" adıyla konacak.');
      return;
    }
    const type=r.mimeType||"video/webm",blob=new Blob(r.chunks,{type});r.chunks=[];
    if(!blob.size)return;
    const file=name+(type.includes("mp4")?".mp4":".webm");
    // Bilgisayar sürümü (flaş bellekle kurulan, kurulum/sunucu.ps1): kayıt sorusuz masaüstü klasörüne yazılır.
    if(recServer){
      try{const q=await fetch('/kayit/'+encodeURIComponent(file),{method:'PUT',body:blob});
        if(q.ok){warn("Video kaydı masaüstündeki "+recServer+" klasörüne kaydedildi: "+file);return}}catch{}
    }
    if(dir){
      try{const w=await (await dir.getFileHandle(file,{create:true})).createWritable();await w.write(blob);await w.close();
        warn("Video kaydı "+dir.name+" klasörüne kaydedildi: "+file);return}
      catch{}
    }
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=file;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    warn("Video kaydı İndirilenler klasörüne kaydedildi: "+a.download);
  };
  // Kamera koptuysa kaydedici kendiliğinden durmuş olabilir; o zaman bitirme işi elle çalıştırılır (dosya yarım kalmasın).
  if(r.state==="inactive")r.onstop?.();else try{r.stop()}catch{r.onstop?.()}
}
// Sıradaki piston (kullanıcı, 16.12.2026): operatör bir operasyonda 3 piston yapar. Tam çevrimde 8/8 olunca 2 sn sonra
// çevrim kendiliğinden kapanır (kayıt dosyası ve lamba rengi bu pistona göre), kamera kapanmadan yeni çevrim başlar.
// Lamba yeni pistonun ilk adımı onaylanınca söner.
// Yeni çevrimin ilk 5 sn'si sayılmaz: bitmiş piston hâlâ aparatta/görüntüde (01.01.15: 2,7 sn sonra eski pistonun
// iç O-ringi yeni pistonun adımı sanıldı); operatör bu sürede pistonu alıp yenisini eline alır.
let pistonNo=1,doneAt=null,lampHold=false,restartAt=null,cycleT0=0;
// Çevrimin kare hızı ve motor süresi. Piston değişince kare sayacı sıfırlanır, süre de o pistonun başından ölçülür
// (inceleme 20.12.2026: 2. pistondan sonra Hz yanlış, otomatik kapanan pistonda 0 Hz yazılıyordu).
function stats(){
  const span=frameTime-cycleT0,sorted=[...msList].sort((a,b)=>a-b),pick=p=>sorted.length?Math.round(sorted[Math.floor(sorted.length*p)]):0;
  return {hz:span>0?Math.round(frameCount/span*10)/10:0,ms:pick(.5),p90:pick(.9)};
}
function pushResult(kind){
  const s=stats();
  results.push({date:new Date().toLocaleString('tr-TR'),mode:seq.mode,kind,piston:pistonNo,events:seq.events,status:seq.status(),count:frameCount,...s,gapMax:Math.round(gapMax),gapLong,soft:softRun,zoom:mag.toFixed(1).replace('.',',')+'× '+(hwZoom?'kamera':'dijital')});
  if(results.length>20)results.shift();
}
// Kayıt dosyasının adı tek yerde belirlenir; sunucu bu adlara göre Tamam/Kontrol/Elle-Onay klasörüne koyar.
function outcome(){return seq.flags.size?'kontrol':seq.events.some(e=>e.kind==='manual')?'elle':'tamam'}
function recLabel(base){return base+'-piston'+pistonNo}
function nextPiston(t){
  seq.close(t,'Piston '+pistonNo+' tamam');
  pushResult(source);
  const flagged=seq.flags.size>0;
  if(source==='live'){recStop(recLabel(outcome()));recStart()}
  lamp(flagged?'kirmizi':'yesil');lampHold=true;
  pistonNo++;doneAt=null;restartAt=t;cycleT0=t;yoloC=yoloIz=yoloKare=null;
  // Biten pistonun montaj yeri yedek sayılmasın; masadaki gerçek yedeklerin kaydı kalır.
  yoloPark=yoloPark.filter(z=>!z.el);yoloOnce=[];
  resetSequence();
  seq.event(t,'cycle','next','Piston '+pistonNo+' · yeni çevrim kendiliğinden başladı');
  worker.postMessage({kind:'start',mode:seq.mode,sharpen:softRun,view:$('view').value,next:true});
  pistonTag();render();
}
function pistonTag(){$('tag').textContent=(source==='file'?'Video analizi':rec?'Canlı · kayıt':'Canlı')+' · Piston '+pistonNo}
function release(){
  clearTimeout(timer);clearInterval(watchdog);processing=false;pendingEnd=false;
  if(stream){stream.getTracks().forEach(k=>{k.onended=null;k.stop()});stream=null}
  yoloC=yoloIz=yoloKare=yoloBos=yoloHicYer=null;yoloHic=0;yoloSonKare=null;yoloPark=[];yoloOnce=[];yoloGecmis=[];yoloGecen=[];yoloKucuk=null;yoloBox=-9;feed.onended=feed.onerror=feed.onloadeddata=feed.onresize=null;wide=false;show();
  feed.pause();feed.srcObject=null;feed.removeAttribute('src');feed.load();
  if(url){URL.revokeObjectURL(url);url=null}
  lock?.release().catch(()=>{});lock=null;
  meter?.disconnect();meter=null;
  hwZoom=null;feed.style.transform='';$('target').hidden=true;faces=[];faceAt=-9;faceBoxes();
}
function finish(reason='Çevrim sonu',error=''){
  if(!source)return;
  const kind=source;source='';run++;focusMode(false);
  if(error)seq.alert(frameTime,'input',error);
  // Son pistondan sonra kendiliğinden açılan, hiç adımı olmayan çevrim eksik sayılmaz; kaydı atılır (lamba son pistonun renginde kalır).
  const empty=pistonNo>1&&!seq.flags.size&&seq.remaining().length===seq.steps.length;
  if(empty)seq.event(frameTime,'cycle','end','Çevrim bitti · '+(pistonNo-1)+' piston tamamlandı');else seq.close(frameTime,reason);
  const {hz,ms}=stats();
  if(!empty)pushResult(kind);
  if(frameCount){
    still.width=canvas.width;still.height=canvas.height;still.getContext('2d').drawImage(canvas,0,0);mosaic(still.getContext('2d'),0,0,still.width,still.height);
    still.hidden=false;feed.hidden=true;
  }else idle();
  // Kullanıcı: çevrim alarmsız bitince yeşil, alarmda kırmızı; renk bir sonraki çevrime kadar kalır.
  // Kullanıcı (16.12.2026): her görüntü kayda girsin; adımı olmayan son çevrim de silinmez, "bos" adıyla ana klasöre yazılır.
  if(kind==="live"){recStop(recLabel(empty?"bos":outcome()));if(!empty)lamp(seq.flags.size?"kirmizi":"yesil")}
  stage.classList.remove('active');release();worker?.postMessage({kind:'stop'});
  $('tag').textContent=seq.flags.size?'Operasyonu kontrol et · Çevrim bitti':'Çevrim bitti';
  $('quality').textContent=frameCount+' kare · '+hz.toFixed(1).replace('.',',')+' Hz · '+ms+' ms';$('timer').textContent=time(frameTime);fit();render();
}
$('finish').onclick=()=>finish();
// Motor durursa (inceleme 20.12.2026) kendiliğinden yeniden yüklenir; sayfayı yenilemek gerekmez.
// Art arda 3 başarısız denemeden sonra durur ve kullanıcıya bildirir.
let engineRetry=0,frameErr=0;
function failEngine(){
  if(source)finish('İşlem kesildi','Analiz motoru durdu.');
  worker?.terminate();worker=null;online=false;render();
  if(engineRetry<3){engineRetry++;$('quality').textContent='Analiz yeniden başlatılıyor…';setTimeout(loadEngine,1500);return}
  $('quality').textContent='Motor başlatılamadı';
  warn(DESKTOP?'Analiz motoru başlatılamadı. Programı kapatıp PistonKontrol.bat ile yeniden açın.':'Analiz yüklenemedi. İnternet bağlantısını kontrol edip sayfayı yeniden açın.');
}
// YOLO'nun gördüğü pistonlardan eldekini seçer (kullanıcı: odak hep eldeki pistonda; 14_36'da bakış yandaki yedeğe kayıyordu, 22.12.2026):
//  - Son bakışta izlenen pistonun (yoloIz) devamı olan, yani ona en yakın piston seçilir; çok uzaktaki piston onun devamı değildir.
//  - 3 sn yerinden kıpırdamayan piston tezgâhtaki yedektir (yoloPark). Zaten o izlenmiyorsa seçilmez; izleniyorsa ve yakında
//    gerçekten hareket eden bir piston varsa ona geçilir. Kadrajın kenarında kesilen pistonun yalnız kesilmeyen kenarları karşılaştırılır.
//  - Yeşil kare yeni bir yere geçtiyse (yoloKare) başlangıç noktası odur; eski yerinde bekleyen kare izlemeyi bozmaz.
let yoloIz=null,yoloPark=[],yoloOnce=[],yoloKare=null,yoloSonKare=null,yoloGecmis=[],yoloAra=0,yoloTur=0,yoloBos=null,yoloBosTur=0,yoloHic=0,yoloHicYer=null,yoloSn=.25;
// Uzaklık sınırları 1280 piksel genişliğe göre yazıldı; kamera başka çözünürlük verirse ölçeklenir. yoloSn: son bakış kaç saniye sürdü.
const yoloPx=()=>(feed.videoWidth||1280)/1280;
//  - Kare masadaki yedeğe atlarsa uyulmaz (yoloKareGeldi). Piston kaybolursa ya da izlenen piston 3 sn kıpırdamazsa çevre taranır (yoloMerkez).
const yedekMi=c=>yoloPark.some(z=>z.park&&Math.hypot(z.x-c.x,z.y-c.y)<45*yoloPx());
// Duran piston: bulunduğu yer 2–12 sn önceki görüntüyle aynıysa (320×180 gri, ortalama fark ≤ 5) masadaki yedektir. Ölçüm (5 video, 126 bakış):
// eldeki piston hep ≥ 9,5; yanlışlıkla seçilen yedek 4,1. Yavaş bilgisayarda izleme elin üzerinden geçtiği yedeğe atlıyordu (14_35 27,5 sn).
const yoloKucukC=document.createElement('canvas'),ykc=yoloKucukC.getContext('2d',{alpha:false,willReadFrequently:true});yoloKucukC.width=320;yoloKucukC.height=180;
let yoloGecen=[],yoloKucuk=null;
function yoloKucukAl(t){
  ykc.drawImage(feed,0,0,320,180);const p=ykc.getImageData(0,0,320,180).data,g=new Uint8Array(57600);
  for(let i=0,j=0;i<57600;i++,j+=4)g[i]=(p[j]*77+p[j+1]*150+p[j+2]*29)>>8;
  yoloKucuk={t,g};if(yoloGecen.length&&t<yoloGecen[yoloGecen.length-1].t)yoloGecen=[];
  if(!yoloGecen.length||t-yoloGecen[yoloGecen.length-1].t>=.45)yoloGecen.push(yoloKucuk);
  while(t-yoloGecen[0].t>12)yoloGecen.shift();
}
// Ellerin çalıştığı yer: 0,25–1,2 sn önceki küçük görüntüye göre en çok değişen, bir bakış genişliğindeki (360×305) bölgenin ortası. Bakış masadaki yedeğe
// takılınca sabit noktalar sırayla deneniyordu; 24.12 11_45 kaydında 2 sn bulamadı ve o sırada takılan siyah O-ring hiç görülmedi.
function yoloHareket(){
  const a=yoloKucuk,b=yoloGecen.filter(z=>a&&a.t-z.t>=.25&&a.t-z.t<=1.2).pop();if(!b)return null;
  const h=new Float64Array(41*23),w=41;let top=0; // 8 piksellik hücreler, toplam tablosu
  for(let y=0;y<22;y++)for(let x=0;x<40;x++){
    let n=0;for(let j=1;j<8;j+=2)for(let i=1;i<8;i+=2){const o=(y*8+j)*320+x*8+i;if(Math.abs(a.g[o]-b.g[o])>18)n++}
    top+=n;h[(y+1)*w+x+1]=n+h[y*w+x+1]+h[(y+1)*w+x]-h[y*w+x];
  }
  if(top<40)return null;
  let en=0,X=0,Y=0;for(let y=0;y+9<=22;y++)for(let x=0;x+11<=40;x++){const v=h[(y+9)*w+x+11]-h[y*w+x+11]-h[(y+9)*w+x]+h[y*w+x];if(v>en){en=v;X=x+5.5;Y=y+4.5}}
  return en<30?null:{x:X*8*feed.videoWidth/320,y:Y*8*feed.videoHeight/180};
}
function yoloDuruyor(q){
  const a=yoloKucuk;if(!a)return false;
  const X=q.x*320/feed.videoWidth|0,Y=q.y*180/feed.videoHeight|0,x0=Math.max(0,X-11),x1=Math.min(319,X+11),y0=Math.max(0,Y-11),y1=Math.min(179,Y+11),n=(x1-x0+1)*(y1-y0+1);
  if(x1-x0<12||y1-y0<12)return false;
  for(const b of yoloGecen){
    if(a.t-b.t<2)break;
    let m=0,f=0;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)m+=a.g[y*320+x]-b.g[y*320+x];m/=n;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)f+=Math.abs(a.g[y*320+x]-b.g[y*320+x]-m);
    if(f/n<=5)return true;
  }
  return false;
}
function yoloKareGeldi(c){
  const yeni=!yoloSonKare||Math.hypot(c.x-yoloSonKare.x,c.y-yoloSonKare.y)>=3*yoloPx();yoloSonKare={x:c.x,y:c.y};
  if(!yoloC){yoloC=c;return}
  if(!yeni||yedekMi(c))return;
  // Kare başka yerdeyken izlenen piston en az iki bakıştır yerinde ve boşsa o masadaki yedektir; kareye dönülür (14_36 12. sn, 13_13 11. ve 17. sn).
  if(!yoloIz||yoloIz.park||yoloHic>=1.1||c.t-yoloIz.t>Math.max(.8,2*yoloSn+.4)||Math.hypot(c.x-yoloIz.x,c.y-yoloIz.y)<150*yoloPx()){yoloKare=c;yoloC=c}
}
const yoloKareBos=k=>!!yoloBos&&!!k&&Math.hypot(k.x-yoloBos.x,k.y-yoloBos.y)<60*yoloPx();
// Yeni piston ele alınınca yeşil kare onu 1–2 sn sonra buluyor; hızlı operatör o arada ilk halkayı takmış oluyordu (24.12 11_45 kaydı: kahverengi
// 1,8 sn'de). Kare gelene kadar ellerin çalıştığı yere bakılır: önceki pistonların montaj yeri, ilk pistonda görüntünün üst ortası.
let yoloBasT=-9;
function yoloBasla(t){
  if(t>=yoloBasT&&t-yoloBasT<.3)return null;
  yoloBasT=t;const har=yoloHareket();if(har&&yoloAra++%2===0)return {...har,ara:true};
  const o=k=>yoloGecmis.map(q=>q[k]).sort((a,b)=>a-b)[yoloGecmis.length>>1];
  return yoloGecmis.length?{x:o('x'),y:o('y'),ara:true}:{x:.51*feed.videoWidth,y:.23*feed.videoHeight,ara:true};
}
function yoloMerkez(t){
  // Kare eldivene ya da aparata kaydıysa orada piston görülmez (yoloBos): bir bakış karede, bir bakış pistonun son görüldüğü yerde yapılır
  // (13_12 kaydı 20,5 sn). Kare yeni bir yere geçtiyse önce oraya bakılır (13_18 kaydı 17,8 sn).
  const s0=yoloGecmis[yoloGecmis.length-1],y0=yoloPx();
  if(yoloKare&&s0&&yoloKareBos(yoloKare)&&Math.hypot(yoloKare.x-s0.x,yoloKare.y-s0.y)>60*y0&&++yoloBosTur%2===1)return {x:s0.x,y:s0.y,ara:true};
  if(yoloKare&&t-yoloKare.t<Math.max(.5,yoloSn+.4))return {...yoloC,ara:false};
  if(yoloIz&&t-yoloIz.t<Math.max(.7,2*yoloSn+.4)&&!(yoloIz.park&&++yoloTur%2===0))return {...yoloC,ara:false};
  if(!yoloGecmis.length)return t-yoloC.t>6?null:{...yoloC,ara:false};
  const o=k=>yoloGecmis.map(q=>q[k]).sort((a,b)=>a-b)[yoloGecmis.length>>1],m={x:o('x'),y:o('y')},son=yoloGecmis[yoloGecmis.length-1];
  const u=yoloPx(),A=[son,m,{x:m.x+170*u,y:m.y},{x:m.x,y:m.y-140*u},{x:m.x-170*u,y:m.y},{x:m.x,y:m.y+140*u}];
  // Bir arama ellerin çalıştığı yerde, bir arama sıradaki bilinen yerde.
  const har=yoloHareket();if(har&&yoloAra%2===0){yoloAra++;return {...har,ara:true}}
  return {...A[(yoloAra++>>1)%A.length],ara:true};
}
// İki kutunun (sol, üst, sağ, alt) ortak alanının birleşik alana oranı.
const ortak=(a,b)=>{const k=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));return k/((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-k)};
function yoloSec(ps,x0,y0,s,t,ara){
  const L=ps.map(a=>{const k=[a[2],a[3],a[4],a[5]],ic=[a[2]>5,a[3]>5,a[4]<411,a[5]<347];return {a,x:x0+(a[2]+a[4])/2*s,y:y0+(a[3]+a[5])/2*s,k:k.map((v,i)=>(i%2?y0:x0)+v*s),ic}});
  const ayni=(p,q,e=8)=>{let n=0;for(let i=0;i<4;i++)if(p.ic[i]&&q.ic[i]){if(Math.abs(p.k[i]-q.k[i])>e*s/.865)return false;n++}return n>=2};
  for(const q of L){
    // El önünden geçerken yedeğin kutusu 10 piksel oynuyor; ilk 10 sn'de kenarlar yerine ortak alana bakılır, yoksa yedek hiç tanınmıyor.
    const ilk=t-cycleT0<10,e=yoloPark.find(z=>ayni(z,q))||(ilk&&yoloPark.find(z=>ortak(z.k,q.k)>=.8));
    if(e){e.t=t;e.yok=0;if(q.ic.every(Boolean)&&!e.ic.every(Boolean)){e.k=q.k;e.ic=q.ic;e.x=q.x;e.y=q.y}
      // Masadaki piston 1–2 piksel, eldeki 4 pikselden çok oynuyor (ölçüm 14_36): 0,8 sn hiç oynamayan da yedektir.
      if(ayni(e.dur,q,3)||(ilk&&(L.length>1||(yoloHic>=1.6&&yoloIz&&Math.hypot(q.x-yoloIz.x,q.y-yoloIz.y)<20*yoloPx()))&&ortak(e.dur.k,q.k)>=.85))e.durN++;else{e.dur={k:q.k,ic:q.ic,t};e.durN=1}
      // Çevrimin ilk 10 sn'sinde 0,45 sn yeter: eldeki piston hemen yanındaysa bakış, henüz tanınmamış yedeğe takılıyor ve ilk 1–2 sn'de takılan halka
      // kaçıyordu (24.12 11_45 kaydı: üst üste duran iki pistonun üstteki alındı).
      if(t-e.t0>=3||(t-e.dur.t>=(ilk?.45:.8)&&e.durN>=(ilk?3:4)))e.park=true;q.e=e}
    else yoloPark.push(q.e={...q,t0:t,t,yok:0,park:false,dur:{k:q.k,ic:q.ic,t},durN:1});
    if(!q.e.park&&yoloDuruyor(q))q.e.park=true;
  }
  yoloPark=yoloPark.filter(z=>{if(z.t===t)return true;
    if(!z.park)return t-z.t<Math.max(1,2.5*yoloSn);
    const X=(z.x-x0)/s,Y=(z.y-y0)/s;if(X>40&&X<376&&Y>40&&Y<312)z.yok++;return z.yok<6&&t-z.t<120});
  if(yoloIz&&t-yoloIz.t>Math.max(2.5,4*yoloSn))yoloIz=null;
  const kare=yoloKare&&t-yoloKare.t<Math.max(.5,yoloSn+.4)?yoloKare:null,orta={x:x0+208*s,y:y0+176*s},ref=ara?orta:kare||yoloIz||orta;
  const d=q=>Math.hypot(q.x-ref.x,q.y-ref.y),S=L.slice().sort((a,b)=>d(a)-d(b));
  const u1=yoloPx(),sinir=u1*(ara?200:kare?120:yoloIz?80+150*Math.min(1,t-yoloIz.t):170);
  const takma=q=>q.a[6]?1-q.a[6][0]:0;
  let p=ara?S.find(q=>!q.e.park&&d(q)<=sinir&&takma(q)>=.7)||S.find(q=>!q.e.park&&d(q)<=sinir):S[0]&&d(S[0])<=sinir?S[0]:null;
  // Eldeki piston yedeğin önünden geçerken yedeğin kutusu büyüyüp yeni bir piston sanılıyor (24.12 11_45, 2. sn): büyük ölçüde yedeği örten kutu da
  // yedek sayılır. Kıpırdama son 0,6 sn'deki bakışlarla ölçülür; bakış sıklaşınca iki bakış arasında piston 10 pikselden az oynuyor.
  const ortuk=q=>q.e.park||yoloPark.some(z=>z.park&&z!==q.e&&ortak(z.k,q.k)>=.65);
  // Üzerine parça takıldığı görülen piston eldekidir (ayırıcı "hiçbiri" demiyor).
  if(p&&!ara&&t-cycleT0<10&&!ortuk(p)&&takma(p)<.4){const g=S.find(q=>q!==p&&!ortuk(q)&&d(q)<170*u1&&takma(q)>=.7);if(g)p=g}
  if(p&&ortuk(p)){
    const g=S.find(q=>q!==p&&!ortuk(q)&&d(q)<170*u1&&takma(q)>=.7)||S.find(q=>q!==p&&!ortuk(q)&&d(q)<170*u1&&yoloOnce.some(o=>{const u=Math.hypot(o.x-q.x,o.y-q.y);return u>10*u1&&u<120*u1&&!o.e.park}));
    if(g)p=g;else if(p.e.park&&(!yoloIz||Math.hypot(p.x-yoloIz.x,p.y-yoloIz.y)>40*u1))p=null;
  }
  // Kare başka yere kaydıysa (yanında piston yok) izlenen pistonun devamı seçilir.
  if(!p&&kare&&yoloIz){const e=q=>Math.hypot(q.x-yoloIz.x,q.y-yoloIz.y),g=L.filter(q=>!q.e.park).sort((a,b)=>e(a)-e(b))[0];if(g&&e(g)<=u1*(80+150*Math.min(1,t-yoloIz.t)))p=g}
  for(const q of L)q.t=t;yoloOnce=yoloOnce.filter(q=>t>=q.t&&t-q.t<=Math.max(.6,1.5*yoloSn)).concat(L);
  if(!p){if(!ara){yoloBos={...orta,t};yoloBosTur=0}return null}
  yoloAra=0;
  if(kare&&d(p)>120*u1)yoloBos={x:kare.x,y:kare.y,t};else if(yoloBos&&(t-yoloBos.t>3||!yoloKareBos(yoloSonKare)))yoloBos=null;
  if(p.e.park&&!yoloIz?.park){const g=yoloGecmis.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)>45*u1);if(g.length)yoloGecmis=g;yoloTur=1}
  p.e.el=true;yoloIz={x:p.x,y:p.y,t,park:p.e.park};if(!kare||d(p)>120*u1){yoloC={x:p.x,y:p.y,t};if(kare)yoloKare=null}
  if(!p.e.park){yoloGecmis.push({x:p.x,y:p.y});if(yoloGecmis.length>60)yoloGecmis.shift()}
  return p.a;
}
// YOLO (kullanıcı, 22.12.2026): O-ring ya da teflon adımı beklenirken elindeki pistonun çevresine yakından bakar (yolo.js). Aynı anda tek
// bakış yapılır; bilgisayar yavaşsa bakış seyrekleşir, analiz yavaşlamaz. Yüklenemezse program eski kurallarla sürer.
let yoloBox=-9,yolo=null,yoloReady=false,yoloBusy=false,yoloC=null,yoloMs=[],yoloErr=0,yoloKez=0;
const yoloCanvas=document.createElement('canvas'),yc=yoloCanvas.getContext('2d',{alpha:false,willReadFrequently:true});yoloCanvas.width=416;yoloCanvas.height=352;
function loadYolo(){
  try{
    yolo=new Worker('yolo.js');
    const off=e=>{console.error('YOLO',e?.detail||e?.message||e);yolo?.terminate();yolo=null;yoloReady=yoloBusy=false;worker?.postMessage({kind:'yolo',off:true});
      // Vardiya ortasında kapanırsa 5 sn sonra yeniden açılır (en çok 3 kez); o arada eski kurallar çalışır.
      if(++yoloKez<=3)setTimeout(()=>{if(!yolo)loadYolo()},5000)};
    yolo.onerror=off;
    yolo.onmessage=({data:d})=>{
      if(d.kind==='failed'){off(d);return}
      if(d.kind==='ready'){yoloReady=true;return}
      yoloBusy=false;
      if(d.kind==='error'){if(++yoloErr>=5)off(d);return}
      yoloErr=0;yoloSn=d.ms/1000;yoloMs.push(d.ms);if(yoloMs.length>300)yoloMs.shift();
      if(!source||d.id!==run||d.kes.no!==pistonNo)return;
      const {x0,y0,s}=d.kes,ps=d.list.filter(a=>a[0]===2&&a[1]>=.4),p=yoloSec(ps,x0,y0,s,d.t,d.kes.ara);
      const best=[0,1].map(k=>{let v=null;for(const a of d.list)if(a[0]===k){
        const w=p?Math.max(0,Math.min(a[4],p[4])-Math.max(a[2],p[2]))*Math.max(0,Math.min(a[5],p[5])-Math.max(a[3],p[3]))/((a[4]-a[2])*(a[5]-a[3])):0;
        // Masadaki yedek parça, pistona takılı olanı gizlemesin: önce pistonla yeterince örtüşenler, sonra güven.
        const pay=(d.model==='t'?[.8,.6]:[.6,.7])[k],x=w>=pay;if(!v||(x&&!v[2])||(x===v[2]&&a[1]>v[0]))v=[a[1],w,x]}return v&&v.slice(0,2)});
      const vw=feed.videoWidth,vh=feed.videoHeight,z=digitalZoom(),park=yoloPark.filter(q=>q.park&&!(yoloIz&&Math.hypot(q.x-yoloIz.x,q.y-yoloIz.y)<45*yoloPx())).map(q=>[.5+(q.x/vw-.5)*z,.5+(q.y/vh-.5)*z]);
      const ay=p&&p[6];
      // Sırası gelmemiş bir parça açıkça (≥ .7) takılıyor görünürse sonraki bakış o parçanın modeliyle yapılır (atlanan operasyon, 23.12.2026).
      {const w=ay?ay.indexOf(Math.max(...ay)):0,p0=seq.remaining(),h=['inner_black','inner_green','outer_black','outer_green'][w-1];yoloKusku=YOLO_ADIM[p0[0]]&&p0.indexOf(h)>0&&ay[w]>=.7?(w%2?'o':'t'):null}
      // İzlenen piston yerinde duruyor ve üzerinde hiçbir parça takılmıyorsa puan toplar (yoloHic): masadaki yedek olabilir. Eldiven önünden
      // geçerken yedeğin ölçülen yeri 12 piksel oynuyor (13_13 11. sn), pay bu yüzden 20.
      if(p){const u=yoloHicYer&&Math.hypot(yoloIz.x-yoloHicYer.x,yoloIz.y-yoloHicYer.y)<20*yoloPx();yoloHic=ay&&ay[0]>=Math.max(...ay)?(u?yoloHic:0)+Math.min(.9,ay[0]):0;yoloHicYer={x:yoloIz.x,y:yoloIz.y}}
      // Eldeki pistonun yeri yeşil kareye de verilir: kare eldivene, aparata ya da yedek pistona kaydıysa geri döner (ust.js yerBak).
      const yer=p&&yoloIz&&!yoloIz.park?[.5+(yoloIz.x/vw-.5)*z,.5+(yoloIz.y/vh-.5)*z]:null;
      worker?.postMessage({kind:'yolo',t:d.t,ms:d.ms,ara:d.kes.ara,park,yer,piston:!!p,ay,...(d.model==='t'?{ic:best[0],dis:best[1]}:{siyah:best[0],kahve:best[1]})});
      (window.__yolo||=[]).push([+d.t.toFixed(2),d.model+(p?1:0),...best.map(v=>v?v.map(q=>+q.toFixed(2)).join('/'):'-'),ay?'0sikd'[ay.indexOf(Math.max(...ay))]+Math.max(...ay).toFixed(2):'-',d.ms,yoloIz?[yoloIz.x,yoloIz.y].map(Math.round).join(',')+(p?'':' yok')+(d.kes.ara?' ara':'')+' park'+yoloPark.filter(q=>q.park).length+(yoloSonKare?' k'+[yoloSonKare.x,yoloSonKare.y].map(Math.round)+(frameTime-yoloBox>.5?' gizli':''):''):'-']);if(window.__yolo.length>2000)window.__yolo.shift();
      yoloArdi(d.ms);
    };
  }catch(e){yolo=null;console.error('YOLO',e)}
}
let yoloKusku=null,yoloSonModel='o';
const YOLO_ADIM={inner_black:'o',outer_black:'o',inner_green:'t',outer_green:'t'};
function lookYolo(t,vw,vh){
  if(!yoloReady||yoloBusy||$('view').value!=='ust'||!YOLO_ADIM[seq.remaining()[0]])return;
  const c=yoloC?yoloMerkez(t):yoloBasla(t);if(!c)return;
  const s=360*vw/1280/416,x0=c.x-208*s,y0=c.y-176*s;
  yc.fillStyle='#727272';yc.fillRect(0,0,416,352);yoloKucukAl(t);yc.drawImage(feed,-x0/s,-y0/s,vw/s,vh/s);
  const asil=YOLO_ADIM[seq.remaining()[0]],model=yoloKusku&&yoloSonModel===asil?yoloKusku:asil;yoloSonModel=model;
  yoloBusy=true;yoloBas=performance.now();const rgba=yc.getImageData(0,0,416,352).data.buffer;
  yolo.postMessage({id:run,t,rgba,model,kes:{x0,y0,s,no:pistonNo,ara:c.ara}},[rgba]);
}
// Parça adımlarında bir bakış bitince sıradaki kare beklenmeden yenisi başlar (en sık 0,11 sn'de bir): hızlı operatör halkayı 1 sn'de takıyor.
// Bakış 160 ms'yi geçiyorsa (yavaş bilgisayar) eskisi gibi yalnız analiz karesiyle birlikte bakılır; bilgisayar boğulmasın.
let yoloBas=0;
function yoloArdi(ms){
  if(source!=='live'||ms>160||camBack)return;
  setTimeout(()=>{if(source!=='live'||camBack||yoloBusy||feed.readyState<2||feed.videoWidth<1)return;
    try{lookYolo((performance.now()-started)/1000,feed.videoWidth,feed.videoHeight)}catch(e){yoloBusy=false;console.error('YOLO',e)}},Math.max(1,110-(performance.now()-yoloBas)));
}
function loadEngine(){
  try{
    worker=new Worker('engine.js');worker.onerror=failEngine;
    worker.onmessage=({data:d})=>{
      if(d.kind==='error'){console.error(d.detail);failEngine();return}
      if(d.kind==='ready'){online=true;engineRetry=0;if(!sim)$('quality').textContent='Analiz hazır';render();offlineSetup();return}
      if(!source||d.id!==run)return;
      if(d.kind==='frameerror'){
        // Bozuk kare atlanır; çevrim sürer. Üst üste 10 hata motorun bozulduğunu gösterir.
        console.error(d.detail);processing=false;lastSeen=performance.now();
        if(++frameErr>=10){failEngine();return}
        if(frameErr===1)seq.event(d.t,'note','engine','Bir kare işlenemedi, atlandı');
        if(pendingEnd){finish('Video sonu');return}
        schedule();return;
      }
      frameErr=0;
      if(d.scores&&d.scores.tdbg!==undefined){(window.__tdbg||=[]).push(d.t.toFixed(2)+' '+d.scores.tdbg);delete d.scores.tdbg}
      processing=false;frameCount++;frameTime=d.t;lastSeen=performance.now();
      // YOLO hep yeşil karenin olduğu yere (eldeki pistona) bakar. Gerçek deneme (14_31): kendi gördüğünü izleyince
      // tezgâhın sağındaki sabit yuvarlak parçaya takılıp orada kalıyordu.
      if(d.box){yoloBox=d.t;const z=digitalZoom(),vw=feed.videoWidth,vh=feed.videoHeight;if(vw)yoloKareGeldi({x:vw/2+(d.box[0]+d.box[2]/2-.5)*vw/z,y:vh/2+(d.box[1]+d.box[3]/2-.5)*vh/z,t:d.t})}
      if(d.ms>=0){msList.push(d.ms);if(msList.length>600)msList.shift()}
      if(prevT!==null){const gap=(d.t-prevT)*1000;gapMax=Math.max(gapMax,gap);if(gap>280)gapLong++}prevT=d.t;
      const old=seq.events.length;
      if(d.frozen)seq.alert(d.t,'frozen','Görüntü dondu. Kamerayı kontrol edin.');
      ticks.push(d.t);while(ticks.length>2&&d.t-ticks[1]>3)ticks.shift();
      const elapsed=d.t-ticks[0],hz=elapsed?(ticks.length-1)/elapsed:0;
      if(seq.remaining().length&&elapsed>2.3&&hz<(seq.mode==='top'?2:3)){slowSince??=d.t;if(d.t-slowSince>=1.5)seq.alert(d.t,'slow','Kare hızı düşük. Adımlar kaçabilir. Diğer uygulamaları kapatıp tekrar deneyin.')}else slowSince=null;
      if(restartAt===null||d.t-restartAt>=5)seq.observe(d.t,d.scores,d.blocked||d.frozen);
      if(lampHold&&seq.remaining().length<seq.steps.length){lamp('kapali');lampHold=false}
      if((seq.mode==='full'||seq.mode==='top')&&!seq.remaining().length){doneAt??=d.t;if(d.t-doneAt>=2){nextPiston(d.t);box(null);if(pendingEnd){finish('Video sonu');return}schedule();return}}
      const rp=seq.remaining().some(k=>MODES.rings.includes(k));if(ringPhase&&!rp){ticks=[d.t];slowSince=null}ringPhase=rp;
      box(d.box);$('timer').textContent=time(d.t);faceBoxes();
      const quality=elapsed<.55?'Analiz ediliyor':hz.toFixed(1).replace('.',',')+' Hz';
      $('quality').textContent=(d.blocked?'Kadrajı kontrol edin':quality)+(soundLevel===null?'':' · '+soundLevel+' dBFS');
      if(seq.events.length!==old)render();
      if(pendingEnd){finish('Video sonu');return}
      schedule();
    };
  }catch{failEngine()}
}
function measure(t){
  if(!meter)return;
  const f=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(f);
  let v=0;for(const x of f)v+=x*x;
  soundLevel=Math.max(-96,Math.round(10*Math.log10(v/f.length+1e-10)));
  if(peaks.length>=6&&t-lastPeak>=.4&&soundLevel>-33&&soundLevel>[...peaks].sort((a,b)=>a-b)[Math.floor(peaks.length/2)]+9){
    lastPeak=t;seq.event(t,'sound','peak','Ani ses yükselişi · '+soundLevel+' dBFS');render();
  }
  peaks.push(soundLevel);if(peaks.length>24)peaks.shift();
}
let nextTime=0;
function schedule(){
  if(!source||processing)return;
  clearTimeout(timer);
  const t=source==='file'?feed.currentTime:(performance.now()-started)/1000;
  const delay=source==='file'?Math.min(16,(nextTime-t)*1000/feed.playbackRate):(nextTime-t)*1000;
  timer=setTimeout(grab,Math.max(1,delay));
}
function grab(){
  if(!source||processing)return;
  // Kamera yeniden bağlanırken eski (donmuş) kare analiz edilmez; yoksa "görüntü dondu" uyarısı çıkıyordu.
  if(camBack||feed.readyState<2||feed.videoWidth<1){timer=setTimeout(grab,camBack?100:35);return}
  const t=source==='file'?feed.currentTime:(performance.now()-started)/1000;
  if(t+.002<nextTime){schedule();return}
  // Kamera yeniden bağlandıysa aradaki boşluk kesinti uyarısı sayılmaz (olay kaydında not olarak duruyor).
  if(camResumed){camResumed=false}
  else if(frameCount&&t-frameTime>1.4){
    seq.alert(t,'gap','Görüntü akışında kesinti algılandı.');render();
  }
  // Aparat ve dönüş adımlarında (yalnız küçük kare gönderilir, YOLO beklemede) daha sık bakılır: hızlı dönüş kaçmasın.
  const sik=$('view').value==='ust'&&['cap','cw','ccw'].includes(seq.remaining()[0]);
  nextTime=Math.max(nextTime+(sik?.05:.1),t+(sik?.04:.075));
  const dz=digitalZoom(),vw=feed.videoWidth,vh=feed.videoHeight,sw=vw/dz,sh=vh/dz;
  const scale=624/Math.max(sw,sh);
  const w=Math.round(sw*scale),h=Math.round(sh*scale);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;fit()}
  try{
    c.drawImage(feed,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,w,h);measure(t);
    findFaces();
    const rgba=c.getImageData(0,0,w,h).data.buffer;
    // Üstten kamerada teflonlar 624 px karede kayboluyor (ince bant): teflon ve O-ring adımları beklenirken
    // (görüntünün tamamı: kamera yeri değişebilir, kullanıcı 22.12.2026; sabit şeyler ust.js sabitlik haritasıyla elenir)
    // kameranın kendi çözünürlüğünde ayrıca gönderilir. Kayda girmez.
    let hi=null;
    // Piston aparata girene kadar gönderilir: yeşil odak karesi eldeki pistonu bu görüntüyle izler (kullanıcı 22.12.2026).
    if($('view').value==='ust'&&seq.remaining().some(k=>k==='inner_green'||k==='outer_green'||k==='loaded')){
      const hx=0,hw=Math.round(sw),hh=Math.round(sh);
      if(hiCanvas.width!==hw||hiCanvas.height!==hh){hiCanvas.width=hw;hiCanvas.height=hh}
      hc.drawImage(feed,(vw-sw)/2+hx,(vh-sh)/2,hw,hh,0,0,hw,hh);
      hi={w:hw,h:hh,ox:hx,oy:0,nat:Math.round(sw),ar:sh/sw,cam:vw,data:hc.getImageData(0,0,hw,hh).data.buffer};
    }
    processing=true;worker.postMessage({kind:'frame',id:run,t,w,h,rgba,hi,rings:seq.remaining().some(k=>MODES.rings.includes(k))},hi?[rgba,hi.data]:[rgba]);
    try{lookYolo(t,vw,vh)}catch(e){yoloBusy=false;console.error('YOLO',e)}
  }catch{finish('Görüntü kesildi','Kamera karesi alınamadı.')}
}
async function openCamera(){
  if(!navigator.mediaDevices?.getUserMedia)throw Error(DESKTOP?'Kamera açılamadı. Programı PistonKontrol.bat ile açın.':'Kamera için HTTPS bağlantısını Safari veya Chrome ile açın.');
  const video={facingMode:{ideal:$('facing').value},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}};
  // Ayarlarda seçilen kamera; takılı değilse otomatik seçime dönülür.
  const cam=$('camsel').value;let silent=false;
  if(cam){delete video.facingMode;video.deviceId={exact:cam}}
  const open=async v=>{
    try{return await navigator.mediaDevices.getUserMedia({video:v,audio:$('mic').checked})}
    catch(e){if(!$('mic').checked)throw e;silent=true;return await navigator.mediaDevices.getUserMedia({video:v,audio:false})}
  };
  try{return{stream:await open(video),silent}}
  catch(e){
    if(!cam||!['OverconstrainedError','NotFoundError','NotReadableError'].includes(e.name))throw e;
    delete video.deviceId;const s=await open(video);warn('Seçilen kamera bulunamadı. Başka bir kamera açıldı; Ayarlar\'dan kontrol edin.');
    return{stream:s,silent};
  }
}
// Fabrika denemesi (21.12.2026): 40 çevrimin hepsi 2–12 sn içinde "Kamera bağlantısı kesildi" ile bitti; program
// kendini toparlamadığı için hiçbir çevrim tamamlanamadı. Artık kamera koparsa çevrim bitirilmez: kamera 1,5 sn arayla
// 8 kez yeniden açılmaya çalışılır, adım takibi kaldığı yerden sürer, kayıt yeni parçada devam eder; olay kaydına
// kopma ve geri gelme zamanı yazılır. Kamera hiç gelmezse çevrim eskisi gibi "Kamera bağlantısı kesildi" ile biter.
let camBack=null,camDrops=0;
async function camLost(id,track){
  if(source!=='live'||id!==run||camBack)return;
  const now=()=>Math.max(frameTime,(performance.now()-started)/1000),t=now();camDrops++;
  seq.event(t,'note','camera','Kamera bağlantısı koptu ('+camDrops+'. kez; '+(track?.label||'kamera')+'); yeniden bağlanılıyor');
  warn('Kamera bağlantısı koptu, yeniden bağlanılıyor…');render();
  // Kayıt burada kapatılmaz: kamera geri gelirse "parca" olarak kapanıp yenisi açılır, gelmezse çevrim sonucuyla kapanır.
  camBack=(async()=>{
    for(let i=0;i<8;i++){
      lastSeen=performance.now();
      await new Promise(r=>setTimeout(r,1500));
      if(source!=='live'||id!==run)return false;
      lastSeen=performance.now();
      try{
        const o=await openCamera();
        if(source!=='live'||id!==run){o.stream.getTracks().forEach(k=>k.stop());return false}
        stream?.getTracks().forEach(k=>{k.onended=null;k.stop()});
        stream=o.stream;feed.srcObject=stream;await feed.play().catch(()=>{});
        stream.getVideoTracks()[0].onended=e=>camLost(id,e.target);
        if(rec)recStop(recLabel('parca'));recStart();lastSeen=performance.now();camResumed=true;
        seq.event(now(),'note','camera','Kamera yeniden bağlandı ('+(i+1)+'. denemede); takip kaldığı yerden sürüyor');
        warn();pistonTag();render();return true;
      }catch(e){seq.event(now(),'note','camera','Kamera açılamadı: '+(e?.name||e))}
    }
    return false;
  })();
  const ok=await camBack;camBack=null;
  if(!ok&&source==='live'&&id===run)finish('Akış sonu','Kamera bağlantısı kesildi.');
}
let camResumed=false;
async function begin(file){
  if(!online||source||preparing)return;
  enableAudio();warn();preparing=true;render();
  // Klasör izni tıklama anında istenmeli (tarayıcı kuralı); kamera açılmadan önce sorulur.
  recTarget=!file&&!recServer&&recDir&&await recDirReady()?recDir:null;
  let silent=false;
  try{
    feed.muted=true;feed.playsInline=true;feed.hidden=false;still.hidden=true;
    $('surface').hidden=false;$('blueprint').hidden=true;
    if(file){
      url=URL.createObjectURL(file);feed.src=url;feed.playbackRate=.65;
    }else{
      const o=await openCamera();stream=o.stream;silent=o.silent;
      listDevices();
      if(stream.getAudioTracks().length&&ac){
        meter=ac.createAnalyser();meter.fftSize=2048;ac.createMediaStreamSource(stream).connect(meter);
      }
      feed.srcObject=stream;feed.playbackRate=1;
      try{const z=stream.getVideoTracks()[0].getCapabilities?.().zoom;if(z&&z.max>z.min)hwZoom={min:z.min,max:z.max}}catch{}
    }
    await feed.play();
    if(file)feed.playbackRate=.65;
    applyZoom();
    if(document.hidden)throw Error(DESKTOP?'Başlatırken program penceresi açık olsun; simge durumuna küçültmeyin.':'Başlatırken ekranı açık tutun.');
    faceSetup();
    resetSequence();source=file?'file':'live';run++;const id=run;
    started=lastSeen=performance.now();nextTime=0;
    if(silent)warn('Mikrofon açılamadı. Kamera analizi sürüyor.');
    // Yüz gizleme çalışmıyorsa sessiz geçilmez (inceleme 20.12.2026): ekranda uyarı, olay kaydında not.
    if(!file&&!faceDet){
      const m='Yüz gizleme bu pencerede çalışmıyor; kayıtta yüzler görünebilir.'+(DESKTOP?' Programı PistonKontrol.bat ile açın.':'');
      warn(m);seq.event(0,'note','face',m);
    }
    if(!file&&!DESKTOP&&stream.getVideoTracks()[0].getSettings().facingMode==='user'&&$('facing').value==='environment')warn('Arka kamera bulunamadı. Mevcut kamerayı kullanıyorum.');
    feed.onresize=orient;orient();
    if(!file){recStart();lamp("kapali")}
    pistonNo=1;doneAt=null;lampHold=false;restartAt=null;cycleT0=0;frameErr=0;faceWarned=false;stage.classList.add('active');pistonTag();
    if(!file){camDrops=0;camResumed=false;stream.getVideoTracks()[0].onended=e=>camLost(id,e.target)}
    feed.onerror=()=>finish('Akış sonu','Görüntü okunamadı.');
    feed.onended=()=>{if(processing)pendingEnd=true;else finish('Video sonu')};
    softRun=$('soft').checked;
    if($('view').value==='ust'&&seq.mode!=='fixture'&&seq.mode!=='top')warn('Üstten kamerada "Üstten kamera (8 adım)" kapsamını seçin.');
    if($('view').value!=='ust'&&seq.mode==='top')warn('"Üstten kamera (8 adım)" kapsamı üstten kamera içindir. Ayarlardan kamera yerleşimini kontrol edin.');
    worker.postMessage({kind:'start',mode:seq.mode,sharpen:softRun,view:$('view').value});
    // Canlı kamerada görüntü akıyor ama analiz bir kareye takıldıysa çevrim ve kayıt kesilmez (kullanıcı: kayıt "Çevrimi
    // bitir"e kadar sürsün; yavaş fabrika bilgisayarında analiz anlık takılabilir): bekleyen kare bırakılır, sıradakine geçilir.
    let wdT=-1;
    watchdog=setInterval(()=>{if(!(source&&id===run&&!camBack&&performance.now()-lastSeen>4100))return;
      const tr=source==='live'&&stream?.getVideoTracks()[0];
      if(tr&&tr.readyState==='live'&&feed.currentTime>wdT+1){wdT=feed.currentTime;processing=false;lastSeen=performance.now();seq.event(frameTime,'note','engine','Analiz bir kareye takıldı, sıradakine geçildi');schedule();return}
      finish('Kesinti','Görüntü akışı durdu. Kamerayı yeniden başlatın.')},800);
    if(navigator.wakeLock)navigator.wakeLock.request('screen').then(w=>{if(id===run&&source)lock=w;else w.release()}).catch(()=>{});
    fit();grab();
  }catch(e){
    release();idle();
    warn(({NotAllowedError:'Kamera izni gerekiyor. Site ayarlarından kameraya izin verin.',NotFoundError:'Kamera bulunamadı. Tarayıcıyı ve cihazı kontrol edin.',NotReadableError:'Kamera meşgul. Diğer kamera uygulamalarını kapatın.',NotSupportedError:'Video biçimi desteklenmiyor. MP4 deneyin.'})[e.name]||e.message);
  }finally{preparing=false;render()}
}
$('start').onclick=()=>begin(null);
$('choose').onclick=()=>{enableAudio();$('file').click()};
$('file').onchange=()=>{const f=$('file').files[0];$('file').value='';if(f)begin(f)};
// Bilgisayar sürümünde (port 8765) program arka planda da çalışır (kullanıcı: deneme sırasında başka program öne gelir).
// Telefonda arka planda kamera kapandığı için çevrim durdurulur.
const DESKTOP=location.hostname==='localhost'&&location.port==='8765';
document.addEventListener('visibilitychange',()=>{if(document.hidden&&source&&!DESKTOP)finish('İzleme durdu','Ekran arka plana geçti. Çevrimi tekrar başlatın.')});
// Kayıt sürerken pencere kapatılmak istenirse tarayıcı onay sorar (son video kaybolmasın).
window.addEventListener('beforeunload',e=>{if(source==='live'&&rec){e.preventDefault();e.returnValue=''}});
let unloading=false;
window.addEventListener('pagehide',()=>{unloading=true;if(source)finish('Sayfa kapandı');else release()});
$('save').onclick=()=>{
  const csv=[['Çevrim','Piston','Tarih','Kaynak','Kapsam','Saniye','Olay','Sonuç','Kare hızı (Hz)','Motor (ms)','Motor p90 (ms)','En uzun kare aralığı (ms)','280 ms üstü aralık sayısı','Bulanık kamera modu','Yakınlaştırma','Cihaz']];
  results.forEach((r,i)=>{for(const e of r.events)csv.push([i+1,r.piston||1,r.date,r.kind==='live'?'Kamera':'Video',({full:'Tam çevrim',rings:'Halka montajı',fixture:'Aparat',top:'Üstten kamera (8 adım)'})[r.mode],String(e.t).replace('.',','),e.message,r.status==='alarm'?'Operasyonu kontrol et':'Fiziksel kontrol',r.hz.toFixed(1).replace('.',','),r.ms,r.p90,r.gapMax,r.gapLong,r.soft?'Açık':'Kapalı',r.zoom||'1,0×',navigator.userAgent])});
  const rows=csv.map(a=>a.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n');
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',rows],{type:'text/csv;charset=utf-8'}));
  link.download='PistonKontrol-'+Date.now()+'.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
// Bilgisayar sürümünde telefon yazıları gizlenir, bilgisayar yazıları görünür (kullanıcı, 20.12.2026).
if(DESKTOP){document.body.classList.add('pc');document.title='PistonKontrol • Bilgisayar'}
// Kamera yerleşimi (fabrika denemesi 21.12.2026): bilgisayarda varsayılan üstten bakan sabit kamera.
// Üstten kamerada şimdilik yalnız aparat adımları görülür; kapsam "Sadece aparat" yapılır (kullanıcı değiştirebilir).
try{$('view').value=localStorage.getItem('pk-view')||(DESKTOP?'ust':'yan')}catch{$('view').value=DESKTOP?'ust':'yan'}
function viewMode(){const u=$('view').value==='ust',m=$('mode').value;if(u&&m!=='fixture'&&m!=='top'){$('mode').value='top';resetSequence()}else if(!u&&m==='top'){$('mode').value='full';resetSequence()}}
$('view').onchange=()=>{try{localStorage.setItem('pk-view',$('view').value)}catch{};viewMode();idle();render()};
viewMode();
applyZoom();idle();render();loadEngine();loadYolo();faceSetup();
let swDone=false;
function offlineSetup(){
  // Bilgisayar sürümü (kurulum/sunucu.ps1, port 8765): dosyalar zaten bu bilgisayarda; önbelleğe gerek yok.
  if(location.hostname==='localhost'&&location.port==='8765'){$('offline').textContent='Bilgisayar sürümü · internet gerekmez.';return}
  if(swDone||!('serviceWorker' in navigator))return;swDone=true;
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
    $('offline').textContent='Çevrimdışı kullanım hazır.';
  }).catch(()=>{$('offline').textContent='Çevrimdışı kullanım hazırlanamadı.'});
}
