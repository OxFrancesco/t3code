/* oxlint-disable t3code/no-untranslated-copy, t3code/no-raw-resize-observer -- shared with pages outside this app */
// His avatar as a 3D character; pass three.js in. Copied from t3-custom-ui/assets/avatar-head.js in
// his Workflow repo. Added here: `fps`, a cap for icons that stay on screen, and the focus pause.
export function createAvatarHead(
  container,
  { THREE, mood = "idle", onPoke, interactive = true, fps = 0 } = {},
) {
  const SKIN = 0xffdcbc,
    DARK = 0x1c1516,
    MID = 0x3a2b29,
    LIGHT = 0x6d5046,
    FRAME = 0x161a19,
    BLUSH = 0xff9d92;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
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

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
  camera.position.set(0, 0.1, 5.9);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe0aa92, 2.7));
  const key = new THREE.DirectionalLight(0xfff3e6, 1.9);
  key.position.set(-2.6, 3.4, 4.2);
  const rim = new THREE.DirectionalLight(0xa9c4ff, 1.3);
  rim.position.set(3.5, 1.6, -3);
  scene.add(key, rim);

  const trash = [];
  const keep = (x) => (trash.push(x), x);
  const mat = (color, roughness = 0.75, extra = {}) =>
    keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }));
  const skin = mat(SKIN, 0.68),
    black = mat(FRAME, 0.32),
    eyeMat = mat(DARK, 0.25);
  const hair = [mat(DARK, 0.8), mat(MID, 0.8), mat(LIGHT, 0.8)];

  const body = new THREE.Group(); // moves and squashes
  const head = new THREE.Group(); // turns
  body.add(head);
  scene.add(body);

  // Face: a soft egg, a little fuller at the cheeks.
  const RX = 1.02,
    RY = 1,
    RZ = 0.95;
  const faceZ = (x, y) => RZ * Math.sqrt(Math.max(0.02, 1 - (x / RX) ** 2 - (y / RY) ** 2));
  const faceGeo = keep(new THREE.SphereGeometry(1, 72, 56));
  faceGeo.scale(RX, RY, RZ);
  head.add(new THREE.Mesh(faceGeo, skin));
  const onFace = (mesh, x, y, out = 0) => {
    const z = faceZ(x, y);
    const n = new THREE.Vector3(x / RX ** 2, y / RY ** 2, z / RZ ** 2).normalize();
    mesh.position.set(x, y, z).addScaledVector(n, out);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    return mesh;
  };

  // Eyes: tall pills that slide behind the lenses.
  const pill = keep(new THREE.CapsuleGeometry(0.066, 0.17, 8, 20));
  const EYE_Y = -0.1;
  const eyes = [-0.335, 0.335].map((x) => {
    const eye = new THREE.Mesh(pill, eyeMat);
    eye.userData.x = x;
    head.add(eye);
    return eye;
  });

  const cheek = keep(new THREE.CircleGeometry(1, 40));
  const cheekMat = keep(
    new THREE.MeshBasicMaterial({
      color: BLUSH,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  for (const x of [-0.56, 0.56]) {
    // Bend the disc onto the face so it never cuts into the skin.
    const g = keep(cheek.clone());
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = x + p.getX(i) * 0.155,
        py = -0.47 + p.getY(i) * 0.098;
      p.setXYZ(i, px * 1.006, py * 1.006, faceZ(px, py) * 1.008);
    }
    head.add(new THREE.Mesh(g, cheekMat));
  }

  // Glasses: two rounded frames, a bridge and arms.
  const roundRect = (w, h, r, s = new THREE.Shape()) => {
    const x = -w / 2,
      y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const rimShape = roundRect(0.6, 0.47, 0.17);
  rimShape.holes.push(roundRect(0.5, 0.37, 0.125, new THREE.Path()));
  const rimGeo = keep(
    new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 3,
      curveSegments: 14,
    }),
  );
  const glasses = new THREE.Group();
  for (const side of [-1, 1]) {
    const frame = new THREE.Mesh(rimGeo, black);
    frame.position.set(side * 0.35, EYE_Y, 0.965);
    frame.rotation.y = side * 0.24;
    const arm = new THREE.Mesh(
      keep(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.62, EYE_Y + 0.09, 0.93),
            new THREE.Vector3(side * 0.9, EYE_Y + 0.1, 0.62),
            new THREE.Vector3(side * 1.05, EYE_Y + 0.1, 0.15),
          ]),
          20,
          0.03,
          10,
        ),
      ),
      black,
    );
    glasses.add(frame, arm);
  }
  const bridge = new THREE.Mesh(
    keep(new THREE.TorusGeometry(0.075, 0.026, 10, 20, Math.PI)),
    black,
  );
  bridge.position.set(0, EYE_Y + 0.03, 1.03);
  glasses.add(bridge);
  head.add(glasses);

  // Hair: a cap with a soft hairline, then layers of swept locks.
  const hairline = (az) => {
    const front = Math.cos(az); // 1 at the front, -1 at the back
    // Pointed tips along the forehead, leaning away from the parting.
    const phase = ((az + 0.12) * (az > -0.12 ? 1 : -1) * 2.35) % 1;
    const tips = front > 0.25 ? (phase < 0.72 ? phase / 0.72 : (1 - phase) / 0.28) * 0.15 : 0;
    return front > 0
      ? -0.08 + 0.63 * Math.pow(front, 0.62) - tips
      : -0.12 - 0.42 * Math.min(1, -front * 1.4);
  };
  const capGeo = keep(new THREE.SphereGeometry(1, 220, 110));
  {
    const p = capGeo.attributes.position,
      v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const t = THREE.MathUtils.smoothstep(
        v.y,
        hairline(Math.atan2(v.x, v.z)) - 0.02,
        hairline(Math.atan2(v.x, v.z)) + 0.035,
      );
      const r = 0.93 + t * (0.14 + 0.05 * Math.max(0, v.y));
      p.setXYZ(i, v.x * RX * r, v.y * RY * r, v.z * RZ * r);
    }
    capGeo.computeVertexNormals();
  }
  head.add(new THREE.Mesh(capGeo, hair[0]));

  const at = (az, el, r) =>
    new THREE.Vector3(
      Math.sin(az) * Math.cos(el) * RX * r,
      Math.sin(el) * RY * r,
      Math.cos(az) * Math.cos(el) * RZ * r,
    );
  const lock = (a, b, c, width, material) => {
    const curve = new THREE.QuadraticBezierCurve3(a, b, c),
      N = 16,
      M = 10,
      pos = [],
      idx = [];
    const side = new THREE.Vector3(),
      up = new THREE.Vector3(),
      q = new THREE.Vector3(),
      tan = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      curve.getPoint(t, q);
      curve.getTangent(t, tan);
      up.copy(q).normalize();
      side.crossVectors(tan, up).normalize();
      up.crossVectors(side, tan).normalize();
      const w = width * Math.min(1, 0.45 + t * 2.2) * Math.pow(1 - t, 0.72) + 0.0015;
      for (let j = 0; j < M; j++) {
        const s = (j / M) * Math.PI * 2;
        pos.push(
          q.x + side.x * Math.cos(s) * w + up.x * Math.sin(s) * w * 0.42,
          q.y + side.y * Math.cos(s) * w + up.y * Math.sin(s) * w * 0.42,
          q.z + side.z * Math.cos(s) * w + up.z * Math.sin(s) * w * 0.42,
        );
      }
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const k = i * M + j,
          l = i * M + ((j + 1) % M);
        idx.push(k, l, k + M, l, l + M, k + M);
      }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    head.add(new THREE.Mesh(g, material));
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sweep = (az, el, dAz, dEl, width, material, lift = 0.1) =>
    lock(
      at(az, el, 1.04),
      at(az + dAz * 0.5, el + dEl * 0.35, 1.15 + lift),
      at(az + dAz, el + dEl, 1.12 + lift),
      width,
      material,
    );
  // Back and sides fall downwards.
  for (let i = 0; i < 24; i++) {
    const az = Math.PI * (0.44 + (i / 23) * 1.12);
    sweep(
      az,
      0.4 + rnd() * 0.12,
      (rnd() - 0.5) * 0.3,
      -0.78 - rnd() * 0.2,
      0.17,
      hair[i % 3 ? 0 : 1],
      0.03,
    );
    sweep(
      az,
      0.82 + rnd() * 0.1,
      0.25 + rnd() * 0.2,
      -0.56 - rnd() * 0.16,
      0.2,
      hair[i % 4 ? 1 : 2],
      0.08,
    );
  }
  // Crown, combed to one side, lighter on top. The tips stand out from the outline.
  for (let i = 0; i < 16; i++)
    sweep(
      (i / 16) * Math.PI * 2,
      1.08 + rnd() * 0.12,
      0.6 + rnd() * 0.35,
      -0.42 - rnd() * 0.16,
      0.24,
      hair[i % 2 ? 2 : 1],
      0.14 + rnd() * 0.08,
    );
  for (let i = 0; i < 7; i++)
    sweep((i / 7) * Math.PI * 2 + 0.3, 1.36, 1.1, -0.36, 0.25, hair[2], 0.2);
  // Fringe, parted off centre, with tips over the forehead.
  for (const [az, el, dAz, dEl, w, m, l] of [
    [-0.12, 0.8, -0.62, -0.36, 0.17, 0, 0.0],
    [-0.5, 0.74, -0.42, -0.44, 0.17, 0, 0.0],
    [-0.85, 0.62, -0.26, -0.56, 0.16, 0, 0.0],
    [0.02, 0.8, 0.55, -0.34, 0.17, 0, 0.0],
    [0.42, 0.76, 0.42, -0.42, 0.17, 0, 0.0],
    [0.82, 0.64, 0.26, -0.58, 0.16, 0, 0.0],
    [-0.02, 0.98, -0.78, -0.42, 0.2, 1, 0.05],
    [-0.4, 0.92, -0.62, -0.48, 0.19, 1, 0.05],
    [-0.02, 0.92, 0.72, -0.4, 0.2, 1, 0.06],
    [0.38, 0.9, 0.62, -0.5, 0.2, 1, 0.07],
    [0.05, 1.14, -1.0, -0.42, 0.24, 2, 0.13],
    [-0.35, 1.05, -0.85, -0.42, 0.22, 2, 0.12],
    [-0.05, 1.12, 0.95, -0.42, 0.25, 2, 0.15],
    [0.35, 1.04, 0.8, -0.46, 0.23, 2, 0.15],
    [-0.1, 0.78, 0.26, -0.3, 0.085, 1, 0.02],
    [-0.2, 0.78, -0.2, -0.28, 0.08, 1, 0.02],
  ])
    sweep(az, el, dAz, dEl, w, hair[m], l);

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
      onFace(eye, eye.userData.x + turn.y * 0.13, EYE_Y - turn.x * 0.12, -0.012);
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
      renderer.dispose();
      canvas.remove();
      bubble.remove();
    },
  };
}
