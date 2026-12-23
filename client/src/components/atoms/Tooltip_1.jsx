/**
 * @atomic atom
 * @component Tooltip · Kbd
 * @spec Atoms (page 10): tooltip ("Escalates in 14 min"), keyboard keys (Esc, Enter, J/K)
 */
export function Tooltip({ text, children }) {
  return (
    <span className="tooltip" data-atomic="atom" data-component="Tooltip">
      {children}
      <span className="tooltip__bubble" role="tooltip">{text}</span>
    </span>
  );
}

export function Kbd({ children }) {
  return <kbd className="kbd" data-component="Kbd">{children}</kbd>;
}

export default Tooltip;
