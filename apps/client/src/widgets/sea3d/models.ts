import * as THREE from 'three';
import { CLASSES, type ClassId, type Sighting } from '@tk/shared';
import { M, cyl, smoke } from './parts.js';
import { Feather } from './puffs.js';
import { surfacedBoat } from './boats.js';
import { containerShip, ferry, tanker, tug } from './civil.js';
import { trawler, yacht } from './smallcraft.js';
import { destroyer, listener, minehunter, replenisher, spyTrawler, troopship } from './support-ships.js';
import { coaster, cruiseShip, icebreaker, researchShip } from './neutrals.js';
import { cargoShip, convoyShip } from './freighter.js';
import type { ConvoyType } from './convoy-types.js';
import { look, type Look } from './variety.js';
import { corvette, vdsFrigate } from './warships.js';
import { asw, patrolShip } from './escorts.js';
import { glowSightingModel } from './glow-trails.js';

/**
 * Low-poly ship models for the 3D sea view. Bow toward +z, waterline at y = 0.
 * Groups may carry userData.smoke (a Plume the scene drives), userData.radar
 * (a rotating antenna) and objects named 'wake' / 'bow' that follow the speed.
 * Silhouettes follow real ship types of the era (names in the game are fictional).
 */

/**
 * Convoy merchantman: what kind of ship she is comes from her id. Mostly general cargo ships,
 * then feeders, bulk carriers, reefers, smaller tankers and Ro-Ro freighters; the recognition
 * book shows the textbook general cargo ship.
 */
function merchant(g: THREE.Group, lk: Look): void {
  if (!lk.varied) return cargoShip(g, lk);
  const x = lk.r();
  const type: ConvoyType = x < 0.4 ? 'cargo' : x < 0.54 ? 'feeder' : x < 0.68 ? 'bulk' : x < 0.8 ? 'reefer' : x < 0.9 ? 'roro' : 'tanker';
  convoyShip(g, lk, type);
}

/** One convoy type in its textbook look (recognition book). */
export function convoyModel(type: ConvoyType): THREE.Group {
  const g = new THREE.Group();
  convoyShip(g, look(), type);
  return g;
}

/** Model of a ship class seen on the surface. */
export function shipModel(cls: ClassId, id?: string | number): THREE.Group {
  const g = new THREE.Group();
  const lk = look(id);
  if (cls === 'merchant') merchant(g, lk);
  else if (cls === 'ffg') asw(g);
  else if (cls === 'kor') corvette(g);
  else if (cls === 'ffv') vdsFrigate(g);
  else if (cls === 'ffk') patrolShip(g);
  else if (cls === 'fischer') trawler(g, lk);
  else if (cls === 'tanker') tanker(g, lk);
  else if (cls === 'container') containerShip(g, lk);
  else if (cls === 'faehre') ferry(g, lk);
  else if (cls === 'schlepper') tug(g, lk);
  else if (cls === 'yacht') yacht(g, lk);
  else if (cls === 'ddg') destroyer(g);
  else if (cls === 'aor') replenisher(g);
  else if (cls === 'trp') troopship(g);
  else if (cls === 'msc') minehunter(g);
  else if (cls === 'srv') listener(g);
  else if (cls === 'agi') spyTrawler(g, lk);
  else if (cls === 'kreuz') cruiseShip(g, lk);
  else if (cls === 'forsch') researchShip(g, lk);
  else if (cls === 'kuemo') coaster(g, lk);
  else if (cls === 'eisbr') icebreaker(g, lk);
  else surfacedBoat(g, cls);
  cabinLights(g, lk.seed);
  return g;
}

/**
 * Lit cabins and the bridge at night: a warm glow in about two windows of three, shown with the
 * navigation lights (a darkened convoy ship shows neither).
 */
function cabinLights(g: THREE.Group, seed: number): void {
  const w = g.userData.windows as number[] | undefined;
  if (!w?.length) return;
  const pos: number[] = [];
  for (let i = 0; i < w.length; i += 3) {
    const h = Math.sin(i * 12.9898 + seed * 0.001) * 43758.5453;
    if (h - Math.floor(h) < 0.68) pos.push(w[i]!, w[i + 1]!, w[i + 2]!);
  }
  const p = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ color: 0xffd28a, size: 2, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  p.name = 'cabinlights';
  p.visible = false;
  g.add(p);
}

/** What a lookout actually sees of a submerged boat: a periscope with its feather, or a snorkel with exhaust haze. */
export function sightingModel(what: Sighting, cls: ClassId): THREE.Group {
  if (what === 'surfaced') return shipModel(CLASSES[cls].submarine ? cls : 'ssk');
  // Bioluminescence: a pale blue-green smear on the dark sea where the boat stirs the water (sized per frame, glow-trails.ts)
  if (what === 'glow') return glowSightingModel();
  const g = new THREE.Group();
  const head = cyl(g, what === 'snorkel' ? 0.6 : 0.22, what === 'snorkel' ? 2.2 : 3.4, 0, 1.3, 0, M.black);
  head.name = 'head';
  g.userData.feather = new Feather(g);
  if (what === 'snorkel') smoke(g, 0, 2.6, 0, 2, 0x6d7275);
  return g;
}
