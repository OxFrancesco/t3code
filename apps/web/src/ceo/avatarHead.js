/* oxlint-disable t3code/no-untranslated-copy, t3code/no-raw-resize-observer -- shared with pages outside this app */
// His avatar as a 3D character; pass three.js in. The master copy is t3-custom-ui/assets/avatar-head.js
// in his Workflow repo. `fps` caps icons that stay on screen. Drawing stops without window focus.
export function createAvatarHead(
  container,
  { THREE, mood = "idle", onPoke, interactive = true, fps = 0 } = {},
) {
  const SKIN = 0xffdfc2,
    SHADE = 0xffb58c,
    BLUSH = 0xff9f94,
    DARK = 0x211819,
    MID = 0x3d2d2b,
    LIGHT = 0x6b4f46,
    FRAME = 0x161918;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // Icons get lighter meshes and no shadow map: at 20px nobody can tell.
  const small = !interactive;
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;outline:none";
  container.append(canvas);
  if (interactive) {
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "button");
    canvas.setAttribute("aria-label", "Your avatar. Press to say hello.");
    canvas.style.cursor = "grab";
    canvas.style.touchAction = "pan-y";
  } else canvas.setAttribute("aria-hidden", "true");

  const trash = [];
  const keep = (x) => (trash.push(x), x);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  camera.position.set(0, 0.16, 6.8);
  camera.lookAt(0, 0.12, 0);

  // A small photo studio to reflect: soft boxes left, right and above.
  {
    const studio = new THREE.Scene();
    const box = (color, power, w, h, x, y, z) => {
      const m = new THREE.Mesh(
        keep(new THREE.PlaneGeometry(w, h)),
        keep(
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(color).multiplyScalar(power),
            side: THREE.DoubleSide,
          }),
        ),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      studio.add(m);
    };
    studio.background = new THREE.Color(0x4a3f3c);
    box(0xfff4ea, 7, 4, 3, -4, 4.5, 4);
    box(0xffffff, 3.5, 1.2, 4, 5, 1.5, 3);
    box(0xcfe0ff, 4, 5, 2, 1, 5, -4);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = keep(pmrem.fromScene(studio, 0.03)).texture;
    scene.environmentIntensity = 0.42;
    pmrem.dispose();
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffd6bf, 2.28));
  const key = new THREE.DirectionalLight(0xfff5ea, 1.15);
  key.position.set(-1.5, 4.1, 4.4);
  if (!small) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 3.5;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.018;
    Object.assign(key.shadow.camera, {
      left: -1.7,
      right: 1.7,
      top: 1.7,
      bottom: -1.7,
      near: 2,
      far: 10,
    });
  }
  const rim = new THREE.DirectionalLight(0xbfd2ff, 1.5);
  rim.position.set(3.2, 2.2, -3.4);
  scene.add(key, rim);

  const body = new THREE.Group(); // moves and squashes
  const head = new THREE.Group(); // turns
  body.add(head);
  scene.add(body);
  const put = (geometry, material, cast = true, receive = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    head.add(mesh);
    return mesh;
  };

  // Face: a soft egg, fuller at the cheeks. `faceZ` is its exact front surface.
  const RX = 1.0,
    RY = 1.0,
    RZ = 0.95;
  const full = (y) => 1 + 0.055 * Math.exp(-(((y + 0.42) / 0.45) ** 2));
  const faceZ = (x, y) =>
    RZ *
    full(y / RY) *
    Math.sqrt(Math.max(0.02, 1 - (x / (RX * full(y / RY))) ** 2 - (y / RY) ** 2));
  const faceGeo = keep(new THREE.SphereGeometry(1, small ? 48 : 112, small ? 32 : 80));
  {
    const p = faceGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = full(p.getY(i));
      p.setXYZ(i, p.getX(i) * RX * f, p.getY(i) * RY, p.getZ(i) * RZ * f);
    }
    faceGeo.computeVertexNormals();
  }
  // Cheeks and the warm jaw are painted in the shader, so their edges stay sharp at any size.
  const skin = keep(
    new THREE.MeshPhysicalMaterial({
      color: SKIN,
      roughness: 0.62,
      sheen: 0.5,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xffa07a),
    }),
  );
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.uBlush = { value: new THREE.Color(BLUSH) };
    shader.uniforms.uShade = { value: new THREE.Color(SHADE) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFace = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vFace;\nuniform vec3 uBlush;\nuniform vec3 uShade;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float jaw = smoothstep(-0.5, -1.02, vFace.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uShade, jaw * 0.32);
        float cheek = length((vec2(abs(vFace.x), vFace.y) - vec2(0.6, -0.5)) / vec2(0.185, 0.115));
        float edge = max(fwidth(cheek), 0.05);
        diffuseColor.rgb = mix(diffuseColor.rgb, uBlush, (1.0 - smoothstep(1.0 - edge, 1.0 + edge, cheek)) * step(0.0, vFace.z) * 0.72);`,
      );
  };
  put(faceGeo, skin);
  const onFace = (mesh, x, y, out = 0) => {
    const z = faceZ(x, y);
    const n = new THREE.Vector3(x / RX ** 2, y / RY ** 2, z / RZ ** 2).normalize();
    mesh.position.set(x, y, z).addScaledVector(n, out);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    return mesh;
  };

  // Eyes: tall glossy pills that slide behind the lenses.
  const EYE_Y = -0.13;
  const pill = keep(new THREE.CapsuleGeometry(0.074, 0.2, small ? 6 : 20, small ? 16 : 48));
  const eyeMat = keep(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b1213,
      roughness: 0.3,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
    }),
  );
  const eyes = [-0.36, 0.36].map((x) => {
    const eye = put(pill, eyeMat, false);
    eye.userData.x = x;
    return eye;
  });

  // Extruded shapes come faceted. This rounds their bevels and keeps edges sharper than `crease`.
  const smooth = (geo, crease = 0.72) => {
    const p = geo.attributes.position,
      n = new Float32Array(p.count * 3),
      faces = [],
      at = new Map();
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3();
    const id = (i) =>
      `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1).sub(a);
      c.fromBufferAttribute(p, i + 2).sub(a);
      const area = b.clone().cross(c);
      const face = { area, unit: area.clone().normalize() };
      faces.push(face);
      for (let k = 0; k < 3; k++) {
        const key = id(i + k);
        if (!at.has(key)) at.set(key, []);
        at.get(key).push(face);
      }
    }
    for (let i = 0; i < p.count; i++) {
      const own = faces[Math.floor(i / 3)];
      a.set(0, 0, 0);
      for (const f of at.get(id(i))) if (f.unit.dot(own.unit) > crease) a.add(f.area);
      a.normalize().toArray(n, i * 3);
    }
    geo.setAttribute("normal", new THREE.BufferAttribute(n, 3));
    return geo;
  };
  // A closed outline through corner points, each rounded by its own radius.
  const outline = (points, path) => {
    const n = points.length,
      v = (i) => new THREE.Vector2(points[(i + n) % n][0], points[(i + n) % n][1]);
    for (let i = 0; i < n; i++) {
      const p = v(i),
        r = points[i][2];
      const from = p.clone().add(
          v(i - 1)
            .sub(p)
            .setLength(r),
        ),
        to = p.clone().add(
          v(i + 1)
            .sub(p)
            .setLength(r),
        );
      if (i === 0) path.moveTo(from.x, from.y);
      else path.lineTo(from.x, from.y);
      const k = 0.56; // close to a circle's arc
      path.bezierCurveTo(
        from.x + (p.x - from.x) * k,
        from.y + (p.y - from.y) * k,
        to.x + (p.x - to.x) * k,
        to.y + (p.y - to.y) * k,
        to.x,
        to.y,
      );
    }
    path.closePath();
    return path;
  };
  // Glasses: thick frames, wider at the top, bent around the face.
  const frameMat = keep(
    new THREE.MeshPhysicalMaterial({
      color: FRAME,
      roughness: 0.34,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
    }),
  );
  const lensMat = keep(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      envMapIntensity: 1.6,
    }),
  );
  const CX = 0.395,
    FZ = 1.02,
    bend = (geo, dx, dz) => {
      const p = geo.attributes.position,
        n = geo.attributes.normal,
        v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + dx,
          y = p.getY(i) + EYE_Y;
        p.setXYZ(i, x, y, p.getZ(i) + dz + FZ - 0.33 * x * x - 0.06 * y * y);
        // Turn the normals with the surface, so the flat front stays free of triangle edges.
        v.fromBufferAttribute(n, i);
        v.set(v.x + 0.66 * x * v.z, v.y + 0.12 * y * v.z, v.z).normalize();
        n.setXYZ(i, v.x, v.y, v.z);
      }
      return geo;
    };
  const curves = small ? 8 : 28;
  for (const side of [-1, 1]) {
    const flip = (pts) => pts.map(([x, y, r]) => [x * side, y, r]);
    const hole = flip([
      [-0.268, 0.158, 0.13],
      [0.3, 0.186, 0.14],
      [0.238, -0.212, 0.19],
      [-0.222, -0.212, 0.165],
    ]);
    const shape = outline(
      flip([
        [-0.335, 0.218, 0.13],
        [0.378, 0.256, 0.12],
        [0.298, -0.267, 0.235],
        [-0.278, -0.267, 0.21],
      ]),
      new THREE.Shape(),
    );
    shape.holes.push(outline(hole, new THREE.Path()));
    put(
      keep(
        bend(
          smooth(
            new THREE.ExtrudeGeometry(shape, {
              depth: 0.05,
              bevelEnabled: true,
              bevelSize: 0.014,
              bevelOffset: -0.006,
              bevelThickness: 0.016,
              bevelSegments: small ? 2 : 6,
              curveSegments: curves,
            }),
          ),
          side * CX,
          -0.025,
        ),
      ),
      frameMat,
      false,
    );
    if (!small) {
      const lens = new THREE.ShapeGeometry(outline(hole, new THREE.Shape()), curves);
      bend(lens, side * CX, 0.01);
      put(keep(lens), lensMat, false, false).renderOrder = 2;
    }
    const arm = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.735, EYE_Y + 0.17, FZ - 0.17),
      new THREE.Vector3(side * 0.9, EYE_Y + 0.17, 0.66),
      new THREE.Vector3(side * 1.05, EYE_Y + 0.16, 0.25),
      new THREE.Vector3(side * 1.06, EYE_Y + 0.12, -0.15),
    ]);
    put(keep(new THREE.TubeGeometry(arm, small ? 12 : 48, 0.042, small ? 8 : 20)), frameMat, false);
  }
  const bridge = new THREE.CatmullRomCurve3(
    [
      [-0.13, 0.13],
      [-0.05, 0.152],
      [0.05, 0.152],
      [0.13, 0.13],
    ].map(([x, y]) => new THREE.Vector3(x, EYE_Y + y, FZ + 0.005 - 0.33 * x * x)),
  );
  put(keep(new THREE.TubeGeometry(bridge, small ? 8 : 32, 0.036, small ? 8 : 20)), frameMat, false);

  // Hair. `hairline` is the elevation where it ends, all the way round the head.
  const PART = 0.2; // the parting sits a little to one side
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const hairline = (az) => {
    const a = Math.abs(wrap(az));
    const s = THREE.MathUtils.smoothstep;
    return 0.6 - 0.52 * s(a, 0.25, 1.15) - 0.42 * s(a, 1.05, 1.5) - 0.2 * s(a, 1.7, 2.6);
  };
  const at = (az, el, r) =>
    new THREE.Vector3(
      Math.sin(az) * Math.cos(el) * RX * r,
      Math.sin(el) * RY * r,
      Math.cos(az) * Math.cos(el) * RZ * r,
    );
  const hairMat = keep(
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.58,
      sheen: 0.35,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xb98a78),
      side: THREE.DoubleSide,
    }),
  );
  const tones = [DARK, MID, LIGHT].map((c) => new THREE.Color(c));
  const strands = { position: [], color: [], index: [] };
  const push = (v, c, dim) => {
    strands.position.push(v.x, v.y, v.z);
    strands.color.push(c.r * dim, c.g * dim, c.b * dim);
  };
  // The scalp: rows run from the hairline to the crown, so its edge is a clean curve.
  {
    const A = small ? 48 : 192,
      R = small ? 10 : 32;
    for (let j = 0; j <= R; j++)
      for (let i = 0; i <= A; i++) {
        const az = (i / A) * Math.PI * 2,
          low = hairline(az) + 0.05,
          t = j / R;
        push(
          at(az, low + (Math.PI / 2 - low) * t, 1.0 + 0.075 * Math.min(1, t * 7)),
          tones[0],
          0.85,
        );
      }
    for (let j = 0; j < R; j++)
      for (let i = 0; i < A; i++) {
        const k = j * (A + 1) + i;
        strands.index.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1);
      }
  }
  const LEN = small ? 12 : 30,
    ROUND = small ? 8 : 14;
  // One lock: a leaf that starts thick, follows the head and ends in a point.
  const lock = (points, width, tone, { flat = 0.36, tip = 1.12 } = {}) => {
    const curve = new THREE.CatmullRomCurve3(points),
      base = strands.position.length / 3;
    const q = new THREE.Vector3(),
      tan = new THREE.Vector3(),
      up = new THREE.Vector3(),
      side = new THREE.Vector3(),
      v = new THREE.Vector3();
    for (let i = 0; i <= LEN; i++) {
      const t = i / LEN;
      curve.getPoint(t, q);
      curve.getTangent(t, tan);
      up.copy(q).normalize();
      side.crossVectors(tan, up).normalize();
      up.crossVectors(side, tan).normalize();
      const w =
        width * Math.min(1, 0.4 + t * 2.4) * Math.pow(Math.max(0, 1 - Math.pow(t, 1.9)), 0.85) +
        0.0008;
      const dim = 0.74 + (tip - 0.74) * Math.pow(t, 0.8);
      for (let j = 0; j < ROUND; j++) {
        const s = (j / ROUND) * Math.PI * 2,
          h = Math.sin(s);
        v.copy(q)
          .addScaledVector(side, Math.cos(s) * w)
          .addScaledVector(up, Math.sign(h) * Math.pow(Math.abs(h), 1.25) * w * flat);
        push(v, tones[tone], dim);
      }
    }
    for (let i = 0; i < LEN; i++)
      for (let j = 0; j < ROUND; j++) {
        const k = base + i * ROUND + j,
          l = base + i * ROUND + ((j + 1) % ROUND);
        strands.index.push(k, l, k + ROUND, l, l + ROUND, k + ROUND);
      }
  };
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = THREE.MathUtils.lerp;
  // Locks leave the parting and sweep round the head, away from it.
  const sweep = (az, from, to, swirl, width, tone, lift, flick) => {
    const dir = wrap(az - PART) < 0 ? -1 : 1,
      pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      pts.push(
        at(
          az + dir * swirl * (t * 0.45 + t * t * 0.55),
          mix(from, to, Math.pow(t, 1.25)),
          1.05 + lift * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) + flick * t ** 4,
        ),
      );
    }
    lock(pts, width, tone);
  };
  const ring = (count, tone, { from, above, swirl, width, lift, flick, shift = 0 }) => {
    for (let i = 0; i < count; i++) {
      const az = PART + ((i + 0.5 + shift) / count) * Math.PI * 2 + (rnd() - 0.5) * 0.09;
      const end = az + (wrap(az - PART) < 0 ? -1 : 1) * swirl;
      sweep(
        az,
        from + (rnd() - 0.5) * 0.08,
        hairline(end) + above + (rnd() - 0.5) * 0.12,
        swirl * (0.85 + rnd() * 0.3),
        width * (0.9 + rnd() * 0.25),
        tone,
        lift,
        flick * (0.6 + rnd() * 0.8),
      );
    }
  };
  ring(26, 0, { from: 0.98, above: -0.06, swirl: 0.36, width: 0.2, lift: 0.07, flick: 0.0 });
  ring(22, 1, {
    from: 1.12,
    above: 0.2,
    swirl: 0.46,
    width: 0.215,
    lift: 0.13,
    flick: 0.03,
    shift: 0.3,
  });
  ring(18, 2, {
    from: 1.26,
    above: 0.47,
    swirl: 0.6,
    width: 0.235,
    lift: 0.2,
    flick: 0.1,
    shift: 0.1,
  });
  ring(9, 2, {
    from: 1.42,
    above: 0.78,
    swirl: 0.75,
    width: 0.25,
    lift: 0.22,
    flick: 0.05,
    shift: 0.4,
  });
  // Short spikes that break the outline on top.
  ring(13, 2, {
    from: 1.05,
    above: 0.62,
    swirl: 0.3,
    width: 0.085,
    lift: 0.26,
    flick: 0.13,
    shift: 0.25,
  });
  // Loose tips over the forehead, and the one strand that crosses it.
  for (const [az, from, to, swirl, w, tone, lift, flick] of [
    [-0.3, 0.95, 0.4, 0.34, 0.1, 0, 0.08, 0.01],
    [-0.62, 0.86, 0.2, 0.26, 0.11, 0, 0.08, 0.01],
    [0.55, 0.98, 0.3, 0.42, 0.11, 0, 0.09, 0.01],
    [0.62, 1.0, 0.52, -0.62, 0.085, 1, 0.15, 0.0],
    [0.68, 1.04, 0.6, -0.6, 0.06, 2, 0.19, 0.0],
  ])
    sweep(az, from, to, swirl, w, tone, lift, flick);
  const hairGeo = keep(new THREE.BufferGeometry());
  hairGeo.setAttribute("position", new THREE.Float32BufferAttribute(strands.position, 3));
  hairGeo.setAttribute("color", new THREE.Float32BufferAttribute(strands.color, 3));
  hairGeo.setIndex(strands.index);
  hairGeo.computeVertexNormals();
  put(hairGeo, hairMat);

  // Speech bubble, so callers don't have to build one.
  const bubble = document.createElement("div");
  bubble.setAttribute("role", "status");
  bubble.style.cssText =
    "position:absolute;left:50%;top:0;max-width:92%;width:max-content;transform:translate(-50%,-4px) scale(.96);transform-origin:50% 100%;padding:7px 12px;border-radius:14px;background:var(--popover,#262027);color:var(--popover-foreground,#f3e9e4);border:1px solid var(--border,#3a2e33);font:500 13px/1.35 var(--font-sans,system-ui);opacity:0;pointer-events:none;transition:opacity .16s ease-out,transform .16s ease-out;text-wrap:balance;text-align:center";
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  container.append(bubble);
  let quiet = 0;
  const say = (text, ms = 2600) => {
    bubble.textContent = text;
    bubble.style.opacity = "1";
    bubble.style.transform = "translate(-50%,0) scale(1)";
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      bubble.style.opacity = "0";
      bubble.style.transform = "translate(-50%,-4px) scale(.96)";
    }, ms);
  };

  // Motion
  const look = { x: 0, y: 0 },
    turn = { x: 0.1, y: -0.18 };
  let spin = 0,
    spinV = 0,
    hop = 0,
    hopV = 0,
    squash = 0,
    squashV = 0,
    blinkAt = 1.6,
    blink = 0,
    drag = null,
    moved = 0,
    last = 0,
    clock = 0,
    frame = 0,
    timer = 0,
    seen = true,
    glance = 0,
    glanceAt = 3;
  const poke = () => {
    hopV = 2.6;
    squashV = -5;
    blink = 1;
    onPoke?.();
    wake();
  };
  const aim = (e) => {
    const r = canvas.getBoundingClientRect();
    look.x = THREE.MathUtils.clamp(
      (e.clientX - r.left - r.width / 2) / Math.max(220, r.width),
      -1,
      1,
    );
    look.y = THREE.MathUtils.clamp(
      (e.clientY - r.top - r.height / 2) / Math.max(220, r.height),
      -1,
      1,
    );
    glanceAt = clock + 2.5;
    glance = 0;
  };
  const move = (e) => {
    if (drag) {
      const dx = e.clientX - drag;
      drag = e.clientX;
      moved += Math.abs(dx);
      spin += dx * 0.012;
      spinV = dx * 0.012 * 60;
    }
    aim(e);
    wake();
  };
  const down = (e) => {
    drag = e.clientX;
    moved = 0;
    spinV = 0;
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  const up = () => {
    if (drag === null) return;
    drag = null;
    canvas.style.cursor = "grab";
    if (moved < 6) poke();
  };
  const press = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      poke();
    }
  };
  if (interactive) {
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", () => {
      drag = null;
    });
    canvas.addEventListener("keydown", press);
  }
  addEventListener("pointermove", move, { passive: true });

  const resize = () => {
    const w = container.clientWidth || 1,
      h = container.clientHeight || 1;
    // Twice the screen's own pixels, scaled down by the browser: smooth edges and fine detail.
    const sharp = Math.min((devicePixelRatio || 1) * 2, 1600 / Math.max(w, h), 6);
    renderer.setPixelRatio(Math.max(1, sharp));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake();
  };
  const draw = (now) => {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    clock += dt;
    const calm = still.matches,
      asleep = mood === "sleeping",
      busy = mood === "working",
      calls = mood === "needsYou";
    if (!calm && !asleep && clock > glanceAt) {
      glance = (Math.random() - 0.5) * 0.9;
      glanceAt = clock + 2 + Math.random() * 3;
      if (Math.abs(look.x) < 0.02) look.y = (Math.random() - 0.5) * 0.3;
    }
    if (calls && !calm && hop < 0.001 && Math.abs(hopV) < 0.01 && Math.sin(clock * 1.4) > 0.995)
      hopV = 1.7;
    const lx = asleep
      ? 0
      : busy && !drag
        ? Math.sin(clock * 1.7) * 0.32
        : THREE.MathUtils.clamp(look.x + glance, -1, 1);
    const ly = asleep ? 0.55 : busy && !drag ? 0.34 : look.y;
    const ease = 1 - Math.exp(-dt * 9);
    turn.y += (lx * 0.62 - turn.y) * ease;
    turn.x += (ly * 0.42 - turn.x) * ease;
    if (drag === null) {
      spin += spinV * dt;
      spinV *= Math.exp(-dt * 2.4);
      if (Math.abs(spinV) < 0.9) {
        const home = Math.round(spin / (Math.PI * 2)) * Math.PI * 2;
        spinV *= Math.exp(-dt * 6);
        spin += (home - spin) * (1 - Math.exp(-dt * 5));
      }
    }
    hopV -= 11 * dt;
    hop += hopV * dt;
    if (hop < 0) {
      if (hopV < -1) squashV -= 2.2;
      hop = 0;
      hopV = 0;
    }
    squashV += (-squash * 190 - squashV * 13) * dt;
    squash += squashV * dt;
    const breathe = calm ? 0 : Math.sin(clock * (asleep ? 1.1 : 1.9)) * 0.012;
    body.position.y = hop * (calm ? 0 : 0.42) + breathe - 0.02;
    body.scale.set(1 - squash * 0.35, 1 + squash * 0.35 + breathe * 0.5, 1 - squash * 0.35);
    head.rotation.set(turn.x, turn.y + spin, -turn.y * 0.13 + (busy ? 0.05 : 0));
    if (!calm && clock > blinkAt) {
      blink = 1;
      blinkAt = clock + (Math.random() < 0.2 ? 0.28 : 2.4 + Math.random() * 3);
    }
    blink = Math.max(0, blink - dt * 7);
    const open = asleep
      ? 0.13
      : Math.max(0.1, 1 - Math.sin(blink * Math.PI) * 0.95) * (calls ? 1.12 : busy ? 0.86 : 1);
    for (const eye of eyes) {
      onFace(eye, eye.userData.x + turn.y * 0.12, EYE_Y - 0.02 - turn.x * 0.11, -0.01);
      eye.scale.set(asleep ? 1.25 : 1, open, 0.5);
    }
    renderer.render(scene, camera);
    if (
      seen &&
      !document.hidden &&
      document.hasFocus() &&
      !(calm && Math.abs(spinV) < 0.01 && drag === null)
    )
      wake();
  };
  function wake() {
    if (frame || timer) return;
    if (!fps) {
      frame = requestAnimationFrame(draw);
      return;
    }
    timer = setTimeout(() => {
      timer = 0;
      frame = requestAnimationFrame(draw);
    }, 1000 / fps);
  }
  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) wake();
  });
  watch.observe(container);
  const sized = new ResizeObserver(resize);
  sized.observe(container);
  const shown = () => {
    last = performance.now();
    wake();
  };
  document.addEventListener("visibilitychange", shown);
  addEventListener("focus", shown);
  resize();

  return {
    say,
    poke,
    setMood(next) {
      mood = next;
      wake();
    },
    pose(x, y) {
      look.x = x;
      look.y = y;
      glance = 0;
      glanceAt = clock + 9;
      turn.y = x * 0.62;
      turn.x = y * 0.42;
      wake();
    },
    dispose() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearTimeout(quiet);
      watch.disconnect();
      sized.disconnect();
      removeEventListener("pointermove", move);
      removeEventListener("focus", shown);
      document.removeEventListener("visibilitychange", shown);
      trash.forEach((x) => x.dispose());
      key.dispose();
      renderer.dispose();
      canvas.remove();
      bubble.remove();
    },
  };
}
