import * as THREE from 'three';

/**
 * Complete 14-Hero Playable DC Roster — every character has a 100% UNIQUE Super Ability,
 * bespoke animation style, traversal physics, speed, jump height, and combat cadence!
 */
export const HERO_PROFILES = {
  armored_batman: {
    id: 'armored_batman',
    name: 'ARMORED BATMAN',
    subtitle: 'DARK KNIGHT // WAYNE-TECH ARSENAL',
    color: '#58d5ff',
    canFly: false,
    canGlide: true,
    runSpeed: 6.8,
    sprintSpeed: 10.8,
    jumpForce: 10.8,
    damageMult: 1.05,
    attackCooldown: 0.34,
    powerColor: 0x58d5ff,
    animStyle: 'batman',
    powers: [
      { type: 'triple_batarang', name: 'Triple Batarang', cooldown: 1.1, desc: '3 homing shock Batarangs in a tactical fan' },
      { type: 'explosive_gel',   name: 'Explosive Gel',   cooldown: 3.4, desc: 'Kinetic Bat-Gel ring blasting nearby thugs' },
      { type: 'bat_swarm',       name: 'Bat-Swarm Storm', cooldown: 7.5, desc: 'ULT: Swirling vortex of 28 Gotham bats shredding foes' },
    ],
  },
  batman_bvs: {
    id: 'batman_bvs',
    name: 'BATMAN (BvS)',
    subtitle: 'MARK IV // ANTI-KRYPTONIAN KIT',
    color: '#88b8e6',
    canFly: false,
    canGlide: true,
    runSpeed: 7.0,
    sprintSpeed: 11.4,
    jumpForce: 11.2,
    damageMult: 1.2,
    attackCooldown: 0.32,
    powerColor: 0x46b8ff,
    animStyle: 'batman',
    powers: [
      { type: 'emp_blast',        name: 'EMP Sonic Dome',   cooldown: 3.0, desc: '13m EMP shockwave stunning foes & disabling grids' },
      { type: 'kryptonite_gas',   name: 'Kryptonite Gas',   cooldown: 4.5, desc: 'Emerald toxic cloud dealing heavy armor-melt DoT' },
      { type: 'batmobile_mortar', name: 'Batmobile Mortar', cooldown: 8.0, desc: 'ULT: 5 armored artillery shells raining explosions' },
    ],
  },
  batman_jl: {
    id: 'batman_jl',
    name: 'BATMAN (JL TACTICAL)',
    subtitle: 'JUSTICE LEAGUE COMMANDER',
    color: '#6ec4ff',
    canFly: false,
    canGlide: true,
    runSpeed: 7.2,
    sprintSpeed: 11.8,
    jumpForce: 11.5,
    damageMult: 1.25,
    attackCooldown: 0.30,
    powerColor: 0x62d8ff,
    animStyle: 'batman',
    powers: [
      { type: 'tactical_missiles', name: 'Batwing Strike',   cooldown: 2.8, desc: 'Twin guided Wayne-Tech micro-missiles from above' },
      { type: 'smoke_vanish',      name: 'Smoke Vanish',     cooldown: 4.8, desc: 'Stealth smoke blinds foes & restores +30% armor' },
      { type: 'orbital_ion_beam',  name: 'Watchtower Ion',   cooldown: 8.5, desc: 'ULT: Colossal satellite ion beam blasting target' },
    ],
  },
  superman: {
    id: 'superman',
    name: 'SUPERMAN',
    subtitle: 'MAN OF STEEL // KRYPTONIAN',
    color: '#4cb4ff',
    canFly: true,
    canGlide: false,
    runSpeed: 8.6,
    sprintSpeed: 15.8,
    flySpeed: 35.0,
    jumpForce: 16.8,
    damageMult: 1.85,
    attackCooldown: 0.29,
    powerColor: 0xff2838,
    animStyle: 'kryptonian',
    powers: [
      { type: 'heat_vision',   name: 'Heat Vision',   cooldown: 2.2, desc: 'Sustained twin crimson laser beams (52m)' },
      { type: 'super_breath',  name: 'Super-Breath',  cooldown: 3.6, desc: '20m hurricane gust hurling foes across the street' },
      { type: 'solar_flare',   name: 'Solar Flare',   cooldown: 8.5, desc: 'ULT: 22m incandescent Kryptonian supernova blast' },
    ],
  },
  supergirl: {
    id: 'supergirl',
    name: 'SUPERGIRL',
    subtitle: 'MAID OF MIGHT // KRYPTONIAN',
    color: '#72dcff',
    canFly: true,
    canGlide: false,
    runSpeed: 8.6,
    sprintSpeed: 15.6,
    flySpeed: 34.0,
    jumpForce: 16.4,
    damageMult: 1.65,
    attackCooldown: 0.27,
    powerColor: 0x8ef2ff,
    animStyle: 'kryptonian',
    powers: [
      { type: 'freeze_breath',   name: 'Freeze Breath',  cooldown: 3.2, desc: 'Arctic frost cone freezing enemies in ice blocks' },
      { type: 'twin_solar_beam', name: 'Solar Eye-Beam', cooldown: 2.4, desc: 'Precision rapid crimson heat beams' },
      { type: 'orbital_dive',    name: 'Meteor Dive',    cooldown: 8.0, desc: 'ULT: Skyward rocket crash crater shockwave (18m)' },
    ],
  },
  flash: {
    id: 'flash',
    name: 'THE FLASH',
    subtitle: 'SCARLET SPEEDSTER // SPEED FORCE',
    color: '#ff4848',
    canFly: false,
    canGlide: false,
    runSpeed: 15.0,
    sprintSpeed: 29.0,
    jumpForce: 15.0,
    damageMult: 1.2,
    attackCooldown: 0.16,
    powerColor: 0x55dcff,
    trailColor: 0x55dcff,
    animStyle: 'speedster',
    powers: [
      { type: 'speed_blitz',     name: 'Speed Time Blitz', cooldown: 5.0, desc: 'Slows world time to 0.22x while Flash hyper-sprints' },
      { type: 'cyclone_tornado', name: 'Cyclone Tornado',  cooldown: 4.0, desc: 'Spins a towering Speed Force wind vortex (11m)' },
      { type: 'lightning_dash',  name: 'Infinite Dash',    cooldown: 6.5, desc: 'ULT: 24m blinding lightning blur slamming all in path' },
    ],
  },
  wonderwoman: {
    id: 'wonderwoman',
    name: 'WONDER WOMAN',
    subtitle: 'AMAZON WARRIOR // OLYMPIAN',
    color: '#ffc852',
    canFly: false,
    canGlide: true,
    runSpeed: 8.8,
    sprintSpeed: 15.0,
    jumpForce: 19.0,
    damageMult: 1.75,
    attackCooldown: 0.27,
    powerColor: 0xffcc48,
    animStyle: 'warrior',
    powers: [
      { type: 'bracelet_wave',  name: 'Bracelet Blast', cooldown: 2.8, desc: 'Crossed gauntlets unleash 16m golden shockwave' },
      { type: 'lasso_snare',    name: 'Lasso of Truth', cooldown: 3.4, desc: 'Golden lasso beam yanks & binds enemy in place' },
      { type: 'godkiller_wrath',name: 'Zeus Godkiller', cooldown: 8.5, desc: 'ULT: Blazing Olympian lightning dome + sky strike' },
    ],
  },
  blackadam: {
    id: 'blackadam',
    name: 'BLACK ADAM',
    subtitle: 'CHAMPION OF KAHNDAQ // SIX GODS',
    color: '#ffcc38',
    canFly: true,
    canGlide: false,
    runSpeed: 8.8,
    sprintSpeed: 16.0,
    flySpeed: 36.0,
    jumpForce: 17.2,
    damageMult: 1.9,
    attackCooldown: 0.29,
    powerColor: 0xffcc32,
    trailColor: 0xffcc32,
    animStyle: 'blackadam',
    powers: [
      { type: 'kahndaq_chain',  name: 'Chain Lightning', cooldown: 2.6, desc: 'Golden lightning arcs across up to 4 targets' },
      { type: 'aton_nova',      name: 'Aton Nova',       cooldown: 4.0, desc: '14m black-gold radial thunder detonation' },
      { type: 'six_gods_storm', name: 'Six Gods Storm',  cooldown: 8.5, desc: 'ULT: 5 massive golden lightning pillars rain down' },
    ],
  },
  shazam: {
    id: 'shazam',
    name: 'SHAZAM',
    subtitle: 'CHAMPION OF ETERNITY',
    color: '#ffe478',
    canFly: true,
    canGlide: false,
    runSpeed: 8.6,
    sprintSpeed: 15.4,
    flySpeed: 33.5,
    jumpForce: 16.5,
    damageMult: 1.75,
    attackCooldown: 0.28,
    powerColor: 0xfff08a,
    trailColor: 0xffe878,
    animStyle: 'shazam',
    powers: [
      { type: 'shazam_bolt',       name: 'SHAZAM! Bolt',  cooldown: 3.2, desc: 'Colossal white-gold sky-to-earth thunderbolt' },
      { type: 'zeus_bolt_spear',   name: 'Bolt of Zeus',  cooldown: 2.0, desc: 'High-speed piercing electric lightning spear' },
      { type: 'eternity_clap',     name: 'Thunderclap',   cooldown: 7.5, desc: 'ULT: Twin 18m storm shockwaves + heals +35% HP' },
    ],
  },
  hawkman: {
    id: 'hawkman',
    name: 'HAWKMAN',
    subtitle: 'NTH-METAL THANAGARIAN',
    color: '#f5b342',
    canFly: true,
    canGlide: false,
    runSpeed: 7.8,
    sprintSpeed: 13.4,
    flySpeed: 31.0,
    jumpForce: 15.5,
    damageMult: 1.7,
    attackCooldown: 0.29,
    powerColor: 0xf5b342,
    animStyle: 'winged',
    powers: [
      { type: 'meteor_slam',       name: 'Meteor Slam',   cooldown: 3.0, desc: 'Wing-boosted overhead Nth-Metal mace shockwave' },
      { type: 'wing_gale',         name: 'Gale Wing Gust',cooldown: 3.5, desc: '16m golden wind-shear blast knocking foes back' },
      { type: 'thanagar_barrage',  name: 'Sky Meteors',   cooldown: 8.0, desc: 'ULT: 4 blazing Nth-Metal energy meteors rain down' },
    ],
  },
  cyborg: {
    id: 'cyborg',
    name: 'CYBORG',
    subtitle: 'MOTHER BOX // APOCALYPTIC TECH',
    color: '#ff5268',
    canFly: true,
    canGlide: false,
    runSpeed: 7.6,
    sprintSpeed: 12.8,
    flySpeed: 28.5,
    jumpForce: 14.0,
    damageMult: 1.55,
    attackCooldown: 0.31,
    powerColor: 0x4de2ff,
    animStyle: 'tech',
    powers: [
      { type: 'sonic_cannon',    name: 'White Noise',    cooldown: 2.5, desc: '42m pulsing cyan sonic plasma cannon beam' },
      { type: 'boom_tube_warp',  name: 'Boom Tube Warp', cooldown: 4.2, desc: 'Opens glowing portal & teleports 22m forward' },
      { type: 'plasma_overdrive',name: 'Overdrive Volley',cooldown: 8.0, desc: 'ULT: 6 homing plasma blasts + heals +40% armor' },
    ],
  },
  bluebeetle: {
    id: 'bluebeetle',
    name: 'BLUE BEETLE',
    subtitle: 'KHAJI-DA SCARAB ARMOR',
    color: '#38d8ff',
    canFly: true,
    canGlide: false,
    runSpeed: 8.4,
    sprintSpeed: 14.5,
    flySpeed: 31.5,
    jumpForce: 15.4,
    damageMult: 1.5,
    attackCooldown: 0.26,
    powerColor: 0x38d8ff,
    animStyle: 'tech',
    powers: [
      { type: 'scarab_swarm',     name: 'Scarab Swarm',   cooldown: 2.6, desc: '5 curving homing cyan plasma missiles' },
      { type: 'scarab_blades',    name: 'Energy Blades',  cooldown: 3.4, desc: 'Twin 3D Scarab plasma blades spinning 360 deg' },
      { type: 'khajida_overbeam', name: 'Scarab Cannon',  cooldown: 8.0, desc: 'ULT: Colossal 45m electric-blue Scarab mega-beam' },
    ],
  },
  aquaman_jl: {
    id: 'aquaman_jl',
    name: 'AQUAMAN',
    subtitle: 'KING OF ATLANTIS // TRIDENT',
    color: '#38e5c4',
    canFly: false,
    canGlide: false,
    runSpeed: 8.4,
    sprintSpeed: 14.0,
    jumpForce: 16.8,
    damageMult: 1.7,
    attackCooldown: 0.30,
    powerColor: 0x2de8d0,
    animStyle: 'warrior',
    powers: [
      { type: 'tidal_vortex',  name: 'Tidal Vortex',  cooldown: 3.0, desc: '14m swirling Atlantean water geyser & hydro wave' },
      { type: 'hydro_bolt',    name: 'Poseidon Bolt', cooldown: 2.2, desc: 'High-velocity piercing hydro-electric spear' },
      { type: 'tsunami_wall',  name: 'Tsunami Surge', cooldown: 7.8, desc: 'ULT: Massive 14m wide rushing ocean wave wall' },
    ],
  },
  aquaman_18: {
    id: 'aquaman_18',
    name: 'KING ARTHUR',
    subtitle: 'ROYAL GOLD ARMOR // SEVEN SEAS',
    color: '#f5c842',
    canFly: false,
    canGlide: false,
    runSpeed: 8.4,
    sprintSpeed: 14.0,
    jumpForce: 16.8,
    damageMult: 1.75,
    attackCooldown: 0.30,
    powerColor: 0xffd24c,
    animStyle: 'warrior',
    powers: [
      { type: 'trident_lance',  name: 'Trident Lance',  cooldown: 2.0, desc: 'Piercing spectral golden Trident w/ hydro burst' },
      { type: 'ocean_shield',   name: 'Atlantean Aegis',cooldown: 5.5, desc: '5s glowing hydro-gold barrier shielding Arthur' },
      { type: 'seven_seas_call',name: 'Seven Seas Call',cooldown: 8.2, desc: 'ULT: 5 towering water geysers erupt across 20m' },
    ],
  },
  doomsday: {
    id: 'doomsday',
    name: 'DOOMSDAY',
    subtitle: 'VILLAIN // ULTIMATE MONSTER',
    color: '#ff5222',
    canFly: false,
    canGlide: false,
    runSpeed: 8.8,
    sprintSpeed: 15.6,
    jumpForce: 21.5,
    damageMult: 2.25,
    attackCooldown: 0.34,
    powerColor: 0xff4e18,
    trailColor: 0xff5a18,
    animStyle: 'doomsday',
    powers: [
      { type: 'doomsday_thermal', name: 'Thermal Eye-Blast', cooldown: 2.4, desc: 'Scorching fiery-orange Kryptonian thermal eye beams' },
      { type: 'bone_quake',       name: 'Bone-Spike Quake',  cooldown: 3.8, desc: '16m volcanic slam erupting jagged bone spikes' },
      { type: 'adaptive_nova',    name: 'Adaptive Supernova',cooldown: 8.5, desc: 'ULT: 24m molten blast + heals +50% HP rage' },
    ],
  },
  doctordoom: {
    id: 'doctordoom',
    name: 'DOCTOR DOOM',
    subtitle: 'VILLAIN // MONARCH OF LATVERIA',
    color: '#28ff72',
    canFly: true,
    canGlide: false,
    runSpeed: 7.8,
    sprintSpeed: 13.6,
    flySpeed: 31.0,
    jumpForce: 15.5,
    damageMult: 1.75,
    attackCooldown: 0.30,
    powerColor: 0x28ff72,
    trailColor: 0x28ff72,
    animStyle: 'doom',
    powers: [
      { type: 'doom_finger_lasers', name: 'Latverian Lasers', cooldown: 2.0, desc: '3 blazing emerald gauntlet plasma lasers (48m)' },
      { type: 'doom_force_field',   name: 'Arcane Force Field',cooldown: 5.5, desc: '5.5s emerald runic shield + +25% HP + shock' },
      { type: 'doom_sigil_apoc',    name: 'Latverian Sigil',   cooldown: 8.5, desc: 'ULT: 18m emerald arcane sigil + twin mystic pillars' },
    ],
  },
};

// Backwards-compatible helper getters for slot 0
for (const p of Object.values(HERO_PROFILES)) {
  p.powerType = p.powers[0].type;
  p.powerName = p.powers[0].name;
  p.powerCooldown = p.powers[0].cooldown;
  p.powerDesc = p.powers.map((pw, i) => `[${['Q','1','2'][i]}] ${pw.name}`).join(' · ');
}

export const HERO_ORDER = [
  'armored_batman',
  'superman',
  'doomsday',
  'doctordoom',
  'blackadam',
  'supergirl',
  'flash',
  'wonderwoman',
  'shazam',
  'hawkman',
  'cyborg',
  'bluebeetle',
  'aquaman_jl',
  'aquaman_18',
  'batman_bvs',
  'batman_jl',
];

/**
 * Enhanced Hero-Specific Skeletal Animator for all 13 DCEU rigged characters:
 * - Drives full multi-mesh bone groups (hips, spine, chest, neck, head, clavicles,
 *   arms, elbows, wrists, thighs, knees, ankles, Hawkman wings, AND dynamic cape/cloak bones!).
 * - Gives every hero a signature idle silhouette, distinct run/sprint, distinct flight pose
 *   (Superman fist-forward, Black Adam folded-arms hover, Hawkman wingbeats, Cyborg/Beetle thrusters),
 *   and bespoke cast animations for all 14 unique Super Abilities!
 */
class UniversalDCAnimator {
  constructor(heroGroup, profile) {
    this.group = heroGroup;
    this.profile = profile;
    this.slots = {};
    this.wingsL = [];
    this.wingsR = [];
    this.capeBones = [];

    this._qChar = new THREE.Quaternion();
    this._qDelta = new THREE.Quaternion();
    this._qTarget = new THREE.Quaternion();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this.stridePhase = 0;
    this.animTime = 0;
    this.lastFootstepHalf = 0;
    this.attackTimer = 0;
    this.attackIdx = 0;
    this.counterTimer = 0;
    this.dodgeTimer = 0;
    this.takedownTimer = 0;
    this.powerTimer = 0;
    this.powerDuration = 0.65;
    this.activePowerType = null;
    this.landImpactTimer = 0;
    this.softLandTimer = 0;
    this.jumpTime = 0;

    this._bindSkeleton();
  }

  _bindSkeleton() {
    const savedPos = this.group.position.clone();
    const savedRot = this.group.rotation.clone();
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.updateMatrixWorld(true);

    const patterns = {
      hips:      /^(mixamorig:?|root_)?(hips|pelvis)(_\d+)?$/i,
      spine:     /^(mixamorig:?)?(spine|spine_lower|spine1)(_\d+)?$/i,
      chest:     /^(mixamorig:?)?(spine2|spine_upper|chest)(_\d+)?$/i,
      neck:      /^(mixamorig:?)?(neck|head_neck_lower)(_\d+)?$/i,
      head:      /^(mixamorig:?)?(head|head_neck_upper)(_\d+)?$/i,
      clavL:     /^(mixamorig:?)?(leftshoulder|arm_left_shoulder_1|clavicle_left|shoulder\.?l)(_\d+)?$/i,
      clavR:     /^(mixamorig:?)?(rightshoulder|arm_right_shoulder_1|clavicle_right|shoulder\.?r)(_\d+)?$/i,
      upperArmL: /^(mixamorig:?)?(leftarm|arm_left_shoulder_2|shoulder_left_?|upper_arm\.?l)(_\d+)?$/i,
      upperArmR: /^(mixamorig:?)?(rightarm|arm_right_shoulder_2|shoulder_right_?|upper_arm\.?r)(_\d+)?$/i,
      lowerArmL: /^(mixamorig:?)?(leftforearm|arm_left_elbow|elbow_left_?|forearm\.?l)(_\d+)?$/i,
      lowerArmR: /^(mixamorig:?)?(rightforearm|arm_right_elbow|elbow_right_?|forearm\.?r)(_\d+)?$/i,
      handL:     /^(mixamorig:?)?(lefthand|arm_left_wrist|wrist_left|hand\.?l)(_\d+)?$/i,
      handR:     /^(mixamorig:?)?(righthand|arm_right_wrist|wrist_right|hand\.?r)(_\d+)?$/i,
      thighL:    /^(mixamorig:?)?(leftupleg|leg_left_thigh|thigh_left|thigh\.?l)(_\d+)?$/i,
      thighR:    /^(mixamorig:?)?(rightupleg|leg_right_thigh|thigh_right|thigh\.?r)(_\d+)?$/i,
      calfL:     /^(mixamorig:?)?(leftleg|leg_left_knee|knee_left|shin\.?l)(_\d+)?$/i,
      calfR:     /^(mixamorig:?)?(rightleg|leg_right_knee|knee_right|shin\.?r)(_\d+)?$/i,
      footL:     /^(mixamorig:?)?(leftfoot|leg_left_ankle|ankle_left|foot\.?l)(_\d+)?$/i,
      footR:     /^(mixamorig:?)?(rightfoot|leg_right_ankle|ankle_right|foot\.?r)(_\d+)?$/i,
    };

    for (const key of Object.keys(patterns)) this.slots[key] = [];

    this.group.traverse((obj) => {
      if (!obj.isBone) return;
      const n = obj.name;

      // Capture Hawkman wings!
      if (/^LeftWing[1-6]$/i.test(n) || /^RightWing[1-6]$/i.test(n)) {
        const pwq = new THREE.Quaternion();
        if (obj.parent) obj.parent.getWorldQuaternion(pwq);
        const rec = {
          bone: obj,
          restLocalQ: obj.quaternion.clone(),
          parentWorldQ: pwq,
          invParentWorldQ: pwq.clone().invert(),
          curRx: 0, curRy: 0, curRz: 0,
        };
        if (/^LeftWing/i.test(n)) this.wingsL.push(rec);
        else this.wingsR.push(rec);
        return;
      }

      // Capture dynamic cape / cloak / drag bones (Superman, Supergirl, Shazam, Black Adam, Batman BvS/JL!)
      if (/(cape|cloak|dragjoint)/i.test(n) && !/end$/i.test(n)) {
        const pwq = new THREE.Quaternion();
        if (obj.parent) obj.parent.getWorldQuaternion(pwq);
        this.capeBones.push({
          bone: obj,
          restLocalQ: obj.quaternion.clone(),
          parentWorldQ: pwq,
          invParentWorldQ: pwq.clone().invert(),
          phase: this.capeBones.length * 0.55,
          curRx: 0, curRy: 0, curRz: 0,
        });
        return;
      }

      for (const [slot, rx] of Object.entries(patterns)) {
        if (rx.test(n)) {
          const pwq = new THREE.Quaternion();
          if (obj.parent) obj.parent.getWorldQuaternion(pwq);
          this.slots[slot].push({
            bone: obj,
            restLocalQ: obj.quaternion.clone(),
            parentWorldQ: pwq,
            invParentWorldQ: pwq.clone().invert(),
            curRx: 0, curRy: 0, curRz: 0,
          });
          break;
        }
      }
    });

    this.group.position.copy(savedPos);
    this.group.rotation.copy(savedRot);
    this.group.updateMatrixWorld(true);
  }

  _poseSlot(slotName, rx, ry, rz, blend) {
    const arr = this.slots[slotName];
    if (!arr || arr.length === 0) return;
    for (let i = 0; i < arr.length; i++) {
      const m = arr[i];
      m.curRx = THREE.MathUtils.lerp(m.curRx, rx, blend);
      m.curRy = THREE.MathUtils.lerp(m.curRy, ry, blend);
      m.curRz = THREE.MathUtils.lerp(m.curRz, rz, blend);
      this._euler.set(m.curRx, m.curRy, m.curRz, 'YXZ');
      this._qChar.setFromEuler(this._euler);
      this._qDelta.copy(m.invParentWorldQ).multiply(this._qChar).multiply(m.parentWorldQ);
      this._qTarget.copy(this._qDelta).multiply(m.restLocalQ);
      m.bone.quaternion.copy(this._qTarget);
    }
  }

  _poseWings(flapAngle, sweepAngle, blend) {
    for (let i = 0; i < this.wingsL.length; i++) {
      const m = this.wingsL[i];
      const w = (i + 1) / this.wingsL.length;
      m.curRx = THREE.MathUtils.lerp(m.curRx, sweepAngle * w, blend);
      m.curRy = THREE.MathUtils.lerp(m.curRy, flapAngle * (0.4 + w * 0.6), blend);
      m.curRz = THREE.MathUtils.lerp(m.curRz, flapAngle * 0.35 * w, blend);
      this._euler.set(m.curRx, m.curRy, m.curRz, 'YXZ');
      this._qChar.setFromEuler(this._euler);
      this._qDelta.copy(m.invParentWorldQ).multiply(this._qChar).multiply(m.parentWorldQ);
      m.bone.quaternion.copy(this._qDelta.multiply(m.restLocalQ));
    }
    for (let i = 0; i < this.wingsR.length; i++) {
      const m = this.wingsR[i];
      const w = (i + 1) / this.wingsR.length;
      m.curRx = THREE.MathUtils.lerp(m.curRx, sweepAngle * w, blend);
      m.curRy = THREE.MathUtils.lerp(m.curRy, -flapAngle * (0.4 + w * 0.6), blend);
      m.curRz = THREE.MathUtils.lerp(m.curRz, -flapAngle * 0.35 * w, blend);
      this._euler.set(m.curRx, m.curRy, m.curRz, 'YXZ');
      this._qChar.setFromEuler(this._euler);
      this._qDelta.copy(m.invParentWorldQ).multiply(this._qChar).multiply(m.parentWorldQ);
      m.bone.quaternion.copy(this._qDelta.multiply(m.restLocalQ));
    }
  }

  _animateCapes(time, speed, isAirborne, blend) {
    if (this.capeBones.length === 0) return;
    const flow = THREE.MathUtils.clamp(speed * 0.015, 0, 0.25);
    const freq = 4.2 + Math.min(speed * 0.45, 9.0);
    for (let i = 0; i < this.capeBones.length; i++) {
      const m = this.capeBones[i];
      const wave = Math.sin(time * freq - m.phase) * (0.04 + flow * 0.5);
      const lift = isAirborne ? 0.06 + flow * 0.4 : 0.03 + flow;
      m.curRx = THREE.MathUtils.lerp(m.curRx, lift + wave, blend * 0.7);
      m.curRz = THREE.MathUtils.lerp(m.curRz, Math.cos(time * freq * 0.7 + m.phase) * 0.04, blend * 0.7);
      this._euler.set(m.curRx, 0, m.curRz, 'YXZ');
      this._qChar.setFromEuler(this._euler);
      this._qDelta.copy(m.invParentWorldQ).multiply(this._qChar).multiply(m.parentWorldQ);
      m.bone.quaternion.copy(this._qDelta.multiply(m.restLocalQ));
    }
  }

  resetBindPose() {
    for (const arr of Object.values(this.slots)) {
      for (const m of arr) {
        m.curRx = m.curRy = m.curRz = 0;
        m.bone.quaternion.copy(m.restLocalQ);
      }
    }
    for (const m of [...this.wingsL, ...this.wingsR, ...this.capeBones]) {
      m.curRx = m.curRy = m.curRz = 0;
      m.bone.quaternion.copy(m.restLocalQ);
    }
  }

  triggerPowerPose(powerType) {
    this.activePowerType = powerType;
    const durMap = {
      heat_vision: 1.15,
      freeze_breath: 1.1,
      sonic_cannon: 0.95,
      bracelet_wave: 0.72,
      shazam_bolt: 0.78,
      meteor_slam: 0.85,
      tidal_vortex: 0.78,
      emp_blast: 0.72,
      kahndaq_chain: 0.72,
      scarab_swarm: 0.68,
      tactical_missiles: 0.65,
      trident_lance: 0.52,
      speed_blitz: 0.45,
      triple_batarang: 0.42,
    };
    this.powerDuration = durMap[powerType] || 0.6;
    this.powerTimer = this.powerDuration;
  }

  update(dt, time, stateInfo, onFootstep) {
    const { velocity, state, isCrouching, bank = 0, pitch = 0 } = stateInfo;
    this.animTime += dt;

    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.counterTimer = Math.max(0, this.counterTimer - dt);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    this.takedownTimer = Math.max(0, this.takedownTimer - dt);
    this.powerTimer = Math.max(0, this.powerTimer - dt);
    this.landImpactTimer = Math.max(0, this.landImpactTimer - dt);
    this.softLandTimer = Math.max(0, this.softLandTimer - dt);
    if (state === 'jump' || state === 'fall') this.jumpTime += dt; else this.jumpTime = 0;

    const blend = Math.min(1, dt * 14.0);
    const horizSpeed = Math.hypot(velocity.x, velocity.z);
    const totalSpeed = velocity.length();
    const breath = Math.sin(time * 2.4);
    const style = this.profile.animStyle || 'kryptonian';

    // HERO-SPECIFIC DEFAULT IDLE STANCES!
    let hips = [0.02, 0, 0];
    let spine = [0.02 + breath * 0.014, 0, 0];
    let chest = [0.02 + breath * 0.016, 0, 0];
    let head = [0.02, Math.sin(time * 0.55) * 0.14, 0];
    let clavL = [0, 0, 0], clavR = [0, 0, 0];
    let uArmL = [0.04, 0, -0.04], lArmL = [-0.26, 0, 0];
    let uArmR = [0.04, 0,  0.04], lArmR = [-0.26, 0, 0];
    let thighL = [-0.03, 0, 0], calfL = [0.06, 0, 0], footL = [0, 0, 0];
    let thighR = [0.04, 0, 0], calfR = [0.08, 0, 0], footR = [0, 0, 0];
    let wingFlap = Math.sin(time * 1.9) * 0.10;
    let wingSweep = 0;
    let rootTiltX = 0, rootTiltZ = 0, rootBobY = 0;

    if (style === 'blackadam') {
      // Menacing Imperious Hovering Idle with Arms Folded Across Chest!
      rootBobY = 0.28 + Math.sin(time * 2.1) * 0.09;
      spine = [-0.06, 0, 0];
      uArmL = [-0.52, -0.45, -0.18]; lArmL = [-1.45, -0.4, 0];
      uArmR = [-0.52,  0.45,  0.18]; lArmR = [-1.45,  0.4, 0];
      thighL = [0.08, 0, -0.05]; calfL = [0.22, 0, 0]; footL = [0.35, 0, 0];
      thighR = [-0.06, 0, 0.05]; calfR = [0.12, 0, 0]; footR = [0.35, 0, 0];
    } else if (style === 'warrior') {
      // Agile Warrior Guard Stance (Wonder Woman / Aquaman)
      hips = [0.04, -0.22, 0];
      spine = [0.05, 0.18, 0];
      uArmL = [-0.45, 0.25, -0.12]; lArmL = [-0.88, 0, 0];
      uArmR = [-0.25, -0.18, 0.12]; lArmR = [-0.72, 0, 0];
      thighL = [-0.14, 0.08, -0.06]; calfL = [0.22, 0, 0];
      thighR = [0.12, -0.08,  0.06]; calfR = [0.18, 0, 0];
    } else if (style === 'speedster') {
      // Energetic Flash Sprinter Ready Stance
      const vibe = Math.sin(time * 16) * 0.012;
      rootBobY = -0.06 + breath * 0.015;
      spine = [0.16, -0.16, 0];
      head = [-0.14, 0.14, 0];
      uArmL = [-0.35 + vibe, 0.15, -0.16]; lArmL = [-1.05, 0, 0];
      uArmR = [0.25 - vibe, -0.12,  0.16]; lArmR = [-0.95, 0, 0];
      thighL = [-0.22, 0, -0.06]; calfL = [0.36, 0, 0];
      thighR = [0.16, 0,  0.06]; calfR = [0.28, 0, 0];
    } else if (style === 'kryptonian' || style === 'shazam') {
      // Regal Chest-Out Heroic Stance
      spine = [-0.04 + breath * 0.018, 0, 0];
      chest = [-0.05 + breath * 0.018, 0, 0];
      uArmL = [0.06, 0, -0.14]; lArmL = [-0.42, 0, 0];
      uArmR = [0.06, 0,  0.14]; lArmR = [-0.42, 0, 0];
      thighL = [-0.04, 0.08, -0.06];
      thighR = [0.04, -0.08,  0.06];
    } else if (style === 'tech') {
      uArmR = [-0.42, 0, 0.08]; lArmR = [-0.65, 0, 0];
      uArmL = [-0.15, 0, -0.12]; lArmL = [-0.55, 0, 0];
    } else if (style === 'doomsday') {
      // Doomsday starts in wide T-pose -> lower massive monster arms (-1.08 / +1.08) into menacing hunched brawler stance!
      spine = [0.22 + breath * 0.03, 0, 0];
      chest = [0.16, 0, 0];
      head = [-0.20, Math.sin(time * 0.8) * 0.18, 0];
      uArmL = [-0.22, 0, -1.08]; lArmL = [-0.55, 0, 0];
      uArmR = [-0.22, 0,  1.08]; lArmR = [-0.55, 0, 0];
      thighL = [-0.18, 0.1, -0.08]; calfL = [0.34, 0, 0];
      thighR = [0.14, -0.1,  0.08]; calfR = [0.28, 0, 0];
    } else if (style === 'doom') {
      // Victor Von Doom: Imperious armored Latverian sorcerer stance!
      spine = [-0.04 + breath * 0.014, 0, 0];
      uArmL = [0.12, 0, -0.18]; lArmL = [-0.55, 0, 0];
      uArmR = [-0.36, 0,  0.14]; lArmR = [-0.72, 0, 0];
    }

    // =========================================================================
    // OVERRIDES: SIGNATURE SUPER ABILITIES -> COMBAT -> MOVEMENT -> FLIGHT
    // =========================================================================
    if (this.powerTimer > 0) {
      const p = 1 - this.powerTimer / this.powerDuration;
      const pt = this.activePowerType;
      if (pt === 'heat_vision' || pt === 'twin_solar_beam' || pt === 'doomsday_thermal') {
        spine = [0.14, 0, 0];
        head = [-0.08, 0, 0];
        const armDrop = style === 'doomsday' ? 1.0 : 0.25;
        uArmL = [0.22, 0, -armDrop]; lArmL = [-0.65, 0, 0];
        uArmR = [0.22, 0,  armDrop]; lArmR = [-0.65, 0, 0];
        thighL = [-0.18, 0, -0.08]; calfL = [0.24, 0, 0];
        thighR = [0.16, 0,  0.08]; calfR = [0.18, 0, 0];
      } else if (pt === 'doom_finger_lasers') {
        hips = [0.04, -0.26, 0];
        spine = [0.04, 0.24, 0];
        uArmR = [-1.52, 0, 0.06]; lArmR = [-0.08, 0, 0];
        uArmL = [0.18, 0, -0.22]; lArmL = [-0.65, 0, 0];
      } else if (pt === 'doom_force_field' || pt === 'doom_sigil_apoc') {
        rootBobY = 0.45 * Math.sin(p * Math.PI);
        spine = [-0.12, 0, 0];
        uArmL = [-1.65, -0.25, -0.35]; lArmL = [-0.35, 0, 0];
        uArmR = [-1.65,  0.25,  0.35]; lArmR = [-0.35, 0, 0];
      } else if (pt === 'bone_quake' || pt === 'adaptive_nova') {
        const drop = Math.sin(p * Math.PI);
        rootBobY = pt === 'adaptive_nova' ? 0.35 * drop : -0.35 * drop;
        spine = [pt === 'adaptive_nova' ? -0.32 * drop : 0.55 * drop, 0, 0];
        uArmL = [pt === 'adaptive_nova' ? -0.4 : -1.25, 0, -0.75];
        uArmR = [pt === 'adaptive_nova' ? -0.4 : -1.25, 0,  0.75];
      } else if (pt === 'freeze_breath' || pt === 'super_breath') {
        spine = [0.16, 0, 0];
        head = [0.04, 0, 0];
        uArmL = [0.28, 0, -0.35]; lArmL = [-0.55, 0, 0];
        uArmR = [0.28, 0,  0.35]; lArmR = [-0.55, 0, 0];
      } else if (pt === 'bracelet_wave' || pt === 'godkiller_wrath' || pt === 'eternity_clap') {
        if (p < 0.38) {
          spine = [0.15, 0, 0];
          uArmL = [-1.15, -0.55, -0.1]; lArmL = [-1.15, 0, 0];
          uArmR = [-1.15,  0.55,  0.1]; lArmR = [-1.15, 0, 0];
        } else {
          const blast = Math.min(1, (p - 0.38) / 0.3);
          spine = [-0.15 * blast, 0, 0];
          uArmL = [-0.3, 0,  1.25 * blast]; lArmL = [-0.15, 0, 0];
          uArmR = [-0.3, 0, -1.25 * blast]; lArmR = [-0.15, 0, 0];
        }
      } else if (pt === 'shazam_bolt' || pt === 'six_gods_storm' || pt === 'solar_flare' || pt === 'thanagar_barrage' || pt === 'seven_seas_call') {
        rootBobY = (pt === 'solar_flare' ? 1.15 : 0.35) * Math.sin(p * Math.PI);
        spine = [-0.22, 0, 0];
        head = [-0.42, 0, 0];
        uArmR = [-2.95, 0, -0.18]; lArmR = [-0.12, 0, 0];
        uArmL = pt === 'solar_flare' || pt === 'six_gods_storm' ? [-2.75, 0, 0.18] : [0.35, 0, -0.35];
        lArmL = [-0.25, 0, 0];
        wingFlap = 0.65 * Math.sin(p * Math.PI);
      } else if (pt === 'kahndaq_chain' || pt === 'aton_nova' || pt === 'ocean_shield') {
        rootBobY = 0.52;
        spine = [0.06, 0, 0];
        uArmL = [-1.52, -0.22, -0.15]; lArmL = [-0.12, 0, 0];
        uArmR = [-1.52,  0.22,  0.15]; lArmR = [-0.12, 0, 0];
      } else if (pt === 'meteor_slam' || pt === 'orbital_dive') {
        if (p < 0.42) {
          rootBobY = Math.sin((p / 0.42) * Math.PI * 0.5) * 1.8;
          uArmL = [-2.5, 0, -0.2]; uArmR = [-2.5, 0, 0.2];
          wingFlap = 0.72;
        } else {
          const slam = Math.min(1, (p - 0.42) / 0.28);
          rootBobY = (1 - slam) * 1.8 - 0.24 * slam;
          spine = [0.48 * slam, 0, 0];
          uArmL = [-0.85, 0, -0.1]; uArmR = [-0.85, 0, 0.1];
          thighL = [-0.85 * slam, 0, 0]; calfL = [1.2 * slam, 0, 0];
          wingFlap = -0.55 * slam;
        }
      } else if (pt === 'sonic_cannon' || pt === 'khajida_overbeam' || pt === 'plasma_overdrive' || pt === 'lasso_snare') {
        hips = [0.06, -0.32, 0];
        spine = [0.06, 0.25, 0];
        uArmR = [-1.55, 0, 0.04]; lArmR = [-0.05, 0, 0];
        uArmL = pt === 'khajida_overbeam' ? [-1.55, 0, -0.04] : [-1.15, -0.45, -0.1];
        lArmL = pt === 'khajida_overbeam' ? [-0.05, 0, 0] : [-0.95, 0, 0];
      } else if (pt === 'scarab_blades' || pt === 'cyclone_tornado') {
        hips = [0.06, p * Math.PI * 4, 0];
        uArmL = [-0.25, 0,  1.2]; lArmL = [-0.15, 0, 0];
        uArmR = [-0.25, 0, -1.2]; lArmR = [-0.15, 0, 0];
      } else if (pt === 'wing_gale') {
        spine = [-0.1, 0, 0];
        uArmL = [-0.4, 0,  1.1 * Math.sin(p * Math.PI)];
        uArmR = [-0.4, 0, -1.1 * Math.sin(p * Math.PI)];
        wingFlap = Math.sin(p * Math.PI * 2) * 0.85;
      } else if (pt === 'scarab_swarm' || pt === 'tsunami_wall') {
        rootBobY = -0.14;
        spine = [0.16, 0, 0];
        uArmL = [-0.75, 0,  0.55]; lArmL = [-0.45, 0, 0];
        uArmR = [-0.75, 0, -0.55]; lArmR = [-0.45, 0, 0];
      } else if (pt === 'tidal_vortex' || pt === 'explosive_gel' || pt === 'smoke_vanish') {
        const slam = Math.sin(p * Math.PI);
        rootBobY = -0.26 * slam;
        spine = [0.38 * slam, 0, 0];
        uArmR = [-1.35 * slam - 0.3, 0, 0.1]; lArmR = [-0.45, 0, 0];
        uArmL = [-1.25 * slam - 0.2, 0, -0.1]; lArmL = [-0.55, 0, 0];
        thighL = [-0.65 * slam, 0, 0]; calfL = [0.95 * slam, 0, 0];
      } else if (pt === 'emp_blast') {
        const drop = Math.sin(p * Math.PI);
        rootBobY = -0.36 * drop;
        spine = [0.5 * drop, 0, 0];
        uArmR = [-1.15 * drop, 0, 0.1];
        thighL = [-1.05 * drop, 0, 0]; calfL = [1.45 * drop, 0, 0];
      } else {
        const snap = Math.sin(p * Math.PI);
        spine = [0.12, -0.45 + p * 1.1, 0];
        uArmR = [-1.85 * snap - 0.25, 0, 0.15]; lArmR = [-0.2, 0, 0];
      }
    } else if (this.attackTimer > 0) {
      const p = 1 - this.attackTimer / 0.42;
      const snap = Math.sin(p * Math.PI);
      const combo = this.attackIdx % 4;
      if (combo === 0) {
        spine = [0.16, -0.38 + snap * 0.98, 0];
        clavR = [0, 0.22 * snap, 0];
        uArmR = [-1.52 * snap - 0.25, 0, 0.12]; lArmR = [-0.18, 0, 0];
        uArmL = [-0.65, 0, -0.15]; lArmL = [-1.05, 0, 0];
        thighL = [-0.35, 0, 0]; calfL = [0.42, 0, 0];
      } else if (combo === 1) {
        spine = [0.18, 0.38 - snap * 1.0, 0];
        clavL = [0, -0.22 * snap, 0];
        uArmL = [-1.45 * snap - 0.2, 0, -0.12]; lArmL = [-0.65, 0, 0];
        uArmR = [-0.6, 0, 0.15]; lArmR = [-0.95, 0, 0];
        thighR = [-0.38, 0, 0]; calfR = [0.45, 0, 0];
      } else if (combo === 2) {
        // Spinning Roundhouse Kick / Wing-Slash
        hips = [0.06, p * Math.PI * 2, -0.22 * snap];
        thighR = [-1.5 * snap, 0, 0.25 * snap]; calfR = [0.18, 0, 0];
        uArmL = [-0.35, 0, 0.52]; uArmR = [-0.35, 0, -0.52];
        wingFlap = 0.55 * snap;
      } else {
        // Heavy Superhero Uppercut Launch
        rootBobY = 0.18 * snap;
        spine = [-0.2 * snap, -0.3 + snap * 0.9, 0];
        uArmR = [-2.25 * snap - 0.2, 0, 0.18]; lArmR = [-0.45, 0, 0];
        thighL = [-0.65 * snap, 0, 0]; calfL = [0.95 * snap, 0, 0];
      }
    } else if (this.counterTimer > 0) {
      const p = 1 - this.counterTimer / 0.48;
      hips = [0.1, p < 0.4 ? -0.52 : 0.72, 0];
      uArmL = [-1.15, 0, -0.15]; lArmL = [-1.15, 0, 0];
      uArmR = [p < 0.4 ? -0.45 : -1.55, 0, 0.15]; lArmR = [-0.25, 0, 0];
    } else if (this.dodgeTimer > 0) {
      const p = 1 - this.dodgeTimer / 0.44;
      rootTiltX = p * Math.PI * 2;
      thighL = [-0.95, 0, 0]; calfL = [1.4, 0, 0];
      thighR = [-0.95, 0, 0]; calfR = [1.4, 0, 0];
    } else if (state === 'fly') {
      const spdFrac = THREE.MathUtils.clamp(horizSpeed / 25.0, 0, 1);
      rootTiltX = THREE.MathUtils.lerp(0.14, 1.28, spdFrac) + pitch * 0.35;
      rootTiltZ = bank * 0.52;
      rootBobY = Math.sin(time * 2.8) * 0.15 * (1 - spdFrac);
      head = [-rootTiltX * 0.68, 0, -bank * 0.22];
      thighL = [0.16, 0, -0.04]; calfL = [0.18 + (1 - spdFrac) * 0.38, 0, 0]; footL = [0.42, 0, 0];
      thighR = [0.06, 0,  0.04]; calfR = [0.12 + (1 - spdFrac) * 0.14, 0, 0]; footR = [0.42, 0, 0];

      if (style === 'kryptonian' || style === 'shazam') {
        // Iconic Superman/Supergirl/Shazam Forward-Fist Supersonic Flight!
        uArmR = [THREE.MathUtils.lerp(-0.15, -2.85, spdFrac), 0, 0.08];
        lArmR = [THREE.MathUtils.lerp(-0.55, -0.10, spdFrac), 0, 0];
        uArmL = [THREE.MathUtils.lerp(-0.15, 0.25, spdFrac), 0, -0.15];
        lArmL = [-0.42, 0, 0];
      } else if (style === 'blackadam') {
        // Black Adam: Arms folded imperiously while hovering slow, swept back dramatically when boosting!
        if (spdFrac < 0.35) {
          uArmL = [-0.52, -0.45, -0.18]; lArmL = [-1.45, -0.4, 0];
          uArmR = [-0.52,  0.45,  0.18]; lArmR = [-1.45,  0.4, 0];
        } else {
          uArmL = [0.35, 0, -0.28]; lArmL = [-0.2, 0, 0];
          uArmR = [0.35, 0,  0.28]; lArmR = [-0.2, 0, 0];
        }
      } else if (style === 'winged') {
        // Hawkman powerful wingbeats in flight!
        uArmL = [0.18, 0, -0.24]; lArmL = [-0.48, 0, 0];
        uArmR = [-0.45, 0, 0.24]; lArmR = [-0.48, 0, 0];
        wingFlap = Math.sin(time * (4.6 + spdFrac * 5.2)) * 0.62;
        wingSweep = 0.28 * spdFrac;
      } else {
        // Cyborg / Blue Beetle thruster jet-flight!
        uArmL = [0.32 * spdFrac, 0, -0.35]; lArmL = [-0.18, 0, 0];
        uArmR = [0.32 * spdFrac, 0,  0.35]; lArmR = [-0.18, 0, 0];
      }
    } else if (state === 'swim') {
      const swimming = horizSpeed > 0.6;
      const stroke = this.animTime * (swimming ? 6.2 : 2.6);
      rootTiltX = swimming ? 0.92 : 0.22;
      head = [swimming ? -0.68 : -0.15, 0, 0];
      uArmL = [swimming ? -1.4 + Math.sin(stroke) * 1.15 : -0.45, 0, 0.35 + Math.cos(stroke) * 0.35];
      lArmL = [-0.45, 0, 0];
      uArmR = [swimming ? -1.4 - Math.sin(stroke) * 1.15 : -0.45, 0, -0.35 - Math.cos(stroke) * 0.35];
      lArmR = [-0.45, 0, 0];
      thighL = [Math.sin(stroke * 1.5) * 0.45, 0, -0.05]; calfL = [0.35 + Math.max(0, -Math.sin(stroke * 1.5)) * 0.45, 0, 0];
      thighR = [-Math.sin(stroke * 1.5) * 0.45, 0, 0.05]; calfR = [0.35 + Math.max(0,  Math.sin(stroke * 1.5)) * 0.45, 0, 0];
    } else if (state === 'glide') {
      rootTiltX = 1.08 + pitch * 0.35;
      rootTiltZ = bank * 0.5;
      head = [-0.72, 0, 0];
      uArmL = [-0.15, 0, 1.25]; uArmR = [-0.15, 0, -1.25];
      thighL = [0.15, 0, 0]; calfL = [0.2, 0, 0]; footL = [0.35, 0, 0];
      thighR = [0.2, 0, 0]; calfR = [0.25, 0, 0]; footR = [0.35, 0, 0];
    } else if (state === 'grapple') {
      rootTiltX = 0.45;
      uArmR = [-2.4, 0, 0.1]; lArmR = [-0.1, 0, 0];
      uArmL = [0.3, 0, -0.2]; lArmL = [-0.45, 0, 0];
      thighL = [-0.35, 0, 0]; calfL = [0.75, 0, 0];
      thighR = [0.3, 0, 0]; calfR = [0.5, 0, 0];
    } else if (state === 'climb') {
      const s = Math.sin(this.animTime * 7.5);
      uArmL = [-2.1 + s * 0.45, 0, -0.1]; lArmL = [-0.6, 0, 0];
      uArmR = [-2.1 - s * 0.45, 0,  0.1]; lArmR = [-0.6, 0, 0];
      thighL = [-0.5 - s * 0.35, 0, 0]; calfL = [0.9, 0, 0];
      thighR = [-0.5 + s * 0.35, 0, 0]; calfR = [0.9, 0, 0];
    } else if (state === 'jump' || state === 'fall') {
      const rise = THREE.MathUtils.clamp(velocity.y / 11.0, -1, 1);
      if (rise > 0.05) {
        // Explosive Superhero Takeoff Leap!
        rootTiltX = -0.06 * rise;
        thighL = [-1.02 * rise - 0.18, 0, -0.04]; calfL = [1.35 * rise + 0.28, 0, 0]; footL = [0.32, 0, 0];
        thighR = [0.46 * rise, 0, 0.04]; calfR = [0.32, 0, 0]; footR = [0.48, 0, 0];
        uArmR = [-1.62 * rise, 0, 0.15]; lArmR = [-0.62, 0, 0];
        uArmL = [0.52 * rise, 0, -0.18]; lArmL = [-0.55, 0, 0];
        wingFlap = 0.52 * rise;
      } else {
        const fallD = Math.min(1, -rise);
        rootTiltX = 0.16 + fallD * 0.12;
        thighL = [-0.78, 0, -0.06]; calfL = [1.18, 0, 0]; footL = [0.28, 0, 0];
        thighR = [-0.26, 0,  0.06]; calfR = [0.78, 0, 0]; footR = [0.32, 0, 0];
        uArmL = [-0.48, 0, 0.45 + fallD * 0.2]; lArmL = [-0.52, 0, 0];
        uArmR = [-0.48, 0, -0.45 - fallD * 0.2]; lArmR = [-0.52, 0, 0];
        wingFlap = Math.sin(time * 8.5) * 0.38;
      }
    } else if (this.landImpactTimer > 0) {
      rootBobY = -0.34;
      spine = [0.44, 0, 0];
      thighL = [-1.08, 0, -0.1]; calfL = [1.48, 0, 0];
      thighR = [0.36, 0, 0.1]; calfR = [1.28, 0, 0];
      uArmR = [-1.18, 0, 0.12]; uArmL = [0.48, 0, -0.25];
    } else if (horizSpeed > 0.25) {
      // Crisp Hero-Adapted Walk / Run / Flash Hyper-Sprint Cycle!
      const sprintF = THREE.MathUtils.clamp((horizSpeed - 4.5) / 9.0, 0, 1);
      const isFlashHyper = style === 'speedster' && horizSpeed > 15;
      const rate = (isCrouching ? 6.2 : THREE.MathUtils.lerp(6.8, 12.6, sprintF)) * (isFlashHyper ? 1.55 : 1.0);
      this.stridePhase += dt * rate;
      const ph = this.stridePhase;
      const legLFwd = Math.sin(ph);
      const legRFwd = -legLFwd;
      const driveL = Math.max(0, Math.cos(ph));
      const driveR = Math.max(0, -Math.cos(ph));
      const pushL = Math.max(0, -legLFwd);
      const pushR = Math.max(0, -legRFwd);

      const half = Math.floor((ph + Math.PI * 0.5) / Math.PI);
      if (half !== this.lastFootstepHalf) {
        this.lastFootstepHalf = half;
        if (onFootstep) onFootstep(isCrouching ? 0.35 : 0.7 + sprintF * 0.4);
      }

      const legAmp = isCrouching ? 0.48 : THREE.MathUtils.lerp(0.56, isFlashHyper ? 1.12 : 0.96, sprintF);
      const armAmp = isCrouching ? 0.42 : THREE.MathUtils.lerp(0.52, isFlashHyper ? 1.18 : 0.92, sprintF);

      const leanBoost = isFlashHyper ? 0.32 : 0;
      rootBobY = (isCrouching ? -0.24 : -0.03) + Math.cos(ph * 2.0) * (0.038 + sprintF * 0.035);
      hips = [isCrouching ? 0.16 : 0.05 + sprintF * 0.15 + leanBoost * 0.5, -legLFwd * 0.11, legLFwd * 0.045];
      spine = [isCrouching ? 0.22 : 0.06 + sprintF * 0.15 + leanBoost, legLFwd * 0.14, 0];
      chest = [0.04 + sprintF * 0.06, legLFwd * 0.09, 0];
      head = [-0.08 - sprintF * 0.15 - leanBoost * 0.9, -legLFwd * 0.08, 0];

      clavL = [0, -legRFwd * 0.14, 0];
      clavR = [0,  legLFwd * 0.14, 0];

      thighL = [-legLFwd * legAmp, 0, -0.02];
      calfL = [(isCrouching ? 0.55 : 0.1) + driveL * (0.88 + sprintF * 0.55), 0, 0];
      footL = [-Math.max(0, legLFwd) * 0.25 + pushL * 0.38, 0, 0];

      thighR = [-legRFwd * legAmp, 0, 0.02];
      calfR = [(isCrouching ? 0.55 : 0.1) + driveR * (0.88 + sprintF * 0.55), 0, 0];
      footR = [-Math.max(0, legRFwd) * 0.25 + pushR * 0.38, 0, 0];

      const armBaseZ = style === 'doomsday' ? 1.05 : 0.08;
      uArmL = [-legRFwd * armAmp, 0, -armBaseZ];
      lArmL = [-0.36 - Math.max(0, legRFwd) * (0.62 + sprintF * 0.42), 0, 0];
      uArmR = [-legLFwd * armAmp, 0,  armBaseZ];
      lArmR = [-0.36 - Math.max(0, legLFwd) * (0.62 + sprintF * 0.42), 0, 0];
      wingFlap = Math.sin(ph) * 0.18;
    } else if (this.softLandTimer > 0) {
      const p = Math.sin((this.softLandTimer / 0.24) * Math.PI);
      rootBobY = -0.18 * p;
      spine = [0.18 * p, 0, 0];
      thighL = [-0.48 * p, 0, 0]; calfL = [0.88 * p, 0, 0];
      thighR = [-0.42 * p, 0, 0]; calfR = [0.82 * p, 0, 0];
    } else if (isCrouching) {
      rootBobY = -0.26;
      spine = [0.32, 0, 0];
      thighL = [-0.88, 0, 0]; calfL = [1.32, 0, 0];
      thighR = [-0.66, 0, 0]; calfR = [1.18, 0, 0];
      uArmL = [-0.32, 0, -0.12]; lArmL = [-0.75, 0, 0];
      uArmR = [-0.32, 0,  0.12]; lArmR = [-0.75, 0, 0];
    }

    // Apply full-body smooth skeletal pose
    this._poseSlot('hips', hips[0], hips[1], hips[2], blend);
    this._poseSlot('spine', spine[0], spine[1], spine[2], blend);
    this._poseSlot('chest', chest[0], chest[1], chest[2], blend);
    this._poseSlot('head', head[0], head[1], head[2], blend);
    this._poseSlot('clavL', clavL[0], clavL[1], clavL[2], blend);
    this._poseSlot('clavR', clavR[0], clavR[1], clavR[2], blend);
    this._poseSlot('upperArmL', uArmL[0], uArmL[1], uArmL[2], blend);
    this._poseSlot('lowerArmL', lArmL[0], lArmL[1], lArmL[2], blend);
    this._poseSlot('upperArmR', uArmR[0], uArmR[1], uArmR[2], blend);
    this._poseSlot('lowerArmR', lArmR[0], lArmR[1], lArmR[2], blend);
    this._poseSlot('thighL', thighL[0], thighL[1], thighL[2], blend);
    this._poseSlot('calfL', calfL[0], calfL[1], calfL[2], blend);
    this._poseSlot('footL', footL[0], footL[1], footL[2], blend);
    this._poseSlot('thighR', thighR[0], thighR[1], thighR[2], blend);
    this._poseSlot('calfR', calfR[0], calfR[1], calfR[2], blend);
    this._poseSlot('footR', footR[0], footR[1], footR[2], blend);

    if (this.wingsL.length || this.wingsR.length) {
      this._poseWings(wingFlap, wingSweep, blend);
    }
    this._animateCapes(time, totalSpeed, state === 'fly' || state === 'glide' || state === 'jump' || state === 'fall', blend);

    return { rootTiltX, rootTiltZ, rootBobY };
  }
}

/**
 * Playable Character Switcher facade wrapping Armored Batman + all 13 DCEU heroes.
 */
export class PlayableRoster {
  constructor(scene, batmanCharacter, dcChars, audio, hud) {
    this.scene = scene;
    this.batman = batmanCharacter;
    this.dcChars = dcChars;
    this.audio = audio;
    this.hud = hud;

    this.activeId = 'armored_batman';
    this.profile = HERO_PROFILES.armored_batman;
    this.activeDCHero = null;
    this.animators = new Map();
    this.onFootstep = null;
    this.onCharacterChanged = null;

    this.dcWrapper = new THREE.Group();
    this.scene.add(this.dcWrapper);

    this.swapLight = new THREE.PointLight(0x58d5ff, 0, 14);
    this.scene.add(this.swapLight);
    this.swapFlashTimer = 0;

    // Speed Force / Flight Energy Ribbon Trail for Flash, Superman, Black Adam, Shazam, Blue Beetle!
    this.trailPts = [];
    this.maxTrail = 20;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxTrail * 3), 3));
    this.trailMat = new THREE.LineBasicMaterial({
      color: 0x55dcff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    this.trailLine = new THREE.Line(trailGeo, this.trailMat);
    this.trailLine.frustumCulled = false;
    this.scene.add(this.trailLine);

    const cableGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.grappleLine = new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0x8be0ff }));
    this.grappleLine.visible = false;
    this.grappleLine.frustumCulled = false;
    this.scene.add(this.grappleLine);

    this.cape = this.batman.cape;
  }

  get modelReady() { return this.batman.modelReady; }
  getActiveProfile() { return this.profile; }

  switchTo(heroId, currentPos) {
    const prof = HERO_PROFILES[heroId];
    if (!prof || heroId === this.activeId) return false;

    if (heroId !== 'armored_batman' && (!this.dcChars || !this.dcChars.loaded)) {
      this.hud.showBanner('DC ROSTER STILL LOADING...');
      return false;
    }

    if (this.activeDCHero) {
      const prev = this.activeDCHero;
      prev.animator.resetBindPose();
      this.dcWrapper.remove(prev.group);
      this.dcChars.releasePlayableModel(prev.id);
      this.activeDCHero = null;
    }

    if (heroId === 'armored_batman') {
      this.batman.root.visible = true;
      this.batman.cape.mesh.visible = true;
      this.batman.cape.initialized = false;
    } else {
      const claimed = this.dcChars.claimPlayableModel(heroId);
      if (!claimed) {
        this.hud.showBanner(`${prof.name} NOT AVAILABLE`);
        return false;
      }
      this.batman.root.visible = false;
      this.batman.cape.mesh.visible = false;
      this.batman.setGrappleCable(false, null);

      let animator = this.animators.get(heroId);
      if (!animator) {
        animator = new UniversalDCAnimator(claimed.group, prof);
        this.animators.set(heroId, animator);
      }

      claimed.group.position.set(0, 0, 0);
      claimed.group.rotation.set(0, 0, 0);
      this.dcWrapper.add(claimed.group);
      this.activeDCHero = { id: heroId, group: claimed.group, animator };
    }

    this.activeId = heroId;
    this.profile = prof;
    this.trailPts.length = 0;

    this.swapFlashTimer = 0.55;
    this.swapLight.color.set(prof.color);
    this.swapLight.position.copy(currentPos).add(new THREE.Vector3(0, 1.4, 0));
    this.swapLight.intensity = 18;
    this.audio.playObjectiveChime();
    this.hud.showBanner(`NOW PLAYING // ${prof.name} — [Q] ${prof.powerName.toUpperCase()}`);

    if (this.onCharacterChanged) this.onCharacterChanged(prof);
    return true;
  }

  cycleNext(currentPos, dir = 1) {
    const idx = HERO_ORDER.indexOf(this.activeId);
    for (let step = 1; step <= HERO_ORDER.length; step++) {
      const nextId = HERO_ORDER[(idx + step * dir + HERO_ORDER.length) % HERO_ORDER.length];
      if (this.switchTo(nextId, currentPos)) return true;
    }
    return false;
  }

  triggerAttack(comboIdx) {
    if (this.activeId === 'armored_batman') this.batman.triggerAttack(comboIdx);
    else if (this.activeDCHero) {
      this.activeDCHero.animator.attackIdx = comboIdx;
      this.activeDCHero.animator.attackTimer = 0.42;
    }
  }
  triggerCounter() {
    if (this.activeId === 'armored_batman') this.batman.triggerCounter();
    else if (this.activeDCHero) this.activeDCHero.animator.counterTimer = 0.48;
  }
  triggerDodge() {
    if (this.activeId === 'armored_batman') this.batman.triggerDodge();
    else if (this.activeDCHero) this.activeDCHero.animator.dodgeTimer = 0.44;
  }
  triggerTakedown() {
    if (this.activeId === 'armored_batman') this.batman.triggerTakedown();
    else if (this.activeDCHero) this.activeDCHero.animator.takedownTimer = 0.85;
  }
  triggerBatarang(powerType) {
    if (this.activeId === 'armored_batman') this.batman.triggerBatarang();
    else if (this.activeDCHero) this.activeDCHero.animator.triggerPowerPose(powerType || this.profile.powerType);
  }
  triggerHardLanding() {
    if (this.activeId === 'armored_batman') this.batman.triggerHardLanding();
    else if (this.activeDCHero) this.activeDCHero.animator.landImpactTimer = 0.45;
  }
  triggerSoftLanding() {
    if (this.activeId === 'armored_batman') this.batman.triggerSoftLanding();
    else if (this.activeDCHero) this.activeDCHero.animator.softLandTimer = 0.24;
  }
  triggerJumpLaunch() {
    if (this.activeId === 'armored_batman') this.batman.triggerJumpLaunch();
    else if (this.activeDCHero) this.activeDCHero.animator.jumpTime = 0;
  }

  setGrappleCable(visible, targetPos = null) {
    if (this.activeId === 'armored_batman') {
      this.grappleLine.visible = false;
      this.batman.setGrappleCable(visible, targetPos);
    } else {
      this.grappleLine.visible = visible && !!targetPos;
      if (this.grappleLine.visible) {
        const start = this.dcWrapper.position.clone().add(new THREE.Vector3(0, 1.45, 0));
        const arr = this.grappleLine.geometry.attributes.position.array;
        arr[0] = start.x; arr[1] = start.y; arr[2] = start.z;
        arr[3] = targetPos.x; arr[4] = targetPos.y; arr[5] = targetPos.z;
        this.grappleLine.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  update(dt, time, stateInfo) {
    if (this.swapFlashTimer > 0) {
      this.swapFlashTimer = Math.max(0, this.swapFlashTimer - dt);
      this.swapLight.intensity = (this.swapFlashTimer / 0.55) * 18;
      this.swapLight.position.copy(stateInfo.position).add(new THREE.Vector3(0, 1.4, 0));
    }

    // Dynamic Speed Force / Supersonic Flight Energy Trail!
    const spd = stateInfo.velocity.length();
    const showTrail = (this.profile.trailColor && spd > 11.5) || (stateInfo.state === 'fly' && spd > 18);
    if (showTrail) {
      this.trailMat.color.setHex(this.profile.trailColor || this.profile.powerColor || 0x58d5ff);
      this.trailMat.opacity = Math.min(0.85, (spd - 10) / 14);
      const jitter = this.profile.id === 'flash' || this.profile.id === 'blackadam' ? 0.22 : 0.05;
      this.trailPts.unshift(new THREE.Vector3(
        stateInfo.position.x + (Math.random() - 0.5) * jitter,
        stateInfo.position.y + 1.15 + (Math.random() - 0.5) * jitter,
        stateInfo.position.z + (Math.random() - 0.5) * jitter
      ));
      if (this.trailPts.length > this.maxTrail) this.trailPts.pop();
      const arr = this.trailLine.geometry.attributes.position.array;
      for (let i = 0; i < this.maxTrail; i++) {
        const pt = this.trailPts[Math.min(i, this.trailPts.length - 1)] || stateInfo.position;
        arr[i * 3] = pt.x; arr[i * 3 + 1] = pt.y; arr[i * 3 + 2] = pt.z;
      }
      this.trailLine.geometry.attributes.position.needsUpdate = true;
      this.trailLine.visible = true;
    } else {
      this.trailLine.visible = false;
      this.trailPts.length = 0;
    }

    if (this.activeId === 'armored_batman') {
      this.batman.onFootstep = this.onFootstep;
      this.batman.update(dt, time, stateInfo);
    } else if (this.activeDCHero) {
      const { rootTiltX, rootTiltZ, rootBobY } = this.activeDCHero.animator.update(
        dt, time, stateInfo, this.onFootstep
      );
      this.dcWrapper.position.set(
        stateInfo.position.x,
        stateInfo.position.y + rootBobY,
        stateInfo.position.z
      );
      this.dcWrapper.rotation.set(0, stateInfo.yaw, 0);
      this.activeDCHero.group.rotation.x = THREE.MathUtils.lerp(this.activeDCHero.group.rotation.x, rootTiltX, Math.min(1, dt * 11));
      this.activeDCHero.group.rotation.z = THREE.MathUtils.lerp(this.activeDCHero.group.rotation.z, rootTiltZ, Math.min(1, dt * 11));
    }
  }
}
