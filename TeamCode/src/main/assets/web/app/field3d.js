// Three.js live 3D field + procedural goBILDA StarterBot (mecanum) model.
// Field coordinates: Pedro frame inches x 0..144 (red wall -> blue wall), y 0..144 (audience -> far).
// Three world: X = pedroX - 72, Z = 72 - pedroY (so +X is blue side, +Z is audience side),
// heading 0 faces +X (toward blue wall).
import * as THREE from "../vendor/three.module.min.js";
import { FIELD, ELEMENTS, COLUMNS, ALLIANCES, AUTO_WAYPOINTS, TEAM_AUTO_START } from "./fielddata.js";

const HALF = 72;
export function toWorld(x, y) {
  return new THREE.Vector3(x - HALF, 0, HALF - y);
}

function canvasLabel(text, { color = "#e8e9ec", size = 64, height = 80, bg = null } = {}) {
  // measure first so long labels are never clipped at the canvas edge
  const probe = document.createElement("canvas").getContext("2d");
  const font = `600 ${size}px Inter, system-ui, sans-serif`;
  probe.font = font;
  const pad = Math.round(size * 0.4);
  const width = Math.max(size * 2, Math.ceil(probe.measureText(text).width) + pad * 2);
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  const ctx = c.getContext("2d");
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height); }
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, width / 2, height / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData = { aspect: width / height };
  return tex;
}

function addLabel(parent, text, x, y, z, opts = {}) {
  const tex = canvasLabel(text, opts);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const scale = opts.scale || 9;
  const aspect = (tex.image && tex.image.width / tex.image.height) || 4;
  sprite.scale.set(aspect * scale, scale, 1);
  sprite.position.set(x, y, z);
  parent.add(sprite);
  return sprite;
}

function floorTexture() {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#101215";
  ctx.fillRect(0, 0, S, S);
  // alliance halves: red (left / x small) and blue (right / x large)
  const grad = ctx.createLinearGradient(0, 0, S, 0);
  grad.addColorStop(0, "rgba(239,68,68,0.13)");
  grad.addColorStop(0.48, "rgba(239,68,68,0.03)");
  grad.addColorStop(0.52, "rgba(59,130,246,0.03)");
  grad.addColorStop(1, "rgba(59,130,246,0.13)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  // tiles (12 in grids), heavier every 24 in column line
  for (let i = 0; i <= 12; i++) {
    const p = (i / 12) * S;
    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const p = (i / 6) * S;
    ctx.strokeStyle = "rgba(255,255,255,0.11)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(S / 2, 0); ctx.lineTo(S / 2, S); ctx.stroke();
  // column letters A..F on the audience side (canvas bottom = pedro y=0)
  ctx.font = "700 34px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  COLUMNS.forEach((col, idx) => {
    const x = ((idx + 0.5) / 6) * S;
    ctx.fillStyle = col.alliance === "red" ? "rgba(255,150,150,0.55)" : "rgba(150,190,255,0.55)";
    ctx.fillText(col.id, x, S - 34);
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.font = "700 54px Inter, system-ui, sans-serif";
    ctx.fillText(col.id, x, S / 2);
    ctx.font = "700 34px Inter, system-ui, sans-serif";
  });
  ctx.font = "600 22px Inter, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,150,150,0.75)";
  ctx.save(); ctx.translate(30, S / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("RED ALLIANCE", 0, 0); ctx.restore();
  ctx.fillStyle = "rgba(150,190,255,0.75)";
  ctx.save(); ctx.translate(S - 30, S / 2); ctx.rotate(Math.PI / 2); ctx.fillText("BLUE ALLIANCE", 0, 0); ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildField(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // floor plane mapped so canvas X = pedro x, canvas Y (top) = pedro y=144
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.95, metalness: 0.0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.width, FIELD.height), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // perimeter walls (low, translucent so the field stays visible)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x394150, transparent: true, opacity: 0.28, roughness: 0.8 });
  const wallH = 5;
  const wallSpecs = [
    [FIELD.width, wallH, 1, 0, wallH / 2, HALF],
    [FIELD.width, wallH, 1, 0, wallH / 2, -HALF],
    [1, wallH, FIELD.height, HALF, wallH / 2, 0],
    [1, wallH, FIELD.height, -HALF, wallH / 2, 0],
  ];
  for (const [w, h, d, x, y, z] of wallSpecs) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(x, y, z);
    group.add(mesh);
  }
  // alliance wall stubs (solid color strips)
  const stripMat = (color) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.6 });
  const redEdge = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, FIELD.height), stripMat(0xef4444));
  redEdge.position.set(-HALF, 1.2, 0); group.add(redEdge);
  const blueEdge = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, FIELD.height), stripMat(0x3b82f6));
  blueEdge.position.set(HALF, 1.2, 0); group.add(blueEdge);

  // floor edge alignment markers
  addLabel(group, "REAR WALL", 0, 1.6, -HALF - 4, { size: 46, color: "#8a9099", scale: 5 });
  addLabel(group, "AUDIENCE WALL", 0, 1.6, HALF + 4, { size: 46, color: "#8a9099", scale: 5 });

  // loading zones
  for (const a of Object.values(ALLIANCES)) {
    const L = a.loading;
    const geo = new THREE.PlaneGeometry(L.w, L.h);
    const mat = new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
    const plane = new THREE.Mesh(geo, mat);
    const c = toWorld(L.x + L.w / 2, L.y + L.h / 2);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(c.x, 0.06, c.z);
    group.add(plane);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(L.w, 0.1, L.h)),
      new THREE.LineBasicMaterial({ color: a.color }));
    edge.position.set(c.x, 0.1, c.z);
    group.add(edge);
    addLabel(group, "LOADING ZONE", c.x, 2.4, c.z, { size: 40, color: "#c4c8ce", scale: 3.6 });
  }

  // GARDEN apron + HIVE + CELLS ring
  const garden = ELEMENTS.find((e) => e.kind === "garden");
  if (garden) {
    const gc = toWorld(garden.x, garden.y);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(garden.r, garden.r, 0.25, 48),
      new THREE.MeshStandardMaterial({ color: 0x1f3d2c, roughness: 0.85, transparent: true, opacity: 0.85 }));
    disc.position.set(gc.x, 0.13, gc.z);
    group.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(garden.r - 0.6, garden.r, 48),
      new THREE.MeshBasicMaterial({ color: 0x3d7a52, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(gc.x, 0.27, gc.z);
    group.add(ring);
    addLabel(group, "GARDEN", gc.x, 1.6, gc.z + garden.r + 4, { size: 42, color: "#6ecb8f", scale: 4.4 });
  }
  const hive = ELEMENTS.find((e) => e.kind === "hive");
  if (hive) {
    const hc = toWorld(hive.x, hive.y);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(hive.r, hive.r * 1.08, hive.h, 6),
      new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.4, metalness: 0.35 }));
    body.position.set(hc.x, hive.h / 2, hc.z);
    group.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(hive.r * 0.55, hive.r * 0.7, 1.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x2a2115, roughness: 0.6 }));
    top.position.set(hc.x, hive.h + 0.6, hc.z);
    group.add(top);
    addLabel(group, "HIVE", hc.x, hive.h + 5, hc.z, { size: 58, color: "#f5c451", scale: 6 });
    // six CELLS petals around hive
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 5.5, 6),
        new THREE.MeshStandardMaterial({ color: 0xf0c05a, roughness: 0.5, metalness: 0.2 }));
      cell.position.set(hc.x + Math.cos(ang) * (hive.r + 5), 2.75, hc.z + Math.sin(ang) * (hive.r + 5));
      group.add(cell);
    }
  }
  // FLOWERS (scoring volumes)
  for (const f of ELEMENTS) {
    if (f.kind !== "flower") continue;
    const fc = toWorld(f.x, f.y);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, f.h, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c5d3b, roughness: 0.7 }));
    stem.position.set(fc.x, f.h / 2, fc.z);
    group.add(stem);
    const headMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(f.color), roughness: 0.35, metalness: 0.25 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(4.6, 20, 14), headMat);
    head.scale.y = 0.55; head.position.set(fc.x, f.h + 1.6, fc.z);
    group.add(head);
    const zone = new THREE.Mesh(new THREE.RingGeometry(f.r - 0.5, f.r, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(f.color), side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    zone.rotation.x = -Math.PI / 2; zone.position.set(fc.x, 0.08, fc.z);
    group.add(zone);
  }
  return group;
}

// Procedural goBILDA StarterBot (mecanum). Forward is +X. Origin on the floor at robot center.
function buildRobot() {
  const robot = new THREE.Group();
  const grey = new THREE.MeshStandardMaterial({ color: 0x8c939c, roughness: 0.45, metalness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 0.55, metalness: 0.4 });
  const green = new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.5, metalness: 0.3 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf5c451, roughness: 0.45, metalness: 0.3 });
  const black = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.8 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.2, 12.5), dark);
  chassis.position.y = 3.4;
  robot.add(chassis);
  // top plate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.5, 12.5), grey);
  plate.position.y = 4.75;
  robot.add(plate);

  // mecanum wheels at 4 corners; cylinder axis along Z (default CylinderGeometry is Y, rotate X 90)
  const wheelGroup = new THREE.Group();
  const wheels = [];
  const wheelPos = [
    [4.3, 3.0, 6.8], [4.3, 3.0, -6.8],
    [-4.3, 3.0, 6.8], [-4.3, 3.0, -6.8],
  ];
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.9 });
  const rollerMat = new THREE.MeshStandardMaterial({ color: 0x555c66, roughness: 0.6, metalness: 0.4 });
  for (const [x, y, z] of wheelPos) {
    const mount = new THREE.Group();
    mount.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 1.7, 20), wheelMat);
    tire.rotation.x = Math.PI / 2;
    mount.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.9, 12), rollerMat);
    hub.rotation.x = Math.PI / 2;
    mount.add(hub);
    // visible rollers (angled little bars around the circumference)
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.6, 6), rollerMat);
      roller.position.set(Math.cos(ang) * 2.95, Math.sin(ang) * 2.95, 0);
      roller.rotation.z = ang + Math.PI / 2;
      roller.rotation.x = 0;
      mount.add(roller);
    }
    wheelGroup.add(mount);
    wheels.push(mount);
  }
  robot.add(wheelGroup);

  // GripForce Gecko intake at the front (+X), low
  const intake = new THREE.Group();
  intake.position.set(7.6, 2.1, 0);
  const intakeBody = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.8, 11.5), green);
  intake.add(intakeBody);
  const intakeRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 10.5, 12), yellow);
  intakeRoller.rotation.x = Math.PI / 2;
  intakeRoller.position.set(0.7, -0.2, 0);
  intake.add(intakeRoller);
  robot.add(intake);

  // launcher at rear top: housing + flywheel (axis Z)
  const launcher = new THREE.Group();
  launcher.position.set(-3.2, 6.2, 0);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 5.2), grey);
  launcher.add(housing);
  const flywheel = new THREE.Group();
  flywheel.position.set(0, 0.9, 0);
  const wheelDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.1, 18), black);
  wheelDisc.rotation.x = Math.PI / 2;
  flywheel.add(wheelDisc);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.5, 1.25), yellow);
    spoke.rotation.z = (i / 3) * Math.PI;
    spoke.rotation.x = Math.PI / 2;
    flywheel.add(spoke);
  }
  launcher.add(flywheel);
  robot.add(launcher);

  // windmill CR servo feeder near launcher mouth
  const windmill = new THREE.Group();
  windmill.position.set(0.3, 5.0, 2.9);
  const wmHub = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.8, 10), grey);
  windmill.add(wmHub);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 0.5), green);
    arm.position.x = Math.cos((i / 3) * Math.PI * 2) * 1.5;
    arm.position.z = Math.sin((i / 3) * Math.PI * 2) * 1.5;
    arm.rotation.y = -(i / 3) * Math.PI * 2;
    windmill.add(arm);
  }
  robot.add(windmill);

  // control hub (blue) + battery (grey) + expansion hub on top
  const hub = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.5, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x1b3a8a, roughness: 0.5, metalness: 0.3 }));
  hub.position.set(2.6, 5.75, -3.0);
  robot.add(hub);
  const battery = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.6, metalness: 0.25 }));
  battery.position.set(-4.2, 5.8, 3.4);
  robot.add(battery);
  const servo = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), dark);
  servo.position.set(2.4, 5.7, 3.6);
  robot.add(servo);

  // flower intake servo arm + flap at front bottom
  const flowerArm = new THREE.Group();
  flowerArm.position.set(6.9, 4.8, 5.6);
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.8, 0.5), grey);
  armBar.position.y = -1.9;
  flowerArm.add(armBar);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 4.2),
    new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.5, metalness: 0.15 }));
  flap.position.y = -3.6;
  flowerArm.add(flap);
  robot.add(flowerArm);

  robot.userData = { wheels, intakeRoller, flywheel, windmill, flowerArm };
  return robot;
}

function buildTrail(scene) {
  const max = 900;
  const positions = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setDrawRange(0, 0);
  const mat = new THREE.LineBasicMaterial({ color: 0x6e79ff, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  scene.add(line);
  return { line, positions, geo, max };
}

function buildMarker(scene, color) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(9, 11, 32),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.16;
  group.add(ring);
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0); arrowShape.lineTo(-6, 3.2); arrowShape.lineTo(-6, -3.2); arrowShape.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.y = 0.2;
  group.add(arrow);
  group.userData.arrow = arrow;
  scene.add(group);
  return group;
}

const CAMERAS = {
  overview: { theta: -0.78, phi: 0.82, radius: 262, target: [0, 0, 0] },
  top: { theta: 0.0001, phi: 0.001, radius: 205, target: [0, 0, 0] },
  follow: { theta: -0.72, phi: 0.95, radius: 86, target: "robot" },
  driver: { theta: 0.0001, phi: 1.22, radius: 62, target: "robot" },
};

export class Field3D {
  constructor(container, { interactive = true } = {}) {
    this.container = container;
    this.onCameraChange = null;
    this.interactive = interactive;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0b0c);
    this.scene.fog = new THREE.FogExp2(0x0a0b0c, 0.0032);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = false;
    container.append(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 900);
    this.camState = { theta: CAMERAS.overview.theta, phi: CAMERAS.overview.phi, radius: CAMERAS.overview.radius, tx: CAMERAS.overview.target[0], ty: 0, tz: CAMERAS.overview.target[2] };
    this.camGoal = { ...this.camState };
    this.cameraMode = "overview";

    const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x1a1c20, 1.15);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(60, 120, 70);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6e79ff, 0.55);
    rim.position.set(-90, 40, -60);
    this.scene.add(rim);

    this.field = buildField(this.scene);
    this.robot = buildRobot();
    this.robot.visible = false;
    this.scene.add(this.robot);

    // ghost marker for chosen start pose
    this.startMarker = buildMarker(this.scene, 0x3ddc84);
    this.startMarker.visible = false;

    // auto waypoints (blue paths) as dots + captions
    this.waypoints = new THREE.Group();
    for (const wp of AUTO_WAYPOINTS) {
      const p = toWorld(wp.x, wp.y);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0x5ab8ff }));
      dot.position.set(p.x, 1.8, p.z);
      this.waypoints.add(dot);
      const label = addLabel(this.waypoints, wp.label, p.x, 7, p.z, { size: 40, color: "#9ecbff", scale: 4.6 });
      this.waypoints.add(label);
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.4, 24),
        new THREE.MeshBasicMaterial({ color: 0x5ab8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.12, p.z);
      this.waypoints.add(ring);
    }
    this.waypoints.visible = true;
    this.scene.add(this.waypoints);

    this.trail = buildTrail(this.scene);
    this.lastTrailCount = -1;
    this.showTrail = true;
    this.clock = new THREE.Clock();
    this.anim = { lf: 0, rf: 0, lb: 0, rb: 0, launcherVel: 0, windmillPower: 0, intakePower: 0, flowerServo: 0 };
    this.wheelAngles = [0, 0, 0, 0];
    this.extraMarkers = null;

    this._bindControls();
    this._resize = () => this.resize();
    this.ro = new ResizeObserver(this._resize);
    this.ro.observe(container);
    window.addEventListener("resize", this._resize);
    this.setCamera("overview", true);
    this.resize();
    this._frame = this._frame.bind(this);
    this._raf = requestAnimationFrame(this._frame);
  }

  _bindControls() {
    if (!this.interactive) return;
    const dom = this.renderer.domElement;
    let drag = null;
    dom.addEventListener("pointerdown", (e) => {
      dom.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, button: e.button, shift: e.shiftKey };
    });
    dom.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      if (drag.button === 2 || drag.shift) {
        // pan
        const panScale = this.camState.radius * 0.0016;
        const sinT = Math.sin(this.camState.theta), cosT = Math.cos(this.camState.theta);
        this.camGoal.tx -= (dx * cosT - dy * sinT * 0.6) * panScale;
        this.camGoal.tz -= (-dx * sinT - dy * cosT * 0.6) * panScale;
      } else {
        this.camGoal.theta -= dx * 0.006;
        this.camGoal.phi = Math.max(0.02, Math.min(1.48, this.camGoal.phi - dy * 0.005));
      }
      if (this.cameraMode !== "free") {
        this.cameraMode = "free";
        if (this.onCameraChange) this.onCameraChange("free");
      }
    });
    const end = () => { drag = null; };
    dom.addEventListener("pointerup", end);
    dom.addEventListener("pointercancel", end);
    dom.addEventListener("contextmenu", (e) => e.preventDefault());
    dom.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camGoal.radius = Math.max(38, Math.min(260, this.camGoal.radius * (1 + Math.sign(e.deltaY) * 0.09)));
    }, { passive: false });
  }

  setCamera(mode, silent = false) {
    const preset = CAMERAS[mode] || CAMERAS.overview;
    this.cameraMode = mode;
    this.camGoal.theta = preset.theta;
    this.camGoal.phi = preset.phi;
    this.camGoal.radius = preset.radius;
    if (preset.target !== "robot") {
      this.camGoal.tx = preset.target[0];
      this.camGoal.ty = preset.target[1];
      this.camGoal.tz = preset.target[2];
    }
    if (!silent && this.onCameraChange) this.onCameraChange(mode);
  }

  resize() {
    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 480;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Start pose marker. Pass null to hide. */
  setStartPose(pose, allianceOverride) {
    if (!pose) { this.startMarker.visible = false; return; }
    const alliance = pose.alliance || allianceOverride || (pose.x >= HALF ? "blue" : "red");
    const p = toWorld(pose.x, pose.y);
    this.startMarker.visible = true;
    this.startMarker.position.set(p.x, 0, p.z);
    this.startMarker.userData.arrow.rotation.z = -THREE.MathUtils.degToRad(pose.heading || 0);
    const color = alliance === "red" ? 0xef4444 : 0x5ab8ff;
    this.startMarker.traverse((o) => { if (o.material && o.material.color) o.material.color.setHex(color); });
  }

  setOverlays({ trail = true, waypoints = true } = {}) {
    this.showTrail = trail;
    this.waypoints.visible = waypoints;
  }

  /** Apply a live snapshot from /state. */
  update(state) {
    const tel = state.telemetry || {};
    this.anim.lf = tel.lf || 0; this.anim.rf = tel.rf || 0;
    this.anim.lb = tel.lb || 0; this.anim.rb = tel.rb || 0;
    this.anim.launcherVel = tel.launcherVel || 0;
    this.anim.windmillPower = tel.windmillPower || 0;
    this.anim.intakePower = tel.intakePower || 0;
    this.anim.flowerServo = tel.flowerServo || 0;
    this.anim.flowerExtended = !!tel.flowerExtended;

    const pose = state.pose || {};
    if (pose.valid) {
      const p = toWorld(pose.x, pose.y);
      this.robot.visible = true;
      this.robot.position.set(p.x, 0, p.z);
      const targetRot = -THREE.MathUtils.degToRad(pose.heading || 0);
      this.robot.rotation.y = targetRot;
      if (this.cameraMode === "follow" || this.cameraMode === "driver") {
        this.camGoal.tx = p.x; this.camGoal.tz = p.z;
      }
    } else {
      this.robot.visible = false;
    }
    this.applyTrail(state.trail);
  }

  applyTrail(trail) {
    if (!Array.isArray(trail) || trail.length === 0) {
      if (this.lastTrailCount !== 0) {
        this.trail.geo.setDrawRange(0, 0);
        this.lastTrailCount = 0;
      }
      return;
    }
    const n = Math.min(trail.length, this.trail.max);
    // show the most recent points
    const start = trail.length - n;
    const pos = this.trail.positions;
    for (let i = 0; i < n; i++) {
      const p = trail[start + i];
      if (!Array.isArray(p)) continue;
      pos[i * 3] = p[0] - HALF;
      pos[i * 3 + 1] = 1.4;
      pos[i * 3 + 2] = HALF - p[1];
    }
    this.trail.geo.setDrawRange(0, n);
    this.trail.geo.attributes.position.needsUpdate = true;
    this.lastTrailCount = n;
  }

  _frame() {
    this._raf = requestAnimationFrame(this._frame);
    const dt = Math.min(0.1, this.clock.getDelta());
    // smooth camera
    const k = 1 - Math.exp(-dt * 7);
    const c = this.camState, g = this.camGoal;
    c.theta += (g.theta - c.theta) * k;
    c.phi += (g.phi - c.phi) * k;
    c.radius += (g.radius - c.radius) * k;
    c.tx += (g.tx - c.tx) * k;
    c.ty += (g.ty - c.ty) * k;
    c.tz += (g.tz - c.tz) * k;
    const sinPhi = Math.sin(c.phi);
    this.camera.position.set(
      c.tx + c.radius * sinPhi * Math.cos(c.theta),
      c.ty + c.radius * Math.cos(c.phi) + 4,
      c.tz + c.radius * sinPhi * Math.sin(c.theta),
    );
    this.camera.lookAt(c.tx, c.ty + 4, c.tz);

    // animate robot mechanisms
    if (this.robot.visible) {
      const u = this.robot.userData;
      // mecanum spin: each wheel speed from its power; sign so forward power spins forward
      const speeds = [this.anim.lf, this.anim.rf, this.anim.lb, this.anim.rb];
      for (let i = 0; i < 4; i++) {
        this.wheelAngles[i] += speeds[i] * dt * 22;
        u.wheels[i].rotation.z = -this.wheelAngles[i];
      }
      u.flywheel.rotation.z += (this.anim.launcherVel / 100) * dt * 30;
      u.windmill.rotation.x += this.anim.windmillPower * dt * 14;
      u.intakeRoller.rotation.y += this.anim.intakePower * dt * 16;
      // servo position 0..1 mapped to arm angle
      const servo = Math.max(0, Math.min(1, this.anim.flowerServo));
      u.flowerArm.rotation.z = THREE.MathUtils.degToRad(70 - servo * 140);
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this.ro.disconnect();
    window.removeEventListener("resize", this._resize);
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) { if (m.map) m.map.dispose(); m.dispose(); }
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export { TEAM_AUTO_START };
