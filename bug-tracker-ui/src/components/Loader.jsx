export default function Loader({ text = 'Loading...', fullPage = false }) {
  return (
    <div className={fullPage ? 'loader loader-full' : 'loader'} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
