import Image from "next/image";

export function Logo({ className }) {
  return (
    <Image
      src="/logo.svg"
      width={24}
      height={24}
      alt=""
      loading="eager"
      className={className}
    />
  );
}
