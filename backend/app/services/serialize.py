"""Convert pandas/numpy values into plain, JSON-safe Python values."""

import math
from datetime import date, datetime
from typing import Any

import numpy as np
import pandas as pd


def to_json_safe(value: Any) -> Any:
    """Recursively convert a value so it can be sent as JSON.

    - numpy numbers become int/float/bool
    - NaN, inf, None, NaT and pd.NA become None (null in JSON)
    - dates and timestamps become ISO strings
    """
    if isinstance(value, dict):
        return {str(key): to_json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [to_json_safe(item) for item in value]
    if value is None or value is pd.NA or value is pd.NaT:
        return None
    if isinstance(value, np.generic):
        value = value.item()
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value
