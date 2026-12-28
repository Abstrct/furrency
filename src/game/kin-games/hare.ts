import { box, ink, label, oval, path, shine, sky, type C } from './paint';
import type { GameFactory, Point } from './play';

const W=6, H=5, duration=48;
const x=(i:number)=>50+i%W*60, y=(i:number)=>89+Math.floor(i/W)*56;
const arrows=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'];

// The marked spine always connects all three stars on one simple path.
// The other dry tiles offer shortcuts, especially on the first two boards.
const courses=[
  ['##*...', '#.#...', 'S.##.G', '...#.#', '...**#'],
  ['S##*..', '..##..', '..#..G', '..*..#', '..##*#'],
  ['..##*G', '..#...', 'S.##*#', '#.#..#', '##*###'],
  ['.#*#.G', '.#.#.#', 'S#.#.*', '...#.#', '...#*#'],
  ['##*###', '#....#', '##*..#', '..#..G', 'S#*...'],
];
export function circuits(random:()=>number) {
  return courses.map((rows,n)=>{
    const board=Array<string>(W*H);
    const flip=random()<.5, invert=random()<.5;
    rows.forEach((row,r)=>[...row].forEach((ch,k)=>{
      board[(invert?H-r-1:r)*W+(flip?W-k-1:k)]=ch;
    }));
    const extra=board.flatMap((t,i)=>t==='.'?[i]:[]);
    // The first lamp is reachable directly, even if you skip the stars.
    if(!n) for(let i=13;i<=16;i++) board[i]='#';
    const candidates=extra.filter(i=>board[i]==='.');
    for(let k=0;k<5+n && candidates.length;k++) {
      const [i]=candidates.splice(Math.floor(random()*candidates.length),1);
      board[i]='~';
    }
    return board;
  });
}
function cable(c:C,wire:number[],color:string,width:number) {
  c.beginPath();
  for(const i of wire)c.lineTo(x(i),y(i));
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function puddle(c:C) {
  path(c,'M-24 8 Q-26 0 -16 -2 Q-9 -18 6 -13 Q23 -15 19 -2 Q32 11 12 13 Q8 21 -8 14 Q-23 16 -24 8','#118bc6',3);
  path(c,'M-21 7 Q-24 0 -13 -1 Q-8 -16 6 -11 Q21 -12 16 -1 Q24 1 17 8 Q13 0 5 4 Q-5 8 -21 7','#41e7ff');
  path(c,'M-16 2 Q-10 -8 -3 -8 M8 8 L13 7','',2.5,'#fff6de');
  path(c,'M0 -21 Q-11 -8 0 -8 Q11 -8 0 -21','#62daff',2);
}
function star(c:C,bright:boolean) {
  path(c,'M0 -17 L6 -6 L18 -4 L9 5 L11 17 L0 11 L-11 17 L-9 5 L-18 -4 L-6 -6 Z',bright?'#ffca32':'#f39144',3);
  path(c,'M0 -13 L4 -3 L13 -2 L0 3 L-8 11 L-6 3 L-12 -3 L-4 -4','#fff396');
  shine(c,-4,-4,6,'#fff');
}
function bolt(c:C) {
  path(c,'M-1 -14 H11 L3 -3 H10 L-6 15 L-2 3 H-10 Z','#ffde3d',2.5);
  path(c,'M1 -11 H6 L-2 0 H-5Z','#fff8cf');
}
function lamp(c:C,on:boolean) {
  if(on) oval(c,0,-4,27,27,'#ffde406d');
  box(c,-11,8,22,14,5,'#de7890',3);
  path(c,'M-9 12 C-9 4 -20 3 -20 -7 C-20 -33 20 -33 20 -7 C20 3 9 4 9 12 Z',on?'#fff163':'#ff638d',3);
  path(c,'M-12 -9 Q-9 -18 -3 -18','',4,'#fffad7');
  path(c,'M-4 10 L-7 -2 L0 2 L7 -2 L4 10 M-9 17 H9','',2.5,ink);
}
const hare:GameFactory=({random,reduced,kin,sound})=>{
  const boards=circuits(random);
  let level=0,board=boards[0],wire=[board.indexOf('S')],drag=false;
  let now=0,left=duration,zap=0,wet=-1,lit=0,clean=true,stars=0,cleared=0;
  let held=-1,repeat=0,flash=0;
  const count=()=>wire.reduce((n,i)=>n+Number(board[i]==='*'),0);
  const starCount=(n:number)=>n+(n===1?' star':' stars');
  const start='Pull my bolt to the pink lamp! +25 per star. Dodge puddles!';
  function rewind(back:number){
    const before=count();
    wire.length=back+1;
    flash=0;
    game.say=before>count()?'Star back on the board! Keep it on your ribbon.':
      back?'Snip! Try a new turn from here.':'Back at the start. No charge for a rewind!';
  }
  function finish(){
    game.done=true;
    game.result=cleared+(cleared===1?' lamp':' lamps')+' lit · '+starCount(stars);
    game.say=cleared===boards.length?'Every lamp! My ears are picking up the news.':'Next run, skip a star if time is short!';
  }
  function link(i:number) {
    if(game.done||lit||zap||!board[i])return;
    const head=wire.at(-1)!;
    if(Math.abs(head%W-i%W)+Math.abs(Math.floor(head/W)-Math.floor(i/W))!==1)return;
    if(board[i]==='~'){
      wet=i;zap=.36;drag=false;held=-1;clean=false;
      game.say='ZAP! Back to the bolt. Stay on dry tiles.';
      sound('miss');
      return;
    }
    const back=wire.indexOf(i);
    if(back>=0)return rewind(back);
    wire.push(i);
    if(board[i]==='G'){
      const got=count(),gain=100+got*25+(clean?25:0);
      game.score+=gain; stars+=got; cleared++; lit=.72;drag=false;held=-1;
      game.say='+'+gain+'! '+starCount(got)+(clean?' and a dry run!':'! Dry feet earn 25 extra.');
      sound(got===3?'great':'good');
    } else if(board[i]==='*') {
      flash=.35;
      game.say=count()===3?'All three! Now connect the lamp.':'A star! Light the lamp to keep the +25.';
      sound('zap');
    } else if(!flash)game.say=count()===3?'All three! Now connect the lamp.':
      clean?'Dry paws earn +25. Backtrack to undo a turn!':'Follow the dry tiles. Backtrack to undo a turn!';
  }
  function step(i:number,auto:boolean){
    if(i===4){
      if(wire.length>1)rewind(wire.length-2);
      else held=-1;
      return;
    }
    const before=wire.at(-1)!,next=before+[-1,-W,W,1][i];
    if(!board[next] || Math.abs(next%W-before%W)>1){held=-1;return;}
    // Holding is a shortcut along a straight section, not a commitment
    // to run into water or cut through a loop. A new press is deliberate.
    if(auto && board[next]==='~'){
      held=-1;game.say='Puddle ahead! Turn here to keep your paws dry.';return;
    }
    if(auto && wire.includes(next) && wire.at(-2)!==next){held=-1;return;}
    link(next);
    if(before===wire.at(-1))held=-1;
  }
  function steer(i:number,down:boolean){
    if(game.done||lit||zap||i<0||i>4)return;
    if(!down){if(held===i)held=-1;return;}
    held=drag?-1:i;repeat=.34;
    step(i,false);
  }
  function pull(p:Point) {
    if(p.y<53 || p.y>353 || p.x<9 || p.x>391)return;
    const col=Math.max(0,Math.min(W-1,Math.round((p.x-50)/60)));
    const row=Math.max(0,Math.min(H-1,Math.round((p.y-89)/56)));
    const target=row*W+col,back=wire.indexOf(target);
    // Snap straight back along the actual ribbon, even around corners.
    if(back>=0){
      if(back<wire.length-1)rewind(back);
      return;
    }
    // Let thumbs brush a corner without falling in. Moving through a
    // puddle to a tile beyond it must still zap, even on a fast swipe.
    if(board[target]==='~' && (Math.abs(p.x-x(target))>23 || Math.abs(p.y-y(target))>20))return;
    for(let n=0;n<W+H && drag;n++){
      const h=wire.at(-1)!, dx=col-h%W,dy=row-Math.floor(h/W);
      if(!dx&&!dy)break;
      const a=h+Math.sign(dx),b=h+W*Math.sign(dy);
      const across=dx && (!dy || (board[a]!=='~' && (board[b]==='~' || Math.abs(dx)>=Math.abs(dy))));
      link(across?a:b);
    }
  }
  const game:ReturnType<GameFactory>={
    score:0,say:start,done:false,result:'',buttons:['←','↑','↓','→'],hint:'Drag or hold arrows · Space rewinds',
    tick(dt) {
      if(game.done)return;
      now+=dt;flash=Math.max(0,flash-dt);
      if(lit) {
        lit=Math.max(0,lit-dt);
        if(!lit){
          if(cleared===boards.length || left<=0)return finish();
          board=boards[++level];wire=[board.indexOf('S')];clean=true;
          game.say='Another lamp! +100 to light it, +25 per star.';
        }
        return;
      }
      if(zap) {
        zap=Math.max(0,zap-dt);
        if(!zap)wire.length=1;
      }
      left=Math.max(0,left-dt);
      if(!left)return finish();
      if(held>=0 && (repeat-=dt)<=0){repeat+=.15;step(held,true);}
    },
    pointer(kind,p){
      if(game.done||lit||zap)return;
      if(kind==='down'){
        drag=p.y>=53 && p.y<=353 && p.x>=9 && p.x<=391;
        if(drag)held=-1;
      }
      if(drag&&kind!=='cancel')pull(p);
      if(kind==='up'||kind==='cancel')drag=false;
    },
    button(i,down){if(i<4)steer(i,down);},
    key(k,down){steer(k===' '?4:arrows.indexOf(k),down);},
    draw(c) {
      c.save();c.lineJoin='round';c.lineCap='round';
      sky(c,'#393783','#ff6d9a');
      path(c,'M0 38 Q6 24 28 32 Q63 4 87 33 Q126 16 159 39 Q196 20 242 39 Q310 1 348 27 Q384 8 400 34 V94 H0Z','#9285ee',3);
      path(c,'M0 52 Q18 30 49 47 Q92 19 131 49 Q164 30 205 49 Q269 14 302 45 Q346 23 366 39 Q383 34 400 50 V75 H0Z','#d9c4ff');
      box(c,9,10,100,36,13,ink);
      label(c,'LAMP '+(level+1)+' / 5',59,29,21,'#fff3ba',0,90);
      const heldStars=count();
      for(let j=0;j<3;j++){
        const pop=!reduced && j===heldStars-1 ? Math.sin(flash/.35*Math.PI)*.32 : 0;
        c.save();c.translate(139+38*j,27);c.scale(.8+pop,.8+pop);if(j>=heldStars)c.globalAlpha=.35;star(c,true);c.restore();
      }
      box(c,245,11,70,33,12,ink);
      label(c,Math.ceil(left)+'s',280,29,24,left<=8?'#ff738e':'#87fff1',0);
      kin(c,7,356,56,37,reduced?0:now);
      box(c,9,53,382,300,19,'#64335b',4);
      box(c,13,54,374,291,16,'#221b49',2);
      for(let i=0;i<30;i++){
        const X=x(i),Y=y(i),head=i===wire.at(-1);
        c.save();c.translate(X,Y);
        box(c,-28,-25,56,53,11,'#2c2759');
        box(c,-28,-25,56,48,11,i===wet&&zap?'#ed536c':head?'#ffac3c':board[i]==='~'?'#243873':'#5c53a4',head?3:1,head?'#fff0aa':'#8770ce');
        path(c,'M-23 -13 Q-23 -21 -15 -21 H10','',2,'#ffffff3a');
        if(board[i]==='~')puddle(c);
        else if(board[i]==='G'){
          const glow=lit || heldStars===3 || left<=8;
          box(c,-27,-24,54,46,11,glow?'#b06665':'#863f82',2,glow?'#fff16a':'#ff98be');
          lamp(c,!!lit);
          if(!reduced)shine(c,18,-16,5+Math.sin(now*(glow?9:4))*2,'#fff5ce');
        }
        else if(board[i]==='*'&&!wire.includes(i)){
          if(!reduced)c.translate(0,Math.sin(now*3+i)*2);
          star(c,true);
        } else {
          oval(c,0,0,4,4,'#342e77');
          oval(c,0,-1,2,2,'#c6bdfa');
        }
        c.restore();
      }
      cable(c,wire,ink,19);cable(c,wire,'#ff982e',13);cable(c,wire,'#fff878',8);
      if(!reduced)c.lineDashOffset=-now*34;
      c.setLineDash([1,14]);cable(c,wire,'#fff',4);c.setLineDash([]);
      for(const i of wire)if(board[i]==='*'){
        c.save();c.translate(x(i),y(i));c.scale(.72,.72);star(c,true);c.restore();
      }
      const head=wire.at(-1)!;
      if(!lit){
        c.save();c.translate(x(head),y(head));
        oval(c,0,0,20,20,'#904744',3);oval(c,0,-2,19,18,'#ff9350',2);bolt(c);
        if(!reduced)shine(c,16,-14,5+Math.sin(now*6)*2,'#fff');
        c.restore();
      }
      if(zap||lit) {
        label(c,zap?'ZAP!':'LIT! +'+(100+count()*25+(clean?25:0)),200,184,50,zap?'#ff728c':'#fff64c',7);
      }
      c.restore();
    },
  };
  return game;
};
export default hare;
