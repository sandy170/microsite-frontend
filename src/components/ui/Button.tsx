'use client';

import { motion, HTMLMotionProps } from 'framer-motion';
import { forwardRef } from 'react';

export interface ButtonProps extends HTMLMotionProps<'button'> {
    variant?: 'primary' | 'secondary' | 'outline';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className = '', variant = 'primary', children, ...props }, ref) => {

        const baseClass = "px-8 py-4 rounded-full font-sans text-sm tracking-wider uppercase transition-colors outline-none cursor-pointer";

        let variantClass = "";
        if (variant === 'primary') {
            variantClass = "bg-[var(--gold)] text-black hover:brightness-105 shadow-[0_0_0_1px_rgba(212,175,55,0.45),0_0_20px_rgba(212,175,55,0.2)]";
        } else if (variant === 'secondary') {
            variantClass = "bg-transparent text-white hover:bg-white/8";
        } else if (variant === 'outline') {
            variantClass = "bg-transparent text-white border border-[rgba(212,175,55,0.45)] hover:bg-[rgba(212,175,55,0.12)] hover:shadow-[0_0_24px_rgba(212,175,55,0.22)]";
        }

        return (
            <motion.button
                ref={ref}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`${baseClass} ${variantClass} ${className}`}
                {...props}
            >
                {children}
            </motion.button>
        );
    }
);

Button.displayName = 'Button';
