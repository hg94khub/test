import {
  AlertTriangle,
  ArrowRight,
  Droplets,
  Gauge,
  Leaf,
  Power,
  Thermometer,
  Wind,
} from 'lucide-react';
import { FarmState, NavPage, ZoneId } from '../types/farm';
import { getMoistureLevel, MOISTURE_LEVELS } from '../utils/moisture';
import { MoistureTrendChart, ZoneWaterBarChart } from './Charts';
import { GaugeRing } from './GaugeRing';
import { Garden3DViewport } from './Garden3DViewport';

interface DashboardViewProps {
  farmState: FarmState;
  onNavigate: (page: NavPage) => void;
  onTogglePump: () => void;
  onToggleZoneSprinkler: (zoneId: ZoneId) => void;
  onRefillTank: () => void;
}

export function DashboardView({
  farmState,
  onNavigate,
  onTogglePump,
  onToggleZoneSprinkler,
  onRefillTank,
}: DashboardViewProps) {
  const totalPlants = farmState.plants.length;
  const wateringPlants = farmState.pump.isOn
    ? farmState.plants.filter((p) => farmState.zones[p.zoneId].sprinklerActive).length
    : 0;
  const avgMoisture =
    farmState.plants.reduce((sum, p) => sum + p.moisture, 0) / Math.max(1, totalPlants);
  const avgMeta = getMoistureLevel(avgMoisture);
  const tankPct = Math.round((farmState.tank.currentLiters / farmState.tank.capacityLiters) * 100);
  const tankLow = tankPct <= farmState.tank.lowThresholdPct;

  const dryCount = farmState.plants.filter((p) => p.moisture <= 30).length;
  const zonesList: ZoneId[] = ['A', 'B', 'C', 'D'];

  return (
    <div className="space-y-6">
      {/* Safety Alerts if Emergency or Dry-Run Lock */}
      {(farmState.pump.emergencyStop || farmState.pump.lowWaterLocked) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-800">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
            <span>
              {farmState.pump.emergencyStop
                ? 'ระบบหยุดฉุกเฉินถูกเปิดใช้งาน ปั๊มน้ำและวาล์วทุกโซนถูกตัดการทำงานชั่วคราว'
                : `ระดับน้ำในถังต่ำกว่า ${farmState.tank.lowThresholdPct}% ระบบป้องกันปั๊มน้ำแห้ง (Dry-run Protection) ล็อกการทำงานอัตโนมัติ`}
            </span>
          </div>
          {farmState.pump.lowWaterLocked && !farmState.pump.emergencyStop && (
            <button
              type="button"
              onClick={onRefillTank}
              className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap cursor-pointer"
            >
              เติมน้ำเต็มถัง
            </button>
          )}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667d6f]">
            <span>ต้นไม้ทั้งหมด / กำลังรดน้ำ</span>
            <Leaf className="h-4 w-4 text-[#15803d]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#132219]">
            {totalPlants} <span className="font-sans text-sm font-normal text-[#667d6f]">ต้น</span>
          </p>
          <p className="mt-1 text-xs text-[#42594b] tabular-nums">
            กำลังได้รับน้ำ {wateringPlants} ต้น · ดินแห้ง {dryCount} ต้น
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667d6f]">
            <span>ค่าเฉลี่ยความชื้นในดิน</span>
            <Droplets className="h-4 w-4" style={{ color: avgMeta.color }} />
          </div>
          <p
            className="mt-2 font-mono text-2xl font-semibold tabular-nums"
            style={{ color: avgMeta.textColor }}
          >
            {avgMoisture.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs font-medium" style={{ color: avgMeta.textColor }}>
            {avgMeta.label}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667d6f]">
            <span>สภาพอากาศ (DHT22 จำลอง)</span>
            <Thermometer className="h-4 w-4 text-[#d97706]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#132219]">
            {farmState.environment.temperatureC.toFixed(1)}°C
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#42594b] tabular-nums">
            <Wind className="h-3.5 w-3.5 text-[#0284c7]" />
            ความชื้นอากาศ {Math.round(farmState.environment.humidityPct)}% RH
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#667d6f]">
            <span>การใช้น้ำวันนี้ / สถานะปั๊ม</span>
            <Gauge className="h-4 w-4 text-[#0284c7]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#132219]">
            {farmState.todayTotalWaterLiters.toFixed(1)}{' '}
            <span className="font-sans text-sm font-normal text-[#667d6f]">ลิตร</span>
          </p>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs">
            <span
              className="font-medium"
              style={{
                color: farmState.pump.emergencyStop || farmState.pump.lowWaterLocked
                  ? '#b91c1c'
                  : farmState.pump.isOn
                    ? '#0369a1'
                    : '#166534',
              }}
            >
              ปั๊ม: {farmState.pump.emergencyStop
                ? 'หยุดฉุกเฉิน'
                : farmState.pump.lowWaterLocked
                  ? 'ล็อกน้ำต่ำ'
                  : farmState.pump.isOn
                    ? 'กำลังทำงาน'
                    : 'พร้อมใช้งาน'}
            </span>
            <button
              type="button"
              onClick={onTogglePump}
              className="flex items-center gap-1 rounded-md border border-[#d7e2db] bg-white px-2 py-0.5 text-[11px] font-medium text-[#132219] hover:bg-[#eaf1ec] cursor-pointer"
            >
              <Power className="h-3 w-3" />
              {farmState.pump.isOn ? 'ปิด' : 'เปิด'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Middle Split: 3D Garden Preview + Gauges & Tank */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Garden3DViewport
            farmState={farmState}
            compact
            onExpandFull={() => onNavigate('garden3d')}
            onToggleZoneSprinkler={onToggleZoneSprinkler}
            onTogglePump={onTogglePump}
            onRefillTank={onRefillTank}
          />
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-6">
          <div>
            <h3 className="font-display text-base font-semibold text-[#132219]">
              เกจวัดสถานะหลัก
            </h3>
            <p className="mt-0.5 text-xs text-[#667d6f]">
              อัปเดตอัตโนมัติตามโหมดจำลองแบบเรียลไทม์
            </p>
            <div className="mt-5 flex items-center justify-around gap-4">
              <GaugeRing
                value={avgMoisture}
                label="ความชื้นดินเฉลี่ย"
                sublabel={avgMeta.shortLabel}
                color={avgMeta.color}
              />
              <GaugeRing
                value={tankPct}
                label="น้ำในถังสำรอง"
                sublabel={`${Math.round(farmState.tank.currentLiters)} L`}
                color={tankLow ? '#dc2626' : '#0284c7'}
              />
            </div>
          </div>

          <div className="mt-5 border-t border-[#eaf1ec] pt-4">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] text-[#42594b]">
              {Object.values(MOISTURE_LEVELS).map((lvl) => (
                <div key={lvl.key} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: lvl.color }}
                  />
                  <span className="truncate">
                    {lvl.rangeLabel} {lvl.shortLabel}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onRefillTank}
                className="flex-1 rounded-xl border border-[#d7e2db] bg-white px-3 py-2 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] cursor-pointer"
              >
                เติมน้ำเต็มถัง
              </button>
              <button
                type="button"
                onClick={() => onNavigate('control')}
                className="flex-1 rounded-xl bg-[#15803d] px-3 py-2 text-xs font-medium text-white hover:bg-[#166534] cursor-pointer"
              >
                ควบคุมระบบ
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Zone Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {zonesList.map((zId) => {
          const z = farmState.zones[zId];
          const zPlants = farmState.plants.filter((p) => p.zoneId === zId);
          const avg = zPlants.reduce((s, p) => s + p.moisture, 0) / Math.max(1, zPlants.length);
          const meta = getMoistureLevel(avg);
          const spraying = farmState.pump.isOn && z.sprinklerActive;

          return (
            <div key={zId} className="glass-panel rounded-2xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#667d6f]">{z.category}</p>
                  <h4 className="font-display text-sm font-semibold text-[#132219]">
                    โซน {z.id}
                  </h4>
                </div>
                <span className="font-mono text-lg font-semibold tabular-nums" style={{ color: meta.textColor }}>
                  {Math.round(avg)}%
                </span>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#eaf1ec]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, avg)}%`, backgroundColor: meta.color }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <span style={{ color: meta.textColor }}>{meta.shortLabel}</span>
                <button
                  type="button"
                  onClick={() => onToggleZoneSprinkler(zId)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    spraying
                      ? 'bg-[#0284c7] text-white hover:bg-[#0369a1]'
                      : 'border border-[#d7e2db] bg-white text-[#132219] hover:bg-[#eaf1ec]'
                  }`}
                >
                  {spraying ? 'กำลังรดน้ำ (ปิด)' : 'เปิดสปริงเกอร์'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#132219]">
                แนวโน้มความชื้นในดินรายโซน
              </h3>
              <p className="text-xs text-[#667d6f]">
                เปรียบเทียบค่าร้อยละความชื้นในดินของทั้ง 4 โซน
              </p>
            </div>
          </div>
          <MoistureTrendChart history={farmState.history} height={240} />
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#132219]">
                ปริมาณการใช้น้ำแยกตามโซนวันนี้
              </h3>
              <p className="text-xs text-[#667d6f]">หน่วย: ลิตร (ข้อมูลจากการจำลอง)</p>
            </div>
          </div>
          <ZoneWaterBarChart zones={farmState.zones} height={240} />
        </div>
      </div>

      {/* Recent Watering History */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#132219]">
              ประวัติการรดน้ำล่าสุด
            </h3>
            <p className="text-xs text-[#667d6f]">
              บันทึกเหตุการณ์อัตโนมัติ การตั้งเวลา และการสั่งงานด้วยมือ
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="flex items-center gap-1 text-xs font-medium text-[#15803d] hover:underline whitespace-nowrap cursor-pointer"
          >
            ดูรายงานทั้งหมด
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#eaf1ec] text-xs font-medium text-[#667d6f]">
                <th className="py-2.5 pr-4">เวลา</th>
                <th className="py-2.5 pr-4">โซน</th>
                <th className="py-2.5 pr-4">รายละเอียด</th>
                <th className="py-2.5 pr-4 text-right">ปริมาณน้ำ</th>
                <th className="py-2.5 text-right">แหล่งคำสั่ง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eaf1ec]">
              {farmState.logs.slice(0, 6).map((log) => (
                <tr key={log.id} className="hover:bg-[#f6f9f7]">
                  <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-[#42594b] whitespace-nowrap">
                    {log.displayTime}
                  </td>
                  <td className="py-2.5 pr-4 text-xs font-medium text-[#132219] whitespace-nowrap">
                    {log.zoneId === 'ALL' ? 'ทุกโซน' : `โซน ${log.zoneId}`}
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-[#42594b]">{log.note}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-[#132219] whitespace-nowrap">
                    {log.waterLiters > 0 ? `${log.waterLiters.toFixed(1)} L` : '—'}
                  </td>
                  <td className="py-2.5 text-right text-xs text-[#667d6f] whitespace-nowrap">
                    {log.trigger === 'auto' && 'อัตโนมัติ'}
                    {log.trigger === 'manual' && 'ควบคุมเอง'}
                    {log.trigger === 'schedule' && 'ตั้งเวลา'}
                    {log.trigger === 'safety' && 'ระบบป้องกัน'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
