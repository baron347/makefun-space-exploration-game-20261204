// VEILWARD — Chart the Far Reach. Shared constants.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 5200;
export const WORLD_H = 3400;

// Ship tuning
export const THRUST = 260; // px/s^2
export const DRAG = 0.35; // 1/s velocity damping
export const MAX_SPEED = 420;
export const FUEL_BURN = 1.6; // per second of thrust
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const SCAN_RANGE = 150;
export const SCAN_TIME = 2.2; // seconds to survey a body
export const MINE_TIME = 1.6; // seconds to mine a surveyed body
export const DOCK_RANGE = 90;
export const SUN_SCOOP_RANGE = 320; // refuel near the star

// Economy
export const ORE_PER_MINE = 14;
export const CRYSTAL_PER_MINE = 6;
export const DATA_PER_SURVEY = 25;
export const REPAIR_COST_ORE = 10; // ore per 25 hull at the station
export const FUEL_PRICE_ORE = 1; // 1 ore = 12 fuel at the station (barter)

// Mission
export const PLANET_COUNT = 8;
export const WIN_DATA = PLANET_COUNT; // all planets surveyed, then dock home
