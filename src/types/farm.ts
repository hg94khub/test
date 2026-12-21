export type ZoneId = 'A' | 'B' | 'C' | 'D';

export type NavPage =
  | 'dashboard'
  | 'garden3d'
  | 'control'
  | 'schedule'
  | 'reports'
  | 'iot';

export type ControlMode = 'auto' | 'manual';

export type WeatherPreset = 'sunny' | 'normal' | 'rainy';

export type MoistureLevelKey = 'dry' | 'low' | 'optimal' | 'wet';

export type PlantSpecies =
  | 'marigold'
  | 'rose'
  | 'lavender'
  | 'hibiscus'
  | 'monstera'
  | 'fern'
  | 'ficus'
  | 'pothos'
  | 'tomato'
  | 'lettuce'
  | 'basil'
  | 'chili'
  | 'lime'
  | 'guava'
  | 'kumquat'
  | 'papaya';

export interface PlantData {
  id: string;
  zoneId: ZoneId;
  name: string;
  scientificName: string;
  species: PlantSpecies;
  moisture: number; // 0-100
  sensorId: string;
  localOffset: [number, number]; // relative X, Z offset inside zone bed
  recommendedMin: number;
  recommendedMax: number;
  healthNote: string;
}

export interface ZoneConfig {
  id: ZoneId;
  name: string;
  category: string;
  description: string;
  color: string;
  minMoisture: number; // auto trigger threshold
  targetMoisture: number; // auto stop threshold
  defaultDurationSec: number; // manual / schedule duration
  sprinklerActive: boolean;
  manualRemainingSec: number | null;
  todayWaterLiters: number;
  efficiencyScore: number; // simulated water efficiency % (liters absorbed vs sprayed)
  lastWateredAt: string | null;
}

export interface WaterSchedule {
  id: string;
  time: string; // "HH:MM"
  days: number[]; // 0 = Sun, 1 = Mon, ... 6 = Sat
  zoneIds: ZoneId[];
  durationSec: number;
  enabled: boolean;
  label: string;
}

export interface WateringLog {
  id: string;
  timestamp: string; // ISO string or formatted time
  displayTime: string;
  zoneId: ZoneId | 'ALL';
  action: 'start' | 'stop' | 'alert' | 'refill' | 'schedule' | 'emergency';
  trigger: 'auto' | 'manual' | 'schedule' | 'safety';
  waterLiters: number;
  durationSec: number;
  note: string;
}

export interface ChartHistoryPoint {
  label: string;
  zoneA: number;
  zoneB: number;
  zoneC: number;
  zoneD: number;
  waterLiters: number;
  tempC: number;
  humidityPct: number;
}

export interface PumpState {
  isOn: boolean;
  flowRateLpm: number; // liters per minute when active
  pressureBar: number;
  totalRuntimeSec: number;
  lowWaterLocked: boolean;
  emergencyStop: boolean;
}

export interface TankState {
  capacityLiters: number;
  currentLiters: number;
  lowThresholdPct: number;
}

export interface EnvironmentState {
  temperatureC: number;
  humidityPct: number;
  weather: WeatherPreset;
  simTimeMinutes: number; // 0..1439 minutes in simulated day
  simDay: number;
  simSpeed: 1 | 5 | 20;
  isPaused: boolean;
}

export interface FarmState {
  mode: ControlMode;
  plants: PlantData[];
  zones: Record<ZoneId, ZoneConfig>;
  pump: PumpState;
  tank: TankState;
  environment: EnvironmentState;
  schedules: WaterSchedule[];
  logs: WateringLog[];
  history: ChartHistoryPoint[];
  todayTotalWaterLiters: number;
  lastScheduleKey: string | null;
}

export type SelectedEntity =
  | { type: 'plant'; plantId: string }
  | { type: 'zone'; zoneId: ZoneId }
  | { type: 'tank' }
  | { type: 'pump' }
  | { type: 'weather' }
  | { type: 'sensor'; plantId: string }
  | null;
