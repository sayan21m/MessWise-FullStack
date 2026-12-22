import { afterEach, describe, expect, test } from "@jest/globals";

const { default: request } = await import("supertest");
const { default: app } = await import("../src/app.js");

const KEYS = [
  "APP_LATEST_VERSION_CODE",
  "APP_MIN_VERSION_CODE",
  "APP_APK_URL",
  "APP_UPDATE_URL",
  "APP_UPDATE_MESSAGE",
];

describe("App version", () => {
  afterEach(() => {
    for (const key of KEYS) delete process.env[key];
  });

  test("defaults to version 1 with no update configured", async () => {
    const response = await request(app).get("/api/v1/app/version");

    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.body.data).toMatchObject({
      min_version_code: 1,
      latest_version_code: 1,
      apk_url: "",
      update_message: "",
    });
  });

  test("returns the configured versions without needing a login", async () => {
    process.env.APP_LATEST_VERSION_CODE = "5";
    process.env.APP_MIN_VERSION_CODE = "3";
    process.env.APP_APK_URL = "https://example.com/MessWise.apk";
    process.env.APP_UPDATE_MESSAGE = "Bug fixes";

    const response = await request(app).get("/api/v1/app/version");

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      min_version_code: 3,
      latest_version_code: 5,
      apk_url: "https://example.com/MessWise.apk",
      update_message: "Bug fixes",
    });
  });

  test("never asks for a minimum above the latest version", async () => {
    process.env.APP_LATEST_VERSION_CODE = "2";
    process.env.APP_MIN_VERSION_CODE = "9";

    const response = await request(app).get("/api/v1/app/version");

    expect(response.body.data.min_version_code).toBe(2);
  });

  test("ignores values that are not whole numbers", async () => {
    process.env.APP_LATEST_VERSION_CODE = "abc";
    process.env.APP_MIN_VERSION_CODE = "-4";

    const response = await request(app).get("/api/v1/app/version");

    expect(response.body.data.latest_version_code).toBe(1);
    expect(response.body.data.min_version_code).toBe(1);
  });
});
