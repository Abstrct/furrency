import type { GameFactory } from './play';

interface Activity {
  title:string;
  label:string;
  color:string;
  // Star Drop keeps its own player and existing score format.
  load?:()=>Promise<{default:GameFactory}>;
}

/** Only these Kin host games. Artwork and game code load on demand. */
export const kinGames:Partial<Record<number,Activity>>={
  9:{title:'Love Letter Express',label:'LOVE LETTERS',color:'#ff7096',load:()=>import('./rhino')},
  6:{title:'Echo Chamber',label:'ECHO',color:'#bfa1ff',load:()=>import('./bat')},
  15:{title:'Tea Trolley',label:'TEA TROLLEY',color:'#ffaf50',load:()=>import('./badger')},
  11:{title:'Tide Pool Polish',label:'TIDE POOL',color:'#5defe6',load:()=>import('./otter')},
  7:{title:'Ribbon Relay',label:'RIBBONS',color:'#bdaaff',load:()=>import('./hare')},
  10:{title:'Cloud Patrol',label:'PATROL',color:'#8edaff',load:()=>import('./hog')},
  2:{title:'Hush Orbit',label:'ORBIT',color:'#ffd967',load:()=>import('./bear')},
  4:{title:'Midnight Library',label:'LIBRARY',color:'#c494ff',load:()=>import('./owl')},
  14:{title:'Star Drop',label:'STAR DROP',color:'#ffe53b'},
};
