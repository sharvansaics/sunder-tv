(()=>{
// Cap DPR to 1 on TV browsers so 4K TVs render 1280x720 internally instead of 3840x2160 (up to 9x faster).
try{
 if(window.devicePixelRatio>1){
  Object.defineProperty(window,'devicePixelRatio',{get:()=>1,configurable:true})
 }
}catch{}

const queue=[]
window.readSunder=()=>queue.length?JSON.stringify(queue.splice(0)):''
let qrMod=null
import('/qr.js').then(m=>{qrMod=m.default;if(window.roomPin&&!paired)display()}).catch(()=>{})
let card,qrBox,urlText,pinText,noteText,paired=false,hiddenByUser=false,currentOrigin=location.origin
let ws=null,sse=null,retryTimer=null,usingWs=false

function ensureCard(){
 if(card)return
 card=document.createElement('div')
 card.id='pair-card'
 card.style.cssText='position:fixed;top:14px;right:14px;background:rgba(8,20,35,0.94);border:1px solid #d4a657;border-radius:14px;padding:12px 14px;color:#fff5db;font:600 13px/1.3 system-ui,sans-serif;z-index:2000;box-shadow:0 14px 40px rgba(0,0,0,0.55);display:flex;gap:12px;align-items:center;max-width:340px'
 qrBox=document.createElement('div')
 qrBox.style.cssText='width:96px;height:96px;background:#fff;border-radius:8px;padding:4px;display:grid;place-items:center;flex:none;overflow:hidden'
 const info=document.createElement('div')
 info.style.cssText='min-width:0;display:grid;gap:4px'
 const eye=document.createElement('div')
 eye.textContent='PHONE CONTROLLER'
 eye.style.cssText='font-size:10px;letter-spacing:.18em;color:#97dfef'
 pinText=document.createElement('div')
 pinText.style.cssText='font:700 26px/1 monospace;letter-spacing:.18em;color:#ffd789'
 urlText=document.createElement('div')
 urlText.style.cssText='font-size:11px;color:#cde0e8;word-break:break-all'
 noteText=document.createElement('div')
 noteText.style.cssText='font-size:10px;color:#a9bfca'
 const hideBtn=document.createElement('button')
 hideBtn.textContent='Hide'
 hideBtn.style.cssText='margin-top:2px;justify-self:start;background:#193044;color:#ffd789;border:1px solid #526e82;border-radius:6px;padding:3px 9px;font:600 11px system-ui;cursor:pointer'
 hideBtn.onclick=()=>{hiddenByUser=true;card.hidden=true}
 info.append(eye,pinText,urlText,noteText,hideBtn)
 card.append(qrBox,info)
 document.body.appendChild(card)
}

function renderQr(url){
 if(!qrMod){qrBox.textContent='Loading QR…';qrBox.style.color='#102030';qrBox.style.fontSize='10px';return}
 try{
  const qr=qrMod(0,'M')
  qr.addData(url)
  qr.make()
  qrBox.innerHTML=qr.createSvgTag({cellSize:3,margin:1,scalable:true})
  const svg=qrBox.querySelector('svg')
  if(svg){svg.style.width='100%';svg.style.height='100%'}
 }catch{qrBox.textContent='Enter PIN'}
}

function display(){
 ensureCard()
 if(hiddenByUser||paired){card.hidden=true;return}
 const pairUrl=currentOrigin+'/phone#pin='+window.roomPin
 pinText.textContent=window.roomPin
 urlText.textContent=location.host+'/phone'
 noteText.textContent=(usingWs?'Fast WS · ':'')+'Scan QR or enter PIN · P to hide'
 renderQr(pairUrl)
 card.hidden=false
}

function toast(msg){
 ensureCard()
 paired=false
 pinText.textContent='---'
 noteText.textContent=msg
 card.hidden=false
}

function handleMessage(m){
 if(m.origin)currentOrigin=m.origin
 if(m.pin){window.roomPin=m.pin;paired=false;display();queue.push({pin:m.pin});return}
 if(m.paired){paired=true;if(card)card.hidden=true;return}
 if(m.disconnect){paired=false;hiddenByUser=false;display();if(window.SUNDER_ON_PAD)window.SUNDER_ON_PAD({keys:[],cut:null,disconnect:true});else queue.push({keys:[],cut:null,disconnect:true});return}
 if(m.pong)return
 if(!paired){paired=true;if(card)card.hidden=true}
 // Direct zero-JSON handoff to the 60 FPS Canvas TV engine!
 if(window.SUNDER_ON_PAD){window.SUNDER_ON_PAD(m);return}
 // Fallback queue for Godot Web build (/godot)
 const isMotion=m.cut!==null&&queue.length>0&&queue[queue.length-1].cut!==null&&JSON.stringify(queue[queue.length-1].keys)===JSON.stringify(m.keys)
 if(isMotion)queue[queue.length-1]=m
 else{
  if(queue.length>40)queue.splice(0,queue.length-20)
  queue.push(m)
 }
}

function startSse(){
 if(sse)return
 usingWs=false
 sse=new EventSource('/events')
 sse.onmessage=e=>{try{handleMessage(JSON.parse(e.data))}catch{}}
 sse.onerror=()=>{queue.push({keys:[],cut:null});toast('Reconnecting to controller server…')}
}

function connect(){
 const proto=location.protocol==='https:'?'wss://':'ws://'
 try{
  ws=new WebSocket(proto+location.host+'/ws?role=tv')
  let opened=false
  ws.onopen=()=>{opened=true;usingWs=true}
  ws.onmessage=e=>{try{handleMessage(JSON.parse(e.data))}catch{}}
  ws.onclose=()=>{
   ws=null
   if(!opened){startSse();return}
   toast('Reconnecting…')
   clearTimeout(retryTimer)
   retryTimer=setTimeout(connect,1200)
  }
  ws.onerror=()=>{if(!opened)try{ws.close()}catch{}}
 }catch{startSse()}
}

window.addEventListener('keydown',e=>{
 if(e.key==='p'||e.key==='P'){
  hiddenByUser=!hiddenByUser
  if(window.roomPin&&!paired)display()
 }
})

// Keep canvas cleanly sized inside TV screen.
const fitStyle=document.createElement('style')
fitStyle.textContent='html,body{margin:0;padding:0;overflow:hidden;background:#08121e}#canvas{display:block;width:100vw!important;height:100vh!important;object-fit:contain}'
fitStyle.textContent+='#pair-card[hidden]{display:none!important}'
document.head.appendChild(fitStyle)

connect()
})()
