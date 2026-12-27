import type { Ctx, Screen } from './types';
import { h, keepFocus } from '../core/dom';
import { glyph, type GlyphName } from '../ui/glyphs';
import { hearth, type Cast } from '../art/hearth';
import { empire } from '../game/empire';
import { wallet } from '../wallet/wallet';
import { roster } from '../net/roster';
import { live } from '../chain/live';
import { rivalNames } from '../game/rival-names';
import { beastName, fmtAlpha, shards, worldLabel } from '../lore';
import { readBook } from '../game/book';
import { dailyLead } from '../game/shift-live';
import { encounters, tally, type Encounter, type Result } from '../game/encounters';
import { lights, lightStar, readLetter, openMail, type Friend } from '../game/homecoming';
import { readBond, kinName, friendLine, quirkOf, pins } from '../game/kin-bonds';
import { kinIcon } from '../ui/portrait';
import './homecoming.css';

const endings:Record<Result,string> = {
  won:'You won the raid', defeat:'Your pack fell', retreat:'You pulled back',
  stolen:'They raided you', held:'Your Den held', withdrew:'They pulled back',
};
// Echo the same little habits the player discovered on the Friend Card.
const letters: Record<ReturnType<typeof quirkOf>[0], [string,string]> = {
  STARGAZER:['Quick, look up! That little one only winks when you’re here.','I counted every star again. You were right. One winked.'],
  COLLECTOR:['I found two matching pebbles. You get the smooth one.','I still carry the smooth pebble you found for me.'],
  'SWEET TOOTH':['I saved you some cake. Mind the pawprint.','There’s an extra slice of cake at your end of the table.'],
  DAYDREAMER:['See that cloud? I think it missed you too.','That big fluffy cloud looks just like you.'],
  TINKERER:['I fixed the kettle. It whistles your name now.','We still wear the silly hat you made from a cup.'],
  GARDENER:['Come see what sprouted while you were out!','Your roses made it all the way up to the lanterns.'],
};

const link=(href:string, icon:GlyphName, label:string)=>h('a',{href,class:'hc-action'},glyph(icon,20),label);
const label=(s:string)=>h('small',{},s);
const title=(s:string)=>h('h2',{},s);
const para=(s:string)=>h('p',{},s);
const haul=(m:Encounter)=>m.shards?' · '+(m.kind==='won'?'+':'−')+shards(m.shards):'';
const sign=(n:number|bigint)=>n>0?'+':'−';

export function homecoming(ctx:Ctx):Screen{
  const el=h('section',{class:'screen scrolls homecoming'});
  const canvas=h('canvas',{'aria-hidden':'true'});
  const scene=h('div',{class:'hc-scene'},canvas,h('i'),h('i'),h('i'));
  const nav=h('nav',{'aria-label':'Homecoming'});
  const words=h('div',{class:'hc-words','aria-live':'polite'});
  const page=h('article',{class:'hc-page'});
  const spread=h('div',{class:'hc-spread'},h('div',{class:'hc-picture'},scene,words),page);
  el.append(h('div',{class:'hc-wrap'},nav,spread));
  let cast:Cast|undefined, painted='', stamp='', last='', speaker='', chosen='', star='';
  let opened=0;
  let gone=false;
  const names=rivalNames(()=>{if(!gone)render();});
  const rivalName=(id:string)=>names.known(id) || 'Chief #'+id.slice(2);
  const rival=ctx.param?.startsWith('1-')?ctx.param:'';
  let tab=rival || ctx.param==='rivals'?'rivals':ctx.param==='stars'?'stars':'fire';
  function draw() {
    if(!cast)return;
    const {clientWidth:w,clientHeight:h}=scene;
    if(!w || !h)return;
    const d=Math.min(window.devicePixelRatio || 1,2);
    const key=JSON.stringify([w,h,d,cast]);
    if(key===painted)return;
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    const c=canvas.getContext('2d');
    if(c){c.scale(d,d);hearth(c,w,h,cast);painted=key;}
  }
  const resize=new ResizeObserver(draw);
  function render(){
    const me=empire.commander;
    const p=wallet.unlocked && me && me.playerId===wallet.active?.playerId?me:null;
    const id=p?.playerId || '';
    if(id!==last) {
      last=id;speaker=star=chosen='';opened=0;
    }
    const mail=id?readLetter(id):null;
    if(mail && tab==='fire' && !document.hidden && mail.at!==opened){
      openMail(id,mail.at);opened=mail.at;
    }
    const fallen=id?lights(id):[];
    const lit=fallen.filter(f=>f.lit).length;
    const pack:Friend[]=p?[...p.structs.values()].filter(k=>k.built && !k.destroyed && k.typeId<=15)
      .map(k=>({id:k.id,type:k.typeId})):[];
    const name=(k:Friend)=>kinName(id,k.id,k.type);
    const rows=id?encounters(id):[];
    const rivals=Array.from(new Set(rows.map(r=>r.rival)));
    const foe=rivals.find(r=>r===(chosen || rival)) || rivals[0];
    const matches=rows.filter(r=>r.rival===foe);
    const comic=id?readBook(id).find(b=>b.kind==='raid' && matches.some(m=>m.kind==='won' && m.height===b.height)):null;
    const lead=p?dailyLead(p):null;
    const pal=pack.find(k=>k.id===speaker) || pack.find(k=>readBond(id,k.id).nickname) || pack[0];
    const memory=fallen.find(k=>k.id===star) || fallen.find(k=>!k.lit) || fallen[0];
    const night=tab==='stars', duel=tab==='rivals';
    if(foe && duel)names.resolve(foe);
    else if(tab==='fire' && rows[0] && (!mail || rows[0].height>mail.height))names.resolve(rows[0].rival);
    const main=night && memory?memory:pal;
    const bond=main?readBond(id,main.id):null;
    const next=pack[(pack.indexOf(pal)+1)%pack.length];
    const companion=night && memory?pal:next;
    const key=JSON.stringify([tab,id,pack,p?.name,p?.ore,main,bond,lead,fallen,rows,rivals.map(rivalName),foe,mail,comic,wallet.unlocked]);
    if(key===stamp)return;
    stamp=key;
    cast={type:main?.type || 1,friend:duel?1:companion && companion!==main?companion.type:undefined,night,rival:duel,
      stars:lit,pin:bond?.pin || 0};
    const cycle=()=>{
      if(night && memory)star=fallen[(fallen.indexOf(memory)+1)%fallen.length].id;
      else if(next)speaker=next.id;
      render();
    };
    const select=(t:string,icon:GlyphName,s:string)=>h('button',{'data-key':t,'aria-pressed':String(tab===t),onclick:()=>{
      tab=t; render();el.scrollTop=0;
    }},glyph(icon,18),s);
    keepFocus(el,()=>{
      nav.replaceChildren(h('a',{href:'#/den'},glyph('back',18),'DEN'),select('fire','letter','MAIL'),
        select('rivals','prowl','RIVALS'),select('stars','star','STARS'));
      const stars=night && memory;
      const line=stars ? letters[quirkOf(memory.id)[0]][1] :
        !main || !bond ? 'The kettle’s on. Pull up a stump.' :
        duel ? 'Noses down. Let’s pick up their trail.' :
        mail ? letters[quirkOf(main.id)[0]][0] :
        friendLine(main.id,main.type,'greet',bond.pet+bond.play);
      words.replaceChildren(h('div',{},label(stars?'Remembering '+name(memory):main?name(main):'The lookout'),
        para('“'+line+'”')));
      if((stars?fallen.length:pack.length)>1)words.append(h('button',{'data-key':'next',onclick:cycle,
        'aria-label':stars?'Next memory':'Next Kin'},stars?'NEXT':'SWAP',glyph('go',17)));
      page.replaceChildren();
      const add=(...parts:HTMLElement[])=>page.append(...parts);
      if(!p){
        add(label('THE LOOKOUT'),title('A seat by the fire'),para('Bring your Paw to read mail, remember old rivals and light stars for your Kin.'),
          h('button',{class:'hc-action',onclick:()=>ctx.pact()},glyph('paw',20),wallet.active?'OPEN PAW':'NEW PAW'),link('#/practice','pounce','PRACTICE'));
      } else if(duel){
        if(!foe)add(label('RIVALS'),title('No tracks yet'),para('Meet another Chief on a raid. Wins, losses and retreats you witness here will leave a trail.'),link('#/hunt','hunt','SCOUT A DEN'));
        else {
          const {wins,losses,gained,taken}=tally(matches);
          add(label('RIVAL · '+matches.length+' '+(matches.length===1?'MEETING':'MEETINGS')),title(rivalName(foe)),
            h('div',{class:'hc-score'},h('b',{},wins+' W · '+losses+' L'),h('b',{},'+'+gained+' / −'+taken+' shards')),
            link('#/hunt/'+foe,'hunt','SCOUT AGAIN'));
          if(comic)add(link('#/book/raid-'+comic.height,'book','READ COMIC'));
          if(rivals.length>1)add(h('div',{class:'hc-roster'},rivals.map(r=>h('button',{'data-key':r,
            'aria-pressed':String(foe===r),onclick:()=>{chosen=r;render();}},rivalName(r)))));
          add(h('ol',{},matches.map(m=>h('li',{},h('span',{},endings[m.kind],haul(m)),label('#'+m.height)))));
        }
      } else if(night){
        if(!memory)add(label('THE NIGHT WATCH'),title('Under one sky'),para('If a Kin falls in a battle witnessed here, you can light a lantern for them. Each name has its own star.'),link('#/den','kin','VISIT YOUR KIN'));
        else {
          add(label(lit+' LIT · '+fallen.length+' REMEMBERED'),title(name(memory)),
            para(beastName(memory.type)+' · Fell on beat '+memory.height.toLocaleString()),
            para(bond && bond.play>0?'You played together '+(bond.play===1?'once.':bond.play+' times.'):'We keep their mug beside the kettle.'));
          if(bond?.deed)add(para('“I still remember '+bond.deed+'.”'));
          if(bond?.pin)add(label(pins[bond.pin].label+' pin · '+quirkOf(memory.id)[0]));
          if(memory.lit)add(h('b',{class:'hc-lit',role:'status',tabindex:'-1'},glyph('star',24),'Their light stays with us.'));
          else add(h('button',{class:'hc-action','data-key':'light',onclick:()=>{
            if(!wallet.unlocked || wallet.active?.playerId!==id || !lightStar(id,memory.id))return;
            star=memory.id;render();
            page.querySelector<HTMLElement>('.hc-lit')?.focus({preventScroll:true});
            if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
              const spark=glyph('star',44);spark.classList.add('hc-spark');
              spark.style.left=Math.min(94,(lit+.5)*100/9)+'%';
              scene.append(spark);
              spark.addEventListener('animationend',()=>spark.remove(),{once:true});
            }
          }},glyph('star',20),'LIGHT A STAR'));
        }
      } else {
        const chief=p.name && p.name!==id?worldLabel(p.name):'Chief';
        add(label(mail?'LAST HOMECOMING · '+new Date(mail.at).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'A LETTER FROM YOUR DEN'),
          title((mail?'Welcome back, ':'Hey, ')+chief+'!'));
        if(mail){
          const min=Math.floor((mail.at-mail.from)/60000);
          const away=min>=60?Math.floor(min/60)+'h '+min%60+'m':min?min+' min':'under a minute';
          const a=BigInt(mail.alpha || 0);
          const changes=[mail.ore?sign(mail.ore)+shards(Math.abs(mail.ore)):'',a?sign(a)+fmtAlpha(a>0?a:-a)+' Alpha':''].filter(Boolean);
          add(para('While you were out · '+away));
          if(changes.length)add(h('div',{class:'hc-score'},changes.map(s=>h('b',{},s))));
          for(const [group,text] of [[mail.arrived,'Joined the pack'],[mail.missing,'No longer here']] as const) {
            if(group.length)add(label(text),h('div',{class:'hc-list'},group.map(k=>h('b',{},kinIcon(k.type,30),name(k)))));
          }
          if(!changes.length && !mail.arrived.length && !mail.missing.length)add(para('Same faces, same shard pile. Someone kept the tea hot.'));
        } else if(!rows.length) add(para('I’ll leave a letter here when you return. Come find us by the lanterns.'));
        if(rows.length && (!mail || rows[0].height>mail.height)){
          const m=rows[0];
          add(label(mail?'Since you returned':'Latest encounter'),para(endings[m.kind]+' · '+rivalName(m.rival)+haul(m)));
        }
        if(fallen.some(k=>!k.lit))add(select('stars','star','REMEMBER A KIN'));
        if(lead)add(h('a',{href:lead.href,class:'hc-lead'},glyph('letter',24),
          h('div',{},label('DAILY · '+lead.done+'/'+lead.total),h('strong',{},lead.title),para(lead.detail)),glyph('go',18)));
        else add(link('#/den','paw','BACK TO THE DEN'));
      }
      add(h('footer',{},'Kept on this device · Only for this Paw'));
    });
    draw();
  }
  const off=[empire.onChange(render),wallet.onChange(render),roster.onChange(render),live.onBlock(render)];
  window.addEventListener('storage',render);
  render();
  return {el,title:'HOMECOMING',enter(){resize.observe(scene);draw();},leave(){
    gone=true;resize.disconnect();off.forEach(f=>f());window.removeEventListener('storage',render);
  }};
}
