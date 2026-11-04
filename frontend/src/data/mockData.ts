
export const mockMetrics = [
  {
    id: 1,
    title: "Температура воздуха",
    value: 24.5,
    unit: "°C",
    status: "В норме",
    icon: "thermometer",
  },
  {
    id: 2,
    title: "Влажность воздуха",
    value: 65,
    unit: "%",
    status: "В норме",
    icon: "droplets",
  },
  {
    id: 3,
    title: "Уровень CO₂",
    value: 800,
    unit: "ppm",
    status: "В норме",
    icon: "wind",
  },
  {
    id: 4,
    title: "Влажность почвы",
    value: 48,
    unit: "%",
    status: "В норме",
    icon: "sprout",
  },
];

export const mockReadings = [
  { time: "09:00", temperature: 22.1, humidity: 61 },
  { time: "10:00", temperature: 23.0, humidity: 63 },
  { time: "11:00", temperature: 24.5, humidity: 65 },
  { time: "12:00", temperature: 25.2, humidity: 67 },
  { time: "13:00", temperature: 24.8, humidity: 64 },
  { time: "14:00", temperature: 24.5, humidity: 65 },
];

export const mockSensors = [
  {
    id: 1,
    name: "Датчик температуры T-01",
    type: "Температура",
    value: "24.5 °C",
    status: "Активен",
  },
  {
    id: 2,
    name: "Датчик влажности H-01",
    type: "Влажность воздуха",
    value: "65 %",
    status: "Активен",
  },
  {
    id: 3,
    name: "Датчик CO₂ C-01",
    type: "Уровень CO₂",
    value: "800 ppm",
    status: "Активен",
  },
  {
    id: 4,
    name: "Датчик почвы S-01",
    type: "Влажность почвы",
    value: "48 %",
    status: "Активен",
  },
];

export const mockAlerts = [
  {
    id: 1,
    title: "Проверка системы полива",
    description: "Рекомендуется проверить расписание полива.",
    time: "10:30",
    level: "Внимание",
  },
  {
    id: 2,
    title: "Система работает нормально",
    description: "Все демонстрационные датчики активны.",
    time: "10:15",
    level: "Информация",
  },
];
