import type { MuscleZone } from '../types';
import {
  Ball,
  HostId,
  Solid,
  armSolid,
  hairBall,
  headSolid,
  legSolid,
  muscleShapes,
  shortLegSolid,
  shortsSolid,
  torsoSolid,
} from './anatomy';
import { Camera, Lens, createLens, fitCamera, mixCamera, screenAxes } from './camera';
import { GearPart, PartStyle, closestOn, gearParts } from './gear';
import type { Orbit } from './orbit';
import { Skeleton, mirrorPose, solvePose } from './skeleton';
import { Sample, createSampler } from './timeline';
import type { Gear, JointName, Movement, Side, V3, ViewName } from './types';
import { add, clamp, cross, dot, mix3, mul, offset, perpendicular, smoothstep, sub, unit } from './vec';

/** Where the camera stands for each tab */
function viewAngles(movement: Movement, view: ViewName): { yaw: number; pitch: number } {
  const facing = movement.fromBehind ? -1 : 1;
  if (view === 'side') return { yaw: 10 * facing, pitch: 7 };
  if (view === 'front') return { yaw: 90 * facing, pitch: 9 };
  return movement.thirdView === 'top' ? { yaw: 0, pitch: 84 } : { yaw: 42 * facing, pitch: 16 };
}

const SVG = 'http://www.w3.org/2000/svg';
const SIDES: readonly Side[] = ['L', 'R'];
const ORBIT_MS = 520;

const round = (v: number): number => Math.round(v * 10) / 10;

/* Directions used to outline a hull; small shapes need fewer points */
const ring = (count: number) =>
  Array.from({ length: count }, (_, i) => [Math.cos((i / count) * Math.PI * 2), Math.sin((i / count) * Math.PI * 2)] as const);
const FINE = ring(32);
const COARSE = ring(18);

/** Outline of the convex hull of projected balls, as an SVG path */
function hullPath(balls: Ball[], lens: Lens): string {
  const discs = balls.map(({ at, r }) => {
    const p = lens.project(at);
    return { x: p.x, y: p.y, r: r * p.scale };
  });
  const directions = discs.some((disc) => disc.r > 6) ? FINE : COARSE;
  let path = '';
  for (const [cx, cy] of directions) {
    let best = discs[0];
    let reach = -Infinity;
    for (const disc of discs) {
      const extent = disc.x * cx + disc.y * cy + disc.r;
      if (extent > reach) {
        reach = extent;
        best = disc;
      }
    }
    path += `${path ? 'L' : 'M'}${round(best.x + best.r * cx)} ${round(best.y + best.r * cy)}`;
  }
  return `${path}Z`;
}

const solidPath = (solid: Solid, lens: Lens): string => solid.map((balls) => hullPath(balls, lens)).join('');

const linePath = (points: V3[], lens: Lens): string =>
  points
    .map((point, i) => {
      const p = lens.project(point);
      return `${i ? 'L' : 'M'}${round(p.x)} ${round(p.y)}`;
    })
    .join('');

/** The few points that decide the framing, whatever the angle */
function outermost(points: V3[]): V3[] {
  const kept = new Set<V3>();
  const count = 240;
  for (let i = 0; i < count; i++) {
    // Directions spread evenly over a sphere
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const turn = i * 2.399963;
    const direction: V3 = [Math.cos(turn) * r, y, Math.sin(turn) * r];
    let best = points[0];
    let reach = -Infinity;
    for (const point of points) {
      const extent = dot(point, direction);
      if (extent > reach) [reach, best] = [extent, point];
    }
    kept.add(best);
  }
  return [...kept];
}

interface Layer {
  group: SVGGElement;
  depth: number;
}

/** Thickness in centimeters of the pieces drawn as lines */
const LINE_WIDTH: Partial<Record<PartStyle, number>> = { band: 2.3, cable: 1.1, strap: 1.9, handle: 2.8 };

interface GearNodes {
  gear: Gear;
  parts: Array<{ path: SVGPathElement; layer: Layer }>;
}

interface LimbNodes {
  /** Silhouette in the far tone, outlined with the stage color to separate overlapping limbs */
  base: SVGPathElement;
  near: SVGPathElement;
  shorts?: SVGPathElement;
}

interface MuscleNode {
  path: SVGPathElement;
  zone: MuscleZone;
  index: number;
  primary: boolean;
}

export interface Frame extends Sample {
  /** Inner angle of the movement's key joint, in degrees */
  angle: number | null;
}

interface FigureOptions {
  width: number;
  height: number;
  margin: { top: number; side: number; bottom: number };
  /** Draws the common mistake instead of the correct form */
  faulty?: boolean;
}

/**
 * Draws one movement into an <svg>. Nodes are created once and only their attributes change,
 * outside React, so a playing tutorial costs the rest of the page nothing.
 */
export class Figure {
  private readonly movement: Movement;
  private readonly options: FigureOptions;
  private readonly sample: (progress: number, mirrored?: boolean) => Sample;
  private readonly cameras = new Map<ViewName, Camera>();
  private readonly tracePoints: V3[] = [];

  private readonly floor: SVGPathElement;
  private readonly shadow: SVGPathElement;
  private readonly scene: SVGGElement;
  private readonly guides: SVGGElement;
  private readonly alignPath?: SVGPathElement;
  private readonly tracePath?: SVGPathElement;
  private readonly arcPath?: SVGPathElement;
  private readonly faultMark?: SVGGElement;
  private hair!: SVGPathElement;
  private hairInFront: boolean | null = null;

  private readonly layers = new Map<string, Layer>();
  private readonly limbs = new Map<HostId | 'head', LimbNodes>();
  private readonly muscles: MuscleNode[] = [];
  private readonly weights = new Map<Side, { behind: SVGPathElement; handle: SVGPathElement; ahead: SVGPathElement }>();
  private readonly gear: GearNodes[] = [];

  private readonly written = new Map<SVGElement, Record<string, string>>();
  private order = '';
  private from: Camera;
  private to: Camera;
  private orbitStart = 0;
  private orbiting = false;
  /** Camera of the last drawing, free orbit included */
  private shown: Camera;
  private orbit?: Orbit;
  private framed: V3[] = [];
  private outline?: V3[];
  private fitted?: Camera;
  /** 0 = angle of the tab, 1 = clearly turned away from it */
  private turned = 0;
  private floorSize = { minX: 0, maxX: 0, z: 0 };
  private progress = 0;
  private mirrored = false;

  constructor(svg: SVGSVGElement, movement: Movement, options: FigureOptions, view: ViewName) {
    this.movement = movement;
    this.options = options;
    const sample = createSampler(movement);
    this.sample = options.faulty
      ? (progress, mirrored) => {
          // The mistake is written for the right side, so it is applied before mirroring
          const s = sample(progress);
          const pose = movement.fault.apply(s.pose, s.effort);
          return { ...s, pose: mirrored ? mirrorPose(pose) : pose };
        }
      : sample;

    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${options.width} ${options.height}`);
    this.floor = this.path(svg, 'fig-floor');
    this.shadow = this.path(svg, 'fig-shadow');
    this.scene = this.node(svg, 'g');
    this.guides = this.node(svg, 'g');

    this.buildScene();

    if (movement.trace) this.tracePath = this.path(this.guides, 'fig-trace');
    if (movement.align) this.alignPath = this.path(this.guides, 'fig-align');
    if (movement.angle) this.arcPath = this.path(this.guides, 'fig-arc');
    if (options.faulty) {
      this.faultMark = this.node(svg, 'g');
      this.node(this.faultMark, 'circle', 'fig-fault-pulse').setAttribute('r', '13');
      this.node(this.faultMark, 'circle', 'fig-fault-ring').setAttribute('r', '13');
    }

    this.measure();
    this.from = this.to = this.shown = this.cameraFor(view);
  }

  get width(): number {
    return this.options.width;
  }

  /** Lets the user move the camera. Several figures can follow the same orbit. */
  follow(orbit: Orbit): void {
    this.orbit = orbit;
    orbit.basePitch = this.to.pitch;
  }

  /** Zooms while the given point of the stage stays under the finger or the mouse */
  zoomAt(factor: number, x = this.options.width / 2, y = this.options.height / 2): void {
    if (!this.orbit) return;
    const before = this.camera(performance.now());
    const { right, up } = screenAxes(before);
    const real = this.orbit.scale(factor);
    const shift = (1 - 1 / real) / before.zoom;
    const [dx, dy] = [x - this.options.width / 2, y - this.options.height / 2];
    this.aim(offset(this.orbit.focus, right, dx * shift, up, -dy * shift, up, 0));
  }

  /** Moves the picture by a distance in stage units */
  pan(dx: number, dy: number): void {
    if (!this.orbit) return;
    const camera = this.camera(performance.now());
    const { right, up } = screenAxes(camera);
    this.aim(offset(this.orbit.focus, right, -dx / camera.zoom, up, dy / camera.zoom, up, 0));
  }

  /** Keeps the point looked at inside the stage, so nothing is left over once zoomed out again */
  private aim(focus: V3): void {
    const orbit = this.orbit!;
    if (orbit.zoom <= 1) {
      orbit.lookAt([0, 0, 0]);
      return;
    }
    const base = this.currentCamera(performance.now());
    const { right, up } = screenAxes({ yaw: base.yaw + orbit.yaw, pitch: base.pitch + orbit.pitch });
    const scale = this.shown.zoom;
    const room = (orbit.zoom - 1) / 2 / scale;
    const [across, along] = [dot(focus, right), dot(focus, up)];
    const [limitX, limitY] = [this.options.width * room, this.options.height * room];
    orbit.lookAt(offset(focus, right, clamp(across, -limitX, limitX) - across, up, clamp(along, -limitY, limitY) - along, up, 0));
  }

  setView(view: ViewName, animate: boolean): void {
    const target = this.cameraFor(view);
    if (target === this.to) return;
    // From wherever the user left the camera, the short way round
    const { shown } = this;
    this.from = { ...shown, yaw: shown.yaw + 360 * Math.round((target.yaw - shown.yaw) / 360) };
    this.to = target;
    if (this.orbit) {
      this.orbit.clear();
      this.orbit.basePitch = target.pitch;
    }
    this.orbiting = animate;
    this.orbitStart = performance.now();
    if (!animate) this.from = target;
    this.render(this.progress, this.mirrored);
  }

  setGuides(visible: boolean): void {
    this.guides.style.display = visible ? '' : 'none';
  }

  /** True while the camera is still moving and needs frames even when paused */
  get moving(): boolean {
    return this.orbiting;
  }

  render(progress: number, mirrored = false): Frame {
    this.progress = progress;
    this.mirrored = mirrored;
    const lens = createLens((this.shown = this.camera(performance.now())), this.options.width, this.options.height);
    const sample = this.sample(progress, mirrored);
    const skeleton = solvePose(sample.pose);
    this.drawGround(skeleton, lens);
    this.drawBody(skeleton, sample, lens);
    this.drawGear(skeleton, lens);
    this.sortLayers();
    return { ...sample, angle: this.drawGuides(skeleton, lens) };
  }

  /* ---------- Setup ---------- */

  private node<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, className?: string): SVGElementTagNameMap[K] {
    const element = document.createElementNS(SVG, tag);
    if (className) element.setAttribute('class', className);
    parent.appendChild(element);
    return element;
  }

  private path(parent: Element, className: string): SVGPathElement {
    return this.node(parent, 'path', className);
  }

  private layer(id: string): SVGGElement {
    const group = this.node(this.scene, 'g');
    this.layers.set(id, { group, depth: 0 });
    return group;
  }

  private buildScene(): void {
    const { movement } = this;
    const dumbbells = movement.gear?.find((gear) => gear.kind === 'dumbbells');
    const weightOn = dumbbells?.kind === 'dumbbells' ? dumbbells.side ?? 'both' : null;
    for (const id of ['legL', 'armL', 'torso', 'head', 'legR', 'armR'] as const) {
      const group = this.layer(id);
      const side = id.endsWith('L') ? 'L' : 'R';
      const holdsWeight = id.startsWith('arm') && (weightOn === 'both' || weightOn === side);
      const behind = holdsWeight ? this.path(group, 'fig-weight') : undefined;
      const handle = holdsWeight ? this.path(group, 'fig-grip') : undefined;
      this.limbs.set(id, {
        base: this.path(group, 'fig-base'),
        near: this.path(group, 'fig-near'),
        shorts: id === 'torso' || id.startsWith('leg') ? this.path(group, 'fig-shorts') : undefined,
      });
      if (id === 'head') this.hair = this.path(group, 'fig-hair');
      if (behind && handle) this.weights.set(side, { behind, handle, ahead: this.path(group, 'fig-weight') });
    }
    const rest = solvePose(movement.keys[3]);
    movement.gear?.forEach((gear, item) => {
      const parts = gearParts(gear, rest).map((part, i) => {
        const group = this.layer(`gear${item}.${i}`);
        return { path: this.path(group, `fig-${part.style}`), layer: this.layers.get(`gear${item}.${i}`)! };
      });
      this.gear.push({ gear, parts });
    });

    // Muscles sit on the limb they belong to, so they share its depth
    for (const [zones, primary] of [[movement.secondary, false], [movement.primary, true]] as const) {
      for (const zone of zones) {
        if (!primary && movement.primary.includes(zone)) continue;
        muscleShapes(zone, rest, 0).forEach((shape, index) => {
          const group = this.layers.get(shape.host)!.group;
          const path = this.node(group, 'path', primary ? 'fig-muscle' : 'fig-muscle-2');
          const weight = this.weights.get(shape.host.endsWith('L') ? 'L' : 'R');
          if (weight && shape.host.startsWith('arm')) group.insertBefore(path, weight.ahead);
          this.muscles.push({ path, zone, index, primary });
        });
      }
    }
  }

  /** Samples the whole rep once: trajectory, floor size and the points the camera must contain. */
  private measure(): void {
    const points: V3[] = [];
    const steps = 32;
    let [minX, maxX, maxZ] = [Infinity, -Infinity, 0];
    for (let i = 0; i < steps; i++) {
      const skeleton = solvePose(this.sample(i / steps).pose);
      const { joints, headUp } = skeleton;
      const all = Object.values(joints);
      if (i % 8 === 0) {
        for (const part of (this.movement.gear ?? []).flatMap((gear) => gearParts(gear, skeleton))) {
          // Straps may leave the stage at the top; everything solid must stay visible
          points.push(...(part.solid?.map((b) => b.at) ?? []));
        }
      }
      points.push(...all, add(joints.head, mul(headUp, 11)));
      for (const joint of all) {
        minX = Math.min(minX, joint[0]);
        maxX = Math.max(maxX, joint[0]);
        maxZ = Math.max(maxZ, Math.abs(joint[2]));
      }
      if (this.movement.trace) this.tracePoints.push(joints[this.movement.trace]);
    }
    this.floorSize = { minX: minX - 16, maxX: maxX + 16, z: maxZ + 16 };
    for (const x of [this.floorSize.minX, this.floorSize.maxX]) points.push([x, 0, 0]);

    this.framed = points;
    for (const view of ['side', 'front', 'third'] as const) {
      const angles = viewAngles(this.movement, view);
      this.cameras.set(view, fitCamera(angles, points, this.options.width, this.options.height, this.options.margin));
    }
  }

  private cameraFor(view: ViewName): Camera {
    return this.cameras.get(view)!;
  }

  /** Camera of the tab plus what the user added to it */
  private camera(now: number): Camera {
    const base = this.currentCamera(now);
    const { orbit } = this;
    if (!orbit?.free) {
      this.turned = 0;
      return base;
    }
    const { width, height, margin } = this.options;
    const view = { yaw: base.yaw + orbit.yaw, pitch: base.pitch + orbit.pitch };
    const around = Math.abs(((((orbit.yaw + 180) % 360) + 360) % 360) - 180);
    this.turned = smoothstep(6, 24, Math.hypot(around, orbit.pitch));
    if (this.fitted?.yaw !== view.yaw || this.fitted?.pitch !== view.pitch) {
      this.outline ??= outermost(this.framed);
      const straight = orbit.yaw === 0 && orbit.pitch === 0;
      this.fitted = straight ? base : fitCamera(view, this.outline, width, height, margin);
    }
    const fit = this.fitted!;
    // Zoomed in, the view can move around the stage but never leave it
    const { right, up } = screenAxes(view);
    const room = Math.max(0, 1 - 1 / orbit.zoom) / fit.zoom / 2;
    const across = clamp(dot(orbit.focus, right), -width * room, width * room);
    const along = clamp(dot(orbit.focus, up), -height * room, height * room);
    return { ...view, zoom: fit.zoom * orbit.zoom, center: offset(fit.center, right, across, up, along, up, 0) };
  }

  private currentCamera(now: number): Camera {
    if (!this.orbiting) return this.to;
    const t = clamp((now - this.orbitStart) / ORBIT_MS, 0, 1);
    if (t >= 1) {
      this.orbiting = false;
      return this.to;
    }
    return mixCamera(this.from, this.to, 1 - Math.pow(1 - t, 4));
  }

  /* ---------- Drawing ---------- */

  /** Writes only real changes: holds and a still camera cost nothing */
  private put(node: SVGElement, name: string, value: string): void {
    let known = this.written.get(node);
    if (!known) this.written.set(node, (known = {}));
    if (known[name] === value) return;
    known[name] = value;
    node.setAttribute(name, value);
  }

  private drawGround(skeleton: Skeleton, lens: Lens): void {
    const { minX, maxX, z } = this.floorSize;
    this.put(this.floor, 'd', `${linePath([[minX, 0, z], [maxX, 0, z], [maxX, 0, -z], [minX, 0, -z]], lens)}Z`);

    const { joints } = skeleton;
    const spots: Ball[] = [];
    for (const name of ['shoulderL', 'shoulderR', 'pelvis', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as const) {
      const [x, , depth] = joints[name];
      spots.push({ at: [x - 6, 0, depth], r: 0.5 }, { at: [x + 6, 0, depth], r: 0.5 });
      spots.push({ at: [x, 0, depth - 6], r: 0.5 }, { at: [x, 0, depth + 6], r: 0.5 });
    }
    this.put(this.shadow, 'd', hullPath(spots, lens));
    const clearance = Math.min(joints.ankleL[1], joints.ankleR[1], joints.pelvis[1]);
    this.put(this.shadow, 'opacity', String(round(clamp(1 - clearance / 60, 0.35, 1))));
  }

  /** `light` is 1 for the normal tone, 0 for the dimmer tone of limbs on the far side */
  private paintLimb(id: HostId | 'head', solid: Solid, depth: number, light: number, lens: Lens, shorts?: Solid): void {
    const nodes = this.limbs.get(id)!;
    const d = solidPath(solid, lens);
    this.put(nodes.base, 'd', d);
    this.put(nodes.near, 'd', d);
    this.put(nodes.near, 'opacity', light.toFixed(2));
    if (shorts && nodes.shorts) this.put(nodes.shorts, 'd', solidPath(shorts, lens));
    this.layers.get(id)!.depth = depth;
  }

  private drawBody(skeleton: Skeleton, sample: Sample, lens: Lens): void {
    const { joints } = skeleton;
    const depthOf = (...names: JointName[]) =>
      names.reduce((sum, name) => sum + lens.project(joints[name]).depth, 0) / names.length;
    const body = depthOf('neck', 'pelvis');

    this.paintLimb('torso', torsoSolid(skeleton, sample.breath), body, 1, lens, shortsSolid(skeleton));
    this.paintLimb('head', headSolid(skeleton), depthOf('head') + 1, 1, lens);
    this.put(this.hair, 'd', hullPath([hairBall(skeleton)], lens));
    const fromBehind = dot(skeleton.headFront, lens.toViewer) < 0;
    if (fromBehind !== this.hairInFront) {
      this.hairInFront = fromBehind;
      const { group } = this.layers.get('head')!;
      if (fromBehind) group.append(this.hair);
      else group.prepend(this.hair);
    }
    const armDepth = { L: depthOf('shoulderL', 'elbowL', 'wristL'), R: depthOf('shoulderR', 'elbowR', 'wristR') };
    const legDepth = { L: depthOf('hipL', 'kneeL', 'ankleL'), R: depthOf('hipR', 'kneeR', 'ankleR') };
    for (const side of SIDES) {
      const other: Side = side === 'L' ? 'R' : 'L';
      // Dim the limb that is behind its twin, and anything well behind the trunk
      const light = (own: number, twin: number) =>
        Math.min(smoothstep(-15, -3, own - twin), 0.35 + 0.65 * smoothstep(-95, -30, own - body));
      this.paintLimb(`arm${side}`, armSolid(skeleton, side), armDepth[side], light(armDepth[side], armDepth[other]), lens);
      this.paintLimb(
        `leg${side}`,
        legSolid(skeleton, side),
        legDepth[side],
        light(legDepth[side], legDepth[other]),
        lens,
        shortLegSolid(skeleton, side)
      );
    }

    const shapes = new Map<MuscleZone, ReturnType<typeof muscleShapes>>();
    for (const muscle of this.muscles) {
      let zone = shapes.get(muscle.zone);
      if (!zone) shapes.set(muscle.zone, (zone = muscleShapes(muscle.zone, skeleton, muscle.primary ? sample.effort : 0)));
      const shape = zone[muscle.index];
      const facing = dot(shape.normal, lens.toViewer);
      const visible = shape.normal[0] === 0 && shape.normal[1] === 0 && shape.normal[2] === 0 ? 1 : smoothstep(-0.6, 0.05, facing);
      const strength = muscle.primary ? 0.28 + 0.72 * sample.effort : 0.2 + 0.45 * sample.effort;
      this.put(muscle.path, 'd', hullPath(shape.solid, lens));
      this.put(muscle.path, 'opacity', (visible * strength).toFixed(2));
    }
  }

  private drawGear(skeleton: Skeleton, lens: Lens): void {
    const hands = Math.min(this.layers.get('armL')!.depth, this.layers.get('armR')!.depth);
    for (const { gear, parts } of this.gear) {
      const large = gear.kind === 'box' || gear.kind === 'pad';
      const cover = large && this.turned > 0 ? this.coverOf(gear, skeleton, lens) : null;
      if (gear.kind === 'dumbbells') this.drawDumbbells(skeleton, gear, lens);
      gearParts(gear, skeleton).forEach((part: GearPart, i) => {
        const { path, layer } = parts[i];
        if (part.solid) this.put(path, 'd', hullPath(part.solid, lens));
        if (part.line) {
          this.put(path, 'd', linePath(part.line, lens));
          this.put(path, 'stroke-width', ((LINE_WIDTH[part.style] ?? 2) * lens.zoom).toFixed(1));
        }
        if (large) this.put(path, 'opacity', (1 - 0.86 * this.turned * (cover?.hides ?? 0)).toFixed(2));
        const depth = cover?.depth ?? (part.depth === 'hands' ? hands : lens.project(part.depth).depth);
        layer.depth = depth + (part.bias ?? 0);
      });
    }
  }

  /**
   * Seen from any side, a wall or a bench goes behind every limb that is on the viewer's side of it.
   * `hides` tells how much it stands between the viewer and the trunk, so that it can fade.
   */
  private coverOf(gear: Gear, skeleton: Skeleton, lens: Lens): { depth: number; hides: number } {
    const { joints } = skeleton;
    const ahead = (point: V3) => dot(sub(closestOn(gear, point) ?? point, point), lens.toViewer);
    let behindAll = Infinity;
    let beforeAll = -Infinity;
    for (const [id, middle] of [
      ['torso', mix3(joints.neck, joints.pelvis, 0.5)],
      ['head', joints.head],
      ['armL', joints.elbowL],
      ['armR', joints.elbowR],
      ['legL', joints.kneeL],
      ['legR', joints.kneeR],
    ] as const) {
      const { depth } = this.layers.get(id)!;
      beforeAll = Math.max(beforeAll, depth);
      if (ahead(middle) <= 0) behindAll = Math.min(behindAll, depth);
    }
    return {
      depth: behindAll < Infinity ? behindAll - 0.1 : beforeAll + 5,
      hides: smoothstep(1, 7, ahead(mix3(joints.neck, joints.pelvis, 0.5))),
    };
  }

  private drawDumbbells(skeleton: Skeleton, gear: Extract<Gear, { kind: 'dumbbells' }>, lens: Lens): void {
    for (const side of SIDES) {
      const nodes = this.weights.get(side);
      if (!nodes) continue;
      const arm = skeleton.arms[side];
      const grip = skeleton.joints[`grip${side}`];
      const lateral = perpendicular(skeleton.chest.right, arm.lower, [0, 0, 1]);
      const axis = gear.hold === 'across' ? lateral : unit(cross(arm.lower, lateral));
      const at = (distance: number, r: number): Ball => ({ at: add(grip, mul(axis, distance)), r });
      const head = (sign: number): Ball[] => [at(sign * 6, 4.6), at(sign * 10.5, 4.6)];
      const viewerSide = dot(axis, lens.toViewer) >= 0 ? 1 : -1;
      this.put(nodes.behind, 'd', hullPath(head(-viewerSide), lens));
      this.put(nodes.handle, 'd', hullPath([at(-6, 1.4), at(6, 1.4)], lens));
      this.put(nodes.ahead, 'd', hullPath(head(viewerSide), lens));
    }
  }

  private sortLayers(): void {
    const sorted = [...this.layers.entries()].sort((a, b) => a[1].depth - b[1].depth);
    const order = sorted.map(([id]) => id).join();
    if (order === this.order) return;
    this.order = order;
    for (const [, { group }] of sorted) this.scene.appendChild(group);
  }

  private drawGuides(skeleton: Skeleton, lens: Lens): number | null {
    const { movement } = this;
    const { joints } = skeleton;
    if (this.tracePath) this.put(this.tracePath, 'd', linePath(this.tracePoints, lens));
    if (this.alignPath && movement.align) {
      const points = movement.align.map((name) => this.centerOf(name, skeleton));
      this.put(this.alignPath, 'd', linePath(points, lens));
    }
    if (this.faultMark) {
      const p = lens.project(joints[this.workingSide(movement.fault.joint)]);
      this.put(this.faultMark, 'transform', `translate(${round(p.x)} ${round(p.y)})`);
    }
    return movement.angle ? this.drawAngle(movement.angle, skeleton, lens) : null;
  }

  /** Movements are written for the right side; every other rep swaps it */
  private workingSide(joint: JointName): JointName {
    if (!this.mirrored || !/[LR]$/.test(joint)) return joint;
    return `${joint.slice(0, -1)}${joint.endsWith('R') ? 'L' : 'R'}` as JointName;
  }

  /** Midpoint of left and right, so the guide runs through the body instead of along one side */
  private centerOf(name: JointName, skeleton: Skeleton): V3 {
    const { joints } = skeleton;
    if (!/[LR]$/.test(name)) return joints[name];
    const base = name.slice(0, -1);
    const left = joints[`${base}L` as JointName];
    const right = joints[`${base}R` as JointName];
    return mul(add(left, right), 0.5);
  }

  private drawAngle(joint: 'elbow' | 'knee' | 'hip', skeleton: Skeleton, lens: Lens): number {
    const { joints, arms, legs } = skeleton;
    // The working limb when sides alternate, otherwise the one closer to the viewer
    const closer: Side = lens.project(joints[`${joint}R`]).depth >= lens.project(joints[`${joint}L`]).depth ? 'R' : 'L';
    const near: Side = this.movement.alternate ? (this.mirrored ? 'L' : 'R') : closer;
    const [from, to, degrees] =
      joint === 'elbow'
        ? [joints[`shoulder${near}`], joints[`wrist${near}`], 180 - arms[near].bend]
        : joint === 'knee'
          ? [joints[`hip${near}`], joints[`ankle${near}`], 180 - legs[near].bend]
          : [
              offset(joints[`hip${near}`], skeleton.hips.up, 30, skeleton.hips.up, 0, skeleton.hips.up, 0),
              joints[`knee${near}`],
              (Math.acos(clamp(dot(skeleton.hips.up, legs[near].upper), -1, 1)) * 180) / Math.PI,
            ];
    const center = lens.project(joints[`${joint}${near}`]);
    const toScreen = (point: V3) => {
      const p = lens.project(point);
      const [dx, dy] = [p.x - center.x, p.y - center.y];
      const length = Math.hypot(dx, dy) || 1;
      return [dx / length, dy / length];
    };
    const a = toScreen(from);
    const b = toScreen(to);
    const r = 15;
    const sweep = a[0] * b[1] - a[1] * b[0] > 0 ? 1 : 0;
    this.put(this.arcPath!, 
      'd',
      `M${round(center.x + a[0] * r)} ${round(center.y + a[1] * r)}A${r} ${r} 0 0 ${sweep} ${round(center.x + b[0] * r)} ${round(center.y + b[1] * r)}`
    );
    return degrees;
  }
}
