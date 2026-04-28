"""Tests for the anomaly detector."""
from agents.economia.tools.detect_anomalies import detect_anomaly


def test_returns_normal_when_within_band():
    series = [100, 101, 99, 100, 102, 98, 101]  # latest=101
    result = detect_anomaly(series)

    assert result["is_anomaly"] is False
    assert result["latest"] == 101


def test_returns_anomaly_when_above_threshold():
    series = [100, 101, 99, 100, 102, 98, 200]  # latest spike
    result = detect_anomaly(series, threshold_sigma=1.5)

    assert result["is_anomaly"] is True
    assert result["direction"] == "up"
    assert result["sigma_distance"] > 1.5


def test_returns_anomaly_when_below_threshold():
    series = [100, 101, 99, 100, 102, 98, 30]
    result = detect_anomaly(series)

    assert result["is_anomaly"] is True
    assert result["direction"] == "down"


def test_handles_too_short_series():
    result = detect_anomaly([100, 101])

    assert result["is_anomaly"] is False
    assert result["reason"] == "insufficient_history"
