interface BrandLogoProps {
  size?: 'sm' | 'md';
  variant?: 'light' | 'badge';
  className?: string;
}

export function BrandLogo({size = 'md', variant = 'light', className = ''}: BrandLogoProps) {
  const boxClass =
    size === 'sm'
      ? 'h-8 w-[124px]'
      : 'h-9 w-[144px]';

  const imgClass =
    size === 'sm'
      ? 'h-[68px] w-[136px]'
      : 'h-[78px] w-[156px]';

  const inner = (
    <span className={`inline-flex items-center justify-center overflow-hidden ${boxClass}`}>
      <img
        src="/src/assets/images/eventstage_logo.png"
        alt="EventStage"
        className={`${imgClass} max-w-none shrink-0 select-none object-contain ${
          variant === 'light' ? 'mix-blend-multiply' : ''
        }`}
      />
    </span>
  );

  if (variant === 'badge') {
    return (
      <span
        className={`inline-flex items-center rounded-xl bg-white px-2.5 py-1 shadow-xs ring-1 ring-white/15 ${className}`}
      >
        {inner}
      </span>
    );
  }

  return <span className={`inline-flex items-center ${className}`}>{inner}</span>;
}
