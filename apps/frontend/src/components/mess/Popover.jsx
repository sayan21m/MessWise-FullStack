import { useEffect, useRef, useState } from "react";

export function Popover({ label, panelClassName = "", renderTrigger, children }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointer(event) {
      if (anchorRef.current && !anchorRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="mess-popover-anchor" ref={anchorRef}>
      {renderTrigger({ open, toggle: () => setOpen((value) => !value) })}

      {open && (
        <div className={`mess-popover ${panelClassName}`} role="dialog" aria-label={label}>
          {typeof children === "function" ? children({ close: () => setOpen(false) }) : children}
        </div>
      )}
    </div>
  );
}
