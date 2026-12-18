interface ProductAvatarProps {
  imageUrl?: string | null;
  name: string;
  icon?: string | null;
  color?: string | null;
  size?: number;
}

export function ProductAvatar({
  imageUrl,
  name,
  icon,
  color,
  size = 68,
}: ProductAvatarProps) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className="thumb"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="thumb"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundColor: color ? `${color}18` : undefined,
        borderColor: color ? `${color}40` : undefined,
      }}
    >
      <span>{icon || '📦'}</span>
    </div>
  );
}
