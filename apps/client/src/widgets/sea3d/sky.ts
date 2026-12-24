import * as THREE from 'three';
import { cloudCover, inSquall, metVisibility, moonlight, moonSky, sunPosition, type MetCells, type Vec2 } from '@tk/shared';
import { NOISE } from './shaders.js';
import { lightningSeen } from '../lightning.js';
import { StarField } from './stars.js';
import type { SkyPlace } from './astro.js';

/**
 * Sky and precipitation of the 3D sea view. The cloud deck lies on a plane about 1.8 km up,
 * fixed to the map (own position added) and drifting downwind; its cover follows the weather:
 * a few fair-weather clouds in a calm, a broken deck in a stiff breeze, overcast under and near
 * rain squalls. Clouds are lit from the sun side (bright tops, grey bases, silver lining), the
 * sky has a sun halo, a dusk glow on the sun's side only and a haze band at the horizon that
 * widens in rain and fog. The moon stands where it really is on the match's date (moon.ts), lit on
 * the sun's side with its real phase, the dark part faint in earthshine, a halo round it; low down
 * it is reddish and dim, by day a pale disc, behind clouds gone. The real stars (stars.ts) and a faint Milky Way only show through gaps. Rain falls in streaks slanted by the
 * wind and the ship's own speed; in cold water it snows. Showers with thunder flash.
 */

/**
 * Fog in every three.js material of the scene: contrast falls off exponentially with distance
 * (Koschmieder), fogDensity is the extinction coefficient 3.912 / visibility. three's own
 * FogExp2 squares the distance, which keeps the near field crystal clear and walls off the far.
 */
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

/** Extinction coefficient (1/m) for a visibility (m). */
export const extinction = (visM: number) => 3.912 / Math.max(30, visM);

const CLOUD_H = 1800;
/** Drawn radius of the moon (radians): about twice the real 0.26°, the size it seems to the eye at sea. */
const MOON_R = (0.5 * Math.PI) / 180;
/** Metres per cloud noise unit. */
const CLOUD_SCALE = 2500;
/** The cloud noise repeats every 1024 units (hash period), twice that for the warp. */
const CLOUD_WRAP = 2048;

export const CLOUD_GLSL = `
uniform vec2 uCloudOff; uniform float uCover;
float cloudThr() { return mix(0.8, 0.12, uCover); }
float cloudDens(vec2 p) {
#ifdef LOW
  // Low graphics: one noise sum instead of a domain-warped one (a third of the work, rounder clouds)
  float n = fbm(p + vec2(0.7, 0.35));
#else
  vec2 w = vec2(fbm(p * 0.5 + vec2(3.1, 1.7)), fbm(p * 0.5 + vec2(7.7, 4.2)));
  float n = fbm(p + w * 1.4);
#endif
  float t = cloudThr();
  return smoothstep(t - 0.05, t + 0.16, n);
}
vec2 cloudUv(vec3 d) { return d.xz / max(d.y, 0.02) * ${(CLOUD_H / CLOUD_SCALE).toFixed(4)} + uCloudOff; }
/** Cover seen in direction d; low down only the mean (the pattern would flicker), a little denser. */
float cloudAt(vec3 d) {
  if (d.y <= 0.0) return 0.0;
  float far = smoothstep(0.03, 0.22, d.y);
  float mean = clamp(uCover * 1.25, 0.0, 1.0);
  return mix(mean, cloudDens(cloudUv(d)), far);
}`;

const SKY_VERT = `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`;

const SKY_FRAG = `${NOISE}${CLOUD_GLSL}
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uHaze; uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uSunCol;
uniform float uLight; uniform float uSunUp; uniform float uDusk; uniform float uOvercast; uniform float uHazeK; uniform float uFlash;
uniform vec2 uWindDir; uniform vec3 uGalN; uniform vec3 uGalC; uniform float uMilky;
uniform vec3 uMoonCol; uniform float uMoonR; uniform float uMoonGlow; uniform float uEarth;
varying vec3 vDir;
/** The moon's disc in direction d: phase from the sun's side, maria, earthshine; 0 off the disc. */
vec3 moonDisc(vec3 d, vec3 md, vec3 sd) {
  vec3 ex = normalize(cross(md, abs(md.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 ey = cross(ex, md);
  vec2 q = vec2(dot(d, ex), dot(d, ey)) / uMoonR;
  float r = length(q);
  if (r > 1.3) return vec3(0.0);
  // The visible half of the sphere faces the eye: lit where its surface faces the sun
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = ex * q.x + ey * q.y - md * z;
  float lit = smoothstep(-0.05, 0.07, dot(n, sd));
  // Maria: the dark seas in the north-west half and the bright southern highlands, a grain of craters
  vec2 g = vec2(dot(q, vec2(0.8, 0.6)), dot(q, vec2(-0.6, 0.8)));
  float mare = smoothstep(0.42, 0.62, fbm(g * 1.7 + vec2(2.3, 7.1))) * smoothstep(-0.9, 0.2, g.y + 0.3 * g.x);
  float alb = (1.0 - 0.38 * mare) * (0.9 + 0.2 * noise(g * 9.0 + 3.0)) * (0.82 + 0.18 * z);
  float aa = max(0.06, fwidth(r) * 1.5);
  float edge = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  return uMoonCol * alb * (lit + uEarth * (1.0 - lit)) * edge;
}
/** Milky Way brightness along galactic longitude and latitude (radians): star clouds, dark lanes, a fine grain. */
float mwClouds(float lon, float b) {
  vec2 gp = vec2(lon, b) * 16.0;
  float clump = smoothstep(0.25, 0.75, fbm(gp + vec2(17.0, 3.0)));
  float lane = smoothstep(0.45, 0.7, fbm(gp * 1.7 + vec2(5.0, 11.0)));
  return (0.35 + 1.1 * clump) * (1.0 - 0.5 * lane) * (0.85 + 0.3 * noise(gp * 8.75));
}
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  float lit = 0.05 + 0.95 * uLight * uLight;
  vec3 sd = normalize(uSun);
  float s = max(dot(d, sd), 0.0);
  // Blue overhead, pale toward the horizon
  vec3 col = mix(uHorizon, uTop, pow(clamp(h * 2.4, 0.0, 1.0), 0.55));
  // Dusk: a warm band low on the sun's side, fading round to the far side
  float az = dot(normalize(d.xz + 1e-5), normalize(sd.xz + 1e-5)) * 0.5 + 0.5;
  vec3 glow = (mix(vec3(1.0, 0.38, 0.12), vec3(1.0, 0.7, 0.35), pow(az, 12.0) * (1.0 - h)) * pow(1.0 - h, 7.0) * pow(az, 3.0) * 1.5
    + vec3(0.9, 0.45, 0.3) * pow(1.0 - h, 3.0) * pow(az, 1.5) * 0.15) * uDusk * (1.0 - 0.75 * uOvercast) * (lit + 0.3);
  col += glow;
  // Halo round the sun (forward scattering), then the disc
  float clear = 1.0 - 0.85 * uOvercast;
  col += uSunCol * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.35) * uSunUp * clear;
  col += vec3(1.0, 0.92, 0.78) * smoothstep(0.99975, 0.9999, s) * 5.0 * uSunUp * (1.0 - uOvercast * 0.95);
  // The moon: its halo (forward scattering, more in haze), then the disc in its phase
  vec3 md = normalize(uMoon);
  float m = max(dot(d, md), 0.0);
  if (uMoonGlow > 0.0) col += uMoonCol * (pow(m, 2500.0) * 0.12 + pow(m, 260.0) * 0.07 + pow(m, 24.0) * 0.012) * uMoonGlow;
  if (m > 0.995 && dot(uMoonCol, uMoonCol) > 0.0) col += moonDisc(d, md, sd);
  // Milky Way: a faint, mottled band along the galactic plane, wider and brighter toward Sagittarius,
  // split by the dark rift; only on clear dark nights (uMilky), under the clouds and the haze below
#ifndef LOW
  if (uMilky > 0.002 && d.y > 0.0) {
    float b = dot(d, uGalN);
    vec3 pl = d - uGalN * b;
    float l = dot(normalize(pl + 1e-5), uGalC);
    float toC = 0.5 + 0.5 * l;
    float w = 0.09 + 0.09 * toC * toC;
    // Off the band: nothing to add (most of the sky)
    if (abs(b) < 2.0 * w) {
      float band = exp(-b * b / (w * w));
      float lon = atan(dot(pl, cross(uGalN, uGalC)), dot(pl, uGalC));
      // Star clouds and dark lanes a few degrees across; across the anticentre the two ends blend
      float cl = mwClouds(lon, b);
      if (abs(lon) > 2.7) cl = mix(cl, mwClouds(lon - sign(lon) * 6.2832, b), 0.5 * smoothstep(2.7, 3.1416, abs(lon)));
      float rift = 1.0 - 0.6 * exp(-pow((b - 0.015) / 0.025, 2.0)) * smoothstep(-0.3, 0.7, l);
      float mw = (0.35 + 0.65 * toC * toC) * band * cl * rift;
      col += vec3(0.72, 0.78, 0.92) * mw * uMilky * 0.022 * smoothstep(0.0, 0.25, d.y);
    }
  }
  // High cirrus: thin streaks along the wind in fair weather
  if (d.y > 0.0) {
    vec2 p = d.xz / max(d.y, 0.05) * 0.25 + uCloudOff * 0.37;
    vec2 q = vec2(dot(p, uWindDir), dot(p, vec2(-uWindDir.y, uWindDir.x)));
    float ci = smoothstep(0.55, 0.85, fbm(q * vec2(0.5, 5.0))) * smoothstep(0.05, 0.4, d.y) * (1.0 - uCover);
    col = mix(col, vec3(0.92, 0.94, 0.96) * lit, ci * 0.35);
  }
#endif
  // Cumulus / stratus deck, lit from the sun side
  float c = cloudAt(d);
  if (c > 0.0) {
    // Same blend to the mean cover as cloudAt: low down the shading fades out with the pattern (no seam)
    float far = smoothstep(0.03, 0.22, d.y);
    float toward = far > 0.0 ? mix(clamp(uCover * 1.25, 0.0, 1.0), cloudDens(cloudUv(d) + normalize(sd.xz + 1e-5) * 0.12), far) : c;
    float shade = clamp(0.62 + (c - toward) * 1.6 * (1.0 - 0.75 * uOvercast) - uOvercast * 0.35, 0.0, 1.0);
    vec3 base = mix(vec3(0.5, 0.54, 0.57), vec3(0.3, 0.33, 0.36), uOvercast);
    vec3 top = mix(vec3(0.97, 0.97, 0.96), vec3(0.62, 0.66, 0.69), uOvercast);
    vec3 cc = mix(base, top, shade);
    // Dusk lights the cloud undersides on the sun's side
    cc = mix(cc, cc * vec3(1.35, 0.85, 0.6), uDusk * pow(az, 2.0) * 0.8 * (1.0 - uOvercast));
    // Silver lining where thin cloud covers the sun; by night the moon lights the cloud edges and the deck round it
    cc += uSunCol * pow(s, 14.0) * (1.0 - c) * 1.2 * uSunUp;
    cc += uMoonCol * (pow(m, 14.0) * (1.0 - c) * 0.5 + pow(m, 3.0) * 0.05 + 0.025) * uMoonGlow;
    // Behind a cloud the moon still shows as a bright smudge, gone where the deck is thick
    cc += uMoonCol * (pow(m, 3000.0) * 0.55 + pow(m, 400.0) * 0.18) * (1.0 - 0.8 * c) * uMoonGlow;
    cc *= lit;
    cc += vec3(0.55, 0.6, 0.75) * uFlash;
    col = mix(col, cc, c);
  }
  // Haze toward the horizon: a thin band in clear air, a wall in rain and fog
  float hz = exp(-h * uHazeK);
  col = mix(col, uHaze, d.y < 0.0 ? 1.0 : hz) + glow * hz * 0.8;
  col += vec3(0.35, 0.38, 0.45) * uFlash * hz;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** Drops or flakes in a box around the eye; the box offset wraps, so they never run out. */
const PRECIP_VERT = (snow: boolean) => `
attribute float aEnd;
uniform vec3 uCam; uniform vec3 uBox; uniform vec3 uOff; uniform vec3 uVel; uniform float uStreak; uniform float uTime;
varying float vFade;
void main() {
  vec3 p = mod(position * uBox + uOff - uCam + uBox * 0.5, uBox) - uBox * 0.5;
  ${snow ? 'p.x += sin(uTime * 1.3 + position.y * 40.0) * 0.5; p.z += cos(uTime * 1.1 + position.x * 40.0) * 0.5;' : ''}
  vec3 wp = uCam + p - uVel * uStreak * aEnd;
  float d = length(p);
  vFade = smoothstep(0.8, 3.0, d) * (1.0 - smoothstep(uBox.x * 0.3, uBox.x * 0.5, d));
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  ${snow ? 'gl_PointSize = clamp(110.0 / -mv.z, 1.5, 6.0);' : ''}
}`;
const PRECIP_FRAG = (snow: boolean) => `
uniform vec3 uColor; uniform float uOpacity; varying float vFade;
void main() {
  ${snow ? 'if (length(gl_PointCoord - 0.5) > 0.5) discard;' : ''}
  gl_FragColor = vec4(uColor, uOpacity * vFade);
}`;

function precip(snow: boolean, low: boolean): THREE.LineSegments | THREE.Points {
  const n = (snow ? 4000 : 5000) / (low ? 2 : 1);
  const pos: number[] = [], end: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = Math.random(), y = Math.random(), z = Math.random();
    pos.push(x, y, z);
    end.push(0);
    if (!snow) { pos.push(x, y, z); end.push(1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aEnd', new THREE.Float32BufferAttribute(end, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: PRECIP_VERT(snow), fragmentShader: PRECIP_FRAG(snow), transparent: true, depthWrite: false,
    uniforms: {
      uCam: { value: new THREE.Vector3() }, uBox: { value: snow ? new THREE.Vector3(60, 40, 60) : new THREE.Vector3(50, 36, 50) },
      uOff: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uStreak: { value: 0.1 }, uTime: { value: 0 },
      uColor: { value: new THREE.Color() }, uOpacity: { value: 0 },
    },
  });
  const o = snow ? new THREE.Points(g, mat) : new THREE.LineSegments(g, mat);
  o.frustumCulled = false;
  o.visible = false;
  return o;
}

const frac = (x: number) => x - Math.floor(x);
const wrap = (x: number, p: number) => x - Math.floor(x / p) * p;

/** Lightning in a shower cloud (0..1): about one double flash a minute, not every shower has thunder. */
export function squallFlash(id: number, t: number): number {
  if (id % 3 === 0) return 0;
  const slot = Math.floor(t / 1.5);
  if (frac(Math.sin(slot * 12.9898 + id * 78.233) * 43758.5453) < 0.975) return 0;
  const f = t / 1.5 - slot;
  return f < 0.05 ? 1 : f > 0.1 && f < 0.15 ? 0.75 : f < 0.3 ? 0.12 * (1 - f / 0.3) : 0;
}

export interface SkyInput {
  t: number; light: number; hour: number; sea: number; rain: boolean;
  /** The real sun over the area (map frame, degrees); without it the hour places a generic sun. */
  sun?: { el: number; az: number };
  /** Fog density at the eye (0..1). */
  inFog: number;
  met?: MetCells; own: Vec2; ownKn: number; ownHeading: number; camera: THREE.Camera;
  /** Where and in which month the match is set (map north turned from true north); places the stars and, without `sun`, the sun. */
  place?: SkyPlace;
  /** The optic's horizontal field of view (degrees) and the canvas's pixel ratio: star size. */
  fovDeg?: number; dpr?: number;
}

/** A match off the real charts: a northern sea at the equinox, when the generic sun rises at six and sets at eighteen. */
export const DEFAULT_PLACE: SkyPlace = { lat: 56, month: 3, turn: 0 };

/** What the rest of the scene takes from the sky. */
export interface SkyLight {
  sunDir: THREE.Vector3; moonDir: THREE.Vector3; sunUp: number; sunColor: THREE.Color;
  /** Moonlight on the sea at night (0..1: phase, height, clouds) and its colour (reddish low down). */
  moonK: number; moonColor: THREE.Color;
  /** Fog colour, and what the sea mirrors at a grazing look. */
  haze: THREE.Color; reflect: THREE.Color; reflectTop: THREE.Color;
  dusk: number; overcast: number; precip: number; flash: number;
  /** Extinction coefficient (1/m) and the visibility it comes from (m). */
  fogDensity: number; visibility: number;
}

export class SkyFx {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private stars: StarField;
  private rain: THREE.LineSegments | THREE.Points;
  private snow: THREE.LineSegments | THREE.Points;
  private cloud: Record<string, THREE.IUniform> = { uCloudOff: { value: new THREE.Vector2() }, uCover: { value: 0.3 } };
  private last = -1;
  private precipK = 0;
  private overK = -1;
  private off = new THREE.Vector3();
  /** Last lightning level per shower (to catch the start of a stroke). */
  private struck = new Map<number, number>();

  /** low: the low graphics level (cheaper clouds, no Milky Way, cirrus or faint stars, half the rain). */
  constructor(scene: THREE.Scene, low = false) {
    this.rain = precip(false, low);
    this.snow = precip(true, low);
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(50_000, 48, 24),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false, defines: low ? { LOW: 1 } : {},
        uniforms: {
          ...this.cloud,
          uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() },
          uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
          uLight: { value: 1 }, uSunUp: { value: 1 }, uDusk: { value: 0 }, uOvercast: { value: 0 }, uHazeK: { value: 40 },
          uFlash: { value: 0 }, uWindDir: { value: new THREE.Vector2(1, 0) },
          uGalN: { value: new THREE.Vector3(0, 1, 0) }, uGalC: { value: new THREE.Vector3(1, 0, 0) }, uMilky: { value: 0 },
          uMoonCol: { value: new THREE.Color(0, 0, 0) }, uMoonR: { value: MOON_R }, uMoonGlow: { value: 0 }, uEarth: { value: 0 },
        },
      }),
    );
    this.stars = new StarField(this.cloud, CLOUD_GLSL, low);
    scene.add(this.mesh, this.stars.points, this.stars.faint, this.rain, this.snow);
  }

  update(o: SkyInput): SkyLight {
    const dt = this.last < 0 ? 0 : Math.min(2, Math.max(0, o.t - this.last));
    this.last = o.t;
    const met = o.met;
    // Scene: x = east, z = −north
    const wind = met?.wind ?? { x: 5, y: 2 };
    const wsx = wind.x, wsz = -wind.y;
    const wspd = Math.hypot(wsx, wsz) || 1;
    // Cloud cover: fair-weather cumulus in a calm, more with the wind, overcast near showers
    let near = 0;
    for (const s of met?.squalls ?? []) {
      const d = Math.hypot(s.x - o.own.x, s.y - o.own.y) - s.r;
      near = Math.max(near, 1 - Math.max(0, d) / 18_000);
    }
    const wet = o.rain || inSquall(met, o.own) ? 1 : 0;
    const overTarget = Math.min(1, Math.max(cloudCover(o.sea, wet), near * 0.85, o.inFog * 0.9));
    if (this.overK < 0) { this.overK = overTarget; this.precipK = wet; }
    this.overK += (overTarget - this.overK) * Math.min(1, dt * 0.05);
    this.precipK += (wet - this.precipK) * Math.min(1, dt * 0.3);
    const over = this.overK;
    const pr = this.precipK;
    // Clouds fixed to the map, drifting with the wind aloft
    const cu = this.cloud.uCloudOff!.value as THREE.Vector2;
    cu.set(wrap((o.own.x - wsx * 1.5 * o.t) / CLOUD_SCALE, CLOUD_WRAP), wrap((-o.own.y - wsz * 1.5 * o.t) / CLOUD_SCALE, CLOUD_WRAP));
    this.cloud.uCover!.value = Math.min(1, over * 1.05);

    const light = o.light;
    const lit = 0.06 + 0.94 * light * light;
    const dusk = light > 0.15 && light < 0.9 ? 1 - Math.abs(light - 0.5) * 2 : 0;
    let sunDir: THREE.Vector3, sunEl: number;
    // Without the server's sun, a known place puts it where the stars expect it
    const sunPos = o.sun ?? (o.place ? (({ el, az }) => ({ el, az: az - o.place!.turn }))(sunPosition(o.place.lat, o.place.month, o.hour)) : undefined);
    if (sunPos) {
      // Bearing in the map frame: x east of the map, -z its north
      const a = (sunPos.az * Math.PI) / 180, e = (sunPos.el * Math.PI) / 180;
      sunEl = Math.sin(e);
      sunDir = new THREE.Vector3(Math.sin(a) * Math.cos(e), sunEl, -Math.cos(a) * Math.cos(e)).normalize();
    } else {
      const sunAz = ((o.hour - 6) / 12) * Math.PI;
      sunEl = Math.sin(((o.hour - 6) / 12) * Math.PI) * 0.8;
      sunDir = new THREE.Vector3(Math.cos(sunAz), sunEl, Math.sin(sunAz)).normalize();
    }
    // The real moon on the match's date (a place without a date: the middle of the month)
    const place = o.place ?? DEFAULT_PLACE;
    const moon = moonSky({ lat: place.lat, lon: place.lon, month: place.month, day: place.day ?? 15 }, o.hour);
    const ma = ((moon.az - place.turn) * Math.PI) / 180, me = (moon.el * Math.PI) / 180;
    const moonDir = new THREE.Vector3(Math.sin(ma) * Math.cos(me), Math.sin(me), -Math.cos(ma) * Math.cos(me)).normalize();
    const sunUp = Math.max(0, Math.min(1, sunEl * 6 + 0.2)) * (1 - 0.95 * over) * (1 - 0.9 * pr) * (1 - 0.8 * o.inFog);
    const sunColor = new THREE.Color(0xfff4e0).lerp(new THREE.Color(0xffa060), dusk);

    let flash = 0;
    for (const s of met?.squalls ?? []) {
      const d = Math.hypot(s.x - o.own.x, s.y - o.own.y);
      const f = squallFlash(s.id, o.t);
      flash = Math.max(flash, f * Math.max(0, 1 - d / 25_000));
      // The first blink of a stroke: thunder follows (audio)
      if (f >= 1 && (this.struck.get(s.id) ?? 0) < 1) lightningSeen(d);
      this.struck.set(s.id, f);
    }
    flash *= 0.25 + 0.75 * (1 - light);

    const grey = new THREE.Color(0x8a9399);
    const horizon = new THREE.Color(0xb4c4cb).lerp(new THREE.Color(0xd9a07a), dusk * 0.6).lerp(grey, over * 0.8).multiplyScalar(lit);
    const top = new THREE.Color(0x3f6f92).lerp(new THREE.Color(0x66717a), over).multiplyScalar(lit * (1 - 0.3 * pr));
    const haze = new THREE.Color(0x93a5ad).lerp(new THREE.Color(0x737d82), pr * 0.7).lerp(new THREE.Color(0xc4cdd1), o.inFog)
      .lerp(new THREE.Color(0xc89a80), dusk * 0.25 * (1 - over)).multiplyScalar(lit);
    const su = this.mesh.material.uniforms;
    (su.uSunCol!.value as THREE.Color).copy(sunColor);
    (su.uSun!.value as THREE.Vector3).copy(sunDir);
    (su.uMoon!.value as THREE.Vector3).copy(moonDir);
    // Moon: the night's own light (phase, height) in a clear sky, then what the clouds leave of it
    const night = THREE.MathUtils.smoothstep(0.45 - light, 0, 0.3);
    const mClear = moonlight(moon, 0);
    const moonK = moonlight(moon, over) * (1 - 0.9 * pr) * (1 - 0.8 * o.inFog) * night;
    // Low down the air reddens and dims it; by day it is a pale disc against the blue
    const low = THREE.MathUtils.smoothstep(moon.el, -1, 14);
    const moonColor = new THREE.Color(1.0, 0.62, 0.4).lerp(new THREE.Color(0.96, 0.95, 0.9), low).multiplyScalar(0.35 + 0.65 * low);
    const discK = moon.el < -1 ? 0 : THREE.MathUtils.lerp(0.32, 0.86, night) * (1 - 0.5 * pr) * (1 - o.inFog);
    (su.uMoonCol!.value as THREE.Color).copy(moonColor).multiplyScalar(discK);
    su.uMoonGlow!.value = moonK > 0.002 ? Math.min(1.5, mClear * 1.2 + 0.15) * night * (1 - 0.6 * over) : 0;
    // Earthshine: the dark part of a crescent shows faintly (the earth is nearly full seen from the moon)
    su.uEarth!.value = 0.035 * (1 - moon.frac) ** 2 * night;
    // A moonlit sky is a dim blue, the horizon a little lighter
    const skyMoon = mClear * night * (1 - 0.5 * over);
    top.add(new THREE.Color(0.018, 0.03, 0.052).multiplyScalar(skyMoon));
    horizon.add(new THREE.Color(0.03, 0.04, 0.055).multiplyScalar(skyMoon));
    haze.add(new THREE.Color(0.028, 0.034, 0.042).multiplyScalar(skyMoon));
    (su.uTop!.value as THREE.Color).copy(top);
    (su.uHorizon!.value as THREE.Color).copy(horizon);
    (su.uHaze!.value as THREE.Color).copy(haze);
    (su.uWindDir!.value as THREE.Vector2).set(wsx / wspd, wsz / wspd);
    su.uLight!.value = light;
    su.uSunUp!.value = sunUp;
    su.uDusk!.value = dusk;
    su.uOvercast!.value = over;
    su.uHazeK!.value = THREE.MathUtils.lerp(THREE.MathUtils.lerp(45, 14, Math.max(pr, over * 0.5)), 2, o.inFog);
    su.uFlash!.value = flash;
    const hazeK = su.uHazeK!.value as number;
    su.uMilky!.value = this.stars.update({
      place, hour: o.hour, t: o.t, sunEl: (Math.asin(Math.max(-1, Math.min(1, sunDir.y))) * 180) / Math.PI, light,
      // Stars wash out even in a half moon's light: the square root of its brightness, behind clouds less
      moonDir, moon: Math.sqrt(mClear) * night * (1 - over), overcast: over, precip: pr, fog: o.inFog, hazeK,
      fovDeg: o.fovDeg ?? 60, dpr: o.dpr ?? Math.min(2, window.devicePixelRatio || 1),
    });
    (su.uGalN!.value as THREE.Vector3).copy(this.stars.galPole);
    (su.uGalC!.value as THREE.Vector3).copy(this.stars.galCentre);

    // Precipitation around the eye: drops fall at 8 m/s, flakes at 1.2; both drift with the wind
    // and stream past the moving ship
    const snowy = (met?.floes.length ?? 0) + (met?.bergs.length ?? 0) > 0;
    const h = (o.ownHeading * Math.PI) / 180;
    const ship = o.ownKn * 0.514;
    const cam = o.camera.getWorldPosition(new THREE.Vector3());
    for (const [obj, on, fall, drift] of [[this.rain, !snowy, 8, 0.6], [this.snow, snowy, 1.2, 0.8]] as const) {
      const u = (obj.material as THREE.ShaderMaterial).uniforms;
      obj.visible = on && pr > 0.02;
      if (!obj.visible) continue;
      const vel = (u.uVel!.value as THREE.Vector3).set(wsx * drift - Math.sin(h) * ship, -fall, wsz * drift + Math.cos(h) * ship);
      const box = u.uBox!.value as THREE.Vector3;
      this.off.addScaledVector(vel, dt);
      this.off.set(wrap(this.off.x, box.x), wrap(this.off.y, box.y), wrap(this.off.z, box.z));
      (u.uOff!.value as THREE.Vector3).copy(this.off);
      (u.uCam!.value as THREE.Vector3).copy(cam);
      u.uTime!.value = o.t % 1000;
      (u.uColor!.value as THREE.Color).setHex(snowy ? 0xf4f8fa : 0xb4c3ca).multiplyScalar(0.15 + 0.85 * lit + flash);
      u.uOpacity!.value = pr * (snowy ? 0.85 : 0.32);
    }

    // Visibility: clean air, spray haze, rain or snow (shared with the sensors); a fog bank closes in to 150 m
    let vis = metVisibility(o.sea, pr) * (1 - 0.15 * over) * (snowy ? 1 - 0.55 * pr : 1);
    vis = Math.exp(Math.log(vis) + (Math.log(150) - Math.log(vis)) * Math.min(1, o.inFog));
    const fogDensity = extinction(vis);
    const reflect = horizon.clone().lerp(top, 0.25).lerp(haze, 0.3);
    const reflectTop = top.clone().lerp(horizon, 0.25);
    return { sunDir, moonDir, sunUp, sunColor, moonK, moonColor, haze, reflect, reflectTop, dusk, overcast: over, precip: pr, flash, fogDensity, visibility: vis };
  }
}
