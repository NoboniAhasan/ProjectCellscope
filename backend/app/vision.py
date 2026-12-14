"""CPU segmentation and geometry in original image coordinates."""

from io import BytesIO
from math import pi
from time import perf_counter

import cv2
import numpy as np
from fastapi import HTTPException
from PIL import Image, UnidentifiedImageError
from scipy import ndimage
from skimage.segmentation import watershed

from .store import storage_dir

FORMATS = {"PNG": ("image/png", ".png"), "JPEG": ("image/jpeg", ".jpg"), "TIFF": ("image/tiff", ".tiff")}
MAX_BYTES = 20 * 1024 * 1024


def decode_upload(data):
    if not data:
        raise HTTPException(400, "Empty image.")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Image exceeds 20 MB.")
    try:
        with Image.open(BytesIO(data)) as header:
            fmt = header.format
            if fmt not in FORMATS:
                raise HTTPException(415, "Upload a PNG, JPEG or TIFF image.")
            if max(header.size) > 4000 or header.width * header.height > 4_000_000:
                raise HTTPException(
                    413, "Upload at most 4 megapixels, with neither dimension over 4000 pixels."
                )
            if getattr(header, "n_frames", 1) != 1:
                raise HTTPException(422, "Upload a single image plane.")
        image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
        if image is None:
            raise ValueError
        if image.dtype != np.uint8:
            image = cv2.normalize(image, None, 0, 255, cv2.NORM_MINMAX, cv2.CV_8U)
        if image.ndim == 2:
            image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
        elif image.shape[2] == 4:
            image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
        return image, FORMATS[fmt]
    except (UnidentifiedImageError, OSError, ValueError, cv2.error, Image.DecompressionBombError):
        raise HTTPException(422, "The image could not be decoded.") from None


def png(image):
    ok, encoded = cv2.imencode(".png", image)
    if not ok:
        raise RuntimeError("Could not encode image.")
    return encoded.tobytes()


def load_image(file):
    image = cv2.imread(str(storage_dir() / file["preview"]), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(500, "Stored image unavailable.")
    return image


def warning(code, message, suggestion):
    return dict(code=code, severity="warning", message=message, suggestion=suggestion)


def quality(gray):
    # Sample a bounded field at native resolution for local gradient/noise measurements.
    h, w = gray.shape
    center = gray[max(0, (h - 768) // 2) : (h + 768) // 2, max(0, (w - 768) // 2) : (w + 768) // 2]
    spread = float(gray.std())
    sharp = float(cv2.Laplacian(center, cv2.CV_32F).var())
    noise = float(cv2.absdiff(center, cv2.medianBlur(center, 3)).mean())
    clipped = float(np.mean((gray == 0) | (gray == 255)))
    values = [
        ("contrast", spread * 3, f"Intensity SD {spread:.1f}"),
        ("sharpness", sharp, f"Laplacian variance {sharp:.1f}"),
        ("noise", 100 - noise * 4, f"Mean median residual {noise:.1f}"),
        ("exposure", 100 * (1 - clipped), f"{clipped:.0%} at intensity limits"),
    ]
    metrics = [
        dict(key=k, label=k.title(), value=round(np.clip(v, 0, 100)), detail=d) for k, v, d in values
    ]
    warnings = []
    if spread < 18:
        warnings.append(warning("LOW_CONTRAST", "Weak intensity contrast.", "Try the low-contrast preset."))
    if sharp < 12:
        warnings.append(
            warning("EXCESSIVE_BLUR", "Few sharp edges detected.", "Inspect focus and reduce smoothing.")
        )
    if gray.size >= 2_000_000:
        warnings.append(
            warning("VERY_LARGE_IMAGE", "Large image dimensions.", "Processing may take longer.")
        )
    return dict(score=round(sum(m["value"] for m in metrics) / 4), metrics=metrics, warnings=warnings)


def measure(points, source, pixel_area=None, center=None):
    contour = np.asarray(points, dtype=np.float32).reshape(-1, 2)
    moments = cv2.moments(contour)
    area = float(pixel_area if pixel_area is not None else moments["m00"])
    perimeter = cv2.arcLength(contour, True)
    if center is None:
        if not moments["m00"]:
            raise HTTPException(422, "A corrected contour must enclose a nonzero area.")
        center = (moments["m10"] / moments["m00"], moments["m01"] / moments["m00"])
    lo, hi = contour.min(axis=0), contour.max(axis=0)
    return dict(
        area=area,
        perimeter=perimeter,
        circularity=min(1, 4 * pi * area / perimeter**2) if perimeter else 0,
        centroid=dict(x=float(center[0]), y=float(center[1])),
        bbox=dict(x=float(lo[0]), y=float(lo[1]), width=float(hi[0] - lo[0]), height=float(hi[1] - lo[1])),
        contour=contour.tolist(),
        source=source,
    )


def segment(file, p):
    start = last = perf_counter()
    stages = []

    def stage(name, **stats):
        nonlocal last
        finish = perf_counter()
        stages.append(dict(id=name, ms=round((finish - last) * 1000, 2), stats=stats))
        last = finish

    image = load_image(file)
    h, w = image.shape[:2]
    stage("input", width=w, height=h)
    checks = [dict(label="Image dimensions", status="pass", detail=f"{w} × {h} pixels")]
    stage("validation", pixels=w * h)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    report = quality(gray)
    if p.preset == "low_contrast":
        gray = cv2.normalize(gray, None, 0, 255, cv2.NORM_MINMAX)
    stage("grayscale", minimum=int(gray.min()), maximum=int(gray.max()))
    blurred = cv2.GaussianBlur(gray, (0, 0), p.blurSigma) if p.blurSigma else gray
    stage("blur", sigma=p.blurSigma)
    mode = cv2.THRESH_BINARY_INV if p.polarity == "dark_on_bright" else cv2.THRESH_BINARY
    if p.thresholdMethod == "otsu":
        mode |= cv2.THRESH_OTSU
    threshold, mask = cv2.threshold(blurred, p.thresholdValue or 0, 255, mode)
    foreground = float(np.count_nonzero(mask) / mask.size)
    stage("threshold", threshold=threshold, foreground=foreground)
    if p.morphRadius:
        diameter = 2 * p.morphRadius + 1
        mask = cv2.morphologyEx(
            mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (diameter, diameter))
        )
    mask = ndimage.binary_fill_holes(mask)
    stage("morphology", radius=p.morphRadius)
    labels, components = ndimage.label(mask)
    if p.splitTouching and components and not mask.all():
        distance = cv2.distanceTransform(np.pad(mask.astype(np.uint8), 1), cv2.DIST_L2, 5)[1:-1, 1:-1]
        # Wider peak neighborhoods suppress nearby seeds and produce fewer splits.
        radius = 1 + round((100 - p.splitSensitivity) / 10)
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * radius + 1, 2 * radius + 1))
        peaks = mask & (distance == cv2.dilate(distance, kernel))
        # Preserve small isolated objects that fall below the peak neighborhood.
        represented = np.unique(labels[peaks])
        missing = mask & ~np.isin(labels, represented)
        markers, _ = ndimage.label(peaks | missing)
        labels = watershed(-distance, markers, mask=mask)
    regions = int(labels.max())
    stage("watershed", components=components, regions=regions)
    areas = np.bincount(labels.ravel())[1:]
    small, large = int((areas < p.minArea).sum()), int((areas > p.maxArea).sum())
    keep = np.flatnonzero((areas >= p.minArea) & (areas <= p.maxArea))
    stage("filtering", kept=len(keep), rejectedSmall=small, rejectedLarge=large)
    if len(keep) > 20000:
        raise HTTPException(
            422, "More than 20,000 candidate cells. Increase minimum area or crop the image."
        )
    # Compact labels before allocating region slices for a noisy field.
    lookup = np.zeros(regions + 1, np.int32)
    lookup[keep + 1] = np.arange(1, len(keep) + 1)
    labels = lookup[labels]
    slices = ndimage.find_objects(labels)
    result = []
    for object_id, index in enumerate(keep, 1):
        ys, xs = slices[object_id - 1]
        local = (labels[ys, xs] == object_id).astype(np.uint8)
        contours, _ = cv2.findContours(
            local, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE, offset=(xs.start, ys.start)
        )
        contour = max(contours, key=cv2.contourArea).reshape(-1, 2)
        cy, cx = ndimage.center_of_mass(local)
        result.append(
            dict(
                measure(contour, "automated", areas[index], (cx + xs.start, cy + ys.start)),
                id=len(result) + 1,
            )
        )
    stage("measurements", count=len(result))
    summary = dict(
        totalMs=round((perf_counter() - start) * 1000, 2),
        threshold=threshold,
        fgFraction=foreground,
        analysedWidth=w,
        analysedHeight=h,
        scale=1,
        components=components,
        regions=regions,
        kept=len(result),
        rejectedSmall=small,
        rejectedLarge=large,
        stages=stages,
        validation=checks,
    )
    warnings = report["warnings"]
    if small > max(5, len(result)):
        warnings.append(
            warning(
                "TOO_MANY_TINY_OBJECTS",
                "Many small regions were filtered.",
                "Inspect the threshold and minimum area.",
            )
        )
    if foreground > 0.8 or large:
        warnings.append(
            warning(
                "POSSIBLE_INCOMPLETE_SEGMENTATION",
                "Large foreground regions detected.",
                "Inspect polarity and touching candidate cells.",
            )
        )
    if not result:
        warnings.append(no_objects())
    return image, result, summary, warnings, (labels > 0).astype(np.uint8) * 255


def no_objects():
    return warning(
        "NO_OBJECTS", "No candidate cells in this version.", "Inspect the threshold and area filters."
    )


def render(image, items, segmented_mask=None):
    annotated = image.copy()
    mask = np.zeros(image.shape[:2], np.uint8) if segmented_mask is None else segmented_mask
    for item in items:
        contour = np.rint(item["contour"]).astype(np.int32)
        if segmented_mask is None:
            cv2.fillPoly(mask, [contour], 255)
        cv2.polylines(annotated, [contour], True, (32, 40, 240), 1, cv2.LINE_AA)
    return png(annotated), png(mask)
