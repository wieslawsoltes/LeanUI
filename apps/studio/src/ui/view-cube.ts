import {
  quatToCssMatrix3d,
  quatToMat3,
  quatToOrientationAngles,
  type Quat,
  type SpatialCameraRig
} from './spatial-camera.js';

interface ViewCubeFaceDef {
  id: string;
  label: string;
  cssTransform: string;
  normal: [number, number, number];
  uAxis: [number, number, number]; // local +right across the 3x3 face grid
  vAxis: [number, number, number]; // local +down across the 3x3 face grid
}

const CUBE_HALF = 24; // px half-size for 48px ViewCube inside 86px circular N/E/S/W compass ring

/**
 * Front-based (+Z = FRONT, -Y = TOP, +X = RIGHT) ViewCube face definitions.
 * Matches CSS 3D identity = FRONT so UI layers, cards, and frames align naturally without counter-rotation.
 */
const VIEWCUBE_FACES: ViewCubeFaceDef[] = [
  {
    id: 'front',
    label: 'FRONT',
    cssTransform: `translateZ(${CUBE_HALF}px)`,
    normal: [0, 0, 1],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0]
  },
  {
    id: 'back',
    label: 'BACK',
    cssTransform: `rotateY(180deg) translateZ(${CUBE_HALF}px)`,
    normal: [0, 0, -1],
    uAxis: [-1, 0, 0],
    vAxis: [0, 1, 0]
  },
  {
    id: 'right',
    label: 'RIGHT',
    cssTransform: `rotateY(90deg) translateZ(${CUBE_HALF}px)`,
    normal: [1, 0, 0],
    uAxis: [0, 0, -1],
    vAxis: [0, 1, 0]
  },
  {
    id: 'left',
    label: 'LEFT',
    cssTransform: `rotateY(-90deg) translateZ(${CUBE_HALF}px)`,
    normal: [-1, 0, 0],
    uAxis: [0, 0, 1],
    vAxis: [0, 1, 0]
  },
  {
    id: 'top',
    label: 'TOP',
    cssTransform: `rotateX(90deg) translateZ(${CUBE_HALF}px)`,
    normal: [0, -1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1]
  },
  {
    id: 'bottom',
    label: 'BOTTOM',
    cssTransform: `rotateX(-90deg) translateZ(${CUBE_HALF}px)`,
    normal: [0, 1, 0],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, -1]
  }
];

function describeDirection(dx: number, dy: number, dz: number): string {
  const parts: string[] = [];
  if (dy < 0) parts.push('TOP');
  else if (dy > 0) parts.push('BOTTOM');
  if (dz > 0) parts.push('FRONT');
  else if (dz < 0) parts.push('BACK');
  if (dx > 0) parts.push('RIGHT');
  else if (dx < 0) parts.push('LEFT');
  return parts.join(' · ') || 'ISO';
}

/**
 * Generates Front-based AutoCAD-style 3D ViewCube markup:
 * - Home (⌂) + 90° Roll CCW (↶) / CW (↷) controls
 * - 6 Faces × 3×3 hit zones = all 6 faces, 12 edges, and 8 isometric corners
 * - Live N/E/S/W compass ring synced to camera azimuth (S = FRONT +Z, N = BACK -Z, E = RIGHT +X, W = LEFT -X)
 */
export function renderViewCubeMarkup(prefix: string): string {
  const facesHtml = VIEWCUBE_FACES.map((face) => {
    const cells: string[] = [];
    for (let v = -1; v <= 1; v++) {
      for (let u = -1; u <= 1; u++) {
        const dx = face.normal[0] + u * face.uAxis[0] + v * face.vAxis[0];
        const dy = face.normal[1] + u * face.uAxis[1] + v * face.vAxis[1];
        const dz = face.normal[2] + u * face.uAxis[2] + v * face.vAxis[2];
        const kind = u === 0 && v === 0 ? 'face' : u !== 0 && v !== 0 ? 'corner' : 'edge';
        const dirKey = `${dx},${dy},${dz}`;
        const title = describeDirection(dx, dy, dz);
        cells.push(
          `<button type="button" class="vc-zone vc-${kind}" data-vc-dir="${dirKey}" data-vc-label="${title}" title="Snap to ${title}">${
            kind === 'face' ? `<span class="vc-face-lbl">${face.label}</span>` : ''
          }</button>`
        );
      }
    }
    return `<div class="vc-face vc-face-${face.id}" style="transform:${face.cssTransform}">${cells.join('')}</div>`;
  }).join('');

  return `
    <div class="vc-container" id="${prefix}ViewCubeWrap" aria-label="AutoCAD 3D ViewCube Navigation">
      <div class="vc-top-bar">
        <button type="button" class="vc-mini-btn" id="${prefix}VcHomeBtn" title="Home Isometric View (R)">⌂</button>
        <div class="vc-roll-btns">
          <button type="button" class="vc-mini-btn" id="${prefix}VcRollCcwBtn" title="Roll 90° Counter-Clockwise (Q)">↶</button>
          <button type="button" class="vc-mini-btn" id="${prefix}VcRollCwBtn" title="Roll 90° Clockwise (E)">↷</button>
        </div>
      </div>

      <div class="vc-stage" id="${prefix}VcStage" title="Click any Face, Edge, or Corner to snap · Drag cube to Orbit 360°">
        <div class="vc-compass" id="${prefix}VcCompass" aria-label="Cardinal Compass Ring">
          <button type="button" class="vc-cardinal vc-n" data-vc-dir="0,0,-1" title="North (Back)">N</button>
          <button type="button" class="vc-cardinal vc-e" data-vc-dir="1,0,0" title="East (Right)">E</button>
          <button type="button" class="vc-cardinal vc-s" data-vc-dir="0,0,1" title="South (Front)">S</button>
          <button type="button" class="vc-cardinal vc-w" data-vc-dir="-1,0,0" title="West (Left)">W</button>
        </div>
        <div class="vc-cube" id="${prefix}VcCube">${facesHtml}</div>
      </div>

      <div class="vc-hover-lbl mono" id="${prefix}VcHoverLbl">VIEWCUBE</div>
    </div>
  `;
}

/** Wires ViewCube click-to-snap (all 26 face/edge/corner regions), hover-group highlighting, drag-to-orbit, and roll/home buttons. */
export function wireViewCube(prefix: string, camera: SpatialCameraRig): void {
  const wrap = document.getElementById(`${prefix}ViewCubeWrap`);
  const stage = document.getElementById(`${prefix}VcStage`);
  const hoverLbl = document.getElementById(`${prefix}VcHoverLbl`);
  if (!wrap || !stage) return;

  let cubeDragging = false;
  let cubeMovedPx = 0;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastDragEnd = 0;

  const setHotDir = (dirKey: string | null, label?: string) => {
    wrap.querySelectorAll<HTMLElement>('.vc-zone.vc-hot').forEach((el) => el.classList.remove('vc-hot'));
    if (dirKey) {
      wrap.querySelectorAll<HTMLElement>(`.vc-zone[data-vc-dir="${dirKey}"]`).forEach((el) => el.classList.add('vc-hot'));
      if (hoverLbl) hoverLbl.textContent = label || 'SNAP';
    } else if (hoverLbl) {
      hoverLbl.textContent = 'VIEWCUBE';
    }
  };

  wrap.querySelectorAll<HTMLButtonElement>('.vc-zone').forEach((btn) => {
    btn.addEventListener('pointerenter', () => {
      if (!cubeDragging) setHotDir(btn.dataset.vcDir || null, btn.dataset.vcLabel);
    });
    btn.addEventListener('pointerleave', () => {
      if (!cubeDragging) setHotDir(null);
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (cubeMovedPx > 5 || performance.now() - lastDragEnd < 160) return;
      const parts = (btn.dataset.vcDir || '').split(',').map(Number);
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        camera.snapToDirection(parts[0], parts[1], parts[2], true);
      }
    });
  });

  wrap.querySelectorAll<HTMLButtonElement>('.vc-cardinal').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const parts = (btn.dataset.vcDir || '').split(',').map(Number);
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        camera.snapToDirection(parts[0], parts[1], parts[2], true);
      }
    });
  });

  // Drag directly on the ViewCube to orbit 360° (defer pointer capture until real drag >4px so face clicks work cleanly)
  let capturedPointerId: number | null = null;
  stage.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    camera.cancelAnimation();
    cubeDragging = true;
    cubeMovedPx = 0;
    capturedPointerId = null;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
  });

  stage.addEventListener('pointermove', (e) => {
    if (!cubeDragging) return;
    e.stopPropagation();
    cubeMovedPx = Math.max(cubeMovedPx, Math.hypot(e.clientX - startX, e.clientY - startY));
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (cubeMovedPx > 4) {
      if (capturedPointerId === null) {
        capturedPointerId = e.pointerId;
        stage.setPointerCapture?.(e.pointerId);
        stage.classList.add('dragging');
      }
      setHotDir(null);
      camera.orbitTurntableDelta(dx * 1.45, dy * 1.45);
    }
  });

  const endCubeDrag = () => {
    if (!cubeDragging) return;
    if (cubeMovedPx > 5) lastDragEnd = performance.now();
    if (capturedPointerId !== null) {
      try {
        stage.releasePointerCapture?.(capturedPointerId);
      } catch {
        // ignore if already released
      }
      capturedPointerId = null;
    }
    cubeDragging = false;
    stage.classList.remove('dragging');
  };
  stage.addEventListener('pointerup', endCubeDrag);
  stage.addEventListener('pointercancel', endCubeDrag);

  document.getElementById(`${prefix}VcHomeBtn`)?.addEventListener('click', (e) => {
    e.stopPropagation();
    camera.resetHome(true);
  });
  document.getElementById(`${prefix}VcRollCcwBtn`)?.addEventListener('click', (e) => {
    e.stopPropagation();
    camera.rollByRadians(-Math.PI / 2, true);
  });
  document.getElementById(`${prefix}VcRollCwBtn`)?.addEventListener('click', (e) => {
    e.stopPropagation();
    camera.rollByRadians(Math.PI / 2, true);
  });
}

/** Syncs the Front-based 3D ViewCube's matrix3d orientation, front-face hit-testing, and compass heading. */
export function syncViewCubeTransform(prefix: string, quat: Quat): void {
  const cube = document.getElementById(`${prefix}VcCube`);
  if (cube) {
    cube.style.transform = quatToCssMatrix3d(quat);
    const m = quatToMat3(quat);
    for (const face of VIEWCUBE_FACES) {
      const el = cube.querySelector<HTMLElement>(`.vc-face-${face.id}`);
      if (!el) continue;
      const nz = m[6] * face.normal[0] + m[7] * face.normal[1] + m[8] * face.normal[2];
      const frontFacing = nz > 0.02;
      el.style.pointerEvents = frontFacing ? 'auto' : 'none';
      el.style.visibility = frontFacing ? 'visible' : 'hidden';
    }
  }
  const compass = document.getElementById(`${prefix}VcCompass`);
  if (compass) {
    const { azimuth } = quatToOrientationAngles(quat);
    // azimuth = -28° (Front-Left): rotate(-28deg) puts S under FRONT (bottom-right) and W under LEFT (bottom-left)
    compass.style.transform = `translate(-50%, -50%) rotate(${azimuth}deg)`;
    compass.querySelectorAll<HTMLElement>('.vc-cardinal').forEach((el) => {
      el.style.transform = `translate(-50%, -50%) rotate(${-azimuth}deg)`;
    });
  }
}
