import { useCallback, useMemo, useSyncExternalStore } from "react";

export const goalSkills = ["Reading", "Listening", "Writing", "Speaking"];
export const bandOptions = Array.from({ length: 19 }, (_, index) => (index / 2).toFixed(1));

const planChanged = "startup-ielts:dashboard-plan-changed";
const planKey = (account) => `startup-ielts:dashboard-plan:${account}`;

export function writeGoalPlan(account, plan) {
  const key = planKey(account);
  localStorage.setItem(key, JSON.stringify(plan));
  window.dispatchEvent(new CustomEvent(planChanged, { detail: key }));
}

export function useGoalPlan(account) {
  const key = account ? planKey(account) : null;
  const subscribe = useCallback((notify) => {
    if (!key) return () => {};
    const onLocalChange = (event) => {
      if (event.detail === key) notify();
    };
    const onStorageChange = (event) => {
      if (event.storageArea === localStorage && (event.key === key || event.key === null)) notify();
    };
    window.addEventListener(planChanged, onLocalChange);
    window.addEventListener("storage", onStorageChange);
    return () => {
      window.removeEventListener(planChanged, onLocalChange);
      window.removeEventListener("storage", onStorageChange);
    };
  }, [key]);
  const getSnapshot = useCallback(() => {
    try {
      return key ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }, [key]);
  const stored = useSyncExternalStore(subscribe, getSnapshot);
  return useMemo(() => {
    try {
      return JSON.parse(stored) ?? {};
    } catch {
      return {};
    }
  }, [stored]);
}

export function overallGoal(plan) {
  const bands = goalSkills.map((skill) => plan[skill]);
  if (!bands.every((band) => bandOptions.includes(band))) return "";
  const average = bands.reduce((sum, band) => sum + Number(band), 0) / bands.length;
  return (Math.round(average * 2) / 2).toFixed(1);
}
