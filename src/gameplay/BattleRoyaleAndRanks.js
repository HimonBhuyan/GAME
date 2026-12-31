import * as THREE from 'three';

const SAVE_KEY = 'batman_shadows_of_gotham_career_v1';

/**
 * ALL-OUT SUPERHERO WAR ([I]) + ARKHAM COMBO RANKS (D -> SSS DARK KNIGHT)
 * + SUPER-METER ULTIMATE FINISHER ([3]) + LOCALSTORAGE CAREER AUTO-SAVE!
 */
export class BattleRoyaleAndRanks {
  constructor(scene, city, dcChars, combatAI, audio, cameraCtrl, atmosphere, hud, vfx) {
    this.scene = scene;
    this.city = city;
    this.dcChars = dcChars;
    this.combatAI = combatAI;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.atmosphere = atmosphere;
    this.hud = hud;
    this.vfx = vfx;

    this.warActive = false;
    this.warAllies = [];
    this.warBeams = [];

    this.superMeter = 0; // 0 -> 100%
    this.currentRank = { grade: '', title: '', color: '#58d5ff' };

    this.stats = this._loadStats();
  }

  _loadStats() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return { bestCombo: 0, crimesStopped: 0, bossesDefeated: 0, relicsFound: 0, ...JSON.parse(raw) };
    } catch (_) {}
    return { bestCombo: 0, crimesStopped: 0, bossesDefeated: 0, relicsFound: 0 };
  }

  saveStats() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.stats));
    } catch (_) {}
  }

  recordCombo(count) {
    if (count > this.stats.bestCombo) {
      this.stats.bestCombo = count;
      this.saveStats();
    }
    this.addSuperCharge(7);
  }

  recordBossDefeated() {
    this.stats.bossesDefeated++;
    this.addSuperCharge(40);
    this.saveStats();
  }

  recordCrimeStopped() {
    this.stats.crimesStopped++;
    this.addSuperCharge(35);
    this.saveStats();
  }

  recordRelicFound() {
    this.stats.relicsFound++;
    this.saveStats();
  }

  addSuperCharge(amount) {
    const wasFull = this.superMeter >= 100;
    this.superMeter = THREE.MathUtils.clamp(this.superMeter + amount, 0, 100);
    if (!wasFull && this.superMeter >= 100) {
      this.audio.playObjectiveChime();
      this.hud.showBanner('⚡ SUPER-METER 100% — PRESS [3] FOR ULTIMATE FINISHER!', 3.8);
    }
  }

  getRankForCombo(combo) {
    if (combo >= 24) return { grade: 'SSS', title: 'DARK KNIGHT', color: '#ff3b58' };
    if (combo >= 18) return { grade: 'SS',  title: 'LEGEND',      color: '#ff8a24' };
    if (combo >= 13) return { grade: 'S',   title: 'VENGEANCE',   color: '#ffd242' };
    if (combo >= 9)  return { grade: 'A',   title: 'APEX HERO',   color: '#48ffe0' };
    if (combo >= 6)  return { grade: 'B',   title: 'BRUTAL',      color: '#58d5ff' };
    if (combo >= 3)  return { grade: 'C',   title: 'CRISP',       color: '#9ec4e8' };
    if (combo >= 1)  return { grade: 'D',   title: 'STRIKE',      color: '#92a4b8' };
    return { grade: '', title: '', color: '#58d5ff' };
  }

  /**
   * Press [3] at 100% Super-Meter: Cinematic Slow-Mo Heroic Ultimate Finisher Nova!
   */
  triggerSuperFinisher(player) {
    if (this.superMeter < 100) {
      this.hud.showBanner(`SUPER-METER AT ${Math.round(this.superMeter)}% — LAND COMBOS TO CHARGE!`);
      return false;
    }
    this.superMeter = 0;
    player.health = player.maxHealth;
    player.invulnTimer = 3.5;

    const prof = player.character.getActiveProfile ? player.character.getActiveProfile() : null;
    const hex = prof ? (prof.powerColor || 0x58d5ff) : 0x58d5ff;
    const center = player.position.clone().add(new THREE.Vector3(0, 1.4, 0));

    // Colossal Golden/Heroic Shockwave Dome + Double Rings + Slow-Mo Camera Orbit!
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.28, 12, 36).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    dome.position.copy(center);
    ring.position.copy(center);
    const flash = new THREE.PointLight(hex, 55, 60);
    flash.position.copy(center);
    this.scene.add(dome, ring, flash);

    this.atmosphere.triggerLightning(true);
    this.atmosphere.triggerImpactChroma(1.0);
    this.audio.playFinisherBoom();
    this.audio.playExplosion();
    this.cameraCtrl.triggerFinisherShot(center);
    this.combatAI.slowMoTimer = 1.35;
    if (this.vfx) {
      this.vfx.spawnScorchDecal(player.position, 9.5, hex);
      this.vfx.triggerHitStop(0.065);
    }

    // Massive 26m AoE Finisher Blast across all nearby thugs & bosses!
    for (const e of this.combatAI.enemies) {
      if (e.state !== 'KNOCKED_OUT' && e.pos.distanceTo(center) < 26) {
        this.combatAI._damageEnemy(e, 180, player.position, true);
      }
    }
    if (this.dcChars && this.dcChars.bosses) {
      for (const b of this.dcChars.bosses) {
        if (!b.claimed && b.state !== 'DEFEATED' && b.pos.distanceTo(center) < 26) {
          this.dcChars.damageBoss(135, player.position, true, b);
        }
      }
    }

    this.hud.showBanner(`⚡ ${prof ? prof.name : 'HERO'} // ULTIMATE SUPER FINISHER!`, 3.5);
    this.warBeams.push({
      life: 1.15, maxLife: 1.15,
      update: (p) => {
        const r = 1 + Math.pow(p, 0.55) * 25;
        dome.scale.setScalar(r);
        ring.scale.setScalar(r * 1.1);
        dome.material.opacity = (1 - p) * 0.65;
        ring.material.opacity = (1 - p) * 0.95;
        flash.intensity = (1 - p) * 55;
      },
      cleanup: () => this.scene.remove(dome, ring, flash),
    });
    return true;
  }

  /**
   * Press [I]: ALL-OUT JUSTICE LEAGUE VS. SUPER-VILLAINS BATTLE ROYALE / BOSS RUSH!
   * Revives & deploys Doomsday, Doctor Doom & Black Adam together in Midtown Plaza AND
   * scrambles a 6-Hero Justice League Strike Team to fly & fight alongside you simultaneously!
   */
  toggleSuperheroWar(player) {
    if (!this.dcChars || !this.dcChars.loaded) {
      this.hud.showBanner('DC ROSTER STILL LOADING...');
      return;
    }

    if (this.warActive) {
      // End War cleanly and return allies to their posts
      this.warActive = false;
      for (const a of this.warAllies) {
        a.inTeamUp = false;
        a.pos.copy(a.basePos);
        a.group.position.copy(a.basePos);
      }
      this.warAllies = [];
      this.hud.showBanner('SUPERHERO WAR ENDED — HEROES RETURNING TO PATROL');
      return;
    }

    this.warActive = true;
    const arena = new THREE.Vector3(0, 0, -28); // Wide Midtown / Crime Alley Crossroads!

    // 1. Revive & summon ALL 3 World Bosses (Doomsday, Doctor Doom, Black Adam) into the arena!
    const bossOffsets = [
      new THREE.Vector3(-12, 0, -10),
      new THREE.Vector3( 12, 0, -10),
      new THREE.Vector3(  0, 0, -18),
    ];
    this.dcChars.bosses.forEach((b, idx) => {
      if (b.claimed) return;
      b.hp = b.maxHp;
      b.phase = 1;
      b.state = 'COMBAT';
      b.specialCooldown = 2.5 + idx * 1.4;
      b.group.rotation.x = 0;
      const bp = arena.clone().add(bossOffsets[idx % bossOffsets.length]);
      bp.y = this.city.getGroundHeight(bp.x, bp.z, 12) + b.hoverHeight;
      b.pos.copy(bp);
      b.group.position.copy(bp);
    });

    // 2. Scramble 6 Justice League Heroes simultaneously into active AI combat!
    const warIds = ['superman', 'wonderwoman', 'flash', 'shazam', 'supergirl', 'cyborg'];
    this.warAllies = [];
    warIds.forEach((id, idx) => {
      const a = this.dcChars.allies.find((x) => x.id === id && !x.claimed);
      if (!a) return;
      a.inTeamUp = true;
      a.attackTimer = 0.8 + idx * 0.4;
      const ang = (idx / 6) * Math.PI * 2;
      const ap = arena.clone().add(new THREE.Vector3(Math.cos(ang) * 14, a.hover ? 4.5 : 0.05, Math.sin(ang) * 14 + 8));
      const gy = this.city.getGroundHeight(ap.x, ap.z, 12);
      a.pos.set(ap.x, a.hover ? gy + 3.2 : gy + 0.05, ap.z);
      a.group.position.copy(a.pos);
      this.warAllies.push(a);
    });

    // Teleport player cleanly to the south edge of the Midtown Arena overlooking the clash!
    if (player.position.distanceTo(arena) > 48 && player.state !== 'batmobile' && player.state !== 'batwing') {
      player.position.set(arena.x, this.city.getGroundHeight(arena.x, arena.z + 18, 12) + 0.1, arena.z + 18);
      player.yaw = Math.PI;
      player.velocity.set(0, 0, 0);
    }

    this.atmosphere.triggerLightning(true);
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(0.75);
    this.hud.showBanner('⚔️ ALL-OUT SUPERHERO WAR // JUSTICE LEAGUE VS. DOOMSDAY, DOOM & BLACK ADAM!', 5.0);
    this.hud.showComms(
      'JUSTICE LEAGUE EMERGENCY CHANNEL',
      'ALL HANDS ENGAGED! Superman, Wonder Woman, Flash, Shazam, Supergirl & Cyborg are engaging Doomsday, Doctor Doom, and Black Adam simultaneously!',
      7.5
    );
  }

  update(dt, time, player) {
    this.currentRank = this.getRankForCombo(player.comboCount);

    // Update war beams & finisher shockwaves
    for (let i = this.warBeams.length - 1; i >= 0; i--) {
      const fx = this.warBeams[i];
      fx.life -= dt;
      const p = THREE.MathUtils.clamp(1 - fx.life / fx.maxLife, 0, 1);
      if (fx.life <= 0) {
        fx.cleanup();
        this.warBeams.splice(i, 1);
      } else {
        fx.update(p, dt);
      }
    }

    if (!this.warActive) return;

    const liveBosses = this.dcChars.bosses.filter((b) => !b.claimed && b.state !== 'DEFEATED');
    if (liveBosses.length === 0) {
      this.warActive = false;
      for (const a of this.warAllies) {
        a.inTeamUp = false;
        a.pos.copy(a.basePos);
        a.group.position.copy(a.basePos);
      }
      this.warAllies = [];
      this.audio.playObjectiveChime();
      this.hud.showBanner('🏆 SUPERHERO WAR WON — ALL 3 WORLD BOSSES DEFEATED!', 5.5);
      return;
    }

    // Drive all 6 Justice League Strike Team heroes in live aerial/ground brawls against the 3 Bosses!
    this.warAllies.forEach((ally, idx) => {
      if (ally.claimed) return;
      const target = liveBosses[idx % liveBosses.length];
      const orbitAng = time * (ally.id === 'flash' ? 3.2 : 1.1) + idx * 1.1;
      const rad = ally.id === 'flash' ? 5.5 : 8.5;
      const desired = new THREE.Vector3(
        target.pos.x + Math.cos(orbitAng) * rad,
        ally.hover ? target.pos.y + 2.8 + Math.sin(time * 2 + idx) * 1.2 : target.pos.y + 0.05,
        target.pos.z + Math.sin(orbitAng) * rad
      );
      const gy = this.city.getGroundHeight(desired.x, desired.z, desired.y + 8);
      desired.y = ally.hover ? Math.max(gy + 2.2, desired.y) : gy + 0.05;

      ally.pos.lerp(desired, Math.min(1, dt * (ally.id === 'flash' ? 9 : 4.5)));
      ally.group.position.copy(ally.pos);
      ally.group.rotation.y = Math.atan2(target.pos.x - ally.pos.x, target.pos.z - ally.pos.z);

      ally.attackTimer -= dt;
      if (ally.attackTimer <= 0) {
        ally.attackTimer = ally.id === 'flash' ? 1.8 : 2.8 + (idx % 3) * 0.4;
        const origin = ally.pos.clone().add(new THREE.Vector3(0, 1.55, 0));
        const end = target.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
        const len = Math.max(0.5, origin.distanceTo(end));
        const bGeo = new THREE.CylinderGeometry(0.06, 0.09, len, 8);
        bGeo.translate(0, len * 0.5, 0); bGeo.rotateX(Math.PI / 2);
        const beam = new THREE.Mesh(
          bGeo,
          new THREE.MeshBasicMaterial({ color: ally.auraColor || 0x58d5ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
        );
        beam.position.copy(origin);
        beam.lookAt(end);
        this.scene.add(beam);
        this.warBeams.push({
          life: 0.34, maxLife: 0.34,
          update: (p) => { beam.material.opacity = (1 - p) * 0.9; },
          cleanup: () => this.scene.remove(beam),
        });
        this.dcChars.damageBoss(16, origin, false, target);
      }
    });
  }
}
