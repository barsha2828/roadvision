/** The step's actions. Sticks above the tab bar on phones so the next tap is always in reach. */
export default function ActionBar({ note, children }) {
  return (
    <div className="action-bar">
      {note && <div className="action-note">{note}</div>}
      <div className="action-buttons">{children}</div>
    </div>
  );
}
