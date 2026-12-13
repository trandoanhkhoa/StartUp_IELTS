import api from "./axiosClient.jsx";

const localImage = /^\/listening\/exercise-images\/[a-f0-9]{64}\.png$/;

export function exerciseImageUrl(value) {
  // VOL Test 3, Section 2 (questions 11–15). The original storage bucket is gone.
  if (value?.split("?")[0] === "https://youpass-space.sgp1.digitaloceanspaces.com/66123fca-4823-4dce-803c-0a0ab74690ac.png") {
    return "/listening/maps/vol-3-section-2.png";
  }
  if (!localImage.test(value ?? "")) return value;

  const apiBase = new URL(api.defaults.baseURL, window.location.origin);
  return new URL(value, apiBase).href;
}
