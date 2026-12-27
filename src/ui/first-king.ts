import { h } from '../core/dom';
import { audio } from '../core/audio';
import { empire } from '../game/empire';
import { quirkOf, readBond, renameKin, temporaryBond } from '../game/kin-bonds';
import { wallet } from '../wallet/wallet';

// First hello is optional. The same private nickname can be edited on
// the Friend Card later. It is never sent as part of the public Chief name.
const names:Record<ReturnType<typeof quirkOf>[0],readonly string[]>={
  STARGAZER:['Nova','Comet','Dipper'],
  COLLECTOR:['Pebble','Button','Trinket'],
  'SWEET TOOTH':['Mochi','Fudge','Honey'],
  DAYDREAMER:['Sunny','Puff','Nimbus'],
  TINKERER:['Gizmo','Pip','Rivet'],
  GARDENER:['Clover','Basil','Maple'],
};

export function firstKing(chief:string) {
  function king(){
    const p=empire.commander;
    if(!wallet.unlocked || wallet.active?.playerId!==chief || p?.playerId!==chief)return;
    const k=p.structs.get(p.fleet?.commandStruct || '');
    if(k?.typeId===1 && k.built && !k.destroyed)return k.id;
  }
  const id=king();
  if(!id)return h('p',{class:'pact-intro'},'Sun Lion leads your pack. Meet your King in the Den.');
  const greeting=h('p',{role:'status'});
  const hint=h('small');
  const options=h('div',{class:'pact-names',role:'group','aria-label':'Optional Sun Lion nickname'});
  const choices=names[quirkOf(id)[0]];
  const update=()=>{
    const nick=readBond(chief,id).nickname;
    greeting.textContent=nick?'“'+nick+'! I like the sound of that.”':'“I’m your Sun Lion. What will you call me?”';
    hint.textContent=temporaryBond(chief,id)?'Nickname lasts for this visit.':
      nick?'Private on this device · Edit on my Friend Card':'Optional nickname · Private on this device';
    for(const b of options.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===nick));
    options.hidden=!!nick && !choices.includes(nick);
  };
  for(const name of choices){
    options.append(h('button',{type:'button','data-key':'king-'+name,onclick:()=>{
      if(!options.isConnected || king()!==id)return;
      const current=readBond(chief,id).nickname;
      if(current && !choices.includes(current))return;
      if(renameKin(chief,id,current===name?'':name)){audio.pop();update();}
    }},name));
  }
  update();
  return h('div',{class:'pact-hello'},greeting,options,hint);
}
