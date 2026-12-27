/** The frame holds two independent looks. Only the current photographer's
 * snapshot goes into a new invitation. It contains no room or previous link. */
import { asSpecies, defaultChief, normalizeChief, publicLook, type ChiefLook } from './chief';
import { KIN } from './home';
import { unpack } from './postcards';

export const backdrops = ['Lantern Night','Sky picnic','Moonberry café'] as const;
export const poses = ['High paw','Giggles','Shy','Showtime'] as const;
export const captions = ['','HIGH PAW!','TWO OF A KIND','PACK SELFIE','BEST BUDS','NO CRUMBS LEFT'] as const;
export type Portrait = { backdrop:number; pose:number; caption:number; swap:boolean };
export type Sitter = { look:ChiefLook; pal:number };
export const firstPortrait:Portrait = {backdrop:0,pose:0,caption:1,swap:false};
export const sampleFriend:Sitter = {
  look:{...asSpecies(defaultChief,'Arctic fox'),name:'Miso',hat:'Beret',outfit:'Dandy',eyes:'Violet',dye:'Soda',pattern:'Freckles'},
  pal:5,
};

const preset = [
  [0,0,1],[1,0,4],[2,0,3],[2,1,5],[1,1,3],[0,1,2],
  [0,2,4],[1,2,0],[2,2,2],[0,3,3],[1,3,2],[2,3,0],
];
export function surprise(before:Portrait, rng=Math.random):Portrait {
  const options=preset.filter(([scene,pose])=>before.backdrop!==scene && before.pose!==pose);
  const [backdrop,pose,caption]=options[Math.floor(rng()*options.length)];
  return {backdrop,pose,caption,swap:before.swap};
}

function range(n:number, options:readonly unknown[]) {
  return Number.isInteger(n) && n>=0 && n<options.length;
}
function valid(style:Portrait) {
  return range(style?.backdrop,backdrops) && range(style.pose,poses) &&
    range(style.caption,captions) && typeof style.swap==='boolean';
}

/** Store scenes as versioned short codes, and looks as their curated labels.
 * The sender becomes the host. Reverse the roles to keep everyone in place. */
export function invitation(sender:Sitter, style:Portrait) {
  if(!KIN.some(id=>id===sender.pal) || !valid(style)) throw Error('Incomplete portrait');
  const data=JSON.stringify([publicLook(sender.look),sender.pal]);
  const encoded=btoa(String.fromCharCode(...new TextEncoder().encode(data)))
    .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  return 'p1.'+style.backdrop+style.pose+style.caption+Number(!style.swap)+'.'+encoded;
}

export interface Sitting {
  kind:'sample'|'postcard'|'invite';
  host:Sitter;
  style:Portrait;
}
export function sitting(token?:string):Sitting|null {
  if(typeof token!=='string' || !token || token.length>2100) return null;
  if(token==='sample') return {kind:'sample',host:sampleFriend,style:{...firstPortrait}};
  if(!token.startsWith('p1.')) {
    const card=unpack(token);
    return card?{kind:'postcard',host:{look:card.look,pal:card.room.companion},style:{...firstPortrait}}:null;
  }
  const match=/^p1\.([0-9])([0-9])([0-9])([01])\.([\w-]{16,1024})$/.exec(token);
  if(!match) return null;
  const [,scene,pose,caption,swap,encoded]=match;
  const style={backdrop:+scene,pose:+pose,caption:+caption,swap:swap==='1'};
  if(!valid(style)) return null;
  try {
    const raw=atob(encoded.replaceAll('-','+').replaceAll('_','/'));
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
    if(!Array.isArray(data)||data.length!==2) return null;
    const host={look:normalizeChief(data[0]),pal:data[1]};
    if(invitation(host,{...style,swap:!style.swap})!==token) return null;
    return {kind:'invite',host,style};
  } catch { return null; }
}
