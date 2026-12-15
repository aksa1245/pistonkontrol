/* On-device piston seal evidence. Source is a CV_8UC4 RGBA frame.
 * No filename, timing, or reference image is used. Scores are not probabilities.
 * Tuned for a visible 110–170 px silver face held as in the sample footage.
 */
(() => {
  'use strict'
  const N = 96, R = 97, rad = Math.PI / 180
  const xy = Array.from({length:N}, (_,i) => [Math.cos(i * Math.PI / 48), Math.sin(i * Math.PI / 48)])
  const templates = [8,10,11,12,13,14,15,17,20,24,29].map(r => {
    const size = 2 * r + 1, pixels = new Float32Array(size * size)
    for (let y=-r, n=0; y<=r; y++) {
      for (let x=-r; x<=r; x++) {
        const d = (x*x + (y*1.18)**2) / (r*r)
        pixels[n++] = d > .38 && d < 1 ? 1 : d < .30 ? -1.2 : 0
      }
    }
    return {size, pixels, r}
  })

  function candidates(cv, src, own) {
    const w = src.cols, h = src.rows, l = Math.min(w,h), list = []
    const hsv = own(new cv.Mat()), mask = own(new cv.Mat(h,w,cv.CV_8U))
    const white = own(new cv.Mat(h,w,cv.CV_8U))
    cv.cvtColor(src, hsv, cv.COLOR_RGB2HSV)
    const a = hsv.data, sil = mask.data, pale = white.data
    for (let i=0, j=0; i<w*h; i++, j+=3) {
      sil[i] = a[j+1] <= 54 && a[j+2] >= 125 ? 255 : 0
      pale[i] = a[j+1] <= 45 && a[j+2] >= 145 ? 255 : 0
    }
    // Look for circular metal annuli even when interrupted by fingertips.
    const small = own(new cv.Mat()), flat = own(new cv.Mat()), corr = own(new cv.Mat())
    cv.resize(mask, small, new cv.Size(0,0), .2, .2, cv.INTER_AREA)
    small.convertTo(flat, cv.CV_32F, 1/255)
    for (const {size, pixels, r} of templates) {
      if (size>Math.min(flat.rows,flat.cols)) continue
      const kernel = own(cv.matFromArray(size,size,cv.CV_32F,pixels))
      cv.matchTemplate(flat, kernel, corr, cv.TM_CCORR)
      for (let i=0; i<3; i++) {
        const {maxVal, maxLoc} = cv.minMaxLoc(corr)
        if (maxVal < r*r*.54) break
        list.push([5*(maxLoc.x+r)+2,5*(maxLoc.y+r)+2,8.8*r,10*r,90])
        cv.circle(corr, maxLoc, r, [0,0,0,0], -1)
      }
    }
    // Add inclined piston candidates from convex hulls and partial arcs.
    const gray = own(new cv.Mat()), edges = own(new cv.Mat()), opened = own(new cv.Mat())
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY)
    cv.Canny(gray,edges,37,87)
    const edgeData = edges.data, maskData = mask.data
    for (let i=0; i<w*h; i++) if (edgeData[i]) maskData[i]=0
    cv.morphologyEx(mask,opened,cv.MORPH_OPEN,own(cv.Mat.ones(4,4,cv.CV_8U)))
    const hull = own(new cv.Mat()), poly = own(new cv.Mat()), hierarchy = own(new cv.Mat())
    const seen = new Set()
    function fit(pts) {
      if (pts.rows < 6 || list.length >= 100) return
      const {center, size, angle} = cv.fitEllipse(pts)
      const x = center.x, y = center.y, a = size.width, b = size.height
      if (!(b > Math.max(52,l*.174) && b < l*.89 && a/b > .44 && a > 37 &&
            x > .35*a && x < w-.35*a && y > .35*a && y < h-.35*a)) return
      const sig = [Math.round(x/4),Math.round(y/4),Math.round(a/6),Math.round(b/6)].join(',')
      if (seen.has(sig)) return
      seen.add(sig)
      list.push([x,y,a,b,angle])
    }
    for (const layer of [edges,opened,white]) {
      const contours = own(new cv.MatVector())
      cv.findContours(layer,contours,hierarchy,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)
      const count = contours.size()
      for (let i=0; i<count && list.length<100; i++) {
        const c = contours.get(i)
        try {
          if (c.rows<10) continue
          const {width,height} = cv.boundingRect(c)
          if (Math.max(width,height)<Math.max(50,l*.16) || Math.min(width,height)<24) continue
          cv.convexHull(c,hull)
          fit(hull)
          cv.approxPolyDP(c,poly,1.55,true)
          const n = poly.rows
          if (n<7) continue
          const sign = cv.contourArea(c,true)>0 ? 1 : -1
          // Copy points out of WASM before further allocations may grow the heap.
          const p = poly.data32S.slice(), split = []
          for (let j=0; j<n; j++) {
            const prev = 2*((j+n-1)%n), next = 2*((j+1)%n)
            const ax = p[2*j]-p[prev], ay = p[2*j+1]-p[prev+1]
            const bx = p[next]-p[2*j], by = p[next+1]-p[2*j+1]
            if (sign*(ax*by-ay*bx)<0 || ax*bx+ay*by<0) split.push(j)
          }
          if (split.length) split.push(split[0]+n)
          for (let j=1; j<split.length; j++) {
            const first=split[j-1], last=split[j]
            if (last-first<5) continue
            const sub=[]
            let xmin=w,xmax=0,ymin=h,ymax=0
            for (let k=first; k<=last; k++) {
              const x=p[2*(k%n)], y=p[2*(k%n)+1]
              sub.push(x,y)
              xmin=Math.min(xmin,x); xmax=Math.max(xmax,x)
              ymin=Math.min(ymin,y); ymax=Math.max(ymax,y)
            }
            if (Math.max(xmax-xmin,ymax-ymin)<45) continue
            const pts = cv.matFromArray(last-first+1,1,cv.CV_32SC2,sub)
            try { fit(pts) } finally { pts.delete() }
          }
        } finally { c.delete() }
      }
    }
    // Skip the costly full polar projection for clearly non-metallic regions.
    const image=hsv.data
    return list.filter(([x,y,a,b,angle])=>{
      if (b<88) return false
      const c=Math.cos(angle*rad),s=Math.sin(angle*rad)
      let hits=0
      for (let i=0; i<N; i+=4) {
        const dx=xy[i][0]*a*.5, dy=xy[i][1]*b*.5
        const rx=dx*c-dy*s, ry=dx*s+dy*c
        const u=Math.round(x+rx*.76),v=Math.round(y+ry*.76)
        if (u>=0 && v>=0 && u<w && v<h) {
          const idx=(v*w+u)*3
          if (image[idx+1]<63 && image[idx+2]>120) hits++
        }
      }
      return hits>=8
    })
  }

  // Warp the candidate ellipses to polar coordinates at 96 angles.
  function sample(cv, src, list, own) {
    const mx=own(new cv.Mat(list.length*N,R,cv.CV_32F)), my=own(new cv.Mat(list.length*N,R,cv.CV_32F))
    const xMap=mx.data32F,yMap=my.data32F
    let i=0
    for (const [x,y,a,b,angle] of list) {
      const c=Math.cos(angle*rad),s=Math.sin(angle*rad)
      for (let j=0; j<N; j++) {
        const dx=xy[j][0]*a*.5, dy=xy[j][1]*b*.5
        const rx=(dx*c-dy*s)*.01, ry=(dx*s+dy*c)*.01
        for (let r=24; r<=120; r++,i++) {
          xMap[i]=x+r*rx; yMap[i]=y+r*ry
        }
      }
    }
    const warp=own(new cv.Mat()),hsv=own(new cv.Mat())
    cv.remap(src,warp,mx,my,cv.INTER_LINEAR,cv.BORDER_CONSTANT,[0,0,0,0])
    cv.cvtColor(warp,hsv,cv.COLOR_RGB2HSV)
    return hsv.data
  }

  // Reject candidates whose face is not a low-saturation metal annulus.
  function shape(data, start) {
    let face=0,inner=0,beyond=0,edge=0
    for (let a=0; a<N; a++,start+=R*3) {
      let lo=255,hi=0
      for (let i=start+3*16; i<start+3*41; i+=3) {
        const v=data[i+2]
        lo=Math.min(lo,v); hi=Math.max(hi,v)
        if (i<start+3*26 && data[i+1]<57 && v>124) inner++
      }
      edge+=hi-lo
      for (let i=start+3*42; i<start+3*63; i+=3) {
        if (data[i+1]<57 && data[i+2]>124) face++
      }
      for (let i=start+3*86; i<start+3*R; i+=3) {
        if (data[i+1]<57 && data[i+2]>124) beyond++
      }
    }
    return (face/21-.48*inner/10-.43*beyond/11+.54*edge/255)/N
  }

  // Count only adjacent color samples in the seating bands on the same face.
  // A thin dark ridge must have lighter material on both sides.
  function evidence(data,start,e,score) {
    const width=e[2],diam=e[3]
    let n=0,gleam=0,deviation=0,inside=0,hold=0,obscured=0,centerSpill=0,faceSpill=0
    let ib=0,ig=0,ob=0,og=0,ok=0
    const red=new Array(N).fill(0)
    for (let a=0; a<N; a++,start+=R*3) {
      let metal=0,bright=0,hi=0,lo=255
      let prevG=false,prevD=false,innerG=false,outerG=false,innerD=false,outerD=false
      let spillC=false,spillF=false,prevK=false,outerK=false
      for (let k=0,i=start; k<R; k++,i+=3) {
        const h=data[i],s=data[i+1],v=data[i+2]
        // Teflonun gerçek rengi turkuaz (ton 94–100). Mavi tezgâh 103 üstünde kalır.
        const green=h>=63 && h<=100 && s>36 && v>90
        const dark=k>=17 && k<86 && v<120 && v>10 && s<91 &&
                   data[i-16]>v+23 && data[i+20]>v+23
        if (k>=41 && k<63) {
          bright+=v
          lo=Math.min(lo,v); hi=Math.max(hi,v)
          if (s<57 && v>124) metal++
        }
        if (k<16) {
          if (v<115) obscured++
          if (green) spillC=true
        }
        if (green && k>=39 && k<63) spillF=true
        if ((h<21 || h>169) && s>56 && v>95) {
          if (k<35) inside++
          if (k>=70) hold++
          if (k>=63) red[a]++
        }
        if (green && prevG) {
          if (k>=18 && k<39) innerG=true
          if (k>=63 && k<87) outerG=true
        }
        if (dark && prevD) {
          if (k>=18 && k<39) innerD=true
          if (k>=61 && k<86) outerD=true
        }
        // Dış kahverengi conta takılıyken dış bantta çok koyu (v<80) bir sırt kalır; çıplak kenar daha açıktır.
        const deep=dark && v<80
        if (deep && prevK && k>=61 && k<86) outerK=true
        prevK=deep
        prevG=green; prevD=dark
      }
      if (spillC) centerSpill++
      if (spillF) faceSpill++
      if (metal<16) continue
      n++; gleam+=bright; deviation+=hi-lo
      if (innerD) ib++
      if (outerK) ok++
      if (innerG) ig++
      if (outerD) ob++
      if (outerG) og++
    }
    inside/=N*35; hold/=N*27
    // Elin pistona değmesi: deliğin içinde ya da dış kenarda kırmızı eldiven / ten.
    const near=inside+hold
    // İki el: pistonun çevresinde en az 4 açılık, birbirinden ayrı iki kırmızı eldiven bölgesi.
    let hands=0,run=0,cover=0
    const on=red.map(x=>x>=2), s0=on.indexOf(false)
    if (s0<0) {hands=1; cover=N} else for (let j=1; j<=N; j++) {
      if (on[(s0+j)%N]) {run++; cover++} else {if (run>=4) hands++; run=0}
    }
    gleam/=Math.max(n,1)*22; deviation/=Math.max(n,1)
    if (n<47 || score<.41 || deviation>=63 || gleam<=145 || diam<88) return Object.assign([0,0,0,0],{near})
    // Mavi tezgâhta deliğin içi koyu mat görünür; merkez karanlığı şartı bu yüzden yok.
    // Boş oluk da koyu çizgi verir; contayı ayırmak için en az 30 açıda koyu sırt istenir.
    // Arkadaki beyaz U aparatı da metal gibi görünür ama halka şekli zayıftır (şekil ≤.85) ve
    // deliğinde el yoktur (inside ≤.05). O-ring takılırken ya yüz net görünür ya da delikte el vardır.
    const blackI=width>90 && diam>=115 && n>=60 && (score>=.86 || (inside>=.1 && score>=.65)) &&
        ig<13 && og<10 && gleam>=163 && deviation<=62
    // Siyah eldivenle takışta O-ring çoğu zaman görünmez. Operatör O-ringi iki elle takar:
    // iki eldivenli el piston üzerindeyken ve teflon görünmüyorken iç O-ring takılıyor sayılır.
    // Sınırlama: kadrajda kırmızı eşya (kutu, sap) varsa yanlış onay verebilir.
    const twoHands=hands>=2 && cover>=15 && n>=55 && score>=.6 && diam>=100 && ig<5 && og<5
    // Dış kahverengi O-ring için iki el kuralı denendi ve kaldırıldı: iç teflon uzun süre iki elle
    // bastırılabildiği için bu, kahverengi O-ring takışından ayrılamıyor ve erken onay veriyordu.
    // Teflon turkuazı tezgâhta başka yerde yok; takılı teflon piston elde de tezgâhta da onaylanır.
    // Deliğe sarkan (centerSpill) ya da yüzeyde duran (faceSpill) teflon yuvaya oturmamış sayılır.
    const greenI=deviation<49 && centerSpill<=9 && faceSpill<=5 &&
        diam>=110 && n>=53 && deviation<43 && score>=.46
    const blackO=(inside>.05 || hold>.15) && n>=59 && score>=.50 &&
        deviation<=45 && ig>=10 && og<13 && ok>=11
    // Eğik bakışta dış teflonun yalnızca yakın yarısı görünür; çevrenin ~%40'ı yeterli.
    const greenO=n>=58 && diam>=95 && score>=.49 && deviation<49
    // Sıkıştırılmış videoda (WhatsApp) kahverengi O-ringin rengi kaybolur; yüz net ve karşıdan
    // görülürken dış kenarda yalnızca ~1 noktalık gri-koyu bir çizgi kalır (16.17.24, 25,3–25,7 sn:
    // ob 19–35, n 96, şekil ≥1,19; eldiven odağında 25,8–25,9 sn ob 17–23). Bu zayıf kanıttır: iç teflondan sonra sırası gelince onaylar, sıra atlatmaz.
    const lineO=n>=85 && score>=1 && deviation<=50 && ob>=15 && ig<5 && og<5
    const iB=blackI ? Math.min(1,.65*ib/20) : 0, oB=blackO ? Math.min(1,.65*ob/18) : 0
    const values=[Math.max(iB, twoHands ? .7 : 0), greenI ? Math.min(1,.65*ig/19) : 0,
                  Math.max(oB, lineO ? .7 : 0), greenO ? Math.min(1,.65*og/40) : 0]
    // Yalnızca iki elden gelen kanıt zayıftır: adımı sırası gelince onaylar ama sıra atlatmaz.
    values.hands={inner_black: twoHands && iB<.65, outer_black: lineO && oB<.65}
    values.near=near
    // Çizgi çok net (yüz tam karşıdan) ise tek kare yeter: bu görüntü ~0,2 sn sürer, 10 Hz’de 1–2 kare düşer.
    values.strongLine=lineO && ob>=22 && score>=1.1 && n>=90
    return values
  }

  function bounds([x,y,a,b,angle],w,h) {
    const c=Math.abs(Math.cos(angle*rad)),s=Math.abs(Math.sin(angle*rad))
    const dx=.5*(a*c+b*s),dy=.5*(b*c+a*s)
    const x0=Math.max(0,Math.floor(x-dx)/w),y0=Math.max(0,Math.floor(y-dy)/h)
    return [x0,y0,Math.min(1,(Math.floor(x+dx)+1)/w)-x0,Math.min(1,(Math.floor(y+dy)+1)/h)-y0]
  }
  // Kahverengi dış O-ring. Rengi çıplak ele ve eldivene çok yakındır; ayıran şey konumudur:
  // pistona oturan ya da oturmakta olan O-ring, iki yanında parlak metal bulunan ince bir
  // kahverengi çizgi verir (metal–kahverengi–metal, en fazla 6 nokta içinde). Piston yandan ya da
  // çok eğik tutulduğunda da çalışsın diye piston konumundan bağımsız, bütün karede aranır.
  // Ton 4–11: arka plandaki sarı raflar 11–13'tedir. Karenin %4'lük kenar şeridine bakılmaz.
  // Ölçüm: bu çizgi noktalarının oluşturduğu en büyük bağlı parçanın nokta sayısı (624'e göre).
  // Fotoğraflarda O-ring pistondayken 171–727, O-ring yokken en çok 117; videolarda en çok 107.
  function brownLine(cv,src,own) {
    const w=src.cols, h=src.rows, D=6
    const rgb=own(new cv.Mat()), hsv=own(new cv.Mat())
    cv.cvtColor(src,rgb,cv.COLOR_RGBA2RGB)
    cv.cvtColor(rgb,hsv,cv.COLOR_RGB2HSV)
    const range=(l,u)=>{
      const m=own(new cv.Mat())
      cv.inRange(hsv,own(new cv.Mat(h,w,hsv.type(),l)),own(new cv.Mat(h,w,hsv.type(),u)),m)
      return m.data
    }
    const brown=range([4,70,35,0],[11,200,215,0]), metal=range([0,0,131,0],[180,49,255,0])
    const out=new Uint8Array(w*h), mx=Math.max(D+1,Math.round(.04*w)), my=Math.max(D+1,Math.round(.04*h))
    const steps=[1,w,w+1,1-w]
    for (let y=my; y<h-my; y++) for (let x=mx, i=y*w+mx; x<w-mx; x++, i++) {
      if (!brown[i]) continue
      for (const st of steps) {
        let a=0,b=0
        for (let t=1; t<=D; t++) { if (!a && metal[i+t*st]) a=t; if (!b && metal[i-t*st]) b=t }
        if (a && b && a+b<=D+1) { out[i]=1; break }
      }
    }
    // En büyük parça: birbirine en çok 2 nokta uzaklıktaki çizgi noktaları aynı parçadır.
    let best=0
    const stack=[]
    for (let i=0; i<w*h; i++) {
      if (out[i]!==1) continue
      let n=0
      out[i]=2; stack.push(i)
      while (stack.length) {
        const j=stack.pop(), x=j%w
        n++
        for (let dy=-2; dy<=2; dy++) for (let dx=-2; dx<=2; dx++) {
          const q=j+dy*w+dx
          if (x+dx>=0 && x+dx<w && q>=0 && q<w*h && out[q]===1) { out[q]=2; stack.push(q) }
        }
      }
      best=Math.max(best,n)
    }
    return best*624/Math.max(w,h)
  }

  // Masada ya da tepside duran pistonlar: elde tutulan piston hareket eder, duran piston etmez.
  // İç siyah O-ring onaylanmaz ve odak gitmez: eldivenin değmediği (near<TOUCH) ve 0,5 sn
  // kıpırdamayan şekilde, ya da eli değse de 2 sn'dir yerinden kalkmamış pistonda ("piston elde").
  // Konum ±1 ızgara hücresi (8 nokta) içinde kalırsa duruyor sayılır. 16.17.24 videosunda 4,4 sn'deki
  // yanlış onay soldaki siyah kıvrık hortumdan geliyordu (elde çekim, 0,5 sn duruyordu). Teflon masada
  // da onaylanır. Yalnız el ölçüsüyle ayırmak denendi: siyah avuç içi kırmızı sayılmadığı için
  // fotoğraflarda (26–31, el ölçüsü 0,003–0,12) işe yaramadı; fotoğraflar tek kare olduğu için durağan sayılmaz.
  const STILL=2, TOUCH=.2
  const cell=([x,y,,b])=>[Math.round(x/8),Math.round(y/8),Math.round(b/12)]
  const round=n=>Math.round(n*1000)/1000
  globalThis.Rings=class Rings {
    constructor(cv) { this.cv=cv }
    // view: bu kare büyütülmüş bir parçaysa [x0,y0,ölçek] (tam karedeki konuma çevirmek için) ve
    // kahverengi çizgi bakılmaz (eşikler gerçek ölçeğe göre ayarlı).
    update(src,t,view=null) {
      const result={piston:0, inner_black:0, inner_green:0, outer_black:0, outer_green:0, box:null}
      if (Math.min(src.rows,src.cols)<60) return result
      const tmp=[]
      const own=m=>{tmp.push(m);return m}
      try {
        // Kahverengi çizgi kanıtı zayıf sayılır (hands_outer_black): sırası gelince onaylar, sıra atlatmaz.
        // Operatör iki O-ringi birlikte alıp kahverengiyi elde tutabilir; bu, alarm doğurmamalı.
        const brown=view ? 0 : brownLine(this.cv,src,own)
        result.brown_line=Math.round(brown)
        const done=()=>{
          if (brown>=150 && result.outer_black<.65) { result.outer_black=.7; result.hands_outer_black=1 }
          if (t<=(this.lineUntil??-1) && result.outer_black<.65) { result.outer_black=.7; result.hands_outer_black=1 }
          return result
        }
        const list=candidates(this.cv,src,own)
        // Recheck the previous pose with fresh pixels if the contour is hidden.
        // No detection score is carried over from earlier frames.
        if (this.pose && t>this.last && t-this.last<.55) {
          const [x,y,a,b,angle]=this.pose
          for (const dx of [-5,0,5]) for (const dy of [-5,0,5])
            list.push([x+dx,y+dy,a,b,angle])
        }
        if (!list.length) return done()
        const data=sample(this.cv,src,list,own)
        // Masada birden çok piston olabilir: duran ve eldivenin değmediği pistonda iç siyah O-ring
        // onaylanmaz ve odak ona gitmez (bkz. STILL).
        const cells=this.cells??=new Map()
        const fresh=new Map()
        let rank=.4
        for (let i=0;i<list.length;i++) {
          const offset=i*N*R*3
          const score=shape(data,offset)
          if (score<=.4) continue
          const values=evidence(data,offset,list[i],score)
          const [px,py,pa,pb]=list[i], [vx,vy,vs]=view||[0,0,1]
          const [cx,cy,cb]=cell([vx+px*vs,vy+py*vs,pa*vs,pb*vs])
          let first=t
          for (let dx=-1; dx<=1; dx++) for (let dy=-1; dy<=1; dy++) for (let db=-1; db<=1; db++) {
            const e=cells.get((cx+dx)+','+(cy+dy)+','+(cb+db))
            if (e && t>=e.last && t-e.last<=.6) first=Math.min(first,e.first)
          }
          fresh.set(cx+','+cy+','+cb,{first,last:t})
          // Eldiven odağında (view) piston zaten eldedir: siyah avuçlu eldivenle sabit tutulan piston elenmesin.
          const still=!view && (t-first>=STILL || (t-first>=.5 && !(values.near>=TOUCH)))
          if (still) {
            values[0]=0
            if (values.hands) values.hands.inner_black=false
            // İnce çizgi kanıtı yalnız elde tutulan piston için: masada duran pistonda sayılmaz.
            if (values.hands?.outer_black) { values[2]=0; values.hands.outer_black=false; values.strongLine=false }
          }
          const best=Math.max(...values)
          const value=(best>=.65 ? 1.5+best+.1*score : score)-(still ? .3 : 0)
          if (value<=rank) continue
          rank=value
          if (best>=.65) { this.pose=list[i]; this.last=t }
          result.box=bounds(list[i],src.cols,src.rows)
          result.piston=round(Math.min(1,Math.max(best,score-.05)))
          ;[result.inner_black,result.inner_green,result.outer_black,result.outer_green]=values.map(round)
          result.hands_inner_black=values.hands?.inner_black ? 1 : 0
          result.hands_outer_black=values.hands?.outer_black ? 1 : 0
          result.near=Math.round((values.near||0)*100)/100
          if (values.strongLine) this.lineUntil=t+1
        }
        for (const [k,e] of cells) if (!(t>=e.last && t-e.last<=.6) || fresh.has(k)) cells.delete(k)
        for (const [k,e] of fresh) cells.set(k,e)
        return done()
      } finally {
        for (let i=tmp.length-1; i>=0; i--) tmp[i].delete()
      }
    }
  }
})()
