/**
 * GlobalGlassFilters — single SVG filter mount.
 * Render ONCE near the root. Components reference filters by id.
 *
 * Filters:
 *   #lg-panel  — large-scale subtle warp for Sidebar / TopBar
 *   #lg-card   — mid-scale warp for modals, cards
 *   #lg-button — tight high-frequency warp for small interactive elements
 */
export function GlobalGlassFilters() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        top: 0,
        left: 0,
        pointerEvents: 'none',
        zIndex: -9999,
      }}
    >
      <defs>
        {/*
          Panel glass — Sidebar & TopBar
          Very low baseFrequency → large wave pattern → subtle across the panel.
          scale="7" gives visible but non-nauseating lens warp.
        */}
        <filter
          id="lg-panel"
          x="-4%"
          y="-4%"
          width="108%"
          height="108%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.0058 0.0038"
            numOctaves="1"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="7"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        {/*
          Card / modal glass — slightly tighter
        */}
        <filter
          id="lg-card"
          x="-6%"
          y="-6%"
          width="112%"
          height="112%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.009"
            numOctaves="2"
            seed="11"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="9"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        {/*
          Button glass — small elements, more visible lens distortion
        */}
        <filter
          id="lg-button"
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.022 0.016"
            numOctaves="2"
            seed="3"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="11"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  )
}
