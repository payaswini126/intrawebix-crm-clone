export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M4 14c0-6 5-10 12-10s12 4 12 10-5 10-12 10c-1.6 0-3-.2-4.4-.6L5 27l1.8-5.6C5 19.6 4 17 4 14z" fill="#F9D65C" stroke="#17211F" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="11" cy="14" r="2" fill="#17211F" /><circle cx="16" cy="14" r="2" fill="#F26B5B" /><circle cx="21" cy="14" r="2" fill="#2F8F83" />
    </svg>
  );
}
