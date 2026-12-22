import { Router } from "express";

const router = Router();

function wholeNumber(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

// Public: the Android app asks this on launch to find out whether it should update.
// Configure it with environment variables, no redeploy of the database needed:
//   APP_LATEST_VERSION_CODE  newest released versionCode (offers an optional update)
//   APP_MIN_VERSION_CODE     oldest versionCode still allowed (older ones must update)
//   APP_APK_URL              direct HTTPS link to the signed APK
//   APP_UPDATE_URL           page to open when the APK cannot be downloaded in-app
//   APP_UPDATE_MESSAGE       short text shown in the update dialog
router.get("/version", (_req, res) => {
  const latest = wholeNumber(process.env.APP_LATEST_VERSION_CODE, 1);
  const min = Math.min(wholeNumber(process.env.APP_MIN_VERSION_CODE, 1), latest);

  res.set("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    message: "App version fetched",
    data: {
      min_version_code: min,
      latest_version_code: latest,
      apk_url: process.env.APP_APK_URL || "",
      update_url:
        process.env.APP_UPDATE_URL || process.env.FRONTEND_URL?.split(",")[0]?.trim() || "",
      update_message: process.env.APP_UPDATE_MESSAGE || "",
    },
  });
});

export default router;
