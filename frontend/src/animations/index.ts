import { Variants } from 'framer-motion';

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { 
    opacity: 1,
    transition: { duration: 0.3, ease: 'easeOut' }
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.2, ease: 'easeIn' }
  }
};

export const slideUp: Variants = {
  hidden: { opacity: 0, y: 15 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 }
  },
  exit: {
    opacity: 0,
    y: 10,
    transition: { duration: 0.15 }
  }
};

export const sidebarTransition = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 30
};

export const buttonClick = {
  whileTap: { scale: 0.96 },
  whileHover: { scale: 1.02 },
  transition: { type: 'spring' as const, stiffness: 400, damping: 15 }
};

export const floatCard = {
  whileHover: { 
    y: -5,
    scale: 1.01,
    boxShadow: '0 10px 30px rgba(216, 18, 91, 0.15)',
    borderColor: 'rgba(216, 18, 91, 0.4)'
  },
  transition: { type: 'spring' as const, stiffness: 300, damping: 20 }
};

export const containerDelay = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08
    }
  }
};

export const itemSlide: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 25 }
  }
};
