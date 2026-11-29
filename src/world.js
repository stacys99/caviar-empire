import * as T from '../vendor/three.module.js';

let seed = 178;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const material = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: .85, ...options });
const cube = new T.BoxGeometry();
export function box(parent, mat, x, y, z, w, h, d) {
  const mesh = new T.Mesh(cube, mat);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function surface(base, contrast, repeat) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0,0,size,size);
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = contrast[Math.floor(random()*contrast.length)];
    ctx.globalAlpha = .12 + random() * .38;
    ctx.fillRect(random()*size,random()*size,1+random()*5,1+random()*3);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.setScalar(repeat);
  map.anisotropy = 4;
  return map;
}
const wood = material(0x76523a), edge = material(0x272e28), bronze = material(0xe0bf7e,{metalness:.25,roughness:.44});
const walls = material(0xc6ba9e), roof = material(0x353a3a), glass = material(0x456571,{roughness:.2,metalness:.35});
const stone = material(0x7f796a);
function bench(scene) {
  const group = new T.Group();
  group.rotation.y = -.23;
  scene.add(group);
  const frame = new T.Group(), seat = new T.Group(), back = new T.Group();
  group.add(frame,seat,back);
  for (const x of [-.77,.77]) {
    for (const z of [-.23,.22]) box(frame,edge,x,.23,z,.09,.46,.09);
    box(seat,edge,x,.43,0,.10,.08,.57);
    box(back,edge,x,.73,-.28,.07,.63,.08);
  }
  box(seat,edge,0,.43,0,1.68,.07,.09);
  for (let i=0;i<4;i++) box(seat,wood,0,.48,-.24+i*.15,2.03,.07,.12);
  for (let i=0;i<3;i++) box(back,wood,0,.68+i*.125,-.3,2.03,.09,.07);
  return group;
}
function estate(scene) {
  const site = new T.Group();
  site.position.set(-1.7,0,-13);
  scene.add(site);
  const cleared = new T.Group(), built = new T.Group();
  site.add(cleared,built);
  built.visible = false;
  box(cleared,material(0x9c8d6c),0,.018,0,7.1,.035,6.2);
  for (const x of [-3.38,3.38]) {
    for (const z of [-2.88,2.88]) box(cleared,wood,x,.23,z,.12,.46,.12);
    box(cleared,wood,x,.26,0,.036,.035,5.76);
  }
  box(built,stone,0,.18,0,7.25,.36,6.35);
  box(built,walls,0,1.72,0,6.95,2.74,6);
  const sidingSeam = material(0xaaa087);
  for(let i=0;i<19;i++) box(built,sidingSeam,0,.41+i*.147,3.015,6.97,.016,.018);
  const cross = new T.Shape();
  cross.moveTo(-3.48,3.08);
  cross.lineTo(3.48,3.08);
  cross.lineTo(0,4.8);
  cross.closePath();
  const gable = new T.Mesh(new T.ExtrudeGeometry(cross,{depth:6,bevelEnabled:false}), walls);
  gable.position.z = -3;
  gable.castShadow = true;
  built.add(gable);
  for(const side of [-1,1]){
    const slope = box(built,roof,side*1.88,3.92,0,4.24,.14,6.75);
    slope.rotation.z = -side*.46;
  }
  box(built,edge,0,4.86,0,.11,.10,6.78);
  for (const x of [-2.23,2.23]) {
    box(built,edge,x,1.81,3.04,1.55,1.37,.10);
    box(built,glass,x,1.81,3.11,1.36,1.18,.05);
    box(built,edge,x,1.81,3.15,.065,1.20,.06);
    box(built,edge,x,1.81,3.15,1.38,.065,.06);
    box(built,wood,x,1.14,3.16,1.63,.085,.27);
  }
  box(built,edge,0,1.53,3.06,1.16,2.39,.13);
  box(built,wood,0,1.48,3.14,.98,2.24,.09);
  box(built,glass,0,1.96,3.2,.67,.8,.04);
  box(built,bronze,.35,1.31,3.22,.10,.06,.07);
  box(built,stone,0,.12,3.6,1.62,.24,1.05);
  box(built,wood,0,.24,3.35,1.58,.14,.61);
  box(built,stone,1.85,4.02,-1.65,.59,1.71,.65);
  box(built,edge,1.85,4.9,-1.65,.73,.14,.78);
  const parkBench = bench(site);
  const tent = new T.Group();
  const canvas = material(0x8a7050,{side:T.DoubleSide});
  const tentShape = new T.Shape();
  tentShape.moveTo(-1.55,.04);
  tentShape.lineTo(0,2.22);
  tentShape.lineTo(1.55,.04);
  tentShape.closePath();
  const tentShell = new T.Mesh(new T.ExtrudeGeometry(tentShape,{depth:3.3,bevelEnabled:false}),canvas);
  tentShell.position.z = -1.65;
  tentShell.castShadow = true;
  tent.add(tentShell);
  const door = new T.Mesh(new T.ShapeGeometry(tentShape),material(0x403a2d));
  door.scale.set(.53,.75,1);
  door.position.set(0,.025,1.665);
  tent.add(door);
  const tentParts = new T.Group();
  site.add(tentParts);
  const pegs = new T.Group(), poles = new T.Group(), groundsheet = new T.Group();
  tentParts.add(pegs,groundsheet,poles);
  for (const x of [-1.62,1.62]) for (const z of [-1.7,1.7]) box(pegs,wood,x,.12,z,.08,.24,.08);
  box(groundsheet,edge,0,.042,0,3.16,.04,3.36);
  for (const z of [-1.65,1.65]) {
    for (const side of [-1,1]) {
      const pole = box(poles,wood,side*.775,1.11,z,.067,2.68,.067);
      pole.rotation.z = side*.621;
    }
  }
  box(poles,wood,0,2.19,0,.075,.075,3.36);
  for (const x of [-1.62,1.62]) {
    for (const z of [-1.7,1.7]) box(tent,wood,x,.12,z,.08,.24,.08);
  }

  const apartment = apartments(6.5,3,2.35,stone);
  const mansion = apartments(8.1,2,3.15,walls);
  const grand = apartments(9.25,3,2.65,walls);
  const tower = apartments(6.65,10,1.96,glass);
  for (const [building,width,height] of [[mansion,8.15,6.5],[grand,9.3,8.15]]) {
    box(building,roof,0,height,0,width+.28,.25,6.1);
    box(building,stone,0,.12,2.97,2.57,.24,.29);
  }
  box(tower,edge,0,20.35,0,5.1,1.35,4);
  box(tower,bronze,0,21.45,0,.12,1.2,.12);
  const structures = [null,parkBench,tent,apartment,built,mansion,grand,tower];
  site.add(tent,apartment,mansion,grand,tower);
  const cut = new T.Plane(new T.Vector3(0,-1,0));
  const heights = [0,1.1,2.4,7.35,4.96,6.7,8.4,22];
  const clippedMaterials = new Map();
  for (const structure of structures.slice(3)) {
    structure.traverse(mesh => {
      if (!mesh.isMesh) return;
      if (!clippedMaterials.has(mesh.material)) {
        const copy = mesh.material.clone();
        copy.clipShadows = true;
        clippedMaterials.set(mesh.material,copy);
      }
      mesh.material = clippedMaterials.get(mesh.material);
    });
  }
  return ({stage},build) => {
    const construction = build?.pieces > 0;
    const visibleStage = construction ? stage + 1 : stage;
    const { pieces = 0, total = 1 } = build ?? {};
    const fraction = construction ? pieces / total : 1;
    cleared.visible = visibleStage <= 2 || fraction < 1;
    structures.forEach((structure,index) => { if (structure) structure.visible = index === visibleStage; });
    parkBench.children.forEach((part,index) => { part.visible = visibleStage !== 1 || !construction || pieces > index; });
    tentParts.visible = visibleStage === 2 && construction && pieces < total;
    tentParts.children.forEach((part,index) => { part.visible = fraction >= (index + 1) / 6; });
    tent.visible = visibleStage === 2 && (!construction || fraction >= 4/6);
    tentShell.scale.z = construction && visibleStage === 2 && fraction < 1 ? Math.min(1,fraction) : 1;
    door.visible = visibleStage !== 2 || !construction || fraction === 1;
    cut.constant = heights[visibleStage] * fraction;
    for (const material of clippedMaterials.values()) {
      material.clippingPlanes = visibleStage >= 3 && fraction < 1 ? [cut] : null;
    }
  };
}

function apartments(width, floors, rise, facade) {
  const group = new T.Group();
  const height = floors * rise;
  box(group,facade,0,height/2,0,width,height,5.7);
  const tower = floors > 5;
  const openings = tower ? 5 : 4;
  for (let floor=0;floor<floors;floor++) {
    const y = floor*rise;
    box(group,edge,0,y+.06,0,width+.1,.12,5.8);
    if (tower) continue;
    for (let bay=0;bay<openings;bay++) {
      const x = ((bay+.5)/openings-.5)*width;
      box(group,glass,x,y+rise*.62,2.88,width/openings*.59,rise*.54,.08);
      box(group,glass,x,y+rise*.62,-2.88,width/openings*.59,rise*.54,.08);
    }
  }
  if (tower) {
    for (let bay=0;bay<=openings;bay++) {
      const x = (bay/openings-.5)*width;
      box(group,edge,x,height/2,0,.11,height,5.83);
      box(group,edge,0,height/2,(bay/openings-.5)*5.7,width+.08,height,.105);
    }
  }
  box(group,edge,0,.85,2.94,1.2,1.7,.14);
  box(group,bronze,0,1.83,2.97,1.5,.09,.3);
  box(group,edge,0,height,0,width+.12,.15,5.82);
  return group;
}
function vegetation(scene) {
  const trunkGeo = new T.CylinderGeometry(.13,.24,1,7);
  const crownGeo = new T.IcosahedronGeometry(1,1);
  const trunk = new T.InstancedMesh(trunkGeo,material(0x534434),110);
  const foliage = surface('#c6cbb6',['#536447','#7a8b5d','#e4e4b1','#a2aa78'],2);
  const crowns = new T.InstancedMesh(crownGeo,material(0xffffff,{map:foliage}),880);
  const transform = new T.Object3D();
  const leaf = new T.Color();
  const levels = [0x475c35,0x617547,0x74834d,0x3c502f,0x556b38];
  for(let i=0;i<110;i++){
    const angle = random()*Math.PI*2;
    const radius = 19 + random()*53;
    const x = Math.cos(angle)*radius, z = Math.sin(angle)*radius;
    const height = 2.1 + random()*3.6;
    transform.position.set(x,height*.47,z);
    transform.rotation.set(.04,random()*6,.06);
    transform.scale.setScalar(height*.61);
    transform.scale.y = height;
    transform.updateMatrix();
    trunk.setMatrixAt(i,transform.matrix);
    for(let j=0;j<8;j++){
      const spread = j < 3 ? 1.15 + random()*.85 : .64 + random()*.57;
      const reach = j < 3 ? 2.2 : 3.85;
      transform.position.set(x+(random()-.5)*reach,height-.4+random()*2.55,z+(random()-.5)*reach);
      transform.rotation.set(random(),random()*6,random());
      transform.scale.set(spread,spread*(1.04+random()*.42),spread);
      transform.updateMatrix();
      crowns.setMatrixAt(i*8+j,transform.matrix);
      crowns.setColorAt(i*8+j,leaf.setHex(levels[Math.floor(random()*levels.length)]));
    }
  }
  trunk.castShadow = crowns.castShadow = true;
  trunk.receiveShadow = crowns.receiveShadow = true;
  scene.add(trunk,crowns);

  const blades = new T.BufferGeometry();
  blades.setAttribute('position',new T.Float32BufferAttribute([
    -.08,0,0, .06,0,0, .03,1,.08,
    -.02,0,-.07, -.02,0,.06, .06,.76,.09,
    -.08,0,-.04, .08,0,.05, -.09,.66,.02,
  ],3));
  blades.computeVertexNormals();
  const grass = new T.InstancedMesh(blades,material(0xffffff,{side:T.DoubleSide}),7800);
  let count = 0;
  for(let i=0;i<7800;i++){
    const x = (random()-.5)*69, z = (random()-.5)*64;
    if ((Math.abs(x+1.7)<3.65 && z<-9.95 && z>-16.1) || (Math.abs(x+1.7)<.85 && z>-10 && z<3)) continue;
    transform.position.set(x,.025,z);
    transform.rotation.set(0,random()*6.28,0);
    transform.scale.set(.35+random()*.38,.10+random()*.19,.55);
    transform.updateMatrix();
    grass.setMatrixAt(count,transform.matrix);
    grass.setColorAt(count++,leaf.setHex(levels[i%levels.length]));
  }
  grass.count = count;
  grass.receiveShadow = true;
  scene.add(grass);
}
function marker(scene, spot) {
  const group = new T.Group();
  group.position.set(spot.x,0,spot.z);
  scene.add(group);
  const base = new T.Mesh(new T.RingGeometry(.61,.66,36),new T.MeshBasicMaterial({color:0xe8c784,side:T.DoubleSide,transparent:true,opacity:.82}));
  base.rotation.x = -Math.PI/2;
  base.position.y = .044;
  group.add(base);
  const diamond = new T.Mesh(new T.OctahedronGeometry(.19),bronze);
  group.add(diamond);
  return { group, diamond, spot };
}
export function makeWorld(scene, spots) {
  scene.background = new T.Color(0xb4cbd5);
  scene.fog = new T.FogExp2(0xb3c3be,.024);
  scene.add(new T.HemisphereLight(0xe2f1ff,0x76724d,2.05));
  const sun = new T.DirectionalLight(0xffe2af,2.6);
  sun.position.set(-18,27,10);
  sun.target.position.set(0,0,-5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-23,far:68});
  sun.shadow.normalBias = .075;
  sun.shadow.bias = -.00025;
  scene.add(sun,sun.target);
  const ground = new T.Mesh(new T.PlaneGeometry(210,210),material(0xdad9b6,{map:surface('#596841',['#405137','#758451','#847d51','#a0966a'],53)}));
  ground.rotation.x = -Math.PI/2;
  ground.receiveShadow = true;
  scene.add(ground);
  const pathMaterial = material(0xffffff,{map:surface('#a49678',['#74684e','#d1bc92','#b6a788'],4)});
  const path = new T.Mesh(new T.PlaneGeometry(1.54,13.5),pathMaterial);
  path.rotation.x = -Math.PI/2;
  path.position.set(-1.7,.023,-3.4);
  path.receiveShadow = true;
  scene.add(path);
  for(let i=0;i<36;i++){
    const x = -1.7+(i%2 ? 1 : -1)*(.73+random()*.13);
    const rock = box(scene,stone,x,.034,-9.7+i*.365,.11+random()*.17,.065,.16+random()*.13);
    rock.rotation.y = random()*6;
  }
  vegetation(scene);
  const updateEstate = estate(scene);
  const markers = spots.map(spot => marker(scene,spot));
  const kiosk = new T.Group();
  box(kiosk, material(0x725033), -6,.65,-5,2.6,1.3,1.7);
  box(kiosk, material(0xe6c374), -6,1.35,-5,2.9,.15,1.9);
  box(kiosk, material(0x365f52), -6,2.65,-5,3,.22,2);
  for (const x of [-7.15,-4.85]) box(kiosk,material(0x463e31),x,2,-5,.13,1.3,.13);
  const studio = new T.Group();
  box(studio,material(0xa28c73),6,1.25,-10,2.9,2.5,2.6);
  box(studio,material(0x393b38),6,2.58,-10,3.2,.23,2.9);
  box(studio,material(0x51777b),6,1.4,-8.69,1.85,1.55,.05);
  const garden = new T.Group();
  const flowers = [0xf2d48a,0xad7474,0xd9a5aa].map(color => material(color));
  for (const z of [-3,-4.1,-5.2]) {
    box(garden,material(0x86684b),2.8,.16,z,1.75,.32,.85);
    for (let i=0;i<7;i++) {
      const shape = new T.Mesh(new T.SphereGeometry(.15,8,6),flowers[i % flowers.length]);
      shape.position.set(2.1+i*.23,.45,z+(i%2)*.26-.13);
      garden.add(shape);
    }
  }
  const beacon = new T.Group();
  box(beacon,material(0x2e302b),.9,.55,-3,.36,1.1,.36);
  const pearl = new T.Mesh(new T.SphereGeometry(.26,20,12),material(0xffd573,{emissive:0xaf6509,emissiveIntensity:.55}));
  pearl.position.set(.9,1.34,-3);
  beacon.add(pearl);
  scene.add(kiosk,studio,garden,beacon);
  function updateRewards(earned, holder) {
    kiosk.visible = earned.has('money');
    studio.visible = earned.has('mindset');
    garden.visible = earned.has('wellness');
    beacon.visible = holder;
  }
  return { markers, updateEstate, updateRewards };
}
export function makePlayer(scene) {
  const body = new T.Group();
  scene.add(body);
  const jacket = material(0x17191d), trousers = material(0x212729), skin = material(0xad7657);
  const hair = material(0x30231c), sole = material(0x252421);
  const dress = material(0xfff8ec);
  const trim = material(0xeedfc7);
  const flats = material(0xe4c7ab);
  function shape(parent, geometry, mat, x,y,z,w,h,d) {
    const mesh = new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const sphere = new T.SphereGeometry(1,16,12);
  const tube = new T.CapsuleGeometry(.5,1,5,10);
  const torso = shape(body,tube,jacket,0,1.26,0,.49,.32,.25);
  const hips = shape(body,sphere,trousers,0,.96,.015,.225,.18,.12);
  const blazerDetails = new T.Group();
  body.add(blazerDetails);
  const shirt = material(0xf3f1e9);
  const lapel = material(0x303239);
  const tie = material(0x858890);
  // Follow the capsule chest so the shirt, tie, and lapels stay flat against it.
  function chestDetail(points, mat, offset) {
    const outline = new T.Shape(points.map(([x,y]) => new T.Vector2(-x,y)));
    const geometry = new T.ShapeGeometry(outline);
    geometry.rotateY(Math.PI);
    const positions = geometry.getAttribute('position');
    for (let i=0;i<positions.count;i++) {
      const x = positions.getX(i) / .49;
      const cap = Math.max(0, Math.abs(positions.getY(i)-1.26)/.32-.5);
      const depth = Math.sqrt(Math.max(0,.25-x*x-cap*cap))*.25;
      positions.setZ(i,-depth-offset);
    }
    geometry.computeVertexNormals();
    return shape(blazerDetails,geometry,mat,0,0,0,1,1,1);
  }
  chestDetail([[-.08,1.455],[.08,1.455],[.075,1.34],[.057,1.22],[-.057,1.22],[-.075,1.34]],shirt,.009);
  chestDetail([[-.022,1.451],[.022,1.451],[.015,1.418],[-.015,1.418]],tie,.013);
  chestDetail([[-.012,1.418],[.012,1.418],[.019,1.31],[.024,1.235],[0,1.211],[-.024,1.235],[-.019,1.31]],tie,.013);
  for (const side of [-1,1]) {
    chestDetail([[side*.075,1.46],[side*.116,1.396],[side*.082,1.36],
      [side*.088,1.344],[side*.025,1.223],[side*.052,1.363]],lapel,.014);
  }
  for (const y of [1.173,1.095]) {
    shape(blazerDetails,sphere,lapel,0,y,-.128,.015,.014,.008);
  }
  const outfit = new T.Group();
  body.add(outfit);
  const skirt = new T.LatheGeometry([
    new T.Vector2(.345,.52), new T.Vector2(.342,.55),
    new T.Vector2(.294,.71), new T.Vector2(.245,.86),
    new T.Vector2(.202,1.04),
  ],48);
  const vertices = skirt.getAttribute('position');
  for (let i=0;i<vertices.count;i++) {
    const angle = Math.atan2(vertices.getX(i),vertices.getZ(i));
    const fullness = (1.04-vertices.getY(i))/.52;
    const pleat = 1 + Math.cos(angle*12)*.052*fullness;
    vertices.setX(i,vertices.getX(i)*pleat);
    vertices.setZ(i,vertices.getZ(i)*pleat);
  }
  skirt.computeVertexNormals();
  shape(outfit,skirt,dress,0,0,0,1,1,.78);
  shape(outfit,new T.CylinderGeometry(.205,.208,.06,32),trim,0,1.055,0,1,1,.78);
  for (const side of [-1,1]) {
    const bow = shape(outfit,sphere,trim,side*.066,1.065,.176,.075,.033,.027);
    bow.rotation.z = side*.4;
    const tail = shape(outfit,sphere,trim,side*.036,1.013,.174,.026,.064,.016);
    tail.rotation.z = side*.45;
  }
  shape(outfit,sphere,dress,0,1.059,.198,.031,.029,.023);
  shape(body,tube,skin,0,1.56,0,.13,.095,.13);
  shape(body,sphere,skin,0,1.71,-.012,.128,.158,.119);
  shape(body,sphere,hair,0,1.782,.014,.133,.099,.124);
  shape(body,sphere,hair,0,1.71,.071,.117,.108,.067);
  const legs = [], arms = [], sleeves = [], legwear = [], shoes = [], puffSleeves = [];
  const watch = new T.Group();
  const watchBand = material(0x282423);
  const watchCase = material(0xa9adb6,{ metalness:.6,roughness:.35 });
  for(const side of [-1,1]){
    const leg = new T.Group();
    leg.position.set(side*.113,.91,0);
    body.add(leg);
    legwear.push(shape(leg,tube,trousers,0,-.40,0,.196,.43,.19));
    shoes.push(shape(leg,sphere,sole,0,-.84,-.055,.095,.07,.157));
    legs.push(leg);
    const arm = new T.Group();
    arm.position.set(side*.243,1.43,0);
    arm.rotation.z = side*.15;
    body.add(arm);
    sleeves.push(shape(arm,tube,jacket,0,-.22,0,.132,.30,.14));
    puffSleeves.push(shape(arm,sphere,dress,0,-.055,0,.103,.113,.096));
    shape(arm,sphere,skin,0,-.525,0,.061,.083,.061);
    if (side === -1) {
      watch.position.set(0,-.452,0);
      arm.add(watch);
      shape(watch,new T.CylinderGeometry(.054,.054,.028,16),watchBand,0,0,0,1,1,1);
      shape(watch,sphere,watchCase,-.051,0,0,.014,.039,.037);
      shape(watch,sphere,shirt,-.063,0,0,.004,.028,.027);
      shape(watch,cube,tie,-.068,.006,0,.003,.022,.004);
      shape(watch,cube,lapel,-.069,-.002,.006,.003,.004,.016);
    }
    arms.push(arm);
  }
  const ponytail = shape(body,sphere,hair,0,1.59,.155,.078,.185,.077);
  ponytail.rotation.x = -.33;
  const flower = new T.Group();
  flower.position.set(.048,1.685,.173);
  flower.rotation.y = .34;
  body.add(flower);
  const petals = material(0xffd7df);
  for (let i=0;i<5;i++) {
    const angle = i * Math.PI * 2 / 5;
    const petal = shape(flower,sphere,petals,Math.cos(angle)*.026,Math.sin(angle)*.026,0,.023,.015,.010);
    petal.rotation.z = angle;
  }
  shape(flower,sphere,bronze,0,0,.010,.013,.013,.008);
  function setAppearance(appearance) {
    const girl = appearance === 'girl';
    ponytail.visible = girl;
    flower.visible = girl;
    body.scale.set(girl ? .86 : 1,girl ? .97 : 1,girl ? .90 : 1);
    outfit.visible = girl;
    blazerDetails.visible = !girl;
    watch.visible = !girl;
    torso.material = girl ? dress : jacket;
    hips.material = girl ? dress : trousers;
    sleeves.forEach(mesh => { mesh.material = girl ? skin : jacket; });
    legwear.forEach(mesh => { mesh.material = girl ? skin : trousers; });
    shoes.forEach(mesh => { mesh.material = girl ? flats : sole; });
    puffSleeves.forEach(mesh => { mesh.visible = girl; });
  }
  setAppearance('boy');
  return { body, legs, arms, setAppearance };
}
