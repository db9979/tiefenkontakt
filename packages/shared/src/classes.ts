/**
 * Fictional Cold-War-era platform classes. Sizes, speeds, depths and tube counts follow real
 * reference types of the period (e.g. a Victor-III-type SSN, a Kilo-type SSK, a Type-206-type
 * coastal boat, a Gotland-type AIP boat, a long-hull ASW frigate, a Leander-type VDS frigate, a
 * Grisha-type corvette); acoustic numbers are game-balance values, tunable.
 */

export type ClassId = 'ssn' | 'ssk' | 'ssc' | 'ssa' | 'ssw' | 'ffg' | 'kor' | 'ffv' | 'ffk' | 'merchant' | 'fischer' | 'tanker' | 'container' | 'faehre' | 'schlepper' | 'yacht'
  // Supporting units the computer brings along (never picked by a player)
  | 'ddg' | 'aor' | 'trp' | 'msc' | 'srv' | 'ssg' | 'ssd' | 'agi'
  // More neutral traffic
  | 'kreuz' | 'forsch' | 'kuemo' | 'eisbr';
/** Neutral civil traffic (not part of the convoy, never a target). */
export const NEUTRAL_CLASSES = ['fischer', 'tanker', 'container', 'faehre', 'schlepper', 'yacht', 'kreuz', 'forsch', 'kuemo', 'eisbr'] as const;
export type NeutralClass = (typeof NEUTRAL_CLASSES)[number];
/** Units only the computer commands: escorts and auxiliaries of the Westbund, helpers of the wolfpack. */
export const SUPPORT_CLASSES = ['ddg', 'aor', 'trp', 'msc', 'srv', 'ssg', 'ssd', 'agi'] as const;
export type SupportClass = (typeof SUPPORT_CLASSES)[number];
/** What a player may command. */
export type PlayableId = Exclude<ClassId, 'merchant' | NeutralClass | SupportClass>;
export type Team = 'west' | 'east' | 'neutral';

export interface HullSonarSpec {
  di: number; // directivity index dB
  baffleHalfAngle: number; // deg, blind sector astern (+/-)
  selfNoiseBase: number; // dB at selfNoiseRefKn
  selfNoiseRefKn: number;
  activeSl?: number; // active source level dB, if capable
}

export interface TowedArraySpec {
  di: number;
  selfNoise: number; // dB, nearly speed independent until maxSpeedKn
  maxSpeedKn: number; // above this the array is useless (flow noise)
  maxLength: number; // m
  settleTime: number; // s needed on steady course after a turn
}

export interface ClassSpec {
  id: ClassId;
  name: string;
  team: Team;
  submarine: boolean;
  tonnage: number;
  maxSpeedKn: number;
  accel: number; // m/s^2 (gaining speed; slowing down is a bit quicker)
  turnRateDeg: number; // deg/s ceiling at full rudder
  /** Turning radius at full rudder (m): the turn rate is speed / radius, so slow ships turn slowly. */
  turnRadius: number;
  maxDepth: number; // m (0 for surface ships)
  depthRate: number; // m/s ceiling for depth changes
  /** Dive/rise angle on the planes (deg): vertical speed is speed · sin(angle), plus a little from trim and ballast. */
  planeAngleDeg?: number;
  draft: number; // m, used as depth for surface ships
  /** Broadband radiated noise: sl = slBase + slSlope*log10(v/slRefKn). */
  slBase: number;
  slRefKn: number;
  slSlope: number;
  /** Machinery noise that does not go down with speed (dB): reactor pumps and turbo-generators, ships' diesel generators, a battery boat's fans and pumps. */
  slMachinery: number;
  /** Battery boats: radiated noise (dB) of the diesels whenever they run, snorkelling or surfaced, whatever the speed. */
  slDiesel?: number;
  /** Cavitation inception speed with the propeller tip at the surface (kn); it grows with √(static pressure), acoustics.ts cavitationSpeedAt. */
  cavKn?: number;
  targetStrength: number; // dB, for active sonar
  hull: HullSonarSpec;
  towed?: TowedArraySpec;
  battery?: { capacityKnH: number }; // SSK: knot-hours of submerged running at slow speed
  /** Air-independent propulsion: up to this speed the battery does not drain. */
  aipKn?: number;
  /** Variable-depth sonar: the hull set lowered on a cable down to maxDepth, usable up to maxSpeedKn. */
  vds?: { maxDepth: number; maxSpeedKn: number };
  /** Bubble screen (Prairie/Masker type): what it takes off the propeller's and off the machinery's noise (dB). */
  masker?: { way: number; machinery: number };
  hp: number;
}

export const CLASSES: Record<ClassId, ClassSpec> = {
  ssn: {
    id: 'ssn', name: 'Atom-U-Boot Projekt 9', team: 'east', submarine: true, tonnage: 7000,
    maxSpeedKn: 31, accel: 0.055, turnRateDeg: 1.8, turnRadius: 450, maxDepth: 400, depthRate: 1.5, planeAngleDeg: 15, draft: 0,
    slBase: 125, slRefKn: 5, slSlope: 50, slMachinery: 118, cavKn: 5.5,
    targetStrength: 15,
    hull: { di: 16, baffleHalfAngle: 30, selfNoiseBase: 58, selfNoiseRefKn: 5, activeSl: 215 },
    towed: { di: 22, selfNoise: 48, maxSpeedKn: 12, maxLength: 600, settleTime: 60 },
    hp: 100,
  },
  ssk: {
    id: 'ssk', name: 'Diesel-U-Boot Projekt 4', team: 'east', submarine: true, tonnage: 3000,
    maxSpeedKn: 19, accel: 0.05, turnRateDeg: 2, turnRadius: 300, maxDepth: 300, depthRate: 1.2, planeAngleDeg: 15, draft: 0,
    slBase: 115, slRefKn: 4, slSlope: 50, slMachinery: 94, slDiesel: 148, cavKn: 4.5,
    targetStrength: 12,
    hull: { di: 15, baffleHalfAngle: 30, selfNoiseBase: 55, selfNoiseRefKn: 4, activeSl: 210 },
    battery: { capacityKnH: 80 },
    hp: 80,
  },
  ffg: {
    id: 'ffg', name: 'Fregatte F-12', team: 'west', submarine: false, tonnage: 4100,
    maxSpeedKn: 29, accel: 0.13, turnRateDeg: 2.2, turnRadius: 400, maxDepth: 0, depthRate: 0, draft: 6,
    slBase: 150, slRefKn: 15, slSlope: 45, slMachinery: 128,
    targetStrength: 25,
    hull: { di: 15, baffleHalfAngle: 30, selfNoiseBase: 72, selfNoiseRefKn: 15, activeSl: 225 },
    towed: { di: 24, selfNoise: 48, maxSpeedKn: 14, maxLength: 1200, settleTime: 60 },
    masker: { way: 6, machinery: 9 },
    hp: 100,
  },
  ssc: {
    id: 'ssc', name: 'Küsten-U-Boot Projekt 2', team: 'east', submarine: true, tonnage: 500,
    maxSpeedKn: 17, accel: 0.06, turnRateDeg: 2.6, turnRadius: 200, maxDepth: 200, depthRate: 1.2, planeAngleDeg: 15, draft: 0,
    slBase: 108, slRefKn: 4, slSlope: 50, slMachinery: 90, slDiesel: 142, cavKn: 4,
    targetStrength: 8,
    hull: { di: 12, baffleHalfAngle: 35, selfNoiseBase: 54, selfNoiseRefKn: 4, activeSl: 205 },
    battery: { capacityKnH: 45 },
    hp: 60,
  },
  kor: {
    id: 'kor', name: 'Korvette K-7', team: 'west', submarine: false, tonnage: 1000,
    maxSpeedKn: 30, accel: 0.15, turnRateDeg: 2.8, turnRadius: 300, maxDepth: 0, depthRate: 0, draft: 4,
    slBase: 142, slRefKn: 15, slSlope: 45, slMachinery: 122,
    targetStrength: 21,
    hull: { di: 14, baffleHalfAngle: 30, selfNoiseBase: 68, selfNoiseRefKn: 15, activeSl: 220 },
    towed: { di: 20, selfNoise: 50, maxSpeedKn: 14, maxLength: 600, settleTime: 45 },
    hp: 70,
  },
  ssa: {
    id: 'ssa', name: 'U-Boot Projekt 6 (AIP)', team: 'east', submarine: true, tonnage: 1600,
    maxSpeedKn: 20, accel: 0.05, turnRateDeg: 2.2, turnRadius: 260, maxDepth: 250, depthRate: 1.2, planeAngleDeg: 15, draft: 0,
    slBase: 111, slRefKn: 4, slSlope: 50, slMachinery: 92, slDiesel: 145, cavKn: 4.8,
    targetStrength: 10,
    hull: { di: 15, baffleHalfAngle: 30, selfNoiseBase: 54, selfNoiseRefKn: 4, activeSl: 208 },
    battery: { capacityKnH: 60 },
    aipKn: 5,
    hp: 70,
  },
  ffv: {
    id: 'ffv', name: 'Fregatte F-30 (VDS)', team: 'west', submarine: false, tonnage: 2900,
    maxSpeedKn: 28, accel: 0.13, turnRateDeg: 2.2, turnRadius: 420, maxDepth: 0, depthRate: 0, draft: 6,
    slBase: 146, slRefKn: 15, slSlope: 45, slMachinery: 124,
    targetStrength: 25,
    hull: { di: 16, baffleHalfAngle: 30, selfNoiseBase: 70, selfNoiseRefKn: 15, activeSl: 226 },
    towed: { di: 24, selfNoise: 48, maxSpeedKn: 14, maxLength: 1200, settleTime: 60 },
    vds: { maxDepth: 250, maxSpeedKn: 18 },
    masker: { way: 6, machinery: 9 },
    hp: 100,
  },
  // Mixed teams: the Westbund's hunter-killer boat in direct support of the convoy
  // (Sturgeon/Trafalgar-type SSN) and the Ostpakt's ASW patrol ship (Krivak-type)
  ssw: {
    id: 'ssw', name: 'Jagd-U-Boot S-14', team: 'west', submarine: true, tonnage: 4800,
    maxSpeedKn: 30, accel: 0.055, turnRateDeg: 1.9, turnRadius: 420, maxDepth: 400, depthRate: 1.5, planeAngleDeg: 15, draft: 0,
    slBase: 119, slRefKn: 5, slSlope: 50, slMachinery: 111, cavKn: 6,
    targetStrength: 13,
    hull: { di: 17, baffleHalfAngle: 30, selfNoiseBase: 56, selfNoiseRefKn: 5, activeSl: 215 },
    towed: { di: 23, selfNoise: 47, maxSpeedKn: 12, maxLength: 800, settleTime: 60 },
    hp: 95,
  },
  ffk: {
    id: 'ffk', name: 'Wachschiff Projekt 11', team: 'east', submarine: false, tonnage: 3500,
    maxSpeedKn: 32, accel: 0.14, turnRateDeg: 2.3, turnRadius: 430, maxDepth: 0, depthRate: 0, draft: 5,
    slBase: 152, slRefKn: 15, slSlope: 45, slMachinery: 130,
    targetStrength: 25,
    hull: { di: 15, baffleHalfAngle: 30, selfNoiseBase: 72, selfNoiseRefKn: 15, activeSl: 224 },
    vds: { maxDepth: 150, maxSpeedKn: 18 },
    hp: 95,
  },
  fischer: {
    id: 'fischer', name: 'Fischtrawler', team: 'neutral', submarine: false, tonnage: 900,
    maxSpeedKn: 11, accel: 0.04, turnRateDeg: 2, turnRadius: 150, maxDepth: 0, depthRate: 0, draft: 4,
    slBase: 152, slRefKn: 8, slSlope: 35, slMachinery: 122,
    targetStrength: 20,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 8 },
    hp: 50,
  },
  // Neutral traffic: sizes, speeds and propulsion after typical 1970s–80s civil ships
  tanker: {
    id: 'tanker', name: 'Supertanker', team: 'neutral', submarine: false, tonnage: 280000,
    maxSpeedKn: 15, accel: 0.008, turnRadius: 1400, turnRateDeg: 0.35, maxDepth: 0, depthRate: 0, draft: 20,
    slBase: 174, slRefKn: 14, slSlope: 40, slMachinery: 138, targetStrength: 40,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 95, selfNoiseRefKn: 14 }, hp: 320,
  },
  container: {
    id: 'container', name: 'Containerschiff', team: 'neutral', submarine: false, tonnage: 40000,
    maxSpeedKn: 23, accel: 0.02, turnRadius: 800, turnRateDeg: 0.7, maxDepth: 0, depthRate: 0, draft: 11,
    slBase: 170, slRefKn: 20, slSlope: 40, slMachinery: 136, targetStrength: 34,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 92, selfNoiseRefKn: 20 }, hp: 170,
  },
  faehre: {
    id: 'faehre', name: 'RoRo-Fähre', team: 'neutral', submarine: false, tonnage: 14000,
    maxSpeedKn: 21, accel: 0.03, turnRadius: 450, turnRateDeg: 1, maxDepth: 0, depthRate: 0, draft: 6,
    slBase: 164, slRefKn: 18, slSlope: 40, slMachinery: 136, targetStrength: 31,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 18 }, hp: 140,
  },
  schlepper: {
    id: 'schlepper', name: 'Hochseeschlepper', team: 'neutral', submarine: false, tonnage: 1600,
    maxSpeedKn: 15, accel: 0.06, turnRadius: 120, turnRateDeg: 3, maxDepth: 0, depthRate: 0, draft: 5,
    slBase: 158, slRefKn: 10, slSlope: 35, slMachinery: 126, targetStrength: 20,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 10 }, hp: 60,
  },
  yacht: {
    id: 'yacht', name: 'Segelyacht', team: 'neutral', submarine: false, tonnage: 25,
    maxSpeedKn: 8, accel: 0.05, turnRadius: 30, turnRateDeg: 4, maxDepth: 0, depthRate: 0, draft: 2,
    slBase: 122, slRefKn: 6, slSlope: 45, slMachinery: 90, targetStrength: 6,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 80, selfNoiseRefKn: 6 }, hp: 10,
  },
  // Supporting units (computer only). Adams-type guided-missile destroyer: the convoy's air defence,
  // a strong bow sonar, no towed array
  ddg: {
    id: 'ddg', name: 'Zerstörer D-5', team: 'west', submarine: false, tonnage: 4700,
    maxSpeedKn: 33, accel: 0.14, turnRateDeg: 2.1, turnRadius: 450, maxDepth: 0, depthRate: 0, draft: 6,
    slBase: 153, slRefKn: 15, slSlope: 45, slMachinery: 131, targetStrength: 26,
    hull: { di: 16, baffleHalfAngle: 30, selfNoiseBase: 73, selfNoiseRefKn: 15, activeSl: 228 }, hp: 110,
  },
  // Fast replenishment ship: the convoy's most valuable hull
  aor: {
    id: 'aor', name: 'Flottenversorger', team: 'west', submarine: false, tonnage: 20000,
    maxSpeedKn: 20, accel: 0.025, turnRateDeg: 0.7, turnRadius: 500, maxDepth: 0, depthRate: 0, draft: 10,
    slBase: 161, slRefKn: 10, slSlope: 40, slMachinery: 134, targetStrength: 33,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 10 }, hp: 190,
  },
  trp: {
    id: 'trp', name: 'Truppentransporter', team: 'west', submarine: false, tonnage: 17000,
    maxSpeedKn: 20, accel: 0.03, turnRateDeg: 0.8, turnRadius: 450, maxDepth: 0, depthRate: 0, draft: 8,
    slBase: 158, slRefKn: 10, slSlope: 40, slMachinery: 132, targetStrength: 31,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 10 }, hp: 140,
  },
  // Wooden or non-magnetic minehunter: quiet, tiny signature, a mine sonar and nothing against boats
  msc: {
    id: 'msc', name: 'Minensucher M-3', team: 'west', submarine: false, tonnage: 450,
    maxSpeedKn: 16, accel: 0.1, turnRateDeg: 3, turnRadius: 160, maxDepth: 0, depthRate: 0, draft: 3,
    slBase: 138, slRefKn: 10, slSlope: 40, slMachinery: 116, targetStrength: 15,
    hull: { di: 6, baffleHalfAngle: 60, selfNoiseBase: 74, selfNoiseRefKn: 10 }, hp: 40,
  },
  // Ocean surveillance ship: crawls along with a very long array and passes its bearings on
  srv: {
    id: 'srv', name: 'Horchschiff T-2', team: 'west', submarine: false, tonnage: 2300,
    maxSpeedKn: 11, accel: 0.04, turnRateDeg: 1.5, turnRadius: 250, maxDepth: 0, depthRate: 0, draft: 5,
    slBase: 136, slRefKn: 5, slSlope: 40, slMachinery: 118, targetStrength: 22,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 8 },
    towed: { di: 27, selfNoise: 45, maxSpeedKn: 6, maxLength: 1800, settleTime: 90 }, hp: 60,
  },
  // Charlie-type boat: anti-ship missiles launched submerged; louder and slower than Project 9
  ssg: {
    id: 'ssg', name: 'Lenkwaffen-U-Boot Projekt 8', team: 'east', submarine: true, tonnage: 5000,
    maxSpeedKn: 24, accel: 0.05, turnRateDeg: 1.8, turnRadius: 420, maxDepth: 350, depthRate: 1.4, planeAngleDeg: 15, draft: 0,
    slBase: 128, slRefKn: 5, slSlope: 50, slMachinery: 121, cavKn: 5, targetStrength: 14,
    hull: { di: 14, baffleHalfAngle: 30, selfNoiseBase: 60, selfNoiseRefKn: 5, activeSl: 212 }, hp: 90,
  },
  // Losos-type midget for coastal water
  ssd: {
    id: 'ssd', name: 'Kleinst-U-Boot Projekt 1', team: 'east', submarine: true, tonnage: 220,
    maxSpeedKn: 8, accel: 0.05, turnRateDeg: 3, turnRadius: 110, maxDepth: 150, depthRate: 1, planeAngleDeg: 15, draft: 0,
    slBase: 105, slRefKn: 4, slSlope: 50, slMachinery: 88, slDiesel: 138, cavKn: 4, targetStrength: 4,
    hull: { di: 9, baffleHalfAngle: 40, selfNoiseBase: 54, selfNoiseRefKn: 4, activeSl: 200 },
    battery: { capacityKnH: 35 }, hp: 35,
  },
  // Intelligence trawler: looks and sounds like a fisherman, bristles with aerials
  agi: {
    id: 'agi', name: 'Aufklärungstrawler', team: 'east', submarine: false, tonnage: 1000,
    maxSpeedKn: 13, accel: 0.05, turnRateDeg: 2, turnRadius: 160, maxDepth: 0, depthRate: 0, draft: 4,
    slBase: 151, slRefKn: 8, slSlope: 35, slMachinery: 121, targetStrength: 20,
    hull: { di: 8, baffleHalfAngle: 60, selfNoiseBase: 80, selfNoiseRefKn: 8 }, hp: 50,
  },
  kreuz: {
    id: 'kreuz', name: 'Kreuzfahrtschiff', team: 'neutral', submarine: false, tonnage: 28000,
    maxSpeedKn: 21, accel: 0.025, turnRateDeg: 0.8, turnRadius: 600, maxDepth: 0, depthRate: 0, draft: 8,
    slBase: 163, slRefKn: 18, slSlope: 40, slMachinery: 137, targetStrength: 34,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 18 }, hp: 180,
  },
  forsch: {
    id: 'forsch', name: 'Forschungsschiff', team: 'neutral', submarine: false, tonnage: 2700,
    maxSpeedKn: 13, accel: 0.05, turnRateDeg: 1.8, turnRadius: 200, maxDepth: 0, depthRate: 0, draft: 5,
    slBase: 142, slRefKn: 8, slSlope: 38, slMachinery: 118, targetStrength: 22,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 85, selfNoiseRefKn: 8 }, hp: 70,
  },
  kuemo: {
    id: 'kuemo', name: 'Küstenmotorschiff', team: 'neutral', submarine: false, tonnage: 1500,
    maxSpeedKn: 12, accel: 0.04, turnRateDeg: 1.8, turnRadius: 180, maxDepth: 0, depthRate: 0, draft: 4,
    slBase: 155, slRefKn: 10, slSlope: 38, slMachinery: 126, targetStrength: 22,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 10 }, hp: 60,
  },
  eisbr: {
    id: 'eisbr', name: 'Eisbrecher', team: 'neutral', submarine: false, tonnage: 14000,
    maxSpeedKn: 18, accel: 0.04, turnRateDeg: 1, turnRadius: 350, maxDepth: 0, depthRate: 0, draft: 9,
    slBase: 166, slRefKn: 12, slSlope: 40, slMachinery: 138, targetStrength: 30,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 92, selfNoiseRefKn: 12 }, hp: 180,
  },
  merchant: {
    id: 'merchant', name: 'Frachter', team: 'west', submarine: false, tonnage: 12000,
    maxSpeedKn: 14, accel: 0.03, turnRateDeg: 0.8, turnRadius: 350, maxDepth: 0, depthRate: 0, draft: 9,
    slBase: 160, slRefKn: 10, slSlope: 40, slMachinery: 132,
    targetStrength: 30,
    hull: { di: 0, baffleHalfAngle: 180, selfNoiseBase: 90, selfNoiseRefKn: 10 },
    hp: 110,
  },
};

export function classSpec(id: ClassId): ClassSpec {
  return CLASSES[id];
}

/** Surface warship escorting the convoy (frigate or corvette). */
export function isEscort(cls: ClassId): boolean {
  return cls === 'ffg' || cls === 'kor' || cls === 'ffv' || cls === 'ffk' || cls === 'ddg';
}

/** Ship the convoy brings home: merchantman, replenishment ship, troop transport. */
export function isCargo(cls: ClassId): boolean {
  return cls === 'merchant' || cls === 'aor' || cls === 'trp';
}

/** Auxiliary with a computer crew that neither hunts nor attacks. */
export function isAuxiliary(cls: ClassId): boolean {
  return cls === 'msc' || cls === 'srv' || cls === 'agi';
}

/** Has a sonar that finds mines ahead. */
export function huntsMines(cls: ClassId): boolean {
  return isEscort(cls) || cls === 'msc';
}

/** Carries a helicopter (dipping sonar, sonobuoys, helo torpedoes). */
export function hasHelicopter(cls: ClassId): boolean {
  return cls === 'ffg';
}

/** Nuclear boat: a submarine without a propulsion battery. */
export function isNuclear(cls: ClassId): boolean {
  return CLASSES[cls].submarine && !CLASSES[cls].battery;
}
