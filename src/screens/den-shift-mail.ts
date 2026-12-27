/** An entirely local diversion while the Dig & Forge crew work. */
import { h, svg } from '../core/dom';
import { letters, trace } from '../game/shift-adventure';
import type { MailStatus } from '../game/shift-live';
import { beastName } from '../lore';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';

const curves:Record<number,string> = {
  3:'M32 -2Q32 32 66 32',6:'M66 32Q32 32 32 66',12:'M32 66Q32 32 -2 32',
  9:'M-2 32Q32 32 32 -2',5:'M32 -2V66',10:'M-2 32H66',
};
const directions:Record<number,string> = {
  3:'up and right',6:'right and down',12:'down and left',9:'left and up',5:'up and down',10:'left and right',
};

function tile(mask:number) {
  const path=curves[mask];
  return svg('<svg viewBox="0 0 64 64" aria-hidden="true" fill="none">'+
    '<path d="'+path+'" stroke="#110d25" stroke-width="32" stroke-dasharray="5 6"/>'+
    '<path d="'+path+'" stroke="#110d25" stroke-width="24"/>'+
    '<path d="'+path+'" stroke="currentColor" stroke-width="18"/>'+
    '<path d="'+path+'" stroke="#2a2848" stroke-width="9"/>'+
    '<path d="'+path+'" stroke="currentColor" stroke-width="4" stroke-dasharray="3 8"/></svg>');
}

type Controls = {
  turn:(index?:number)=>void;
  punch:()=>void;
  read:(post:number|null)=>void;
  work:()=>void;
};

export function mailPage(status:MailStatus, opened:number|null, temporary:boolean, controls:Controls) {
  const {route,shelf,delivered,step,stamped} = status;
  const {turn,punch,read,work}=controls;
  const {lit}=trace(route,shelf.track);
  const post=opened??route.post;
  const letter=letters[post];
  const readBack=opened!==null;
  const badge=(on:boolean,word:string)=>h('span',{class:on?'on':''},
    glyph(on?'done':'wait',17),word);
  const userDate = (day:number) => new Date(day*86400000).toLocaleDateString('en-US',
    {month:'short',day:'numeric',timeZone:'UTC'});
  return [
    h('div',{class:'dm-heading'},
      h('h3',null,letter.title),h('small',null,beastName(letter.kin))),
    h('p',{class:'dm-letter',role:'status'},readBack || delivered ? letter.answer : letter.ask),
    !readBack && h('div',{class:'dm-stamps'},badge(step,'Dig or Forge today'),badge(delivered,'Deliver the parcel')),
    readBack || delivered ? h('section',{class:'dm-end'},
      h('strong',null, glyph(readBack || stamped ? 'ribbon' : 'letter',22),readBack ? 'Stamped '+userDate(shelf.tickets[post]) :
        stamped ? 'TICKET STAMPED!' : 'DELIVERED!'),
      readBack ? h('button',{type:'button',class:'ds-cta',onclick:()=>read(null)},glyph('back',17),'TODAY’S MAIL') :
        stamped ? h('p',null,'Next parcel at the daily reset.') :
        step ? h('button',{type:'button',class:'ds-cta dm-punch',onclick:punch},'PUNCH MY TICKET',glyph('ribbon',18)) :
        h('div',null,h('p',null,'One confirmed dig or forge step today earns the last stamp.'),
          h('button',{type:'button',class:'ds-cta',onclick:work},'SEE THE CREW',glyph('go',16)))) :
      h('div',{class:'dm-play'},
        h('p',null,'Tap a tile to turn it. Connect the parcel to the flag.'),
        h('div',{class:'dm-rails',role:'group','aria-label':'Tracks • four columns, three rows'},
          h('span',{class:'dm-in',style:{gridRow:String(Math.floor(route.path[0]/4)+1)}},glyph('letter',24)),
          ...shelf.track.map((mask,i)=>{
            const row=Math.floor(i/4)+1,col=i%4+1, on=lit.includes(i);
            const station=i===route.path[0]?', parcel on left':i===route.path.at(-1)?', flag on right':'';
            return h('button',{type:'button',class:'dm-tile'+(on?' on':''),'data-key':'rail-'+i,
              'aria-label':'Turn row '+row+' column '+col+station+' • '+directions[mask]+(on?' • connected':''),
              style:{gridColumn:String(col+1),gridRow:String(row)},onclick:()=>turn(i)},tile(mask));
          }),
          h('span',{class:'dm-out',style:{gridRow:String(Math.floor(route.path.at(-1)!/4)+1)}},glyph('clan',24))),
        h('div',{class:'dm-tools'},h('strong',{'aria-live':'polite'},lit.length+(lit.length===1?' tile linked':' tiles linked')),
          h('button',{type:'button',class:'dm-help',onclick:()=>turn()},glyph('star',16),'Fix one tile'))),
    h('section',{class:'dm-book'},
      h('h4',null,'My tickets',h('span',null,shelf.tickets.filter(Boolean).length+' / '+letters.length)),
      h('div',{class:'dm-slots'},...letters.map((l,i)=>{
        const date=shelf.tickets[i];
        return h('button',{type:'button',disabled:!date,'aria-pressed':String(opened===i),
          'aria-label':date?'Read '+l.title+', '+userDate(date):'Locked • '+beastName(l.kin),
          onclick:()=>read(i)},date ? kinIcon(l.kin,48,{still:true}) : glyph('letter',19));
      })),
      h('p',null,temporary ? 'Keepsakes in this tab only.' : 'Two stamps earn a ticket on this device.')),
  ];
}

export function goldPage(name:string, temporary:boolean, comic:number|undefined, back:()=>void) {
  return h('section',{class:'dm-gold'},
    h('b',null,glyph('alpha',23),'ALPHA DAY',glyph('star',22)),
    h('h3',null,name),h('strong',null,'MY FIRST RECORDED FORGE'),
    h('p',null,'“One day for each spark. One spark for each shift. And now, by union decree… cake.”'),
    h('small',null,'— FORGE BADGER'),
    comic ? h('a',{class:'ds-cta',href:'#/book/forge-'+comic},glyph('book',19),'READ MY COMIC') : null,
    h('button',{type:'button',class:'dm-help',onclick:back},glyph('back',16),'Back to the crew'),
    h('p',{class:'dm-local'},temporary ? 'Souvenir in this tab only.' : 'Souvenir saved on this device.'));
}
