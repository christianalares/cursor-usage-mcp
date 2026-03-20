export type UsageMeter = {
  id: string;
  label: string;
  used: number;
  limit?: number;
  unit: string;
};

export type UsageSeriesPoint = {
  t: string;
  value: number;
  label?: string;
};

export type UsageSnapshot = {
  source: 'env' | 'file' | 'url' | 'demo' | 'tool';
  updatedAt: string;
  plan?: string;
  included?: {
    usedUsd: number;
    limitUsd: number;
    label?: string;
  };
  meters?: UsageMeter[];
  series?: UsageSeriesPoint[];
  notes?: string;
};
