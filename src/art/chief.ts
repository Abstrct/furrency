/* A little paper puppet. Each closed ink shape has a single permanent path.
 * Local coordinates run from -128 to 128 across, 0 to 256 down the square. */
import { coats, dyes, species, type ChiefLook } from '../game/chief';
import { shade, tint } from './ink';

const ink = '#20152f', cream = '#fff2d8', gold = '#ffd343', pink = '#ff798e';
const paths = new Map<string, Path2D>();
function path(d: string) {
  let p = paths.get(d);
  if (!p) { p = new Path2D(d); paths.set(d, p); }
  return p;
}

// The same brow, muzzle and ear sockets fit these different skulls. Keeping the
// sockets in one place means an accessory can be worn by any species.
const faces: Record<string, string> = {
  Foxes: 'M0 51Q65 46 77 102L90 95L84 112L101 106L87 134L98 128Q83 155 55 160Q39 178 0 187Q-39 178 -55 160Q-83 155 -98 128L-87 134L-101 106L-84 112L-90 95L-77 102Q-65 46 0 51Z',
  'Wild dogs': 'M0 48L28 52L24 46Q66 53 79 94L96 80L90 104L105 99L91 135L105 132L79 159L83 166L44 173L46 181L0 188L-46 181L-44 173L-83 166L-79 159L-105 132L-91 135L-105 99L-90 104L-96 80L-79 94Q-66 53 -24 46L-28 52Z',
  Cats: 'M0 45C60 44 80 77 82 109L91 102L87 120L96 117Q94 157 53 171Q30 180 0 180Q-30 180 -53 171Q-94 157 -96 117L-87 120L-91 102L-82 109C-80 77 -60 44 0 45Z',
  'Big cats': 'M0 45Q70 41 82 88L96 77L88 98L101 93L95 124L104 120Q98 151 73 158L74 165Q39 189 0 188Q-39 189 -74 165L-73 158Q-98 151 -104 120L-95 124L-101 93L-88 98L-96 77L-82 88Q-70 41 0 45Z',
  Bears: 'M0 49C54 46 94 70 94 120C97 178 50 190 0 190C-50 190 -97 178 -94 120C-94 70 -54 46 0 49Z',
  Burrowers: 'M0 50Q60 50 74 97C110 112 111 161 69 174Q24 185 0 183Q-24 185 -69 174C-111 161 -110 112 -74 97Q-60 50 0 50Z',
  'Long ears': 'M0 43Q62 43 70 108C92 127 83 165 56 172Q0 192 -56 172C-83 165 -92 127 -70 108Q-62 43 0 43Z',
  Forest: 'M0 44C62 43 81 78 74 124Q69 148 47 162Q24 192 0 191Q-24 192 -47 162Q-69 148 -74 124C-81 78 -62 43 0 44Z',
  Hills: 'M0 43C58 39 82 69 82 105L86 96L88 113Q92 155 67 173L69 166Q49 194 0 194Q-49 194 -69 166L-67 173Q-92 155 -88 113L-86 96L-82 105C-82 69 -58 39 0 43Z',
  Pups: 'M0 46Q75 44 77 103Q94 134 77 157L72 155Q52 189 0 187Q-52 189 -72 155L-77 157Q-94 134 -77 103Q-75 44 0 46Z',
  Garden: 'M0 51Q64 48 72 108Q85 147 47 168L38 179L31 174L18 185L12 181L0 189L-12 181L-18 185L-31 174L-38 179L-47 168Q-85 147 -72 108Q-64 48 0 51Z',
  Night: 'M0 56L12 48L12 55Q80 54 80 98L94 93L81 123L87 119L78 139L82 137Q56 174 0 183Q-56 174 -82 137L-78 139L-87 119L-81 123L-94 93L-80 98Q-80 54 -12 55L-12 48Z',
  Reef: 'M0 52Q74 52 83 107Q103 137 75 159Q57 184 0 184Q-57 184 -75 159Q-103 137 -83 107Q-74 52 0 52Z',
  Pond: 'M0 64C77 55 104 102 96 142Q86 184 0 183Q-86 184 -96 142C-104 102 -77 55 0 64Z',
  Scales: 'M0 62C27 61 32 48 55 57Q82 66 78 101Q102 153 61 169Q0 194 -61 169Q-102 153 -78 101Q-82 66 -55 57C-32 48 -27 61 0 62Z',
  Sky: 'M0 43C51 38 77 74 79 122Q77 151 53 164L56 169L25 177L26 181L0 187L-26 181L-25 177L-56 169L-53 164Q-77 151 -79 122C-77 74 -51 38 0 43Z',
  Owls: 'M0 55Q67 25 85 82L92 74Q100 90 93 120L100 116Q97 164 51 177L53 183L0 187L-53 183L-51 177Q-97 164 -100 116L-93 120Q-100 90 -92 74L-85 82Q-67 25 0 55Z',
};
const frog = 'M0 80C24 49 85 38 84 106C117 126 95 187 0 184C-95 187 -117 126 -84 106C-85 38 -24 49 0 80Z';

/** Match the original flat paint on the puppet, before lighting and shadows.
 * A bare coat or missing tail uses fur as its fallback. */
export function chiefPalette(l: ChiefLook) {
  const [fur, low, high] = coats[l.coat];
  const leftEye = dyes[l.eyes];
  const rightEye = !l.rightEye || l.rightEye === 'Match' ? leftEye : dyes[l.rightEye];
  const tail = l.tail === 'None' ? fur
    : l.tailDye && l.tailDye !== 'Natural' ? dyes[l.tailDye]
    : l.tail === 'Puff' ? high : l.tail === 'Curled' ? low : fur;
  let marking: string;
  if (l.pattern === 'Plain') marking = fur;
  else if (l.marking && l.marking !== 'Natural') marking = dyes[l.marking];
  else switch (l.pattern) {
    case 'Moon': case 'Bolts': case 'Blaze': case 'Comet': case 'Constellation': marking = cream; break;
    case 'Heart': case 'Petals': marking = pink; break;
    case 'Dapple': marking = low; break;
    case 'Mask': marking = species.get(l.species)?.family === 'Owls' ? cream : shade(low, .37); break;
    default: marking = shade(low, .37);
  }
  return { fur, marking, tail, leftEye, rightEye, fabric: l.outfit === 'Fluff' ? cream : dyes[l.dye] };
}

export function drawChief(c: CanvasRenderingContext2D, l: ChiefLook, x: number, y: number, size: number, time = 0, reaching = false) {
  c.save();
  c.translate(x, y); c.scale(size / 267, size / 267); c.translate(0, -128);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = ink;
  const { fur, marking, tail: tailPaint, leftEye, rightEye } = chiefPalette(l);
  // Double Take and the Cup sometimes reflect the entire sitter. Keep
  // signature details on the viewer's chosen side while the pose turns.
  const signature = l.pattern === 'Comet' || l.pattern === 'Swoop'
    || l.pattern === 'Constellation' || l.pattern === 'Petals';
  const custom = !!l.marking && l.marking !== 'Natural';
  let reflected = false;
  if (signature || leftEye !== rightEye || (custom && l.pattern === 'Split')) {
    const m = c.getTransform();
    reflected = m.a * m.d - m.b * m.c < 0;
  }
  const [, low, high] = coats[l.coat], accent = dyes[l.dye];
  const dark = shade(low, .37), seam = shade(accent, .47), silk = tint(accent, .52);
  const group = species.get(l.species)?.family;
  const bird = group === 'Sky' || group === 'Owls' || l.species === 'Griffin' || l.species === 'Hippogriff';
  const smooth = group === 'Pond' || group === 'Scales' || group === 'Reef';
  const shark = /shark/i.test(l.species);
  const aquatic = shark || l.species === 'Orca' || l.species === 'Dolphin';
  const amphibian = l.species.endsWith('frog');
  const feline = group === 'Cats' || group === 'Big cats';
  const rabbit = group === 'Long ears' || l.species === 'Jackalope';
  const canine = group === 'Wild dogs' || group === 'Pups';
  const breath = Math.sin(time * 2.25);
  const both = (fn: (side: number) => void) => {
    for (const side of [-1, 1]) { c.save(); c.scale(side, 1); fn(side); c.restore(); }
  };
  const pivot = (px: number, py: number, angle: number) => { c.translate(px, py); c.rotate(angle); c.translate(-px, -py); };
  function shape(d: string, color: string, w = 0, line = ink) {
    const p = path(d);
    if (color) { c.fillStyle = color; c.fill(p); }
    if (w) { c.lineWidth = w; c.strokeStyle = line; c.stroke(p); }
    return p;
  }
  const stroke = (d: string, w: number, color = ink) => shape(d, '', w, color);
  function dot(px: number, py: number, rx: number, color: string, ry = rx, w = 0, rot = 0) {
    c.beginPath(); c.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    c.fillStyle = color; c.fill();
    if (w) { c.strokeStyle = ink; c.lineWidth = w; c.stroke(); }
  }
  function star(px: number, py: number, r: number, color = cream) {
    c.save(); c.translate(px, py); c.scale(r, r);
    shape('M0 -1Q.13 -.16 .85 0Q.12 .15 0 1Q-.15 .14 -.85 0Q-.12 -.16 0 -1', color);
    c.restore();
  }

  // A colored tail goes in front of the wings, so the lower feathers can’t
  // conceal a chosen color. Keep the legacy layering on natural looks.
  const dyed = !!l.tailDye && l.tailDye !== 'Natural';
  function paintTail() {
    const streak = dyed ? tint(tailPaint, .59) : high;
    c.save();
    if (dyed && l.wings !== 'None' && l.tail !== 'Puff') {
      c.translate(0, 235);
      c.scale(1, .74);
      c.translate(0, -235);
    }
    pivot(-58, 204, .049 * Math.sin(time * 3.7));
    if (l.tail === 'Puff') {
      dot(-80, 201, 29, tailPaint, 27, 5); dot(-86, 195, dyed ? 13 : 18, dyed ? streak : cream);
    } else if (l.tail === 'Curled') {
      const curl = 'M-45 222Q-111 223 -107 166C-105 112 -66 137 -88 158';
      stroke(curl, 25); stroke(curl, 16, tailPaint); stroke('M-110 173C-109 112 -66 137 -88 158', dyed ? 6 : 12, dyed ? streak : fur);
    } else if (l.tail === 'Fin') {
      shape('M-32 223Q-110 223 -97 171Q-123 155 -118 126Q-94 130 -85 155Q-76 129 -54 137Q-56 157 -79 171Q-88 195 -42 194Z', tailPaint, 5);
      stroke('M-110 139L-98 157M-89 174Q-90 199 -61 204', 5, streak);
    } else if (l.tail !== 'None') {
      const tail = shape('M-32 232C-95 242 -122 202 -111 173L-119 181Q-126 144 -99 115Q-95 132 -85 141L-81 127Q-56 156 -61 179L-51 170Q-46 194 -32 232Z', tailPaint, 5);
      c.clip(tail);
      shape('M-120 106L-59 100L-58 148L-77 161L-86 152L-98 164L-102 156L-128 175Z', dyed ? streak : cream);
      if (l.tail === 'Ringed') stroke('M-118 174Q-87 154 -61 170M-115 213Q-90 182 -62 185M-92 235Q-81 208 -66 204', dyed ? 9 : 12, dyed ? shade(tailPaint, .49) : dark);
      if (l.tail === 'Plume') stroke('M-109 153Q-95 210 -57 224', 6, streak);
      if (dyed) shape('M-109 205Q-83 230 -48 219V245H-110Z', '#34183b40');
      else shape('M-112 167Q-96 222 -20 209V245H-126Z', '#34183b40');
    }
    c.restore();
  }
  if (!dyed) paintTail();
  if (l.wings !== 'None') both(() => {
    pivot(64, 186, .035 * Math.sin(time * 3));
    if (l.wings === 'Feather') {
      shape('M53 167Q92 160 116 88Q128 123 108 150L119 141Q119 168 99 182L112 180Q102 205 58 207Z', cream, 5);
      shape('M56 171Q90 162 108 125Q100 165 83 173L102 164Q90 188 61 193Z', high);
      stroke('M76 183Q94 171 108 150M84 190L99 182', 3);
    } else if (l.wings === 'Drake') {
      shape('M53 180L110 90L107 132Q123 140 120 200Q100 165 78 198L61 191Z', seam, 5);
      shape('M76 184L106 131L88 174Q105 162 113 178L104 129Z', silk);
      stroke('M65 182L103 124L106 143', 5, accent);
    } else {
      shape('M64 197Q39 122 111 64Q134 135 98 162C139 169 98 231 64 197Z', l.wings === 'Sprite' ? '#affaffee' : low, 5);
      shape('M76 162Q78 110 108 89Q113 151 76 162M74 174Q109 155 96 189Q82 206 74 174', l.wings === 'Sprite' ? '#ffffffac' : high);
      dot(99, 124, 7, accent, 14, 3, .28); dot(110, 109, 3, cream); dot(106, 142, 3, cream); dot(88, 181, 7, dark);
    }
  });

  if (dyed) paintTail();

  // Shoulders and collar. The seams stay anchored while the chest breathes.
  c.save(); c.translate(0, 239); c.scale(1, 1 + .023 * breath); c.translate(0, -239);
  const suit = l.outfit, plain = suit === 'Fluff', hoodie = suit === 'Hoodie' || suit === 'Sweater';
  const base = hoodie || suit === 'Bandana' || suit === 'Racer' ? accent : suit === 'Sailor' ? cream : '#3b3865';
  const torso = shape('M-39 156Q-81 165 -84 211Q-76 231 -49 232L-40 228L-38 238Q0 248 38 238L40 228L49 232Q76 231 84 211Q81 165 39 156Z', plain ? fur : base, 5);
  c.save(); c.clip(torso);
  shape('M-90 196Q-65 226 -47 213L-40 229Q-4 238 41 226L49 211Q74 223 87 194V250H-90Z', plain ? low : '#260f3844');
  both(() => {
    stroke('M43 209L39 228', 4);
    if (suit === 'Dandy') {
      shape('M0 181H37L0 232Z', cream, 3);
      shape('M21 171L55 178L38 192L45 197L8 231Z', accent, 3);
      dot(20, 229, 3.5, gold);
    } else if (suit === 'Racer') {
      shape('M9 160H50L40 250H28Z', ink);
      stroke('M39 189L35 242M57 185L90 175', 5, cream);
      shape('M1 192L20 192L6 211L17 210L0 234Z', gold, 2.5);
    } else if (suit === 'Knight') {
      shape('M32 171L69 156L86 195L60 211L41 204Z', '#becbdc', 4);
      shape('M48 181L77 166L82 187L63 198L53 194Z', accent, 2);
    } else if (suit === 'Pilot') {
      shape('M39 178L83 186L85 200L45 198Z', accent, 3);
      stroke('M39 187L79 191', 3, cream);
    } else if (suit === 'Sweater') {
      stroke('M0 218L11 206L23 218L35 206L47 218L59 206L71 218L83 206', 8, silk);
      stroke('M0 229H44', 3, seam);
    } else if (!plain) {
      stroke('M59 219Q72 218 83 206', 6, suit === 'Sailor' ? ink : silk);
      stroke('M63 210L75 203', 3, seam);
    }
  });
  if (suit === 'Pilot' || suit === 'Hoodie') stroke('M0 197V244', 5);
  c.restore();
  if (plain || suit === 'Explorer') {
    shape('M-64 156L-36 148H49L65 158L51 184L61 181L33 207L40 207L0 233L-29 216L-24 210L-63 187L-50 183Z', cream, 4);
    shape('M-42 175H45L16 201L19 193L1 213L-14 197L-12 204Z', '#edc5ad');
    if (!plain) {
      c.save(); c.clip(torso); stroke('M-54 182L36 245', 17); stroke('M-54 182L36 245', 11, seam); c.restore();
    }
  }
  if (suit === 'Hoodie' || suit === 'Pilot' || suit === 'Sweater') both(() => {
    shape('M0 191Q43 150 78 167Q88 173 67 191Q49 206 8 207Z', suit === 'Pilot' ? cream : seam, 4);
    stroke('M11 198Q49 193 68 178', 6, suit === 'Pilot' ? '#dfb49e' : accent);
    if (suit === 'Hoodie') {
      dot(20, 198, 5, ink); stroke('M20 200L24 222', 6); stroke('M20 200L24 219', 3, cream); dot(24, 222, 4, gold, 4, 2);
    }
  });
  if (suit === 'Sailor' || suit === 'Mage' || suit === 'Bandana') {
    shape('M-69 172L-50 197L-58 195L-4 229L34 206L30 211L69 173Z', suit === 'Sailor' ? '#3b508e' : accent, 4);
    stroke('M-48 189L-6 215L49 186', 4, silk);
    if (suit !== 'Sailor') shape('M33 188Q65 171 87 173L79 189L102 206Q50 207 33 188Z', accent, 4);
    if (suit === 'Sailor') shape('M-5 199L-25 230L-1 222L16 232L8 199Z', accent, 3);
  }
  if (suit === 'Dandy') {
    both(() => {
      shape('M0 198Q31 169 31 193V201Q31 219 0 198Z', accent, 3);
      stroke('M7 198L22 200', 3, seam);
    });
    dot(0, 198, 7, silk, 7, 2);
  } else if (suit === 'Poncho') {
    shape('M-69 170L-82 204L-55 211L-32 213L-6 232L0 226L5 233L40 211L84 204L69 170Z', accent, 4);
    stroke('M-75 194L-36 200L-1 220L32 198L75 191', 7, seam);
    stroke('M-70 186L-39 191L-26 188L-21 198L0 204L19 197L29 185L38 190L69 184', 5, cream);
    dot(0, 195, 8, gold, 8, 2);
  } else if (!plain && !hoodie && suit !== 'Racer') {
    dot(0, 198, 13, gold, 13, 3); dot(0, 198, 8, accent, 8, 2); star(-2, 195, 5);
  }
  c.restore();

  c.save();
  c.translate(0, 1.75 * breath);
  pivot(0, 142, (l.pose === 'Tilt' ? .12 : l.pose === 'Shy' ? -.065 : -.022) + .015 * Math.sin(time * 1.8));
  const ear = l.ears;
  if (l.species === 'Lion') {
    shape('M0 33L25 15L51 35L85 26L88 60L111 67L104 105L124 121L93 160L98 184L62 187L48 203L20 191L1 201L-20 191L-48 203L-62 187L-98 184L-93 160L-124 121L-104 105L-111 67L-88 60L-85 26L-51 35L-25 15Z', low, 5);
    both(() => shape('M45 57L100 78L87 121L114 117L86 145L60 145L48 162Z', fur));
  }
  if (aquatic) shape('M-38 68Q-19 28 34 17Q17 27 24 65Z', low, 5);
  both((side) => {
    pivot(50, 84, Math.pow(Math.max(0, Math.sin(time * 2.4 + side * .8)), 12) * .05);
    c.save();
    if (l.mood === 'Dream' && ear === 'Pointed') pivot(47, 81, .31);
    if (ear === 'Round' && group === 'Burrowers') { c.translate(-5, -13); c.scale(1.2, 1.13); }
    if (ear === 'Round' && group === 'Bears') { c.translate(18, 14); c.scale(.8, .8); }
    if (ear === 'Gills') {
      for (let i = 0; i < 3; i++) {
        c.save(); pivot(68, 110, (i - 1) * .72 - .36);
        shape('M69 120Q94 125 111 99L102 99L113 84L103 88L107 76Q86 78 77 99L74 89Z', pink, 4);
        stroke('M72 112L97 91', 5, '#ffcec4'); c.restore();
      }
    } else if (ear === 'Fins') {
      shape('M61 96L107 57L102 91L114 84L102 112L111 113L77 137Z', fur, 5);
      shape('M78 96L99 74L84 113L102 99L85 121Z', high);
    } else if (ear === 'Round') {
      dot(60, 69, 35, l.species === 'Panda' ? ink : cream, 35, 5);
      dot(60, 69, 28, dark); dot(61, 71, 19, pink);
      shape('M64 88L57 56L67 65L78 55L73 79Z', cream);
    } else if (ear === 'Lop') {
      shape('M53 73C71 33 100 52 105 86C114 147 80 162 71 125L67 86Z', low, 5);
      shape('M76 66Q102 67 96 114L91 105L87 128Z', fur);
    } else if (ear === 'Tall') {
      shape('M19 79C16 14 47 4 59 13C77 26 60 66 48 89Z', fur, 5);
      shape('M30 68C32 19 49 17 53 26Q58 38 42 75Z', pink, 3, low);
      stroke('M31 35Q36 21 48 18', 3, high);
    } else if (ear === 'Leaf') {
      shape('M53 84Q67 47 108 55Q99 99 63 100Z', fur, 5);
      shape('M56 85Q76 61 97 64Q77 92 56 90Z', pink, 2, low);
    } else if (ear === 'Antennae') {
      stroke('M25 82Q49 13 80 26Q90 30 83 38', 6);
      shape('M31 69Q21 14 73 12L66 25L76 26L47 47L51 48Z', high, 4);
      stroke('M31 69L59 25', 3, low);
    } else if (ear === 'Plumes') {
      shape('M24 77Q11 28 67 15L61 37L86 24L71 63L85 59L51 90Z', fur, 5);
      shape('M42 68L54 31L54 52L77 38L62 67Z', high);
    } else if (ear !== 'None') {
      if (ear === 'Wide') { c.translate(-12, 8); c.scale(1.29, .93); }
      if (ear === 'Tufted') shape('M56 56L67 14L72 24L84 9L83 62Z', dark, 4);
      shape('M23 70Q38 38 78 24Q94 56 75 101L46 88Z', ear === 'Tufted' ? low : fur, 5);
      shape('M41 69Q52 50 73 38Q78 65 68 85Z', pink, 3, dark);
      shape('M44 75L61 54L60 66L76 60L66 84Z', cream);
      stroke('M39 55Q54 39 69 33', 4, high);
    }
    c.restore();
    if (l.horns === 'Ram') {
      shape('M46 75C53 10 110 23 97 62C88 87 63 71 74 54Q91 62 82 47Q65 43 68 79Z', gold, 4);
      stroke('M57 44L69 51M69 33L75 43M84 32L83 43M96 45L87 49', 2.4, '#b86826');
    }
    if (l.horns === 'Antlers') {
      const rack = 'M33 72Q78 47 68 14M49 56Q38 43 43 31M65 37L87 28';
      stroke(rack, 14); stroke(rack, 8, '#edac63');
    }
    if (l.horns === 'Spike' || l.horns === 'Sprout')
      shape('M19 65Q43 45 48 18Q58 37 40 73Z', l.horns === 'Spike' ? gold : '#8bed77', 4);
  });

  // Face silhouette and independent markings, all clipped under the same outline.
  const face = amphibian ? frog : faces[group ?? '']
    ?? 'M0 50Q72 47 78 104L91 97L85 121L99 114L88 140L98 139Q88 159 64 165L72 168Q52 181 0 184Q-53 181 -72 168L-64 165Q-88 159 -98 139L-88 140L-99 114L-85 121L-91 97L-78 104Q-73 46 0 50Z';
  c.save(); c.clip(shape(face, fur));
  shape('M-91 115Q-73 39 23 42Q71 52 80 103Q53 79 36 80L42 86Q-20 57 -91 115', high);
  // A narrow dark or ivory rim keeps a dyed mark readable even on a
  // coat of the same hue. Always leave an unaltered patch of the chosen dye.
  const edge = l.marking === 'Midnight' || l.marking === 'Cobalt' || l.marking === 'Violet' || marking === dark || marking === low
    ? cream : ink;
  const shine = edge === ink ? '#fff9ec' : tint(marking, .55);
  function mark(d: string, natural: string, useDye = custom) {
    if (useDye) shape(d, marking, 1.7, edge);
    else shape(d, natural);
  }
  if (l.pattern === 'Split') {
    if (custom && reflected) c.scale(-1, 1);
    mark('M0 46H109V177H31Q4 139 13 103L4 110Z', dark);
    if (custom && reflected) c.scale(-1, 1);
  }
  if (l.pattern === 'Blaze') mark('M-33 50Q-3 79 -27 147H27Q5 88 32 54Z', cream);
  both(() => {
    if (l.pattern === 'Stripes') mark('M9 50L25 49L13 88L15 72L8 76ZM45 50L61 67L40 85L45 76L37 78ZM62 98L90 78V96ZM63 115L88 105V118Z', dark);
    if (l.pattern === 'Spots') {
      for (const [a, b, r] of [[19, 73, 7], [46, 64, 6], [76, 89, 10], [64, 81, 4], [46, 92, 4], [75, 113, 7]]) {
        if (custom) dot(a, b, r + 1.2, edge, r * .76 + 1.2);
        dot(a, b, r, marking, r * .76);
        if (r > 6) dot(a + 1, b, r / 2, custom ? shine : low);
      }
    }
    if (l.pattern === 'Panda') {
      shape('M15 105Q31 69 71 80L63 85L75 87Q55 97 54 123Z', cream);
      if (!custom) shape('M9 119Q42 87 66 100L45 142L49 167L19 146Z', dark);
    }
    if (l.pattern === 'Dapple') {
      mark('M24 99Q67 22 89 82L78 111Q61 109 60 130L28 127Z', low);
      dot(45, 83, 8, cream); dot(63, 91, 4, cream); dot(70, 104, 6, high);
    }
    if (l.pattern === 'Bolts') mark('M28 85L81 67L63 90L88 84L68 119L73 97L53 104L61 84Z', cream);
    if (l.pattern === 'Mask' || group === 'Owls')
      mark('M-1 120Q18 77 50 90L90 80L75 120L80 118Q54 165 30 145L-1 142Z', group === 'Owls' ? cream : dark, l.pattern === 'Mask' && custom);
    if (!smooth || aquatic) shape('M-1 142Q39 143 91 116L80 130L103 127V196H-1Z', cream);
    if (custom) {
      // Let broad eyes (owls, moths) and heavy fringes keep a little
      // color below the lower lid, too.
      if (l.pattern === 'Panda') {
        mark('M9 119Q31 91 65 98Q58 110 60 128L62 135Q48 140 46 157Q25 149 17 134Z', dark);
        stroke('M33 143L42 149', 1.8, shine);
      } else if (l.pattern === 'Stripes') {
        mark('M89 108L58 124L86 120ZM91 126L60 138L84 136Z', dark);
      } else if (l.pattern === 'Freckles') {
        for (const [a, d] of [[41,148],[51,151],[62,144],[65,154]]) {
          dot(a, d, 4, edge); dot(a, d, 2.8, marking);
        }
      }
    }
    if (aquatic) stroke('M68 116L73 125M75 111L80 120', 2.4, low);
    if (group === 'Scales' || l.species === 'Dragon') {
      shape('M37 83L49 73L60 78L49 87ZM60 92L66 84L73 88L68 95Z', low);
      stroke('M39 83L49 76L55 78', 2.5, cream);
    }
  });
  if (l.pattern === 'Heart') shape('M0 86C-16 69 -34 87 0 111C34 87 16 69 0 86Z', marking, 2.5, custom ? edge : cream);
  if (l.pattern === 'Moon') {
    if (custom) dot(0, 89, 14.7, edge);
    dot(0, 89, 13, marking); dot(5, 84, 12, fur);
    star(14, 94, 5);
  }
  // These marks travel with the cheeks and brow, underneath the eyes, fringe
  // and beak. Leave the lower center open for all of the mouth shapes.
  if (signature && reflected) c.scale(-1, 1);
  const markedStar = (px: number, py: number, r: number) => {
    star(px, py, r + 3, edge); star(px, py, r, marking);
  };
  if (l.pattern === 'Comet') {
    shape('M-9 85Q37 87 84 50Q59 83 3 95Q43 92 55 82Q34 104 -2 103Z', marking, 2, edge);
    shape('M-3 77L2 89L17 90L6 100L9 114L-4 107L-17 114L-14 101L-25 91L-10 89Z', marking, 2.5, edge);
    stroke('M-14 94L-8 93L-5 89', 2, shine);
    markedStar(64, 104, 7); markedStar(76, 97, 4);
    dot(52, 88, 3, marking);
  } else if (l.pattern === 'Swoop') {
    shape('M-95 68Q-36 86 -23 89Q4 101 10 126L-2 120L-5 129Q-37 91 -93 101Z', marking, 2.2, edge);
    shape('M-94 98Q-66 95 -37 107Q-63 120 -25 149Q-87 154 -95 120L-71 129Q-75 114 -94 98Z', marking, 2.2, edge);
    stroke('M-78 136Q-71 141 -55 145', 2.3, shine);
    shape('M-66 156Q-46 161 -30 154Q-49 172 -66 156Z', marking, 1.7, edge);
  } else if (l.pattern === 'Constellation') {
    const orbit = 'M-71 106L-52 83L-22 75L0 99L23 84L46 86L68 101';
    stroke(orbit, 4.7, edge); stroke(orbit, 2.5, marking);
    markedStar(0, 98, 12);
    for (const [a, b, r] of [[-71,106,4],[-52,83,6],[-22,75,4],[23,84,5],[46,86,3],[68,101,6]]) {
      dot(a, b, r + 1.7, edge); dot(a, b, r, marking);
    }
    both(() => {
      markedStar(63, 131, 8);
      dot(49, 150, 4, edge); dot(49, 150, 2.5, marking);
    });
  } else if (l.pattern === 'Petals') {
    // A five-petal blossom on one cheek, with petals caught in the fringe.
    c.save(); c.translate(-61, 133);
    for (let i = 0; i < 5; i++) {
      c.rotate(2 * Math.PI / 5);
      shape('M0 1Q-14 -10 -6 -17L0 -15L5 -18Q14 -12 0 1Z', marking, 1.9, edge);
      stroke('M0 -4L-2 -10', 1.8, shine);
    }
    dot(0, 0, 4.7, gold, 4.7, 1.5); c.restore();
    shape('M3 105C-19 91 -8 73 6 81Q17 91 3 105ZM11 104Q18 78 37 80Q39 97 11 104Z', marking, 2, edge);
    shape('M48 150Q57 133 71 141Q66 154 48 150ZM59 129Q57 113 77 106Q78 122 59 129Z', marking, 2, edge);
    dot(37, 147, 3.1, gold, 3.1, 1.4);
  }
  if (signature && reflected) c.scale(-1, 1);
  shape('M-101 124Q-58 183 32 169Q79 161 91 103L110 181L0 211L-110 172Z', '#61215225');
  c.restore(); stroke(face, 5);

  // Fringe, highlights and the accessory layer.
  if (group === 'Hills' && l.hat !== 'Beanie') {
    shape('M-62 88Q-58 54 -24 46L-29 29L-3 37L25 26L23 39Q64 48 63 90L45 79L43 93L29 82L14 99L13 84L-16 102L-12 83L-40 95L-36 79Z', low, 4);
    shape('M-50 69L-23 53L-15 47L-1 52L16 41L15 53L45 68L31 64L22 79L16 64L-1 83L4 63L-27 78L-20 63Z', fur);
  } else if (!smooth && !bird && l.hat !== 'Beanie') {
    shape('M-48 80Q-42 57 -23 51L-42 37Q-24 32 -6 44Q5 29 27 30L20 43L43 43L55 63Q43 70 13 68L16 76L0 71L-22 86L-20 72Z', fur, 4);
    shape('M-43 82L-21 59L-25 47L-2 54L20 37L11 48L33 47L24 55L44 65L15 72L-21 66Z', high);
    shape('M-47 81L-19 67L-23 84L-1 65Q29 76 54 63L38 82L23 76L14 82L2 74L-18 89Z', fur);
  }
  if (l.horns === 'Unicorn') {
    shape('M-13 60L0 11L13 60Q0 70 -13 60Z', gold, 4);
    stroke('M-8 50L9 44M-5 36L4 33', 3, '#bc6720');
  }
  c.save(); pivot(0, 53, -.12);
  switch (l.hat) {
    case 'Witch':
      shape('M-59 72Q-77 58 -31 49Q-20 9 26 13L48 35L20 30L31 49Q74 54 58 71Q-1 58 -59 72Z', '#4b3b73', 5);
      shape('M-31 49L-26 39Q0 32 26 40L31 49Q0 44 -31 49Z', accent, 2.5);
      star(-7, 42, 11, gold); star(20, 56, 5); break;
    case 'Top hat':
      shape('M-55 64Q-55 57 -32 53L-39 15Q1 8 39 15L32 53Q56 56 56 64Q1 73 -55 64Z', '#413963', 4);
      shape('M-31 54L-33 42H34L33 54Z', accent, 2);
      stroke('M-22 21H-3', 4, '#aaa4de'); dot(19, 48, 5, gold, 5, 2); break;
    case 'Headphones':
      pivot(0, 53, .12);
      stroke('M-85 117C-78 11 75 10 85 117', 13);
      stroke('M-85 117C-78 11 75 10 85 117', 6, accent);
      both(() => {
        dot(87, 121, 18, seam, 26, 4);
        dot(94, 120, 12, accent, 20, 3);
        stroke('M89 118L93 123L99 113', 3, cream);
      }); break;
    case 'Goggles':
      stroke('M-74 79Q-3 44 75 80', 13);
      both(() => {
        c.save(); pivot(26, 60, .2);
        dot(26, 60, 23, gold, 19, 4);
        dot(26, 60, 17, '#244072', 13, 2.5);
        shape('M11 62Q12 45 34 50L20 70Q13 68 11 62Z', '#60efff');
        stroke('M16 60L22 54', 4, '#fff'); dot(33, 65, 2, '#7bd8ff'); c.restore();
      }); break;
    case 'Crown':
      shape('M-29 63L-42 22L-14 39L0 13L15 38L42 22L29 63Z', gold, 4);
      shape('M-32 53H32L28 64H-28Z', '#ff913b', 3); dot(0, 52, 8, accent, 8, 3); star(-2, 49, 4); break;
    case 'Beanie':
      dot(0, 22, 13, silk, 13, 4);
      shape('M-47 57Q-32 22 0 27Q37 21 47 61Z', accent, 4);
      shape('M-54 52Q0 41 54 52V71Q0 60 -54 71Z', seam, 4);
      for (let i = -3; i <= 3; i++) { dot(i * 14, 56 + i*i*.3, 2, accent, 6); }
      star(3, 57, 10, gold); break;
    case 'Beret':
      stroke('M-8 32L-2 17', 7);
      shape('M-40 62Q-81 60 -47 35Q-26 18 25 34Q64 43 53 58Q2 49 -40 62Z', accent, 4);
      stroke('M-46 44L-30 37', 4, silk); star(35, 46, 10, gold); break;
    case 'Bow':
      shape('M44 70Q10 84 17 49L42 58Q67 31 71 52Q80 72 44 70Z', accent, 4); dot(41, 64, 9, silk, 8, 3); break;
    case 'Flower':
      for (let n = 0; n < 6; n++) { c.save(); pivot(-44, 56, n * Math.PI / 3); dot(-44, 43, 8, silk, 12, 2.5); c.restore(); }
      dot(-44, 56, 10, gold, 10, 3); break;
    case 'Sprout':
      stroke('M0 54Q6 32 -8 25', 4);
      shape('M0 39Q-31 47 -38 15Q-3 14 0 39M1 42Q7 13 32 24Q26 47 1 42', '#93ed66', 3);
      stroke('M-20 25L-4 37M5 40L18 31', 2, '#30774b'); break;
    case 'Moon':
      shape('M-38 35Q-54 59 -29 65Q-58 84 -66 59Q-68 37 -38 35Z', gold, 4); star(-30, 44, 12); break;
  }
  c.restore();

  // Eyes have individually posed lids, reflected light and pupils.
  both(side => {
    c.save();
    if (amphibian) c.translate(11, -19);
    else if (group === 'Owls' || group === 'Garden') {
      c.translate(36, 114); c.scale(1.15, 1.15); c.translate(-36, -119);
    } else if (feline) c.translate(3, -3);
    if (amphibian || group === 'Owls') {
      dot(36, 119, 31, amphibian ? high : low, 32);
      dot(36, 119, 28, amphibian ? low : cream, 29);
    }
    const smile = l.mood === 'Joy' || (l.mood === 'Wink' && side === 1);
    const asleep = l.mood === 'Dream' || (time > 0 && (time + .5) % 4.1 < .12);
    dot(58, 142, 12, '#ff708c99', 6);
    stroke('M53 143L56 139M60 144L63 140', 2, '#f86578');
    if (!custom && l.pattern === 'Freckles') { dot(47, 144, 2, dark); dot(57, 148, 2, dark); dot(65, 144, 2, dark); }
    if (smile || asleep) {
      const lid = smile ? 'M18 124Q34 100 53 122L61 115' : 'M16 120Q34 139 54 119L61 119';
      stroke(lid, 8, '#fff8ea80'); stroke(lid, 6);
      if (l.mood === 'Joy') star(57, 110, 5, cream);
    } else {
      const angry = l.mood === 'Grumpy';
      c.save();
      if (angry) c.clip(path('M10 115L63 93V150H10Z'));
      dot(36, 119, 23, '#fffbf4', 23, 3.8);
      if (l.mood === 'Amazed') { c.translate(12, 36); c.scale(.65, .67); }
      else if (l.mood === 'Blep') c.translate(4 * side, -2);
      dot(33, 119, 18, ink, 22);
      const iris = (side < 0) !== reflected ? leftEye : rightEye;
      dot(33, 121, 15, iris, 18);
      dot(33, 115, 15, '#3c266696', 13);
      dot(33, 132, 10, tint(iris, .6), 5);
      if (l.pupil === 'Hearts') shape('M33 112C24 99 12 113 33 129C54 113 42 99 33 112Z', ink);
      else if (l.pupil === 'Spark') star(33, 118, 14, ink);
      else dot(33, 117, l.pupil === 'Slit' ? 5 : 11, ink, 14);
      dot(33 - 7 * side, 108, 6, '#fff'); dot(33 + 8 * side, 122, 2.5, '#fff');
      c.restore();
      shape(angry ? 'M11 110L65 88L58 100L13 118Z' : 'M11 119Q11 90 42 94L67 91L57 101L65 102L58 111Q34 83 11 119Z', ink);
      if (angry) stroke('M16 104L42 87', 4);
      if (l.mood === 'Amazed') stroke('M20 88Q30 81 39 86', 3);
      if (feline) shape('M44 94L56 88L53 97Z', ink);
    }
    c.restore();
    if (feline) {
      stroke('M62 141L99 131M63 147L103 150M63 152L92 164', 2.4);
    } else if (!smooth && !bird && !rabbit && group !== 'Hills' && group !== 'Forest') {
      stroke('M73 144L87 142M70 149L85 154', 1.8, dark);
    }
  });

  if (bird) {
    const chirp = l.mood === 'Blep' || l.mood === 'Amazed' || l.mood === 'Joy' || l.mood === 'Grin';
    if (chirp) {
      shape('M-17 140Q-2 124 17 140Q0 187 -17 140Z', '#62213c', 4);
      dot(0, 154, 6, pink, l.mood === 'Blep' ? 10 : 5);
    }
    shape(chirp ? 'M-18 140Q-2 119 18 140L0 144Z' : 'M-18 140Q-2 120 18 140L0 161Z', gold, 4);
    if (!chirp) shape('M-12 141L0 155L4 140Z', '#ef7532');
    dot(-3, 134, 2.5, cream);
  } else {
    if (!smooth) {
      dot(0, 148, canine || group === 'Bears' ? 33 : 28, cream, canine || group === 'Bears' ? 24 : 18);
      if (group === 'Hills') {
        dot(0, 139, 20, pink, 12, 3);
        both(() => dot(8, 139, 3, dark, 4));
      } else {
        const nose = canine || group === 'Bears' || l.species === 'Koala' ? 1.32 : group === 'Cats' || rabbit ? .73 : 1;
        c.save(); c.translate(0, 136); c.scale(nose, nose);
        shape('M-11 -3Q-10 -10 0 -9Q10 -10 11 -3Q9 2 0 6Q-9 2 -11 -3Z', rabbit || feline ? pink : ink, 1.8);
        dot(-4, -5, 3.6, '#ffffffb0', 1.7); c.restore();
        stroke('M0 140V147', 2.5);
      }
    } else both(() => dot(5, 136, 1.9, dark));
    if (smooth && l.coat === 'Ink') dot(0, 151, 25, cream, 18);
    if (l.mood === 'Grumpy') stroke('M-11 156Q0 146 11 156', 3);
    else if (l.mood === 'Amazed') dot(0, 156, 7, dark, 9, 3);
    else if (l.mood === 'Joy' || l.mood === 'Grin') {
      shape('M-22 146Q0 154 22 146Q16 168 0 168Q-16 168 -22 146Z', '#5c2845', 3);
      shape('M-13 161Q0 151 13 161Q0 172 -13 161', pink);
      both(() => shape('M9 150L17 149L14 155Z', '#fff'));
      if (shark) both(() => shape('M0 151H8L4 157Z', cream));
    } else {
      if (l.mood === 'Blep') shape('M-7 149V159Q0 170 7 159V149Z', pink, 2.6);
      stroke('M-15 146Q-10 155 0 147Q10 155 15 146', 3);
      if (l.mood !== 'Dream' && l.mood !== 'Blep') {
        if (rabbit || group === 'Burrowers') shape('M-6 152L0 149L6 152V159H-6ZM0 150V159', '#fff', 1.6);
        else if (shark || group === 'Night') both(() => shape('M6 152L14 149L10 160Z', '#fff', 1.8));
        else if (!smooth && !canine) shape('M7 152L14 149L12 156Z', '#fff', 1.6);
      }
    }
  }
  c.restore();

  // Front paws. Pads turn towards the viewer independently when waving.
  both(side => {
    if (reaching && side === 1) return; // The paired portrait joins this shoulder to the other Chief's paw.
    const wave = l.pose === 'Paws up' || (l.pose === 'Wave' && side === 1);
    const shy = l.pose === 'Shy';
    c.translate(wave ? 87 : shy ? 32 : 61, (wave ? 183 : shy ? 173 : 218) + breath * 1.3);
    c.rotate(wave ? (.32 + .19 * Math.sin(time * 5)) : shy ? -.51 : -.12);
    const scale = wave ? .99 : shy ? .85 : .78;
    c.scale(scale, scale);
    shape(wave ? 'M-23 5C-31 -12 -18 -22 -11 -15C-9 -33 9 -33 11 -15C21 -22 32 -8 23 6Q22 26 0 26Q-24 26 -23 5Z'
      : 'M-23 5Q-26 -19 0 -20Q26 -19 23 6Q22 26 0 26Q-24 26 -23 5Z', cream, 4.8);
    shape('M-20 11Q-1 25 21 7Q17 24 -2 24Q-14 24 -20 11', '#ecc8af');
    if (wave) {
      for (const px of [-16, 0, 16]) dot(px, px ? -6 : -15, 5, pink, 6);
      shape('M-13 11C-15 7 -6 -3 0 -3C6 -3 15 7 13 11Q11 16 0 13Q-10 17 -13 11', pink);
    } else stroke('M-10 -18L-8 -11M10 -18L8 -11', 3, dark);
  });
  c.restore();
}

/** Colors run from the glow behind the portrait out into the night sky. */
export const scenes: Record<ChiefLook['scene'], [string, string, string]> = {
  Lagoon: ['#b6ffdd', '#26d6e8', '#2061bd'], Sorbet: ['#ffedac', '#ff8950', '#db2e66'],
  Honey: ['#fff9c7', '#ffdc47', '#f58328'], Mint: ['#ffffc2', '#79edab', '#007e91'],
  Cosmos: ['#90e3ff', '#8e83ff', '#382374'], Sakura: ['#fff0ef', '#ffa4cb', '#ab4aa0'],
};

/** Static trading card. No names, identifiers or numbers from a connected account. */
export function drawChiefCard(c: CanvasRenderingContext2D, look: ChiefLook) {
  const [a, b, d] = scenes[look.scene];
  c.save();
  c.scale(c.canvas.width / 900, c.canvas.height / 1080);
  const rect = (x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const text = (words: string, x: number, y: number, font: string, color: string, limit: number) => {
    c.fillStyle = color; c.font = font; c.fillText(words.toUpperCase(), x, y, limit);
  };
  rect(0, 0, 900, 1080, ink); rect(12, 12, 876, 1056, cream); rect(21, 21, 858, 1038, ink);
  c.save(); c.beginPath(); c.rect(30, 30, 840, 1020); c.clip();
  const sky = c.createRadialGradient(450, 546, 50, 450, 546, 630);
  sky.addColorStop(0, a); sky.addColorStop(.47, b); sky.addColorStop(1, d);
  c.fillStyle = sky; c.fillRect(30, 30, 840, 1020);
  c.save(); c.translate(450, 550);
  for (let i = 0; i < 30; i++) {
    c.rotate(Math.PI / 15); c.fillStyle = '#fff8e732'; c.fill(path('M0 0L-38 800H30Z'));
  }
  c.restore();
  for (let i = 0; i < 42; i++) {
    for (let j = 0; j < 34; j++) {
      const r = Math.hypot((i - 21) * 1.3, j - 19) - 22;
      if (r > 0) { c.beginPath(); c.arc(35 + i * 20, 35 + j * 20, r * .65, 0, Math.PI * 2); c.fillStyle = '#32104244'; c.fill(); }
    }
  }
  for (const [x, y, r] of [[720, 193, 40], [771, 250, 19], [125, 327, 35], [91, 367, 12], [161, 185, 24], [812, 456, 27]]) {
    c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = cream; c.fill(path('M0 -1Q.12 -.14 .75 0Q.12 .16 0 1Q-.12 .16 -.75 0Q-.12 -.14 0 -1')); c.restore();
  }
  c.fillStyle = '#fffcf0a6';
  for (let i = 0; i < 12; i++) {
    c.beginPath(); c.arc(75 * i, 803 + Math.round(50 * Math.sin(i * 3.5)), 103 + i % 3 * 19, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = ink; c.fill(path('M0 0H920V96L0 147Z'));
  text('FURRENCY', 56, 102, '82px Signs, sans-serif', gold, 448);
  c.textAlign = 'right'; text('★  CHIEF  ★', 839, 77, '47px Titles, sans-serif', cream, 258);
  drawChief(c, look, 451, 488, 758);
  c.fillStyle = ink; c.fill(path('M0 871L900 803V1080H0Z'));
  c.fillStyle = gold; c.fill(path('M-8 854L900 786V826L-8 893Z'));
  c.translate(453, 921); c.rotate(-.065); c.textAlign = 'center';
  text(look.name, 0, 39, '131px Signs, sans-serif', cream, 765);
  text(look.species, 0, 95, '900 40px Nunito, sans-serif', b, 735);
  c.restore(); c.restore();
}
