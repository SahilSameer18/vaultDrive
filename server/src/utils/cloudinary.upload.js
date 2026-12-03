import cloudinary from "../config/cloudinary.js";
import ApiError from "./ApiError.js";

// Sanitize filename to remove special characters and path traversal sequences
export const sanitizeFilename = (filename) => {
  return filename.replace(/[^a-zA-Z0-9.\-]/g, "-");
};

// Sign the exact Cloudinary upload parameters with SHA-256.
export const generateUploadSignature = (userId, fileId, originalFilename, mimeType, purpose = "file") => {
  const sanitized = sanitizeFilename(originalFilename);
  const timestamp = Math.floor(Date.now() / 1000);

  const isMedia =
    mimeType.startsWith("image/") ||
    mimeType.startsWith("video/") ||
    mimeType.startsWith("audio/") ||
    mimeType === "application/pdf";

  const filenameWithoutExt = sanitized.replace(/\.[^/.]+$/, "");
  const publicId = isMedia ? `${fileId}-${filenameWithoutExt}` : `${fileId}-${sanitized}`;
  const folder = purpose === "avatar" ? `vaultAvatars/${userId}` : `vaultDrive/${userId}`;
  const deliveryType = purpose === "avatar" ? "upload" : "authenticated";

  const paramsToSign = {
    folder,
    public_id: publicId,
    timestamp,
    type: deliveryType,
    overwrite: false,
  };

  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET,
    "sha256"
  );

  return {
    signature,
    timestamp,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    folder,
    publicId,
    deliveryType,
    overwrite: false,
  };
};


// Stream buffer to Cloudinary with scoped path: vaultDrive/<userId>/<fileId>-<sanitizedFilename>
export const uploadToCloudinary = (buffer, mimetype, userId, fileId, originalFilename) => {
  return new Promise((resolve, reject) => {
    const sanitized = sanitizeFilename(originalFilename);
    
    // Check if asset is image, video, audio, or PDF vs raw document/archive (Cloudinary treats PDF as image type)
    const isMedia =
      mimetype.startsWith("image/") ||
      mimetype.startsWith("video/") ||
      mimetype.startsWith("audio/") ||
      mimetype === "application/pdf";

    // Raw files (PDFs, ZIPs, DOCX, TXT) MUST keep extension in public_id so Cloudinary delivery works
    const filenameWithoutExt = sanitized.replace(/\.[^/.]+$/, "");
    const publicId = isMedia ? `${fileId}-${filenameWithoutExt}` : `${fileId}-${sanitized}`;

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `vaultDrive/${userId}`,
        public_id: publicId,
        resource_type: "auto", // auto detects image, video, or raw
      },
      (error, result) => {
        if (error) {
          return reject(new ApiError(500, `Cloudinary upload failed: ${error.message}`));
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType: result.resource_type, // "image" | "video" | "raw"
        });
      }
    );

    uploadStream.end(buffer);
  });
};

// Delete file from Cloudinary using exact publicId and stored resourceType
export const deleteFromCloudinary = async (publicId, resourceType = "image", deliveryType = "upload") => {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      type: deliveryType,
      invalidate: true,
      timeout: 15_000,
    });
    
    // Never retry deletion under a different delivery type.
    if (!["ok", "not found"].includes(result.result)) {
      throw new Error("Storage provider did not confirm deletion");
    }
    return result;
  } catch (error) {
    throw new ApiError(500, `Failed to delete file from Cloudinary: ${error.message}`);
  }
};

// Fetch and verify resource metadata directly from Cloudinary
export const getCloudinaryResource = async (publicId, resourceType = "image", deliveryType = "authenticated") => {
  for (const type of [resourceType, ...["image", "video", "raw"].filter((t) => t !== resourceType)]) {
    try {
      return await cloudinary.api.resource(publicId, { resource_type: type, type: deliveryType });
    } catch (error) {
      if ((error?.error || error).http_code !== 404) {
        throw new ApiError(503, "Unable to verify uploaded asset. Please retry.");
      }
    }
  }
  throw new ApiError(404, "Asset was not found on storage provider");
};

export function storageDeliveryUrl(file) {
  if (file.deliveryType !== "authenticated") {
    // Do not silently route protected delivery around an unfinished legacy migration.
    throw new ApiError(503, "This file needs the storage protection migration before it can be viewed");
  }
  return cloudinary.url(file.publicId, {
    resource_type: file.resourceType,
    type: "authenticated",
    secure: true,
    sign_url: true,
  });
}

