import { useEffect, useState } from 'react';
import { Shirt } from 'lucide-react';
import { fetchProductImage } from '../services/firestoreService';
import { isSafeImageSrc } from '../utils/format';

interface SafeImageProps {
  imageUrl?: string;
  imageRef?: string;
  alt: string;
  className?: string;
}

export function SafeImage({ imageUrl, imageRef, alt, className = '' }: SafeImageProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() => {
    if (isSafeImageSrc(imageUrl)) return imageUrl!;
    return null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (isSafeImageSrc(imageUrl)) {
      setResolvedUrl(imageUrl!);
      return;
    }
    if (!imageRef) {
      setResolvedUrl(null);
      return;
    }

    let cancelled = false;
    setResolvedUrl(null);
    fetchProductImage(imageRef)
      .then((url) => {
        if (!cancelled && isSafeImageSrc(url)) {
          setResolvedUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [imageUrl, imageRef]);

  if (!resolvedUrl || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2F2F0] text-zinc-400 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="w-8 h-8 stroke-[1.25] mb-2" />
        <span className="text-xs text-zinc-500 px-3 text-center truncate max-w-full">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
