"""Simple anomaly detection over time-series values.

Compares the latest value against the mean and stddev of the historical window.
"""
import statistics


def detect_anomaly(series: list[float], threshold_sigma: float = 1.5) -> dict:
    """Return whether the LAST value of `series` is anomalous vs the rest.

    `series` is ordered from oldest to newest, OR newest to oldest.
    The "latest" is the LAST element either way for the purpose of this check.
    """
    if len(series) < 4:
        return {"is_anomaly": False, "reason": "insufficient_history", "latest": series[-1] if series else None}

    latest = series[-1]
    history = series[:-1]
    mean = statistics.mean(history)
    stdev = statistics.stdev(history) if len(history) > 1 else 0

    if stdev == 0:
        return {"is_anomaly": False, "latest": latest, "mean": mean, "sigma_distance": 0}

    distance = (latest - mean) / stdev
    is_anomaly = abs(distance) > threshold_sigma
    direction = "up" if distance > 0 else "down"

    return {
        "is_anomaly": is_anomaly,
        "latest": latest,
        "mean": round(mean, 4),
        "stdev": round(stdev, 4),
        "sigma_distance": round(distance, 3),
        "direction": direction if is_anomaly else None,
    }
