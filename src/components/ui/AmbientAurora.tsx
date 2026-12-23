import { motion, useReducedMotion } from 'framer-motion';

interface AmbientAuroraProps {
  className?: string;
  intensity?: 'subtle' | 'medium';
}

/**
 * Camada de fundo arquitetônica para superfícies Vinho Profundo (#2B0F18).
 * Usa exclusivamente transform/opacity GPU-friendly e pausa se reducedMotion estiver ativo.
 * Reage opcionalmente às variáveis CSS --mx / --my do container pai.
 */
export function AmbientAurora({
  className = '',
  intensity = 'medium',
}: AmbientAuroraProps) {
  const reducedMotion = useReducedMotion();
  const wineOpacity = intensity === 'subtle' ? 'opacity-35' : 'opacity-50';
  const goldOpacity = intensity === 'subtle' ? 'opacity-14' : 'opacity-22';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Foco radial bordô quente */}
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : {
                x: [0, 34, -18, 0],
                y: [0, -22, 18, 0],
                scale: [1, 1.07, 0.96, 1],
              }
        }
        transition={
          reducedMotion
            ? undefined
            : {
                duration: 16,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
        className={`absolute -top-36 -left-24 h-[460px] w-[460px] rounded-full bg-[#7A1F38] blur-[125px] ${wineOpacity}`}
      />

      {/* Foco radial dourado sutil */}
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : {
                x: [0, -28, 22, 0],
                y: [0, 26, -16, 0],
                scale: [1, 0.95, 1.06, 1],
              }
        }
        transition={
          reducedMotion
            ? undefined
            : {
                duration: 19,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
        className={`absolute -right-24 -bottom-28 h-[430px] w-[430px] rounded-full bg-[#C99D4E] blur-[130px] ${goldOpacity}`}
      />

      {/* Grade arquitetônica ultrafina com máscara radial */}
      <div
        className="absolute inset-0 opacity-[0.11]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(234,208,155,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(234,208,155,0.45) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage:
            'radial-gradient(ellipse 75% 75% at 50% 45%, black 25%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 75% at 50% 45%, black 25%, transparent 100%)',
        }}
      />

      {/* Halo discreto acoplado ao cursor (--mx / --my do container pai) */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(460px circle at var(--mx, 50%) var(--my, 35%), rgba(201, 157, 78, 0.12), transparent 65%)',
        }}
      />
    </div>
  );
}
