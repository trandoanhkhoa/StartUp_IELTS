import { useCallback, useEffect, useState } from "react";

export function useClassroomData(load, scope) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController();
    load(controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ scope, version, data });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ scope, version, error: true });
    });
    return () => controller.abort();
  }, [load, scope, version]);

  const current = result?.scope === scope ? result : null;
  return {
    data: current?.data ?? [],
    loading: Boolean(scope) && current?.version !== version,
    error: current?.version === version && current.error,
    reload,
  };
}

export function classStatus(item) {
  if (item.archivedAt) return "archived";
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format(new Date());
  if (item.startDate && item.startDate > today) return "upcoming";
  if (item.endDate && item.endDate < today) return "ended";
  return "active";
}

export function formatClassDate(value) {
  if (!value) return "—";
  return value.split("-").reverse().join("/");
}

export const classStatuses = {
  active: { label: "Đang học", color: "success" },
  upcoming: { label: "Sắp khai giảng", color: "warning" },
  ended: { label: "Đã kết thúc", color: "default" },
  archived: { label: "Đã lưu trữ", color: "default" },
};
