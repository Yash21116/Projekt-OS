/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './packages/renderer/index.html',
    './packages/renderer/src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Surfaces — charcoal (neutral dark gray, no blue tint)
        'bg-base': '#0C0C0C',       // charcoal black
        'bg-deep': '#000000',       // pure black vignette
        'bg-surface': '#1C1C1C',    // dark charcoal surface
        'bg-surface-2': '#2A2A2A',  // mid charcoal surface
        'bg-input': '#0C0C0C',
        // Text
        'text-primary': '#F5F5F5',
        'text-secondary': '#C4C4C4',
        'text-muted': '#888888',
        'text-disabled': '#555555',
        // Borders
        'border-default': '#2E2E2E',
        'border-strong': '#404040',
        'border-subtle': '#1A1A1A',
        // Accents
        'accent-primary': '#22C55E',    // green-500
        'accent-bridge': '#2DD4BF',     // teal-400 (NEW)
        'accent-secondary': '#3B82F6',  // blue-500
        'accent-warning': '#F59E0B',
        'accent-danger': '#EF4444',
        // Status — Blocked (red)
        'status-blocked-bg': 'rgba(127, 29, 29, 0.4)',
        'status-blocked-text': '#FCA5A5',
        'status-blocked-border': '#DC2626',
        // Status — Building (blue)
        'status-building-bg': 'rgba(30, 58, 138, 0.4)',
        'status-building-text': '#93C5FD',
        'status-building-border': '#2563EB',
        // Status — Reviewing (purple)
        'status-reviewing-bg': 'rgba(88, 28, 135, 0.4)',
        'status-reviewing-text': '#D8B4FE',
        'status-reviewing-border': '#9333EA',
        // Status — Planning (yellow)
        'status-planning-bg': 'rgba(113, 63, 18, 0.4)',
        'status-planning-text': '#FDE68A',
        'status-planning-border': '#CA8A04',
        // Status — Deployed (green)
        'status-deployed-bg': 'rgba(20, 83, 45, 0.4)',
        'status-deployed-text': '#86EFAC',
        'status-deployed-border': '#16A34A',
        // Status — On Hold (gray)
        'status-onhold-bg': 'rgba(55, 65, 81, 0.4)',
        'status-onhold-text': '#D1D5DB',
        'status-onhold-border': '#6B7280',
        // Status — Archived (gray darker)
        'status-archived-bg': 'rgba(31, 41, 55, 0.4)',
        'status-archived-text': '#9CA3AF',
        'status-archived-border': '#4B5563',
      },
      fontFamily: {
        sans: ['Fira Sans', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['Fira Code', 'JetBrains Mono', 'Consolas', 'monospace'],
      },
      fontSize: {
        xs: ['11px', { lineHeight: '1.4' }],
        sm: ['13px', { lineHeight: '1.5' }],
        base: ['14px', { lineHeight: '1.5' }],
        md: ['16px', { lineHeight: '1.5' }],
        lg: ['18px', { lineHeight: '1.4' }],
        xl: ['22px', { lineHeight: '1.3' }],
        '2xl': ['28px', { lineHeight: '1.2' }],
        '3xl': ['36px', { lineHeight: '1.1' }],
      },
      spacing: {
        '0.5': '2px',
        '1': '4px',
        '2': '8px',
        '3': '12px',
        '4': '16px',
        '5': '20px',
        '6': '24px',
        '8': '32px',
        '12': '48px',
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
        lg: '12px',
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
      animation: {
        'fade-in': 'fadeIn 200ms ease-out',
        'slide-in-right': 'slideInRight 300ms ease-out',
        'pulse-subtle': 'pulseSubtle 2s infinite',
        'blob-drift': 'blobDrift 22s ease-in-out infinite',
        'blob-drift-2': 'blobDrift2 28s ease-in-out infinite',
        'blob-drift-3': 'blobDrift3 34s ease-in-out infinite',
        'blob-roam-1': 'blobRoam1 38s ease-in-out infinite',
        'blob-roam-2': 'blobRoam2 44s ease-in-out infinite',
        'blob-roam-3': 'blobRoam3 50s ease-in-out infinite',
        'blob-roam-4': 'blobRoam4 42s ease-in-out infinite',
        'blob-roam-5': 'blobRoam5 36s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideInRight: {
          '0%': { transform: 'translateX(100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        pulseSubtle: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.6' } },
        blobDrift: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(40px, -30px) scale(1.1)' },
          '66%': { transform: 'translate(-30px, 30px) scale(0.95)' },
        },
        blobDrift2: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(-50px, 40px) scale(1.15)' },
        },
        blobDrift3: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '40%': { transform: 'translate(30px, 50px) scale(0.9)' },
          '80%': { transform: 'translate(-40px, -20px) scale(1.05)' },
        },
        /* Corner blobs sweep diagonally across to opposite corner & back */
        // blob1: top-right → sweeps to bottom-left then center
        blobRoam1: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '30%': { transform: 'translate(-55vw, 45vh) scale(1.1)' },
          '60%': { transform: 'translate(-30vw, 70vh) scale(0.9)' },
          '80%': { transform: 'translate(-65vw, 20vh) scale(1.05)' },
        },
        // blob2: top-left → sweeps to bottom-right then center
        blobRoam2: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '25%': { transform: 'translate(60vw, 50vh) scale(1.15)' },
          '55%': { transform: 'translate(35vw, 70vh) scale(0.88)' },
          '80%': { transform: 'translate(50vw, 25vh) scale(1.08)' },
        },
        // blob3: bottom-right → sweeps to top-left
        blobRoam3: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '20%': { transform: 'translate(-50vw, -60vh) scale(1.1)' },
          '50%': { transform: 'translate(-70vw, -30vh) scale(0.92)' },
          '75%': { transform: 'translate(-40vw, -65vh) scale(1.12)' },
        },
        // blob4: bottom-left → sweeps to top-right
        blobRoam4: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '30%': { transform: 'translate(55vw, -55vh) scale(1.1)' },
          '65%': { transform: 'translate(70vw, -30vh) scale(0.9)' },
          '85%': { transform: 'translate(35vw, -60vh) scale(1.05)' },
        },
        // blob5: center → drifts to fill gaps left by corner blobs
        blobRoam5: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '25%': { transform: 'translate(-25vw, -30vh) scale(1.2)' },
          '55%': { transform: 'translate(20vw, 25vh) scale(0.85)' },
          '80%': { transform: 'translate(-15vw, 15vh) scale(1.1)' },
        },
      },
      backdropBlur: {
        xs: '4px',
        sm: '8px',
        md: '12px',
        lg: '20px',
        xl: '32px',
        '2xl': '48px',
      },
    },
  },
  plugins: [],
}
