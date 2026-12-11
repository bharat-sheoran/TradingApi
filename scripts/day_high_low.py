
import sys
from datetime import datetime
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import requests

# Replace this with the endpoint returning week_id, high, low
URL = "http://localhost:8080/api/v1/market-data/weekly-extreme-days?min_max_down=-2.86&max_max_up=2.54"

PARAMS = {}
HEADERS = {}

OUT_DIR = Path(__file__).resolve().parent / "output/day_high_low"

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]

# Remove duplicate records for the same week
DEDUPLICATE_WEEKS = True


def fetch(url):
    response = requests.get(
        url,
        params=PARAMS,
        headers=HEADERS,
        timeout=30
    )

    response.raise_for_status()

    body = response.json()

    if not body.get("success", True):
        raise RuntimeError(f"API error: {body}")

    df = pd.DataFrame(body["data"])

    required = {"week_id", "high", "low"}

    if not required.issubset(df.columns):
        raise ValueError(
            f"Expected columns {required}, got {set(df.columns)}"
        )

    return df


def main():

    url = sys.argv[1] if len(sys.argv) > 1 else URL

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    df = fetch(url)

    print(f"Raw records: {len(df)}")

    if DEDUPLICATE_WEEKS:
        df = df.drop_duplicates(subset=["week_id"], keep="first")

    print(f"Unique weeks: {len(df)}")

    # Validate weekdays
    for col in ["high", "low"]:
        invalid = df.loc[~df[col].isin(DAYS), col].unique()

        if len(invalid):
            raise ValueError(f"Invalid {col} weekdays: {invalid}")

    # Count highs and lows for each weekday
    high_counts = (
        df["high"]
        .value_counts()
        .reindex(DAYS, fill_value=0)
    )

    low_counts = (
        df["low"]
        .value_counts()
        .reindex(DAYS, fill_value=0)
    )

    summary = pd.DataFrame({
        "day": DAYS,
        "high_count": high_counts.values,
        "low_count": low_counts.values
    })

    # Calculate percentages
    summary["high_pct"] = (
        summary["high_count"] / len(df) * 100
    ).round(2)

    summary["low_pct"] = (
        summary["low_count"] / len(df) * 100
    ).round(2)

    print("\nWEEKLY HIGH / LOW DISTRIBUTION")
    print(summary.to_string(index=False))

    # Save CSV
    summary.to_csv(
        OUT_DIR / f"90%_range_weekday_distribution_{stamp}.csv",
        index=False
    )

    # Bar chart
    x = np.arange(len(DAYS))
    width = 0.35
    
    high_values = high_counts.to_numpy(dtype=np.int64)
    low_values = low_counts.to_numpy(dtype=np.int64)
    
    fig, ax = plt.subplots(figsize=(12, 6))
    
    bars_high = ax.bar(
        x - width / 2,
        high_values,
        width,
        label="Weekly High",
        color="tab:green",
        alpha=0.8
    )
    
    bars_low = ax.bar(
        x + width / 2,
        low_values,
        width,
        label="Weekly Low",
        color="tab:red",
        alpha=0.8
    )
    
    ax.bar_label(bars_high, padding=3)
    ax.bar_label(bars_low, padding=3)
    
    ax.set_xticks(x)
    ax.set_xticklabels(DAYS)
    
    ax.set_xlabel("Day of Week")
    ax.set_ylabel("Number of Occurrences")
    
    ax.set_title(
        f"Weekly High and Low Formation by Weekday "
        f"(n={len(df)} weeks)"
    )
    
    ax.legend()
    ax.grid(axis="y", alpha=0.2)
    
    plt.tight_layout()
    plt.savefig(
        OUT_DIR / f"weekday_high_low_{stamp}.png",
        dpi=150
    )
    
    plt.show()

    print(f"\nResults saved to: {OUT_DIR}")


if __name__ == "__main__":
    main()
