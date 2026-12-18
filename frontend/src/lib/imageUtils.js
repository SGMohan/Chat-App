// Client-side image compression before base64 upload & Cloudinary delivery optimization

const DEFAULT_MAX_DIMENSION = 1200;
const AVATAR_MAX_DIMENSION = 512;
const COMPRESS_THRESHOLD_BYTES = 100 * 1024; // Skip re-encoding tiny images (< 100KB)

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image file"));
    img.src = src;
  });
}

export async function compressImageToDataUrl(
  file,
  { maxDimension = DEFAULT_MAX_DIMENSION, quality = 0.82 } = {}
) {
  const originalDataUrl = await readFileAsDataUrl(file);

  if (file.size <= COMPRESS_THRESHOLD_BYTES || file.type === "image/gif") {
    return originalDataUrl;
  }

  try {
    const img = await loadImage(originalDataUrl);
    let { width, height } = img;

    if (width <= maxDimension && height <= maxDimension && file.size <= 300 * 1024) {
      return originalDataUrl;
    }

    if (width > height) {
      if (width > maxDimension) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      }
    } else if (height > maxDimension) {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return originalDataUrl;

    ctx.drawImage(img, 0, 0, width, height);

    // Prefer WebP when supported for significantly smaller payloads; fall back to JPEG
    let compressed = canvas.toDataURL("image/webp", quality);
    if (!compressed.startsWith("data:image/webp")) {
      compressed = canvas.toDataURL("image/jpeg", quality);
    }

    return compressed.length < originalDataUrl.length ? compressed : originalDataUrl;
  } catch {
    return originalDataUrl;
  }
}

export function compressAvatarToDataUrl(file) {
  return compressImageToDataUrl(file, {
    maxDimension: AVATAR_MAX_DIMENSION,
    quality: 0.84,
  });
}

// Automatically insert Cloudinary transformations (f_auto,q_auto) when serving Cloudinary URLs
export function optimizeImageUrl(url, width) {
  if (!url || typeof url !== "string") return url;
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  if (url.includes("f_auto") && url.includes("q_auto")) return url;

  const transform = width ? `f_auto,q_auto,w_${width},c_limit/` : "f_auto,q_auto/";
  return url.replace("/upload/", `/upload/${transform}`);
}
