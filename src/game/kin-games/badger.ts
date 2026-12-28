import type { GameFactory, GameOptions, Point, Round } from './play';
import { box, ink, label, oval, path, shine, sky, type C } from './paint';

const tea=['MINT','BERRY','HONEY'];
const color=['#3ddfbc','#ff547a','#ffbd32'];
const trim=['#167b76','#bf2864','#d56d19'];
const ivory='#fff7d9', gold='#ffe275', yes='#67ffe7';
const duration=42, recall=1.85, toast=.86, jet=.25;
const regulars=[
  {kin:2, name:'BEAR', brew:'NIGHTCAP', order:[2,1], thanks:'Just the way I like it. Wake me up in spring.'},
  {kin:7, name:'HARE', brew:'DOUBLE MINT', order:[0,0], thanks:'Fast asleep. I set a new record!'},
  {kin:8, name:'BOAR', brew:'GARDEN JAM', order:[1,0], thanks:'A whole garden in a teacup. Here, a daisy.'},
  {kin:9, name:'RHINO', brew:'ROSY INK', order:[1,0,1], thanks:'I blush, I sip. I tip, I trip.'},
  {kin:1, name:'LION', brew:'GOLD CROWN', order:[2,1,2], thanks:'A royal decree! Tea breaks for everyone.'},
  {kin:11, name:'OTTER', brew:'RIVER ICE', order:[0,2,0,1], thanks:'My rock would like a sip, too.'},
  {kin:5, name:'FERRET', brew:'GETAWAY', order:[1,1,2,0], thanks:'I paid for this one. Check the cameras.'},
];

function shuffle(random:()=>number,ids:number[]) {
  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  return ids;
}

class Trolley implements Round {
  score=0; done=false; result='';
  buttons=tea;
  say='Tea break! Read the order left to right. Tap matching kettles.';
  hint='1 / 2 / 3 or ← → then Space · H for a hint';
  left=duration; clock=0; cups=0; remembered=0; steps=0;
  bonus=false; mystery=0; paid=0; serving=0; spill=0; selected=-1;
  streams=[0,0,0]; pot=0;
  private queue:number[];
  private seen=new Set<number>();
  private thankYou='';
  constructor(readonly o:GameOptions) {
    const [a,b,d]=shuffle(o.random,[0,1,2]);
    const [e,f]=shuffle(o.random,[3,4]);
    const [h,j]=shuffle(o.random,[5,6]);
    // Teach two blends, ask about the first, then alternate new and familiar.
    this.queue=[a,b,a,d,b,e,d,f,e,h,f,j,h];
  }
  get visitor(){return regulars[this.queue[0]];}
  private next() {
    const last=this.queue.shift()!;
    this.seen.add(last);
    if(!this.queue.length){
      this.queue=shuffle(this.o.random,regulars.map((_,i)=>i));
      if(this.queue[0]===last)this.queue.push(this.queue.shift()!);
    }
    this.mystery=this.seen.has(this.queue[0])?recall:0;
    this.steps=0; this.bonus=false;
    this.say=this.mystery?'First pour from memory earns +2. Tap ? or wait for a hint.':
      'New regular! Follow the recipe from the left.';
  }
  private showHint() {
    if(this.serving>0)return;
    const reveal=this.mystery>0;
    this.mystery=0;
    this.selected=this.visitor.order[this.steps];
    this.say=reveal?'Pour '+tea[this.selected]+' first! Try for +2 on their next visit.':
      'Try the '+tea[this.selected]+' kettle below. I marked it for you!';
    this.o.sound('tap');
  }
  button(i:number,down:boolean) {
    if(!down||this.done||this.serving>0||i<0||i>=tea.length)return;
    this.selected=-1;
    const v=this.visitor;
    if(v.order[this.steps]!==i){
      if(this.spill>0)return;
      this.mystery=0; this.bonus=false; this.steps=0; this.spill=.56; this.streams.fill(0);
      this.say='Oops! Fresh cup. Start with '+tea[v.order[0]]+'.';
      this.o.sound('miss');
      return;
    }
    // A correct pour immediately recovers. Never eat the next tap while
    // telling someone to refill the cup.
    this.spill=0;
    if(this.mystery>0) {this.bonus=true; this.mystery=0;}
    this.pot=i; this.streams[i]=jet; this.steps++;
    if(this.steps===v.order.length) {
      this.paid=this.steps+(this.bonus?2:0);
      if(this.bonus)this.remembered++;
      this.score+=this.paid; this.cups++; this.serving=toast;
      this.say=v.name[0]+v.name.slice(1).toLowerCase()+' says, “'+v.thanks+'”';
      // Keep a regular's reply to read at leisure after the rush.
      if(this.bonus)this.thankYou=this.say;
      this.o.sound(this.bonus?'great':'good');
    } else {
      this.say=(this.bonus?'Remembered! +2 when served. ':'')+'Pour '+tea[v.order[this.steps]]+' next.';
      this.o.sound('tap');
    }
  }
  key(k:string,down:boolean) {
    if(!down||this.done)return;
    if(k==='ArrowRight'||k==='ArrowLeft') {
      const step=k==='ArrowRight'?1:-1;
      this.selected=this.selected<0?(step>0?0:2):(this.selected+step+3)%3;
    } else if(k==='h'||k==='H'||k==='?')this.showHint();
    else if(k===' '||k==='Enter') {
      const selected=Math.max(0,this.selected);
      this.button(selected,true);
      this.selected=selected;
    }
  }
  pointer(kind:'down'|'move'|'up'|'cancel',p:Point) {
    if(kind!=='down'||this.done||this.serving>0)return;
    const n=this.visitor.order.length;
    if(p.y>=50&&p.y<=122&&Math.abs(p.x-200)<n*29+8){
      // Looking at a visible ingredient must not spend the recall bonus.
      // Only tapping the question-mark cell asks for an immediate reveal.
      if(this.mystery>0 && p.x>200-(n-2)*28.5)
        this.say='Know the first pour? Try it for +2, or tap ? for a hint.';
      else this.showHint();
    } else if(p.y>=229&&p.y<=360 && p.x>=0&&p.x<400)this.button(Math.floor(p.x*3/400),true);
  }
  tick(dt:number) {
    if(this.done)return;
    if(!this.o.reduced)this.clock+=dt;
    this.left-=dt;
    if(this.left<1e-8){
      this.left=0; this.done=true;
      this.result=this.cups+' cup'+(this.cups===1?'':'s')+' · '+this.remembered+' by heart';
      this.say=this.thankYou || (this.cups>=2?'Know a regular? Pour before the ? fades for +2 next time!':
        this.cups?'There’s the whistle! Last cup’s mine. Union rules.':'Next shift, match each pot to a symbol from the left.');
      return;
    }
    this.spill=Math.max(0,this.spill-dt);
    for(let i=0;i<3;i++)this.streams[i]=Math.max(0,this.streams[i]-dt);
    if(this.serving>0) {
      // The first pour's deadline runs from the end of the toast,
      // including any fraction of a frame left when the visitor arrives.
      if(this.serving-dt>1e-8){this.serving-=dt;return;}
      dt=dt-this.serving<1e-8?0:dt-this.serving;
      this.serving=0;
      this.next();
    }
    if(this.mystery>0) {
      this.mystery=this.mystery-dt<1e-8?0:this.mystery-dt;
      if(!this.mystery)this.say='Start with '+tea[this.visitor.order[0]]+'. Try for +2 on their next visit.';
    }
  }
  draw(c:C) {
    c.save(); c.lineJoin='round'; c.lineCap='round';
    const t=this.clock;
    carriage(c,t);
    this.o.kin(c,15,66,205,73,t);
    const hop=!this.o.reduced&&this.serving>0?Math.sin(this.serving/toast*Math.PI)*9:0;
    this.o.kin(c,this.visitor.kin,332,206-hop,70,t,true);
    if(this.serving>0) {
      for(const dx of [-42,44])shine(c,332+dx,138-hop,11,gold);
      love(c,351,84-hop);
    } else {
      label(c,'z',350,93+2*Math.sin(t*3),19,ivory,3);
      label(c,'Z',370,75+4*Math.sin(t*3),26,gold,3);
    }
    counter(c);
    cup(c,this);
    // A fast second pour needn't make the first stream disappear.
    if(!this.o.reduced)for(let i=0;i<3;i++)if(this.streams[i]>0)pour(c,i,this.streams[i]);
    for(let i=0;i<3;i++)kettle(c,this,i);
    recipe(c,this);
    c.restore();
  }
}

// Outside the trolley, the moon hangs still while the rooftops slide by.
function carriage(c:C,t:number) {
  sky(c,'#201550','#f88c95');
  const glow=c.createRadialGradient(82,84,21,82,84,82);
  glow.addColorStop(0,'#ffac8244'); glow.addColorStop(1,'#ffac8200');
  oval(c,82,84,82,82,glow);
  path(c,'M98 66 A25 25 0 1 0 113 99 A24 24 0 0 1 98 66Z','#fff6a8');
  shine(c,100,83,7,ivory);
  for(let i=0;i<22;i++) {
    const x=(i*89+11)%400, y=40+(i*37)%102;
    shine(c,x,y,2.8+Math.sin(i+2*t),ivory);
  }
  path(c,'M0 133L60 103L122 148L186 106L237 130L316 95L400 151V219H0Z','#684987');
  path(c,'M0 114Q45 105 143 142L77 127L0 119ZM254 139L400 93V102Z','#f7dafa35');
  for(let i=0;i<12;i++) {
    c.save(); c.translate((i*42+t*22)%504-55,137+i*53%31);
    box(c,-18,0,36,65,2,'#27204c');box(c,6,-17,5,20,1,'#27204c');
    path(c,'M-24 1L-3 -23L24 1Z','#27204c');
    for(let j=0;j<3;j++)box(c,j*10-12,7+j*3,5,10,1,j%2?'#9db6e7':'#ffc778');
    c.restore();
  }
  for(const x of [8,392]) {
    box(c,x-6,0,12,211,0,'#b4504a',3);box(c,x-3,0,4,207,0,'#ffc167');
    for(let i=0;i<6;i++)oval(c,x,17+i*33,3,3,gold,1);
    c.save(); c.translate(x,0); if(x>200)c.scale(-1,1);
    path(c,'M-12 0H71Q63 55 13 108L28 197H-12Z','#227974',3);
    path(c,'M42 17Q39 44 10 91L21 34M6 123L16 200H3Z','#4bd7af');
    path(c,'M54 39Q44 70 14 99M20 101L26 180','',2,gold);
    path(c,'M0 97L19 93L19 108L0 112Z','#ffac43',2);
    oval(c,14,103,6,6,gold,2); path(c,'M14 108L23 128L14 131Z','#ffaf51',1.5);
    box(c,4,111,7,65,2,'#082f3766');
    c.restore();
  }
  box(c,0,176,400,37,3,'#146365',3);
  box(c,0,177,400,6,1,'#7ce3bc');
  for(let i=0;i<20;i++)box(c,i*20,186,2,23,0,'#0b3648');
}
function love(c:C,x:number,y:number) {
  c.save(); c.translate(x,y);
  path(c,'M0 11C-4 7 -19 -2 -11 -10Q-5 -15 0 -8Q6 -15 11 -10C19 -2 4 8 0 11Z',color[1],2.6);
  shine(c,-6,-6,4,ivory); c.restore();
}
function counter(c:C) {
  box(c,-7,202,414,160,0,'#863b42',3);
  box(c,0,204,400,22,0,'#ed9554');box(c,0,214,400,6,0,'#e77846');
  for(let i=0;i<10;i++)box(c,i*42,214,22,2,1,'#ffb56a');
  path(c,'M0 208H400 M0 227H400','',3,'#ffc776');
  for(let i=0;i<10;i++) {
    box(c,40*i,234,39,126,0,i%2?'#904343':'#ab5045',2,'#723744');
    oval(c,40*i+7,242,3,3,'#f09b5e',1);
  }
  box(c,0,308,400,52,0,'#372341');
  box(c,0,311,400,4,0,'#ca7962');
  for(let i=0;i<4;i++)shine(c,3+i*131,334,11,'#ffc960');
  box(c,0,351,400,3,1,'#ca7962');box(c,0,354,400,2,1,'#fece70');
}
function cup(c:C,g:Trolley) {
  const glide=g.o.reduced||!g.serving?0:Math.min(1,Math.max(0,(toast-jet-g.serving)/.36));
  const cx=200+74*glide*glide*(3-2*glide);
  c.save();c.translate(cx,181);
  oval(c,0,34,53,6,'#441c3966');oval(c,0,30,52,8,ivory,3);oval(c,0,30,40,5,'#9dd1ca');
  if(g.spill>0&&!g.o.reduced)c.rotate(.3*Math.sin(g.spill*19));
  oval(c,34,-4,15,15,ivory,3);oval(c,34,-4,8,8,'#654480',2);
  path(c,'M-37 -27L-31 17Q-29 31 -17 31H17Q29 31 31 17L37 -27Z','#cdf5ff',3);
  path(c,'M-32 -18L-26 18Q-24 24 -19 24H20Q25 24 26 17L32 -18Z','#f6fffe');
  const h=44/g.visitor.order.length;
  for(let i=0;i<g.steps;i++) {
    const y=23-h*(i+1);
    box(c,-25,y,50,h+1,i?2:3,color[g.visitor.order[i]]);
    box(c,-25,y,50,2,1,'#ffffff88');
    oval(c,15,y+6+Math.sin(g.clock*6+i),2.5,2.5,'#ffffffa6');
  }
  if(!g.steps)shine(c,0,1,10,'#92cadc');
  box(c,-21,-14,5,31,3,'#ffffffbb');
  oval(c,0,-26,37,7,ivory,3);
  oval(c,0,-26,29,4,g.steps===g.visitor.order.length?color[g.pot]:'#92bacc');
  if(g.steps>0) for(let i=0;i<3;i++) {
    c.save(); c.translate(-13+i*13,-35);c.scale(i===1?-1:1,1+.18*Math.sin(5*g.clock+i));
    path(c,'M0 0C-11 -7 8 -12 0 -18','',3,'#fff7d9cc');
    c.restore();
  }
  c.restore();
  if(g.serving>0){
    label(c,'+'+g.paid,cx,184,38,gold,5);
    if(g.bonus)label(c,'BY HEART!',200,133,20,yes,4);
    for(let i=0;i<6;i++)shine(c,cx+59*Math.cos(i*2.2),181+38*Math.sin(i*2.2),8,gold);
    box(c,122,219,156,6,3,ink);
    box(c,123,220,154*(1-g.serving/toast),4,2,yes);
  }
  if(g.spill>0)label(c,'SPILL!',200,184,29,'#ff99b9',5);
}
function ingredient(c:C,i:number) {
  if(i===0) {
    path(c,'M0 14C-15 13 -18 1 -17 -8Q0 -7 0 14Z','#2adad2',2.4);
    path(c,'M-1 14C-7 -6 5 -15 15 -17Q20 8 -1 14Z','#50e881',2.4);
    path(c,'M-2 15L9 -8M-4 10L-12 -1M3 4L10 3M6 -1L5 -7','',2);
  } else if(i===1) {
    path(c,'M-15 -3C-15 -14 15 -14 15 -3Q12 13 0 17Q-12 13 -15 -3Z','#ff4263',2.4);
    path(c,'M-11 -14L-4 -12L0 -18L4 -12L12 -14L6 -6L0 -3L-6 -6Z','#78e671',2);
    for(const [x,y] of [[-7,0],[1,4],[7,-1],[-3,9]])oval(c,x,y,1.5,2,ivory);
  } else {
    path(c,'M0 -18Q-14 -2 -14 3C-14 20 14 20 14 3Q14 -3 0 -18Z','#ffa51b',2.5);
    path(c,'M-10 3Q-10 12 1 12Q10 12 10 3Q4 8 -10 3Z','#ffde39');
    path(c,'M-7 1L-3 -6','',3,ivory);
  }
}
function kettle(c:C,g:Trolley,i:number) {
  const x=(i+.5)*400/3;
  c.save();c.translate(x,279);
  if(g.selected===i)box(c,-59,-51,118,124,16,'#ffef9466',3,ivory);
  oval(c,0,32,51,7,'#31152977');
  const active=g.streams[i]>0;
  if(active&&!g.o.reduced){ c.translate(0,-4); c.rotate((i-1)*g.streams[i]*.9); }
  if(i===2)c.scale(-1,1);
  path(c,'M-26 -10C-32 -35 -62 -26 -51 -4Q-45 9 -25 12','',13);
  path(c,'M-26 -10C-32 -35 -62 -26 -51 -4Q-45 9 -25 12','',7,trim[i]);
  path(c,'M20 -6Q34 -4 41 -30L58 -30Q50 7 21 21Z',color[i],3);
  oval(c,49,-29,9,3,ink);
  path(c,'M40 -24L54 -24M42 -20L52 -20','',2,'#fff3bd');
  path(c,'M-22 -26C-43 -17 -42 21 -20 29Q0 34 20 29C42 21 43 -17 22 -26Z',color[i],3);
  path(c,'M-35 3Q-24 28 26 13L34 5Q31 28 16 28H-17Q-33 25 -35 3Z',trim[i]);
  path(c,'M-30 -7Q-29 -14 -23 -17','',4,'#fff7deba');
  path(c,'M25 12L32 9M26 6L34 3M26 0L32 -3','',2,trim[i]);
  oval(c,0,-39,8,8,gold,3);
  path(c,'M-27 -24Q-23 -37 0 -36Q23 -37 27 -24Z',trim[i],3);
  box(c,-28,-27,56,6,3,gold,2);
  oval(c,0,3,21,21,ivory,2.5);
  c.save();c.translate(0,3);ingredient(c,i);c.restore();
  c.restore();
  box(c,x-52,319,104,29,13,active?ivory:color[i],2.5);
  oval(c,x-34,334,11,11,ink);
  label(c,String(i+1),x-34,335,17,ivory,0);
  label(c,tea[i],x+10,336,21,ink,0);
}
function pour(c:C,i:number,remaining:number) {
  // Move with the spout rather than stretching the jet from a fixed point.
  const p=1-remaining/jet, a=(i-1)*remaining*.9, tip=i===2?-49:49;
  const x=(i+.5)*400/3+tip*Math.cos(a)+29*Math.sin(a), y=275+tip*Math.sin(a)-29*Math.cos(a);
  function arc(u:number) {
    return [x+(200-x)*u,y+(155-y)*u-140*u*(1-u)] as const;
  }
  c.beginPath();
  const start=Math.max(0,(p-.78)/.22), end=Math.min(1,p/.58);
  for(let j=0;j<=18;j++)c.lineTo(...arc(start+(end-start)*j/18));
  c.lineWidth=9;c.strokeStyle=ink;c.stroke();
  c.lineWidth=5;c.strokeStyle=color[i];c.stroke();
}
function recipe(c:C,g:Trolley) {
  const v=g.visitor;
  box(c,8,8,384,34,14,ink);
  label(c,Math.ceil(g.left)+'s',43,26,22,g.left<8?'#ff9398':ivory,0);
  label(c,v.name+'’S '+v.brew,200,26,21,gold,0,205);
  label(c,g.cups+' CUP'+(g.cups===1?'':'S'),348,26,19,ivory,0,71);
  box(c,14,41,372,6,3,ink,2);
  box(c,14,41,372*g.left/duration,6,3,g.left<8?'#ff7392':yes);
  const n=v.order.length, w=n*57+11;
  box(c,200-w/2,54,w,60,18,'#291b48',3,'#e59b5d');
  for(let j=0;j<n;j++) {
    c.save();c.translate(200+(j-(n-1)/2)*57,84);
    const next=j===g.steps, served=j<g.steps;
    oval(c,0,0,23,23,served?yes:ivory,next?5:2,next?gold:ink);
    if(j===0&&g.mystery>0){
      c.beginPath();c.arc(0,0,23,-Math.PI*.5,Math.PI*(2*g.mystery/recall-.5));c.strokeStyle='#ec5f71';c.lineWidth=5;c.stroke();
      label(c,'?',0,1,32,ink,0);
    } else ingredient(c,v.order[j]);
    if(j===0 && (g.mystery>0 || (g.bonus && !g.serving)))
      label(c,'+2',-21,-14,20,g.bonus?yes:gold,4);
    if(served){
      oval(c,16,13,10,10,ink);
      path(c,'M11 13L15 17L22 9','',3,yes);
    }else if(j!==0||!g.mystery){
      oval(c,16,13,11,11,ink);
      label(c,String(v.order[j]+1),16,14,17,ivory,0);
    }
    if(next)path(c,'M-9 35L0 23L9 35Z',gold,2);
    c.restore();
  }
}
export default ((options)=>new Trolley(options)) satisfies GameFactory;
