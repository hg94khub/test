interface GaugeRingProps {
  value: number;
  max?: number;
  label: string;
  unit?: string;
  sublabel?: string;
  color: string;
  size?: number;
}

export function GaugeRing({
  value,
  max = 100,
  label,
  unit = '%',
  sublabel,
  color,
  size = 124,
}: GaugeRingProps) {
  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(max, value));
  const dashOffset = circumference * (1 - clamped / max);

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#eaf1ec"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-xl font-semibold tabular-nums text-[#132219]">
            {Math.round(clamped)}
            <span className="text-xs font-normal text-[#667d6f]">{unit}</span>
          </span>
          {sublabel && <span className="text-[10px] font-medium text-[#42594b]">{sublabel}</span>}
        </div>
      </div>
      <p className="mt-2 text-xs font-medium text-[#42594b]">{label}</p>
    </div>
  );
}
