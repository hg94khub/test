import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Box,
  CalendarClock,
  Cpu,
  Droplets,
  LayoutDashboard,
  Menu,
  Pause,
  Play,
  Sliders,
  X,
} from 'lucide-react';
import {
  ControlMode,
  FarmState,
  NavPage,
  WateringLog,
  WaterSchedule,
  WeatherPreset,
  ZoneId,
} from './types/farm';
import { createInitialFarmState } from './data/initialData';
import { clearFarmState, loadFarmState, saveFarmState } from './utils/storage';
import { formatSimTime } from './utils/moisture';
import { DashboardView } from './components/DashboardView';
import { Garden3DViewport } from './components/Garden3DViewport';
import { ControlZonesView } from './components/ControlZonesView';
import { ScheduleView } from './components/ScheduleView';
import { ReportsView } from './components/ReportsView';
import { IotEducationView } from './components/IotEducationView';

const NAV_ITEMS: { id: NavPage; label: string; Icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'ภาพรวม Dashboard', Icon: LayoutDashboard },
  { id: 'garden3d', label: 'สวนจำลอง 3 มิติ', Icon: Box },
  { id: 'control', label: 'ควบคุมและโซนปลูก', Icon: Sliders },
  { id: 'schedule', label: 'ตั้งเวลารดน้ำ', Icon: CalendarClock },
  { id: 'reports', label: 'รายงานและสถิติ', Icon: BarChart3 },
  { id: 'iot', label: 'โครงสร้าง IoT', Icon: Cpu },
];

const ZONES_LIST: ZoneId[] = ['A', 'B', 'C', 'D'];

function makeLog(
  simTimeMinutes: number,
  zoneId: ZoneId | 'ALL',
  action: WateringLog['action'],
  trigger: WateringLog['trigger'],
  note: string,
  waterLiters = 0,
  durationSec = 0,
): WateringLog {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    displayTime: formatSimTime(simTimeMinutes),
    zoneId,
    action,
    trigger,
    waterLiters,
    durationSec,
    note,
  };
}

export default function App() {
  const [farmState, setFarmState] = useState<FarmState>(() => loadFarmState() ?? createInitialFarmState());
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const lastSaveRef = useRef(0);
  useEffect(() => {
    const now = Date.now();
    if (now - lastSaveRef.current > 1500) {
      saveFarmState(farmState);
      lastSaveRef.current = now;
    }
  }, [farmState]);

  // Core Real-Time Simulation Loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      setFarmState((prev) => {
        if (prev.environment.isPaused) return prev;

        const speed = prev.environment.simSpeed;
        const dtFactor = speed * 0.2; // tuned so 5x feels lively and readable
        let nextTimeMin = prev.environment.simTimeMinutes + speed * 0.5;
        let nextDay = prev.environment.simDay;
        if (nextTimeMin >= 1440) {
          nextTimeMin -= 1440;
          nextDay += 1;
        }

        const prevHour = Math.floor(prev.environment.simTimeMinutes / 60);
        const nextHour = Math.floor(nextTimeMin / 60);
        const hhmm = `${String(Math.floor(nextTimeMin / 60) % 24).padStart(2, '0')}:${String(
          Math.floor(nextTimeMin % 60),
        ).padStart(2, '0')}`;
        const dayOfWeek = nextDay % 7;

        // Environment temperature & humidity drifting toward weather preset
        const weatherTargets: Record<WeatherPreset, { temp: number; hum: number; evap: number }> = {
          sunny: { temp: 34.8, hum: 46, evap: 0.95 },
          normal: { temp: 29.8, hum: 62, evap: 0.42 },
          rainy: { temp: 24.4, hum: 85, evap: -0.55 }, // rain adds moisture!
        };
        const targetEnv = weatherTargets[prev.environment.weather];
        const nextTemp =
          prev.environment.temperatureC +
          (targetEnv.temp - prev.environment.temperatureC) * 0.08 +
          (Math.random() - 0.5) * 0.12;
        const nextHum = Math.max(
          25,
          Math.min(
            98,
            prev.environment.humidityPct +
              (targetEnv.hum - prev.environment.humidityPct) * 0.08 +
              (Math.random() - 0.5) * 0.4,
          ),
        );

        const nextZones = {
          A: { ...prev.zones.A },
          B: { ...prev.zones.B },
          C: { ...prev.zones.C },
          D: { ...prev.zones.D },
        };
        const nextLogs = [...prev.logs];
        const prependLog = (log: WateringLog) => {
          nextLogs.unshift(log);
          if (nextLogs.length > 60) nextLogs.length = 60;
        };

        let nextTankLiters = prev.tank.currentLiters;
        let nextTotalWater = prev.todayTotalWaterLiters;
        let nextPump = { ...prev.pump };
        let nextLastScheduleKey = prev.lastScheduleKey;

        // Check Dry-Run Protection
        const tankPct = (nextTankLiters / prev.tank.capacityLiters) * 100;
        if (tankPct <= prev.tank.lowThresholdPct) {
          if (!nextPump.lowWaterLocked) {
            nextPump.lowWaterLocked = true;
            nextPump.isOn = false;
            nextPump.pressureBar = 0;
            ZONES_LIST.forEach((zId) => {
              nextZones[zId].sprinklerActive = false;
              nextZones[zId].manualRemainingSec = null;
            });
            prependLog(
              makeLog(
                nextTimeMin,
                'ALL',
                'alert',
                'safety',
                `น้ำในถังต่ำกว่า ${prev.tank.lowThresholdPct}% ล็อกปั๊มน้ำเพื่อป้องกันการทำงานขณะน้ำแห้ง`,
              ),
            );
          }
        } else if (nextPump.lowWaterLocked && tankPct > prev.tank.lowThresholdPct + 2) {
          nextPump.lowWaterLocked = false;
        }

        // Check Schedules
        const scheduleKey = `d${nextDay}-${hhmm}`;
        if (!nextPump.emergencyStop && !nextPump.lowWaterLocked && scheduleKey !== nextLastScheduleKey) {
          const matched = prev.schedules.filter(
            (s) => s.enabled && s.time === hhmm && s.days.includes(dayOfWeek),
          );
          if (matched.length > 0) {
            nextLastScheduleKey = scheduleKey;
            matched.forEach((sch) => {
              sch.zoneIds.forEach((zId) => {
                nextZones[zId].sprinklerActive = true;
                nextZones[zId].manualRemainingSec = sch.durationSec;
                nextZones[zId].lastWateredAt = formatSimTime(nextTimeMin);
              });
              prependLog(
                makeLog(
                  nextTimeMin,
                  sch.zoneIds.length === 4 ? 'ALL' : sch.zoneIds[0],
                  'schedule',
                  'schedule',
                  `เริ่มทำงานตามตาราง "${sch.label}" (${sch.zoneIds.join(', ')})`,
                  0,
                  sch.durationSec,
                ),
              );
            });
          }
        }

        // Update plant moisture & compute zone averages
        const nextPlants = prev.plants.map((plant) => {
          const z = prev.zones[plant.zoneId];
          const isWatering = prev.pump.isOn && z.sprinklerActive && !nextPump.emergencyStop && !nextPump.lowWaterLocked;
          const delta = isWatering
            ? 2.8 * dtFactor
            : -targetEnv.evap * dtFactor * (0.85 + Math.random() * 0.3);
          const nextMoisture = Math.max(0, Math.min(100, plant.moisture + delta));
          return { ...plant, moisture: nextMoisture };
        });

        // Decrement manual timers & evaluate Automatic Mode per zone
        let anySprinklerActive = false;
        let stepWaterUsed = 0;

        ZONES_LIST.forEach((zId) => {
          const z = nextZones[zId];
          const zPlants = nextPlants.filter((p) => p.zoneId === zId);
          const avg = zPlants.reduce((s, p) => s + p.moisture, 0) / Math.max(1, zPlants.length);

          if (z.manualRemainingSec !== null) {
            z.manualRemainingSec -= 1;
            if (z.manualRemainingSec <= 0) {
              z.manualRemainingSec = null;
              z.sprinklerActive = false;
              prependLog(
                makeLog(nextTimeMin, zId, 'stop', 'manual', `ครบเวลาที่ตั้งไว้ ปิดสปริงเกอร์โซน ${zId}`),
              );
            }
          } else if (prev.mode === 'auto' && !nextPump.emergencyStop && !nextPump.lowWaterLocked) {
            if (!z.sprinklerActive && avg < z.minMoisture) {
              z.sprinklerActive = true;
              z.lastWateredAt = formatSimTime(nextTimeMin);
              prependLog(
                makeLog(
                  nextTimeMin,
                  zId,
                  'start',
                  'auto',
                  `ความชื้นเฉลี่ยโซน ${zId} ต่ำกว่า ${z.minMoisture}% เปิดระบบรดน้ำอัตโนมัติ`,
                ),
              );
            } else if (z.sprinklerActive && avg >= z.targetMoisture) {
              z.sprinklerActive = false;
              prependLog(
                makeLog(
                  nextTimeMin,
                  zId,
                  'stop',
                  'auto',
                  `ความชื้นเฉลี่ยโซน ${zId} ถึงเป้าหมาย ${z.targetMoisture}% หยุดรดน้ำอัตโนมัติ`,
                ),
              );
            }
          }

          if (nextPump.emergencyStop || nextPump.lowWaterLocked) {
            z.sprinklerActive = false;
          }

          if (z.sprinklerActive) {
            anySprinklerActive = true;
            const waterStep = 0.22 * dtFactor;
            z.todayWaterLiters += waterStep;
            stepWaterUsed += waterStep;
          }
        });

        // Update Pump State & Tank level
        if (!nextPump.emergencyStop && !nextPump.lowWaterLocked) {
          if (prev.mode === 'auto') {
            nextPump.isOn = anySprinklerActive;
          } else if (anySprinklerActive && !prev.pump.isOn) {
            nextPump.isOn = true;
          }
        } else {
          nextPump.isOn = false;
        }

        if (nextPump.isOn && anySprinklerActive) {
          nextTankLiters = Math.max(0, nextTankLiters - stepWaterUsed);
          nextTotalWater += stepWaterUsed;
          nextPump.totalRuntimeSec += 1;
          nextPump.pressureBar = 2.4 + Math.random() * 0.25;
        } else if (nextPump.isOn) {
          nextPump.pressureBar = 1.6 + Math.random() * 0.15;
        } else {
          nextPump.pressureBar = 0;
        }

        // Append hourly history point
        const nextHistory = [...prev.history];
        if (nextHour !== prevHour) {
          const avgOf = (zId: ZoneId) => {
            const list = nextPlants.filter((p) => p.zoneId === zId);
            return list.reduce((s, p) => s + p.moisture, 0) / Math.max(1, list.length);
          };
          nextHistory.push({
            label: `${String(nextHour % 24).padStart(2, '0')}:00`,
            zoneA: avgOf('A'),
            zoneB: avgOf('B'),
            zoneC: avgOf('C'),
            zoneD: avgOf('D'),
            waterLiters: stepWaterUsed * 12,
            tempC: nextTemp,
            humidityPct: nextHum,
          });
          if (nextHistory.length > 16) nextHistory.shift();
        }

        return {
          ...prev,
          plants: nextPlants,
          zones: nextZones,
          pump: nextPump,
          tank: { ...prev.tank, currentLiters: nextTankLiters },
          environment: {
            ...prev.environment,
            temperatureC: nextTemp,
            humidityPct: nextHum,
            simTimeMinutes: nextTimeMin,
            simDay: nextDay,
          },
          logs: nextLogs,
          history: nextHistory,
          todayTotalWaterLiters: nextTotalWater,
          lastScheduleKey: nextLastScheduleKey,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  // Handlers
  const handleSetMode = useCallback((mode: ControlMode) => {
    setFarmState((prev) => ({
      ...prev,
      mode,
      logs: [
        makeLog(
          prev.environment.simTimeMinutes,
          'ALL',
          'alert',
          'manual',
          mode === 'auto' ? 'สลับเป็นโหมดรดน้ำอัตโนมัติ (Automatic Mode)' : 'สลับเป็นโหมดควบคุมเอง (Manual Mode)',
        ),
        ...prev.logs.slice(0, 59),
      ],
    }));
  }, []);

  const handleTogglePump = useCallback(() => {
    setFarmState((prev) => {
      if (prev.pump.emergencyStop || prev.pump.lowWaterLocked) return prev;
      const nextOn = !prev.pump.isOn;
      return {
        ...prev,
        mode: nextOn ? 'manual' : prev.mode,
        pump: {
          ...prev.pump,
          isOn: nextOn,
          pressureBar: nextOn ? 2.1 : 0,
        },
        zones: nextOn
          ? prev.zones
          : {
              A: { ...prev.zones.A, sprinklerActive: false, manualRemainingSec: null },
              B: { ...prev.zones.B, sprinklerActive: false, manualRemainingSec: null },
              C: { ...prev.zones.C, sprinklerActive: false, manualRemainingSec: null },
              D: { ...prev.zones.D, sprinklerActive: false, manualRemainingSec: null },
            },
        logs: [
          makeLog(
            prev.environment.simTimeMinutes,
            'ALL',
            nextOn ? 'start' : 'stop',
            'manual',
            nextOn ? 'สั่งเปิดปั๊มน้ำหลักด้วยมือ' : 'สั่งปิดปั๊มน้ำหลักและสปริงเกอร์ทั้งหมด',
          ),
          ...prev.logs.slice(0, 59),
        ],
      };
    });
  }, []);

  const handleToggleEmergencyStop = useCallback(() => {
    setFarmState((prev) => {
      const nextStop = !prev.pump.emergencyStop;
      return {
        ...prev,
        pump: {
          ...prev.pump,
          emergencyStop: nextStop,
          isOn: false,
          pressureBar: 0,
        },
        zones: {
          A: { ...prev.zones.A, sprinklerActive: false, manualRemainingSec: null },
          B: { ...prev.zones.B, sprinklerActive: false, manualRemainingSec: null },
          C: { ...prev.zones.C, sprinklerActive: false, manualRemainingSec: null },
          D: { ...prev.zones.D, sprinklerActive: false, manualRemainingSec: null },
        },
        logs: [
          makeLog(
            prev.environment.simTimeMinutes,
            'ALL',
            'emergency',
            'safety',
            nextStop ? 'กดปุ่มหยุดระบบฉุกเฉิน ตัดการทำงานปั๊มและวาล์วทุกโซน' : 'ปลดล็อกสถานะหยุดฉุกเฉิน ระบบพร้อมทำงานต่อ',
          ),
          ...prev.logs.slice(0, 59),
        ],
      };
    });
  }, []);

  const handleToggleZoneSprinkler = useCallback((zoneId: ZoneId) => {
    setFarmState((prev) => {
      if (prev.pump.emergencyStop || prev.pump.lowWaterLocked) return prev;
      const nextActive = !prev.zones[zoneId].sprinklerActive;
      const nextZones = {
        ...prev.zones,
        [zoneId]: {
          ...prev.zones[zoneId],
          sprinklerActive: nextActive,
          manualRemainingSec: nextActive ? prev.zones[zoneId].manualRemainingSec : null,
          lastWateredAt: nextActive ? formatSimTime(prev.environment.simTimeMinutes) : prev.zones[zoneId].lastWateredAt,
        },
      };
      const anyOn = ZONES_LIST.some((id) => nextZones[id].sprinklerActive);
      return {
        ...prev,
        mode: 'manual',
        zones: nextZones,
        pump: {
          ...prev.pump,
          isOn: anyOn,
          pressureBar: anyOn ? 2.4 : 0,
        },
        logs: [
          makeLog(
            prev.environment.simTimeMinutes,
            zoneId,
            nextActive ? 'start' : 'stop',
            'manual',
            nextActive ? `เปิดสปริงเกอร์โซน ${zoneId} ด้วยมือ` : `ปิดสปริงเกอร์โซน ${zoneId} ด้วยมือ`,
          ),
          ...prev.logs.slice(0, 59),
        ],
      };
    });
  }, []);

  const handleStartManualTimer = useCallback((zoneId: ZoneId, durationSec: number) => {
    setFarmState((prev) => {
      if (prev.pump.emergencyStop || prev.pump.lowWaterLocked) return prev;
      return {
        ...prev,
        mode: 'manual',
        pump: { ...prev.pump, isOn: true, pressureBar: 2.5 },
        zones: {
          ...prev.zones,
          [zoneId]: {
            ...prev.zones[zoneId],
            sprinklerActive: true,
            manualRemainingSec: durationSec,
            lastWateredAt: formatSimTime(prev.environment.simTimeMinutes),
          },
        },
        logs: [
          makeLog(
            prev.environment.simTimeMinutes,
            zoneId,
            'start',
            'manual',
            `ตั้งเวลารดน้ำโซน ${zoneId} เป็นเวลา ${durationSec} วินาที`,
            0,
            durationSec,
          ),
          ...prev.logs.slice(0, 59),
        ],
      };
    });
  }, []);

  const handleUpdateZoneThresholds = useCallback(
    (zoneId: ZoneId, minMoisture: number, targetMoisture: number, defaultDurationSec: number) => {
      setFarmState((prev) => ({
        ...prev,
        zones: {
          ...prev.zones,
          [zoneId]: {
            ...prev.zones[zoneId],
            minMoisture,
            targetMoisture,
            defaultDurationSec,
          },
        },
      }));
    },
    [],
  );

  const handleAdjustPlantMoisture = useCallback((plantId: string, newValue: number) => {
    setFarmState((prev) => ({
      ...prev,
      plants: prev.plants.map((p) => (p.id === plantId ? { ...p, moisture: Math.max(0, Math.min(100, newValue)) } : p)),
    }));
  }, []);

  const handleWaterSinglePlant = useCallback((plantId: string) => {
    setFarmState((prev) => {
      const target = prev.plants.find((p) => p.id === plantId);
      if (!target) return prev;
      return {
        ...prev,
        tank: { ...prev.tank, currentLiters: Math.max(0, prev.tank.currentLiters - 1.5) },
        todayTotalWaterLiters: prev.todayTotalWaterLiters + 1.5,
        plants: prev.plants.map((p) =>
          p.id === plantId ? { ...p, moisture: Math.min(100, p.moisture + 15) } : p,
        ),
        zones: {
          ...prev.zones,
          [target.zoneId]: {
            ...prev.zones[target.zoneId],
            todayWaterLiters: prev.zones[target.zoneId].todayWaterLiters + 1.5,
          },
        },
        logs: [
          makeLog(
            prev.environment.simTimeMinutes,
            target.zoneId,
            'start',
            'manual',
            `รดน้ำเฉพาะต้น ${target.name} (+15% ความชื้น)`,
            1.5,
          ),
          ...prev.logs.slice(0, 59),
        ],
      };
    });
  }, []);

  const handleRefillTank = useCallback(() => {
    setFarmState((prev) => ({
      ...prev,
      tank: { ...prev.tank, currentLiters: prev.tank.capacityLiters },
      pump: { ...prev.pump, lowWaterLocked: false },
      logs: [
        makeLog(
          prev.environment.simTimeMinutes,
          'ALL',
          'refill',
          'manual',
          'เติมน้ำเต็มถังสำรอง (1,000 ลิตร) เรียบร้อย',
        ),
        ...prev.logs.slice(0, 59),
      ],
    }));
  }, []);

  const handleSimulateLowTank = useCallback(() => {
    setFarmState((prev) => ({
      ...prev,
      tank: { ...prev.tank, currentLiters: prev.tank.capacityLiters * 0.1 },
    }));
  }, []);

  const handleSetLowTankThreshold = useCallback((pct: number) => {
    setFarmState((prev) => ({
      ...prev,
      tank: { ...prev.tank, lowThresholdPct: pct },
    }));
  }, []);

  const handleSetWeather = useCallback((weather: WeatherPreset) => {
    setFarmState((prev) => ({
      ...prev,
      environment: { ...prev.environment, weather },
    }));
  }, []);

  const handleSetSimSpeed = useCallback((simSpeed: 1 | 5 | 20) => {
    setFarmState((prev) => ({
      ...prev,
      environment: { ...prev.environment, simSpeed },
    }));
  }, []);

  const handleTogglePauseSim = useCallback(() => {
    setFarmState((prev) => ({
      ...prev,
      environment: { ...prev.environment, isPaused: !prev.environment.isPaused },
    }));
  }, []);

  const handleAddSchedule = useCallback((schedule: Omit<WaterSchedule, 'id'>) => {
    setFarmState((prev) => ({
      ...prev,
      schedules: [...prev.schedules, { ...schedule, id: `sch-${Date.now()}` }],
    }));
  }, []);

  const handleToggleSchedule = useCallback((id: string) => {
    setFarmState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    }));
  }, []);

  const handleDeleteSchedule = useCallback((id: string) => {
    setFarmState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));
  }, []);

  const handleRunScheduleNow = useCallback((schedule: WaterSchedule) => {
    setFarmState((prev) => {
      if (prev.pump.emergencyStop || prev.pump.lowWaterLocked) return prev;
      const nextZones = { ...prev.zones };
      schedule.zoneIds.forEach((zId) => {
        nextZones[zId] = {
          ...nextZones[zId],
          sprinklerActive: true,
          manualRemainingSec: schedule.durationSec,
          lastWateredAt: formatSimTime(prev.environment.simTimeMinutes),
        };
      });
      return {
        ...prev,
        mode: 'manual',
        zones: nextZones,
        pump: { ...prev.pump, isOn: true, pressureBar: 2.5 },
        logs: [
          makeLog(
            prev.environment.simTimeMinutes,
            schedule.zoneIds.length === 4 ? 'ALL' : schedule.zoneIds[0],
            'schedule',
            'schedule',
            `ทดสอบรันตาราง "${schedule.label}" ทันที`,
            0,
            schedule.durationSec,
          ),
          ...prev.logs.slice(0, 59),
        ],
      };
    });
    setActivePage('garden3d');
  }, []);

  const handleResetSampleData = useCallback(() => {
    clearFarmState();
    setFarmState(createInitialFarmState());
  }, []);

  const currentNavLabel = NAV_ITEMS.find((i) => i.id === activePage)?.label ?? '';

  return (
    <div className="flex h-screen overflow-hidden bg-[#f2f6f3] text-[#132219]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[252px] shrink-0 flex-col border-r border-[#d7e2db] bg-white lg:flex">
        <div className="flex items-center gap-2.5 px-6 py-5 border-b border-[#eaf1ec]">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#15803d] to-[#0284c7] text-white">
            <Droplets className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-[#132219]">
            AquaSense 3D
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActivePage(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#e7f4ec] text-[#15803d]'
                    : 'text-[#42594b] hover:bg-[#f6f9f7] hover:text-[#132219]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Honest Simulation Notice at bottom of sidebar */}
        <div className="border-t border-[#eaf1ec] p-4 text-xs">
          <div className="rounded-xl bg-[#f4f8f5] p-3.5 text-[#42594b]">
            <p className="font-display text-xs font-semibold text-[#132219]">โหมดจำลอง (Simulation)</p>
            <p className="mt-1 leading-relaxed text-[11px] text-[#667d6f]">
              ยังไม่ได้เชื่อมต่อฮาร์ดแวร์ ESP32 จริง ข้อมูลทั้งหมดใช้เพื่อการเรียนรู้และสาธิตโครงงาน
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-[264px] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#eaf1ec] px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#15803d] to-[#0284c7] text-white">
                  <Droplets className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-bold text-[#132219]">AquaSense 3D</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="ปิดเมนู"
                className="rounded-lg p-1.5 text-[#667d6f] hover:bg-[#eaf1ec]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = activePage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActivePage(id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#e7f4ec] text-[#15803d]' : 'text-[#42594b]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#eaf1ec] p-4 text-[11px] text-[#667d6f]">
              โหมดจำลองเพื่อการศึกษา · ยังไม่ได้เชื่อมต่อฮาร์ดแวร์จริง
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Clean Single-Row Top Header */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#d7e2db] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="เปิดเมนู"
              className="rounded-xl p-2 text-[#42594b] hover:bg-[#eaf1ec] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-display text-base font-semibold text-[#132219] sm:text-lg">
              {currentNavLabel}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-3 text-xs">
            <span className="hidden font-mono tabular-nums text-[#42594b] sm:inline whitespace-nowrap">
              วันที่ {farmState.environment.simDay} · {formatSimTime(farmState.environment.simTimeMinutes)}
            </span>
            <button
              type="button"
              onClick={handleTogglePauseSim}
              className="flex items-center gap-1.5 rounded-xl border border-[#d7e2db] bg-white px-3 py-1.5 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] cursor-pointer whitespace-nowrap"
            >
              {farmState.environment.isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-[#15803d]" />
                  <span>เล่นจำลองต่อ</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#0284c7]" />
                  <span>หยุดชั่วคราว</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Active Page Viewport */}
        <main
          className={`flex-1 overflow-y-auto ${
            activePage === 'garden3d' ? 'p-0' : 'p-4 sm:p-6'
          }`}
        >
          {activePage === 'dashboard' && (
            <div className="mx-auto max-w-[1380px]">
              <DashboardView
                farmState={farmState}
                onNavigate={setActivePage}
                onTogglePump={handleTogglePump}
                onToggleZoneSprinkler={handleToggleZoneSprinkler}
                onRefillTank={handleRefillTank}
              />
            </div>
          )}

          {activePage === 'garden3d' && (
            <div className="h-full w-full">
              <Garden3DViewport
                farmState={farmState}
                onToggleZoneSprinkler={handleToggleZoneSprinkler}
                onTogglePump={handleTogglePump}
                onRefillTank={handleRefillTank}
                onWaterSinglePlant={handleWaterSinglePlant}
              />
            </div>
          )}

          {activePage === 'control' && (
            <div className="mx-auto max-w-[1380px]">
              <ControlZonesView
                farmState={farmState}
                onSetMode={handleSetMode}
                onTogglePump={handleTogglePump}
                onToggleEmergencyStop={handleToggleEmergencyStop}
                onToggleZoneSprinkler={handleToggleZoneSprinkler}
                onStartManualTimer={handleStartManualTimer}
                onUpdateZoneThresholds={handleUpdateZoneThresholds}
                onAdjustPlantMoisture={handleAdjustPlantMoisture}
                onSetLowTankThreshold={handleSetLowTankThreshold}
                onRefillTank={handleRefillTank}
                onSimulateLowTank={handleSimulateLowTank}
                onSetWeather={handleSetWeather}
                onSetSimSpeed={handleSetSimSpeed}
                onTogglePauseSim={handleTogglePauseSim}
              />
            </div>
          )}

          {activePage === 'schedule' && (
            <div className="mx-auto max-w-[1380px]">
              <ScheduleView
                farmState={farmState}
                onAddSchedule={handleAddSchedule}
                onToggleSchedule={handleToggleSchedule}
                onDeleteSchedule={handleDeleteSchedule}
                onRunScheduleNow={handleRunScheduleNow}
              />
            </div>
          )}

          {activePage === 'reports' && (
            <div className="mx-auto max-w-[1380px]">
              <ReportsView farmState={farmState} onResetSampleData={handleResetSampleData} />
            </div>
          )}

          {activePage === 'iot' && (
            <div className="mx-auto max-w-[1380px]">
              <IotEducationView farmState={farmState} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
