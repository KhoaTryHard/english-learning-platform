import { useId } from 'react';

export function LinguaTrackLogo({ size = 36 }: { size?: number }) {
  const gradId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="lt-logo-svg"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${gradId})`} />
      <path
        d="M12.5 11.5C12.5 10.6716 13.1716 10 14 10H18.5C21.2614 10 23.5 12.2386 23.5 15V28.5C23.5 27.1193 22.3807 26 21 26H14C13.1716 26 12.5 25.3284 12.5 24.5V11.5Z"
        fill="white"
        fillOpacity="0.96"
      />
      <path
        d="M27.5 11.5C27.5 10.6716 26.8284 10 26 10H23.5C21.567 10 20 11.567 20 13.5V28.5C20 27.1193 21.1193 26 22.5 26H26C26.8284 26 27.5 25.3284 27.5 24.5V11.5Z"
        fill="#CCFBF1"
        fillOpacity="0.92"
      />
      <circle cx="29.5" cy="29.5" r="4.5" fill="#14B8A6" stroke="#FFFFFF" strokeWidth="1.8" />
    </svg>
  );
}

export function AuthHeroIllustration() {
  const cardGradId = useId();
  const barGradId = useId();
  return (
    <svg viewBox="0 0 420 210" fill="none" aria-hidden="true" className="auth-hero-illustration">
      <defs>
        <linearGradient
          id={cardGradId}
          x1="0"
          y1="0"
          x2="420"
          y2="210"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#4F46E5" stopOpacity="0.28" />
          <stop offset="0.55" stopColor="#0EA5E9" stopOpacity="0.16" />
          <stop offset="1" stopColor="#14B8A6" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id={barGradId} x1="0" y1="0" x2="200" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#818CF8" />
          <stop offset="1" stopColor="#2DD4BF" />
        </linearGradient>
      </defs>

      <rect
        x="1"
        y="1"
        width="418"
        height="208"
        rx="18"
        fill={`url(#${cardGradId})`}
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1.2"
      />

      <rect
        x="20"
        y="20"
        width="232"
        height="114"
        rx="14"
        fill="rgba(15,23,42,0.72)"
        stroke="rgba(255,255,255,0.12)"
      />
      <rect x="36" y="34" width="68" height="20" rx="10" fill="rgba(79,70,229,0.45)" />
      <text
        x="50"
        y="48"
        fill="#E0E7FF"
        fontSize="10"
        fontWeight="600"
        fontFamily="Be Vietnam Pro, sans-serif"
      >
        BÀI HỌC
      </text>
      <text
        x="36"
        y="74"
        fill="#FFFFFF"
        fontSize="15"
        fontWeight="700"
        fontFamily="Be Vietnam Pro, sans-serif"
      >
        Daily Communication
      </text>
      <text x="36" y="93" fill="#CBD5E1" fontSize="11" fontFamily="Be Vietnam Pro, sans-serif">
        Từ vựng · Ngữ pháp · Nghe · Đọc
      </text>
      <rect x="36" y="108" width="196" height="8" rx="4" fill="rgba(255,255,255,0.14)" />
      <rect x="36" y="108" width="142" height="8" rx="4" fill={`url(#${barGradId})`} />

      <rect
        x="266"
        y="20"
        width="134"
        height="114"
        rx="14"
        fill="rgba(255,255,255,0.09)"
        stroke="rgba(255,255,255,0.14)"
      />
      <circle cx="290" cy="44" r="10" fill="rgba(20,184,166,0.3)" />
      <path
        d="M286 44L289 47L295 41"
        stroke="#5EEAD4"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="308"
        y="48"
        fill="#99F6E4"
        fontSize="10"
        fontWeight="600"
        fontFamily="Be Vietnam Pro, sans-serif"
      >
        FLASHCARD
      </text>
      <text
        x="280"
        y="80"
        fill="#FFFFFF"
        fontSize="15"
        fontWeight="700"
        fontFamily="Be Vietnam Pro, sans-serif"
      >
        reservation
      </text>
      <text x="280" y="98" fill="#BAE6FD" fontSize="10.5" fontFamily="Be Vietnam Pro, sans-serif">
        /ˌrez.əˈveɪ.ʃən/
      </text>
      <text x="280" y="117" fill="#CBD5E1" fontSize="11" fontFamily="Be Vietnam Pro, sans-serif">
        sự đặt chỗ
      </text>

      <rect
        x="20"
        y="148"
        width="380"
        height="42"
        rx="12"
        fill="rgba(15,23,42,0.58)"
        stroke="rgba(255,255,255,0.1)"
      />
      <circle cx="44" cy="169" r="10" fill="#4F46E5" />
      <path
        d="M40 169L43 172L49 166"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="64"
        y="173"
        fill="#F8FAFC"
        fontSize="11.5"
        fontWeight="600"
        fontFamily="Be Vietnam Pro, sans-serif"
      >
        Bài tập cuối bài
      </text>
      <rect x="336" y="159" width="52" height="20" rx="10" fill="rgba(20,184,166,0.24)" />
      <text
        x="362"
        textAnchor="middle"
        y="173"
        fill="#5EEAD4"
        fontSize="10.5"
        fontWeight="700"
        fontFamily="Be Vietnam Pro, sans-serif"
      >
        8/10
      </text>
    </svg>
  );
}

const COURSE_THEMES = [
  { from: '#4F46E5', to: '#0EA5E9', accent: '#CCFBF1' },
  { from: '#0F766E', to: '#14B8A6', accent: '#E0F2FE' },
  { from: '#1D4ED8', to: '#6366F1', accent: '#FEF3C7' },
  { from: '#0369A1', to: '#06B6D4', accent: '#EEF2FF' },
] as const;

export function CourseCoverArt({ index = 0, label }: { index?: number; label?: string }) {
  const theme = COURSE_THEMES[Math.abs(index) % COURSE_THEMES.length];
  const gradId = useId();
  return (
    <div className="course-cover-art" aria-hidden="true">
      <svg viewBox="0 0 360 116" fill="none" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient
            id={gradId}
            x1="0"
            y1="0"
            x2="360"
            y2="116"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor={theme.from} />
            <stop offset="1" stopColor={theme.to} />
          </linearGradient>
        </defs>
        <rect width="360" height="116" fill={`url(#${gradId})`} />
        <circle cx="315" cy="18" r="76" fill="white" fillOpacity="0.1" />
        <circle cx="272" cy="106" r="54" fill={theme.accent} fillOpacity="0.18" />
        <circle cx="40" cy="108" r="46" fill="white" fillOpacity="0.08" />
        <g opacity="0.92">
          <rect x="24" y="24" width="52" height="52" rx="14" fill="white" fillOpacity="0.18" />
          <path
            d="M38 41.5C38 40.67 38.67 40 39.5 40H46C48.21 40 50 41.79 50 44V59C50 57.62 48.88 56.5 47.5 56.5H39.5C38.67 56.5 38 55.83 38 55V41.5Z"
            fill="white"
          />
          <path
            d="M62 41.5C62 40.67 61.33 40 60.5 40H54C51.79 40 50 41.79 50 44V59C50 57.62 51.12 56.5 52.5 56.5H60.5C61.33 56.5 62 55.83 62 55V41.5Z"
            fill={theme.accent}
          />
        </g>
        <rect x="92" y="34" width="96" height="8" rx="4" fill="white" fillOpacity="0.32" />
        <rect x="92" y="50" width="64" height="6" rx="3" fill="white" fillOpacity="0.2" />
        <rect x="92" y="64" width="128" height="6" rx="3" fill="white" fillOpacity="0.14" />
        {label && (
          <g>
            <rect x="266" y="74" width="74" height="24" rx="12" fill="rgba(15,23,42,0.3)" />
            <text
              x="303"
              y="90"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="600"
              fontFamily="Be Vietnam Pro, sans-serif"
            >
              {label}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function EmptyIllustration() {
  return (
    <svg
      width="96"
      height="80"
      viewBox="0 0 96 80"
      fill="none"
      aria-hidden="true"
      className="empty-art"
    >
      <rect
        x="14"
        y="14"
        width="68"
        height="52"
        rx="14"
        fill="#EEF2FF"
        stroke="#C7D2FE"
        strokeWidth="1.5"
      />
      <rect x="26" y="28" width="44" height="8" rx="4" fill="#C7D2FE" />
      <rect x="26" y="42" width="30" height="6" rx="3" fill="#CBD5E1" />
      <circle cx="72" cy="56" r="14" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2" />
      <path d="M67 56H77M72 51V61" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
