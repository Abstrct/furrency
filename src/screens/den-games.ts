import './den-games.css';
import { h } from '../core/dom';
import type { OwnedStruct, PlayerState } from '../game/empire';
import { kinName } from '../game/kin-bonds';
import { kinGames } from '../game/kin-games/catalogue';
import { gameDay, recordBook } from '../game/kin-games/records';
import { beastName } from '../lore';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';

export const gameHosts=Object.keys(kinGames).map(Number);

// The same host must still be present after a slow download and at scoring time.
export async function visitKin(owner:string,id:string,type:number,available:()=>boolean) {
  const activity=kinGames[type];
  if(!activity || !available())return;
  if(activity.load){
    const [{visit},{default:create}]=await Promise.all([import('./kin-game'),activity.load()]);
    if(available())return visit(type,id,owner,kinName(owner,id,type),available,create);
  }else{
    const {starDrop}=await import('./star-drop');
    if(available())return starDrop(owner,kinName(owner,id,type),available);
  }
}

function host(p:PlayerState,type:number) {
  let traveling:OwnedStruct|undefined;
  for(const s of p.structs.values()){
    if(s.typeId!==type || s.destroyed || !s.type)continue;
    if(s.built)return s;
    traveling=s;
  }
  return traveling;
}

export function packGames(owner:string,read:()=>PlayerState|null,review:(type:number)=>void,select:(id:string)=>void) {
  const ready=h('strong');
  const note=h('p',{role:'status'});
  const list=h('div',{class:'dg-list'});
  const sheet=h('dialog',{class:'dg-sheet','aria-label':'Kin Games'},
    h('header',null,glyph('arcade',27),h('h2',null,'KIN GAMES'),ready,
      h('button',{type:'button',class:'x','aria-label':'Close games',onclick:close},glyph('close',22))),
    note,list,h('footer',null,'Daily scores on this device · No Pulse to play'));
  let game:Awaited<ReturnType<typeof visitKin>>;
  let playing:OwnedStruct|undefined;
  let last='';
  function current() {
    const s=playing && read()?.structs.get(playing.id);
    return !!(sheet.open && s?.built && !s.destroyed && s.typeId===playing?.typeId);
  }
  function close() {
    playing=undefined;
    game?.close();
    sheet.close();
    sheet.remove();
    window.removeEventListener('storage',storage);
  }
  async function choose(type:number) {
    const p=read();
    if(!p || !sheet.open || playing)return;
    const kin=host(p,type);
    if(!kin){close();review(type);return;}
    if(!kin.built){close();select(kin.id);return;}
    playing=kin;
    note.textContent='Opening '+kinGames[type]!.title+'…';
    try{
      game=await visitKin(owner,kin.id,type,current);
      if(game){
        game.sheet.addEventListener('close',()=>{
          game=undefined;
          playing=undefined;
          last='';
          update();
        },{once:true});
      }else close();
    }catch{
      playing=undefined;
      note.textContent='Couldn’t open '+kinGames[type]!.title+'. Try again when connected.';
    }
  }
  // Preserve the position of every button as Calls finish, even under a finger.
  const tiles=gameHosts.map(type=>{
    const activity=kinGames[type]!;
    const name=h('small');
    const score=h('span',{class:'dg-score'});
    const action=h('b');
    const button=h('button',{type:'button','data-game':type,style:{'--tint':activity.color},
      onclick:()=>void choose(type),'aria-haspopup':'dialog'},
      h('span',{class:'dg-art'},kinIcon(type,100,{still:true,seedFrom:'game'+type})),
      h('span',{class:'dg-info'},name,h('strong',null,activity.title),score),action);
    list.append(button);
    const records=activity.load?recordBook('kin-game.'+type):recordBook('star-drop',600);
    return {button,name,score,action,records};
  });
  function update() {
    if(!sheet.open)return;
    const p=read();
    if(!p || playing && !current())return close();
    if(playing)return;
    const day=gameDay();
    const hosts=gameHosts.map(type=>host(p,type));
    const names=hosts.map((s,i)=>s?.built?kinName(owner,s.id,s.typeId):beastName(gameHosts[i]));
    const key=JSON.stringify([day,names,hosts.map(s=>s && [s.id,s.built])]);
    if(last===key)return;
    last=key;
    const n=hosts.filter(s=>s?.built).length;
    ready.textContent=n+'/'+tiles.length+' READY';
    note.textContent=n===tiles.length?'The whole pack is here! Who’s up first?':'Each Kin brings a game when they arrive. Sleepy Kin can play too.';
    tiles.forEach(({button,name,action,score,records},i)=>{
      const kin=hosts[i];
      name.textContent=names[i];
      button.dataset.state=kin?.built?'ready':kin?'traveling':'missing';
      action.textContent=kin?.built?'PLAY':kin?'VIEW':'REVIEW';
      if(!kin?.built){score.textContent=kin?'On the way':'Call to unlock';return;}
      const {attempts,today,best}=records.read(owner,day);
      score.textContent=attempts?'Today '+today+' · Best '+best:best?'Best '+best+' · New day':'First run today';
    });
  }
  function storage(e:StorageEvent) {
    if(!e.key || e.key.endsWith('.v1.'+owner)){last='';update();}
  }
  window.addEventListener('storage',storage);
  sheet.addEventListener('cancel',e=>{e.preventDefault();close();});
  document.body.append(sheet);
  sheet.showModal();
  update();
  return {update,close};
}
