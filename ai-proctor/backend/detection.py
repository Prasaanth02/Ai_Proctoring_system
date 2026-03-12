"""
AI Detection Module — YOLOv8 object detection + MediaPipe FaceMesh gaze detection.
Processes video frames from the candidate's webcam.
"""

import base64
import logging
import numpy as np
import cv2
from typing import List, Dict, Any

logger = logging.getLogger(__name__)

# ── Lazy-loaded singletons ───────────────────────────────────────────
_face_mesh = None
_yolo_model = None


def _get_face_mesh():
    """Lazy-load MediaPipe FaceMesh."""
    global _face_mesh
    if _face_mesh is None:
        try:
            import mediapipe as mp
            from mediapipe import solutions
            _face_mesh = solutions.face_mesh.FaceMesh(
                max_num_faces=1,
                refine_landmarks=True,
                min_detection_confidence=0.5,
                min_tracking_confidence=0.5,
            )
            logger.info("MediaPipe FaceMesh model loaded.")
        except ImportError:
            logger.warning("MediaPipe not supported on this Python version (likely >3.12). Gaze tracking disabled.")
            
            # Create a mock object so the app doesn't crash
            class MockFaceMesh:
                def process(self, image):
                    class MockResults:
                        multi_face_landmarks = None
                    return MockResults()
            
            _face_mesh = MockFaceMesh()
    return _face_mesh


def _get_yolo_model():
    """Lazy-load YOLOv8n model."""
    global _yolo_model
    if _yolo_model is None:
        from ultralytics import YOLO
        _yolo_model = YOLO("yolov8n.pt")  # Auto-downloads ~6MB on first run
        logger.info("YOLOv8n model loaded.")
    return _yolo_model


# ── Gaze Detection ──────────────────────────────────────────────────
# Key landmark indices for eye gaze estimation (MediaPipe FaceMesh 478 landmarks)
# Left iris center: 468, Right iris center: 473
# Left eye corners: 33 (outer), 133 (inner)
# Right eye corners: 362 (outer), 263 (inner)

def _estimate_gaze(landmarks, img_w: int, img_h: int) -> bool:
    """
    Estimate if the person is looking away from the screen.
    Returns True if looking away.
    
    Uses iris position relative to eye corners to determine gaze direction.
    """
    try:
        # Left eye
        left_outer = landmarks[33]
        left_inner = landmarks[133]
        left_iris = landmarks[468]

        # Right eye
        right_outer = landmarks[362]
        right_inner = landmarks[263]
        right_iris = landmarks[473]

        # Calculate horizontal iris position ratio (0 = outer corner, 1 = inner corner)
        def iris_ratio(outer, inner, iris):
            eye_width = abs(inner.x - outer.x)
            if eye_width < 1e-6:
                return 0.5
            return abs(iris.x - outer.x) / eye_width

        left_ratio = iris_ratio(left_outer, left_inner, left_iris)
        right_ratio = iris_ratio(right_outer, right_inner, right_iris)

        avg_ratio = (left_ratio + right_ratio) / 2.0

        # If iris is too far to either side, person is looking away
        # Center is around 0.4–0.6; outside 0.2–0.8 means looking away
        looking_away = avg_ratio < 0.15 or avg_ratio > 0.85

        # Also check vertical gaze (looking up/down)
        left_top = landmarks[159]
        left_bottom = landmarks[145]
        left_iris_v = landmarks[468]

        eye_height = abs(left_top.y - left_bottom.y)
        if eye_height > 1e-6:
            v_ratio = abs(left_iris_v.y - left_top.y) / eye_height
            if v_ratio < 0.15 or v_ratio > 0.85:
                looking_away = True

        return looking_away

    except (IndexError, AttributeError) as e:
        logger.debug(f"Gaze estimation error: {e}")
        return False


def detect_gaze(frame: np.ndarray) -> Dict[str, Any]:
    """
    Run gaze detection on a frame.
    Returns: {"looking_away": bool, "face_detected": bool}
    """
    face_mesh = _get_face_mesh()
    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    results = face_mesh.process(rgb_frame)

    if not results.multi_face_landmarks:
        return {"looking_away": False, "face_detected": False}

    landmarks = results.multi_face_landmarks[0].landmark
    h, w = frame.shape[:2]
    looking_away = _estimate_gaze(landmarks, w, h)

    return {"looking_away": looking_away, "face_detected": True}


# ── Object Detection ────────────────────────────────────────────────
# COCO class IDs: 0 = person, 67 = cell phone

def detect_objects(frame: np.ndarray) -> Dict[str, Any]:
    """
    Run YOLOv8 object detection on a frame.
    Returns: {"phone_detected": bool, "person_count": int, "detections": list}
    """
    model = _get_yolo_model()
    results = model(frame, verbose=False, conf=0.4)

    phone_detected = False
    person_count = 0
    detections = []

    for result in results:
        for box in result.boxes:
            cls_id = int(box.cls[0])
            conf = float(box.conf[0])
            cls_name = model.names[cls_id]

            if cls_id == 67:  # cell phone
                phone_detected = True
                detections.append({"object": "cell_phone", "confidence": round(conf, 2)})
            elif cls_id == 0:  # person
                person_count += 1
                detections.append({"object": "person", "confidence": round(conf, 2)})

    return {
        "phone_detected": phone_detected,
        "person_count": person_count,
        "multiple_people": person_count > 1,
        "detections": detections,
    }


# ── Combined Frame Processing ───────────────────────────────────────

def process_frame(frame_data: str) -> List[Dict[str, Any]]:
    """
    Process a base64-encoded JPEG frame.
    Runs both gaze detection and object detection.
    Returns a list of alert dicts: [{"type": str, "description": str}, ...]
    """
    alerts = []

    try:
        # Decode base64 → numpy array
        if "," in frame_data:
            frame_data = frame_data.split(",", 1)[1]

        img_bytes = base64.b64decode(frame_data)
        np_arr = np.frombuffer(img_bytes, dtype=np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        if frame is None:
            logger.warning("Failed to decode frame")
            return alerts

        # Run gaze detection
        gaze_result = detect_gaze(frame)
        if gaze_result["looking_away"]:
            alerts.append({
                "type": "looking_away",
                "description": "Candidate appears to be looking away from the screen",
            })

        # Run object detection
        obj_result = detect_objects(frame)
        if obj_result["phone_detected"]:
            alerts.append({
                "type": "phone_detected",
                "description": f"Mobile phone detected in frame",
            })
        if obj_result["multiple_people"]:
            alerts.append({
                "type": "multiple_faces",
                "description": f"Multiple people detected in frame ({obj_result['person_count']} people)",
            })

    except Exception as e:
        logger.error(f"Frame processing error: {e}")

    return alerts
