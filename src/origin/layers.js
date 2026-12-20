// The paths specify sampling boundaries, never surface colours. All lit pixels,
// including the counters and the two different Ds, come from the master WebP.
export const glyphs = [
  {
    name:'M', box:[560,40,416,251], path:
      'M568 48 L655 114 L768 222 L881 114 L967 48 L967 270 Q944 274 925 284 V135 L768 285 L610 135 V284 Q590 274 568 270Z',
    pivot:[768,184], launch:[0,-530], tilt:[-.45,0], start:.02
  },{
    name:'W', box:[561,470,414,218], path:
      'M566 485 L610 485 L680 596 L768 476 L855 596 L925 485 L969 485 L861 682 L768 544 L675 682Z',
    pivot:[768,584], launch:[0,545], tilt:[.45,0], start:.055
  },{
    name:'DL', box:[431,268,260,218], path:
      'M438 304 C466 273 498 273 554 273 C607 273 652 308 684 375 C662 433 623 481 557 481 L488 481 L489 305Z M527 304 V449 H553 C590 449 631 427 644 375 C633 327 592 305 555 304Z',
    pivot:[565,375], launch:[-650,0], tilt:[0,-.52], start:.108
  },{
    name:'DR', box:[846,268,257,218], path:
      'M1097 304 C1069 273 1037 273 981 273 C928 273 883 308 851 375 C873 433 912 481 978 481 L1046 481 V305Z M1008 304 V449 H982 C945 449 904 427 891 375 C902 327 943 305 980 304Z',
    pivot:[970,375], launch:[650,0], tilt:[0,.52], start:.108
  },{
    name:'P', box:[694,294,156,247], path:
      'M701 299 H780 C865 299 865 430 780 430 H742 V397 H780 C823 397 823 331 780 331 H736 V491 L701 537Z',
    pivot:[768,376], launch:[0,0], tilt:[0,.4], start:.16
  }
]
export const accents = [
  [739,101,58,51],[515,220,40,42],[980,220,40,42],[685,620,165,83]
]
export function makeMatte(){
  // R = elements moving vertically, G = both Ds, B = P. A separate area
  // contains the backing plate, cut well clear of the polished edges.
  const canvas=document.createElement('canvas')
  canvas.width=1536
  canvas.height=1440
  const ctx=canvas.getContext('2d')
  ctx.lineJoin='round'
  ctx.fillStyle='#000'
  ctx.fillRect(0,0,1536,1440)
  function ink(shape, colour, width) {
    ctx.fillStyle=ctx.strokeStyle=colour
    ctx.lineWidth=width
    ctx.fill(shape,'evenodd')
    ctx.stroke(shape)
  }
  for(const [i,g] of glyphs.entries()) {
    const path=new Path2D(g.path)
    ink(path, ['#f00','#f00','#0f0','#0f0','#00f'][i],2.2)
  }
  ctx.translate(0,720)
  ctx.fillStyle='#f00'
  ctx.fillRect(0,0,1536,720)
  for(const g of glyphs) ink(new Path2D(g.path),'black',10)
  ctx.fillStyle='black'
  for(const box of accents) ctx.fillRect(...box)
  // Two additional planes in the same texture. Keep a little dark padding
  // round the P to allow it to move independently inside the assembly.
  ctx.globalCompositeOperation='lighter'
  ink(new Path2D(glyphs[4].path),'#0f0',13)
  for(const [x,y,w,h] of accents.slice(0,3)){
    ctx.fillStyle='#00f'
    ctx.fillRect(x,y,w,h)
  }
  return canvas
}

export const clamp = x => Math.min(1,Math.max(0,x))
export function smooth(a,b,t){
  const n=clamp((t-a)/(b-a))
  return n*n*(3-2*n)
}

export function choreography(intro,scroll) {
  // ORIGIN V1.0, mapped to the distance between the hero and the projects.
  const exit=clamp(scroll/.54)
  const retreat=exit*(.56+.44*exit)*(.17+.83*smooth(0,.085,exit))
  const pieces=glyphs.map((g,index)=>{
    const p=smooth(g.start,.66+g.start*.65,intro)
    const entering=(1-p)**1.62
    const leaving=retreat*(index<2?1.12:1)
    const depth=index===4
    const distance=entering+leaving
    // The four outer pieces accelerate past the lens, the centre recedes.
    // Cap the sum when scrubbing halfway through the entrance.
    const z=depth ? -2750*(entering+leaving**1.25) : Math.min(868,190*entering+900*leaving**1.3)
    return {
      ...g, x:distance*g.launch[0], y:distance*g.launch[1], z,
      rx:distance*g.tilt[0],ry:distance*g.tilt[1],
      alpha:smooth(g.start,g.start+.225,intro)*(1-smooth(depth?.54:.38,depth?1:.91,exit))
    }
  })
  const lock=smooth(.74,.805,intro)*(1-smooth(0,.018,exit))
  const rings=smooth(.025,.345,intro)*(1-smooth(.06,.855,exit))
  const stars=smooth(.45,.74,intro)*(1-smooth(.02,.54,exit))
  // Clear the wordmark before the descending W reaches its baseline.
  const title=smooth(.56,.865,intro)*(1-smooth(.01,.166,exit))
  const strap=smooth(.68,.964,intro)*(1-smooth(.015,.245,exit))
  const earth=(.6+.4*Math.max(smooth(0,.47,intro),smooth(0,.52,scroll)))*(1-smooth(.535,.816,scroll))
  return {pieces,exit,retreat,lock,rings,stars,title,strap,earth}
}
