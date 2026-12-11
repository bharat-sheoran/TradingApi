import sys
from datetime import datetime
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import requests

URL = "http://localhost:8080/api/v1/market-data/normalized-highs-lows"
# add params / headers here if the endpoint needs them (symbol, timeframe, token...)
PARAMS = {}
HEADERS = {}

# "output" folder sits next to this script
OUT_DIR = Path(__file__).resolve().parent / "output/bell_curve"

QS = [0.10, 0.25, 0.75, 0.90]
Z = {0.10: -1.2816, 0.25: -0.6745, 0.75: 0.6745, 0.90: 1.2816}
COLORS = {"maxUp": "tab:green", "maxDown": "tab:red"}


def fetch(url):
    r = requests.get(url, params=PARAMS, headers=HEADERS, timeout=30)
    r.raise_for_status()
    body = r.json()
    if not body.get("success", True):
        raise RuntimeError(f"API returned success=false: {body}")
    return pd.DataFrame(body["data"]).astype(float)


def normal_pdf(x, mu, sd):
    return np.exp(-0.5 * ((x - mu) / sd) ** 2) / (sd * np.sqrt(2 * np.pi))


def main():
    url = sys.argv[1] if len(sys.argv) > 1 else URL
    dedupe = "--dedupe" in sys.argv

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")

    df = fetch(url)
    df.to_csv(OUT_DIR / f"raw_data_{stamp}.csv", index=False)
    if dedupe:
        df = df.iloc[::2].reset_index(drop=True)  # rows come in near-identical pairs
    print(f"samples: {len(df)}")

    # empirical percentiles vs what a perfect bell curve would give
    rows = []
    for col in ["maxUp", "maxDown"]:
        mu, sd = df[col].mean(), df[col].std()
        for q in QS:
            rows.append({
                "series": col,
                "pct": f"p{int(q * 100)}",
                "empirical": df[col].quantile(q),
                "normal_fit": mu + Z[q] * sd,
            })
    table = pd.DataFrame(rows).round(2)
    print(table.pivot(index="series", columns="pct",
                      values=["empirical", "normal_fit"]).to_string())
    stats = pd.DataFrame({"mean": df.mean(), "std": df.std(), "median": df.median()}).round(2)
    print("\nmean / std / median:")
    print(stats)

    table.to_csv(OUT_DIR / f"percentiles_{stamp}.csv", index=False)
    stats.to_csv(OUT_DIR / f"summary_stats_{stamp}.csv")

    
    # Combine downward and upward normalized moves
    moves = pd.concat(
        [df["maxDown"], df["maxUp"]],
        ignore_index=True
    ).dropna().to_numpy()

    # Coverage intervals: central 50% to 90%
    COVERAGE = [0.50, 0.60, 0.70, 0.80, 0.90]

    intervals = []

    for coverage in COVERAGE:
        tail = (1 - coverage) / 2

        lower = np.quantile(moves, tail)
        upper = np.quantile(moves, 1 - tail)

        intervals.append({
            "coverage": f"{int(coverage * 100)}%",
            "lower": lower,
            "upper": upper,
            "width": upper - lower
        })

    interval_df = pd.DataFrame(intervals).round(3)

    print("\nPRICE MOVEMENT COVERAGE RANGES (ATR):")
    print(interval_df.to_string(index=False))

    # Combined distribution
    mu = moves.mean()
    sd = moves.std()

    fig, ax = plt.subplots(figsize=(13, 7))

    x = np.linspace(-10, 10, 1000)

    # Histogram
    bins = np.arange(-10, 10.25, 0.25).tolist()

    ax.hist(
        moves,
        bins=bins,
        density=True,
        alpha=0.25,
        color="steelblue",
        label="Observed price movements"
    )

    # Normal distribution fit
    ax.plot(
        x,
        normal_pdf(x, mu, sd),
        color="black",
        linewidth=2,
        label=f"Normal fit (mean={mu:.2f}, SD={sd:.2f})"
    )

    # Zero reference
    ax.axvline(0, color="black", linewidth=1.2)

    # Coverage bands
    for row in intervals:
        coverage = int(row["coverage"].replace("%", ""))

        lower = row["lower"]
        upper = row["upper"]

        ax.axvspan(
            lower,
            upper,
            alpha=0.06,
            label=f"{coverage}% coverage ({lower:.2f}, {upper:.2f})"
        )

        ax.axvline(
            lower,
            linestyle="--",
            linewidth=1,
            alpha=0.7
        )

        ax.axvline(
            upper,
            linestyle="--",
            linewidth=1,
            alpha=0.7
        )

    ax.set_xlim(-10, 10)
    ax.set_xlabel("Normalized price movement (ATR)")
    ax.set_ylabel("Density")

    ax.set_title(
        "Combined Price Movement Distribution "
        "with 50%-90% Coverage Intervals"
    )

    ax.legend(loc="upper right")
    ax.grid(alpha=0.2)

    plt.tight_layout()

    plt.savefig(
        OUT_DIR / f"combined_distribution_{stamp}.png",
        dpi=150
    )
    print(f"\nSaved results to: {OUT_DIR}")
    plt.show()


if __name__ == "__main__":
    main()