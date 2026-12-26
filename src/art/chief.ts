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

export function drawChief(c: CanvasRenderingContext2D, l: ChiefLook, x: number, y: number, size: number, time = 0) {
  c.save();
  c.translate(x, y); c.scale(size / 267, size / 267); c.translate(0, -128);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = ink;
  const [fur, low, high] = coats[l.coat], accent = dyes[l.dye], iris = dyes[l.eyes];
  const dark = shade(low, .37), seam = shade(accent, .47), silk = tint(accent, .52);
  const group = species.get(l.species)?.family;
  const bird = group === 'Sky' || group === 'Owls' || l.species === 'Griffin' || l.species === 'Hippogriff';
  const smooth = group === 'Pond' || group === 'Scales' || group === 'Reef';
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

  // Back layer. Tail and wings have separate pivots from the floating head.
  c.save();
  pivot(-58, 204, .049 * Math.sin(time * 3.7));
  if (l.tail === 'Puff') {
    dot(-80, 201, 29, high, 27, 5); dot(-86, 195, 18, cream);
  } else if (l.tail === 'Curled') {
    const curl = 'M-45 222Q-111 223 -107 166C-105 112 -66 137 -88 158';
    stroke(curl, 25); stroke(curl, 16, low); stroke('M-110 173C-109 112 -66 137 -88 158', 12, fur);
  } else if (l.tail === 'Fin') {
    shape('M-32 223Q-110 223 -97 171Q-123 155 -118 126Q-94 130 -85 155Q-76 129 -54 137Q-56 157 -79 171Q-88 195 -42 194Z', fur, 5);
    stroke('M-110 139L-98 157M-89 174Q-90 199 -61 204', 5, high);
  } else if (l.tail !== 'None') {
    const tail = shape('M-32 232C-95 242 -122 202 -111 173L-119 181Q-126 144 -99 115Q-95 132 -85 141L-81 127Q-56 156 -61 179L-51 170Q-46 194 -32 232Z', fur, 5);
    c.clip(tail);
    shape('M-120 106L-59 100L-58 148L-77 161L-86 152L-98 164L-102 156L-128 175Z', cream);
    if (l.tail === 'Ringed') stroke('M-118 174Q-87 154 -61 170M-115 213Q-90 182 -62 185M-92 235Q-81 208 -66 204', 12, dark);
    if (l.tail === 'Plume') stroke('M-109 153Q-95 210 -57 224', 6, high);
    shape('M-112 167Q-96 222 -20 209V245H-126Z', '#34183b40');
  }
  c.restore();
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

  // Shoulders and collar. The seams stay anchored while the chest breathes.
  c.save(); c.translate(0, 239); c.scale(1, 1 + .023 * breath); c.translate(0, -239);
  const suit = l.outfit, plain = suit === 'Fluff', hoodie = suit === 'Hoodie' || suit === 'Sweater';
  const base = hoodie || suit === 'Bandana' ? accent : suit === 'Sailor' ? cream : '#3b3865';
  const torso = shape('M-39 156Q-81 165 -84 211Q-76 231 -49 232L-40 228L-38 238Q0 248 38 238L40 228L49 232Q76 231 84 211Q81 165 39 156Z', plain ? fur : base, 5);
  c.save(); c.clip(torso);
  shape('M-90 196Q-65 226 -47 213L-40 229Q-4 238 41 226L49 211Q74 223 87 194V250H-90Z', plain ? low : '#260f3844');
  both(() => {
    stroke('M43 209L39 228', 4);
    if (suit === 'Knight') {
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
  if (!plain && !hoodie) {
    dot(0, 198, 13, gold, 13, 3); dot(0, 198, 8, accent, 8, 2); star(-2, 195, 5);
  }
  c.restore();

  c.save();
  c.translate(0, 1.75 * breath);
  pivot(0, 142, (l.pose === 'Tilt' ? .12 : l.pose === 'Shy' ? -.065 : -.022) + .015 * Math.sin(time * 1.8));
  const ear = l.ears;
  both((side) => {
    pivot(50, 84, Math.pow(Math.max(0, Math.sin(time * 2.4 + side * .8)), 12) * .05);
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
  const face = smooth || bird || group === 'Bears' || group === 'Burrowers'
    ? 'M0 50C56 47 86 76 85 122Q85 183 0 184Q-85 183 -85 122C-86 77 -55 48 0 50Z'
    : 'M0 50Q72 47 78 104L91 97L85 121L99 114L88 140L98 139Q88 159 64 165L72 168Q52 181 0 184Q-53 181 -72 168L-64 165Q-88 159 -98 139L-88 140L-99 114L-85 121L-91 97L-78 104Q-73 46 0 50Z';
  c.save(); c.clip(shape(face, fur));
  shape('M-91 115Q-73 39 23 42Q71 52 80 103Q53 79 36 80L42 86Q-20 57 -91 115', high);
  if (l.pattern === 'Split') shape('M0 46H109V177H31Q4 139 13 103L4 110Z', dark);
  if (l.pattern === 'Blaze') shape('M-33 50Q-3 79 -27 147H27Q5 88 32 54Z', cream);
  both(() => {
    if (l.pattern === 'Stripes') shape('M9 50L25 49L13 88L15 72L8 76ZM45 50L61 67L40 85L45 76L37 78ZM62 98L90 78V96ZM63 115L88 105V118Z', dark);
    if (l.pattern === 'Spots') {
      for (const [a, b, r] of [[19, 73, 7], [46, 64, 6], [76, 89, 10], [64, 81, 4], [46, 92, 4], [75, 113, 7]]) {
        dot(a, b, r, dark, r * .76); if (r > 6) dot(a + 1, b, r / 2, low);
      }
    }
    if (l.pattern === 'Panda') {
      shape('M15 105Q31 69 71 80L63 85L75 87Q55 97 54 123Z', cream);
      shape('M9 119Q42 87 66 100L45 142L49 167L19 146Z', dark);
    }
    if (l.pattern === 'Mask' || group === 'Owls')
      shape('M-1 120Q18 77 50 90L90 80L75 120L80 118Q54 165 30 145L-1 142Z', group === 'Owls' ? cream : dark);
    if (!smooth) shape('M-1 142Q39 143 91 116L80 130L103 127V186H-1Z', cream);
  });
  if (l.pattern === 'Moon') {
    dot(0, 89, 13, cream); dot(5, 84, 12, fur);
    star(14, 94, 5);
  }
  shape('M-101 124Q-58 183 32 169Q79 161 91 103L110 181L0 211L-110 172Z', '#61215225');
  c.restore(); stroke(face, 5);

  // Fringe, highlights and the accessory layer.
  if (!smooth && !bird && l.hat !== 'Beanie') {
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
    const smile = l.mood === 'Joy' || (l.mood === 'Wink' && side === 1);
    const asleep = l.mood === 'Dream' || (time > 0 && (time + .5) % 4.1 < .12);
    dot(58, 142, 12, '#ff708c99', 6);
    stroke('M53 143L56 139M60 144L63 140', 2, '#f86578');
    if (l.pattern === 'Freckles') { dot(47, 144, 2, dark); dot(57, 148, 2, dark); dot(65, 144, 2, dark); }
    if (smile || asleep) {
      const lid = smile ? 'M18 124Q34 100 53 122L61 115' : 'M16 120Q34 139 54 119L61 119';
      stroke(lid, 8, '#fff8ea80'); stroke(lid, 6);
    } else {
      const angry = l.mood === 'Grumpy';
      c.save();
      if (angry) c.clip(path('M10 115L63 93V150H10Z'));
      dot(36, 119, 23, '#fffbf4', 23, 3.8);
      dot(33, 119, 18, ink, 22);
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
    }
    if (!smooth && !bird && group !== 'Hills') {
      stroke('M73 144L87 142M70 149L85 154', 1.8, dark);
    }
  });

  if (bird) {
    shape('M-18 140Q-2 120 18 140L0 161Z', gold, 4);
    shape('M-12 141L0 155L4 140Z', '#ef7532'); dot(-3, 134, 2.5, cream);
  } else {
    if (!smooth) {
      dot(0, 148, 28, cream, 18);
      if (group === 'Hills') {
        dot(0, 139, 20, pink, 12, 3);
        both(() => dot(8, 139, 3, dark, 4));
      } else {
        const nose = group === 'Bears' || l.species === 'Koala' ? 1.32 : group === 'Cats' || group === 'Long ears' ? .73 : 1;
        c.save(); c.translate(0, 136); c.scale(nose, nose);
        shape('M-11 -3Q-10 -10 0 -9Q10 -10 11 -3Q9 2 0 6Q-9 2 -11 -3Z', ink);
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
    } else {
      if (l.mood === 'Blep') shape('M-7 149V159Q0 170 7 159V149Z', pink, 2.6);
      stroke('M-15 146Q-10 155 0 147Q10 155 15 146', 3);
      if (l.mood !== 'Dream' && !smooth) shape('M7 152L14 149L12 156Z', '#fff', 1.6);
    }
  }
  c.restore();

  // Front paws. Pads turn towards the viewer independently when waving.
  both(side => {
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
