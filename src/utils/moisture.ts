import { MoistureLevelKey } from '../types/farm';

export interface MoistureMeta {
  key: MoistureLevelKey;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  color: string;
  bgTint: string;
  textColor: string;
  actionHint: string;
}

export const MOISTURE_LEVELS: Record<MoistureLevelKey, MoistureMeta> = {
  dry: {
    key: 'dry',
    label: 'ดินแห้ง ต้องรดน้ำ',
    shortLabel: 'ดินแห้ง',
    rangeLabel: '0–30%',
    color: '#dc2626',
    bgTint: 'rgba(220, 38, 38, 0.10)',
    textColor: '#b91c1c',
    actionHint: 'ควรเปิดระบบรดน้ำทันทีเพื่อป้องกันต้นไม้เหี่ยวเฉา',
  },
  low: {
    key: 'low',
    label: 'ความชื้นต่ำ',
    shortLabel: 'ต่ำ',
    rangeLabel: '31–50%',
    color: '#d97706',
    bgTint: 'rgba(217, 119, 6, 0.10)',
    textColor: '#b45309',
    actionHint: 'ใกล้ถึงจุดเริ่มรดน้ำอัตโนมัติ แนะนำเตรียมรดน้ำ',
  },
  optimal: {
    key: 'optimal',
    label: 'ความชื้นเหมาะสม',
    shortLabel: 'เหมาะสม',
    rangeLabel: '51–80%',
    color: '#15803d',
    bgTint: 'rgba(21, 128, 61, 0.10)',
    textColor: '#166534',
    actionHint: 'ดินมีความชื้นสมดุล เหมาะกับการเจริญเติบโตของพืช',
  },
  wet: {
    key: 'wet',
    label: 'ความชื้นสูง',
    shortLabel: 'สูง',
    rangeLabel: '81–100%',
    color: '#0284c7',
    bgTint: 'rgba(2, 132, 199, 0.10)',
    textColor: '#0369a1',
    actionHint: 'ความชื้นสูงมาก ควรงดการรดน้ำชั่วคราวเพื่อป้องกันรากเน่า',
  },
};

export function getMoistureLevel(value: number): MoistureMeta {
  if (value <= 30) return MOISTURE_LEVELS.dry;
  if (value <= 50) return MOISTURE_LEVELS.low;
  if (value <= 80) return MOISTURE_LEVELS.optimal;
  return MOISTURE_LEVELS.wet;
}

export function formatSimTime(totalMinutes: number): string {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem} วินาที`;
  if (rem === 0) return `${mins} นาที`;
  return `${mins} นาที ${rem} วินาที`;
}

export const DAY_LABELS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
