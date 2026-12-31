import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

/**
 * Playable Introductory Mission: "SHADOWS OVER GOTHAM"
 * Stages:
 *  0. Glide/Grapple off Wayne Tower toward Crime Alley
 *  1. Investigate Crime Alley, defeat/bypass scouts & scan Black Mask Beacon ([V] Detective Vision + [E])
 *  2. Infiltrate Black Mask Dockside Criminal Hideout
 *  3. Disable 2 Security Power Junctions ([Q] Batarang or [E]) & neutralize Hideout Enforcer squad
 *  4. Hack the Encrypted Batcomputer Server Terminal ([E]) -> Mission Complete + Open-World Free Roam!
 */
export class MissionSystem {
  constructor(scene, city, combatAI, audio, hud) {
    this.scene = scene;
    this.city = city;
    this.combatAI = combatAI;
    this.audio = audio;
    this.hud = hud;

    this.stage = 0;
    this.completed = false;
    this.started = false;

    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const hd = CONFIG.LANDMARKS.HIDEOUT;
    const ace = CONFIG.LANDMARKS.ACE_FACTORY;
    this.defeatedBossIds = new Set();

    this.objectives = [
      {
        title: 'ACT I // DESCENT FROM WAYNE TOWER',
        desc: 'Leap from Wayne Tower and hold [SPACE] to glide across the storm toward Crime Alley, or summon the Batmobile [K].',
        target: new THREE.Vector3(ca.x, 1.5, ca.z),
        checkpoint: 'ACT I // WAYNE TOWER PERCH',
        comms: {
          speaker: 'ALFRED PENNYWORTH // BATCAVE COMMS',
          text: 'Master Bruce, Gotham is under siege. Black Mask planted a relay in Crime Alley while three super-powered anomalies just breached the city. Start with Crime Alley.',
        },
      },
      {
        title: 'ACT I // CRIME ALLEY RECONSTRUCTION',
        desc: 'Toggle Detective Vision [V] to inspect the 3D Holographic Ambush Reconstruction, neutralize scouts, and press [E] at the glowing relay.',
        target: new THREE.Vector3(ca.x, 1.5, ca.z),
        checkpoint: 'CHECKPOINT: CRIME ALLEY HOLOGRAM',
        comms: {
          speaker: 'COMMISSIONER GORDON // GCPD CHANNEL',
          text: 'Batman, activate Detective Vision [V] to reconstruct Black Mask’s ambush and trace the stolen Wayne-Tech signal!',
        },
      },
      {
        title: 'ACT I // INFILTRATE CRIMINAL HIDEOUT',
        desc: 'Follow the golden conduit trace southeast to Falcone Docks Compound (or roar there in the Batmobile [K]).',
        target: new THREE.Vector3(hd.x, 2.0, hd.z - 14),
        checkpoint: 'CHECKPOINT: SIGNAL TRACED',
        comms: {
          speaker: 'ALFRED PENNYWORTH // BATCAVE COMMS',
          text: 'Signal decrypted—it leads to Falcone Docks Warehouse 04. Use stealth takedowns, the Batmobile, or call Justice League backup [U].',
        },
      },
      {
        title: 'ACT I // BREACH HIDEOUT & ENFORCER',
        desc: 'Disable both glowing Power Junctions with [Q] (or [E]) to drop the laser gate, and neutralize the Armored Enforcer.',
        target: new THREE.Vector3(hd.x, 2.5, hd.z - 4),
        checkpoint: 'CHECKPOINT: FALCONE DOCKS COMPOUND',
        comms: {
          speaker: 'BATMAN // TACTICAL HUD',
          text: 'Security lasers guard the server bay. Disable both junction boxes and drop the Enforcer (stun him then press [E] for a Ground Takedown).',
        },
      },
      {
        title: 'ACT I // DECRYPT BATCOMPUTER VAULT',
        desc: 'The laser barrier is down. Approach the glowing vault console and press [E] to uncover the mastermind behind Gotham’s crisis.',
        target: new THREE.Vector3(hd.x, 1.8, hd.z + 4),
        checkpoint: 'CHECKPOINT: SECURITY GRID OFFLINE',
        comms: {
          speaker: 'ALFRED PENNYWORTH // BATCAVE COMMS',
          text: 'Lasers disabled! Upload the manifest—seismic and arcane energy spikes are surging across Midtown and Ace Chemicals!',
        },
      },
      {
        title: 'ACT II // THE LATVERIAN RIFT (DOCTOR DOOM)',
        desc: 'Doctor Doom has opened a mystic rift in Midtown Plaza! Race north, dodge his green Arcane Sigils, and defeat Doom ([U] calls League backup).',
        target: new THREE.Vector3(-28, 1.8, -48),
        checkpoint: 'ACT II // DOCTOR DOOM IN MIDTOWN!',
        comms: {
          speaker: 'WONDER WOMAN // JUSTICE LEAGUE COMMS',
          text: 'Bruce! The encrypted files confirm it—Victor Von Doom tore open a Latverian rift in Midtown Plaza! Press [U] if you need backup!',
        },
      },
      {
        title: 'ACT III // MONSTER OF KRYPTON (DOOMSDAY)',
        desc: 'Doomsday just shattered Ace Chemicals! Watch for his leaping Bone-Spike Quakes & Thermal Vision—press [U] to fight alongside Henry Cavill Superman!',
        target: new THREE.Vector3(ace.x - 16, 1.8, ace.z + 24),
        checkpoint: 'ACT III // DOOMSDAY BREAKOUT!',
        comms: {
          speaker: 'SUPERMAN (HENRY CAVILL) // LEAGUE COMMS',
          text: 'Doomsday is loose at Ace Chemicals! I’m locked onto your signal—hit [U] to bring me into the brawl or press [B] to fly in yourself!',
        },
      },
      {
        title: 'ACT IV // STORM OF KAHNDAQ (BLACK ADAM)',
        desc: 'Final showdown! Confront Black Adam above Falcone Docks, counter his Lightning Blinks [RMB/R], and save Gotham City!',
        target: new THREE.Vector3(hd.x + 2, 2.0, hd.z - 22),
        checkpoint: 'ACT IV // FINAL SHOWDOWN: BLACK ADAM!',
        comms: {
          speaker: 'ALFRED PENNYWORTH // BATCAVE COMMS',
          text: 'Only Black Adam remains at Falcone Docks. Counter his golden thunderstrikes and end the siege of Gotham tonight!',
        },
      },
    ];

    // 3D Vertical Volumetric Objective Beacon Pillar in World
    this.beaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.9, 65, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf5b342,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 24),
      new THREE.MeshBasicMaterial({ color: 0xf5b342, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.beaconMesh, this.beaconRing);
    this._syncBeacon();
  }

  startMission() {
    if (this.started) return;
    this.started = true;
    const obj = this.objectives[0];
    this.hud.setMission(obj.title, obj.desc, `STAGE 1 / ${this.objectives.length}`);
    this.hud.showComms(obj.comms.speaker, obj.comms.text, 7.5);
  }

  getCurrentTarget() {
    if (this.completed) return null;
    return this.objectives[this.stage]?.target || null;
  }

  _syncBeacon() {
    const t = this.getCurrentTarget();
    if (!t) {
      this.beaconMesh.visible = false;
      this.beaconRing.visible = false;
      return;
    }
    this.beaconMesh.visible = true;
    this.beaconRing.visible = true;
    this.beaconMesh.position.set(t.x, t.y + 32, t.z);
    this.beaconRing.position.set(t.x, t.y + 0.12, t.z);
  }

  _advanceTo(nextStage) {
    if (nextStage <= this.stage || this.completed) return;
    if (nextStage >= this.objectives.length) {
      this._completeMission();
      return;
    }
    this.stage = nextStage;
    // Skip any boss act already beaten earlier during free roam!
    if (this.stage === 5 && this.defeatedBossIds.has('doctordoom')) { this._advanceTo(6); return; }
    if (this.stage === 6 && this.defeatedBossIds.has('doomsday'))   { this._advanceTo(7); return; }
    if (this.stage === 7 && this.defeatedBossIds.has('blackadam'))  { this._completeMission(); return; }

    const obj = this.objectives[this.stage];
    this.audio.playObjectiveChime();
    this.hud.showBanner(obj.checkpoint);
    this.hud.setMission(obj.title, obj.desc, `STAGE ${this.stage + 1} / ${this.objectives.length}`);
    this.hud.showComms(obj.comms.speaker, obj.comms.text, 7.5);
    this._syncBeacon();
  }

  onBossDefeated(boss) {
    if (!boss) return;
    this.defeatedBossIds.add(boss.id);
    if (this.stage === 5 && boss.id === 'doctordoom') this._advanceTo(6);
    else if (this.stage === 6 && boss.id === 'doomsday') this._advanceTo(7);
    else if (this.stage === 7 && boss.id === 'blackadam') this._completeMission();
  }

  onInteractItem(item) {
    if (item.id === 'crime_alley_clue' && !item.completed) {
      item.completed = true;
      item.active = false;
      this._advanceTo(2);
      return true;
    }
    if (item.type === 'junction' && !item.completed) {
      this.city.disablePowerJunction(item);
      return true;
    }
    if (item.id === 'hideout_terminal' && item.active && !item.completed) {
      item.completed = true;
      item.active = false;
      this._advanceTo(5); // Escalate straight into Act II: Doctor Doom!
      return true;
    }
    return false;
  }

  onJunctionProgress(disabled, total) {
    this.hud.showBanner(`POWER JUNCTION DISABLED (${disabled}/${total})`);
    this._checkStage3Completion();
  }

  onEnemyDefeated(enemy) {
    if (enemy.type === 'enforcer') {
      this.hud.showBanner('ARMORED ENFORCER NEUTRALIZED');
    }
    this._checkStage3Completion();
  }

  _checkStage3Completion() {
    if (this.stage === 3) {
      const junctionsDone = this.city.junctionsDisabled >= this.city.totalJunctions;
      const enforcer = this.combatAI.enemies.find(e => e.type === 'enforcer');
      const enforcerDown = !enforcer || enforcer.state === 'KNOCKED_OUT';
      if (junctionsDone && enforcerDown) {
        this._advanceTo(4);
      }
    }
  }

  _completeMission() {
    this.completed = true;
    this._syncBeacon();
    this.audio.playObjectiveChime();
    this.hud.showBanner('MISSION COMPLETE — GOTHAM SECURED');
    this.hud.setMission(
      'FREE ROAM: PROTECTOR OF GOTHAM',
      'Black Mask’s operation is dismantled. Continue patrolling skyscrapers, GCPD, Ace Chemicals, and Underground Tunnels.',
      'MISSION COMPLETE'
    );
    this.hud.showComms(
      'COMMISSIONER GORDON // GCPD CHANNEL',
      'Outstanding work, Batman. The shipments are secured and Black Mask’s crew is in custody. Gotham owes you another night.',
      9.0
    );
    this.hud.showMissionCompleteModal();
  }

  update(dt, time, playerPos) {
    if (!this.started || this.completed) return;

    // Animate objective beacon ring
    if (this.beaconRing.visible) {
      const pulse = 1 + Math.sin(time * 4.0) * 0.14;
      this.beaconRing.scale.setScalar(pulse);
    }

    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const hd = CONFIG.LANDMARKS.HIDEOUT;

    if (this.stage === 0) {
      // Advance once Batman leaves Wayne Tower roof or nears Crime Alley
      const distAlley = Math.hypot(playerPos.x - ca.x, playerPos.z - ca.z);
      if (distAlley < 38 || playerPos.y < 42) {
        this._advanceTo(1);
      }
    } else if (this.stage === 2) {
      const distHideout = Math.hypot(playerPos.x - hd.x, playerPos.z - hd.z);
      if (distHideout < 36) {
        this._advanceTo(3);
      }
    } else if (this.stage === 3) {
      const enforcer = this.combatAI.enemies.find(e => e.type === 'enforcer');
      const enforcerStatus = (!enforcer || enforcer.state === 'KNOCKED_OUT') ? 'DEFEATED' : 'ACTIVE';
      this.hud.setMissionProgress(
        `JUNCTIONS: ${this.city.junctionsDisabled}/${this.city.totalJunctions}  |  ENFORCER: ${enforcerStatus}`
      );
      this._checkStage3Completion();
    }
  }
}
