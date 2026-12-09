export function SuccessInline({ show, text }: { show: boolean; text: string }) {
  if (!show) return null;
  return (
    <div className="mb-3 rounded-md border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-700">
      {text}
    </div>
  );
}
