"""Production drift detection module using Kolmogorov-Smirnov (KS) test for confidence and class distribution monitoring."""
import argparse
from typing import Dict, List, Optional, Union
import numpy as np
from scipy.stats import ks_2samp

try:
    import structlog
    logger = structlog.get_logger()
except ImportError:
    import logging
    logger = logging.getLogger("pcb_drift")
    logging.basicConfig(level=logging.INFO)


def detect_confidence_drift(
    baseline: List[float],
    recent: List[float],
    alpha: float = 0.05,
) -> Dict[str, Union[float, bool, str]]:
    """Run two-sample Kolmogorov-Smirnov test to detect dataset/confidence drift."""
    if len(baseline) < 5 or len(recent) < 5:
        return {
            "drift_detected": False,
            "statistic": 0.0,
            "p_value": 1.0,
            "status": "Insufficient samples for drift test",
        }

    statistic, p_value = ks_2samp(baseline, recent)
    drift_detected = bool(p_value < alpha)

    res = {
        "drift_detected": drift_detected,
        "ks_statistic": round(float(statistic), 4),
        "p_value": round(float(p_value), 5),
        "alpha_threshold": alpha,
        "baseline_mean_conf": round(float(np.mean(baseline)), 4),
        "recent_mean_conf": round(float(np.mean(recent)), 4),
        "status": "DRIFT DETECTED - RETRAINING RECOMMENDED" if drift_detected else "STABLE - NO DRIFT",
    }
    logger.info("drift_check_completed: %s", str(res))
    return res


def run_drift_monitor():
    np.random.seed(42)
    # Baseline confidence distribution from training set
    baseline = np.random.beta(a=8, b=1, size=200).tolist()

    # Case A: Stable production stream
    stable_stream = np.random.beta(a=7.8, b=1.1, size=100).tolist()
    res_stable = detect_confidence_drift(baseline, stable_stream)
    print("\n--- TEST 1: STABLE INCOMING INSPECTION STREAM ---")
    for k, v in res_stable.items():
        print(f"  {k}: {v}")

    # Case B: Drifted production stream (e.g. lighting change / camera degradation)
    drifted_stream = np.random.beta(a=4, b=2, size=100).tolist()
    res_drifted = detect_confidence_drift(baseline, drifted_stream)
    print("\n--- TEST 2: DRIFTED PRODUCTION STREAM ---")
    for k, v in res_drifted.items():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run PCB Defect Drift Monitor")
    parser.parse_args()
    run_drift_monitor()
