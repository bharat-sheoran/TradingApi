export interface CandleInput {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: string | number | null | undefined;
  buy_volume?: number | null | undefined;
  atr14?: number | undefined;
}

export interface FirstWeekCandleInput extends CandleInput {
  session_date: string;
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
