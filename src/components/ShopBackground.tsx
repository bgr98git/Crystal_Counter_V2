const WOOD_BG_SRC = '/src/assets/images/teak_wood_counter_1797653894164.jpg';

export function ShopBackground() {
  return (
    <div className="wood-scene no-print" aria-hidden="true">
      <img src={WOOD_BG_SRC} alt="" className="wood-scene-photo" />
      <div className="wood-lamp-glow" />

      {/* Subtle brass lamp rim hint at top center */}
      <div className="hidden md:flex justify-center absolute -top-24 inset-x-0 pointer-events-none">
        <div
          className="w-[460px] h-[160px] rounded-b-full opacity-35"
          style={{
            background:
              'radial-gradient(ellipse at 50% 0%, #f1ca78 0%, rgba(169,115,40,0.45) 45%, transparent 78%)',
          }}
        />
      </div>

      {/* Subtle shelves & spice jars silhouette along far left edge */}
      <div className="hidden xl:block shop-shelf-left">
        <svg viewBox="0 0 140 900" className="w-full h-full" preserveAspectRatio="none">
          {/* shelf ledges */}
          <rect x="0" y="190" width="96" height="8" rx="2" fill="#2d190c" />
          <rect x="0" y="390" width="92" height="8" rx="2" fill="#2d190c" />
          <rect x="0" y="600" width="98" height="8" rx="2" fill="#2d190c" />
          <rect x="0" y="800" width="94" height="8" rx="2" fill="#2d190c" />
          {/* subtle jars */}
          <rect x="14" y="138" width="22" height="52" rx="6" fill="#3a2110" />
          <rect x="17" y="131" width="16" height="8" rx="2" fill="#8b6523" />
          <rect x="44" y="148" width="24" height="42" rx="7" fill="#4c191f" />
          <rect x="48" y="141" width="16" height="7" rx="2" fill="#8b6523" />
          <rect x="18" y="330" width="28" height="60" rx="8" fill="#351e0f" />
          <rect x="23" y="322" width="18" height="8" rx="2" fill="#7c5a1e" />
          <rect x="52" y="346" width="22" height="44" rx="5" fill="#3e2413" />
          <rect x="12" y="544" width="26" height="56" rx="7" fill="#45161b" />
          <rect x="46" y="556" width="26" height="44" rx="6" fill="#382011" />
          <rect x="16" y="742" width="32" height="58" rx="9" fill="#331d0e" />
          <rect x="54" y="758" width="22" height="42" rx="6" fill="#4f2d18" />
        </svg>
      </div>

      {/* Subtle draped cloth & brass vessel silhouette along far right edge */}
      <div className="hidden xl:block shop-shelf-right">
        <svg viewBox="0 0 140 900" className="w-full h-full" preserveAspectRatio="none">
          <path d="M140 0 L84 0 Q64 160 88 320 T76 640 T90 900 L140 900 Z" fill="#3c1318" opacity="0.6" />
          <path d="M140 0 L104 0 Q90 180 108 360 T98 700 T112 900 L140 900 Z" fill="#2b170b" opacity="0.85" />
          <rect x="64" y="250" width="76" height="7" rx="2" fill="#311b0d" />
          <rect x="62" y="520" width="78" height="7" rx="2" fill="#311b0d" />
          <rect x="86" y="206" width="30" height="44" rx="8" fill="#5b3f16" opacity="0.55" />
          <rect x="82" y="472" width="34" height="48" rx="10" fill="#482914" opacity="0.65" />
        </svg>
      </div>
    </div>
  );
}
