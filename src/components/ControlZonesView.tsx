import {
  CloudRain,
  Droplets,
  OctagonAlert,
  Pause,
  Play,
  Power,
  RotateCcw,
  Sun,
  SunMedium,
  Timer,
} from 'lucide-react';
import { ControlMode, FarmState, WeatherPreset, ZoneId } from '../types/farm';
import { formatDuration, getMoistureLevel } from '../utils/moisture';

interface ControlZonesViewProps {
  farmState: FarmState;
  onSetMode: (mode: ControlMode) => void;
  onTogglePump: () => void;
  onToggleEmergencyStop: () => void;
  onToggleZoneSprinkler: (zoneId: ZoneId) => void;
  onStartManualTimer: (zoneId: ZoneId, durationSec: number) => void;
  onUpdateZoneThresholds: (zoneId: ZoneId, minMoisture: number, targetMoisture: number, defaultDurationSec: number) => void;
  onAdjustPlantMoisture: (plantId: string, newValue: number) => void;
  onSetLowTankThreshold: (pct: number) => void;
  onRefillTank: () => void;
  onSimulateLowTank: () => void;
  onSetWeather: (weather: WeatherPreset) => void;
  onSetSimSpeed: (speed: 1 | 5 | 20) => void;
  onTogglePauseSim: () => void;
}

export function ControlZonesView({
  farmState,
  onSetMode,
  onTogglePump,
  onToggleEmergencyStop,
  onToggleZoneSprinkler,
  onStartManualTimer,
  onUpdateZoneThresholds,
  onAdjustPlantMoisture,
  onSetLowTankThreshold,
  onRefillTank,
  onSimulateLowTank,
  onSetWeather,
  onSetSimSpeed,
  onTogglePauseSim,
}: ControlZonesViewProps) {
  const tankPct = Math.round((farmState.tank.currentLiters / farmState.tank.capacityLiters) * 100);
  const zonesList: ZoneId[] = ['A', 'B', 'C', 'D'];

  return (
    <div className="space-y-6">
      {/* Master Mode & Emergency Control Bar */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#132219]">
              โหมดการทำงานและควบคุมปั๊มน้ำหลัก
            </h3>
            <p className="mt-0.5 text-xs text-[#667d6f]">
              เลือกโหมดอัตโนมัติเพื่อให้ระบบตรวจจับความชื้นและรดน้ำเอง หรือโหมดควบคุมด้วยตนเอง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Segmented Mode Control */}
            <div className="flex items-center rounded-xl bg-[#eaf1ec] p-1">
              <button
                type="button"
                onClick={() => onSetMode('auto')}
                className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  farmState.mode === 'auto'
                    ? 'bg-[#15803d] text-white shadow-sm'
                    : 'text-[#42594b] hover:text-[#132219]'
                }`}
              >
                อัตโนมัติ (Auto)
              </button>
              <button
                type="button"
                onClick={() => onSetMode('manual')}
                className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  farmState.mode === 'manual'
                    ? 'bg-[#0284c7] text-white shadow-sm'
                    : 'text-[#42594b] hover:text-[#132219]'
                }`}
              >
                ควบคุมเอง (Manual)
              </button>
            </div>

            <button
              type="button"
              onClick={onTogglePump}
              disabled={farmState.pump.emergencyStop || farmState.pump.lowWaterLocked}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                farmState.pump.isOn
                  ? 'bg-[#0284c7] hover:bg-[#0369a1]'
                  : 'bg-[#15803d] hover:bg-[#166534]'
              }`}
            >
              <Power className="h-4 w-4" />
              {farmState.pump.isOn ? 'ปิดปั๊มน้ำ' : 'เปิดปั๊มน้ำ'}
            </button>

            <button
              type="button"
              onClick={onToggleEmergencyStop}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer ${
                farmState.pump.emergencyStop
                  ? 'bg-slate-800 hover:bg-slate-900'
                  : 'bg-[#dc2626] hover:bg-[#b91c1c]'
              }`}
            >
              {farmState.pump.emergencyStop ? (
                <>
                  <RotateCcw className="h-4 w-4" />
                  ปลดล็อกหยุดฉุกเฉิน
                </>
              ) : (
                <>
                  <OctagonAlert className="h-4 w-4" />
                  หยุดระบบฉุกเฉิน
                </>
              )}
            </button>
          </div>
        </div>

        {/* Simulation Environment + Dry-Run Tank Safety Row */}
        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#eaf1ec] pt-5 lg:grid-cols-2">
          {/* Tank & Dry-Run Protection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#132219]">ถังเก็บน้ำและระบบป้องกันปั๊มน้ำแห้ง</span>
              <span className="font-mono font-semibold tabular-nums text-[#0284c7]">
                {Math.round(farmState.tank.currentLiters)} / {farmState.tank.capacityLiters} L ({tankPct}%)
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#eaf1ec]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${tankPct}%`,
                  backgroundColor: tankPct <= farmState.tank.lowThresholdPct ? '#dc2626' : '#0284c7',
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#42594b]">
              <label className="flex items-center gap-2">
                <span>ตัดปั๊มเมื่อน้ำต่ำกว่า</span>
                <input
                  type="range"
                  min={5}
                  max={35}
                  step={5}
                  value={farmState.tank.lowThresholdPct}
                  onChange={(e) => onSetLowTankThreshold(Number(e.target.value))}
                  className="w-24 accent-[#0284c7]"
                />
                <span className="font-mono tabular-nums font-medium text-[#132219]">
                  {farmState.tank.lowThresholdPct}%
                </span>
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onSimulateLowTank}
                  className="rounded-lg border border-[#d7e2db] bg-white px-2.5 py-1 text-[11px] font-medium text-[#b45309] hover:bg-amber-50 cursor-pointer"
                >
                  ทดสอบน้ำต่ำ (10%)
                </button>
                <button
                  type="button"
                  onClick={onRefillTank}
                  className="rounded-lg bg-[#0284c7] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0369a1] cursor-pointer"
                >
                  เติมน้ำเต็มถัง
                </button>
              </div>
            </div>
          </div>

          {/* Simulation Weather & Speed Controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#132219]">สภาพอากาศและความเร็วการจำลอง</span>
              <span className="text-[#667d6f] tabular-nums">
                {farmState.environment.temperatureC.toFixed(1)}°C · {Math.round(farmState.environment.humidityPct)}% RH
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-xl bg-[#eaf1ec] p-1">
                {(
                  [
                    { id: 'sunny', label: 'แดดจัด', Icon: Sun },
                    { id: 'normal', label: 'ปกติ', Icon: SunMedium },
                    { id: 'rainy', label: 'ฝนตก', Icon: CloudRain },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSetWeather(id)}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      farmState.environment.weather === id
                        ? 'bg-white text-[#132219] shadow-sm'
                        : 'text-[#667d6f] hover:text-[#132219]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-xl bg-[#eaf1ec] p-1">
                {([1, 5, 20] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onSetSimSpeed(sp)}
                    className={`rounded-lg px-2.5 py-1.5 font-mono text-xs font-medium cursor-pointer ${
                      farmState.environment.simSpeed === sp
                        ? 'bg-white text-[#15803d] shadow-sm'
                        : 'text-[#667d6f] hover:text-[#132219]'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onTogglePauseSim}
                className="flex items-center gap-1 rounded-xl border border-[#d7e2db] bg-white px-3 py-1.5 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] cursor-pointer whitespace-nowrap"
              >
                {farmState.environment.isPaused ? <Play className="h-3.5 w-3.5 text-[#15803d]" /> : <Pause className="h-3.5 w-3.5 text-[#667d6f]" />}
                {farmState.environment.isPaused ? 'เล่นต่อ' : 'หยุดชั่วคราว'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Garden Zone Control Cards */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {zonesList.map((zId) => {
          const z = farmState.zones[zId];
          const zPlants = farmState.plants.filter((p) => p.zoneId === zId);
          const avg = zPlants.reduce((s, p) => s + p.moisture, 0) / Math.max(1, zPlants.length);
          const avgMeta = getMoistureLevel(avg);
          const isWatering = farmState.pump.isOn && z.sprinklerActive;

          return (
            <div key={zId} className="glass-panel rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: z.color }}
                    />
                    <h4 className="font-display text-base font-semibold text-[#132219]">
                      {z.name}
                    </h4>
                  </div>
                  <p className="mt-1 text-xs text-[#667d6f]">{z.description}</p>
                </div>

                <div className="text-right">
                  <p className="font-mono text-2xl font-semibold tabular-nums" style={{ color: avgMeta.textColor }}>
                    {avg.toFixed(0)}%
                  </p>
                  <p className="text-xs font-medium" style={{ color: avgMeta.textColor }}>
                    {avgMeta.shortLabel}
                  </p>
                </div>
              </div>

              {/* Sprinkler & Manual Timer Controls */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-[#eaf1ec] py-3">
                <button
                  type="button"
                  onClick={() => onToggleZoneSprinkler(zId)}
                  disabled={farmState.pump.emergencyStop || farmState.pump.lowWaterLocked}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
                    isWatering ? 'bg-[#0284c7] hover:bg-[#0369a1]' : 'bg-[#15803d] hover:bg-[#166534]'
                  }`}
                >
                  <Droplets className="h-3.5 w-3.5" />
                  {isWatering ? 'ปิดสปริงเกอร์' : 'เปิดสปริงเกอร์'}
                </button>

                <button
                  type="button"
                  onClick={() => onStartManualTimer(zId, z.defaultDurationSec)}
                  disabled={farmState.pump.emergencyStop || farmState.pump.lowWaterLocked}
                  className="flex items-center gap-1.5 rounded-xl border border-[#d7e2db] bg-white px-3 py-2 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] cursor-pointer disabled:opacity-50"
                >
                  <Timer className="h-3.5 w-3.5 text-[#0284c7]" />
                  ตั้งเวลารด {formatDuration(z.defaultDurationSec)}
                </button>

                {z.manualRemainingSec !== null && z.manualRemainingSec > 0 && (
                  <span className="ml-auto font-mono text-xs font-semibold tabular-nums text-[#0284c7]">
                    เหลือ {formatDuration(z.manualRemainingSec)}
                  </span>
                )}
              </div>

              {/* Zone Threshold Sliders */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs text-[#42594b]">
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>เริ่มรดเมื่อต่ำกว่า</span>
                    <span className="font-mono tabular-nums font-semibold text-[#132219]">
                      {z.minMoisture}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={65}
                    value={z.minMoisture}
                    onChange={(e) => {
                      const nextMin = Number(e.target.value);
                      onUpdateZoneThresholds(
                        zId,
                        nextMin,
                        Math.max(nextMin + 10, z.targetMoisture),
                        z.defaultDurationSec,
                      );
                    }}
                    className="w-full accent-[#d97706]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>หยุดรดเมื่อถึง</span>
                    <span className="font-mono tabular-nums font-semibold text-[#132219]">
                      {z.targetMoisture}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={95}
                    value={z.targetMoisture}
                    onChange={(e) => {
                      const nextTarget = Number(e.target.value);
                      onUpdateZoneThresholds(
                        zId,
                        Math.min(z.minMoisture, nextTarget - 10),
                        nextTarget,
                        z.defaultDurationSec,
                      );
                    }}
                    className="w-full accent-[#15803d]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>ระยะเวลารด</span>
                    <span className="font-mono tabular-nums font-semibold text-[#132219]">
                      {z.defaultDurationSec} วิ
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={180}
                    step={5}
                    value={z.defaultDurationSec}
                    onChange={(e) =>
                      onUpdateZoneThresholds(zId, z.minMoisture, z.targetMoisture, Number(e.target.value))
                    }
                    className="w-full accent-[#0284c7]"
                  />
                </label>
              </div>

              {/* Individual Plant Soil Moisture Simulators */}
              <div className="mt-5 space-y-2.5 border-t border-[#eaf1ec] pt-4">
                <p className="text-[11px] font-medium text-[#667d6f]">
                  จำลองค่าเซนเซอร์ความชื้นในดินรายต้น (เลื่อนเพื่อทดสอบระบบอัตโนมัติ)
                </p>
                {zPlants.map((p) => {
                  const meta = getMoistureLevel(p.moisture);
                  return (
                    <div key={p.id} className="grid grid-cols-[120px_1fr_76px] items-center gap-3 text-xs">
                      <div className="truncate">
                        <span className="font-medium text-[#132219]">{p.name}</span>
                        <span className="ml-1.5 font-mono text-[10px] text-[#667d6f]">{p.sensorId}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(p.moisture)}
                        onChange={(e) => onAdjustPlantMoisture(p.id, Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: meta.color }}
                      />
                      <span
                        className="text-right font-mono font-semibold tabular-nums"
                        style={{ color: meta.textColor }}
                      >
                        {Math.round(p.moisture)}% · {meta.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
