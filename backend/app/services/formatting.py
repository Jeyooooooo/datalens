"""Turn numbers into short, readable text for chart labels and insights."""


def format_number(value: float) -> str:
    """Round sensibly for display: 1,234 / 52.3 / 0.42."""
    if abs(value) >= 100:
        text = f"{value:,.0f}"
    elif abs(value) >= 1:
        text = f"{value:,.1f}"
    else:
        text = f"{value:.2f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def format_pct(value: float) -> str:
    """Format a percentage: one decimal below 10%, none above (0.3%, 21%)."""
    if abs(value) < 10:
        text = f"{value:.1f}".rstrip("0").rstrip(".")
    else:
        text = f"{value:.0f}"
    return f"{text}%"
