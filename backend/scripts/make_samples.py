"""Generate the synthetic sample datasets in app/sample_data/.

Run from the backend folder:  python scripts/make_samples.py

Every dataset is made up, built with a fixed random seed so the files are the same
each time. Each one contains realistic patterns for DataLens to find (trends,
correlations, skew, outliers) and a few deliberate data-quality problems
(missing values, duplicates, inconsistent text) for the cleaning suggestions.
"""

from pathlib import Path

import numpy as np
import pandas as pd

OUT_DIR = Path(__file__).resolve().parent.parent / "app" / "sample_data"


def add_duplicates(df: pd.DataFrame, rng: np.random.Generator, count: int) -> pd.DataFrame:
    """Copy a few random rows to the end, as exact duplicates."""
    copies = df.sample(count, random_state=int(rng.integers(1_000_000)))
    return pd.concat([df, copies], ignore_index=True)


def make_sales(rng: np.random.Generator) -> pd.DataFrame:
    """An online store's orders for 2024: weekend peaks and growth over the year."""
    products = {
        "Electronics": {"Headphones": 59.0, "Phone Case": 15.0, "Charger": 22.0, "Smartwatch": 149.0},
        "Clothing": {"T-Shirt": 12.0, "Jeans": 35.0, "Jacket": 68.0, "Sneakers": 54.0},
        "Home": {"Mug": 9.0, "Lamp": 29.0, "Bedsheet": 25.0, "Plant Pot": 14.0},
        "Books": {"Novel": 11.0, "Cookbook": 19.0, "Planner": 8.0, "Comics": 7.0},
    }
    categories = list(products)
    rows = []
    days = pd.date_range("2024-01-01", "2024-12-31", freq="D")
    for i, day in enumerate(days):
        growth = 1 + 0.5 * i / len(days)  # about 50% more orders by December
        weekend = day.day_of_week >= 5
        for _ in range(rng.poisson((3.6 if weekend else 2.3) * growth)):
            category = rng.choice(categories, p=[0.2, 0.35, 0.25, 0.2])
            product = rng.choice(list(products[category]))
            price = round(products[category][product] * rng.normal(1, 0.04), 2)
            # Weekend baskets are bigger, and baskets grow over the year.
            basket = (1.6 if category == "Books" else 0.8) * (1.6 if weekend else 1.0) * growth
            units = int(1 + rng.poisson(basket))
            discount = int(rng.choice([0, 5, 10, 15, 20], p=[0.5, 0.2, 0.15, 0.1, 0.05]))
            rating = int(rng.choice([1, 2, 3, 4, 5], p=[0.04, 0.06, 0.15, 0.35, 0.4]))
            rows.append({
                "Order_Date": day.date().isoformat(),
                "Region": rng.choice(["North", "South", "East", "West"], p=[0.3, 0.25, 0.25, 0.2]),
                "Category": category,
                "Product": product,
                "Units": units,
                "Unit_Price": price,
                "Discount_Pct": discount,
                "Revenue": round(units * price * (1 - discount / 100), 2),
                "Customer_Rating": rating,
                "Returned": "yes" if rng.random() < 0.06 else "no",
            })
    df = pd.DataFrame(rows)

    # A few bulk orders: real, but far outside the usual range.
    bulk = rng.choice(len(df), 3, replace=False)
    df.loc[bulk, "Units"] = rng.integers(20, 35, 3)
    df.loc[bulk, "Revenue"] = (df.loc[bulk, "Units"] * df.loc[bulk, "Unit_Price"]).round(2)
    # Data-quality problems: missing ratings and inconsistently typed regions.
    df.loc[rng.random(len(df)) < 0.08, "Customer_Rating"] = np.nan
    messy = rng.choice(len(df), 25, replace=False)
    df.loc[messy, "Region"] = df.loc[messy, "Region"].str.lower() + " "

    df.insert(0, "Order_ID", [f"ORD-{10001 + n}" for n in range(len(df))])
    return add_duplicates(df, rng, 4)


def make_weather(rng: np.random.Generator) -> pd.DataFrame:
    """Two years of daily weather in a tropical city: a hot dry season and a wet season."""
    days = pd.date_range("2023-01-01", "2024-12-31", freq="D")
    day_of_year = days.day_of_year.to_numpy()
    wet = np.isin(days.month, [6, 7, 8, 9, 10])
    n = len(days)

    temp_max = 31.5 + 2.2 * np.sin(2 * np.pi * (day_of_year - 30) / 365) - 1.2 * wet + rng.normal(0, 1.0, n)
    temp_min = temp_max - 7.5 + rng.normal(0, 0.8, n)
    humidity = np.clip(68 + 14 * wet + rng.normal(0, 6, n), 35, 100)
    rains = rng.random(n) < np.where(wet, 0.65, 0.15)
    rainfall = np.where(rains, rng.gamma(0.8, np.where(wet, 16, 4)), 0.0)
    wind = 9 + rng.gamma(2, 3, n)

    # A handful of typhoon days: extreme rain and wind.
    storms = rng.choice(np.flatnonzero(wet), 6, replace=False)
    rainfall[storms] = rng.uniform(150, 320, 6)
    wind[storms] = rng.uniform(70, 130, 6)

    condition = np.select(
        [rainfall > 50, rainfall > 2, humidity > 80],
        ["Stormy", "Rainy", "Cloudy"],
        default="Sunny",
    )
    df = pd.DataFrame({
        "Date": days.date.astype(str),
        "Temp_Max_C": temp_max.round(1),
        "Temp_Min_C": temp_min.round(1),
        "Humidity_Pct": humidity.round(0),
        "Rainfall_mm": rainfall.round(1),
        "Wind_kmh": wind.round(1),
        "Condition": condition,
    })
    # A sensor outage: humidity missing for a stretch of days, plus a few random gaps.
    df.loc[300:311, "Humidity_Pct"] = np.nan
    df.loc[rng.random(n) < 0.02, "Wind_kmh"] = np.nan
    return df


def make_students(rng: np.random.Generator) -> pd.DataFrame:
    """A class's study habits and exam scores. No dates, so no Trends tab."""
    n = 600
    program = rng.choice(["BSCS", "BSIT", "BSIS", "BSEMC"], n, p=[0.3, 0.35, 0.2, 0.15])
    part_time = rng.random(n) < 0.25
    study = np.clip(rng.gamma(4, 3, n) * np.where(part_time, 0.7, 1.0), 0, None)
    attendance = np.clip(100 * rng.beta(9, 1.6, n), 40, 100)
    sleep = np.clip(rng.normal(6.6, 1.0, n), 3.5, 10)
    midterm = np.clip(48 + 1.5 * study + 0.3 * (attendance - 80) + rng.normal(0, 8, n), 0, 100)
    final = np.clip(0.7 * midterm + 0.8 * study + 0.15 * (attendance - 80) + 12 + rng.normal(0, 6, n), 0, 100)

    df = pd.DataFrame({
        "Student_ID": [f"S2024-{k:04d}" for k in range(1, n + 1)],
        "Program": program,
        "Year_Level": rng.choice([1, 2, 3, 4], n, p=[0.3, 0.27, 0.23, 0.2]),
        "Study_Hours_Week": study.round(1),
        "Attendance_Pct": attendance.round(0),
        "Sleep_Hours": sleep.round(1),
        "Part_Time_Job": np.where(part_time, "yes", "no"),
        "Midterm_Score": midterm.round(0),
        "Final_Score": final.round(0),
    })
    # A few students who reported unrealistic study hours (likely typos).
    typos = rng.choice(n, 4, replace=False)
    df.loc[typos, "Study_Hours_Week"] = rng.uniform(70, 95, 4).round(1)
    # Data-quality problems: missing sleep answers and an inconsistently typed program.
    df.loc[rng.random(n) < 0.06, "Sleep_Hours"] = np.nan
    messy = rng.choice(n, 12, replace=False)
    df.loc[messy, "Program"] = df.loc[messy, "Program"].str.lower()
    return add_duplicates(df, rng, 3)


def main() -> None:
    """Write every sample dataset to app/sample_data/."""
    rng = np.random.default_rng(42)
    for name, make in [("sales", make_sales), ("weather", make_weather), ("students", make_students)]:
        df = make(rng)
        path = OUT_DIR / f"{name}_sample.csv"
        df.to_csv(path, index=False)
        print(f"{path.name}: {len(df)} rows, {df.shape[1]} columns, {path.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
