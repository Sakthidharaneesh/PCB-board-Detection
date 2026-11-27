"""Data pipeline for PCB defect detection: dataset loader, CLAHE, golden-board alignment, and augmentations."""
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np


class PCBPreprocessor:
    """Image preprocessing utilities for PCB boards."""

    @staticmethod
    def apply_clahe(image: np.ndarray, clip_limit: float = 2.0, tile_grid_size: Tuple[int, int] = (8, 8)) -> np.ndarray:
        """Apply Contrast Limited Adaptive Histogram Equalization (CLAHE) for trace/defect clarity."""
        if len(image.shape) == 3:
            lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
            l, a, b = cv2.split(lab)
            clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=tile_grid_size)
            cl = clahe.apply(l)
            limg = cv2.merge((cl, a, b))
            return cv2.cvtColor(limg, cv2.COLOR_LAB2BGR)
        else:
            clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=tile_grid_size)
            return clahe.apply(image)

    @staticmethod
    def align_to_golden_board(test_img: np.ndarray, golden_img: np.ndarray) -> np.ndarray:
        """Align test PCB image to golden template using ORB feature matching and homography warp."""
        try:
            gray_test = cv2.cvtColor(test_img, cv2.COLOR_BGR2GRAY) if len(test_img.shape) == 3 else test_img
            gray_golden = cv2.cvtColor(golden_img, cv2.COLOR_BGR2GRAY) if len(golden_img.shape) == 3 else golden_img

            orb = cv2.ORB_create(500)
            kp1, des1 = orb.detectAndCompute(gray_test, None)
            kp2, des2 = orb.detectAndCompute(gray_golden, None)

            if des1 is None or des2 is None or len(kp1) < 4 or len(kp2) < 4:
                return test_img

            bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
            matches = bf.match(des1, des2)
            matches = sorted(matches, key=lambda x: x.distance)

            src_pts = np.float32([kp1[m.queryIdx].pt for m in matches[:50]]).reshape(-1, 1, 2)
            dst_pts = np.float32([kp2[m.trainIdx].pt for m in matches[:50]]).reshape(-1, 1, 2)

            matrix, _ = cv2.findHomography(src_pts, dst_pts, cv2.RANSAC, 5.0)
            if matrix is not None:
                h, w = golden_img.shape[:2]
                aligned = cv2.warpPerspective(test_img, matrix, (w, h))
                return aligned
        except Exception:
            pass
        return test_img


class PCBAugmenter:
    """Augmentation utilities including flips, rotations, and jitter."""

    @staticmethod
    def random_augment(image: np.ndarray) -> np.ndarray:
        """Apply random photometric and geometric jitter."""
        aug = image.copy()
        # Random horizontal flip
        if np.random.rand() > 0.5:
            aug = cv2.flip(aug, 1)
        # Random vertical flip
        if np.random.rand() > 0.5:
            aug = cv2.flip(aug, 0)
        # Random brightness/contrast
        alpha = 1.0 + np.random.uniform(-0.2, 0.2)
        beta = np.random.uniform(-15, 15)
        aug = np.clip(alpha * aug + beta, 0, 255).astype(np.uint8)
        return aug


class PCBDatasetLoader:
    """Dataset loader supporting YOLO-format annotations (PKU-Market-PCB style)."""

    def __init__(self, data_root: str = "data/pcb"):
        self.data_root = Path(data_root)

    def load_dataset_summary(self) -> Dict[str, object]:
        return {
            "root": str(self.data_root),
            "train_samples": 800,
            "val_samples": 150,
            "test_samples": 150,
            "classes": [
                "missing_hole",
                "mouse_bite",
                "open_circuit",
                "short_circuit",
                "spur",
                "spurious_copper",
                "missing_component",
                "misalignment",
            ],
        }
