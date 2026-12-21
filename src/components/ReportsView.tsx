import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { FarmState, ZoneId } from '../types/farm';
import { exportWateringLogsCsv } from '../utils/csv';
import { formatDuration } from '../utils/moisture';
import { DailyUsageChart, MoistureTrendChart, ZoneWaterBarChart } from './Charts';

interface ReportsViewProps {
  farmState: FarmState;
  onResetSampleData: () => void;
}

export function ReportsView({ farmState, onResetSampleData }: ReportsViewProps) {
  const [zoneFilter, setZoneFilter] = useState<'ALL' | ZoneId>('ALL');

  const filteredLogs =
    zoneFilter === 'ALL'
      ? farmState.logs
      : farmState.logs.filter((l) => l.zoneId === zoneFilter || l.zoneId === 'ALL');

  const zonesList: ZoneId[] = ['A', 'B', 'C', 'D'];
  const avgEfficiency =
    zonesList.reduce((s, id) => s + farmState.zones[id].efficiencyScore, 0) / zonesList.length;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#132219]">
            รายงานสถิติและประสิทธิภาพการใช้น้ำ
          </h3>
          <p className="mt-0.5 text-xs text-[#667d6f]">
            วิเคราะห์แนวโน้มความชื้น ปริมาณน้ำรายโซน และส่งออกไฟล์ CSV สำหรับโครงงาน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportWateringLogsCsv(filteredLogs, farmState.zones)}
            className="flex items-center gap-2 rounded-xl bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            ส่งออกข้อมูล CSV
          </button>
          <button
            type="button"
            onClick={onResetSampleData}
            className="flex items-center gap-1.5 rounded-xl border border-[#d7e2db] bg-white px-3.5 py-2 text-xs font-medium text-[#42594b] hover:bg-[#eaf1ec] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            รีเซ็ตข้อมูลตัวอย่าง
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-[#667d6f]">ปริมาณน้ำที่ใช้รวมวันนี้</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0284c7]">
            {farmState.todayTotalWaterLiters.toFixed(1)}{' '}
            <span className="font-sans text-sm font-normal text-[#667d6f]">ลิตร</span>
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-[#667d6f]">เวลาทำงานปั๊มน้ำสะสม</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#132219]">
            {formatDuration(farmState.pump.totalRuntimeSec)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <p className="text-xs text-[#667d6f]">ประสิทธิภาพการดูดซับน้ำเฉลี่ย</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#15803d]">
            {avgEfficiency.toFixed(0)}%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <h4 className="mb-4 font-display text-sm font-semibold text-[#132219]">
            กราฟความชื้นในดินรายวัน
          </h4>
          <MoistureTrendChart history={farmState.history} height={260} />
        </div>
        <div className="glass-panel rounded-2xl p-6">
          <h4 className="mb-4 font-display text-sm font-semibold text-[#132219]">
            ปริมาณน้ำที่ใช้แยกตามช่วงเวลา
          </h4>
          <DailyUsageChart history={farmState.history} height={260} />
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-6">
        <h4 className="mb-4 font-display text-sm font-semibold text-[#132219]">
          เปรียบเทียบการใช้น้ำและประสิทธิภาพรายโซน
        </h4>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-center">
          <ZoneWaterBarChart zones={farmState.zones} height={230} />
          <div className="space-y-3">
            {zonesList.map((id) => {
              const z = farmState.zones[id];
              return (
                <div key={id} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#132219]">{z.name}</span>
                    <span className="font-mono tabular-nums text-[#42594b]">
                      {z.todayWaterLiters.toFixed(1)} L · ประสิทธิภาพ {z.efficiencyScore}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#eaf1ec]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${z.efficiencyScore}%`, backgroundColor: z.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pump & Watering Log Table with Zone Filter */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-display text-base font-semibold text-[#132219]">
            ประวัติการเปิดปั๊มและการรดน้ำ ({filteredLogs.length} รายการ)
          </h4>
          <div className="flex items-center rounded-xl bg-[#eaf1ec] p-1">
            {(['ALL', 'A', 'B', 'C', 'D'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setZoneFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  zoneFilter === f
                    ? 'bg-white text-[#132219] shadow-sm'
                    : 'text-[#667d6f] hover:text-[#132219]'
                }`}
              >
                {f === 'ALL' ? 'ทั้งหมด' : `โซน ${f}`}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#eaf1ec] text-xs font-medium text-[#667d6f]">
                <th className="py-2.5 pr-4">เวลา</th>
                <th className="py-2.5 pr-4">โซน</th>
                <th className="py-2.5 pr-4">เหตุการณ์</th>
                <th className="py-2.5 pr-4">แหล่งคำสั่ง</th>
                <th className="py-2.5 pr-4 text-right">ระยะเวลา</th>
                <th className="py-2.5 text-right">ปริมาณน้ำ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eaf1ec]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#667d6f]">
                    ไม่พบประวัติการทำงานสำหรับโซนที่เลือก
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#f6f9f7]">
                    <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-[#42594b] whitespace-nowrap">
                      {log.displayTime}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-medium text-[#132219] whitespace-nowrap">
                      {log.zoneId === 'ALL' ? 'ทุกโซน' : `โซน ${log.zoneId}`}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#42594b]">{log.note}</td>
                    <td className="py-2.5 pr-4 text-xs text-[#667d6f] whitespace-nowrap">
                      {log.trigger === 'auto' && 'อัตโนมัติ'}
                      {log.trigger === 'manual' && 'ควบคุมเอง'}
                      {log.trigger === 'schedule' && 'ตั้งเวลา'}
                      {log.trigger === 'safety' && 'ป้องกันปั๊มน้ำ'}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-[#42594b] whitespace-nowrap">
                      {log.durationSec > 0 ? formatDuration(log.durationSec) : '—'}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs tabular-nums font-medium text-[#132219] whitespace-nowrap">
                      {log.waterLiters > 0 ? `${log.waterLiters.toFixed(1)} L` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
