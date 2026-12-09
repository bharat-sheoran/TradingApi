export interface CandleInput {
  timestamp: string;
  session_date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: string | number | null | undefined;
  buy_volume?: number | null | undefined;
  indicators?: {
    atr_14?: number | null;
  } | undefined;
}

export interface NormalisationRequest {
  week: { week_from: string; week_to: string; is_complete: true };
  normalization: { spec_ids: number[] };
  timeframes: Record<string, CandleInput[]>;
}

export interface FirstWeekRequest {
  week: {
    week_from: string;
    week_to: string;
    is_complete: true;
  };

  normalization: {
    spec_ids: number[];
  };

  timeframes: Record<
    string,
    Array<CandleInput & {
      session_date: string;
    }>
  >;
}
