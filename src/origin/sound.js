// The audio graph exists only after an explicit click. All events follow
// assembly and travel, including keyboard navigation and a fast reversal.
/**
 * @param {HTMLButtonElement} button
 * @param {AbortSignal} signal
 */
export function setupAudio(button,signal){
  if(!window.AudioContext) return ()=>{}
  let ctx,bus,bed,noise,closeTimer
  let locked=true,departed=false,lastLock=-1,lastWind=-1
  const on=()=>button.getAttribute('aria-pressed')==='true'

  function close(){
    clearTimeout(closeTimer)
    if(ctx)ctx.close().catch(()=>{})
    ctx=bus=bed=noise=null
    lastLock=lastWind=-1
  }
  function open(){
    ctx=new AudioContext()
    bus=ctx.createGain()
    bus.gain.value=0
    bus.connect(ctx.destination)
    bed=ctx.createGain()
    bed.gain.value=0
    bed.gain.setTargetAtTime(1,ctx.currentTime,.58)
    bed.connect(bus)
    // Slow independent swells, with the low D centred in the stereo field.
    for(const [i,hz] of [73.416,110,146.83,147.12,220.3,293.66,329.63,440.1].entries()){
      const tone=ctx.createOscillator(), swell=ctx.createOscillator()
      const depth=ctx.createGain(),amp=ctx.createGain(),pan=ctx.createStereoPanner()
      tone.frequency.value=hz
      swell.frequency.value=.026+i*.009
      amp.gain.value=[.047,.031,.019,.017,.011,.007,.006,.003][i]
      depth.gain.value=amp.gain.value*.47
      pan.pan.value=[0,.17,-.63,.65,-.48,.61,-.77,.8][i]
      swell.connect(depth).connect(amp.gain)
      tone.connect(amp).connect(pan).connect(bed)
      tone.start()
      swell.start()
    }
    // A single short deterministic buffer excites the metal and air filters.
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*1.6),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    let seed=381
    for(let i=0;i<samples.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      samples[i]=seed/2147483648-1
    }
  }

  function voice(time,duration,attack,level,side,start,end,q){
    const env=ctx.createGain(),pan=ctx.createStereoPanner()
    pan.pan.value=side
    env.gain.setValueAtTime(0,time)
    env.gain.linearRampToValueAtTime(level,time+attack)
    env.gain.exponentialRampToValueAtTime(.00001,time+duration)
    env.connect(pan).connect(bus)
    const src=q ? ctx.createBufferSource() : ctx.createOscillator()
    const filter=q ? ctx.createBiquadFilter() : src
    if(q){
      src.buffer=noise
      filter.type='bandpass'
      filter.Q.value=q
      src.connect(filter)
    }
    filter.frequency.setValueAtTime(start,time)
    filter.frequency.exponentialRampToValueAtTime(end,time+duration*.65)
    filter.connect(env)
    src.start(time)
    src.stop(time+duration+.01)
  }
  function lock(){
    const t=ctx.currentTime+.006
    if(t-lastLock<.44)return
    lastLock=t
    // Two short, off-centre catches followed by the body and its partials.
    voice(t,.064,.001,.36,-.46,4600,2650,1.8)
    voice(t,.112,.002,.085,-.25,516,355)
    voice(t+.048,.097,.001,.43,.38,3100,1380,1.15)
    voice(t+.052,.29,.003,.21,0,184,76)
    voice(t+.052,.16,.002,.071,-.16,423,381)
    voice(t+.052,.38,.002,.039,.15,1216,1208)
    voice(t+.055,.27,.001,.034,-.23,2153,2151)
    voice(t+.061,.58,.002,.014,.44,3761,3756)
  }
  function wind(){
    const t=ctx.currentTime+.008
    if(t-lastWind<.92)return
    lastWind=t
    // A short stereo rush opens into a descending bass tone.
    voice(t,1.26,.205,.91,-.42,530,78,.75)
    voice(t+.047,1.38,.19,.65,.45,790,124,1)
    voice(t+.045,1.3,.22,.15,0,111,35)
  }
  function toggle(enable){
    clearTimeout(closeTimer)
    button.setAttribute('aria-pressed',String(enable))
    button.querySelector('.power').textContent=enable?'On':'Off'
    if(!enable){
      if(bus) {
        bus.gain.setTargetAtTime(0,ctx.currentTime,.025)
        closeTimer=setTimeout(close,180)
      }
      return
    }
    try{
      if(!ctx)open()
      const current=ctx
      ctx.resume().catch(()=>{if(ctx===current)toggle(false)})
      bus.gain.setTargetAtTime(.78,ctx.currentTime,.04)
    }catch{close();toggle(false)}
  }
  button.hidden=false
  button.addEventListener('click',()=>toggle(!on()),{signal})
  document.addEventListener('visibilitychange',()=>{
    if(!ctx||!on())return
    if(document.hidden)ctx.suspend().catch(()=>{})
    else ctx.resume().catch(()=>toggle(false))
  },{signal})
  signal.addEventListener('abort',close)
  return function sync({intro,scroll}){
    // Crossing separate thresholds prevents repeated sounds from wheel jitter.
    const active=ctx&&on()&&!document.hidden
    if(intro<.70 || scroll>=.07)locked=false
    if(!locked && intro>=.70 && scroll<=.008){
      locked=true
      if(active)lock()
    }
    if(scroll<.025)departed=false
    if(!departed && scroll>=.07){
      departed=true
      if(active)wind()
    }
  }
}
