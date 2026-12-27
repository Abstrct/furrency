import type { GameFactory, Point } from './play';
import { box, ink, label, oval, path, shine, sky, type C } from './paint';

const X=(column:number)=>24+22*column, Y=(row:number)=>82+22*row;
const distance=(a:Point,b:Point)=>(a.x-b.x)**2+(a.y-b.y)**2;
const times=[16,14,12], brushRadius=38, wakeRadius=30;
const directions=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'];
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
type Clam=Point & {awake:boolean};
type Speck=Point & {size:number;life:number};
type Sand=Point & {tint:number;clean:boolean};
const origin=()=>({x:42,y:313});

export function tidePools(random:()=>number) {
  return times.map((_,pool)=>{
    // Separate the shells and leave a safe lane around every rim.
    const clams:Clam[]=[];
    const add=(i:number,j:number)=>clams.push({
      x:X(i+Math.floor(2*random())),y:Y(j+Math.floor(2*random())),awake:false,
    });
    const flip=random()<.5;
    if(!pool){
      add(4,flip?3:7);add(11,flip?7:3);
    }else if(pool===1){
      add(3,flip?3:6);add(8,flip?7:3);add(12,flip?3:6);
    }else{
      add(3,2);add(11,2);add(4,7);add(12,7);
    }
    const sand:Sand[]=[];
    for(let j=0;j<12;j++)for(let i=0;i<17;i++){
      if((!i||i===16)&&(!j||j===11))continue;
      const tile={x:X(i),y:Y(j),tint:Math.floor(random()*6),clean:false};
      if(clams.every(clam=>distance(tile,clam)>wakeRadius**2))sand.push(tile);
    }
    return {sand,clams};
  });
}
function scallop(c:C,awake:boolean,t:number) {
  oval(c,0,17,26,8,'#11265588');
  c.save();
  if(awake)c.rotate(.09*Math.sin(t*8));
  path(c,'M-19 5 C-39 -16 -20 -24 -12 -21 Q-4 -34 7 -23 Q19 -27 21 -14 C36 -8 20 13 7 16 L-6 17Z',
    awake?'#ff6168':'#e77cba',3);
  path(c,'M-9 7 Q-22 -8 -20 -15 M-4 2 Q-13 -13 -11 -20 M2 1 Q-1 -14 4 -21 M7 5 Q16 -8 16 -16 M10 5 L21 -6','',3,'#ffdaeb');
  oval(c,0,9,24,11,'#fad1ec',3);
  path(c,'M-21 11 Q-4 21 22 9 Q18 24 1 24 Q-17 23 -21 11','#d54a91',2.5);
  if(awake){
    for(const i of [-1,1]) oval(c,i*9,8,2.5,3.5,ink);
    oval(c,0,11,3,3,ink);
    label(c,'!',20,-22,29,'#ffdc46',4);
  }else{
    path(c,'M-15 8 Q-10 13 -6 8 M5 8 Q10 13 15 8 M-1 12 L1 12','',2.6,ink);
    label(c,'Z',16,-20-Math.sin(t*2)*2,17,'#fff',3.5);
    label(c,'Z',26,-30-Math.sin(t*2)*2,12,'#d4ffff',3);
  }
  c.restore();
}
function fish(c:C,x:number,y:number,color:string,flip:boolean,t:number){
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  path(c,'M9 -1 L22 -10 L20 8 L8 4Z',color,2);
  oval(c,0,0,14,10,color,2);
  path(c,'M-1 -8 Q4 -1 0 8','',4,'#fff2bb');
  oval(c,-7,-2,2.4,2.4,ink);
  c.translate(4,2);c.rotate(.18*Math.sin(t*4));
  path(c,'M-3 0 Q9 -5 9 4 Q6 8 -3 0',color,1.5);
  c.restore();
}
function reef(c:C,x:number,y:number,color:string){
  c.save();c.translate(x,y);
  const stems='M0 15 Q-3 -8 6 -24 M0 -6 Q-18 -6 -14 -19 M0 6 Q18 3 16 -8';
  path(c,stems,'',11,ink);path(c,stems,'',7,color);
  path(c,stems,'',1.5,'#fff4bc');
  c.restore();
}
function pebble(c:C,t:number){
  oval(c,0,0,36,36,'#d8ffff58',2,'#d5fffa');
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4+t;
    oval(c,Math.cos(a)*24,Math.sin(a)*24,10,9,'#e0fffd');
  }
  path(c,'M-24 7 Q-30 -4 -14 -16 Q4 -27 22 -8 Q28 2 16 13 Q-12 23 -24 7','#344566',3);
  path(c,'M-23 0 Q-8 -28 16 -11 Q21 -4 13 0 Q-3 8 -23 0','#899be2');
  path(c,'M-15 -8 Q-9 -14 -5 -13','',3,'#fff9ed');
  for(const i of [-1,1])oval(c,10*i,0,2.5,3.5,ink);
  path(c,'M-4 3 Q0 9 4 3','',2.2,ink);
  shine(c,19,-16,7,'#fff');
}
const colors=[
  ['#03b8c4','#155797','#f8da8f','#edbc72','#fa7e70'],
  ['#258bdb','#5241ae','#fdb68e','#ed9669','#ff8a4a'],
  ['#23a794','#144278','#bdb5ef','#a79dde','#fb5d98'],
];
const otter:GameFactory=({random,reduced,kin,sound})=>{
  const pools=tidePools(random);
  let pool=0,previous=0,polished=0,woken=0,wokeTotal=0,cleared=0;
  let left=times[0],elapsed=0,pause=0,toast='',message=0,down=false;
  const held=new Set<number>(),bubbles:Speck[]=[];
  let rock=origin(),target:Point|null=null,pending=-1;
  const percent=()=>Math.floor(100*polished/pools[pool].sand.length);
  const points=()=>Math.max(0,percent()-5*woken)+(percent()===100&&!woken?20:0);
  function score() {
    game.score=previous+points();
  }
  function finishPool(){
    pause=1.35;
    cleared+=percent()===100?1:0;
    previous=game.score;
    toast=percent()===100&&!woken?'SPOTLESS! +120':percent()+'% CLEAN';
    game.say=percent()===100&&!woken?'Sparkling! A quiet sweep is worth 20 extra.':
      woken?'I heard a yawn. Each wake costs five points.':'Even the clams are dreaming in sparkles!';
    sound(percent()===100?'great':'good');
    held.clear();down=false;target=null;pending=-1;
  }
  function next(){
    if(pool===2){
      game.done=true;
      game.result=cleared+' swept clean · '+wokeTotal+' clam'+(wokeTotal===1?'':'s')+' woke';
      game.say=wokeTotal?'Rock says to give the pink shells a little more room.':
        game.score?'My rock and I washed a whole ocean! Quietly.':'My rock needs a push! Drag across the sand.';
      return;
    }
    pool++;polished=woken=0;
    left=times[pool];rock=origin();bubbles.length=0;
    game.say='Fresh sand! Leave the pink clams asleep.';
    message=0;toast='';
  }
  function brush() {
    const {sand,clams}=pools[pool];
    const before=polished;
    for(const tile of sand)if(!tile.clean && distance(tile,rock)<=brushRadius**2){
      tile.clean=true;polished++;
      if(!reduced)bubbles.push({x:tile.x,y:tile.y,size:2+tile.tint,life:.42});
    }
    for(const clam of clams)if(!clam.awake && distance(rock,clam)<wakeRadius**2){
      clam.awake=true;woken++;wokeTotal++;
      game.say='Whoops! A clam woke up. Glide around the others.';
      message=.75;toast='WAKE! −5';sound('miss');
    }
    if(polished>before){
      if((polished>>5)>(before>>5))sound('tap');
      if(before<sand.length*.84 && polished>=sand.length*.84 && message<=0){
        game.say='The last sand sparkles! Scrub those little patches.';
      }
    }
    score();
  }
  function move(dt:number){
    let dx=Number(held.has(3))-Number(held.has(0)),dy=Number(held.has(2))-Number(held.has(1));
    // A tap shorter than one frame still nudges the pebble. Repeated keydown
    // events never move it faster than a sustained press.
    if(!held.size && pending>=0){
      dx=[-1,0,0,1][pending];dy=[0,-1,1,0][pending];
    }
    pending=-1;
    if(target){dx=target.x-rock.x;dy=target.y-rock.y;}
    const len=Math.hypot(dx,dy);
    if(!len||!dt)return;
    const speed=Math.min(dt*265,target?len:Infinity)/len;
    rock={x:clamp(rock.x+dx*speed,21,379),y:clamp(rock.y+dy*speed,80,326)};
    if(target && distance(rock,target)<.01)target=null;
    brush();
  }
  function direction(i:number,on:boolean){
    if(game.done||pause||i<0||i>=4)return;
    if(!on){held.delete(i);return;}
    target=null;down=false;
    if(!held.has(i)){held.add(i);pending=i;}
  }
  const game:ReturnType<GameFactory>={
    score:0,say:'Glide my rock over all the sand. Shh! Let pink clams sleep.',done:false,result:'',
    buttons:['←','↑','↓','→'],hint:'Drag, tap a spot or hold arrows to glide',
    tick(dt){
      if(game.done)return;
      if(pause){
        pause=Math.max(0,pause-dt);
        if(!pause)next();
        return;
      }
      elapsed+=dt;
      left=Math.max(0,left-dt);
      message=Math.max(0,message-dt);
      for(let j=bubbles.length-1;j>=0;j--){
        const b=bubbles[j];
        b.y-=dt*45;b.life-=dt;
        if(b.life<=0)bubbles.splice(j,1);
      }
      move(dt);
      if(!left||percent()===100)finishPool();
    },
    pointer(kind,p){
      if(game.done||pause)return;
      if(kind==='cancel'){down=false;target=null;return;}
      if(kind==='down'){down=p.y>54;held.clear();pending=-1;}
      if(down)target={x:clamp(p.x,21,379),y:clamp(p.y,80,326)};
      if(kind==='up')down=false;
    },
    key(k,on){direction(directions.indexOf(k),on);},
    button:direction,
    draw(c){
      c.save();c.lineJoin='round';c.lineCap='round';
      const [sea,deep,sand,ochre,coral]=colors[pool],t=reduced?0:elapsed;
      sky(c,sea,deep);
      // The reef remains beneath the silt. A clean patch reveals light shafts,
      // coral, swimming fish and pearls rather than a blank cutout.
      c.save();
      box(c,7,57,386,286,35,'',3);c.clip();
      for(let i=0;i<5;i++){
        c.save();c.translate(i*101+Math.sin(t+i)*6,42);
        path(c,'M0 0 H41 L-71 306 H-162Z M55 0 H65 L-74 298 H-95Z','#bcfff31c');
        c.restore();
      }
      for(let k=0;k<24;k++){
        const u=24+k*79%355,v=84+k*47%236;
        oval(c,u,v,4+k%4,2+k%4,'#8cefe166');
        if(k%3===0)shine(c,u+8,v,4+Math.sin(t*3+k)*2,'#c7ffff');
      }
      path(c,'M0 320 Q63 290 147 322 T300 318 T400 318 V369 H0Z','#102e65');
      reef(c,71,320,coral);reef(c,295,327,'#6ddac8');reef(c,359,297,'#ffb438');
      for(let i=0;i<3;i++)fish(c,60+120*i+Math.sin(t*.72+i*5)*24,139+53*i+Math.cos(t*2+i)*6,i%2?'#ff636f':'#ffd151',!!(i%2),t);
      // Fill the entire sandy beach in one translucent pass so schools of
      // fish and coral are visible through the water before the first swipe.
      c.beginPath();
      for(const tile of pools[pool].sand)if(!tile.clean){
        c.moveTo(tile.x+16,tile.y);
        c.ellipse(tile.x,tile.y,16,16,0,0,Math.PI*2);
      }
      c.fillStyle=sand+'cf';c.fill();
      const highlight=percent()>=84;
      for(const {x,y,tint,clean} of pools[pool].sand)if(!clean){
        if(tint===0)oval(c,x-4,y,2.6,1.9,'#87543699');
        if(tint===1)oval(c,x+4,y+3,5,1.6,'#fff6ccca');
        if(tint===2)oval(c,x-3,y-2,6,3,ochre+'aa');
        if(tint===3){
          c.save();c.translate(x,y);
          path(c,'M-8 1 Q0 -4 7 1','',2,'#fff1c49e');
          c.restore();
        }
        if(highlight)shine(c,x,y,7+Math.cos(t*6+x)*2,'#fff');
      }
      for(const clam of pools[pool].clams){
        c.save();c.translate(clam.x,clam.y);
        if(!clam.awake)oval(c,0,0,wakeRadius,wakeRadius,'#dd43802e',2,'#fb7289');
        scallop(c,clam.awake,t);c.restore();
      }
      if(target && distance(rock,target)>44**2){
        c.save();c.setLineDash([2,9]);c.lineWidth=4;c.strokeStyle='white';
        c.beginPath();c.moveTo(rock.x,rock.y);c.lineTo(target.x,target.y);c.stroke();c.restore();
        oval(c,target.x,target.y,10,10,'#31f0e6c0',3,'#fff');
      }
      for(const b of bubbles)oval(c,b.x,b.y,b.size*b.life*2,b.size*b.life*2,'#8cfeffad',1.4,'#f7fffa');
      c.save();c.translate(rock.x,rock.y);pebble(c,t*2.5);c.restore();
      c.restore();
      box(c,7,57,386,286,35,'',4);
      box(c,9,59,382,282,33,'',2,'#adfff9');
      box(c,13,10,174,37,13,ink);
      label(c,'POOL '+(pool+1)+' / 3',62,30,21,'#fff1bd',0,89);
      label(c,percent()+'%',143,30,23,'#69ffde',0);
      box(c,209,11,79,34,12,ink);
      label(c,Math.ceil(left)+'s',248,30,24,left<=4?'#ff7b94':'#f8f5e3',0);
      oval(c,344,49,41,10,'#f25774',3);
      kin(c,11,345,58,55,t);
      path(c,'M302 47 Q314 68 346 57 Q382 68 386 47','',4,'#b4ffff');
      box(c,28,345,344,9,4,ink);
      if(left>0)box(c,31,347,338*left/times[pool],5,2,left<=4?'#ff819f':'#95fff7');
      if(pause || message>0)label(c,toast,200,pause?188:93,pause?43:29,pause?'#ffea60':'#ff8da6',6,350);
      c.restore();
    }
  };
  return game;
};
export default otter;
