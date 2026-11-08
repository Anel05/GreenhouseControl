export const cropThresholdPresets = {
  tomatoes: {
    crop: "Томаты",
    thresholds: { temperatureMin: 18, temperatureMax: 30, humidityMin: 45, humidityMax: 75, co2Min: 400, co2Max: 1200, soilMin: 40, soilMax: 75 },
  },
  cucumbers: {
    crop: "Огурцы",
    thresholds: { temperatureMin: 20, temperatureMax: 30, humidityMin: 60, humidityMax: 85, co2Min: 400, co2Max: 1200, soilMin: 50, soilMax: 80 },
  },
  peppers: {
    crop: "Перец",
    thresholds: { temperatureMin: 18, temperatureMax: 30, humidityMin: 45, humidityMax: 70, co2Min: 400, co2Max: 1200, soilMin: 40, soilMax: 75 },
  },
  lettuce: {
    crop: "Салат",
    thresholds: { temperatureMin: 15, temperatureMax: 24, humidityMin: 50, humidityMax: 75, co2Min: 400, co2Max: 1000, soilMin: 40, soilMax: 70 },
  },
  other: {
    crop: "Другая культура",
    thresholds: { temperatureMin: 10, temperatureMax: 30, humidityMin: 30, humidityMax: 85, co2Min: 250, co2Max: 1500, soilMin: 25, soilMax: 85 },
  },
};

export function defaultThresholdsForCrop(crop) {
  const normalized = String(crop).toLocaleLowerCase("ru-RU");
  if (normalized.includes("огур")) return cropThresholdPresets.cucumbers.thresholds;
  if (normalized.includes("перец")) return cropThresholdPresets.peppers.thresholds;
  if (normalized.includes("салат")) return cropThresholdPresets.lettuce.thresholds;
  if (normalized.includes("томат")) return cropThresholdPresets.tomatoes.thresholds;
  return cropThresholdPresets.other.thresholds;
}

export function thresholdsFromRow(row) {
  return {
    temperature: { min: Number(row.temperature_min), max: Number(row.temperature_max) },
    humidity: { min: Number(row.humidity_min), max: Number(row.humidity_max) },
    co2: { min: Number(row.co2_min), max: Number(row.co2_max) },
    soil: { min: Number(row.soil_min), max: Number(row.soil_max) },
  };
}

export function thresholdsToColumns(thresholds) {
  return [
    thresholds.temperatureMin, thresholds.temperatureMax,
    thresholds.humidityMin, thresholds.humidityMax,
    thresholds.co2Min, thresholds.co2Max,
    thresholds.soilMin, thresholds.soilMax,
  ];
}
