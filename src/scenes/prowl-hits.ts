/* A frozen sight line for a confirmed volley. Live HP and selection update
 * immediately. A defeated or departing fighter leaves only a drawing here,
 * never a hit target. Coordinates track the arena when the dock changes. */
import { contact, type Strike, type volley } from '../game/volley';
import { caption, impact, knockout, shoot, type Spot } from '../art/pounce';
import { drawKin } from '../art/totem';
import { drawGlyph } from '../ui/glyphs';
import type { ClashView } from './prowl';

type Pen=CanvasRenderingContext2D;
type Drawing=ReturnType<typeof volley>;
type Area={ w:number; top:number; height:number };
type Start=Spot & { id:string; type:number; king:boolean; enemy:boolean };
type Line={cue:Strike; start:number; a?:Start; b:Start};
type Exit={at:number; actor:Start; saved:boolean};
const captionOf=(s:Strike)=>{
  const amount=s.damage?' −'+s.damage:'';
  switch(s.kind){
    case 'guard':return 'BLOCK!'+amount;
    case 'miss':return s.evasion && s.evasion!=='NONE'?s.evasion+'!':'MISS!';
    case 'counter':return 'BACK!'+amount;
    case 'burst':return 'BURST!'+amount;
    case 'recoil':return 'RECOIL'+amount;
    case 'spire':return 'THORNS'+amount;
    case 'hit':return (s.damage>=2?'WHAM!':s.damage?'POW!':'NO DAMAGE')+amount;
  }
};

export class VolleyArt {
  private lines:Line[]=[];
  private exits:Exit[]=[];
  private cueStart=0;
  private finishAt=0;
  private motions=new Map<string,{dx:number;dy:number;tilt:number}>();
  clear() {
    this.lines=[];this.exits=[];this.finishAt=0;this.motions.clear();
  }
  finishing(now:number) { return this.finishAt>now && now-this.cueStart<1700; }

  tell(v:ClashView,report:Drawing,area:Area,head:(id:string)=>Spot|null) {
    const now=performance.now();
    this.cueStart=now;
    const seen=new Map<string,Start>();
    for(const pack of [v.ours,v.theirs]){
      for(const f of pack){
        const p=head(f.id);
        if(!p) continue;
        seen.set(f.id,{x:p.x/area.w,y:(p.y-area.top)/area.height,
          s:p.s/Math.min(area.w,area.height),id:f.id,king:f.king,type:f.type,enemy:pack===v.theirs});
      }
    }
    for(const cue of report.strikes){
      const a=cue.from?seen.get(cue.from):undefined,b=seen.get(cue.to);
      if(b)this.lines.push({cue,a,b,start:now+cue.at});
    }
    for(const f of report.falls){
      const actor=seen.get(f.id);
      if(!actor || this.exits.some(e=>e.actor.id===f.id))continue;
      this.exits.push({at:now+f.at,actor,saved:v.defending&&actor.enemy});
      this.finishAt=Math.max(this.finishAt,now+f.at+710);
    }
  }
  begin(now:number,still:boolean) {
    this.motions.clear();
    if(this.exits.length)this.exits=this.exits.filter(f=>now<f.at+1180);
    if(!this.lines.length)return;
    this.lines=this.lines.filter(f=>now<f.start+contact+850);
    if(still)return;
    for(const {start,a,b,cue} of this.lines){
      const t=(now-start)/contact;
      if(t<0 || t>2.1)continue;
      if(t<1 && a && a.id!==b.id) {
        const k=Math.sin(t*Math.PI);
        const dir=a.enemy?-1:1;
        this.motions.set(a.id,{dx:dir*k*.26,dy:-k*.13,tilt:dir*k*.14});
      }
      if(t>=.8) {
        const k=Math.sin((t-.8)*Math.PI/1.3),dir=b.enemy?1:-1;
        this.motions.set(b.id,cue.kind==='miss' ?
          {dx:dir*k*.13,dy:-k*.38,tilt:-dir*k*.15}:
          {dx:dir*k*.14,dy:0,tilt:dir*k*.19});
      }
    }
  }
  pose(c:Pen,id:string,p:Spot) {
    const m=this.motions.get(id);
    if(!m)return;
    c.translate(p.x+m.dx*p.s,p.y+m.dy*p.s);c.rotate(m.tilt);c.translate(-p.x,-p.y);
  }

  finishLines(c:Pen,now:number,{w,top,height}:Area) {
    const exit=this.exits.find(e=>now>=e.at-120&&now<e.at+515);
    if(!exit)return;
    const {x,y,s}=exit.actor;
    c.save();c.translate(0,top);c.beginPath();c.rect(0,0,w,height);c.clip();
    knockout(c,w,height,{x:x*w,y:y*height,s:s*Math.min(w,height)},(now-exit.at+120)/635);
    c.restore();
  }

  draw(c:Pen,now:number,area:Area,still:boolean,head:(id:string)=>Spot|null) {
    if(!this.lines.length && !this.exits.length)return;
    const {top,w,height}=area;
    const age=(beat:number)=>now-beat;
    const site=(a:Start):Spot=>head(a.id) || {x:a.x*w,y:top+a.y*height,s:a.s*Math.min(w,height)};
    const labels:{at:Spot;text:string;color:string;ko:boolean;age:number}[]=[];
    c.save();c.beginPath();c.rect(0,top,w,height);c.clip();
    for(const {actor,at,saved} of this.exits) {
      const p=site(actor);
      const k=Math.max(0,age(at)/620),d=actor.enemy?1:-1;
      if(!still && k<1 && !head(actor.id)){
        c.save();c.translate(p.x+d*k*p.s*.7,p.y+(k*k*1.45-k*.26)*p.s);
        c.rotate(d*k*1.83);c.globalAlpha*=1-k;
        drawKin(c,actor.type,0,.66*p.s,p.s,{t:0,still:true,enemy:actor.enemy,seed:10,crown:actor.king&&k===0});
        c.restore();
        if(k>0 && actor.king){
          c.save();c.globalAlpha*=1-k*k;c.translate(p.x-d*k*p.s*.7,p.y-p.s*(.67+k*.5));
          c.rotate(-k*d*2);drawGlyph(c,'king',0,0,p.s*.65,'#ffde46',3.6);c.restore();
        }
      }
      if(k>0 && (still||k>.24)){
        labels.push({at:p,age:age(at)-150,ko:true,color:actor.enemy?'#ffe132':'#ffb8be',
          text:actor.king ? actor.enemy?saved?'SAVED!':'KING DOWN!':'YOUR KING FELL':'K.O.!'});
      }
    }
    for(const {cue,a,b,start} of this.lines) {
      const k=age(start);
      if(k<0) continue;
      const to=site(b);
      if(!still && k<contact && a && a.id!==b.id)
        shoot(c,site(a),to,cue.type || a.type,k/contact,cue.kind==='miss');
      if(k<contact)continue;
      const elapsed=k-contact;
      const fell=this.exits.some(f=>f.actor.id===b.id && f.at===start+contact);
      if(!still && cue.kind!=='miss' && elapsed<390)
        impact(c,to,cue.type || a?.type || 0,elapsed/390,cue.kind==='guard',fell);
      labels.push({at:to,text:captionOf(cue),color:cue.kind==='miss'?'#eee0ff':
        cue.kind==='guard'?'#8ceaff':b.enemy?'#ffe132':'#ffcbde',ko:false,age:elapsed});
    }
    // Keep volleys legible on a phone. Earlier blows remain in the log.
    const rows=[0,0];
    for(const l of labels.sort((a,b)=>Number(b.ko)-Number(a.ko)||a.age-b.age)){
      const side=l.at.x<w*.5?0:1;
      if(rows[side]>=2 || height<32) continue;
      const scale=Math.max(15,Math.min(l.ko?52:39,w*.069,height*.148));
      const y=Math.max(top+scale*.9,Math.min(top+height-scale*2.15,l.at.y-l.at.s*.51))+
        rows[side]++*scale*1.13;
      c.globalAlpha=still?1:Math.min(1,Math.max(0,(840-l.age)/160));
      caption(c,l.text,l.at.x,y,scale,w,l.color,still);
    }
    c.restore();
  }
}
