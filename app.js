const $=id=>document.getElementById(id)
const slider=$('level'), canvas=$('trace'), buttons=document.querySelectorAll('[data-adc]')
let forest, rows=[], paused=false, live=false, reader, last=0, color, timer
const classes=['Clean air','Smoke','Gas leak','Alcohol','Polluted air']
function record(raw,time){
 const avg=(rows.slice(-4).reduce((sum,row)=>sum+row[2],raw))/Math.min(rows.length+1,5)
 const x=[35,Math.fround(avg*1023/4095),35,15,80]
 const counts=[0,0,0,0,0]
 for(const tree of forest){
  let n=tree[0]
  while(Array.isArray(n)){
   const [f,t,l,r]=n
   n=tree[x[f]<=t?l:r]
  }
  counts[n]++
 }
 const pred=classes[counts.indexOf(Math.max(...counts))], v=counts[3]
 const i=v>=50?2:v>=20?1:0
 rows.push([time,live?'USB':'Simulation',raw,avg.toFixed(2),x[1].toFixed(3),...counts,pred,['Baseline','Warning','High alert'][i],i?'Blocked':'Standby',i])
 if(rows.length>14400)rows.shift()
 last=time
}
function render(){
 const r=rows.at(-1),i=r?.at(-1)??0
 const colors=[['#007a65','#dcf8ef','#4fe4c5'],['#915100','#fff0cc','#ffbf52'],['#b42640','#ffe4e9','#ff7685']][i]
 color=colors[2]
 document.body.style.setProperty('--accent',colors[0])
 document.body.style.setProperty('--light',colors[1])
 $('value').textContent=r?.[2]??'—'
 $('votes').textContent=r?r[8]+' / 100':'—'
 $('meter').value=r?.[8]??0
 $('prediction').textContent=r?.[10]??'—'
 $('state').textContent=r?.[11]??'Waiting'
 $('lock').textContent=r?.[12]??'Inactive'
 $('screen').textContent=r?['Low signal','Check again','Alcohol alert'][i]:'No signal'
 $('mode').textContent=live?'USB input':paused?'Paused':'Simulation'
 $('download').disabled=!r
 explain(r)
 draw()
}
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=devicePixelRatio
 canvas.width=w*d;canvas.height=h*d
 const ctx=canvas.getContext('2d');ctx.scale(d,d)
 const left=42,right=w-14,bottom=h-30
 ctx.font='12px system-ui';ctx.fillStyle='#abc0d6';ctx.strokeStyle='#29425b'
 for(let i=0;i<=4;i++){
  const y=14+(bottom-14)*i/4
  ctx.fillText([4095,3072,2048,1024,0][i],2,y+4)
  ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke()
 }
 ctx.textAlign='center'
 for(let i=0;i<=6;i+=w<400?2:1){
  const x=left+(right-left)*i/6
  ctx.fillText(i===6?'Now':(i*5-30)+'s',x,h-6)
  ctx.beginPath();ctx.moveTo(x,14);ctx.lineTo(x,bottom);ctx.stroke()
 }
 if(!rows.length)return
 const points=rows.slice(-1500).filter(r=>last-r[0]<=30000)
 let x,y,start
 ctx.beginPath()
 for(const r of points){
  x=right-(last-r[0])/30000*(right-left);y=bottom-r[2]/4095*(bottom-14)
  start??=x;ctx.lineTo(x,y)
 }
 ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke()
 ctx.lineTo(x,bottom);ctx.lineTo(start,bottom)
 const g=ctx.createLinearGradient(0,Math.max(0,y-50),0,bottom)
 g.addColorStop(0,color+'69');g.addColorStop(1,color+'05');ctx.fillStyle=g;ctx.fill()
 ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=12;ctx.fill()
}
function simulate(time){
 const t=time/1000
 const noise=72*Math.sin(t*2)+43*Math.sin(t*5)+(Math.random()-.5)*164
 record(Math.min(4095,Math.max(0,Math.round(+slider.value+noise*(slider.value==="1010"?.35:1)))),time)
}
function target(){
 $('setting').textContent=slider.value+' ADC'
 buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.adc===slider.value))
}
buttons.forEach(b=>b.onclick=()=>{slider.value=b.dataset.adc;target()})
slider.oninput=target
$('pause').onclick=()=>{
 paused=!paused
 $('pause').textContent=paused?'▶':'Ⅱ'
 $('pause').setAttribute('aria-label',paused?'Resume simulation':'Pause simulation')
 render()
}
$('download').onclick=()=>{
 const csv=['timestamp_utc,source,adc,mean_adc,mq3_model,clean,smoke,gas,alcohol,polluted,prediction,alert,virtual_ignition',...rows.map(r=>[new Date(r[0]).toISOString(),...r.slice(1,-1)].join(','))].join('\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
 a.download='sensedrive.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function source(usb){
 live=usb;rows=[]
 $('connect').textContent=usb?'Disconnect ESP32':'Connect ESP32'
 for(const el of [slider,...buttons,$('pause')])el.disabled=usb
 render()
}
$('connect').onclick=async()=>{
 const msg=$('serialMsg')
 if(live){await reader.cancel();return}
 if(!navigator.serial){msg.textContent='USB requires a browser with Web Serial, such as desktop Chrome or Edge.';return}
 let port
 try{
  port=await navigator.serial.requestPort()
  await port.open({baudRate:115200})
  reader=port.readable.getReader()
  source(true)
  msg.textContent='Waiting for readings…'
  let pending=''
  const decoder=new TextDecoder()
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   const lines=(pending+decoder.decode(value,{stream:true})).split('\n')
   pending=lines.pop().slice(0,16)
   for(const line of lines){
    if(!/^\d{1,4}$/.test(line.trim())||+line>4095)continue
    record(+line,Date.now());msg.textContent=''
    clearTimeout(timer);timer=setTimeout(()=>{rows=[];render();msg.textContent='Signal lost. Waiting for readings…'},3000)
   }
   render()
  }
  msg.textContent='Disconnected. Simulation restored.'
 }catch(e){if(e.name!=='NotFoundError')msg.textContent='USB unavailable. Check the board and close other serial monitors.'}
 finally{
  if(live){
   clearTimeout(timer);reader.releaseLock();await port.close().catch(()=>{})
   source(false)
  }
 }
}
window.onresize=draw
async function init(){
 forest=await (await fetch('forest.json')).json()
 target()
 const now=Date.now()
 for(let i=120;i>=0;i--)simulate(now-i*250)
 render()
 setInterval(()=>{if(!live&&!paused){simulate(Date.now());render()}},250)
}
init().catch(()=>{$('serialMsg').textContent='Model failed to load. Refresh the page over HTTP or HTTPS.'})

const palette=['#57d9be','#bdabff','#ffce7b','#ff846c','#80acfc']
for(let i=0;i<100;i++){
 $('tree').add(new Option('Tree '+(i+1),i))
 $('grid').append(document.createElement('i'))
}
$('tree').onchange=render
function explain(r){
 $('grid').hidden=!r
 if(!r){
  $('path').textContent='Waiting for the next sample.'
  $('legend').textContent=''
  for(const box of $('grid').children)box.style.background='transparent'
  return
 }
 const names=['MQ-2','MQ-3','MQ-5','MQ-7','MQ-135']
 const inputs=[35,Math.fround(Number(r[3])*1023/4095),35,15,80]
 forest.forEach((tree,i)=>{
  const box=$('grid').children[i],active=i===+$('tree').value
  let n=tree[0],steps=[]
  while(Array.isArray(n)){
   const [f,t,l,right]=n,yes=inputs[f]<=t
   if(active)steps.push(names[f]+' ('+Number(inputs[f].toFixed(3))+') '+(yes?'≤':' >')+' '+t.toFixed(3))
   n=tree[yes?l:right]
  }
  box.style.background=palette[n]
  box.classList.toggle('active',active)
  if(active)$('path').textContent=steps.join(' → ')+' → '+classes[n]
 })
 $('legend').innerHTML=classes.map((name,i)=>'<span><i style="background:'+palette[i]+'"></i>'+name+' '+r[5+i]+'</span>').join('')
}
