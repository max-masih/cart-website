const catalog = {
  material: {
    label: 'Frame material',
    options: {
      aluminum: { name: 'Aluminum', color: '#a1b7b1', price: 195, load: 250 },
      steel: { name: 'Steel', color: '#597a6e', price: 230, load: 300 },
      wood: { name: 'Wood', color: '#b98252', price: 155, load: 200 },
      pvc: { name: 'PVC', color: '#d9dcd3', price: 115, load: 100 }
    }
  },
  wheel: {
    label: 'Wheel type',
    options: {
      swivel: { name: 'Swivel casters', price: 45, load: 250, radius: .14 },
      locking: { name: 'Locking casters', price: 65, load: 300, radius: .14 },
      pneumatic: { name: 'Pneumatic', price: 95, load: 300, radius: .21 }
    }
  },
  shelf: {
    label: 'Adjustable shelf layout',
    options: {
      cargo: { name: 'Cargo deck', price: 0, heights: [], height: 42 },
      single: { name: 'One shelf', price: 40, heights: [1.18], height: 48 },
      double: { name: 'Two shelves', price: 75, heights: [.9, 1.52], height: 54 },
      rails: { name: 'Open slide-on rails', price: 85, heights: [.9, 1.52], height: 54 }
    }
  },
  net: {
    label: 'Lower-deck netting',
    options: {
      none: { name: 'No netting', price: 0 },
      removable: { name: 'Removable netting', price: 25 }
    }
  },
  ramp: {
    label: 'Loading ramp',
    options: {
      none: { name: 'No ramp', price: 0 },
      included: { name: 'Add fold-down ramp', price: 45 }
    }
  }
};
const defaults = { material: 'aluminum', wheel: 'locking', shelf: 'double', net: 'none', ramp: 'none', height: 'auto' };
const state = { ...defaults };
const byId = id => document.getElementById(id);
const selected = key => catalog[key].options[state[key]];
for (const [key, group] of Object.entries(catalog)) {
  const field = document.createElement('fieldset');
  field.dataset.option = key;
  field.innerHTML = '<legend>' + group.label + '</legend><div class="choices"></div>';
  for (const [value, option] of Object.entries(group.options)) {
    const label = document.createElement('label');
    label.className = 'choice';
    const control = document.createElement('input');
    control.type = 'radio';
    control.name = key;
    control.value = value;
    control.addEventListener('change', () => {
      state[key] = value;
      render();
    });
    label.append(control);
    if (option.color) {
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.background = option.color;
      swatch.setAttribute('aria-hidden', 'true');
      label.append(swatch);
    }
    label.append(document.createTextNode(option.name));
    field.lastElementChild.append(label);
  }
  byId('choices').append(field);
}
function mode(guided) {
  byId('manual').hidden = guided;
  byId('guided').hidden = !guided;
  byId('manual-tab').setAttribute('aria-pressed', String(!guided));
  byId('guided-tab').setAttribute('aria-pressed', String(guided));
}
byId('manual-tab').onclick = () => mode(false);
byId('guided-tab').onclick = () => mode(true);
byId('edit').onclick = () => {
  mode(false);
  byId('manual-tab').focus();
};
byId('guided').addEventListener('input', () => {
  byId('recommendation').hidden = true;
  byId('edit').hidden = true;
});
const cargoProfiles = {
  bins: { shelf: 'rails', net: 'none', ramp: 'none', reason: 'Open rails let you slide compatible bins on and off.' },
  loose: { shelf: 'double', net: 'removable', ramp: 'none', reason: 'Two shelves organize supplies, and the netting helps contain loose items on the lower deck.' },
  bulky: { shelf: 'cargo', net: 'none', ramp: 'none', reason: 'An open cargo deck leaves room for bulky equipment.' },
  wheeled: { shelf: 'cargo', net: 'none', ramp: 'included', reason: 'The fold-down ramp leads directly onto the open cargo deck.' },
  mixed: { shelf: 'single', net: 'removable', ramp: 'none', reason: 'One shelf leaves space for larger items below, with netting for loose supplies.' }
};

const wheelReasons = {
  pneumatic: 'Pneumatic wheels suit uneven routes.',
  locking: 'Locking casters help hold the cart in place during frequent stops or loading.',
  swivel: 'Swivel casters help with tight turns indoors.'
};

function recommend({ cargo, load, surface, frequency, height }) {
  if (load === 'over') return null;
  let material = 'aluminum';
  if (load === 'heavy') material = 'steel';
  if (load === 'light' && frequency === 'rare' && surface !== 'outdoor') material = 'wood';

  let wheel = 'swivel';
  if (load === 'heavy' || frequency === 'daily' || cargo === 'wheeled' || surface === 'indoor') {
    wheel = 'locking';
  }
  if (surface === 'outdoor') wheel = 'pneumatic';

  const { reason, ...layout } = cargoProfiles[cargo];
  return {
    build: { ...layout, material, wheel, height },
    reasons: [reason, wheelReasons[wheel]]
  };
}

byId('guided').addEventListener('submit', event => {
  event.preventDefault();
  const answers = Object.fromEntries(new FormData(event.currentTarget));
  const recommendation = recommend(answers);
  const result = byId('recommendation');
  if (!recommendation) {
    result.textContent = 'Loads above 300 lb are outside this concept’s load targets. Your current build is still shown in the preview.';
  } else {
    Object.assign(state, recommendation.build);
    render();
    result.textContent = 'Recommendation applied. ' + recommendation.reasons.join(' ');
  }
  result.hidden = false;
  byId('edit').hidden = !recommendation;
});
const canvas = byId('cart');
const rotation = byId('rotation');
const rotationAngle = byId('rotation-angle');
let angle = Number(rotation.value) * Math.PI / 180;
let boxOut = false;
let boxExtension = 0;
let slideAnimation;
const slideButton = byId('slide');
const heightControl = byId('height');

heightControl.addEventListener('change', () => {
  state.height = heightControl.value;
  render();
});
slideButton.onclick = () => {
  boxOut = !boxOut;
  updateSlideButton();
  cancelAnimationFrame(slideAnimation);
  const target = boxOut ? .93 : 0;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    boxExtension = target;
    draw();
    return;
  }
  const from = boxExtension;
  const start = performance.now();
  function animate(now) {
    const progress = Math.min(1, (now - start) / 360);
    boxExtension = from + (target - from) * (1 - (1 - progress) ** 3);
    draw();
    if (progress < 1) slideAnimation = requestAnimationFrame(animate);
  }
  slideAnimation = requestAnimationFrame(animate);
};
function updateSlideButton() {
  slideButton.hidden = state.shelf !== 'rails';
  slideButton.textContent = boxOut ? 'Slide box in' : 'Slide box out';
  slideButton.setAttribute('aria-pressed', String(boxOut));
}
function overallHeight() {
  return state.height === 'auto'
    ? selected('shelf').height + (state.wheel === 'pneumatic' ? 3 : 0)
    : Number(state.height);
}
rotation.addEventListener('input', () => {
  const degrees = Number(rotation.value);
  angle = degrees * Math.PI / 180;
  rotationAngle.textContent = degrees + '°';
  rotation.setAttribute('aria-valuetext', degrees + ' degrees');
  draw();
});
function render() {
  for (const control of byId('choices').querySelectorAll('input')) {
    control.checked = state[control.name] === control.value;
  }
  const material = selected('material');
  const wheel = selected('wheel');
  const shelf = selected('shelf');
  const price = Object.keys(catalog).reduce((sum, key) => sum + selected(key).price, 0);
  const height = overallHeight();
  heightControl.value = state.height;
  if (state.shelf !== 'rails' && (boxOut || boxExtension > 0)) {
    cancelAnimationFrame(slideAnimation);
    boxOut = false;
    boxExtension = 0;
  }
  updateSlideButton();
  const specs = [
    ['Material', material.name], ['Wheels', wheel.name], ['Overall height', height + ' in'],
    ['Load target', Math.min(material.load, wheel.load) + ' lb'], ['Estimated total', '$' + price]
  ];
  byId('specs').innerHTML = specs.map(([label, value], index) =>
    '<div><dt>' + label + '</dt><dd' + (index === 4 ? ' class="price"' : '') + '>' + value + '</dd></div>'
  ).join('');
  byId('finish').textContent = material.name + ' · ' + shelf.name + ' · ' + (state.ramp === 'included' ? 'Fold-down ramp' : 'No ramp') +
    (state.net === 'removable' ? ' · Removable netting' : '');
  canvas.setAttribute('aria-label', material.name + ' storage cart with ' + wheel.name.toLowerCase() + ', ' + shelf.name.toLowerCase() + ' and ' + (state.ramp === 'included' ? 'a loading ramp' : 'no ramp') + (state.net === 'removable' ? ', with removable lower-deck netting' : ''));
  draw();
}
function draw() {
  drawScene(canvas, angle, drawCart);
}

function drawScene(canvas, angle, drawModel, modelWidth = 4.7, centerHeight = 1.15) {
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!ctx || !width || !height) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.scale(ratio, ratio);
  const glow = ctx.createRadialGradient(width * .5, height * .48, 10, width * .5, height * .48, Math.max(width, height) * .65);
  const theme = getComputedStyle(canvas);
  glow.addColorStop(0, theme.getPropertyValue('--scene-light').trim());
  glow.addColorStop(1, theme.getPropertyValue('--scene-dark').trim());
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / modelWidth, (height - 116) / 3.8);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const project = ([x,y,z]) => [width / 2 + scale * (c*x-s*z), height/2 - 12 + scale * (.43*(s*x+c*z)-.90*(y-centerHeight))];
  const depth = ([x,y,z]) => .90*(s*x+c*z)+.43*y;
  function line(a, b) {
    ctx.beginPath();
    ctx.moveTo(...project(a));
    ctx.lineTo(...project(b));
    ctx.stroke();
  }
  ctx.strokeStyle = theme.getPropertyValue('--scene-grid').trim();
  ctx.lineWidth = 1;
  for (let step = -4; step <= 4; step++) {
    const t = step * .62;
    line([t,0,-2.48],[t,0,2.48]);
    line([-2.48,0,t],[2.48,0,t]);
  }
  const faces = [];
  function face(points, color, thin = false) {
    faces.push({ points, color, thin, order: points.reduce((sum, point) => sum + depth(point), 0) / points.length });
  }
  function box(x, y, z, w, h, d, colors) {
    const a=[x,y,z], b=[x+w,y,z], e=[x,y,z+d], f=[x+w,y,z+d];
    const A=[x,y+h,z], B=[x+w,y+h,z], E=[x,y+h,z+d], F=[x+w,y+h,z+d];
    face([A,B,F,E], colors[0]);
    face(c >= 0 ? [e,f,F,E] : [a,b,B,A], colors[1]);
    face(s >= 0 ? [b,f,F,B] : [a,e,E,A], colors[2]);
  }
  drawModel(box, face, c);
  faces.sort((a,b)=>a.order-b.order);
  for (const surface of faces) {
    ctx.beginPath();
    surface.points.forEach((point,i) => i ? ctx.lineTo(...project(point)) : ctx.moveTo(...project(point)));
    ctx.closePath();
    ctx.fillStyle = surface.color;
    ctx.fill();
    ctx.strokeStyle = '#12261e80';
    ctx.lineWidth = .85;
    if (!surface.thin) ctx.stroke();
  }
}
function drawCart(box, face, c) {
  const frame = [selected('material').color, selected('material').color, selected('material').color];
  const deck = ['#a6bcaa','#536e63','#6f8b7c'];
  const wheel = selected('wheel');
  const uplift = wheel.radius * 2 + .13;
  const shelf = selected('shelf');
  const handleRise = (overallHeight() - 48) / 24 - (uplift - .41);
  const handleY = uplift + 1.71 + handleRise;
  const shelfScale = (handleY - uplift - .19) / 1.77;
  const shelfLevels = shelf.heights.map(y => y * shelfScale);
  box(-1.04,uplift,-.65,2.08,.12,1.3,deck);
  for (const x of [-.94,.84]) for (const z of [-.56,.46]) {
    const postHeight = x > 0 ? handleY - uplift - .04 : (shelfLevels.at(-1) || .12) + .12;
    box(x,uplift+.04,z,.1,postHeight,.1,frame);
    box(x-.025,wheel.radius*1.68,z-.03,.15,uplift-wheel.radius*1.68+.025,.16,frame);
    const cx=x+.05, cz=z+.05, r=wheel.radius;
    const ring = (t, offset, radius) => [cx+Math.cos(t)*radius,r+Math.sin(t)*radius,cz+offset];
    const outer = c >= 0 ? .074 : -.074;
    for (let i=0;i<18;i++) {
      const a=i*Math.PI/9, b=(i+1)*Math.PI/9;
      face([ring(a,-outer,r),ring(b,-outer,r),ring(b,outer,r),ring(a,outer,r)], i%2 ? '#142221' : '#202f2d');
      face([ring(a,outer,r),ring(b,outer,r),ring(b,outer,r*.57),ring(a,outer,r*.57)], '#283734');
    }
    face(Array.from({length:18},(_,i)=>ring(i*Math.PI/9,outer,r*.57)), '#a5b8ae');
    if (state.wheel === 'locking') box(x-.15,r*1.75,z+.045,.14,.055,.095,['#c9eb93','#72944b','#8aaf59']);
  }
  box(.84,handleY,-.56,.10,.10,1.12,frame);
  box(.85,handleY+.005,-.37,.111,.108,.75,['#263e35','#152a23','#1f352c']);
  for (const level of shelfLevels) {
    const y = uplift + level;
    if (state.shelf === 'rails') {
      for (const z of [-.49,.40]) {
        box(-1.04,y,z,1.96,.055,.09,deck);
        box(-1.04,y+.055,z < 0 ? z : z+.063,1.96,.035,.027,frame);
      }
    } else {
      box(-.98,y,-.60,1.96,.09,1.2,deck);
    }
  }
  if (state.shelf === 'rails') {
    const binX = -.87 - boxExtension;
    const binY = uplift + shelfLevels[0] + .055 - .23;
    box(binX,binY,-.40,1.05,.26,.80,['#70a4e5','#326cae','#477dbd']);
    box(binX-.02,binY+.23,-.46,1.10,.045,.92,['#a5c7f2','#3a6da6','#5c90cc']);
    box(binX-.029,binY+.13,-.18,.015,.045,.36,['#1d4c83','#153854','#245786']);
  }
  if (state.net === 'removable') {
    const base = uplift + .12;
    const top = base + Math.min(.36, (shelfLevels[0] || .56) - .15);
    const mesh = '#edab79';
    for (const z of [-.645,.645]) {
      for (let i = 0; i < 16; i++) {
        const x = -.96 + i * .12;
        for (const direction of [-1,1]) {
          const start = x + (direction < 0 ? .12 : 0);
          const end = start + direction * .12;
          face([[start,base,z],[start+.016,base,z],[end+.016,top,z],[end,top,z]], mesh, true);
        }
      }
      box(-.97,top,z-.012,1.96,.022,.024,[mesh,mesh,mesh]);
    }
  }
  if (state.ramp === 'included') {
    box(-1.065,uplift+.1,-.59,.058,.44,1.18,['#a6baa6','#657f71','#92a99b']);
    box(-1.08,uplift+.49,-.58,.084,.06,1.16,frame);
  }
}
new ResizeObserver(draw).observe(canvas);
render();

const furnitureMaterials = {
  oak: { name: 'Oak', price: 85, colors: ['#d1a274','#a5744b','#b8895d'] },
  walnut: { name: 'Walnut', price: 125, colors: ['#a67555','#70472f','#86593f'] },
  steel: { name: 'Steel', price: 95, colors: ['#92a6a3','#435c58','#667d78'] }
};

const furniture = {
  chair: {
    name: 'chair',
    basePrice: 45,
    width: 4.1,
    centerHeight: 1.02,
    options: {
      material: { label: 'Frame material', items: furnitureMaterials },
      base: { label: 'Chair base', items: {
        fixed: { name: 'Fixed legs', price: 0 },
        swivel: { name: 'Swivel pedestal', price: 65 }
      } },
      seat: { label: 'Upholstery', items: {
        wood: { name: 'Unupholstered', price: 0 },
        cushion: { name: 'Seat cushion only', price: 35, colors: ['#9bbfb5','#547c72','#729c8e'] },
        cloth: { name: 'Full cloth upholstery', price: 70, colors: ['#8eabc5','#496780','#6586a4'] },
        leather: { name: 'Full leather upholstery', price: 115, colors: ['#a96c4b','#61351f','#875031'] }
      } },
      back: { label: 'Backrest', items: {
        slat: { name: 'Slatted', price: 0, height: 34 },
        panel: { name: 'Solid panel', price: 20, height: 36 },
        tall: { name: 'High back', price: 30, height: 40 }
      } },
      arms: { label: 'Armrests', items: {
        none: { name: 'Armless', price: 0 },
        included: { name: 'With arms', price: 25 }
      } },
      rest: { label: 'Foot or thigh rest', items: {
        none: { name: 'No rest', price: 0 },
        foot: { name: 'Footrest', price: 25 },
        thigh: { name: 'Padded thigh rest', price: 45 }
      } }
    },
    questions: [
      { key: 'use', label: 'How will you use the chair?', choices: { dining: 'Dining', desk: 'Desk work', lounge: 'Reading or relaxing' } },
      { key: 'seat', label: 'What upholstery do you prefer?', choices: { wood: 'Unupholstered', cushion: 'Seat cushion only', cloth: 'Cloth seat and back', leather: 'Leather seat and back' } },
      { key: 'base', label: 'Should the chair swivel?', choices: { auto: 'Recommend a base', fixed: 'Keep it fixed', swivel: 'Let it swivel' } },
      { key: 'arms', label: 'Would you like armrests?', choices: { none: 'More room to slide under a table', included: 'Arm support' } },
      { key: 'finish', label: 'What finish suits the room?', choices: { oak: 'Light wood', walnut: 'Dark wood', steel: 'Metal' } }
    ],
    recommend({ use, seat, arms, finish, base }) {
      const backs = { dining: 'slat', desk: 'panel', lounge: 'tall' };
      const chairBase = base === 'auto' ? (use === 'desk' ? 'swivel' : 'fixed') : base;
      return {
        build: { material: finish, seat, back: backs[use], arms, base: chairBase },
        reason: chairBase === 'swivel'
          ? 'A swivel pedestal lets you turn in place. Your upholstery choice is applied to the preview.'
          : 'Fixed legs keep the chair facing forward. Your upholstery choice is applied to the preview.'
      };
    },
    specs(build, option) {
      return [['Seat height', '18 in'], ['Overall height', option('back').height + ' in'], ['Leg support', option('rest').name]];
    },
    model(box, build, option) {
      const frame = option('material').colors;
      const cushion = option('seat').colors;
      const fullyUpholstered = build.seat === 'cloth' || build.seat === 'leather';
      const swivel = build.base === 'swivel';
      const seat = .91;
      const height = option('back').height / 20;
      if (swivel) {
        const base = ['#778384','#303e40','#516163'];
        box(-.56,.05,-.08,1.12,.09,.16,base);
        box(-.08,.05,-.56,.16,.09,1.12,base);
        for (const [x,z] of [[-.54,-.065],[.41,-.065],[-.065,-.54],[-.065,.41]]) {
          box(x,0,z,.13,.10,.13,base);
        }
        box(-.105,.12,-.105,.21,.66,.21,base);
        box(-.24,.76,-.22,.48,.15,.44,base);
      }
      for (const x of [-.47,.37]) {
        const postBase = swivel ? seat : 0;
        box(x,postBase,-.43,.10,height-postBase,.10,frame);
        if (!swivel) box(x,0,.35,.10,seat,.10,frame);
        if (build.arms === 'included') {
          box(x,seat,.28,.10,.37,.10,frame);
          box(x-.015,seat+.33,-.42,.13,.08,.90,fullyUpholstered ? cushion : frame);
        }
      }
      box(-.49,seat,-.45,.98,.10,.93,frame);
      if (cushion) box(-.46,seat+.10,-.42,.92,fullyUpholstered ? .13 : .09,.87,cushion);
      if (build.rest !== 'none') {
        const thigh = build.rest === 'thigh';
        const restHeight = thigh ? .86 : .34;
        const restDepth = thigh ? .42 : .30;
        if (swivel && !thigh) {
          box(-.27,.27,-.06,.54,.07,.58,frame);
        } else {
          for (const x of [-.37,.30]) box(x,restHeight-.07,.36,.07,.07,restDepth+.13,frame);
        }
        box(-.38,restHeight,.46,.76,thigh ? .12 : .07,restDepth,thigh ? (cushion ?? ['#9bbfb5','#547c72','#729c8e']) : frame);
      }
      box(-.47,height-.12,-.44,.94,.12,.12,frame);
      if (fullyUpholstered) {
        const bottom = build.back === 'slat' ? 1.16 : 1.08;
        box(-.48,bottom,-.47,.96,height-bottom,.19,cushion);
      } else if (build.back === 'slat') {
        for (const x of [-.27,-.04,.19]) box(x,1.10,-.43,.08,height-1.13,.08,frame);
      } else {
        box(-.37,1.14,-.43,.74,height-1.20,.08,frame);
      }
    }
  },
  bed: {
    name: 'bed frame',
    basePrice: 95,
    width: 5.8,
    centerHeight: .77,
    options: {
      material: { label: 'Frame material', items: furnitureMaterials },
      size: { label: 'Mattress size', items: {
        twin: { name: 'Twin', price: 0, w: 38, l: 75 },
        full: { name: 'Full', price: 30, w: 54, l: 75 },
        queen: { name: 'Queen', price: 60, w: 60, l: 80 },
        king: { name: 'King', price: 105, w: 76, l: 80 }
      } },
      profile: { label: 'Platform height', items: {
        low: { name: 'Low · 10 in', price: 0, height: 10 },
        standard: { name: 'Standard · 14 in', price: 25, height: 14 },
        tall: { name: 'Tall · 18 in', price: 45, height: 18 }
      } },
      headboard: { label: 'Headboard', items: {
        none: { name: 'No headboard', price: 0 },
        slat: { name: 'Slatted', price: 55 },
        panel: { name: 'Solid panel', price: 75 },
        padded: { name: 'Upholstered headboard', price: 110 }
      } },
      storage: { label: 'Under-bed storage', items: {
        none: { name: 'Open underneath', price: 0 },
        drawers: { name: 'Two side drawers', price: 95 }
      } },
      stool: { label: 'Step stool', items: {
        none: { name: 'No step stool', price: 0 },
        included: { name: 'Add matching step stool', price: 45 }
      } }
    },
    questions: [
      { key: 'size', label: 'What mattress size do you need?', choices: { twin: 'Twin', full: 'Full', queen: 'Queen', king: 'King' } },
      { key: 'profile', label: 'What matters most for height?', choices: { low: 'Keep the bed low', standard: 'Mid-height platform', tall: 'More under-bed clearance' } },
      { key: 'headboard', label: 'What headboard do you prefer?', choices: { none: 'An open frame', slat: 'An airy, slatted look', panel: 'A solid panel', padded: 'A cushioned headboard' } },
      { key: 'storage', label: 'Do you need room for extra bedding?', choices: { none: 'Keep the space open', drawers: 'Add side drawers' } },
      { key: 'finish', label: 'What finish suits the room?', choices: { oak: 'Light wood', walnut: 'Dark wood', steel: 'Metal' } }
    ],
    recommend({ size, profile, headboard, storage, finish }) {
      const heights = { low: 'A 10-inch platform keeps the bed low.', standard: 'A 14-inch platform gives you a mid-height setup.', tall: 'An 18-inch platform leaves more space under the bed.' };
      const mattress = this.options.size.items[size].name;
      const storageNote = storage === 'drawers' ? ' Two side drawers give you a place to store spare bedding.' : '';
      return { build: { material: finish, size, profile, headboard, storage }, reason: 'Sized for a ' + mattress + ' mattress. ' + heights[profile] + storageNote };
    },
    specs(build, option) {
      const size = option('size');
      return [['Mattress fit', size.w + ' × ' + size.l + ' in'], ['Platform height', option('profile').height + ' in'], ['Step stool', build.stool === 'included' ? 'Included' : 'None']];
    },
    model(box, build, option) {
      const frame = option('material').colors;
      const slats = ['#c9ad8c','#8b7256','#a68c6d'];
      const size = option('size');
      const w = size.w / 28;
      const l = size.l / 28;
      const platform = option('profile').height / 28;
      const x = -w / 2;
      const z = -l / 2;
      for (const side of [x-.10,x+w]) {
        box(side,0,z-.08,.10,build.headboard === 'none' ? platform : platform+.90,.10,frame);
        box(side,0,z+l-.02,.10,platform,.10,frame);
        box(side,platform-.14,z-.04,.10,.16,l+.08,frame);
      }
      for (const end of [z-.10,z+l]) box(x,platform-.14,end,w,.16,.10,frame);
      for (let i = 0; i < 13; i++) box(x,platform-.045,z+.04+(l-.08)*i/13,w,.045,.10,slats);
      box(-.045,0,0,.09,platform-.05,.09,frame);
      if (build.headboard === 'slat') {
        for (let i = 1; i < 8; i++) box(x+w*i/8-.025,platform+.08,z-.08,.05,.74,.08,frame);
        box(x,platform+.80,z-.08,w,.10,.10,frame);
      }
      if (build.headboard === 'panel') box(x,platform+.15,z-.08,w,.70,.10,frame);
      if (build.headboard === 'padded') {
        const cloth = ['#a3a0c8','#5e598b','#7974a7'];
        for (let i = 0; i < 4; i++) {
          box(x+.02+i*w/4,platform+.12,z-.10,w/4-.026,.76,.18,cloth);
        }
      }
      if (build.storage === 'drawers') {
        for (let i = 0; i < 2; i++) {
          const front = z+.32+i*(l-.60)/2;
          const length = (l-.67)/2;
          const height = platform-.20;
          box(x-.13,.055,front,w*.46,height,length,frame);
          box(x-.16,.055+height*.42,front+length/2-.12,.035,.032,.24,['#a4b5b4','#485a5a','#6d8281']);
        }
      }
      if (build.stool === 'included') {
        const stoolX = x - .72;
        const stoolZ = z + l * .68;
        for (const dx of [.04,.48]) for (const dz of [.05,.48]) {
          box(stoolX+dx,0,stoolZ+dz,.07,.30,.07,frame);
        }
        box(stoolX,.30,stoolZ,.60,.08,.60,frame);
      }
    }
  }
};

function setupFurniture(key, product) {
  const panel = byId('panel-' + key);
  panel.append(byId('furniture-template').content.cloneNode(true));
  const find = selector => panel.querySelector(selector);
  const manual = find('.furniture-manual');
  const guided = find('.furniture-guided');
  const [manualButton, guidedButton] = panel.querySelectorAll('.switch button');
  const edit = guided.querySelector('button.light');
  const result = find('.furniture-result');
  const canvas = find('canvas');
  const rotation = find('.rotation input');
  const rotationLabel = find('.rotation label');
  const angleLabel = find('.rotation span');
  const fields = {};
  const build = {};
  const option = key => product.options[key].items[build[key]];
  find('.preview h2').textContent = product.name[0].toUpperCase() + product.name.slice(1) + ' preview';
  manual.querySelector('h2').textContent = 'Configure your ' + product.name;
  guided.querySelector('h2').textContent = 'Find your ' + product.name;
  rotation.id = key + '-rotation';
  rotationLabel.htmlFor = rotation.id;
  rotationLabel.textContent = 'Rotate ' + product.name;
  function makeSelect(parent, key, text, choices, placeholder) {
    const label = document.createElement('label');
    label.textContent = text;
    const select = document.createElement('select');
    select.name = key;
    if (placeholder) {
      select.required = true;
      select.add(new Option('Select an option', ''));
    }
    for (const [value, name] of Object.entries(choices)) select.add(new Option(name, value));
    label.append(select);
    parent.append(label);
    return select;
  }
  for (const [key, group] of Object.entries(product.options)) {
    const options = Object.fromEntries(Object.entries(group.items).map(([id, item]) => [id, item.name]));
    const select = makeSelect(manual, key, group.label, options, false);
    select.className = 'furniture-option';
    fields[key] = select;
    build[key] = select.value;
    select.addEventListener('change', () => {
      build[key] = select.value;
      clearRecommendation();
      renderFurniture();
    });
  }
  for (const question of product.questions) {
    makeSelect(find('.guided-questions'), question.key, question.label, question.choices, true);
  }
  function setMode(isGuided) {
    manual.hidden = isGuided;
    guided.hidden = !isGuided;
    manualButton.setAttribute('aria-pressed', String(!isGuided));
    guidedButton.setAttribute('aria-pressed', String(isGuided));
  }
  manualButton.onclick = () => setMode(false);
  guidedButton.onclick = () => setMode(true);
  edit.onclick = () => {
    setMode(false);
    manualButton.focus();
  };
  function clearRecommendation() {
    result.textContent = '';
    edit.hidden = true;
  }
  guided.addEventListener('input', clearRecommendation);
  guided.addEventListener('submit', event => {
    event.preventDefault();
    const recommendation = product.recommend(Object.fromEntries(new FormData(guided)));
    Object.assign(build, recommendation.build);
    renderFurniture();
    result.textContent = recommendation.reason + ' You can adjust any option under Build manually.';
    edit.hidden = false;
  });
  function drawFurniture() {
    drawScene(canvas, Number(rotation.value) * Math.PI / 180,
      box => product.model(box, build, option), product.width, product.centerHeight);
  }
  rotation.addEventListener('input', () => {
    angleLabel.textContent = rotation.value + '°';
    rotation.setAttribute('aria-valuetext', rotation.value + ' degrees');
    drawFurniture();
  });
  function renderFurniture() {
    for (const [key, select] of Object.entries(fields)) select.value = build[key];
    const price = Object.keys(build).reduce((sum, key) => sum + option(key).price, product.basePrice);
    const details = Object.keys(build).map(key => option(key).name);
    const specs = [
      ['Material', option('material').name],
      ...product.specs(build, option),
      ['Estimated total', '$' + price]
    ];
    find('dl').replaceChildren(...specs.map(([label, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      if (label === 'Estimated total') description.className = 'price';
      row.append(term, description);
      return row;
    }));
    find('.preview-foot span').textContent = details.join(' · ');
    canvas.setAttribute('aria-label', 'Configured ' + product.name + ': ' + details.join(', '));
    drawFurniture();
  }
  new ResizeObserver(drawFurniture).observe(canvas);
  renderFurniture();
}

for (const [key, product] of Object.entries(furniture)) setupFurniture(key, product);

const productBranding = {
  cart: { brand: 'Mover', label: 'Mobile storage configurator', product: 'cart' },
  chair: { brand: 'Seater', label: 'Chair configurator', product: 'chair' },
  bed: { brand: 'Sleeper', label: 'Bed frame configurator', product: 'bed frame' }
};
const tabs = [...document.querySelectorAll('.product-tabs button')];
function selectProduct(tab) {
  const key = tab.id.slice('tab-'.length);
  const { brand, label, product } = productBranding[key];
  document.body.dataset.product = key;
  byId('brand-product').textContent = brand;
  byId('product-label').textContent = label.toUpperCase();
  byId('product-title').textContent = 'Super ' + brand;
  byId('product-tagline').textContent = 'We build the ' + product + ' to suit your needs.';
  document.title = 'Super ' + brand + ' | ME553';
  for (const button of tabs) {
    const active = button === tab;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    byId(button.getAttribute('aria-controls')).hidden = !active;
  }
}
for (const [index, tab] of tabs.entries()) {
  tab.onclick = () => selectProduct(tab);
  tab.addEventListener('keydown', event => {
    const targets = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const next = tabs[targets[event.key]];
    selectProduct(next);
    next.focus();
  });
}
