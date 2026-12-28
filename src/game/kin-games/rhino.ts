import type { GameFactory, GameOptions, Point, Round } from './play';
import { box, ink, label, oval, path, shine, sky, type C } from './paint';

const paper='#fff8e4', red='#ff4368', gold='#ffdb53', mint='#48fbd8';
const fare=[0,1,3,9];
const friends=[
  {type:8,name:'Boar',reply:'A daisy for my favorite poet.'},
  {type:2,name:'Bear',reply:'I’ll sleep with it under my pillow.'},
  {type:7,name:'Hare',reply:'My ears are blushing all the way up!'},
  {type:1,name:'Lion',reply:'I decree this the best letter ever.'},
  {type:11,name:'Otter',reply:'It’s going in my best shell.'},
  {type:5,name:'Ferret',reply:'I’ll steal your heart. Legally.'},
  {type:6,name:'Bat',reply:'I heard your heartbeat in the paper.'},
  {type:15,name:'Badger',reply:'Only you can rhyme with overtime.'},
];
const couplets=[
  ['This letter weighs a ton or two.', 'It holds my every thought of you.'],
  ['The moon is round, the sky is blue.', 'My last good biscuit goes to you.'],
  ['My shield is steel. My knees are jelly.', 'You put a band inside my belly.'],
  ['I fought a storm and won the fight.', 'Your smile still knocks me flat each night.'],
  ['I tucked my heart inside a note.', 'The postman needs a bigger boat.'],
  ['A knight must keep his armor neat.', 'I got you flowers. Mind the peat.'],
  ['I drew your face on every cloud.', 'I think that one just laughed out loud.'],
  ['I know the stars have quite a view.', 'I’d trade them all for tea with you.'],
  ['I meant to write a little song.', 'It came out forty pages long.'],
  ['My hooves go clop, my heart goes thump.', 'You make this two-ton poet jump.'],
  ['I guard the gate. I stand up tall.', 'You wave. I walk into the wall.'],
  ['I sent a kiss by carrier bee.', 'It brought a jar of honey to me.'],
  ['You wrote my name in silver sand.', 'I bought the beach. Was that too grand?'],
  ['I learned to dance. I know the steps.', 'The floorboards send their deep regrets.'],
  ['A daisy for my favorite knight.', 'It glows whenever you’re in sight.'],
  ['I wrote this verse upon a kite.', 'Look up, my love. Look slightly right.'],
  ['The stars came out to hear us sing.', 'You took my hand. I missed a string.'],
  ['I carved our names upon a tree.', 'The tree wrote back. It’s fond of me.'],
  ['A knight should carry sword and shield.', 'I brought you strawberries from the field.'],
  ['I’ll guard your dreams till morning breaks.', 'Then we can guard some little cakes.'],
  ['My heart is yours, my armor too.', 'The helmet looks divine on you.'],
  ['This note has traveled far and wide.', 'I wish I’d hitched a ride inside.'],
  ['The world is wide, the sky is deep.', 'I hope you talk of me in sleep.'],
  ['Here ends my little book of rhyme.', 'I’ll write another one in time.'],
];

const clamp=(x:number)=>Math.max(35,Math.min(365,x));
class Express implements Round {
  score=0; done=false; result='';
  say='My secret poem! Choose a load. More letters coast farther.';
  buttons=['1 LETTER','2 PACK','3 PACK'];
  hint='1 / 2 / 3 pick a load. Space packs one.';
  stage:'pack'|'ride'|'poem'='pack';
  left=40; stops=0; sent=0; load=0;
  x=64; v=0; target:number; drive=0;
  private roadHeld=false;
  skid=0; clock=0; verse:number; celebration=0;
  constructor(readonly o:GameOptions) {
    this.target=this.nextBox();
    this.verse=Math.floor(o.random()*couplets.length);
  }
  private nextBox() {
    const offset=85+Math.round(this.o.random()*44);
    return this.x<200 ? 400-offset : offset;
  }
  get brake(){return [0,760,335,182][this.load];}
  // The heart shows physical stopping distance, including the last partial frame.
  get stop(){return this.v===0?this.x:clamp(this.x+this.v*Math.abs(this.v)/(2*this.brake));}
  get radius(){return 44-5*(this.load||1)-Math.min(9,this.stops);}
  get ready(){return Math.abs(this.stop-this.target)<=this.radius;}
  get direction(){return Math.sign(this.target-this.x);}
  get tooFar(){return !this.ready&&(this.stop-this.target)*this.v>0;}
  get canBrake(){return this.tooFar && (this.target-this.x)*this.v>0;}
  get guest(){return friends[this.stops%friends.length];}
  get approaching(){
    return !this.ready && (this.target-this.stop)*this.v>0 && Math.abs(this.target-this.stop)-this.radius<47;
  }
  private pack(n:number) {
    this.stage='ride'; this.load=n; this.drive=0; this.celebration=0;
    this.say=this.guest.name+' is waiting! Hold '+(this.direction>0?'right':'left')+'. Let go on green.';
    this.buttons=['LEFT','BRAKE','RIGHT'];
    this.hint='Hold ← / →, release to coast. Space brakes.';
    this.o.sound('tap');
  }
  private post() {
    this.score+=fare[this.load]; this.sent+=this.load; this.stops++;
    this.o.sound(this.load===3?'great':'good');
    this.drive=0; this.roadHeld=false; this.celebration=1;
    if(this.stops===1) {
      this.stage='poem'; this.buttons=['NEXT'];
      this.hint='Clock paused. Space for the next stop.';
      this.say='You delivered our poem! Don’t tell the King I blushed.';
    } else {
      this.verse=(this.verse+1)%couplets.length;
      this.reload();
    }
  }
  private reload() {
    this.stage='pack'; this.target=this.nextBox();
    const last=friends[(this.stops-1)%friends.length];
    this.say=this.stops===1?'Another secret? Pack a bag. Three letters are worth nine!':
      last.name+' wrote back! “'+last.reply+'”';
    this.buttons=['1 LETTER','2 PACK','3 PACK'];
    this.hint='1 / 2 / 3 pick a load. Space packs one.';
  }
  button(i:number,down:boolean) {
    if(this.done || i<0 || i>=this.buttons.length)return;
    if(this.stage==='poem'){ if(down)this.reload(); return; }
    if(this.stage==='pack'){ if(down)this.pack(i+1); return; }
    if(!down){
      if(!this.roadHeld && this.drive===i-1)this.drive=0;
      return;
    }
    this.roadHeld=false;
    this.drive=i-1;
    if(this.drive){
      // A tap shorter than one frame still kicks the scooter forward.
      // Each weight coasts 8px from a single kick, then accelerates on hold.
      if(!this.v) {
        this.skid=0;
        this.v=this.drive*Math.sqrt(16*this.brake);
      }
    } else if(this.canBrake) {
      // A deliberate second chance when the predicted stop overshoots.
      // A normal release always follows the heart exactly.
      this.v*=.65;
      this.o.sound('tap');
    }
  }
  key(k:string,down:boolean) {
    if(k===' ')this.button(this.stage==='ride'?1:0,down);
    if(this.stage==='ride' && (k==='ArrowLeft'||k==='ArrowRight'))this.button(k==='ArrowLeft'?0:2,down);
  }
  pointer(kind:'down'|'move'|'up'|'cancel',p:Point) {
    // A release from the bag or an older road press can't stop a newer
    // hold on the direction pads or keyboard.
    if(kind==='up'||kind==='cancel'){
      if(this.roadHeld)this.drive=0;
      this.roadHeld=false;
      return;
    }
    if(kind!=='down')return;
    if(this.stage==='ride'){
      if(p.y<48)return; // Clock, progress and cargo
      const boxHit=Math.abs(p.x-this.target)<=54&&p.y>=95&&p.y<=224;
      if(boxHit && (this.ready || this.canBrake))this.button(1,true);
      else this.button((boxHit?this.target>this.stop:p.x>=200)?2:0,true);
      this.roadHeld=!!this.drive;
    }
    else if(this.stage==='pack'&&p.y>=253)this.button(Math.floor(p.x*3/400),true);
    else if(this.stage==='poem'&&p.y>=245)this.button(0,true);
  }
  tick(dt:number) {
    if(this.done)return;
    if(!this.o.reduced)this.clock+=dt;
    this.celebration=Math.max(0,this.celebration-dt);
    if(this.stage==='poem')return;
    this.left-=dt;
    if(this.left<1e-8) {
      this.left=0; this.done=true;
      this.result=this.stops+' stop'+(this.stops===1?'':'s')+' · '+this.sent+' letter'+(this.sent===1?'':'s')+' delivered';
      this.say=this.stops?'A secret admirer? Excellent. Keep my name out of it.':'Try one letter. Release as the heart turns green!';
      return;
    }
    if(this.stage!=='ride')return;
    if(this.skid>0){this.skid-=dt; return;}
    const origin=this.x, speed=Math.abs(this.v), cap=144+this.load*11+Math.min(25,3*this.stops);
    if(this.drive) {
      // Cover the accelerating part at the average velocity, then cruise
      // for the rest of the frame. The release window is the same at
      // every refresh rate, even when the speed cap falls between frames.
      const start=this.v, ramp=Math.min(dt,(cap-this.drive*start)/370);
      this.v=ramp<dt?this.drive*cap:start+this.drive*370*ramp;
      this.x=clamp(this.x+(start+this.v)*ramp/2+this.v*(dt-ramp));
    } else if(speed>0) {
      const t=Math.min(dt,speed/this.brake);
      this.x=clamp(this.x+this.v*t/2);
      this.v=t<dt?0:this.v-Math.sign(this.v)*this.brake*t;
      this.x=clamp(this.x+this.v*t/2);
    }
    if(!this.v && this.ready){ this.post(); return; }
    // No perfect score by just holding against the edge. A second chance
    // starts at the curb, with at least the poem still in the satchel.
    if(this.x===35||this.x===365) {
      const missed=this.x!==origin && (this.x<200)===(this.target<200);
      this.drive=0; this.v=0;
      if(missed) {
        this.skid=.65;
        this.say=this.load>1?'Lost a letter at the curb. Turn back and brake sooner!':'Almost! Head back a little. My poem is safe.';
        this.load=Math.max(1,this.load-1); this.o.sound('miss');
      }
    } else if(!this.v && speed>0) {
      this.say='A little closer! Hold toward the box and let go on green.';
    } else if(this.ready && this.drive)this.say='Release now! The heart shows where we’ll stop.';
    else if(this.canBrake)this.say='Too far! Tap brake before we hit the curb.';
    else if(this.tooFar)this.say='Back toward the box! Give the arrow a tap to nudge me.';
    else if(this.drive)this.say='Aim the heart between the posts. Let go on green!';
    else if(this.v)this.say=this.ready?'Coasting in. Don’t touch a thing!':'A little push toward the box will do it.';
  }
  draw(c:C) {
    c.save(); c.lineJoin='round'; c.lineCap='round';
    const ride=this.stage==='ride', ready=ride&&this.ready;
    street(c,this.clock,ride,this.stops);
    booth(c,this.target,ready);
    if(ride) {
      const bounce=!this.o.reduced && ready?3*Math.sin(this.clock*15):0;
      this.o.kin(c,this.guest.type,this.target,98+bounce,46,this.clock,this.target>200);
      if(ready)heart(c,this.target+Math.sign(200-this.target)*37,72,10,red);
      const w=this.radius;
      box(c,this.target-w,228,2*w,61,7,ready?'#49f7bcad':'#ffd640b8',3);
      for(const x of [this.target-w,this.target+w]) {
        box(c,x-4,229,8,62,3,ready?mint:gold,2);
        for(let i=0;i<4;i++)box(c,x-3,234+i*14,6,5,0,ink);
      }
    }
    courier(c,this);
    if(ride)guide(c,this);
    else if(this.stage==='pack'){
      packing(c,this);
      if(this.celebration>0&&!this.o.reduced)sent(c,this);
    }
    const pause=this.stage==='poem';
    box(c,10,10,76,33,16,ink);
    oval(c,29,26,10,10,paper); path(c,'M29 19 V26 L35 28','',2.4);
    label(c,Math.ceil(this.left)+'s',58,28,22,this.left<8?'#ff908a':paper,0);
    box(c,97,23,157,7,4,ink,2); box(c,97,23,157*this.left/40,7,4,this.left<8?red:mint);
    box(c,265,10,125,33,16,ink);
    const cargo=this.load+' LETTER'+(this.load===1?'':'S')+'   +'+fare[this.load];
    label(c,ride?cargo:pause?'PAUSED':this.stops?'SENT   +'+fare[this.load]:'AIR MAIL',327,28,21,gold,0,106);
    if(pause){
      postcard(c,this);
      if(this.celebration>0&&!this.o.reduced)sent(c,this);
    }
    c.restore();
  }
}

function heart(c:C,x:number,y:number,r:number,color:string) {
  c.save(); c.translate(x,y); c.scale(r/10,r/10);
  path(c,'M0 9 Q-14 -1 -8 -7 Q-4 -11 0 -6 Q4 -11 8 -7 Q14 -1 0 9Z',color,1.6);
  oval(c,-5,-4,1.8,1.5,paper); c.restore();
}
function letter(c:C,x:number,y:number,tilt:number) {
  c.save(); c.translate(x,y); c.rotate(tilt);
  box(c,-17,-11,34,22,2,paper,2.5);
  path(c,'M-16 -10 L0 3 L16 -10 M-16 10 L-5 0 M16 10 L5 0','',1.5);
  heart(c,0,1,6,red); c.restore();
}
// The route runs through golden hour to the last mail before moonrise.
const skies=[
  ['#375ace','#ff9f9cbb','#ffcf7c','#8068b3'],
  ['#756adc','#ff8878dd','#fcd268','#944e8e'],
  ['#352474','#db5990ce','#ff9460','#693e8b'],
  ['#141130','#494f9cdc','#bd91dc','#51468f'],
];
function street(c:C,t:number,ride:boolean,stops:number) {
  const watch=Math.min(3,Math.floor(stops/3)), palette=skies[watch];
  sky(c,palette[0],'#8ae5fe');
  const sunset=c.createLinearGradient(0,10,0,173);
  sunset.addColorStop(0,'#ff9aca00'); sunset.addColorStop(.68,palette[1]); sunset.addColorStop(1,palette[2]);
  box(c,0,0,400,174,0,sunset);
  if(watch===3) {
    oval(c,200,84,38,38,'#b0c0ff3b');
    oval(c,200,84,31,31,'#e5f2ff');
    oval(c,213,75,8,8,'#c3ddff');oval(c,196,95,4,4,'#c3ddff');
    for(let i=0;i<25;i++)shine(c,(i*37)%400,50+(i*29)%65,3+2*Math.sin(t*3+i),paper);
  } else {
    c.save();c.translate(176+watch*27,102+watch*19);
    for(let i=0;i<12;i++){
      path(c,'M-3 -45L-11 -156H11L3 -45Z','#fff6c234');
      c.rotate(Math.PI/6);
    }
    oval(c,0,0,54,54,'#ffdc7c'); oval(c,0,-3,49,47,'#fff5af');
    c.restore();
  }
  for(let i=0;i<3;i++) {
    c.save(); c.translate((i*155+48+6*t)%510-60,67+i*13);
    path(c,'M-62 12 Q-59 0 -31 3 Q-24 -17 -9 -10 C-2 -32 34 -30 33 0 Q52 -6 61 11Z',watch===3?'#908dcb':'#e4feff');
    c.restore();
  }
  if(ride&&watch!==3){
    c.save();c.translate(191+13*Math.sin(t*.7),78+3*Math.sin(t*2));
    path(c,'M-10 6L-4 26H4L10 6','',1.5);
    box(c,-6,23,12,7,2,'#d37637',1.5); box(c,-6,24,12,2,1,gold);
    heart(c,0,0,19,red);
    path(c,'M-1 -11 C-7 -8 -6 7 0 14 Q8 0 1 -11Z','#ff8c9e');
    shine(c,21,-12,8,paper); c.restore();
  }
  path(c,'M0 103L20 85L80 149L120 114L170 162L227 107L253 130L323 68L400 133V218H0Z',palette[3]);
  path(c,'M294 100L323 68L357 99L329 88L324 93L311 87ZM201 134L227 107L248 126L225 119Z','#d4edfc');
  // Painted rooftops recede behind the platform.
  for(let i=0;i<10;i++) {
    c.save(); c.translate(42*i+8,128+(i*47)%34);
    box(c,-18,0,37,77,1,(watch===3?['#986d9e','#5b649e','#ab7086']:['#ff9a6a','#f6bcc2','#ffdf87'])[(i+watch)%3],2,'#464280');
    box(c,8,-21,6,20,0,'#b5607f',2,'#464280');
    path(c,'M-23 1 L-6 -22 H8 L23 1Z',i%2?'#5768b6':'#e64e74',2,'#464280');
    path(c,'M-21 -1 L-6 -21 H8L-1 -3Z','#ffffff52');
    box(c,-10,-8,8,10,4,paper,2,'#464280');
    box(c,-16,2,32,4,0,'#8d305a77');
    for(const dx of [-9,9]) {
      box(c,dx-4,10,8,19,4,'#70507d');
      box(c,dx-3,11,6,watch===3?14:9,3,'#ffe89e');
      box(c,dx-5,28,10,3,1,'#b65d8e');
    }
    c.restore();
  }
  path(c,'M0 170 Q100 210 192 184 Q270 164 400 184 V233 H0Z','#26817f',3);
  for(let i=0;i<23;i++){
    const y=192+7*Math.cos(i*11);
    oval(c,i*19,y,12,11,i%2?'#43c89d':'#72eaa9');
    oval(c,i*19-3,y-4,4,2,'#fffdc9aa');
  }
  box(c,-5,201,410,34,0,'#b27574',3);
  for(let i=0;i<11;i++){
    box(c,i*41-5,202,41,9,1,'#fee2a2',1.8);
    box(c,i*41+15,212,2,11,0,'#864464');
  }
  box(c,-4,224,410,140,0,'#595089',3);
  box(c,0,228,400,8,0,'#8176a2'); box(c,0,289,400,3,0,'#8176a2');
  for(let i=0;i<13;i++)box(c,i*33,263,19,4,2,'#dcbfcc');
  for(let i=0;i<16;i++) {
    const x=(i*103+35*t)%433-14,y=(i*73+14*t)%162+42;
    if(i%3)oval(c,x,y,3,2,'#ff97b3');
    else shine(c,x,y,6,paper);
  }
}
function booth(c:C,x:number,ready:boolean) {
  c.save();c.translate(x,115);
  const light=ready?mint:gold;
  for(const dx of [-47,47]){
    box(c,dx-4,0,8,111,2,'#bd6747',3);
    box(c,dx-6,97,12,13,2,light,2);
  }
  box(c,-52,0,104,20,4,'#842c57',3);
  box(c,-7,60,14,46,2,'#c07855',3);
  box(c,-24,35,48,48,12,'#e33159',3);
  box(c,-20,38,40,22,8,'#ff717a');
  box(c,-15,46,30,6,3,ink);
  heart(c,0,66,11,light);
  for(let i=0;i<5;i++) {
    c.save(); c.translate((i-2)*22,0);
    path(c,'M-11 -13 H11 V7 Q11 17 0 17 Q-11 17 -11 7Z',i%2?paper:red,2.5);
    path(c,'M-10 5 H10 Q10 16 0 16 Q-10 16 -10 5Z','#68034240');
    box(c,-9,-10,18,4,2,'#ffffff66');
    c.restore();
  }
  box(c,-54,-19,108,7,3,light,2);
  c.restore();
}
function courier(c:C,g:Express) {
  const x=g.x, t=g.clock;
  const facing=Math.sign(g.v)||g.direction||1;
  oval(c,x,245,37,5,'#170c2d77');
  if(!g.o.reduced && Math.abs(g.v)>60) {
    for(let i=0;i<4;i++){
      const u=(t*2.6+i*.25)%1;
      const dx=x-facing*(36+40*u), y=230-16*u+5*Math.sin(i*7);
      if(i%2)shine(c,dx,y,8*(1-u),gold);
      else heart(c,dx,y,5*(1-u)+1,red);
    }
  }
  for(const d of [-21,21]) {
    const xx=x+d;
    oval(c,xx,236,10,10,ink); oval(c,xx,236,6,6,gold);
    oval(c,xx+Math.cos(x/7)*3,236+Math.sin(x/7)*3,2,2,ink);
  }
  box(c,x-34,219,68,14,6,red,3); box(c,x-31,221,62,4,2,gold);
  const bob=g.v&&t?Math.sin(20*t)*1.2:0;
  g.o.kin(c,9,x,220+bob,58,t,facing<0);
  const cargo=g.stage==='ride'?g.load:g.stops?0:1;
  for(let i=0;i<cargo;i++)letter(c,x-facing*(18+i*2),217-i*7+bob,facing*(.1-i*.17));
}
function sent(c:C,g:Express) {
  const u=1-g.celebration, postcard=g.stage==='poem';
  c.save();c.globalAlpha=Math.min(1,g.celebration*3);
  const dir=Math.sign(200-g.x);
  const x=postcard?52:g.x+dir*44, y=postcard?79:184;
  for(let i=0;i<7;i++){
    const angle=(i+1)*Math.PI/8;
    const px=x+Math.cos(angle)*(postcard?23+21*u:12+33*u);
    const py=y-Math.sin(angle)*(postcard?21+42*u:31+62*u);
    if(i%2)heart(c,px,py,6,red);
    else shine(c,px,py,7,gold);
  }
  if(!postcard)letter(c,x+dir*22*u,y-48*u,.18*Math.sin(9*u));
  c.restore();
}
function guide(c:C,g:Express) {
  const ready=g.ready, tone=ready?mint:gold, dx=g.stop-g.x;
  box(c,Math.min(g.stop,g.x)-2,263,Math.abs(dx)+4,5,2,paper,2);
  oval(c,g.x,265,4,4,paper,2);
  oval(c,g.stop,265,18,18,tone,3); heart(c,g.stop,266,13,ready?'#157d6c':red);
  box(c,-4,300,410,66,0,ink);
  const right=g.target>g.stop;
  const copy=g.skid>0?'SKID! TURN BACK':ready?(g.drive?'RELEASE!':'COASTING...'):
    g.canBrake?'TAP BRAKE!':g.drive&&!g.tooFar?(g.approaching?'GET READY...':'LET GO ON GREEN'):right?'HOLD RIGHT':'HOLD LEFT';
  label(c,copy,200,325,31,g.skid>0?'#ff93a6':tone,0);
  box(c,57,345,286,4,2,'#665a92');
  if(g.drive&&!g.tooFar){
    const f=1-Math.min(1,Math.max(0,Math.abs(g.target-g.stop)-g.radius)/200);
    if(f>0)box(c,right?57:343-f*286,345,f*286,4,2,tone);
  }
  for(const xx of [36,364]) {
    c.save(); c.translate(xx,327); if(xx===36)c.scale(-1,1);
    path(c,'M-17 -8 H-3 V-20 L19 0 L-3 20 V8 H-17Z',!ready&&(xx>200)===right?gold:'#675c8e');
    c.restore();
  }
  if(ready)for(const d of [-1,1])shine(c,g.stop+24*d,253,6,mint);
}
function line(c:C,s:string,y:number) {
  c.save(); c.font='900 18px Nunito, sans-serif';c.textBaseline='middle';c.textAlign='center';c.fillStyle=ink;
  c.fillText(s,200,y,333);c.restore();
}
function packing(c:C,g:Express) {
  if(g.stops>1){
    box(c,16,52,368,66,9,paper,3);
    const verse=couplets[g.verse];
    line(c,verse[0],74);line(c,verse[1],97);
  } else {
    label(c,g.stops?'NEXT DELIVERY':'CHOOSE YOUR BAG',200,69,31,paper,5);
  }
  box(c,-5,255,410,112,0,ink);
  for(let n=1;n<=3;n++) {
    const x=(n-.5)*400/3;
    box(c,x-60,262,120,89,11,[mint,gold,'#ff99a7'][n-1],3);
    box(c,x-59,328,118,22,8,'#00000022');
    for(let j=0;j<n;j++)letter(c,x+21*(j-(n-1)/2),283+Math.abs(j-(n-1)/2)*3,(j-(n-1)/2)*.26);
    label(c,'+'+fare[n]+(n===1?' PT':' PTS'),x,314,26,ink,0);
    label(c,['SHORT COAST','MID COAST','LONG COAST'][n-1],x,340,16,ink,0);
  }
}
function postcard(c:C,g:Express) {
  box(c,0,0,400,360,0,'#160b2ec7');
  box(c,10,32,380,295,17,ink);
  box(c,10,26,380,295,17,paper,3);
  for(let i=0;i<23;i++)for(const y of [38,310]){
    c.save();c.translate(24+16*i,y);c.rotate(.45);
    box(c,-4,-5,8,10,1,i%2?red:'#2683ad');c.restore();
  }
  heart(c,52,76,20,red); shine(c,28,57,7,'#f39715');
  label(c,'DELIVERED!   +'+fare[g.load],195,78,31,'#bc1b52',0,219);
  for(let i=0;i<4;i++) {
    const y=119+i*30;
    box(c,30,y+13,340,1,0,'#b2ced3');
    line(c,g.o.poem[i]??'',y);
  }
  c.save();c.font='900 17px Nunito, sans-serif';c.fillStyle='#635176';c.textAlign='center';
  c.fillText('With love, '+(g.o.name||'Iron Rhino'),200,249,340);c.restore();
  g.o.kin(c,9,343,96,38,g.clock,true);
  box(c,104,262,192,38,14,gold,3);
  label(c,'NEXT STOP',200,283,24,ink,0);
}

export default ((options)=>new Express(options)) satisfies GameFactory;
