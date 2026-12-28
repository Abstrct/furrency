import type { GameFactory } from './play';
import { box, ink, label, oval, path, shine, sky, type C } from './paint';

// Each evening has five short, untimed emergencies. A sealed floor tile stays
// walkable, but a gremlin can neither enter it nor spread through it.
type Library={tiles:string;waves:number};
const templates=[
  ['G.B#. ..#.. ..... ...#. ..O#.', '.#B.G ..#.. ..... .#... .#O..'],
  ['...B. ....# ..#.# G.##. .O...', '.#.B. #..## G.... ..... .O.#.'],
  ['.B..G G.... ##.#. ...#. ..O#.', 'GB..G ..... ..#.# ##... #.O..'],
  ['.#B.G #.... ...## G...# ..O..', '.#B.. G.... ....G ...## #.O.#'],
  ['#..B. G.... .#..# ..... .O..G', '...B# ....G G.... #.... .O..#'],
];
const x=(i:number)=>86+i%5*57, y=(i:number)=>80+Math.floor(i/5)*56;
const steps=Array.from({length:25},(_,i)=>[i-5,i-1,i+1,i+5]
  .filter(j=>j>=0&&j<25&&Math.abs(i%5-j%5)<2));
export function libraries(random:()=>number):Library[] {
  return templates.map((variants,i)=>{
    const rows=variants[Math.floor(random()*variants.length)].split(' ');
    if(random()<.5)rows.reverse();
    if(random()<.5)for(let j=0;j<5;j++)rows[j]=[...rows[j]].reverse().join('');
    return {tiles:rows.join(''),waves:[2,3,3,4,5][i]};
  });
}
export function threatened(tiles:string) {
  return steps.flatMap((near,i)=>tiles[i]==='.' && near.some(j=>tiles[j]==='G')?[i]:[]);
}
export function aisle(tiles:string):number[]{
  const start=tiles.indexOf('O'),book=tiles.indexOf('B');
  const prev:number[]=[];
  prev[start]=start;
  const q=[start];
  for(const p of q) {
    if(p===book){
      const path=[p];
      while(path[0]!==start)path.unshift(prev[path[0]]);
      return path;
    }
    for(const i of steps[p])if(prev[i]===undefined && '.SOB'.includes(tiles[i])){
      prev[i]=p;
      q.push(i);
    }
  }
  return [];
}
export function seal(library:Library,index:number) {
  const threats=threatened(library.tiles);
  if(!threats.includes(index)||library.waves<=0||!aisle(library.tiles).length)return library;
  const tiles=[...library.tiles];
  for(const i of threats)tiles[i]=i===index?'S':'G';
  return {tiles:tiles.join(''),waves:library.waves-1};
}
const covers=['#ff6988','#37cabe','#be81ed','#ffa44b','#648df9'];
const titles=['How to Hoot Softly','Tales of the Tide','Rhino’s Secret Poems','The Last Mooncake','Do Gremlins Dream?'];
function bookcase(c:C,x:number,n:number){
  c.save();c.translate(x,50);
  box(c,-5,-10,57,316,8,'#25132f',4);
  for(let j=0;j<6;j++){
    for(let i=0;i<4;i++){
      const height=24+(i*29+j*13+n*7)%17;
      const color=covers[(i+j*2+n)%5];
      c.save();c.translate(i*12,42+j*51);
      if(i===2)c.rotate(.1);
      box(c,0,-height,11,height,3,color,2);
      box(c,2,-height+6,7,3,1,'#fff3a3');
      box(c,2,-7,7,2,1,'#702846');
      c.restore();
    }
    box(c,-6,42+j*51,58,9,3,'#a85556',2);
    box(c,-3,43+j*51,53,2,1,'#fdba67');
    oval(c,23,48+j*51,2,2,'#f7a448');
  }
  c.restore();
}
function tome(c:C){
  c.save();c.rotate(-.17);
  oval(c,0,0,26,25,'#ffdb524f');
  box(c,-17,-21,34,43,5,'#ae4158',3);
  box(c,-14,-13,30,30,4,'#ffefbb',2);
  box(c,-17,-21,34,31,4,'#ec5a5c',2);
  path(c,'M-11 -20 V8 M-3 17 V26 L1 23 L5 26 V17','#ffc131',2,ink);
  shine(c,3,-6,10,'#fff367');
  c.restore();
}
function stack(c:C){
  for(let j=0;j<3;j++){
    c.save();c.translate((j===1?3:-1),11-j*12);c.rotate(j===1?.11:-.045);
    box(c,-20,-6,39,13,4,['#a5405c','#476db4','#70265f'][j],2.5);
    box(c,-17,-3,6,7,2,'#f3c267');
    box(c,-6,-2,16,3,1,'#d1937a');
    c.restore();
  }
}
function gremlin(c:C,t:number){
  c.save();c.translate(0,Math.sin(t)*1.6);
  path(c,'M-20 -19 L-10 -12 L5 -14 L20 -21 L18 -7 L23 7 L15 5 L14 20 L6 15 L0 22 L-8 16 L-16 20 L-16 6 L-23 9 L-18 -5 Z','#ffb6ab',3);
  path(c,'M-20 -19 L-11 -12 L-16 -7 M20 -21 L8 -13 L16 -6 M-15 13 L0 19 L-6 14Z','#c96081');
  path(c,'M-14 -5 L-3 -1 Q-8 8 -13 3Z M13 -5 L3 -1 Q8 8 13 3Z',ink);
  path(c,'M-6 7 L-2 10 L1 7 L6 10','',2,ink);
  oval(c,-10,0,1.8,1.8,'#ffffa9');oval(c,10,0,1.8,1.8,'#ffffa9');
  c.restore();
}
function danger(c:C,chosen:boolean,t:number){
  const color=chosen?'#ffe857':'#ff9aa6';
  if(chosen){
    path(c,'M-24 -12 V-24 H-12 M12 -24 H24 V-12 M24 12 V24 H12 M-12 24 H-24 V12','',4.5,color);
  }
  c.save();c.scale(1+Math.sin(t)*.035,1+Math.sin(t)*.035);
  oval(c,0,0,20,20,'#ae143d',3,ink);
  oval(c,0,-2,18,16,'#e52948');
  path(c,'M-13 -7Q-9 -15 -1 -15','',3,'#ff8f9a');
  oval(c,0,0,19,19,'',2.2,color);
  label(c,'!',0,1,31,'#fff7da',2.6);
  c.restore();
}
function lock(c:C){
  path(c,'M0 -19 L16 -13 L15 1 Q14 12 0 20 Q-14 12 -15 1 L-16 -13 Z','#f5af43',3);
  path(c,'M0 -16 L13 -11 L12 1 Q12 9 0 16Z','#ffe56d');
  path(c,'M-7 0 L-2 6 L8 -6','',4,ink);
}
const owl:GameFactory=({random,reduced,kin,sound})=>{
  const halls=libraries(random);
  let stage=0,board=halls[stage],route=aisle(board.tiles),red=threatened(board.tiles);
  let previous:number[]=[],hatched:number[]=[];
  // Start the very first lesson on a threatened path tile. Row order alone
  // points at a dead end on the upside-down versions of this room.
  let cursor=Math.max(0,red.findIndex(i=>route.includes(i)));
  let t=0,read=0,splash='',sealed=-1,reveal=0,arrival=0;
  const help='Seal a red mark on my path to the book. The rest hatch!';
  const keyHelp='Tap ! or cycle with arrows. Space seals.';
  const buttons=['←','SEAL','→'];
  function advice(){
    if(!red.some(i=>route.includes(i)))return 'Path clear for now. Seal a nearby mark to stop the spread.';
    return board.waves===1?'One last wave! Keep my path to the book open.':
      'Shield one red mark each wave. Keep a path to the book!';
  }
  function point(i:number) {
    if(game.done||splash||!red.includes(i))return;
    previous=route;
    hatched=red.filter(j=>j!==i);
    board=seal(board,i);
    route=aisle(board.tiles);red=threatened(board.tiles);sealed=i;
    reveal=.44;
    cursor=0;
    if(!route.length || board.waves===0 || !red.length){
      if(!route.length){
        splash='PATH BLOCKED';
        game.say='That X is where they cut me off. Keep a path to the book!';
        sound('miss');
      }else{
        read++;
        const bonus=5*[...board.tiles].filter(tile=>tile==='.'||tile==='S').length;
        game.score+=100+bonus;
        splash='SAVED! +'+(100+bonus);
        game.say='Saved “'+titles[stage]+'”! +100 and +5 per safe tile.';
        sound('great');
      }
      game.buttons=[stage===4?'FINISH':'NEXT'];
      game.hint=stage===4?'Space to finish':'Space to open the next room';
    } else {
      game.say=stage===0?'We can walk on shields. Gremlins can’t. One wave left!':advice();
      sound('zap');
    }
  }
  function next() {
    if(stage===4){
      game.result=read+' of 5 books rescued';
      game.done=true;
      game.say=read===5?'All five! I’ll add your name to the bibliography.':'Phew! Tomorrow I’ll try a quieter hobby. Drums.';
      return;
    }
    board=halls[++stage];splash='';sealed=-1;arrival=reveal=cursor=0;
    route=aisle(board.tiles);red=threatened(board.tiles);
    game.say=advice();game.buttons=buttons;game.hint=keyHelp;
    sound('tap');
  }
  function action(i:number){
    if(game.done)return;
    if(splash){if(i===0)next();return;}
    if(i===1)point(red[cursor]);
    else if(i===0||i===2){
      cursor=(cursor+(i?1:-1)+red.length)%red.length;
      game.say=route.includes(red[cursor])?'This mark is on my path. Shield it or save a detour!':
        'This mark is off my path. Keep a way to the book!';
      sound('tap');
    }
  }
  const game:ReturnType<GameFactory>={
    score:0,say:help,done:false,result:'',buttons,hint:keyHelp,
    tick(dt){
      if(game.done)return;
      t+=dt;reveal=Math.max(0,reveal-dt);
      if(splash)arrival=Math.min(1,arrival+dt);
    },
    button(i,down){if(down)action(i);},
    key(k,down){
      if(!down)return;
      if(k===' '||k==='Enter')action(splash?0:1);
      if(!splash){
        if(k==='ArrowLeft'||k==='ArrowUp')action(0);
        if(k==='ArrowRight'||k==='ArrowDown')action(2);
      }
    },
    pointer(kind,p){
      if(game.done || splash || kind!=='down')return;
      const col=Math.round((p.x-x(0))/57),row=Math.round((p.y-y(0))/56);
      const i=col<0||col>4||row<0||row>4?-1:col+row*5;
      // Aim assist can straddle two marks. Only spend the wave if a tap
      // hits the visible badge or has one unambiguous nearby target.
      const distance=(j:number)=>Math.hypot(x(j)-p.x,y(j)-p.y);
      if(red.includes(i)&&distance(i)<=22)return point(i);
      const near=red.filter(j=>distance(j)<35);
      if(near.length>1){
        game.say='Two marks there! Tap the middle of the one to shield.';
        return;
      }
      if(near.length===1)return point(near[0]);
      if(red.includes(i))return point(i);
      switch(board.tiles[i]){
        case 'O':game.say='I follow the dotted trail. Shield one red mark each wave.';break;
        case 'B':game.say='My book! Leave a path to it until the last wave.';break;
        case 'S':game.say='Gold shields stop gremlins. I can walk over them!';break;
        case 'G':game.say='Gremlins spread up, down and sideways. Seal a red mark!';break;
        case '#':game.say='Stacks block us both. Look for a red mark to shield.';break;
        default:game.say=advice();
      }
    },
    draw(c){
      c.save();c.lineJoin='round';c.lineCap='round';
      const time=reduced?0:t;
      sky(c,'#2a1650','#763954');
      for(let i=0;i<21;i++)shine(c,12+i*97%386,13+i*17%39,2+i%3,'#ffd089');
      bookcase(c,0,stage);bookcase(c,353,stage+3);
      box(c,47,42,306,301,14,'#bc6556',4);
      box(c,53,48,294,287,9,'#281f43',3);
      for(let i=0;i<25;i++){
        const tile=board.tiles[i];
        const color=tile==='G'?'#6b244b':tile==='S'?'#83694f':tile==='#'?'#2d2040':i%2?'#604876':'#514472';
        box(c,x(i)-27,y(i)-27,54,53,7,color,1,'#221330');
        box(c,x(i)-24,y(i)-23,48,46,6,'',1,'#ffffff18');
        if(tile==='.' && !red.includes(i))shine(c,x(i),y(i),6,'#efb6ff4f');
      }
      const rescue=!!splash&&route.length>0;
      const travel=reduced?1:Math.max(0,Math.min(1,(arrival-.12)/.78));
      const pathTiles=route.length?route:previous;
      if(pathTiles.length){
        c.save();c.beginPath();
        for(const i of pathTiles)c.lineTo(x(i),y(i));
        c.lineWidth=14;c.strokeStyle='#0d2d44';c.stroke();
        c.lineWidth=10;c.strokeStyle=route.length?'#147283':'#b42454';c.stroke();
        c.lineWidth=5;c.setLineDash([3,10]);c.lineDashOffset=-time*16;
        c.strokeStyle=route.length?'#99ffea':'#ffc6c2';c.stroke();c.restore();
      }
      for(let i=0;i<25;i++){
        const tile=board.tiles[i];
        c.save();c.translate(x(i),y(i));
        if(tile==='B'&&!(rescue&&travel===1)){
          tome(c);shine(c,16,-19,6+Math.cos(3*time)*2,'#fffba7');
        }else if(tile==='O'&&!rescue){
          oval(c,0,15,23,8,'#22113b');
          kin(c,4,0,24,47,time);
        }else if(tile==='#')stack(c);
        else if(tile==='S'){
          if(!reduced && sealed===i && reveal>0){
            oval(c,0,0,24,24,'#fff2c362');
            for(const k of [-1,1])shine(c,18*k,15*k,7,'#ffffb3');
            const size=1+.2*Math.sin(reveal/.44*Math.PI);
            c.scale(size,size);
          }
          lock(c);
        }else if(tile==='G'){
          if(!reduced&&reveal>0&&hatched.includes(i)){
            const size=1-Math.max(0,reveal-.18)*2;
            c.scale(size,size);
          }
          gremlin(c,time*5+i);
          if(!route.length&&previous.includes(i)){
            oval(c,0,0,19,19,'#ab144fd4',3);
            path(c,'M-9 -9L9 9M9 -9L-9 9','',6,'#ffecac');
          }
        }else if(!splash && red.includes(i))danger(c,red[cursor]===i,time*4);
        c.restore();
      }
      if(rescue){
        const d=travel*(route.length-1),a=route[Math.floor(d)],b=route[Math.ceil(d)],f=d%1;
        const px=x(a)+(x(b)-x(a))*f,py=y(a)+(y(b)-y(a))*f;
        c.save();c.translate(px,py);
        oval(c,0,17,21,7,'#110f3677');
        kin(c,4,0,24-7*Math.sin(Math.PI*f),47,time);
        if(travel===1){
          for(const k of [-1,1])shine(c,k*25,-16,8,'#fff2a2');
          c.translate(19,13);c.scale(.63,.63);tome(c);
        }
        c.restore();
      }
      const tot=halls[stage].waves;
      box(c,43,7,123,35,12,ink);
      label(c,'BOOK '+(stage+1)+' / 5',104,26,22,'#ffe39a',0);
      box(c,171,7,186,35,12,ink);
      if(splash)label(c,splash,264,26,23,route.length?'#6cffd5':'#ff8b9c',0,174);
      else{
        label(c,'WAVE '+(tot-board.waves+1)+'/'+tot,218,26,20,'#fff7de',0,78);
        for(let j=0;j<tot;j++){
          const px=266+20*j;
          oval(c,px,24,8,8,j<board.waves?'#ff5e84':'#5c485f');
          if(j<board.waves)label(c,'!',px,25,14,'#fff3cc',0);
        }
      }
      for(let i=0;i<2;i++){
        const bx=i?374:26;
        oval(c,bx,35,25,28,'#ffbb431f');
        box(c,bx-12,20,24,33,8,'#ff9f3f',3);
        oval(c,bx,39,7,10,'#ffef94');
        box(c,bx-13,17,26,8,4,'#803648',2);
        box(c,bx-13,50,26,7,3,ink);
      }
      c.restore();
    },
  };
  return game;
};
export default owl;
