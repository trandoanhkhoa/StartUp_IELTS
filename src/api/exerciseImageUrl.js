import api from "./axiosClient.jsx";

const localImage = /^\/listening\/exercise-images\/[a-f0-9]{64}\.png$/;

export function exerciseImageUrl(value) {
  if (!localImage.test(value ?? "")) return value;

  const apiBase = new URL(api.defaults.baseURL, window.location.origin);
  return new URL(value, apiBase).href;
}
