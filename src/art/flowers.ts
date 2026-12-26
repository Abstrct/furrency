import { h, svg } from '../core/dom';
import { kinIcon } from '../ui/portrait';

// Each cultivar has a different outline, so a ticket can be read by shape alone.
const ink = '#291934';
const paths = [
  'M0 9 Q-12-6-12-28 Q-11-46 1-45 Q16-44 11-23 Q8-8 0 9Z',
  '',
  'M0 0 Q-20-22 1-45 Q19-21 0 0Z',
  '',
  'M0 14 Q-28-10-6-34 L0-45 6-34 Q26-11 0 14Z',
];
const colors = ['#fff9e7', '#ff5572', '#ffcb25', '#52dffb', '#c895ff'];
const shade = ['#ffcf8c', '#d02d62', '#ef7927', '#3483e0', '#8455d7'];
const art: SVGSVGElement[] = [];

function head(type: number) {
  const n = [8, 0, 11, 0, 5][type];
  if (type === 1) return `
    <path fill="#de2857" d="M-34 2Q-31-29 0-42Q33-27 35 5L4 35Z"/>
    <path fill="#ff8890" d="M-35-32Q7-21 24 21Q-40 60-35-32Z"/>
    <path fill="#ff4a65" d="M-16 24Q-8-12 35-34Q42 38-5 32Q-14 31-16 24Z"/>
    <path fill="#e8295a" stroke="none" d="M-13 25Q16 24 31-7Q24 33-13 25Z"/>
    <path stroke="#ffd1a7" d="M-27-20L-23-8M23-17L12-8"/> `;
  if (type === 3) return `
    <path fill="#41c4f6" d="M-42 15Q-30 7-29-9Q-26-35-3-36Q23-38 29-10Q30 7 41 15Q25 32 0 29Q-33 29-42 15Z"/>
    <path fill="#86edff" d="M-20 14Q-14 3-16-7Q-16-27-1-34Q12-30 14-8Q14 6 21 15Q6 28-20 14Z"/>
    <path fill="#4759be" d="M-41 16Q-30 24-20 14Q-1 23 21 14Q31 23 41 15Q29 32-1 32Q-31 31-41 16Z"/>
    <path fill="#ffc639" d="M-6 21L11 21L11 32Q11 44 3 44Q-6 44-6 34Z"/>
    <path stroke="#d6fffc" d="M-7-14L-6-20"/> `;
  const petals = Array.from({ length: n }, (_, i) => `<g transform="rotate(${360 * i / n})">
    <path d="${paths[type]}" fill="${colors[type]}"/>
    <path stroke="none" fill="${shade[type]}" d="M0 0L-5-15L0-29L6-14Z"/>
    <path stroke="#fff" opacity=".65" stroke-width="3" d="M-5-25L-4-30"/></g>`).join('');
  const heart = type === 2 ? '#954333' : type === 4 ? '#ff5793' : '#ffc31f';
  return petals + `<circle r="${type === 2 ? 22 : 17}" fill="${heart}"/>
    <path fill="none" stroke="#ffd17e" d="M-8-5Q-4-10 3-9"/>
    <circle fill="white" stroke="none" cx="-8" cy="-4" r="3"/>
    <path stroke="#331430" stroke-width="3" opacity=".45" d="M1 8L2 8M9 4L10 4M-4 5L-3 5"/>`;
}

export function flowerArt(type: number): SVGSVGElement {
  if (!art[type]) art[type] = svg(`<svg viewBox="-50 -50 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"
    focusable="false" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">${head(type)}</svg>`, 'fl-petal');
  return art[type].cloneNode(true) as SVGSVGElement;
}

export function pot() {
  return svg(`<svg aria-hidden="true" viewBox="0 0 110 110" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">
    <path stroke="#215845" stroke-width="8" d="M55 86Q64 59 53 34"/>
    <path fill="#9ee852" d="M56 74Q30 84 15 51Q49 50 56 74Z"/>
    <path fill="#4bc585" d="M60 71Q66 42 99 49Q91 76 60 71Z"/>
    <path stroke="#277352" stroke-width="2.5" d="M51 73L33 61M58 74L83 57"/>
    <path fill="#e37742" d="M24 78L87 78L81 103H31Z"/>
    <path fill="#ffa75a" stroke="none" d="M39 101L34 83H71L67 101Z"/>
    <path fill="#ffcb7d" d="M19 74H92V84H19Z"/>
    <path stroke="#fff2ae" d="M25 78H45"/><path stroke="#d26442" d="M61 92H69M44 96H48"/>
  </svg>`, 'fl-pot');
}

/** The little shopkeeper is tucked into a real, layered paper bouquet. */
export function florist(blooms = [3,0,1,2,4], sky = false) {
  const bow = sky ? '#45e4ff' : '#fa5385';
  return h('div', { class: 'fl-florist', 'aria-hidden': 'true' },
    h('div', { class: 'fl-sunburst' }),
    kinIcon(8, 476, { seedFrom: 'florist' }),
    svg(`<svg class="fl-wrap" viewBox="0 0 340 160" aria-hidden="true" stroke="${ink}" stroke-linejoin="round" stroke-width="5">
      <path fill="#ffdda6" d="M53 30L129 130H191L276 23L172 67Z"/>
      <path fill="#ffb26f" d="M52 30L192 128L164 130L97 111Z"/>
      <path fill="#fdf0cc" d="M280 29L152 118L187 130L260 78Z"/>
      <path fill="${bow}" d="M165 109Q112 76 124 127Q129 147 164 118Q202 149 207 120Q209 87 165 109Z"/>
      <path fill="#ffbf2d" d="M155 105H178V124H155Z"/>
      <path fill="${bow}" d="M156 120L134 138H151L154 152L167 124L179 152L185 139L203 143L178 120Z"/>
    </svg>`),
    ...blooms.map((type, i) => h('span', { style: {
      left: (i * 72 / (blooms.length - 1) + 1) + '%', bottom: (13 + Math.abs(i-(blooms.length-1)/2) ** 2 * 1.65) + '%',
      transform: 'rotate(' + (i-(blooms.length-1)/2) * 15 + 'deg)', '--delay': i*75+'ms',
    } }, flowerArt(type))));
}
