import type { Transition, Variants } from 'framer-motion';

export const OITIVA_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const oitivaTransitionFast: Transition = {
  duration: 0.16,
  ease: OITIVA_EASE,
};

export const oitivaTransitionBase: Transition = {
  duration: 0.24,
  ease: OITIVA_EASE,
};

export const fadeInVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: oitivaTransitionFast,
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.14, ease: OITIVA_EASE },
  },
};

export const slideUpVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: oitivaTransitionBase,
  },
  exit: {
    opacity: 0,
    y: 4,
    transition: oitivaTransitionFast,
  },
};

export const scaleSoftVariants: Variants = {
  hidden: { opacity: 0, scale: 0.97, y: 6 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: oitivaTransitionBase,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 4,
    transition: oitivaTransitionFast,
  },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};
