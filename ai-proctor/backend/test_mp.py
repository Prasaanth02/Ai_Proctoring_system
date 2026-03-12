import sys
import traceback
try:
    import mediapipe
    print(mediapipe.__file__)
    from mediapipe import python
    from mediapipe.python import solutions
except Exception as e:
    with open("err.txt", "w", encoding="utf-8") as f:
        traceback.print_exc(file=f)
