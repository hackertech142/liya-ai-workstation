import os
import sys
import urllib.request
import cv2
import numpy as np
import onnxruntime as ort
from insightface.utils import face_align

GFPGAN_URLS = [
    "https://huggingface.co/facefusion/models-3.0.0/resolve/main/gfpgan_1.4.onnx",
    "https://huggingface.co/hacksider/deep-live-cam/resolve/main/GFPGANv1.4.onnx"
]


def _progress_bar(block_num, block_size, total_size):
    read_so_far = block_num * block_size
    if total_size > 0:
        percent = min(100, (read_so_far * 100) // total_size)
        sys.stdout.write(f"\rDownloading GFPGAN model: {percent}% ({read_so_far // (1024 * 1024)}MB / {total_size // (1024 * 1024)}MB)")
        sys.stdout.flush()


class GFPGANEnhancer:
    """CPU-friendly GFPGAN v1.4 ONNX face enhancer for swapped photos and GIFs."""

    def __init__(self, models_dir, blend=0.85):
        self.blend = blend
        os.makedirs(models_dir, exist_ok=True)
        model_path = os.path.join(models_dir, "gfpgan_1.4.onnx")

        if not os.path.exists(model_path):
            downloaded = False
            for url in GFPGAN_URLS:
                print(f"[INFO] GFPGAN model not found locally. Downloading from {url}...", flush=True)
                try:
                    urllib.request.urlretrieve(url, model_path, _progress_bar)
                    print("\n[INFO] GFPGAN model downloaded successfully!", flush=True)
                    downloaded = True
                    break
                except Exception as e:
                    print(f"\n[WARNING] Failed to download GFPGAN from {url}: {e}", file=sys.stderr, flush=True)
            if not downloaded:
                raise RuntimeError("Failed to download GFPGAN v1.4 ONNX model from all sources.")

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
        self.session = ort.InferenceSession(model_path, sess_options=opts, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name

        # Precompute smooth feathered mask for seamless 512x512 paste-back
        mask = np.zeros((512, 512), dtype=np.float32)
        cv2.rectangle(mask, (36, 36), (476, 476), 1.0, -1)
        mask = cv2.GaussianBlur(mask, (51, 51), 0)
        self.mask_3c = np.repeat(mask[:, :, np.newaxis], 3, axis=2)

    def enhance_face(self, image_bgr, target_face):
        """Enhance a single swapped face region in-place and blend back smoothly."""
        if target_face is None or getattr(target_face, "kps", None) is None:
            return image_bgr

        try:
            cropped_bgr, affine_matrix = face_align.norm_crop2(image_bgr, target_face.kps, image_size=512)
            rgb = cv2.cvtColor(cropped_bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
            blob = ((rgb / 255.0) - 0.5) / 0.5
            blob = np.transpose(blob, (2, 0, 1))[np.newaxis, ...]

            output = self.session.run(None, {self.input_name: blob})[0][0]
            output = np.transpose(output, (1, 2, 0))
            output = np.clip((output + 1.0) * 0.5, 0.0, 1.0) * 255.0
            enhanced_bgr = cv2.cvtColor(output.astype(np.uint8), cv2.COLOR_RGB2BGR)

            # Blend enhanced face with original swapped crop to keep natural texture
            blended_crop = cv2.addWeighted(enhanced_bgr, self.blend, cropped_bgr, 1.0 - self.blend, 0)

            h, w = image_bgr.shape[:2]
            inv_face = cv2.warpAffine(
                blended_crop, affine_matrix, (w, h),
                flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR,
                borderMode=cv2.BORDER_REPLICATE
            )
            inv_mask = cv2.warpAffine(
                self.mask_3c, affine_matrix, (w, h),
                flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR
            )
            inv_mask = np.clip(inv_mask, 0.0, 1.0)

            result = (inv_face.astype(np.float32) * inv_mask + image_bgr.astype(np.float32) * (1.0 - inv_mask))
            return np.clip(result, 0, 255).astype(np.uint8)
        except Exception as e:
            print(f"[WARNING] GFPGAN enhance skipped for face: {e}", file=sys.stderr, flush=True)
            return image_bgr
