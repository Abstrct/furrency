import './den-games.css';
import { h } from '../core/dom';
import type { OwnedStruct, PlayerState } from '../game/empire';
import { kinName } from '../game/kin-bonds';
import { kinGames } from '../game/kin-games/catalogue';
import { gameDay, recordBook } from '../game/kin-games/records';
import { beastName } from '../lore';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { previewPress } from '../ui/preview-press';
import { callWait } from './den-call';

export const gameHosts=Object.keys(kinGames).map(Number);
const books=gameHosts.map(type=>kinGames[type]!.load?recordBook('kin-game.'+type):recordBook('star-drop',600));
export function dailyStars(owner:string,day:number) {
  return books.filter(book=>book.read(owner,day).attempts).length;
}
export function earnedStar(owner:string,day:number) {
  const count=dailyStars(owner,day);
  return '★ Daily star earned · '+(count===gameHosts.length?'Photo unlocked!':count+'/'+gameHosts.length+' in Games');
}
export interface GamesMenu { button:HTMLButtonElement; show:()=>void }

// The same host must still be present after a slow download and at scoring time.
export async function visitKin(owner:string,id:string,type:number,available:()=>boolean,menu?:GamesMenu) {
  const activity=kinGames[type];
  if(!activity || !available())return;
  if(activity.load){
    const [{visit},{default:create}]=await Promise.all([import('./kin-game'),activity.load()]);
    if(available())return visit(type,id,owner,kinName(owner,id,type),available,create,menu);
  }else{
    const {starDrop}=await import('./star-drop');
    if(available())return starDrop(owner,kinName(owner,id,type),available,menu);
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
  const progress=h('strong');
  const stars=gameHosts.map(()=>glyph('star',17));
  const note=h('span',{role:'status'});
  let nextType:number|undefined, destination='';
  const next=h('button',{type:'button',class:'dg-next','aria-haspopup':'dialog'});
  bindDestination(next,()=>{if(nextType)void choose(nextType,destination);});
  const photo=h('button',{type:'button',class:'dg-next dg-photo','aria-haspopup':'dialog',
    onclick:()=>void showPhoto()},'PACK PHOTO');
  const strip=h('div',{class:'dg-strip'},h('div',null,
    h('div',{class:'dg-tally'},progress,...stars),note),next,photo);
  const footer=h('footer');
  const list=h('div',{class:'dg-list'});
  const exit=h('button',{type:'button',class:'x','aria-label':'Close games',onclick:close},glyph('close',22));
  const sheet=h('dialog',{class:'dg-sheet','aria-label':'Kin Games'},
    h('header',null,glyph('arcade',27),h('h2',null,'KIN GAMES'),ready,exit),
    strip,list,footer);
  let game:Awaited<ReturnType<typeof visitKin>>;
  let picture:ReturnType<typeof import('./pack-photo').packPhoto>|undefined;
  let loadingPhoto=false;
  let resultAction:HTMLButtonElement|undefined;
  let playing:OwnedStruct|undefined;
  let last='';
  // A host can arrive, fall, or earn a star in another tab between
  // pointerdown and click. Never substitute a new game under a finger.
  function bindDestination(button:HTMLButtonElement,activate:()=>void) {
    return previewPress(button,()=>destination,advertised=>{
      update();
      if(advertised===destination && sheet.open && !button.hidden)activate();
    });
  }
  function focusShelf(fallback:HTMLButtonElement) {
    if(sheet.open && !sheet.contains(document.activeElement)){
      (!photo.hidden?photo:!next.hidden?next:fallback).focus({preventScroll:true});
    }
  }
  async function showPhoto(){
    if(loadingPhoto || picture?.sheet.open || playing || photo.hidden)return;
    loadingPhoto=true;
    photo.setAttribute('aria-busy','true');
    const day=gameDay();
    try{
      const [{packPhoto}]=await Promise.all([import('./pack-photo'),
        document.fonts.load('41px Signs').catch(()=>{}),document.fonts.load('22px AlphaSign','α').catch(()=>{})]);
      const p=read();
      if(!p || !sheet.open || playing || day!==gameDay())return;
      const pack=tiles.map(({records},i)=>{
        const type=gameHosts[i],kin=host(p,type);
        const {attempts,today}=records.read(owner,day);
        return {type,name:kin?.built?kinName(owner,kin.id,type):beastName(type),attempts,today};
      });
      if(pack.every(s=>s.attempts)){
        const print=picture=packPhoto(owner,day,pack);
        print.sheet.addEventListener('close',()=>{
          if(picture!==print)return;
          picture=undefined;
          focusShelf(exit);
        },{once:true});
      }
    }catch{
      note.textContent='Couldn’t open the photo. Try again when connected.';
    }finally{loadingPhoto=false;photo.removeAttribute('aria-busy');}
  }
  function current() {
    const s=playing && read()?.structs.get(playing.id);
    return !!(sheet.open && s?.built && !s.destroyed && s.typeId===playing?.typeId);
  }
  function close() {
    playing=undefined;
    picture?.sheet.close();
    game?.close();
    sheet.close();
    sheet.remove();
    window.removeEventListener('storage',storage);
  }
  async function choose(type:number,advertised?:string) {
    const p=read();
    if(!p || !sheet.open || playing || picture?.sheet.open)return;
    const kin=host(p,type);
    if(advertised && (!kin?.built || advertised!==gameDay()+'/'+kin.id))return;
    if(!kin){close();review(type);return;}
    if(!kin.built){close();select(kin.id);return;}
    playing=kin;
    note.textContent='Opening '+kinGames[type]!.title+'…';
    // Hold the advertised destination through the dialog close. Recheck
    // eligibility before opening another game, even on a slow connection.
    let follow:string|undefined;
    const button=h('button',{type:'button',class:'dg-follow',hidden:true});
    const disarm=bindDestination(button,()=>{
      if(!current())return;
      follow=destination;
      game?.close();
    });
    try{
      game=await visitKin(owner,kin.id,type,current,{button,show(){
        disarm();
        resultAction=button;
        button.hidden=false;
        last='';
        update();
      }});
      if(game){
        game.sheet.addEventListener('close',()=>{
          game=undefined;
          resultAction=undefined;
          playing=undefined;
          last='';
          update();
          if(!sheet.open)return;
          focusShelf(tiles[gameHosts.indexOf(type)].button);
          if(follow!==destination)return;
          if(!photo.hidden)void showPhoto();
          else if(nextType)void choose(nextType,follow);
        },{once:true});
      }else close();
    }catch{
      playing=undefined;
      note.textContent='Couldn’t open '+kinGames[type]!.title+'. Try again when connected.';
    }
  }
  // Preserve the position of every button as Calls finish, even under a finger.
  const tiles=gameHosts.map((type,i)=>{
    const activity=kinGames[type]!;
    const name=h('small');
    const score=h('span',{class:'dg-score'});
    const stamp=h('span',{class:'dg-stamp',role:'img','aria-label':'Star earned today'},glyph('star',28));
    const action=h('b');
    const button=h('button',{type:'button','data-game':type,style:{'--tint':activity.color},
      onclick:()=>void choose(type)},
      h('span',{class:'dg-art'},kinIcon(type,100,{still:true,seedFrom:'game'+type}),stamp),
      h('span',{class:'dg-info'},name,h('strong',null,activity.title),score),action);
    list.append(button);
    return {button,name,score,action,records:books[i],stamp};
  });
  function update() {
    if(!sheet.open)return;
    const p=read();
    if(!p || playing && !current())return close();
    if(playing && (!resultAction || resultAction.hidden))return;
    const day=gameDay();
    const hosts=gameHosts.map(type=>host(p,type));
    // Keep the countdown in sync with the Den without re-reading nine
    // scorebooks or moving the player's focus on each tick.
    hosts.forEach((kin,i)=>{
      if(!kin || kin.built)return;
      const {note,estimate}=callWait(p,kin);
      const text=estimate?'On the way · '+estimate:note;
      if(tiles[i].score.textContent!==text)tiles[i].score.textContent=text;
    });
    const names=hosts.map((s,i)=>s?.built?kinName(owner,s.id,s.typeId):beastName(gameHosts[i]));
    const key=JSON.stringify([day,names,hosts.map(s=>s && [s.id,s.built])]);
    if(last===key)return;
    last=key;
    const n=hosts.filter(s=>s?.built).length;
    ready.textContent=n+'/'+tiles.length+' READY';
    const scores=tiles.map(t=>t.records.read(owner,day));
    const count=scores.filter(r=>r.attempts).length;
    const full=count===tiles.length;
    const waiting=hosts.some(s=>s && !s.built);
    const iNext=hosts.findIndex((s,i)=>s?.built && !scores[i].attempts);
    nextType=iNext<0?undefined:gameHosts[iNext];
    destination=day+'/'+(full?'photo':hosts[iNext]?.id??'shelf');
    // A dialog can return focus to Play Next just as its last star lands.
    if((!nextType && document.activeElement===next) || (!full && document.activeElement===photo))exit.focus({preventScroll:true});
    next.hidden=!nextType;
    photo.hidden=!full;
    if(!full)picture?.sheet.close();
    else if(picture?.sheet.open)picture.update(gameHosts.map((type,i)=>({type,name:names[i],today:scores[i].today})));
    next.textContent=nextType?'PLAY NEXT':'';
    next.setAttribute('aria-label',nextType?'Play next · '+kinGames[nextType]!.title:'Play next');
    strip.classList.toggle('dg-full',full);
    progress.textContent=full?'ALL '+count+' STARS!':count+'/'+tiles.length+' TODAY';
    stars.forEach((star,i)=>star.classList.toggle('lit',i<count));
    note.textContent=full?'Take a photo or beat today’s bests.':
      nextType?'Next up · '+kinGames[nextType]!.title:
      waiting?'Choose View to check on a traveling Kin.':
      n?'Call another Kin to play their game.':'Each Kin brings a game when they arrive.';
    if(resultAction){
      resultAction.classList.toggle('dg-prize',full);
      resultAction.replaceChildren(h('span',null,full?'PACK PHOTO':nextType?'PLAY NEXT':'KIN GAMES'),
        h('small',null,nextType?kinGames[nextType]!.title:count+'/'+tiles.length+' stars today'));
    }
    const reset=new Date();
    reset.setUTCHours(24,0,0,0);
    footer.textContent=(full?'Retake your photo after a new best':'One star per game · All nine unlock Pack Photo')+' · No Pulse needed · Stars reset at '+
      reset.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+' · Bests stay on this device';
    tiles.forEach(({button,name,action,score,stamp},i)=>{
      const kin=hosts[i];
      const {attempts,today,best}=scores[i];
      stamp.hidden=!attempts;
      name.textContent=names[i];
      button.dataset.state=kin?.built?'ready':kin?'traveling':'missing';
      if(kin && !kin.built)button.removeAttribute('aria-haspopup');
      else button.setAttribute('aria-haspopup','dialog');
      action.textContent=kin?.built?'PLAY':kin?'VIEW':'REVIEW';
      if(!kin)score.textContent=attempts || best?'Best '+best+' · Call again':'Call to unlock';
      else if(kin.built)score.textContent=attempts?'Today '+today+' · Best '+best:best?'Best '+best+' · New day':'First run today';
    });
  }
  function storage(e:StorageEvent) {
    if(!e.key || e.key.endsWith('.v1.'+owner) || e.key.startsWith('furrency.kin.v1.'+owner+'.')){last='';update();}
  }
  window.addEventListener('storage',storage);
  sheet.addEventListener('cancel',e=>{e.preventDefault();close();});
  document.body.append(sheet);
  sheet.showModal();
  update();
  return {update,close};
}
