export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="6 2 20 28" className={className} aria-hidden="true">
      <path d="M8 4h16v24H8z" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M12.5 15h7v8.5h-7z" className="fill-lilac" />
    </svg>
  );
}
