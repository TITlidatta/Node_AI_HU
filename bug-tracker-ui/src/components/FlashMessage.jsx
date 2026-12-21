/** Green/red message shown after a mutation; pair with useFlashMessage. */
export default function FlashMessage({ flash }) {
  if (!flash) return null;
  return (
    <p className={`flash flash-${flash.type}`} role={flash.type === 'error' ? 'alert' : 'status'}>
      {flash.text}
    </p>
  );
}
