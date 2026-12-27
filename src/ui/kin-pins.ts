/* Tiny enamel keepsakes. Share the same ink, highlights and silhouette on the
 * big friend portrait, the Pack strip and the actual island. */
const art = new Map<number, HTMLCanvasElement>();

function enamel(pin:number) {
  let image=art.get(pin);
  if (image) return image;
  image=document.createElement('canvas');
  image.width=image.height=128;
  const c=image.getContext('2d')!;
  c.scale(2,2); c.translate(32,32);
  c.lineJoin=c.lineCap='round';
  const shape=(path:Path2D, fill:string, border=3, stroke='#150b31')=>{
    c.fillStyle=fill; c.strokeStyle=stroke; c.lineWidth=border;
    c.fill(path); if (border) c.stroke(path);
  };
  const curve=(d:string,fill:string,border=3)=>shape(new Path2D(d),fill,border);
  const dot=(x:number,y:number,r:number,fill='#fffbe1',w=0)=>{
    const path=new Path2D(); path.arc(x,y,r,0,Math.PI*2); shape(path,fill,w);
  };
  if (pin===1) {
    const heart='M0 26C-8 20-28 6-28-8C-28-27-10-30 0-17C11-31 28-25 28-8C28 7 7 22 0 26Z';
    curve(heart,'#c82c66',4);
    curve('M-19-15Q-10-25 0-10Q11-26 21-13Q29 0 0 19Q-29-2-19-15Z','#ff6987',0);
    dot(-13,-11,4); dot(-19,-5,2);
  } else if (pin===2) {
    const flower=new Path2D();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const x=(r:number,d=0)=>r*Math.cos(a+d), y=(r:number,d=0)=>r*Math.sin(a+d);
      if (!i) flower.moveTo(x(16,-.393),y(16,-.393));
      flower.bezierCurveTo(x(34,-.42),y(34,-.42),x(34,.42),y(34,.42),x(16,.393),y(16,.393));
    }
    flower.closePath(); shape(flower,'#fff7dd',3.5);
    dot(0,0,13,'#ffb322',3); dot(-4,-4,4);
    dot(4,5,2,'#ed7727');dot(7,1,1.7,'#ed7727');
  } else if (pin===3) {
    curve('M3-27C-13-5 4 13 27 4C18 36-23 35-27 2Q-29-24 3-27Z','#ab8cff',3.5);
    curve('M-7-19Q-25 2-8 21Q-21 16-21-1Q-20-15-7-19','#eadcff',0);
    curve('M14-29L19-19L29-15L19-10L14 0L10-10L0-15L10-19Z','#ffdd3d',2.6);
    dot(14,-17,2);
  } else if (pin===4) {
    curve('M-13-6L-30 26L2 15L-13 26L20 16L7-6Z','#51ebff',3);
    curve('M-18 16L-8-4L4 8Z','#ef5088',0);
    curve('M7-29L14-15L29-13L19-2L21 14L7 7L-7 14L-4-2L-15-13L0-15Z','#ffda38',3.6);
    curve('M7-22L12-11L21-10L10-7L-4-8L3-11Z','#fff6a6',0);
    dot(8,-4,2.1);
  } else {
    dot(0,0,22,'#f0e6ee',3);
    c.strokeStyle='#544865'; c.lineWidth=5;
    c.beginPath(); c.moveTo(-13,13);c.lineTo(13,-13);c.stroke();
  }
  art.set(pin,image);
  return image;
}
export function drawPin(c:CanvasRenderingContext2D,pin:number,x:number,y:number,size:number) {
  c.drawImage(enamel(pin),x-size/2,y-size/2,size,size);
}
export function pinIcon(pin:number) {
  const el=enamel(pin).cloneNode(false) as HTMLCanvasElement;
  el.getContext('2d')!.drawImage(enamel(pin),0,0);
  el.setAttribute('aria-hidden','true');
  el.className='kb-pin';
  el.dataset.sig='pin-'+pin;
  return el;
}
