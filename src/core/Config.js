export const CONFIG = {
  // World dimensions
  WORLD_SIZE: 480,
  HALF_WORLD: 240,
  BLOCK_SIZE: 44,
  ROAD_WIDTH: 14,
  GRAVITY: -26.0,

  // Player movement & physics
  PLAYER: {
    HEIGHT: 1.92,
    RADIUS: 0.42,
    WALK_SPEED: 3.4,
    RUN_SPEED: 6.8,
    SPRINT_SPEED: 10.6,
    CROUCH_SPEED: 2.6,
    CLIMB_SPEED: 4.4,
    JUMP_FORCE: 10.8,
    GLIDE_MIN_SPEED: 12.5,
    GLIDE_MAX_SPEED: 28.0,
    GLIDE_BASE_SINK: -2.4,
    GLIDE_DIVE_ACCEL: 19.0,
    GLIDE_PULL_LIFT: 13.5,
    GLIDE_TURN_RATE: 2.1,
    GRAPPLE_RANGE: 78.0,
    GRAPPLE_SPEED: 38.0,
    GRAPPLE_BOOST_UP: 14.5,
    GRAPPLE_BOOST_FWD: 14.0,
    MAX_HEALTH: 100,
    ATTACK_RANGE: 4.2,
    ATTACK_DAMAGE: 24,
    COUNTER_DAMAGE: 32,
    STEALTH_RANGE: 2.6,
    BATARANG_SPEED: 44.0,
    BATARANG_COOLDOWN: 0.55,
  },

  // Key landmarks in Gotham City (world X, Z coordinates)
  LANDMARKS: {
    WAYNE_TOWER: { x: 0, z: -86, width: 24, depth: 24, height: 68, name: 'Wayne Tower' },
    GCPD: { x: -86, z: -20, width: 28, depth: 22, height: 22, name: 'GCPD Precinct 4' },
    CRIME_ALLEY: { x: 0, z: -8, width: 16, depth: 26, height: 0, name: 'Crime Alley' },
    ACE_FACTORY: { x: 96, z: -34, width: 32, depth: 28, height: 18, name: 'Ace Chemicals' },
    SUBWAY_TUNNEL: { x: -42, z: 42, width: 14, depth: 66, height: 7.5, name: 'Gotham Underground' },
    HIDEOUT: { x: 66, z: 76, width: 42, depth: 38, height: 15, name: 'Black Mask Warehouse' },
    GOTHAM_BEACH: { x: 0, z: 148, width: 180, depth: 56, height: 0, name: 'Gotham Bay Beach' },
    GOTHAM_LIGHTHOUSE: { x: -86, z: 156, width: 22, depth: 22, height: 28, name: 'Gotham Lighthouse' },
  },

  // Weather & Time defaults
  WEATHER: {
    RAIN_COUNT: 3600,
    SPLASH_COUNT: 260,
    FOG_CLOUD_COUNT: 64,
    WIND_BASE_X: 3.4,
    WIND_BASE_Z: 1.8,
    LIGHTNING_MIN_INTERVAL: 9,
    LIGHTNING_MAX_INTERVAL: 22,
  },

  // Graphics quality presets
  QUALITY: {
    ultra: {
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      shadowMapSize: 2048,
      bloomStrength: 0.62,
      rainCount: 3600,
      fogClouds: 64,
      trafficCount: 18,
    },
    high: {
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
      shadowMapSize: 1024,
      bloomStrength: 0.52,
      rainCount: 2400,
      fogClouds: 44,
      trafficCount: 14,
    },
    medium: {
      pixelRatio: 1,
      shadowMapSize: 1024,
      bloomStrength: 0.42,
      rainCount: 1400,
      fogClouds: 28,
      trafficCount: 8,
    },
  },
};
