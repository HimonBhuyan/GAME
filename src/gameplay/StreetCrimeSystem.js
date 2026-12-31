import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

/**
 * Dynamic Gotham Police Scanner Street Crimes System!
 * Spawns live ambient street crimes across Gotham districts with:
 * - Flashing red & blue GCPD Police Cruiser emergency strobes reflecting off wet pavement
 * - Armed Black Mask / street criminal squads + pulsing crime beacon & radar ping
 * - Automatic dispatch every ~48s OR instant dispatch anytime via [J]!
 */
export class StreetCrimeSystem {
  constructor(scene, city, combatAI, audio, hud) {
    this.scene = scene;
    this.city = city;
    this.combatAI = combatAI;
    this.audio = audio;
    this.hud = hud;

    this.activeCrime = null;
    this.crimesStopped = 0;
    this.nextCrimeTimer = 28.0; // First dynamic street crime dispatches after 28s of play (or press [J]!)
    this.crimeSeq = 0;

    const gcpd = CONFIG.LANDMARKS.GCPD;
    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const ace = CONFIG.LANDMARKS.ACE_FACTORY;
    const hd = CONFIG.LANDMARKS.HIDEOUT;

    this.crimeTemplates = [
      {
        title: 'ARMORED BANK HEIST',
        district: 'Midtown Financial Plaza',
        pos: new THREE.Vector3(-14, 0, -28),
        dispatch: 'All units! Masked gunmen breaching Midtown Gotham Bank vault—requesting immediate backup!',
        count: 3,
      },
      {
        title: 'CRIME ALLEY AMBUSH',
        district: 'Crime Alley',
        pos: new THREE.Vector3(ca.x + 12, 0, ca.z + 18),
        dispatch: 'Code 3 in Crime Alley! Armed syndicate crew cornering witnesses near Park Row!',
        count: 3,
      },
      {
        title: 'GCPD PERIMETER RIOT',
        district: 'GCPD Precinct 4 Avenue',
        pos: new THREE.Vector3(gcpd.x + 22, 0, gcpd.z + 24),
        dispatch: 'Officer down near Precinct 4! Heavy enforcer leading an assault on police cruisers!',
        count: 4,
      },
      {
        title: 'ACE CHEMICALS HIJACK',
        district: 'Ace Chemicals Industrial Yard',
        pos: new THREE.Vector3(ace.x - 24, 0, ace.z - 12),
        dispatch: 'Priority alert! Bio-toxin tanker hijack in progress outside Ace Chemicals!',
        count: 3,
      },
      {
        title: 'FALCONE DOCKS ARMS DEAL',
        district: 'Falcone Waterfront Docks',
        pos: new THREE.Vector3(hd.x - 24, 0, hd.z - 8),
        dispatch: 'Harbor patrol spotted military-grade crates unloading at West Pier—interceptors needed!',
        count: 4,
      },
    ];
  }

  dispatchNow(playerPos) {
    if (this.activeCrime) {
      const dist = Math.round(this.activeCrime.pos.distanceTo(playerPos));
      this.hud.showBanner(`ACTIVE CRIME: ${this.activeCrime.title} (${dist}m)`);
      return this.activeCrime;
    }

    const tpl = this.crimeTemplates[this.crimeSeq % this.crimeTemplates.length];
    this.crimeSeq++;
    const basePos = tpl.pos.clone();
    basePos.y = this.city.getGroundHeight(basePos.x, basePos.z, 10);

    // Build Flashing GCPD Crime Beacon + Red/Blue Police Strobe Lights!
    const group = new THREE.Group();
    group.position.copy(basePos);

    const redLight = new THREE.PointLight(0xff1e32, 18, 22);
    redLight.position.set(-1.2, 2.6, 0);
    const blueLight = new THREE.PointLight(0x2890ff, 18, 22);
    blueLight.position.set(1.2, 2.6, 0);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 4.9, 32),
      new THREE.MeshBasicMaterial({ color: 0xff3b48, side: THREE.DoubleSide, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.75, 58, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff2e44, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    pillar.position.y = 29;

    group.add(redLight, blueLight, ring, pillar);
    this.scene.add(group);

    // Spawn armed crime squad via CombatAndAI!
    const tag = `crime_${this.crimeSeq}`;
    const enemies = [];
    for (let i = 0; i < tpl.count; i++) {
      const ang = (i / tpl.count) * Math.PI * 2;
      const ep = new THREE.Vector3(basePos.x + Math.cos(ang) * 4.2, 0, basePos.z + Math.sin(ang) * 4.2);
      const isHeavy = i === tpl.count - 1 && tpl.count >= 4;
      const en = this.combatAI._addEnemy({
        id: `${tag}_${i}`,
        name: isHeavy ? 'Crime Ringleader' : 'Armed Gunman',
        type: isHeavy ? 'enforcer' : 'guard',
        groupTag: tag,
        pos: ep,
        waypoints: [ep.clone(), basePos.clone().add(new THREE.Vector3(-Math.cos(ang) * 3.5, 0, -Math.sin(ang) * 3.5))],
        hp: isHeavy ? 130 : 75,
      });
      enemies.push(en);
    }

    this.activeCrime = {
      title: tpl.title,
      district: tpl.district,
      pos: basePos,
      tag,
      group,
      redLight,
      blueLight,
      ring,
      enemies,
      timer: 0,
    };

    if (this.audio.playPoliceDispatch) this.audio.playPoliceDispatch();
    this.hud.showBanner(`🚨 GCPD DISPATCH: ${tpl.title} — ${tpl.district.toUpperCase()}`, 4.2);
    this.hud.showComms('GCPD POLICE SCANNER // EMERGENCY CHANNEL', tpl.dispatch, 7.0);
    return this.activeCrime;
  }

  update(dt, time, player) {
    if (!this.activeCrime) {
      this.nextCrimeTimer -= dt;
      if (this.nextCrimeTimer <= 0) {
        this.nextCrimeTimer = 54.0;
        this.dispatchNow(player.position);
      }
      return;
    }

    const c = this.activeCrime;
    c.timer += dt;

    // Alternating crimson/electric-blue GCPD emergency strobes!
    const strobe = Math.sin(time * 14) > 0;
    c.redLight.intensity = strobe ? 22 : 1.5;
    c.blueLight.intensity = strobe ? 1.5 : 22;
    c.ring.scale.setScalar(0.95 + Math.sin(time * 5) * 0.08);

    // Check if all criminals at the scene are neutralized!
    const alive = c.enemies.filter((e) => e.state !== 'KNOCKED_OUT').length;
    if (alive === 0) {
      this.crimesStopped++;
      this.scene.remove(c.group);
      this.activeCrime = null;
      this.nextCrimeTimer = 46.0;

      player.health = player.maxHealth;
      this.audio.playObjectiveChime();
      this.hud.showBanner(`CRIME STOPPED (${this.crimesStopped} TOTAL) // ARMOR RESTORED 100%`, 4.0);
      this.hud.showComms(
        'COMMISSIONER GORDON // GCPD CHANNEL',
        `Suspects in custody at ${c.district}. Good save out there—the city needs you tonight.`,
        6.5
      );
    }
  }
}
