/** A small 8-bit crown (brass, with a hard shadow), for the board's MVP. */
export function PixelCrown({ scale = 2, className = "" }: { readonly scale?: number; readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 9 7"
      width={9 * scale}
      height={7 * scale}
      shapeRendering="crispEdges"
      aria-hidden
      className={`inline-block shrink-0 drop-shadow-[2px_2px_0_black] ${className}`}
    >
      <path className="fill-brass" d="M0 0h1v4H0zM4 0h1v4H4zM8 0h1v4H8zM1 2h1v2H1zM3 2h1v2H3zM5 2h1v2H5zM7 2h1v2H7zM2 3h1v1H2zM6 3h1v1H6zM0 4h9v3H0z" />
      <path className="fill-banner" d="M2 5h1v1H2zM4 5h1v1H4zM6 5h1v1H6z" />
    </svg>
  );
}
