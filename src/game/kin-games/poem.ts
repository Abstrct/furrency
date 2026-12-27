export const verses = [
  {
    first:'I cross the silver clouds by night.', second:'I guard your dreams with all my ',
    words:['might','fright','light'],
    lines:['Might. Yes. Did I sound brave?', 'A little fright is good for the soul.', 'My horn glows when I blush.'],
  },
  {
    first:'Behind my shield my cheeks turn pink.', second:'I wrote this poem with ',
    words:['ink','a wink','berry drink'],
    lines:['For you. I signed it with a hoofprint.', 'Shh. They think I only write reports.', 'A poem you can smell. My finest work.'],
  },
];

// Keep just the two rhyme choices. A replacement Rhino gets a new letter.
const drafts = new Map<string,string>();
const key=(owner:string,id:string)=>'furrency.poem.v1.'+owner+'.'+id;

export function keepPoem(owner:string,id:string,picks:string[]) {
  const choices=verses.map((page,i)=>page.words.indexOf(picks[i]));
  if(choices.includes(-1))return;
  const name=key(owner,id), value=choices.join('');
  drafts.set(name,value);
  try { localStorage.setItem(name,value); } catch { /* the letter stays for this visit */ }
}

export function readPoem(owner:string,id:string) {
  const name=key(owner,id);
  let choices=drafts.get(name);
  try { choices??=localStorage.getItem(name)??undefined; } catch { /* use the first draft */ }
  return verses.flatMap(({first,second,words},i)=>[first,second+(words[Number(choices?.[i])]??words[0])+'.']);
}
