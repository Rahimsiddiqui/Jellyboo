export type UnitCategory = 'length' | 'weight' | 'temperature' | 'data' | 'area' | 'speed' | 'time';

export interface UnitDefinition {
  id: string;
  label: string;
  toBase: (val: number) => number;
  fromBase: (base: number) => number;
}

export const UNIT_CATEGORIES: Record<UnitCategory, { label: string; units: UnitDefinition[] }> = {
  length: {
    label: 'Length',
    units: [
      { id: 'm', label: 'Meters (m)', toBase: (v) => v, fromBase: (b) => b },
      { id: 'km', label: 'Kilometers (km)', toBase: (v) => v * 1000, fromBase: (b) => b / 1000 },
      { id: 'cm', label: 'Centimeters (cm)', toBase: (v) => v * 0.01, fromBase: (b) => b / 0.01 },
      { id: 'mm', label: 'Millimeters (mm)', toBase: (v) => v * 0.001, fromBase: (b) => b / 0.001 },
      { id: 'mi', label: 'Miles (mi)', toBase: (v) => v * 1609.344, fromBase: (b) => b / 1609.344 },
      { id: 'yd', label: 'Yards (yd)', toBase: (v) => v * 0.9144, fromBase: (b) => b / 0.9144 },
      { id: 'ft', label: 'Feet (ft)', toBase: (v) => v * 0.3048, fromBase: (b) => b / 0.3048 },
      { id: 'in', label: 'Inches (in)', toBase: (v) => v * 0.0254, fromBase: (b) => b / 0.0254 },
    ],
  },
  weight: {
    label: 'Weight & Mass',
    units: [
      { id: 'kg', label: 'Kilograms (kg)', toBase: (v) => v, fromBase: (b) => b },
      { id: 'g', label: 'Grams (g)', toBase: (v) => v * 0.001, fromBase: (b) => b / 0.001 },
      { id: 'mg', label: 'Milligrams (mg)', toBase: (v) => v * 1e-6, fromBase: (b) => b / 1e-6 },
      { id: 'lb', label: 'Pounds (lb)', toBase: (v) => v * 0.45359237, fromBase: (b) => b / 0.45359237 },
      { id: 'oz', label: 'Ounces (oz)', toBase: (v) => v * 0.0283495231, fromBase: (b) => b / 0.0283495231 },
      { id: 't', label: 'Metric Tons (t)', toBase: (v) => v * 1000, fromBase: (b) => b / 1000 },
    ],
  },
  temperature: {
    label: 'Temperature',
    units: [
      { id: 'c', label: 'Celsius (°C)', toBase: (v) => v, fromBase: (b) => b },
      { id: 'f', label: 'Fahrenheit (°F)', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (b) => (b * 9) / 5 + 32 },
      { id: 'k', label: 'Kelvin (K)', toBase: (v) => v - 273.15, fromBase: (b) => b + 273.15 },
    ],
  },
  data: {
    label: 'Data Storage',
    units: [
      { id: 'b', label: 'Bytes (B)', toBase: (v) => v, fromBase: (b) => b },
      { id: 'kb', label: 'Kilobytes (KB)', toBase: (v) => v * 1024, fromBase: (b) => b / 1024 },
      { id: 'mb', label: 'Megabytes (MB)', toBase: (v) => v * 1024 ** 2, fromBase: (b) => b / 1024 ** 2 },
      { id: 'gb', label: 'Gigabytes (GB)', toBase: (v) => v * 1024 ** 3, fromBase: (b) => b / 1024 ** 3 },
      { id: 'tb', label: 'Terabytes (TB)', toBase: (v) => v * 1024 ** 4, fromBase: (b) => b / 1024 ** 4 },
    ],
  },
  area: {
    label: 'Area',
    units: [
      { id: 'sqm', label: 'Square Meters (m²)', toBase: (v) => v, fromBase: (b) => b },
      { id: 'sqkm', label: 'Square Kilometers (km²)', toBase: (v) => v * 1e6, fromBase: (b) => b / 1e6 },
      { id: 'sqft', label: 'Square Feet (ft²)', toBase: (v) => v * 0.09290304, fromBase: (b) => b / 0.09290304 },
      { id: 'acre', label: 'Acres', toBase: (v) => v * 4046.8564224, fromBase: (b) => b / 4046.8564224 },
      { id: 'ha', label: 'Hectares (ha)', toBase: (v) => v * 10000, fromBase: (b) => b / 10000 },
    ],
  },
  speed: {
    label: 'Speed',
    units: [
      { id: 'mps', label: 'Meters / sec (m/s)', toBase: (v) => v, fromBase: (b) => b },
      { id: 'kph', label: 'Kilometers / hr (km/h)', toBase: (v) => v / 3.6, fromBase: (b) => b * 3.6 },
      { id: 'mph', label: 'Miles / hr (mph)', toBase: (v) => v * 0.44704, fromBase: (b) => b / 0.44704 },
      { id: 'kt', label: 'Knots (kt)', toBase: (v) => v * 0.514444, fromBase: (b) => b / 0.514444 },
    ],
  },
  time: {
    label: 'Time',
    units: [
      { id: 's', label: 'Seconds (s)', toBase: (v) => v, fromBase: (b) => b },
      { id: 'min', label: 'Minutes (min)', toBase: (v) => v * 60, fromBase: (b) => b / 60 },
      { id: 'hr', label: 'Hours (hr)', toBase: (v) => v * 3600, fromBase: (b) => b / 3600 },
      { id: 'day', label: 'Days', toBase: (v) => v * 86400, fromBase: (b) => b / 86400 },
      { id: 'wk', label: 'Weeks', toBase: (v) => v * 604800, fromBase: (b) => b / 604800 },
    ],
  },
};

export function convertUnit(category: UnitCategory, value: number, fromId: string, toId: string): number {
  const defs = UNIT_CATEGORIES[category].units;
  const from = defs.find((u) => u.id === fromId);
  const to = defs.find((u) => u.id === toId);
  if (!from || !to || !Number.isFinite(value)) return 0;
  return to.fromBase(from.toBase(value));
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function simplifyAspectRatio(width: number, height: number): { rw: number; rh: number; decimal: number } {
  if (width <= 0 || height <= 0) return { rw: 0, rh: 0, decimal: 0 };
  const divisor = gcd(width, height);
  return {
    rw: Math.round(width / divisor),
    rh: Math.round(height / divisor),
    decimal: Number((width / height).toFixed(4)),
  };
}

export interface CompoundYearRow {
  year: number;
  contributions: number;
  interestEarned: number;
  balance: number;
}

export function calculateCompoundInterest(params: {
  principal: number;
  monthlyContribution: number;
  annualRatePct: number;
  years: number;
  compoundsPerYear?: number;
}): {
  finalBalance: number;
  totalContributions: number;
  totalInterest: number;
  schedule: CompoundYearRow[];
} {
  const { principal, monthlyContribution, annualRatePct, years, compoundsPerYear = 12 } = params;
  const r = annualRatePct / 100;
  let balance = Math.max(0, principal);
  let totalContributions = Math.max(0, principal);
  const schedule: CompoundYearRow[] = [];

  for (let y = 1; y <= Math.max(1, Math.min(60, years)); y++) {
    for (let m = 0; m < 12; m++) {
      balance += Math.max(0, monthlyContribution);
      totalContributions += Math.max(0, monthlyContribution);
      if (compoundsPerYear === 12) {
        balance *= 1 + r / 12;
      } else if (compoundsPerYear === 4 && (m + 1) % 3 === 0) {
        balance *= 1 + r / 4;
      } else if (compoundsPerYear === 1 && m === 11) {
        balance *= 1 + r;
      } else if (compoundsPerYear === 365) {
        balance *= Math.pow(1 + r / 365, 365 / 12);
      }
    }
    schedule.push({
      year: y,
      contributions: Number(totalContributions.toFixed(2)),
      interestEarned: Number((balance - totalContributions).toFixed(2)),
      balance: Number(balance.toFixed(2)),
    });
  }

  return {
    finalBalance: Number(balance.toFixed(2)),
    totalContributions: Number(totalContributions.toFixed(2)),
    totalInterest: Number((balance - totalContributions).toFixed(2)),
    schedule,
  };
}

export function calculateDiscount(price: number, discountPct: number, taxPct = 0) {
  const savings = price * (discountPct / 100);
  const discounted = Math.max(0, price - savings);
  const tax = discounted * (taxPct / 100);
  const finalPrice = discounted + tax;
  return {
    savings: Number(savings.toFixed(2)),
    discounted: Number(discounted.toFixed(2)),
    tax: Number(tax.toFixed(2)),
    finalPrice: Number(finalPrice.toFixed(2)),
  };
}

export function calculateMargin(cost: number, revenue: number) {
  const profit = revenue - cost;
  const marginPct = revenue > 0 ? (profit / revenue) * 100 : 0;
  const markupPct = cost > 0 ? (profit / cost) * 100 : 0;
  return {
    profit: Number(profit.toFixed(2)),
    marginPct: Number(marginPct.toFixed(2)),
    markupPct: Number(markupPct.toFixed(2)),
  };
}
