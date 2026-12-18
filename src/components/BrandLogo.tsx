import { OitivaLogo } from './ui/OitivaLogo';

interface BrandLogoProps {
  theme?: 'dark' | 'light';
  size?: 'sm' | 'md';
  showSubtitle?: boolean;
  subtitle?: string;
}

/**
 * Wrapper retrocompatível que delega 100% para a identidade visual oficial Oitiva.
 */
export function BrandLogo({
  theme = 'light',
  size = 'md',
  showSubtitle = false,
  subtitle = 'Auditoria de Prova Oral',
}: BrandLogoProps) {
  return (
    <OitivaLogo
      variant={theme === 'dark' ? 'light' : 'dark'}
      size={size}
      showSubtitle={showSubtitle}
      subtitle={subtitle}
    />
  );
}
