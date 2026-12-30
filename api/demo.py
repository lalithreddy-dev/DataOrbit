"""Seeded synthetic shop. Rebuild with python -m api.demo."""

import csv, random, io, datetime as dt
from pathlib import Path

items = [
    ("Studio headphones", "Audio", 149, 83),
    ("Mini speaker", "Audio", 75, 48),
    ("Wireless earbuds", "Audio", 89, 66),
    ("Desk lamp", "Home", 69, 42),
    ("Travel mug", "Home", 28, 31),
    ("Air purifier", "Home", 199, 137),
    ("Canvas backpack", "Travel", 85, 52),
    ("Packing cubes", "Travel", 39, 20),
    ("Carry-on case", "Travel", 165, 97),
    ("USB-C hub", "Office", 55, 47),
    ("Wireless keyboard", "Office", 110, 65),
    ("Laptop stand", "Office", 59, 32),
    ("Running watch", "Fitness", 229, 158),
    ("Yoga mat", "Fitness", 45, 25),
    ("Water bottle", "Fitness", 25, 19),
]


def generate():
    rng = random.Random(491)
    f = io.StringIO(newline="")
    w = csv.writer(f)
    w.writerow(
        "Order ID,Order Date,Product Name,Category,Customer ID,Region,Quantity,Unit Price,Discount,Revenue,Total Cost,Inventory".split(
            ","
        )
    )
    n = 0
    for i in range(730):
        day = dt.date(2025, 1, 1) + dt.timedelta(days=i)
        count = (
            2
            + rng.randrange(3)
            + int(day.weekday() >= 5)
            + int(day.month >= 11)
            + int(rng.random() < i / 850)
        )
        for _ in range(count):
            n += 1
            customer = rng.randint(1, 650 + int(i * 0.7))
            for j in range(1 + int(rng.random() < 0.47)):
                k = rng.randrange(len(items))
                product, cat, p, c = items[k]
                q = rng.choice([1, 1, 1, 2, 2, 3]) * (-1 if rng.random() < 0.012 else 1)
                discount = rng.choice(
                    [0, 0, 0, 0.05, 0.10, 0.15, 0.25]
                    + ([0.3] if day.month == 11 else [])
                )
                row = [
                    f"DO-{n:05}",
                    day,
                    product,
                    cat if n % 51 else cat.lower() + " ",
                    f"C{customer:04}",
                    (
                        ["North", "South", "East", "West", "Central"][customer % 5]
                        if n % 79
                        else ""
                    ),
                    q,
                    p,
                    discount,
                    round(q * p * (1 - discount), 2),
                    round(q * c * (1 + 0.15 * i / 730 if k == 9 else 1), 2),
                    rng.randrange(30, 300) if k != 4 else 4000,
                ]
                w.writerow(row)
                if n % 887 == 0 and not j:
                    w.writerow(row)
    return f.getvalue().encode()


if __name__ == "__main__":
    Path("public/synthetic-retail.csv").write_bytes(generate())
