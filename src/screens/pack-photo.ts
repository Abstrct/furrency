import { drawKinNow } from '../art/totem';
import { h } from '../core/dom';
import { glyph } from '../ui/glyphs';

type Guest={type:number;name:string;today:number};

// A still print, drawn only on request. No account identifiers or network data.
function pose(canvas:HTMLCanvasElement,date:string,pack:Guest[]){
  const c=canvas.getContext('2d')!;
  const night='#190f38',gold='#ffe65e',paper='#fff4d6';
  const sky=c.createLinearGradient(0,0,0,1200);
  sky.addColorStop(0,'#23154d');sky.addColorStop(.36,'#7446a1');
  sky.addColorStop(.78,'#ff777e');sky.addColorStop(1,'#ffbf63');
  c.fillStyle=sky;c.fillRect(0,0,1080,1200);
  c.textAlign='center';c.lineJoin='round';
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
    c.fillStyle=['#563178','#3a245b',night][j];
    c.beginPath();c.ellipse(540,y+90,785,142,0,0,2*Math.PI);c.fill();
    c.strokeStyle=['#de95e2','#ffa98d',gold][j];c.lineWidth=8;c.stroke();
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
}

export function packPhoto(day:number,pack:Guest[]){
  const date=new Date(day*86400000).toISOString().slice(0,10);
  const canvas=h('canvas',{width:1080,height:1200,role:'img',
    'aria-label':'Nine Stars · '+date+' · '+pack.map(s=>s.name+' '+s.today+' points').join(', ')});
  const back=h('button',{type:'button',class:'x','aria-label':'Back to Kin Games',onclick:()=>sheet.close()},glyph('close'));
  const save=h('button',{type:'button',class:'dg-next'},glyph('out',18),'SAVE PNG');
  const notice=h('small',{role:'status'},'Includes Kin names and today’s scores');
  const sheet=h('dialog',{class:'dg-print','aria-label':'Pack photo'},
    h('header',null,h('h2',null,'PACK PHOTO'),back),canvas,notice,save);
  save.addEventListener('click',()=>{
    save.disabled=true;
    canvas.toBlob(blob=>{
      if(!sheet.open)return;
      save.disabled=false;
      if(!blob){notice.textContent='Couldn’t save. Try again.';return;}
      const url=URL.createObjectURL(blob);
      h('a',{href:url,download:'Furrency-Nine-Stars-'+date+'.png'}).click();
      setTimeout(()=>URL.revokeObjectURL(url),20000);
    },'image/png');
  });
  sheet.addEventListener('close',()=>sheet.remove(),{once:true});
  pose(canvas,date,pack);
  document.body.append(sheet);
  sheet.showModal();
  return sheet;
}
