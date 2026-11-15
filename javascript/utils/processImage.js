// Image helpers for the Paint Gen page.

// The real pixel size of whatever we're about to draw. A canvas exposes
// width/height, an <img> (or video) only reliably exposes naturalWidth/
// naturalHeight — its width/height can be a layout size instead.
function sourceSize(src) {
    if (!src) return { width: 0, height: 0 };
    const naturalWidth = src.naturalWidth;
    const naturalHeight = src.naturalHeight;
    if (typeof naturalWidth === "number" && typeof naturalHeight === "number" && naturalWidth > 0 && naturalHeight > 0) {
        return { width: naturalWidth, height: naturalHeight };
    }
    return { width: src.width || 0, height: src.height || 0 };
}

// Iterative downscaling function
// Accepts an <img>, a <canvas> or a <video> as the source.
export function downscaleImage(img, targetWidth, targetHeight, algorithm) {
    const source = sourceSize(img);
    if (!source.width || !source.height) {
        throw new Error("The image has no readable size (width/height is zero).");
    }

    // Create a canvas with the original image dimensions
    let currentCanvas = document.createElement("canvas");
    currentCanvas.width = source.width;
    currentCanvas.height = source.height;
    let currentCtx = currentCanvas.getContext("2d");

    // Set smoothing settings based on chosen algorithm
    if (algorithm === "nearest") {
        currentCtx.imageSmoothingEnabled = false;
    } else {
        currentCtx.imageSmoothingEnabled = true;
        if (algorithm === "bilinear") {
            currentCtx.imageSmoothingQuality = "medium";
        } else if (algorithm === "bicubic") {
            currentCtx.imageSmoothingQuality = "high";
        }
    }
    currentCtx.drawImage(img, 0, 0);

    // Create an offscreen canvas for scaling
    let scalingCanvas = document.createElement("canvas");
    let scalingCtx = scalingCanvas.getContext("2d");

    // Iteratively scale down by 50% until near target dimensions
    while (currentCanvas.width * 0.5 > targetWidth && currentCanvas.height * 0.5 > targetHeight) {
        scalingCanvas.width = Math.floor(currentCanvas.width * 0.5);
        scalingCanvas.height = Math.floor(currentCanvas.height * 0.5);
        scalingCtx.imageSmoothingEnabled = (algorithm !== "nearest");
        if (algorithm !== "nearest") {
            if (algorithm === "bilinear") {
                scalingCtx.imageSmoothingQuality = "medium";
            } else if (algorithm === "bicubic") {
                scalingCtx.imageSmoothingQuality = "high";
            }
        }
        scalingCtx.drawImage(currentCanvas, 0, 0, scalingCanvas.width, scalingCanvas.height);

        // Copy the scaled image back to currentCanvas for the next iteration
        currentCanvas.width = scalingCanvas.width;
        currentCanvas.height = scalingCanvas.height;
        currentCtx = currentCanvas.getContext("2d");
        currentCtx.drawImage(scalingCanvas, 0, 0);
    }

    // Final draw to exact target size
    let finalCanvas = document.createElement("canvas");
    finalCanvas.width = targetWidth;
    finalCanvas.height = targetHeight;
    let finalCtx = finalCanvas.getContext("2d");
    finalCtx.imageSmoothingEnabled = (algorithm !== "nearest");
    if (algorithm !== "nearest") {
        if (algorithm === "bilinear") {
            finalCtx.imageSmoothingQuality = "medium";
        } else if (algorithm === "bicubic") {
            finalCtx.imageSmoothingQuality = "high";
        }
    }
    finalCtx.drawImage(currentCanvas, 0, 0, targetWidth, targetHeight);

    return finalCanvas;
}

// Turn a non-square image into a square source before downscaling, so it is
// never stretched.
//   "stretch" -> the image is returned untouched (old behaviour).
//   "crop"    -> S = min(w, h), the centered square region is copied out.
//   "pad"     -> S = max(w, h), the image sits centered on a transparent canvas.
// An image that is already square is returned untouched in every mode.
export function squareSource(img, mode) {
    const size = sourceSize(img);
    const width = size.width;
    const height = size.height;
    if (!width || !height) {
        throw new Error("The image has no readable size (width/height is zero).");
    }

    if (mode === "stretch" || width === height) {
        return img;
    }

    if (mode === "pad") {
        const side = Math.max(width, height);
        const canvas = document.createElement("canvas");
        canvas.width = side;
        canvas.height = side;
        const ctx = canvas.getContext("2d");
        // Nothing is scaled here, so keep every pixel exact.
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, Math.round((side - width) / 2), Math.round((side - height) / 2), width, height);
        return canvas;
    }

    // "crop" (the default, also used for an unknown mode).
    const side = Math.min(width, height);
    const offsetX = Math.round((width - side) / 2);
    const offsetY = Math.round((height - side) / 2);
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, offsetX, offsetY, side, side, 0, 0, side, side);
    return canvas;
}