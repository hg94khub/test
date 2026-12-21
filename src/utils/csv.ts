import { WateringLog, ZoneConfig, ZoneId } from '../types/farm';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportWateringLogsCsv(
  logs: WateringLog[],
  zones: Record<ZoneId, ZoneConfig>,
): void {
  const headers = [
    'รหัสบันทึก',
    'เวลา',
    'โซน',
    'ประเภทการทำงาน',
    'แหล่งคำสั่ง',
    'ปริมาณน้ำ (ลิตร)',
    'ระยะเวลา (วินาที)',
    'หมายเหตุ',
  ];

  const actionMap: Record<WateringLog['action'], string> = {
    start: 'เริ่มรดน้ำ',
    stop: 'หยุดรดน้ำ',
    alert: 'แจ้งเตือน',
    refill: 'เติมน้ำในถัง',
    schedule: 'รดน้ำตามตาราง',
    emergency: 'หยุดฉุกเฉิน',
  };

  const triggerMap: Record<WateringLog['trigger'], string> = {
    auto: 'อัตโนมัติ',
    manual: 'ควบคุมด้วยมือ',
    schedule: 'ตั้งเวลา',
    safety: 'ระบบป้องกันปั๊มน้ำ',
  };

  const rows = logs.map((log) => [
    log.id,
    log.displayTime,
    log.zoneId === 'ALL' ? 'ทุกโซน' : zones[log.zoneId]?.name || log.zoneId,
    actionMap[log.action],
    triggerMap[log.trigger],
    log.waterLiters.toFixed(2),
    log.durationSec,
    log.note,
  ]);

  const csvBody = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  // Add UTF-8 BOM so Excel displays Thai characters cleanly
  const blob = new Blob(['\uFEFF' + csvBody], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aquasense-watering-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
