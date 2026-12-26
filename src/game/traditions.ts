import { seasons, type Home } from './home';

type Dialogue = [string, string, string, string];
const tales: Record<string, Dialogue> = {
  nap: ['Has the pillow passed inspection?', 'One more test.', 'ZZZ!', 'I’ll check back in February.'],
  poems: ['Who sent you flowers?', 'A secret admirer. Read the card!', 'RIP!', 'Roses are red. Rhinos are shy.'],
  sprout: ['Are you singing to that fern?', 'It asked for an encore.', 'RUSTLE!', 'Sounds like a standing ovation.'],
  incident: ['Where did the pond go?', 'I saved the important part.', 'BLOOP!', 'Ferret, we need to talk.'],
  bloom: ['Why the crash helmet?', 'Last year the bees got competitive.', 'BUZZ!', 'And the crowd goes wild.'],
  pride: ['Which color goes with my fur?', 'That’s easy.', 'TA-DA!', 'Every single one.'],
  break: ['What’s in the pot?', 'Thirty minutes of peace and quiet.', 'CLINK!', 'Pour me a cup of that.'],
  sky: ['Did you make a wish?', 'I wished for a friend to watch with.', 'WHOOSH!', 'Hey, it worked.'],
  shedding: ['Is all that yarn ours?', 'I brushed my tail. Once.', 'POOF!', 'We’re going to need bigger sweaters.'],
  spooks: ['That pumpkin just winked.', 'Don’t be rude.', 'BLINK!', 'Wink back.'],
  tales: ['Just one more story?', 'You said that three stories ago.', 'CLICK!', 'I left the light on anyway.'],
  molemas: ['A parcel from the tunnels?', 'Shake it gently.', 'FLOOF!', 'Mole sent us a whole winter.'],
};

/** Guests collect one story per tradition. The first companion stays in the picture. */
export function localStories(home:Home) {
  const stories:{key:string; title:string; kin:number; gift:number; lines:Dialogue}[]=[];
  for (const id of home.stamps) {
    const f=seasons.find(s=>s.id===id);
    if (f && tales[f.id]) stories.unshift({
      key:'gift-'+f.id, title:f.name, kin:home.hosts[f.id] ?? home.companion,
      gift:f.gift, lines:tales[f.id],
    });
  }
  if (home.firstToss) {
    const { kin,score }=home.firstToss;
    stories.unshift({key:'toss',title:'First catch',kin,gift:8,
      lines:['What are the rules?', 'Five throws. Catch the yarn!', score+'/15',
        score===15?'Okay, now try it with your tail.':score>6?'Best two out of three?':'We’ve got all afternoon.']});
  }
  return stories;
}
