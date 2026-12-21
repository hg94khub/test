import { useEffect, useRef } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { ChartHistoryPoint, ZoneConfig, ZoneId } from '../types/farm';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
);

interface MoistureTrendChartProps {
  history: ChartHistoryPoint[];
  height?: number;
}

export function MoistureTrendChart({ history, height = 250 }: MoistureTrendChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels: history.map((h) => h.label),
        datasets: [
          {
            label: 'Zone A: ไม้ดอก',
            data: history.map((h) => Math.round(h.zoneA)),
            borderColor: '#ec4899',
            backgroundColor: 'rgba(236, 72, 153, 0.08)',
            borderWidth: 2,
            tension: 0.35,
            pointRadius: 2.5,
          },
          {
            label: 'Zone B: ไม้ประดับ',
            data: history.map((h) => Math.round(h.zoneB)),
            borderColor: '#15803d',
            backgroundColor: 'rgba(21, 128, 61, 0.08)',
            borderWidth: 2,
            tension: 0.35,
            pointRadius: 2.5,
          },
          {
            label: 'Zone C: ผักสวนครัว',
            data: history.map((h) => Math.round(h.zoneC)),
            borderColor: '#d97706',
            backgroundColor: 'rgba(217, 119, 6, 0.08)',
            borderWidth: 2,
            tension: 0.35,
            pointRadius: 2.5,
          },
          {
            label: 'Zone D: ไม้ผล',
            data: history.map((h) => Math.round(h.zoneD)),
            borderColor: '#0284c7',
            backgroundColor: 'rgba(2, 132, 199, 0.08)',
            borderWidth: 2,
            tension: 0.35,
            pointRadius: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              font: { family: 'Sarabun, sans-serif', size: 12 },
              color: '#42594b',
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}%`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#667d6f', font: { family: 'JetBrains Mono, monospace', size: 11 } },
          },
          y: {
            min: 0,
            max: 100,
            grid: { color: 'rgba(215, 226, 219, 0.65)' },
            ticks: {
              color: '#667d6f',
              callback: (v) => `${v}%`,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [history]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}

interface ZoneWaterBarChartProps {
  zones: Record<ZoneId, ZoneConfig>;
  height?: number;
}

export function ZoneWaterBarChart({ zones, height = 250 }: ZoneWaterBarChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const list: ZoneId[] = ['A', 'B', 'C', 'D'];
    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: list.map((id) => `โซน ${id}: ${zones[id].category}`),
        datasets: [
          {
            label: 'ปริมาณการใช้น้ำวันนี้ (ลิตร)',
            data: list.map((id) => Number(zones[id].todayWaterLiters.toFixed(1))),
            backgroundColor: list.map((id) => zones[id].color),
            borderRadius: 8,
            maxBarThickness: 48,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.parsed.y} ลิตร`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#42594b', font: { family: 'Sarabun, sans-serif', size: 12 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(215, 226, 219, 0.65)' },
            ticks: {
              color: '#667d6f',
              callback: (v) => `${v} L`,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [zones]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}

interface DailyUsageChartProps {
  history: ChartHistoryPoint[];
  height?: number;
}

export function DailyUsageChart({ history, height = 220 }: DailyUsageChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: history.map((h) => h.label),
        datasets: [
          {
            label: 'น้ำที่ใช้ (ลิตร)',
            data: history.map((h) => Number(h.waterLiters.toFixed(1))),
            backgroundColor: '#0284c7',
            borderRadius: 6,
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.parsed.y} ลิตร`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#667d6f', font: { family: 'JetBrains Mono, monospace', size: 11 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(215, 226, 219, 0.65)' },
            ticks: {
              color: '#667d6f',
              callback: (v) => `${v} L`,
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [history]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
}
