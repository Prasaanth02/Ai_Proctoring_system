import traceback
import sys

print("Loading models...")
try:
    from detection import _get_face_mesh, _get_yolo_model
    _get_face_mesh()
    print("FaceMesh loaded.")
    _get_yolo_model()
    print("YOLO loaded.")
except Exception as e:
    print(f"FAILED: {e}")
    traceback.print_exc(file=sys.stdout)
