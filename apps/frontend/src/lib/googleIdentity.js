const GIS_SRC = "https://accounts.google.com/gsi/client";

let loadPromise = null;

export function getGoogleClientId() {
  return String(import.meta.env.GOOGLE_CLIENT_ID || "").trim();
}

export function loadGoogleIdentity() {
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google);
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.google), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load Google Identity")),
        {
          once: true,
        }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      loadPromise = null;
      reject(new Error("Failed to load Google Identity"));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}
