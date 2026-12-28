import { drawKinNow } from '../art/totem';
import { stillInk } from '../art/ink';
import { h } from '../core/dom';
import { glyph } from '../ui/glyphs';
import { previewPress } from '../ui/preview-press';
import { beastName } from '../lore';

type Guest={type:number;name:string;today:number};
const skies=[
  {name:'Twilight',sky:['#23154d','#7446a1','#ff777e','#ffbf63'],steps:['#563178','#3a245b','#190f38'],trim:['#de95e2','#ffa98d','#ffe65e']},
  {name:'Aurora',sky:['#0d1547','#155887','#1bf5bd','#98ffe9'],steps:['#116078','#134461','#081e38'],trim:['#8dffee','#27edad','#9efbff']},
  {name:'Sunrise',sky:['#b12e67','#ff8865','#ffd878','#fff4c7'],steps:['#9c385b','#692758','#361538'],trim:['#ffe38b','#ff9c81','#ffebaa']},
];

// A still print, drawn only on request. No account identifiers or network data.
function pose(canvas:HTMLCanvasElement,date:string,pack:Guest[],scene:typeof skies[number]){
  // A print is read back for export. Keep the same renderer on repeat
  // saves, even in browsers that switch after a few canvas reads.
  const c=canvas.getContext('2d',{willReadFrequently:true})!;
  c.save();
  const night=scene.steps[2],gold='#ffe65e',paper='#fff4d6';
  const sky=c.createLinearGradient(0,0,0,1200);
  scene.sky.forEach((color,i)=>sky.addColorStop([0,.36,.78,1][i],color));
  c.fillStyle=sky;c.fillRect(0,0,1080,1200);
  c.textAlign='center';c.lineJoin='round';
  if(scene.name==='Aurora'){
    for(let i=0;i<3;i++){
      const light=c.createLinearGradient(0,76,0,398+i*65);
      light.addColorStop(0,'#67ffe100');
      light.addColorStop(1,['#45ffda','#7ddbff','#9a8fff'][i]);
      c.fillStyle=light;
      for(let x=0;x<1080;x+=5){
        const y=292+i*65+Math.sin(x/126+i)*74+Math.sin(x/43+i)*20;
        c.globalAlpha=.5+.24*Math.cos(x/19);
        c.fillRect(x,76,5,y-76);
      }
    }
    c.globalAlpha=1;
  }else if(scene.name==='Sunrise'){
    c.save();c.translate(540,580);
    for(let i=0;i<24;i++){
      c.rotate(Math.PI/12);
      c.fillStyle='#ffe69444';
      c.beginPath();c.moveTo(0,0);c.lineTo(790,-54);c.lineTo(790,54);c.fill();
    }
    c.fillStyle='#ffdd85';c.beginPath();c.arc(0,0,314,0,Math.PI*2);c.fill();
    c.restore();
    for(const side of [0,1080])for(const [offset,y,r] of [[0,327,94],[106,385,76],[200,412,46]]){
      c.fillStyle='#ffffe2';
      c.beginPath();c.arc(side?side-offset:offset,y,r,0,Math.PI*2);c.fill();
    }
  }
  function star(x:number,y:number,r:number,fill:string){
    c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,d=i%2?r*.37:r;
      c.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d);
    }
    c.closePath();c.fillStyle=fill;c.fill();
  }
  function label(text:string,x:number,y:number,size:number,color:string,width:number,line=0){
    c.font=size+'px Signs, Impact, sans-serif';
    if(line){
      c.strokeStyle=night;c.lineWidth=line;c.strokeText(text,x,y,width);
    }
    c.fillStyle=color;c.fillText(text,x,y,width);
  }
  // The same sky for every picture on a given day.
  for(let i=0;i<130;i++){
    const x=(i*773+date.charCodeAt(i%date.length)*37)%1080;
    const y=(i*i*23+i*613)%1080;
    star(x,y,3+i%8,i%3?'#ffdf8f99':'#c3ffff');
  }
  c.fillStyle='#ffe5904d';
  c.beginPath();c.arc(540,625,425,0,2*Math.PI);c.fill();
  c.strokeStyle='#ffe59070';c.lineWidth=5;
  c.beginPath();c.arc(540,625,443,0,2*Math.PI);c.stroke();
  c.save();c.translate(540,134);c.rotate(-.045);
  label('NINE STARS!',0,9,129,'#f7448b',910,20);
  label('NINE STARS!',0,-4,129,gold,910,14);
  c.restore();
  for(let i=-4;i<=4;i++)star(540+i*58,176+Math.abs(i)*5,22-Math.abs(i)*2,gold);

  // Space the wings along the back row. The three steps overlap at the feet.
  // Allow for wide wings, tall quills and ears above the next score.
  const rows=[[[6,146],[2,188],[4,146]],[[10,151],[9,196],[7,154]],[[15,187],[14,195],[11,187]]] as const;
  for(const [j,row] of rows.entries()){
    const y=451+j*307;
    c.fillStyle=scene.steps[j];
    c.beginPath();c.ellipse(540,y+90,785,142,0,0,2*Math.PI);c.fill();
    c.strokeStyle=scene.trim[j];c.lineWidth=8;c.stroke();
    for(const [i,[type,size]] of row.entries()){
      const guest=pack.find(s=>s.type===type)!;
      const x=540+(i-1)*343,feet=y+(i===1?-30:0);
      c.fillStyle='#0c082d77';
      c.beginPath();c.ellipse(x,feet-8,127,22,0,0,2*Math.PI);c.fill();
      drawKinNow(c,type,x,feet,size,{t:0,still:true,seed:type*13});
      label(guest.name,x,feet+25,41,paper,318,11);
      label(guest.today+' PTS',x,feet+64,32,gold,250,9);
    }
  }
  c.fillStyle=night;c.fillRect(0,1138,1080,62);
  label('FURRENCY    /    KIN GAMES    /    '+date,540,1176,34,'#94fff6',960);
  c.strokeStyle=paper;c.lineWidth=14;c.strokeRect(7,7,1066,1186);
  c.restore();
}

// Only remember presentation choices. Never copy names, scores or image
// data into preferences. Keep a session fallback if storage is blocked.
type Look={sky:string; hideNames:boolean};
const temporary=new Map<string,Look>();
function readLook(key:string):Look {
  const fallback=temporary.get(key);
  if(fallback)return fallback;
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'null');
    return {sky:saved?.sky,hideNames:saved?.hideNames===true};
  }catch{return {sky:skies[0].name,hideNames:false};}
}

export function packPhoto(owner:string,day:number,pack:Guest[]){
  const date=new Date(day*86400000).toISOString().slice(0,10);
  const canvas=h('canvas',{width:1080,height:1200,role:'img'});
  const key='furrency.pack-photo.v1.'+owner;
  const look=readLook(key);
  let frame=Math.max(0,skies.findIndex(s=>s.name===look.sky)),showNames=!look.hideNames,version=0;
  function customize(){
    const chosen={sky:skies[frame].name,hideNames:!showNames};
    try{localStorage.setItem(key,JSON.stringify(chosen));temporary.delete(key);}
    catch{temporary.set(key,chosen);}
    paint();
  }
  // A different tab can tighten privacy but never reveal names here.
  function storage(e:StorageEvent){
    if(e.key!==key)return;
    temporary.delete(key);
    if(showNames && readLook(key).hideNames){showNames=false;paint();}
  }
  const back=h('button',{type:'button',class:'x','aria-label':'Back to Kin Games',onclick:()=>sheet.close()},glyph('close'));
  const save=h('button',{type:'button',class:'dg-next'},glyph('out',18),'SAVE PNG');
  const notice=h('small',{role:'status'});
  const title=h('strong',{'aria-live':'polite'});
  const step=(by:number)=>{frame=(frame+by+skies.length)%skies.length;customize();};
  const choose=h('div',{class:'dg-sky',role:'group','aria-label':'Photo backdrop'},
    h('button',{type:'button','aria-label':'Previous backdrop',onclick:()=>step(-1)},glyph('back',22)),title,
    h('button',{type:'button','aria-label':'Next backdrop',onclick:()=>step(1)},glyph('go',22)));
  const names=h('button',{type:'button',class:'dg-names',onclick:()=>{showNames=!showNames;customize();}});
  const tools=h('div',{class:'dg-photo-tools'},choose,notice,h('div',{class:'dg-save'},names,save));
  const sheet=h('dialog',{class:'dg-print','aria-label':'Pack photo'},
    h('header',null,h('h2',null,'PACK PHOTO'),back),canvas,tools);
  function paint(){
    version++;
    const scene=skies[frame];
    const guests=showNames?pack:pack.map(s=>({...s,name:beastName(s.type)}));
    title.textContent=scene.name;
    names.hidden=pack.every(s=>s.name===beastName(s.type));
    sheet.classList.toggle('dg-private',!showNames);
    names.textContent=showNames?'HIDE NICKNAMES':'SHOW NICKNAMES';
    notice.textContent=names.hidden || !showNames?'Species names · Today’s bests':'Nicknames included · Today’s bests';
    canvas.setAttribute('aria-label','Nine Stars · '+scene.name+' · '+date+' · '+
      guests.map(s=>s.name+' '+s.today+' points').join(', '));
    stillInk(()=>pose(canvas,date,guests,scene));
  }
  sheet.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.altKey || e.metaKey || !['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat)step(e.key==='ArrowLeft'?-1:1);
  });
  const changed=()=>{notice.textContent='Photo changed · Check it and save again';};
  previewPress(save,()=>version,preview=>{
    if(save.hasAttribute('aria-busy'))return;
    if(preview!==version)return changed();
    const mode=showNames && !names.hidden?'Nicknames':'Species';
    save.setAttribute('aria-busy','true');
    notice.textContent='Preparing PNG…';
    canvas.toBlob(blob=>{
      save.removeAttribute('aria-busy');
      if(!sheet.open)return;
      if(preview!==version)return changed();
      if(!blob){notice.textContent='Couldn’t save. Try again.';return;}
      const url=URL.createObjectURL(blob);
      h('a',{href:url,download:['Furrency-Nine-Stars',date,skies[frame].name,mode].join('-')+'.png'}).click();
      notice.textContent='PNG ready · '+(mode==='Species'?'Species only':'Nicknames included');
      setTimeout(()=>URL.revokeObjectURL(url),20000);
    },'image/png');
  });
  window.addEventListener('storage',storage);
  sheet.addEventListener('close',()=>{window.removeEventListener('storage',storage);sheet.remove();},{once:true});
  document.body.append(sheet);
  sheet.showModal();
  // The canvas inherits text rendering from the mounted dialog. Give
  // the first print and each later backdrop exactly the same context.
  paint();
  return {sheet,update(guests:Guest[]){
    if(guests.some((s,i)=>s.today!==pack[i].today || s.name!==pack[i].name)){
      pack=guests;
      paint();
    }
  }};
}
