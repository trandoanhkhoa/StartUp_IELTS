import { useEffect, useRef, useState } from "react";
import { Button, Popper, Stack } from "@mui/material";

export default function useTextHighlight(name, enabled, onLookup) {
  const [highlightAction, setHighlightAction] = useState(null);
  const highlightButtonRef = useRef(null);
  const highlightRegistry = window.CSS?.highlights;
  const canHighlight = Boolean(highlightRegistry && typeof window.Highlight === "function");

  useEffect(() => {
    if (!canHighlight) return;
    highlightRegistry.set(name, new window.Highlight());
    return () => highlightRegistry.delete(name);
  }, [canHighlight, highlightRegistry, name]);

  useEffect(() => {
    if (!highlightAction) return;

    function dismiss(event) {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "pointerdown" && highlightButtonRef.current?.contains(event.target)) return;
      setHighlightAction(null);
    }

    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, [highlightAction]);

  function showHighlightAction(event) {
    if (!enabled || (!canHighlight && !onLookup)) return;
    if (event.target.closest('input, textarea, button, [role="combobox"]')) return;
    if (event.type === "keyup" && !event.shiftKey && event.key !== "Shift") return;

    const selection = window.getSelection();
    const region = event.currentTarget;
    if (selection?.rangeCount && !selection.isCollapsed && selection.toString().trim()) {
      const range = selection.getRangeAt(0);
      if (region.contains(range.startContainer) && region.contains(range.endContainer)) {
        const selectedRange = range.cloneRange();
        setHighlightAction({
          term: selection.toString().replace(/\s+/g, " ").trim(),
          range: selectedRange,
          rect: Array.from(selectedRange.getClientRects()).find((rect) => rect.width)
            ?? selectedRange.getBoundingClientRect(),
          remove: false,
        });
        return;
      }
    }

    if (!canHighlight || event.type !== "pointerup" || event.button !== 0) return;
    const highlight = highlightRegistry.get(name);
    if (!highlight) return;

    const { clientX, clientY } = event;
    for (const range of Array.from(highlight).reverse()) {
      if (!region.contains(range.startContainer)) continue;
      const rect = Array.from(range.getClientRects()).find((bounds) =>
        bounds.width && clientX >= bounds.left && clientX <= bounds.right &&
        clientY >= bounds.top && clientY <= bounds.bottom,
      );
      if (rect) {
        setHighlightAction({ range, rect, remove: true });
        return;
      }
    }
  }

  function applyHighlightAction() {
    const highlight = highlightRegistry.get(name);
    if (highlightAction.remove) {
      highlight?.delete(highlightAction.range);
    } else {
      highlight?.add(highlightAction.range);
      window.getSelection()?.removeAllRanges();
    }
    setHighlightAction(null);
  }

  const regionHandlers = {
    onPointerUp: showHighlightAction,
    onDoubleClick: showHighlightAction,
    onKeyUp: showHighlightAction,
  };

  const menu = enabled && highlightAction && (
    <Popper
      open
      placement="top"
      anchorEl={{ getBoundingClientRect: () => highlightAction.rect }}
      sx={{ zIndex: (theme) => theme.zIndex.tooltip }}
    >
      <Stack ref={highlightButtonRef} direction="row" spacing={0.5} sx={{ my: 0.5, whiteSpace: "nowrap" }}
        onMouseDown={(event) => event.preventDefault()}>
        {onLookup && (
          <Button size="small" variant="contained" sx={{ textTransform: "none" }}
            onClick={() => {
              const { range, term } = highlightAction;
              onLookup(range, term || range.toString().trim());
              setHighlightAction(null);
              window.getSelection()?.removeAllRanges();
            }}>
            Tra từ vựng
          </Button>
        )}
        {canHighlight && (
          <Button size="small" variant="contained" onClick={applyHighlightAction} sx={{ textTransform: "none" }}>
            {highlightAction.remove ? "Bỏ highlight" : "Highlight"}
          </Button>
        )}
      </Stack>
    </Popper>
  );

  return { canHighlight, regionHandlers, menu, closeMenu: () => setHighlightAction(null) };
}
