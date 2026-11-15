import { downscaleImage, squareSource } from './utils/processImage.js';
import './utils/design.js';

// Turn whatever the user typed into a valid JavaScript identifier, in camelCase.
// "My cool paint!" -> "myCoolPaint", "123" -> "paint123", "" -> "yourUniquePaintName".
function toIdentifier(raw) {
  const words = String(raw == null ? "" : raw)
    .trim()
    .split(/[^A-Za-z0-9]+/)
    .filter(function (word) {
      return word.length > 0;
    });

  if (words.length === 0) return "yourUniquePaintName";

  let name = "";
  words.forEach(function (word, index) {
    const first = word.charAt(0);
    const rest = word.slice(1);
    name += index === 0 ? first.toLowerCase() + rest : first.toUpperCase() + rest;
  });

  // An identifier can't start with a digit.
  if (/^[0-9]/.test(name)) name = "paint" + name;

  return name || "yourUniquePaintName";
}

document.addEventListener("DOMContentLoaded", function () {
  const imageUpload = document.getElementById("imageUpload");
  const imageUrlInput = document.getElementById("imageUrl");
  const toggleImageSource = document.getElementById("toggleImageSource");
  const uploadSection = document.getElementById("uploadSection");
  const urlSection = document.getElementById("urlSection");
  const loadImageUrlBtn = document.getElementById("loadImageUrl");
  const progressBar = document.querySelector(".progress");
  const progressBarFill = document.querySelector(".progress-bar");
  const statusMessage = document.getElementById("statusMessage");
  const generatePaintBtn = document.getElementById("generatePaint");
  const outputLabel = document.getElementById("outputLabel");
  const copyButton = document.getElementById("copyButton");
  const downloadButton = document.getElementById("downloadButton");
  const clearButton = document.getElementById("clearButton");
  const actionButtons = document.getElementById("actionButtons");
  const imageComparison = document.getElementById("imageComparison");
  const originalPreview = document.getElementById("originalPreview");
  const resizedPreview = document.getElementById("resizedPreview");

  // New dropdowns for size and algorithm
  const sizeSelector = document.getElementById("sizeSelector");
  const resizeAlgorithm = document.getElementById("resizeAlgorithm");

  // Paint function name + how non-square images are fitted
  const paintNameInput = document.getElementById("paintName");
  const paintNameHelp = document.getElementById("paintNameHelp");
  const fitMode = document.getElementById("fitMode");

  /* ---------------- paint name ---------------- */

  // The identifier the generated file will export.
  function currentPaintName() {
    return toIdentifier(paintNameInput ? paintNameInput.value : "");
  }

  function updatePaintNameHelp() {
    if (!paintNameHelp) return;
    paintNameHelp.textContent = "Exported as ";
    const code = document.createElement("code");
    code.textContent = currentPaintName() + "()";
    paintNameHelp.appendChild(code);
  }

  if (paintNameInput) {
    paintNameInput.addEventListener("input", updatePaintNameHelp);
  }
  updatePaintNameHelp();

  // The image currently loaded, as something usable in img.src (blob:, data: or http(s)).
  let imageSource = null;
  // Tracks whether the loaded image came from a remote URL (needs CORS handling)
  // rather than the current state of the toggle switch, so it stays accurate
  // even if the user flips the toggle after loading an image.
  let isRemoteImage = false;
  // Object URL created for the uploaded file, kept so it can be revoked
  // (otherwise the whole file stays in memory for the life of the page).
  let activeObjectUrl = null;

  /* ---------------- status + progress helpers ---------------- */

  function showStatus(kind, text) {
    // kind: "error" | "success"
    if (!statusMessage) {
      // No status element on the page: still make sure the user sees it.
      alert(text);
      return;
    }
    statusMessage.textContent = text;
    statusMessage.classList.remove("alert-danger", "alert-success");
    statusMessage.classList.add(kind === "success" ? "alert-success" : "alert-danger");
    statusMessage.style.display = "block";
  }

  function clearStatus() {
    if (!statusMessage) return;
    statusMessage.textContent = "";
    statusMessage.style.display = "none";
  }

  function showProgress(text) {
    if (!progressBar || !progressBarFill) return;
    progressBar.style.display = "block";
    progressBarFill.style.width = "100%";
    progressBarFill.textContent = text || "Working…";
    progressBarFill.setAttribute("aria-valuetext", text || "Working");
  }

  function hideProgress() {
    if (!progressBar || !progressBarFill) return;
    progressBar.style.display = "none";
    // Reset so the next run doesn't start out full (and so a leftover
    // "Loading…" label never sticks around after an error).
    progressBarFill.style.width = "0%";
    progressBarFill.textContent = "0%";
    progressBarFill.setAttribute("aria-valuetext", "Idle");
  }

  /* ---------------- object URL bookkeeping ---------------- */

  function revokeActiveObjectUrl() {
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
  }

  /* ---------------- previews ---------------- */

  function showOriginalPreview(src) {
    originalPreview.textContent = "";
    const previewImg = document.createElement("img");
    previewImg.src = src;
    previewImg.className = "img-thumbnail";
    previewImg.style.maxWidth = "200px";
    previewImg.alt = "Preview of the image you loaded";
    previewImg.onerror = function () {
      showStatus("error", "That image couldn't be displayed. Try a different file.");
    };
    originalPreview.appendChild(previewImg);
  }

  function resetLoadedImage() {
    revokeActiveObjectUrl();
    imageSource = null;
    isRemoteImage = false;
    generatePaintBtn.disabled = true;
    outputLabel.textContent = "";
    actionButtons.style.display = "none";
    imageComparison.style.display = "none";
    originalPreview.textContent = "";
    resizedPreview.textContent = "";
    hideProgress();
  }

  // Decode a candidate source before promising anything to the user, so a
  // broken file or a CORS-blocked URL fails loudly instead of silently.
  function loadImageSource(src, remote, onFailure) {
    const probe = new Image();
    if (remote) {
      // Ask the server for CORS headers; without them the load fails here
      // instead of failing much later, tainted, on the canvas.
      probe.crossOrigin = "Anonymous";
    }

    probe.onload = function () {
      if (!probe.naturalWidth || !probe.naturalHeight) {
        hideProgress();
        showStatus("error", "That image appears to be empty or broken. Please try another one.");
        if (typeof onFailure === "function") onFailure();
        return;
      }
      imageSource = src;
      isRemoteImage = remote;
      showOriginalPreview(src);
      generatePaintBtn.disabled = false;
      hideProgress();
      showStatus("success", "Image ready. Pick a size and algorithm, then hit Generate Paint.");
    };

    probe.onerror = function () {
      hideProgress();
      if (typeof onFailure === "function") onFailure();
      showStatus(
        "error",
        remote
          ? "Couldn't load that image. The link may be wrong, or the site hosting it may block other websites from using it (CORS). Download the image and upload it instead."
          : "Couldn't load that file as an image. It may be corrupted or not an image at all."
      );
    };

    probe.src = src;
  }

  /* ---------------- source switching ---------------- */

  // Toggle between file upload and URL input
  toggleImageSource.addEventListener("change", function () {
    if (this.checked) {
      uploadSection.style.display = "none";
      urlSection.style.display = "block";
      imageUpload.value = "";
    } else {
      uploadSection.style.display = "block";
      urlSection.style.display = "none";
      imageUrlInput.value = "";
    }
    // Whatever was loaded under the old mode no longer matches what's shown,
    // so clear it rather than risk generating from a stale image.
    resetLoadedImage();
    clearStatus();
  });

  /* ---------------- file upload ---------------- */

  imageUpload.addEventListener("change", function (event) {
    const file = event.target.files && event.target.files[0];

    if (!file) return; // user opened the picker and cancelled

    clearStatus();
    // Start from a clean slate: old output, previews and progress must go,
    // and any object URL from the previous file must be released.
    resetLoadedImage();

    if (file.type && !file.type.startsWith("image/")) {
      const kind = file.type || "unknown type";
      showStatus("error", "That file isn't an image (" + kind + "). Please pick a PNG, JPG, GIF, WebP or BMP file.");
      imageUpload.value = "";
      return;
    }

    if (file.size === 0) {
      showStatus("error", "That file is empty. Please pick a different image.");
      imageUpload.value = "";
      return;
    }

    showProgress("Loading image…");

    let objectUrl;
    try {
      objectUrl = URL.createObjectURL(file);
    } catch (err) {
      console.error("Couldn't create an object URL for the file:", err);
      hideProgress();
      showStatus("error", "Couldn't open that file. Please try a different image.");
      imageUpload.value = "";
      return;
    }

    activeObjectUrl = objectUrl;

    loadImageSource(objectUrl, false, function () {
      // The image never loaded, so the blob URL is no longer needed.
      revokeActiveObjectUrl();
      imageUpload.value = "";
    });
  });

  /* ---------------- online image ---------------- */

  function loadFromUrlInput() {
    const rawUrl = imageUrlInput.value.trim();

    if (!rawUrl) {
      showStatus("error", "Please enter an image URL first.");
      return;
    }

    let parsed;
    try {
      parsed = new URL(rawUrl, window.location.href);
    } catch (err) {
      showStatus("error", "That doesn't look like a valid URL. It should start with http:// or https://.");
      return;
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      showStatus("error", "Only http:// and https:// image links are supported.");
      return;
    }

    clearStatus();
    resetLoadedImage();
    showProgress("Loading image…");
    loadImageSource(parsed.href, true);
  }

  loadImageUrlBtn.addEventListener("click", loadFromUrlInput);

  // Enter in the URL field should load the image instead of doing nothing.
  imageUrlInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      loadFromUrlInput();
    }
  });

  /* ---------------- generate paint ---------------- */

  generatePaintBtn.addEventListener("click", function () {
    if (!imageSource) return;

    clearStatus();
    generatePaintBtn.disabled = true; // stop double-clicks while working
    showProgress("Generating…");

    const img = new Image();
    if (isRemoteImage) {
      img.crossOrigin = "Anonymous"; // Handle CORS for remote images
    }

    img.onload = function () {
      try {
        // Get target size from dropdown (e.g., 16 or 32)
        const targetSize = parseInt(sizeSelector.value, 10);

        // Non-square images are cropped / padded / stretched into a square
        // first, so the pixels are never squashed out of shape.
        const mode = fitMode ? fitMode.value : "stretch";
        const squareImg = squareSource(img, mode);

        // Use the iterative algorithm to downscale the image
        const downscaledCanvas = downscaleImage(squareImg, targetSize, targetSize, resizeAlgorithm.value);

        // For preview, create a larger version while keeping pixelation
        const scaleFactor = 10; // adjust preview size if needed
        const scaledCanvas = document.createElement("canvas");
        scaledCanvas.width = targetSize * scaleFactor;
        scaledCanvas.height = targetSize * scaleFactor;
        const scaledCtx = scaledCanvas.getContext("2d");
        scaledCtx.imageSmoothingEnabled = false;
        scaledCtx.drawImage(downscaledCanvas, 0, 0, scaledCanvas.width, scaledCanvas.height);

        // Show the resized image preview
        const resizedDataUrl = scaledCanvas.toDataURL();
        resizedPreview.textContent = "";
        const resizedImg = document.createElement("img");
        resizedImg.src = resizedDataUrl;
        resizedImg.className = "img-thumbnail";
        resizedImg.style.maxWidth = "300px";
        resizedImg.alt = "Preview of the image resized to " + targetSize + " by " + targetSize + " pixels";
        resizedPreview.appendChild(resizedImg);
        imageComparison.style.display = "flex";

        // Extract pixel data from the downscaled canvas
        const ctx = downscaledCanvas.getContext("2d");
        const imageData = ctx.getImageData(0, 0, targetSize, targetSize);
        const data = imageData.data;

        let pixelArray = [];
        for (let y = 0; y < targetSize; y++) {
          let row = [];
          for (let x = 0; x < targetSize; x++) {
            let index = (y * targetSize + x) * 4;
            row.push({
              r: (data[index] / 255).toFixed(2),
              g: (data[index + 1] / 255).toFixed(2),
              b: (data[index + 2] / 255).toFixed(2),
              a: (data[index + 3] / 255).toFixed(2),
            });
          }
          pixelArray.push(row);
        }

        // Flip image data for correct orientation
        pixelArray.reverse();
        pixelArray.forEach(row => row.reverse());

        // Format output as a JavaScript array with resolution and return value
        let outputStr = "export function " + currentPaintName() + "() {\n";
        outputStr += "  const resolution = " + targetSize + ";\n";
        outputStr += "  const customImage = [\n";
        pixelArray.forEach(row => {
          let rowStr = row.map(pixel => `{ r: ${pixel.r}, g: ${pixel.g}, b: ${pixel.b}, a: ${pixel.a} }`).join(", ");
          outputStr += "      [" + rowStr + "],\n";
        });
        outputStr += "  ];\n";
        outputStr += "  return {customImage, resolution};\n";
        outputStr += "}\n";

        outputLabel.textContent = outputStr;
        actionButtons.style.display = "block"; // Show copy & clear buttons
        hideProgress();
        generatePaintBtn.disabled = false;
        clearStatus();
      } catch (err) {
        console.error("Failed to generate paint:", err);
        hideProgress();
        generatePaintBtn.disabled = false;
        const blockedByCors = err && (err.name === "SecurityError" || /tainted|cross-origin/i.test(String(err.message || "")));
        showStatus(
          "error",
          blockedByCors
            ? "Couldn't read this image's pixels — the site hosting it blocks cross-origin use (CORS). Download the image and upload it directly instead of using its URL."
            : "Couldn't process this image. Please try another image, or a different size or algorithm."
        );
      }
    };

    img.onerror = function () {
      hideProgress();
      generatePaintBtn.disabled = false;
      showStatus("error", "Couldn't reload the image to generate paint. Please load the image again.");
    };

    img.src = imageSource;
  });

  /* ---------------- copy / clear ---------------- */

  function selectOutputText() {
    if (!window.getSelection || !document.createRange) return false;
    try {
      const range = document.createRange();
      range.selectNodeContents(outputLabel);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      return true;
    } catch (err) {
      return false;
    }
  }

  copyButton.addEventListener("click", function () {
    const text = outputLabel.textContent || "";
    if (!text.trim()) {
      showStatus("error", "Nothing to copy yet — generate a paint first.");
      return;
    }

    const onCopied = function () {
      showStatus("success", "Copied to clipboard.");
    };

    const onCopyFailed = function () {
      // Select the text so the user only has to press Ctrl+C / ⌘+C.
      const selected = selectOutputText();
      showStatus(
        "error",
        selected
          ? "Couldn't copy automatically — the output is selected, press Ctrl+C (⌘+C on Mac) to copy it."
          : "Couldn't copy automatically — please select the output text and copy it manually."
      );
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(onCopied).catch(onCopyFailed);
    } else {
      onCopyFailed();
    }
  });

  // Clear function to reset the app
  clearButton.addEventListener("click", function () {
    imageUpload.value = "";
    imageUrlInput.value = "";
    resetLoadedImage();
    clearStatus();
  });

  /* ---------------- download the generated file ---------------- */

  downloadButton.addEventListener("click", function () {
    const text = outputLabel.textContent || "";
    if (!text.trim()) return; // nothing generated yet: do nothing

    const blob = new Blob([text], { type: "text/javascript" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = currentPaintName() + ".js";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Give the browser a moment to start the download before the URL goes away.
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  });

  /* ---------------- modals ---------------- */

  function showModal(id) {
    const modalEl = document.getElementById(id);
    if (!modalEl) return;

    if (window.bootstrap && window.bootstrap.Modal) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
      return;
    }
    if (window.jQuery && typeof window.jQuery.fn.modal === "function") {
      window.jQuery(modalEl).modal("show");
      return;
    }
    console.error("Bootstrap's modal script didn't load, so the dialog can't open.");
    showStatus("error", "The dialog couldn't open because a script didn't load. Please reload the page.");
  }

  // Open Tutorial Modal
  document.getElementById("openTutorialBtn").addEventListener("click", function () {
    showModal("tutorialModal");
  });

  document.getElementById("content-links-btn").addEventListener("click", function () {
    showModal("linksModal");
  });

  // Release the blob URL when the page goes away.
  window.addEventListener("pagehide", revokeActiveObjectUrl);
});
