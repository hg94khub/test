import { useState, type FormEvent } from 'react';
import { CalendarClock, Play, Plus, Trash2 } from 'lucide-react';
import { FarmState, WaterSchedule, ZoneId } from '../types/farm';
import { DAY_LABELS_SHORT, formatDuration, formatSimTime } from '../utils/moisture';

interface ScheduleViewProps {
  farmState: FarmState;
  onAddSchedule: (schedule: Omit<WaterSchedule, 'id'>) => void;
  onToggleSchedule: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
  onRunScheduleNow: (schedule: WaterSchedule) => void;
}

const ALL_ZONES: ZoneId[] = ['A', 'B', 'C', 'D'];

export function ScheduleView({
  farmState,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onRunScheduleNow,
}: ScheduleViewProps) {
  const [time, setTime] = useState('07:30');
  const [label, setLabel] = useState('');
  const [durationSec, setDurationSec] = useState(45);
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [zoneIds, setZoneIds] = useState<ZoneId[]>(['A', 'B']);

  const toggleDay = (d: number) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  const toggleZone = (z: ZoneId) => {
    setZoneIds((prev) => (prev.includes(z) ? prev.filter((x) => x !== z) : [...prev, z]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (days.length === 0 || zoneIds.length === 0) return;
    onAddSchedule({
      time,
      label: label.trim() || `รดน้ำอัตโนมัติ ${time} น.`,
      durationSec,
      days,
      zoneIds,
      enabled: true,
    });
    setLabel('');
  };

  const sortedSchedules = [...farmState.schedules].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      {/* Schedule List */}
      <div className="space-y-4 xl:col-span-2">
        <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-6 py-4">
          <div className="flex items-center gap-3">
            <CalendarClock className="h-5 w-5 text-[#15803d]" />
            <div>
              <h3 className="font-display text-base font-semibold text-[#132219]">
                ตารางเวลารดน้ำอัตโนมัติ
              </h3>
              <p className="text-xs text-[#667d6f]">
                ระบบจะตรวจสอบเวลาจำลองและเปิดปั๊มน้ำเฉพาะโซนที่เลือกอัตโนมัติ
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-[#667d6f]">เวลาจำลองปัจจุบัน</p>
            <p className="font-mono text-base font-semibold tabular-nums text-[#15803d]">
              วันที่ {farmState.environment.simDay} · {formatSimTime(farmState.environment.simTimeMinutes)}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {sortedSchedules.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center text-sm text-[#667d6f]">
              ยังไม่มีตารางเวลารดน้ำ กรุณาเพิ่มตารางใหม่ทางด้านขวา
            </div>
          ) : (
            sortedSchedules.map((sch) => (
              <div
                key={sch.id}
                className={`glass-panel flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between ${
                  sch.enabled ? '' : 'opacity-65'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="min-w-[82px] border-r border-[#eaf1ec] pr-4">
                    <p className="font-mono text-2xl font-semibold tabular-nums text-[#132219]">
                      {sch.time}
                    </p>
                    <p className="text-[11px] text-[#667d6f]">{formatDuration(sch.durationSec)}</p>
                  </div>

                  <div>
                    <h4 className="font-display text-sm font-semibold text-[#132219]">
                      {sch.label}
                    </h4>
                    <p className="mt-1 text-xs text-[#42594b]">
                      โซน:{' '}
                      {sch.zoneIds.map((z) => `โซน ${z}`).join(' · ')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#667d6f]">
                      วัน:{' '}
                      {sch.days.length === 7
                        ? 'ทุกวัน'
                        : sch.days.map((d) => DAY_LABELS_SHORT[d]).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onRunScheduleNow(sch)}
                    className="flex items-center gap-1 rounded-xl border border-[#d7e2db] bg-white px-3 py-1.5 text-xs font-medium text-[#0284c7] hover:bg-sky-50 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5" />
                    ทดสอบทันที
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSchedule(sch.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      sch.enabled
                        ? 'bg-[#15803d] text-white hover:bg-[#166534]'
                        : 'bg-[#eaf1ec] text-[#42594b] hover:bg-[#d7e2db]'
                    }`}
                  >
                    {sch.enabled ? 'เปิดใช้' : 'ปิดอยู่'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteSchedule(sch.id)}
                    aria-label="ลบตารางเวลารดน้ำ"
                    className="rounded-xl p-1.5 text-[#667d6f] hover:bg-red-50 hover:text-[#dc2626] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create New Schedule Form */}
      <form onSubmit={handleSubmit} className="glass-panel h-fit space-y-5 rounded-2xl p-6">
        <div>
          <h3 className="font-display text-base font-semibold text-[#132219]">
            เพิ่มตารางรดน้ำใหม่
          </h3>
          <p className="mt-0.5 text-xs text-[#667d6f]">
            กำหนดวัน เวลา โซน และระยะเวลาได้อย่างอิสระ
          </p>
        </div>

        <label className="block space-y-1.5 text-xs">
          <span className="font-medium text-[#42594b]">ชื่อรอบรดน้ำ</span>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="เช่น รดน้ำช่วงสายแปลงผัก"
            className="w-full rounded-xl border border-[#d7e2db] bg-white px-3 py-2 text-sm text-[#132219] outline-none focus:border-[#15803d]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[#42594b]">เวลา</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
              className="w-full rounded-xl border border-[#d7e2db] bg-white px-3 py-2 font-mono text-sm text-[#132219] outline-none focus:border-[#15803d]"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[#42594b]">ระยะเวลา (วินาที)</span>
            <input
              type="number"
              min={10}
              max={600}
              step={5}
              value={durationSec}
              onChange={(e) => setDurationSec(Math.max(10, Number(e.target.value)))}
              required
              className="w-full rounded-xl border border-[#d7e2db] bg-white px-3 py-2 font-mono text-sm text-[#132219] outline-none focus:border-[#15803d]"
            />
          </label>
        </div>

        <div className="space-y-1.5 text-xs">
          <span className="font-medium text-[#42594b]">เลือกโซนสวน</span>
          <div className="grid grid-cols-2 gap-2">
            {ALL_ZONES.map((zId) => {
              const active = zoneIds.includes(zId);
              return (
                <button
                  key={zId}
                  type="button"
                  onClick={() => toggleZone(zId)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#15803d] bg-[#e7f4ec] text-[#166534]'
                      : 'border-[#d7e2db] bg-white text-[#42594b] hover:bg-[#f6f9f7]'
                  }`}
                >
                  โซน {zId}: {farmState.zones[zId].category}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 text-xs">
          <span className="font-medium text-[#42594b]">วันที่ต้องการทำงาน</span>
          <div className="flex flex-wrap gap-1.5">
            {DAY_LABELS_SHORT.map((dLabel, idx) => {
              const active = days.includes(idx);
              return (
                <button
                  key={dLabel}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={`h-9 w-9 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#0284c7] bg-[#0284c7] text-white'
                      : 'border-[#d7e2db] bg-white text-[#42594b] hover:bg-[#f6f9f7]'
                  }`}
                >
                  {dLabel}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={days.length === 0 || zoneIds.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#15803d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] cursor-pointer disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          บันทึกตารางรดน้ำ
        </button>
      </form>
    </div>
  );
}
