import { useEffect, useState } from 'react';
import { clsx } from 'clsx';

interface UserAvatarProps {
  photoUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  className?: string;
}

function getInitials(firstName?: string | null, lastName?: string | null, email?: string | null) {
  const first = (firstName ?? '').trim();
  const last = (lastName ?? '').trim();
  if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
  if (first) return first.slice(0, 2).toUpperCase();
  if (email) return email.slice(0, 2).toUpperCase();
  return 'KE';
}

function isSafePhotoUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function UserAvatar({
  photoUrl,
  firstName,
  lastName,
  email,
  size = 'md',
  active = false,
  className = '',
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-14 h-14 text-lg',
  };

  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim() || email || 'User';
  const showImage = isSafePhotoUrl(photoUrl) && !failed;

  return (
    <span
      className={clsx(
        'relative rounded-full overflow-hidden inline-flex items-center justify-center shrink-0 font-bold tracking-wide transition-all select-none',
        sizes[size],
        active
          ? 'ring-2 ring-secondary ring-offset-2'
          : 'ring-1 ring-primary/10',
        showImage ? 'bg-surface-container' : active ? 'bg-secondary text-white' : 'bg-primary text-white',
        className,
      )}
    >
      {showImage ? (
        <img
          src={photoUrl}
          alt={fullName}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        getInitials(firstName, lastName, email)
      )}
    </span>
  );
}
