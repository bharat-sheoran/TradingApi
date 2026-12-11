
import sys
import re
from datetime import datetime
from pathlib import Path

import requests
import numpy as np
import matplotlib.pyplot as plt
import matplotlib.patches as patches

# API endpoint
URL = "http://localhost:8080/api/v1/market-data/normalized-hourly-candles"

PARAMS = {}
HEADERS = {}

# Output folder parallel to this script
BASE_DIR = Path(__file__).resolve().parent
OUT_DIR = BASE_DIR / "output" / "norm_candles"


def fetch_data(url):
    response = requests.get(
        url,
        params=PARAMS,
        headers=HEADERS,
        timeout=60
    )

    response.raise_for_status()

    body = response.json()

    if not body.get("success", True):
        raise RuntimeError(f"API returned success=false: {body}")

    data = body.get("data", [])

    if not isinstance(data, list):
        raise ValueError("API data must be a list of weekly objects")

    print(f"Fetched {len(data)} weekly records")

    return data


def plot_week(week, output_dir):

    week_id = week.get("week_id", "unknown")
    spec_id = week.get("spec_id", "unknown")
    timeframe = week.get("timeframe", "1H")

    candles = week.get("candles", [])

    if not candles:
        print(f"Skipping week {week_id}: no candles")
        return

    # Sort candles chronologically
    candles = sorted(
        candles,
        key=lambda c: (
            c.get("session_date", ""),
            int(c.get("time_from_open", 0)),
            int(c.get("index", 0))
        )
    )

    # Convert OHLC values to floats
    valid_candles = []

    for candle in candles:
        try:
            valid_candles.append({
                **candle,
                "open": float(candle["open"]),
                "high": float(candle["high"]),
                "low": float(candle["low"]),
                "close": float(candle["close"])
            })
        except (KeyError, TypeError, ValueError):
            print(
                f"Skipping invalid candle in week {week_id}: {candle}"
            )

    candles = valid_candles

    if not candles:
        print(f"Skipping week {week_id}: no valid OHLC data")
        return

    count = len(candles)

    # Chart dimensions
    fig_width = max(16, count * 0.42)

    fig, ax = plt.subplots(figsize=(fig_width, 8))

    candle_width = 0.58

    x_positions = np.arange(count)

    # X-axis labels
    labels = []

    previous_date = None

    for candle in candles:
        session_date = candle.get("session_date", "")
        time_label = candle.get("time_label", "")

        try:
            dt = datetime.strptime(session_date, "%Y-%m-%d")
            day_name = dt.strftime("%a")
            date_label = dt.strftime("%d %b")

            # Show date/day on first candle of each session
            if session_date != previous_date:
                label = f"{day_name} {date_label}\n{time_label}"
            else:
                label = time_label

        except ValueError:
            label = time_label

        labels.append(label)
        previous_date = session_date

    # Draw candlesticks
    for x, candle in zip(x_positions, candles):

        o = candle["open"]
        h = candle["high"]
        l = candle["low"]
        c = candle["close"]

        # Green for bullish, red for bearish
        color = "tab:green" if c >= o else "tab:red"

        # High-low wick
        ax.plot(
            [x, x],
            [l, h],
            color=color,
            linewidth=1.2,
            zorder=2
        )

        # Candle body
        body_bottom = min(o, c)
        body_height = abs(c - o)

        # Handle doji candles
        if body_height == 0:
            body_height = 0.0001

        body = patches.Rectangle(
            (x - candle_width / 2, body_bottom),
            candle_width,
            body_height,
            facecolor=color,
            edgecolor=color,
            linewidth=1,
            zorder=3
        )

        ax.add_patch(body)

    # Separate trading sessions visually
    session_boundaries = []

    for i in range(1, count):
        if (
            candles[i]["session_date"]
            != candles[i - 1]["session_date"]
        ):
            session_boundaries.append(i - 0.5)

    for boundary in session_boundaries:
        ax.axvline(
            boundary,
            color="gray",
            linestyle="--",
            linewidth=0.8,
            alpha=0.5
        )

    # Chart formatting
    ax.set_xlim(-1, count)

    all_prices = [
        value
        for candle in candles
        for value in (
            candle["high"],
            candle["low"],
            candle["open"],
            candle["close"]
        )
    ]

    price_min = min(all_prices)
    price_max = max(all_prices)

    padding = max((price_max - price_min) * 0.08, 0.1)

    ax.set_ylim(
        price_min - padding,
        price_max + padding
    )

    ax.set_xticks(x_positions)
    ax.set_xticklabels(
        labels,
        rotation=60,
        ha="right",
        fontsize=8
    )

    ax.set_xlabel("Trading Day / Time")
    ax.set_ylabel("Normalized Price (ATR)")

    ax.set_title(
        f"Normalized Hourly Candles | "
        f"Week {week_id} | "
        f"Spec {spec_id} | "
        f"{timeframe} | "
        f"{count} Candles",
        fontsize=14,
        pad=20
    )

    ax.grid(
        axis="y",
        linestyle="--",
        alpha=0.3
    )

    # Zero reference line
    ax.axhline(
        0,
        color="black",
        linewidth=1,
        alpha=0.65
    )

    # Legend
    bullish = patches.Patch(
        color="tab:green",
        label="Bullish"
    )

    bearish = patches.Patch(
        color="tab:red",
        label="Bearish"
    )

    ax.legend(
        handles=[bullish, bearish],
        loc="upper left"
    )

    plt.tight_layout()

    # Safe filename
    safe_week = re.sub(r"[^a-zA-Z0-9_-]", "_", str(week_id))

    filename = (
        f"week_{safe_week}_"
        f"spec_{spec_id}_"
        f"{timeframe}.png"
    )

    output_path = output_dir / filename

    plt.savefig(
        output_path,
        dpi=160,
        bbox_inches="tight"
    )

    plt.close(fig)

    print(f"Saved: {output_path.name}")


def main():

    url = sys.argv[1] if len(sys.argv) > 1 else URL

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("Fetching normalized hourly candles...")

    data = fetch_data(url)

    successful = 0

    for week in data:

        try:
            plot_week(week, OUT_DIR)
            successful += 1

        except Exception as error:
            print(
                f"Error processing week "
                f"{week.get('week_id', 'unknown')}: {error}"
            )

    print("\n========== COMPLETE ==========")
    print(f"Weekly records fetched: {len(data)}")
    print(f"Records processed: {successful}")
    print(f"Output directory: {OUT_DIR}")


if __name__ == "__main__":
    main()
