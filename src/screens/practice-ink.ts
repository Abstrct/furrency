import { h } from '../core/dom';
import { normalizeChief, readChief } from '../game/chief';
import { celebrate, souvenir } from '../art/raid-spoils';
import { shoot, entrance, impact, knockout } from '../art/pounce';
import { studio, gold, vanilla } from '../art/pair-scenes';

type Scene={chapter:number; player:string|null; locked:boolean; ours:number; theirs:number; stars:number};
type Action={block:boolean; back:boolean; returnFrom:number; finish:boolean; howl:boolean};

/** The board still owns the 420 ms turn, saves and keyboard focus. A single
 * short-lived animation paints into the ring without creating input targets. */
export function practiceInk(reduced:MediaQueryList) {
  const card=h('canvas',{class:'drill-print','aria-hidden':'true'});
  const ink=h('canvas',{class:'drill-ink','aria-hidden':'true'});
  let scene:Scene|undefined, action:Action|undefined;
  let w=0,hgt=0,frame=0,start=0,key='';
  function fit() {
    if(!scene || !ink.isConnected)return;
    w=ink.clientWidth; hgt=ink.clientHeight;
    if(!w || !hgt)return;
    const d=Math.min(devicePixelRatio||1,2,Math.sqrt(1_600_000/(w*hgt)));
    const id=[w,hgt,d,scene.chapter,scene.player,scene.locked,scene.stars,scene.stars?scene.ours:0].join('/');
    if(id===key)return;
    key=id;
    for(const canvas of [card,ink]) {
      canvas.width=Math.round(w*d);canvas.height=Math.round(hgt*d);
      canvas.getContext('2d')!.setTransform(canvas.width/w,0,0,canvas.height/hgt,0,0);
    }
    const c=card.getContext('2d')!;
    if(scene.stars) {
      souvenir(c,w,hgt,{kind:'practice',chapter:scene.chapter,stars:scene.stars,
        look:scene.locked?normalizeChief(null):readChief(scene.player),pal:scene.ours});
      return;
    }
    // Rows of cheering spectators and pennants. No damage/effect badges in
    // the scenery. Keep the heart and name rows clear.
    const {at,oval,shape,star,spark,heart}=studio(c);
    const scale=Math.min(w/640,hgt/220);
    c.save();c.lineJoin='round';
    for(const side of [-1,1]){
      c.save();c.translate(side<0?0:w,0);c.scale(-side*scale,scale);
      const floor=hgt/scale;
      for(let i=0;i<12;i++) {
        const x=i*48-6;
        const y=floor-4-(i%4)*4;
        const fur=side<0?'#20195e':'#5c143d';
        at(x,y,1,i%2?.09:-.09,()=>{
          shape('M-21 23V-35L-9 -24Q0 -27 10 -24L21 -35V23Z',fur,3);
          oval(-8,-13,2,3,vanilla);oval(8,-13,2,3,vanilla);
        });
      }
      at(0,0,.97,.12,()=>{
        shape('M0 61Q71 43 107 -21L-4 -12Z',side<0?'#184591':'#a91f58',5);
        shape('M-2 53L115 -12L98 -25L-5 -2Z',gold,4);
        for(let i=0;i<3;i++)at(16+28*i,38-16*i,1,0,()=>{
          if(scene?.chapter===2)heart(0,0,11,0);
          else if(scene?.chapter===1)spark(0,0,15,vanilla);
          else star(0,0,11,.19,side<0?'#80f6ef':vanilla);
        });
      });
      c.restore();
    }
    c.restore();
  }
  const observer=new ResizeObserver(fit);
  observer.observe(ink);
  function render(now:number) {
    frame=0;
    if(!scene || !ink.isConnected)return;
    const c=ink.getContext('2d')!;
    c.clearRect(0,0,w,hgt);
    if(reduced.matches)return;
    const elapsed=Math.max(0,now-start);
    const s=Math.min(hgt*.56,w*.25);
    const a={x:w*.25,y:hgt*.53,s},b={x:w*.75,y:hgt*.53,s};
    if(scene.stars)celebrate(c,w,hgt,elapsed/1000);
    else if(!action){
      entrance(c,a,scene.ours,elapsed/590);
      entrance(c,b,scene.theirs,elapsed/590);
    } else if(action.howl){
      entrance(c,a,scene.ours,elapsed/410);
    } else {
      if(action.finish)knockout(c,w,hgt,b,(elapsed-99)/310);
      shoot(c,a,b,scene.ours,elapsed/169);
      impact(c,b,scene.ours,(elapsed-169)/242,action.block,action.finish);
      if(action.back) {
        if(action.returnFrom)shoot(c,b,a,action.returnFrom,(elapsed-205)/132);
        impact(c,a,action.returnFrom,(elapsed-337)/132);
      }
    }
    const duration=scene.stars?2350:action?420:600;
    if(elapsed<duration)frame=requestAnimationFrame(render);
    else c.clearRect(0,0,w,hgt);
  }
  function startInk(move?:Action) {
    cancelAnimationFrame(frame);action=move;
    start=performance.now();
    frame=requestAnimationFrame(render);
  }
  return {
    mount(ring:HTMLElement,state:Scene,arrive:boolean){
      cancelAnimationFrame(frame);
      scene=state;action=undefined;
      ring.append(card,ink);
      fit();
      ink.getContext('2d')!.clearRect(0,0,w,hgt);
      if(arrive || state.stars)startInk();
    },
    play:startInk,
    leave(){
      cancelAnimationFrame(frame);
      observer.disconnect();card.width=ink.width=0;
    },
  };
}
