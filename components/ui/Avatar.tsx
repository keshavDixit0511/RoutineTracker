import Image from "next/image";

// Keep names local when a user has no profile photo.
export function Avatar({ name, src }: { name: string; src?: string }) {
  if (src) {
    return (
      <Image
        unoptimized
        src={src}
        alt={name}
        width={96}
        height={96}
        className="h-full w-full object-cover"
      />
    );
  }

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  return (
    <span
      aria-label={name}
      className="grid h-full w-full place-items-center bg-gold-bg text-xs font-semibold uppercase text-primary"
    >
      {initials}
    </span>
  );
}
