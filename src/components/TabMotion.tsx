import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react';

export const PREMIUM_EASE = [0.16, 1, 0.3, 1] as const;

const containerVariants: Variants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

const fastContainerVariants: Variants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.03,
      delayChildren: 0.01,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: PREMIUM_EASE,
    },
  },
};

const subtleItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.22,
      ease: PREMIUM_EASE,
    },
  },
};

interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
  fast?: boolean;
}

/**
 * Orchestrates subtle staggered fade-in + slide-up animations for sections or cards inside a tab.
 * Respects prefers-reduced-motion automatically.
 */
export function StaggerGroup({ children, className, fast = false }: StaggerGroupProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={fast ? fastContainerVariants : containerVariants}
      initial="hidden"
      animate="visible"
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface RevealItemProps {
  children: ReactNode;
  className?: string;
  subtle?: boolean;
  delay?: number;
}

/**
 * Individual section or card that enters with a smooth compositor-only fade-in + slide-up.
 * Works both inside a <StaggerGroup> and standalone.
 */
export function RevealItem({
  children,
  className,
  subtle = false,
  delay,
}: RevealItemProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  if (typeof delay === 'number') {
    return (
      <motion.div
        initial={{ opacity: 0, y: subtle ? 8 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: subtle ? 0.22 : 0.28, delay, ease: PREMIUM_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={subtle ? subtleItemVariants : itemVariants}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SubTabTransitionProps {
  tabKey: string | number;
  children: ReactNode;
  className?: string;
}

/**
 * Smooth fade-in + subtle slide-up transition when switching sub-tabs or async loading states.
 */
export function SubTabTransition({ tabKey, children, className }: SubTabTransitionProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={tabKey}
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -5 }}
        transition={{
          duration: shouldReduceMotion ? 0 : 0.2,
          ease: PREMIUM_EASE,
        }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
