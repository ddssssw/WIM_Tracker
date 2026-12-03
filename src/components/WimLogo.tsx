interface WimLogoProps {
  size?: number;
  className?: string;
}

export function WimLogo({ size = 32, className = '' }: WimLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#B83268" />
      <path
        d="M9.5 13L13.5 23.5L18 15.5L22.5 23.5L26.5 13"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
