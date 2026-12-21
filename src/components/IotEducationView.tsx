import { useState } from 'react';
import { Check, Copy, Cpu, Info } from 'lucide-react';
import { FarmState, ZoneId } from '../types/farm';

interface IotEducationViewProps {
  farmState: FarmState;
}

const ESP32_SAMPLE_CODE = `// ตัวอย่างโค้ด Arduino (ESP32 / ESP32-C3) สำหรับโครงงาน Smart Farm
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT22
#define SOIL_A_PIN 34
#define RELAY_PUMP_PIN 26
#define RELAY_VALVE_A 25

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  dht.begin();
  pinMode(RELAY_PUMP_PIN, OUTPUT);
  pinMode(RELAY_VALVE_A, OUTPUT);
  digitalWrite(RELAY_PUMP_PIN, HIGH); // Active-LOW relay
  digitalWrite(RELAY_VALVE_A, HIGH);
}

void loop() {
  int rawSoil = analogRead(SOIL_A_PIN);
  int moisturePct = constrain(map(rawSoil, 3200, 1200, 0, 100), 0, 100);
  float tempC = dht.readTemperature();
  float humPct = dht.readHumidity();

  // ส่งข้อมูล JSON ผ่าน MQTT topic: aquasense/farm1/telemetry
  if (moisturePct < 45) {
    digitalWrite(RELAY_PUMP_PIN, LOW);
    digitalWrite(RELAY_VALVE_A, LOW);
  } else if (moisturePct >= 72) {
    digitalWrite(RELAY_VALVE_A, HIGH);
    digitalWrite(RELAY_PUMP_PIN, HIGH);
  }
  delay(2000);
}`;

export function IotEducationView({ farmState }: IotEducationViewProps) {
  const [copied, setCopied] = useState(false);

  const avgZone = (zId: ZoneId) => {
    const list = farmState.plants.filter((p) => p.zoneId === zId);
    return Math.round(list.reduce((s, p) => s + p.moisture, 0) / Math.max(1, list.length));
  };

  const mqttPayload = JSON.stringify(
    {
      mode: 'SIMULATION_ONLY',
      device: 'esp32-garden-node-01',
      dht22: {
        temp_c: Number(farmState.environment.temperatureC.toFixed(1)),
        humidity_pct: Math.round(farmState.environment.humidityPct),
      },
      soil_moisture_pct: {
        zone_a: avgZone('A'),
        zone_b: avgZone('B'),
        zone_c: avgZone('C'),
        zone_d: avgZone('D'),
      },
      tank_level_pct: Math.round((farmState.tank.currentLiters / farmState.tank.capacityLiters) * 100),
      actuators: {
        pump_on: farmState.pump.isOn,
        valve_a: farmState.zones.A.sprinklerActive,
        valve_b: farmState.zones.B.sprinklerActive,
        valve_c: farmState.zones.C.sprinklerActive,
        valve_d: farmState.zones.D.sprinklerActive,
      },
    },
    null,
    2,
  );

  const handleCopy = () => {
    navigator.clipboard?.writeText(ESP32_SAMPLE_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Honest Hardware Separation Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <h3 className="font-display font-semibold">
            สถานะการเชื่อมต่อฮาร์ดแวร์: ยังไม่ได้เชื่อมต่ออุปกรณ์จริง (โหมดจำลอง 100%)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-amber-800">
            แอปพลิเคชันนี้ทำงานในโหมดจำลองเพื่อการศึกษาและสาธิตโครงงาน ข้อมูลเซนเซอร์ การเปิดปั๊มน้ำ
            และการทำงานของสปริงเกอร์ทั้งหมดไม่ได้สั่งงานฮาร์ดแวร์จริง โครงสร้าง JSON และ MQTT ด้านล่าง
            ถูกออกแบบให้พร้อมนำไปเชื่อมต่อกับ ESP32 / ESP32-C3 ในอนาคต
          </p>
        </div>
      </div>

      {/* Inline SVG Architecture Diagram */}
      <div className="glass-panel rounded-2xl p-6">
        <h3 className="font-display text-base font-semibold text-[#132219]">
          แผนผังสถาปัตยกรรมระบบ Smart Farm IoT
        </h3>
        <p className="mt-0.5 text-xs text-[#667d6f]">
          การไหลของข้อมูลจากเซนเซอร์ภาคสนามสู่ไมโครคอนโทรลเลอร์ MQTT Broker และหน้าเว็บ Dashboard
        </p>

        <div className="mt-5 overflow-x-auto">
          <svg viewBox="0 0 860 220" className="w-full min-w-[680px]">
            {/* Arrows */}
            <path d="M 190 70 L 250 110" stroke="#0284c7" strokeWidth="2.5" fill="none" />
            <path d="M 190 150 L 250 115" stroke="#15803d" strokeWidth="2.5" fill="none" />
            <path d="M 410 110 L 470 110" stroke="#0284c7" strokeWidth="2.5" fill="none" strokeDasharray="5 4" />
            <path d="M 620 110 L 680 110" stroke="#15803d" strokeWidth="2.5" fill="none" />
            <path d="M 330 160 L 330 198 L 190 198" stroke="#d97706" strokeWidth="2" fill="none" />

            {/* Sensors Box */}
            <rect x="16" y="32" width="174" height="68" rx="12" fill="#e7f4ec" stroke="#15803d" strokeWidth="1.5" />
            <text x="103" y="60" textAnchor="middle" fontSize="13" fontWeight="600" fill="#132219">
              Soil Moisture Sensor
            </text>
            <text x="103" y="80" textAnchor="middle" fontSize="11" fill="#42594b">
              Analog ADC (Zone A–D)
            </text>

            <rect x="16" y="118" width="174" height="60" rx="12" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
            <text x="103" y="144" textAnchor="middle" fontSize="13" fontWeight="600" fill="#132219">
              DHT22 Sensor
            </text>
            <text x="103" y="162" textAnchor="middle" fontSize="11" fill="#42594b">
              อุณหภูมิ &amp; ความชื้นอากาศ
            </text>

            {/* ESP32 */}
            <rect x="250" y="66" width="160" height="94" rx="14" fill="#132219" />
            <text x="330" y="102" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff">
              ESP32 / ESP32-C3
            </text>
            <text x="330" y="122" textAnchor="middle" fontSize="11" fill="#86efac">
              Microcontroller + Wi-Fi
            </text>
            <text x="330" y="142" textAnchor="middle" fontSize="10" fill="#cbd5e1">
              อ่านค่าเซนเซอร์ &amp; คุม Relay
            </text>

            {/* Actuators Note */}
            <rect x="16" y="185" width="174" height="28" rx="8" fill="#fef3c7" stroke="#d97706" strokeWidth="1.2" />
            <text x="103" y="203" textAnchor="middle" fontSize="11" fontWeight="600" fill="#92400e">
              Relay → ปั๊มน้ำ &amp; วาล์วโซน
            </text>

            {/* MQTT */}
            <rect x="470" y="66" width="150" height="94" rx="14" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.5" />
            <text x="545" y="102" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0369a1">
              MQTT Broker
            </text>
            <text x="545" y="122" textAnchor="middle" fontSize="11" fill="#42594b">
              WebSocket / JSON
            </text>
            <text x="545" y="142" textAnchor="middle" fontSize="10" fill="#667d6f">
              (ยังไม่เชื่อมต่อจริง)
            </text>

            {/* Web App */}
            <rect x="680" y="66" width="164" height="94" rx="14" fill="#15803d" />
            <text x="762" y="102" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff">
              AquaSense 3D
            </text>
            <text x="762" y="122" textAnchor="middle" fontSize="11" fill="#dcfce7">
              Dashboard &amp; 3D Garden
            </text>
            <text x="762" y="142" textAnchor="middle" fontSize="10" fill="#bbf7d0">
              แสดงผลโหมดจำลอง
            </text>
          </svg>
        </div>
      </div>

      {/* Pinout Table & Live Simulated MQTT Payload */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#15803d]" />
            <h4 className="font-display text-base font-semibold text-[#132219]">
              รายการอุปกรณ์และขาเชื่อมต่อ (Pinout)
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#eaf1ec] text-[#667d6f]">
                  <th className="py-2 pr-3">อุปกรณ์ฮาร์ดแวร์</th>
                  <th className="py-2 pr-3">ขา ESP32</th>
                  <th className="py-2">หน้าที่</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf1ec] text-[#42594b]">
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-[#132219]">Soil Moisture Sensor (×4)</td>
                  <td className="py-2.5 pr-3 font-mono">GPIO 32–35</td>
                  <td className="py-2.5">วัดค่าความชื้นในดินแบบ Analog 0–4095</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-[#132219]">DHT22 Sensor</td>
                  <td className="py-2.5 pr-3 font-mono">GPIO 4</td>
                  <td className="py-2.5">วัดอุณหภูมิ (°C) และความชื้นอากาศ (%RH)</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-[#132219]">Ultrasonic HC-SR04</td>
                  <td className="py-2.5 pr-3 font-mono">GPIO 5 / 18</td>
                  <td className="py-2.5">วัดระดับน้ำในถังสำหรับป้องกันปั๊มน้ำแห้ง</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-[#132219]">Relay Module (Pump)</td>
                  <td className="py-2.5 pr-3 font-mono">GPIO 26</td>
                  <td className="py-2.5">ตัดต่อวงจรไฟฟ้าให้ปั๊มน้ำ DC 12V</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-[#132219]">Solenoid Valve Relay (×4)</td>
                  <td className="py-2.5 pr-3 font-mono">GPIO 25, 27, 14, 12</td>
                  <td className="py-2.5">เปิด/ปิดสปริงเกอร์แยกเฉพาะแต่ละโซน</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h4 className="font-display text-base font-semibold text-[#132219]">
            ตัวอย่าง MQTT JSON Payload (ข้อมูลจำลองเรียลไทม์)
          </h4>
          <p className="mt-0.5 font-mono text-[11px] text-[#0284c7]">
            Topic: aquasense/farm1/telemetry
          </p>
          <pre className="mt-3 max-h-[260px] overflow-auto rounded-xl bg-[#0f1c14] p-4 font-mono text-xs leading-relaxed text-[#bbf7d0]">
            {mqttPayload}
          </pre>
        </div>
      </div>

      {/* Starter ESP32 Code */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h4 className="font-display text-base font-semibold text-[#132219]">
              ตัวอย่างโค้ดเริ่มต้นสำหรับ ESP32 / Arduino IDE
            </h4>
            <p className="text-xs text-[#667d6f]">
              นำไปปรับแต่งและอัปโหลดลงบอร์ดเพื่อต่อยอดเป็นโครงงานจริงในสถานศึกษาได้
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-xl border border-[#d7e2db] bg-white px-3 py-1.5 text-xs font-medium text-[#132219] hover:bg-[#eaf1ec] cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#15803d]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
          </button>
        </div>
        <pre className="max-h-[320px] overflow-auto rounded-xl bg-[#0f1c14] p-4 font-mono text-xs leading-relaxed text-slate-100">
          {ESP32_SAMPLE_CODE}
        </pre>
      </div>
    </div>
  );
}
