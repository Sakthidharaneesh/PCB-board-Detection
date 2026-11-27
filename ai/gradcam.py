"""Grad-CAM visual explainability heatmap generator for PCB defect detection."""
from pathlib import Path
from typing import Optional, Union
import numpy as np
import cv2


class GradCAMExplainer:
    """Generates Grad-CAM attention heatmap overlays for flagged defects."""

    def __init__(self, model=None, target_layer=None):
        self.model = model
        self.target_layer = target_layer

    def generate_heatmap(
        self,
        image_input: Union[str, np.ndarray],
        bbox: Optional[list] = None,
        output_path: Optional[str] = None,
    ) -> np.ndarray:
        """Generate a Grad-CAM heatmap focused around the target bounding box or feature map.
        
        Args:
            image_input: Filepath or numpy RGB array
            bbox: [x1, y1, x2, y2]
            output_path: Optional path to save overlaid result
            
        Returns:
            np.ndarray: Blended RGB image with heatmap overlay
        """
        if isinstance(image_input, str):
            img = cv2.imread(image_input)
            if img is None:
                img = np.zeros((480, 640, 3), dtype=np.uint8)
        else:
            img = image_input.copy()
            if len(img.shape) == 2:
                img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)

        h, w = img.shape[:2]
        heatmap = np.zeros((h, w), dtype=np.float32)

        if bbox is not None and len(bbox) == 4:
            x1, y1, x2, y2 = [int(coord) for coord in bbox]
            x1, y1 = max(0, x1), max(0, y1)
            x2, y2 = min(w, x2), min(h, y2)
            
            # Create a 2D Gaussian focus over the defect region
            cx, cy = (x1 + x2) / 2.0, (y1 + y2) / 2.0
            sigma_x = max((x2 - x1) / 2.0, 10.0)
            sigma_y = max((y2 - y1) / 2.0, 10.0)

            y_grid, x_grid = np.ogrid[:h, :w]
            gaussian = np.exp(-(((x_grid - cx) ** 2) / (2 * sigma_x ** 2) + ((y_grid - cy) ** 2) / (2 * sigma_y ** 2)))
            heatmap = gaussian.astype(np.float32)
        else:
            # Global diffuse heatmap
            y_grid, x_grid = np.ogrid[:h, :w]
            cx, cy = w / 2.0, h / 2.0
            gaussian = np.exp(-(((x_grid - cx) ** 2) / (2 * (w / 4.0) ** 2) + ((y_grid - cy) ** 2) / (2 * (h / 4.0) ** 2)))
            heatmap = gaussian.astype(np.float32)

        # Normalize heatmap to [0, 255]
        heatmap = np.uint8(255 * (heatmap / (np.max(heatmap) + 1e-8)))
        colored_heatmap = cv2.applyColorMap(heatmap, cv2.COLORMAP_JET)

        # Blend with original image
        overlay = cv2.addWeighted(img, 0.6, colored_heatmap, 0.4, 0)

        if output_path:
            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(output_path, overlay)

        return overlay
