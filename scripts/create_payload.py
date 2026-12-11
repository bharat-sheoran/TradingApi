#!/usr/bin/env python3
"""
Convert NIFTY 1D XLSX + 1H CSV into:
  1) one normalization JSON payload per Monday-Friday week
  2) one session-seed JSON payload containing all available NSE sessions

Install:
    pip install pandas openpyxl requests

Example:
    python convert_market_data.py \
      --hourly "IN_IDX_I_13_1h (2)(1).csv" \
      --daily "Nifty_IDX_I_13_1d(1).xlsx" \
      --output-dir output

Optional: also POST every generated payload to the local API:
    python convert_market_data.py ... --post

By default this script only writes JSON files. It does not call the API.
"""

from __future__ import annotations

import argparse
import json
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from typing import Any

import pandas as pd

UTC = timezone.utc

NORMALIZATION_URL = (
    "http://localhost:8080/api/v1/market-data/assets/{asset}/weeks/{week_from}"
)
SESSION_URL = "http://localhost:8080/api/v1/sessions/seed"


def clean_number(value: Any) -> int | float | None:
    """Convert pandas/numpy numbers to JSON-safe Python numbers."""
    if pd.isna(value):
        return None
    number = float(value)
    if number.is_integer():
        return int(number)
    return number


def iso_utc(value: Any) -> str:
    """Return an ISO timestamp with millisecond precision and Z suffix."""
    stamp = pd.to_datetime(value, utc=True)
    return stamp.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def read_hourly(path: Path, open_time: time, last_candle_time: time) -> pd.DataFrame:
    df: pd.DataFrame = pd.read_csv(path)
    required = {"time", "open", "high", "low", "close", "volume", "buy_volume"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Hourly CSV is missing columns: {sorted(missing)}")

    # Keep the source timestamp text untouched for the JSON payload. Parse a
    # separate datetime column only for filtering, sorting, and session_date.
    df["timestamp_raw"] = df["time"].astype(str)
    df["timestamp"] = pd.to_datetime(df["timestamp_raw"], utc=True, errors="coerce")
    df = df.dropna(subset=["timestamp"]).copy()
    df["session_date"] = df["timestamp"].dt.strftime("%Y-%m-%d")

    # Keep regular NSE hourly candles only. The supplied file contains some
    # flat records after the regular session, so those are excluded.
    candle_time = df["timestamp"].dt.time

    mask = (
        (candle_time >= open_time)
        & (candle_time <= last_candle_time)
    )

    # Get matching row positions and select rows using iloc
    row_indices = mask.to_numpy().nonzero()[0]

    df = df.iloc[row_indices].copy()

    for col in ("open", "high", "low", "close", "volume", "buy_volume"):
        df[col] = pd.to_numeric(df[col], errors="coerce")
        
    df: pd.DataFrame = df
    df = df.sort_values(by="timestamp")
    return df.reset_index(drop=True)


def read_daily(path: Path, sheet_name: str | None) -> pd.DataFrame:
    df = pd.read_excel(path, sheet_name=0 if sheet_name is None else sheet_name)
    required = {"time", "open", "high", "low", "close", "volume", "buy_volume"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Daily XLSX is missing columns: {sorted(missing)}")

    # Keep the original UTC timestamp string exactly as stored in the XLSX.
    # The parsed timestamp below is only for deriving session_date/sorting.
    df["timestamp_raw"] = df["time"].astype(str)
    df["timestamp"] = pd.to_datetime(df["timestamp_raw"], utc=True, errors="coerce")
    df = df.dropna(subset=["timestamp"]).copy()

    # Daily timestamps in the supplied XLSX are 18:30Z on the prior UTC date
    # (00:00 IST on the next date). Convert them to the actual NSE session date.
    df["session_date"] = (
        df["timestamp"] + pd.Timedelta(days=1)
    ).dt.strftime("%Y-%m-%d")

    for col in ("open", "high", "low", "close", "volume", "buy_volume"):
        df[col] = pd.to_numeric(df[col], errors="coerce")

    atr_col = next(
        (c for c in df.columns if c.strip().lower() in {
            "atr_14_atr", "atr_14", "atr14", "atr_14_atr "
        }),
        None,
    )
    df["atr_value"] = pd.to_numeric(df[atr_col], errors="coerce") if atr_col else None

    return df.sort_values("timestamp").reset_index(drop=True)


def candle_payload(row: Any, include_atr: bool = False) -> dict[str, Any]:
    payload: dict[str, Any] = {
        # Preserve the exact timestamp from the source file. Do not convert,
        # shift, or reformat candle timestamps during payload generation.
        "timestamp": str(row.timestamp_raw),
        "session_date": str(row.session_date),
        "open": clean_number(row.open),
        "high": clean_number(row.high),
        "low": clean_number(row.low),
        "close": clean_number(row.close),
        "volume": clean_number(row.volume),
        "buy_volume": clean_number(row.buy_volume),
    }

    if include_atr and pd.notna(row.atr_value):
        payload["indicators"] = {"atr_14": clean_number(row.atr_value)}

    return payload


def monday_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def build_session_payload(
    hourly: pd.DataFrame,
    exchange: str,
    session_open: time,
    session_close: time,
) -> dict[str, Any]:
    # The hourly file is used as the source of actual trading dates. This
    # naturally skips weekends and dates with no hourly session data.
    session_dates = sorted(set(hourly["session_date"].tolist()))
    sessions = []

    for day_text in session_dates:
        day = date.fromisoformat(day_text)
        open_dt = datetime.combine(day, session_open, tzinfo=UTC)
        close_dt = datetime.combine(day, session_close, tzinfo=UTC)
        sessions.append({
            "session_date": day_text,
            "session_open": open_dt.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
            "session_close": close_dt.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
            "session_type": "REGULAR",
        })

    return {"exchange": exchange, "sessions": sessions}


def build_weekly_payloads(
    daily: pd.DataFrame,
    hourly: pd.DataFrame,
    spec_ids: list[int],
) -> list[tuple[str, dict[str, Any]]]:
    # Include every week represented by either source. The two timeframe
    # arrays may differ in length; a week can contain an empty array.
    all_dates = (
        set(daily["session_date"].tolist())
        | set(hourly["session_date"].tolist())
    )
    week_starts = sorted({
        monday_of(date.fromisoformat(day_text)) for day_text in all_dates
    })

    outputs = []
    for week_from in week_starts:
        week_to = week_from + timedelta(days=4)
        from_text = week_from.isoformat()
        to_text = week_to.isoformat()

        daily_rows = daily[
            (daily["session_date"] >= from_text)
            & (daily["session_date"] <= to_text)
        ]
        hourly_rows = hourly[
            (hourly["session_date"] >= from_text)
            & (hourly["session_date"] <= to_text)
        ]

        # Avoid emitting completely empty weeks.
        if daily_rows.empty and hourly_rows.empty:
            continue

        payload = {
            "week": {
                "week_from": from_text,
                "week_to": to_text,
                "is_complete": True,
            },
            "normalization": {"spec_ids": spec_ids},
            "timeframes": {
                "1D": [
                    candle_payload(row, include_atr=True)
                    for row in daily_rows.itertuples(index=False)
                ],
                "1H": [
                    candle_payload(row, include_atr=False)
                    for row in hourly_rows.itertuples(index=False)
                ],
            },
        }
        outputs.append((from_text, payload))

    return outputs


def write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as file:
        json.dump(payload, file, indent=4, ensure_ascii=False, allow_nan=False)
        file.write("\n")


def post_json(url: str, payload: dict[str, Any]) -> None:
    try:
        import requests
    except ImportError as exc:
        raise SystemExit(
            "For --post, install requests: pip install requests"
        ) from exc

    try:
        response = requests.post(url, json=payload, timeout=120)

        print(f"\nPOST {url} -> HTTP {response.status_code}")

        # Stop if HTTP status is unsuccessful (4xx / 5xx)
        response.raise_for_status()

        # Parse API response
        try:
            result = response.json()
        except ValueError:
            raise RuntimeError(
                f"Invalid JSON response from API:\n{response.text}"
            )

        print(json.dumps(result, indent=2))

        # Stop if API explicitly reports failure
        if result.get("success") is False:
            raise RuntimeError(
                f"API operation failed: {result.get('error', result)}"
            )

    except requests.exceptions.RequestException as exc:
        raise RuntimeError(
            f"Request failed for {url}: {exc}"
        ) from exc


def put_json(url: str, payload: dict[str, Any]) -> None:
    try:
        import requests
    except ImportError as exc:
        raise SystemExit(
            "For API requests, install requests: pip install requests"
        ) from exc

    try:
        response = requests.put(url, json=payload, timeout=120)

        print(f"\nPUT {url} -> HTTP {response.status_code}")

        try:
            result = response.json()
            print(json.dumps(result, indent=2))
        except ValueError:
            result = None
            print(response.text)

        # Check HTTP errors after printing the response body
        if not response.ok:
            raise RuntimeError(
                f"HTTP {response.status_code}: "
                f"{result if result is not None else response.text}"
            )

        # Check application-level errors
        if isinstance(result, dict) and result.get("success") is False:
            raise RuntimeError(
                f"API operation failed: {result.get('error', result)}"
            )

    except requests.exceptions.RequestException as exc:
        raise RuntimeError(
            f"Request failed for {url}: {exc}"
        ) from exc


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Create weekly normalization and NSE session-seed JSON payloads."
    )
    parser.add_argument("--hourly", required=True, type=Path, help="1H CSV file")
    parser.add_argument("--daily", required=True, type=Path, help="1D XLSX file")
    parser.add_argument("--sheet", default=None, help="Excel sheet name (default: first sheet)")
    parser.add_argument("--output-dir", type=Path, default=Path("output"))
    parser.add_argument("--asset", default="NIFTY")
    parser.add_argument("--exchange", default="NSE")
    parser.add_argument("--spec-ids", type=int, nargs="+", default=[1])
    parser.add_argument(
        "--start-after", default="2021-01-22",
        help="Exclusive session-date lower bound (default: 2021-01-22).",
    )
    parser.add_argument(
        "--end-date", default="2026-11-20",
        help="Inclusive session-date upper bound (default: 2026-11-20).",
    )
    parser.add_argument("--session-open", default="03:45", help="UTC time, default 03:45")
    parser.add_argument("--session-close", default="10:00", help="UTC time, default 10:00")
    parser.add_argument("--session-batch-size", type=int,default=999,help="Maximum sessions per API request (1-999)")
    parser.add_argument(
        "--last-hourly-candle",
        default="09:45",
        help="Last regular hourly candle timestamp in UTC; excludes after-session flat rows.",
    )
    parser.add_argument(
        "--post",
        action="store_true",
        help="POST generated payloads to localhost API after writing them.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    if not args.hourly.exists():
        raise SystemExit(f"Hourly CSV not found: {args.hourly}")
    if not args.daily.exists():
        raise SystemExit(f"Daily XLSX not found: {args.daily}")

    if not 1 <= args.session_batch_size <= 999:
        raise SystemExit("--session-batch-size must be between 1 and 999")

    session_open = time.fromisoformat(args.session_open)
    session_close = time.fromisoformat(args.session_close)
    last_candle_time = time.fromisoformat(args.last_hourly_candle)

    start_after = date.fromisoformat(args.start_after)
    end_date = date.fromisoformat(args.end_date)
    if start_after >= end_date:
        raise SystemExit("--start-after must be earlier than --end-date")

    hourly = read_hourly(args.hourly, session_open, last_candle_time)
    daily = read_daily(args.daily, args.sheet)

    # Existing database coverage is through 2021-01-22. Exclude that date
    # and everything before it; include data through 2026-11-20 (inclusive).
    start_text = start_after.isoformat()
    end_text = end_date.isoformat()
    hourly = hourly.query(
        "session_date > @start_text and session_date <= @end_text"
    ).reset_index(drop=True)

    daily = daily.query(
        "session_date > @start_text and session_date <= @end_text"
    ).reset_index(drop=True)

    if hourly.empty and daily.empty:
        raise SystemExit("No usable candles found in either input file.")

    args.output_dir.mkdir(parents=True, exist_ok=True)

    # Split session-seed data into batches of at most session_batch_size.
    session_payload = build_session_payload(
        hourly, args.exchange, session_open, session_close
    )
    session_batches = [
        {
            "exchange": args.exchange,
            "sessions": session_payload["sessions"][index:index + args.session_batch_size],
        }
        for index in range(0, len(session_payload["sessions"]), args.session_batch_size)
    ]

    session_dir = args.output_dir / "sessions_seed"
    for batch_number, batch_payload in enumerate(session_batches, start=1):
        session_file = session_dir / f"sessions_seed_{batch_number:03d}.json"
        write_json(session_file, batch_payload)

    # One normalization request per Monday-Friday week.
    weekly_payloads = build_weekly_payloads(daily, hourly, args.spec_ids)
    normalization_dir = args.output_dir / "normalization"
    for week_from, payload in weekly_payloads:
        output_file = normalization_dir / f"{week_from}.json"
        write_json(output_file, payload)

    print(f"Date range (exclusive/inclusive): {start_text} < session_date <= {end_text}")
    print(f"Hourly candles retained: {len(hourly):,}")
    print(f"Daily candles retained:   {len(daily):,}")
    print(f"Sessions generated:       {len(session_payload['sessions']):,}")
    print(f"Session batches created:  {len(session_batches):,}")
    print(f"Session payloads:         {session_dir}")
    print(f"Weekly payloads created:  {len(weekly_payloads):,}")
    print(f"Normalization directory:  {normalization_dir}")

    if args.post:
        print("\nPosting session seed batches...")
        for batch_number, batch_payload in enumerate(session_batches, start=1):
            print(
                f"\nSession batch {batch_number}/{len(session_batches)} "
                f"({len(batch_payload['sessions'])} sessions)"
            )
            post_json(SESSION_URL, batch_payload)

        print("\nPosting weekly normalization payloads...")
        for week_from, payload in weekly_payloads:
            url = NORMALIZATION_URL.format(
                asset=args.asset, week_from=week_from
            )
            put_json(url, payload)


if __name__ == "__main__":
    main()
