"""Industrial camera capture abstraction with physical OpenCV and Mock generators."""
from abc import ABC, abstractmethod
from typing import Optional, Tuple
import cv2
import numpy as np


class Camera(ABC):
    @abstractmethod
    def capture(self) -> Tuple[bool, Optional[np.ndarray]]:
        """Capture a single frame from the camera."""
        pass

    @abstractmethod
    def close(self):
        """Release camera resources."""
        pass


class OpenCVCamera(Camera):
    """Camera driver for USB / RTSP industrial camera streams."""

    def __init__(self, device: int = 0):
        self.capture_device = cv2.VideoCapture(device)

    def capture(self) -> Tuple[bool, Optional[np.ndarray]]:
        if not self.capture_device.isOpened():
            return False, None
        return self.capture_device.read()

    def close(self):
        if self.capture_device and self.capture_device.isOpened():
            self.capture_device.release()


class MockIndustrialCamera(Camera):
    """Simulates an AOI (Automated Optical Inspection) camera stream."""

    def __init__(self, width: int = 640, height: int = 480):
        self.width = width
        self.height = height
        self.frame_count = 0

    def capture(self) -> Tuple[bool, Optional[np.ndarray]]:
        self.frame_count += 1
        # Create a dark green PCB substrate
        frame = np.full((self.height, self.width, 3), (20, 80, 25), dtype=np.uint8)
        
        # Draw gold / copper traces
        cv2.rectangle(frame, (50, 50), (self.width - 50, self.height - 50), (40, 180, 220), 2)
        for y in range(80, self.height - 80, 40):
            cv2.line(frame, (60, y), (self.width - 60, y), (50, 170, 210), 3)

        # Draw mounting holes / solder pads
        for x in range(100, self.width - 100, 80):
            cv2.circle(frame, (x, 150), 12, (200, 200, 200), -1)
            cv2.circle(frame, (x, 300), 12, (200, 200, 200), -1)

        # Timestamp overlay
        cv2.putText(
            frame,
            f"AOI CAM-01 [FRAME {self.frame_count}]",
            (20, 30),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (0, 255, 0),
            1,
        )
        return True, frame

    def close(self):
        pass
