/** Comic drawing primitives in the games' shared 400 × 360 view. */
export type C=CanvasRenderingContext2D;
export const ink='#130d2c';
type Color=string|CanvasGradient;
function finish(c:C,fill:Color,stroke:number,edge:Color) {
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=stroke;c.strokeStyle=edge;c.stroke();}
}
export function box(c:C,x:number,y:number,w:number,h:number,r:number,fill:Color,stroke=0,edge:Color=ink) {
  c.beginPath(); c.roundRect(x,y,w,h,r); finish(c,fill,stroke,edge);
}
export function oval(c:C,x:number,y:number,rx:number,ry:number,fill:Color,stroke=0,edge:Color=ink) {
  c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); finish(c,fill,stroke,edge);
}
const paths=new Map<string,Path2D>();
export function path(c:C,d:string,fill:Color,stroke=0,edge:Color=ink) {
  let p=paths.get(d);
  if(!p) {
    p=new Path2D(d);
    if(paths.size<384)paths.set(d,p);
  }
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.lineWidth=stroke;c.strokeStyle=edge;c.stroke(p);}
}
export function label(c:C,text:string,x:number,y:number,size:number,color='#fff8e7',border=3,max=390) {
  c.save();
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.font=size+'px Comic, sans-serif';
  if(border){c.strokeStyle=ink;c.lineWidth=border;c.strokeText(text,x,y,max);}
  c.fillStyle=color;c.fillText(text,x,y,max);
  c.restore();
}
export function sky(c:C,top:string,bottom:string) {
  const g=c.createLinearGradient(0,0,0,360);
  g.addColorStop(0,top);g.addColorStop(1,bottom);c.fillStyle=g;c.fillRect(0,0,400,360);
}
export function shine(c:C,x:number,y:number,r:number,color:Color) {
  c.save();c.translate(x,y);c.scale(r,r);
  path(c,'M0 -1 Q.1 -.1 .8 0 Q.1 .1 0 1 Q-.1 .1 -.8 0 Q-.1 -.1 0 -1',color);
  c.restore();
}
