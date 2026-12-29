import React, { useState } from 'react';
import { Shirt } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  blendMultiply?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  loading = 'lazy',
  decoding = 'async',
  blendMultiply = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFEEEA] text-[#101211]/45 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="w-10 h-10 stroke-[1.25] mb-2" aria-hidden="true" />
        <span className="font-label text-[10px] tracking-[0.14em] px-3 text-center">
          EMEREX
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} ${blendMultiply ? 'garment-blend' : ''}`}
    />
  );
};
