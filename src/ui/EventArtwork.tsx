import type { ReactNode } from "react";

export type EventMotif =
  | "code"
  | "design"
  | "speaking"
  | "running"
  | "quiz"
  | "teambuilding"
  | "gala"
  | "volunteer"
  | "sports"
  | "trophy"
  | "workshop";

export const EVENT_COVER_PALETTES = [
  "linear-gradient(135deg, #2A24D6 0%, #5B54FF 100%)", // 0: Vibrant Cobalt
  "linear-gradient(135deg, #E95524 0%, #FF8A4C 100%)", // 1: Vibrant Coral
  "linear-gradient(135deg, #D9820B 0%, #F5B82E 100%)", // 2: Vibrant Amber
  "linear-gradient(135deg, #0F7A52 0%, #27B87D 100%)", // 3: Vibrant Emerald
  "linear-gradient(135deg, #6628C9 0%, #9867F0 100%)", // 4: Vibrant Violet
  "linear-gradient(135deg, #181726 0%, #3B3957 100%)", // 5: Obsidian Slate
];

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

/**
 * Nhận diện họa tiết minh họa riêng cho từng sự kiện dựa trên mã, tiêu đề và thể loại,
 * tránh tình trạng mọi cuộc thi đều chung một biểu tượng hay chạy bộ hiện bóng đá.
 */
export function resolveEventMotif(
  category = "Hội thảo",
  eventCode = "",
  title = "",
): EventMotif {
  const hay = normalizeText(`${eventCode} ${title}`);
  const cat = normalizeText(category);

  if (/(hackathon|lap trinh|\bcode\b|coding|bootcamp|robot|\bai\b|an toan thong tin|ctf|phan mem|git|cloud|cyber)/.test(hay)) {
    return "code";
  }
  if (/(poster|thiet ke|canva|slide|design|do hoa|ui\/ux|\bux\b|figm|brand|sang tao)/.test(hay)) {
    return "design";
  }
  if (/(campus run|chay bo|5km|10km|marathon|dien kinh|chay )/.test(hay)) {
    return "running";
  }
  if (/(rung chuong vang|do vui|trac nghiem|kien thuc|quiz|olympic)/.test(hay)) {
    return "quiz";
  }
  if (/(team ?building|mat thu|trai |da ngoai|trek|chinh phuc)/.test(hay)) {
    return "teambuilding";
  }
  if (/(thuyet trinh|talkshow|dien gia|giao tiep|seminar|hoi thao|mc )/.test(hay)) {
    return "speaking";
  }
  if (/(dem giao luu|tan sinh vien|dem nhac|acoustic|van nghe|gala|am nhac|concert|chao tan)/.test(hay)) {
    return "gala";
  }
  if (/(tinh nguyen|tu thien|thien nguyen|hien mau|cong dong|mua he xanh|xuan tinh nguyen)/.test(hay)) {
    return "volunteer";
  }
  if (/(bong ro|bong chuyen|cau long|bong da|karate|taekwondo|esports|giai dau|the thao)/.test(hay)) {
    return "sports";
  }

  if (cat.includes("cuoc thi")) return "trophy";
  if (cat.includes("giao luu")) return "gala";
  if (cat.includes("tinh nguyen")) return "volunteer";
  if (cat.includes("the thao")) return "sports";
  if (cat.includes("workshop")) return "workshop";
  if (cat.includes("hoi thao")) return "speaking";
  return "workshop";
}

/** Icon nét mảnh 24×24 cho badge danh mục, chip bộ lọc và thumbnail nhỏ (không dùng OS emoji). */
export function EventCategoryIcon({
  category = "Hội thảo",
  motif,
  size = 15,
  strokeWidth = 1.85,
  className,
}: {
  category?: string;
  motif?: EventMotif;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const activeMotif = motif ?? resolveEventMotif(category);
  const paths: Record<EventMotif, ReactNode> = {
    code: (
      <>
        <polyline points="8 9 4 12 8 15" />
        <polyline points="16 9 20 12 16 15" />
        <line x1="14" y1="6" x2="10" y2="18" />
      </>
    ),
    design: (
      <>
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
        <path d="M2 2l7.586 7.586" />
        <circle cx="11" cy="11" r="2" />
      </>
    ),
    speaking: (
      <>
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="22" />
      </>
    ),
    running: (
      <>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2.5" />
        <path d="M9 2h6" />
        <path d="m19 5-1.5 1.5" />
      </>
    ),
    quiz: (
      <>
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </>
    ),
    teambuilding: (
      <>
        <circle cx="12" cy="12" r="9" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </>
    ),
    gala: (
      <>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </>
    ),
    volunteer: (
      <>
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </>
    ),
    sports: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M4.93 4.93 19.07 19.07" />
        <path d="M12 3a9 9 0 0 1 0 18" />
        <path d="M3 12h18" />
      </>
    ),
    trophy: (
      <>
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </>
    ),
    workshop: (
      <>
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 12 12 17 22 12" />
        <polyline points="2 17 12 22 22 17" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ? `ui-icon ${className}` : "ui-icon"}
    >
      {paths[activeMotif]}
    </svg>
  );
}

/** Minh họa duotone vector sắc nét (320×180) cho phần cover sự kiện — sạch, hiện đại, chuẩn editorial. */
function MotifIllustration({ motif }: { motif: EventMotif }) {
  switch (motif) {
    case "code":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          <g stroke="currentColor" strokeOpacity="0.16" strokeWidth="1">
            <path d="M24 36h272M24 72h272M24 108h272M24 144h272" />
            <path d="M64 16v148M128 16v148M192 16v148M256 16v148" />
          </g>
          {/* Floating node graph */}
          <g stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2">
            <path d="M68 56 L112 42 L152 66" />
            <circle cx="68" cy="56" r="3.5" fill="currentColor" fillOpacity="0.3" />
            <circle cx="112" cy="42" r="2.5" fill="currentColor" fillOpacity="0.3" />
          </g>
          {/* Terminal window */}
          <g transform="translate(132 34)">
            <rect width="154" height="110" rx="14" fill="#FFFFFF" fillOpacity="0.12" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.5" />
            <line x1="0" y1="26" x2="154" y2="26" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.2" />
            <circle cx="16" cy="13" r="3" fill="#FFFFFF" fillOpacity="0.55" />
            <circle cx="28" cy="13" r="3" fill="#FFFFFF" fillOpacity="0.35" />
            <circle cx="40" cy="13" r="3" fill="#FFFFFF" fillOpacity="0.22" />
            {/* Code brackets */}
            <path d="M56 54 L40 68 L56 82" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M98 54 L114 68 L98 82" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="83" y1="48" x2="71" y2="88" stroke="#FFFFFF" strokeOpacity="0.82" strokeWidth="3.2" strokeLinecap="round" />
            {/* Subtle progress bars */}
            <rect x="20" y="95" width="44" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.28" />
            <rect x="70" y="95" width="26" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.45" />
          </g>
          <rect x="44" y="114" width="66" height="32" rx="10" fill="#FFFFFF" fillOpacity="0.1" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="1.2" />
          <path d="M58 130h24M58 137h36" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case "design":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          <g stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="3 5">
            <path d="M0 44h320M0 90h320M0 136h320" />
            <path d="M108 0v180M212 0v180" />
          </g>
          {/* Poster frame + palette swatches */}
          <g transform="translate(136 28)">
            <rect x="18" y="8" width="126" height="114" rx="14" fill="#FFFFFF" fillOpacity="0.09" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.2" />
            <rect x="0" y="0" width="122" height="106" rx="14" fill="#FFFFFF" fillOpacity="0.14" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.5" />
            {/* Bezier curve with control handles */}
            <path d="M22 76 C44 26, 78 26, 100 76" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="22" y1="76" x2="46" y2="28" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 3" />
            <line x1="100" y1="76" x2="76" y2="28" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 3" />
            <circle cx="46" cy="28" r="3.5" fill="#FFFFFF" />
            <circle cx="76" cy="28" r="3.5" fill="#FFFFFF" />
            <rect x="18" y="72" width="8" height="8" rx="2" fill="#FFFFFF" />
            <rect x="96" y="72" width="8" height="8" rx="2" fill="#FFFFFF" />
            {/* Pen nib diamond */}
            <path d="M61 24 L70 40 L61 52 L52 40 Z" fill="#FFFFFF" fillOpacity="0.92" />
            <circle cx="61" cy="39" r="2.2" fill="#1E1B5E" fillOpacity="0.55" />
          </g>
          {/* Color swatch pills */}
          <g transform="translate(46 96)">
            <rect width="62" height="44" rx="10" fill="#FFFFFF" fillOpacity="0.12" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.2" />
            <rect x="10" y="10" width="12" height="24" rx="4" fill="#FFFFFF" fillOpacity="0.88" />
            <rect x="25" y="10" width="12" height="24" rx="4" fill="#FFFFFF" fillOpacity="0.52" />
            <rect x="40" y="10" width="12" height="24" rx="4" fill="#FFFFFF" fillOpacity="0.28" />
          </g>
        </svg>
      );

    case "speaking":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          {/* Concentric acoustic wave rings */}
          <g stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.4">
            <circle cx="222" cy="86" r="44" />
            <circle cx="222" cy="86" r="68" />
            <circle cx="222" cy="86" r="92" />
            <circle cx="222" cy="86" r="116" strokeDasharray="4 6" />
          </g>
          {/* Studio microphone */}
          <g transform="translate(188 32)">
            <rect x="16" y="4" width="36" height="58" rx="18" fill="#FFFFFF" fillOpacity="0.18" stroke="#FFFFFF" strokeWidth="2.4" />
            <line x1="25" y1="22" x2="43" y2="22" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
            <line x1="25" y1="32" x2="43" y2="32" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
            <line x1="25" y1="42" x2="43" y2="42" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
            <path d="M4 52a30 30 0 0 0 60 0" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="34" y1="82" x2="34" y2="108" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="16" y1="108" x2="52" y2="108" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          {/* Equalizer accent bars */}
          <g fill="#FFFFFF" fillOpacity="0.34">
            <rect x="52" y="102" width="5" height="24" rx="2.5" />
            <rect x="63" y="90" width="5" height="48" rx="2.5" />
            <rect x="74" y="98" width="5" height="32" rx="2.5" />
            <rect x="85" y="108" width="5" height="14" rx="2.5" />
          </g>
        </svg>
      );

    case "running":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          {/* Curved stadium track lanes */}
          <g stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.6">
            <path d="M-16 158 C84 158, 134 110, 210 110 L336 110" />
            <path d="M-16 140 C76 140, 126 92, 206 92 L336 92" />
            <path d="M-16 122 C68 122, 118 74, 202 74 L336 74" />
          </g>
          {/* Precision stopwatch */}
          <g transform="translate(174 28)">
            <rect x="34" y="0" width="28" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.8" />
            <line x1="48" y1="7" x2="48" y2="16" stroke="#FFFFFF" strokeWidth="2.5" />
            <path d="M78 24l9-9" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="48" cy="64" r="46" fill="#FFFFFF" fillOpacity="0.14" stroke="#FFFFFF" strokeWidth="2.6" />
            <circle cx="48" cy="64" r="36" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="2 7" />
            <line x1="48" y1="64" x2="48" y2="38" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="48" y1="64" x2="68" y2="74" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="48" cy="64" r="4" fill="#FFFFFF" />
          </g>
          {/* Minimal 5KM badge */}
          <g transform="translate(36 48)">
            <rect width="74" height="32" rx="16" fill="#FFFFFF" fillOpacity="0.14" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
            <text x="37" y="21" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="700" letterSpacing="0.08em" fontFamily="system-ui, sans-serif">
              5.0 KM
            </text>
          </g>
        </svg>
      );

    case "quiz":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          {/* Sound/ringing arcs */}
          <g stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.6" strokeLinecap="round">
            <path d="M162 46a74 74 0 0 0 0 78" />
            <path d="M278 46a74 74 0 0 1 0 78" />
            <path d="M148 34a92 92 0 0 0 0 102" strokeOpacity="0.1" />
            <path d="M292 34a92 92 0 0 1 0 102" strokeOpacity="0.1" />
          </g>
          {/* Golden bell architectural form */}
          <g transform="translate(174 28)">
            <path d="M46 10a4 4 0 0 1 4 4v4" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M46 18c-22 0-34 16-34 40 0 22-8 34-10 38h88c-2-4-10-16-10-38 0-24-12-40-34-40Z" fill="#FFFFFF" fillOpacity="0.18" stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M36 96a10 10 0 0 0 20 0" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="26" y1="68" x2="66" y2="68" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          {/* Minimal 4-point knowledge sparks */}
          <path d="M72 52l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10Z" fill="#FFFFFF" fillOpacity="0.55" />
          <path d="M108 112l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5 2.5-6.5Z" fill="#FFFFFF" fillOpacity="0.35" />
        </svg>
      );

    case "teambuilding":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          {/* Dashed route path */}
          <path d="M28 134 C76 92, 108 142, 152 104 C174 86, 184 82, 198 84" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
          <circle cx="48" cy="118" r="5" fill="#FFFFFF" fillOpacity="0.7" />
          <circle cx="116" cy="122" r="4" fill="#FFFFFF" fillOpacity="0.45" />
          {/* Precision compass */}
          <g transform="translate(174 30)">
            <circle cx="56" cy="58" r="52" fill="#FFFFFF" fillOpacity="0.13" stroke="#FFFFFF" strokeWidth="2.4" />
            <circle cx="56" cy="58" r="40" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="2 6" />
            <path d="M56 10v8M56 98v8M8 58h8M96 58h8" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
            <polygon points="74,40 62,64 38,76 50,52" fill="#FFFFFF" fillOpacity="0.92" />
            <polygon points="74,40 62,64 50,52" fill="#FFFFFF" fillOpacity="0.5" />
            <circle cx="56" cy="58" r="3.5" fill="#0A4738" fillOpacity="0.7" />
          </g>
        </svg>
      );

    case "gala":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          {/* Dual stage spotlights */}
          <polygon points="70,0 165,180 25,180" fill="url(#force-beam)" fillOpacity="0.14" />
          <polygon points="250,0 295,180 155,180" fill="url(#force-beam)" fillOpacity="0.14" />
          <defs>
            <linearGradient id="force-beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Equalizer / rhythm skyline */}
          <g fill="#FFFFFF" fillOpacity="0.22">
            <rect x="38" y="114" width="8" height="36" rx="4" />
            <rect x="54" y="96" width="8" height="54" rx="4" />
            <rect x="70" y="106" width="8" height="44" rx="4" />
            <rect x="86" y="84" width="8" height="66" rx="4" />
            <rect x="102" y="102" width="8" height="48" rx="4" />
          </g>
          {/* Architectural music / ticket badge */}
          <g transform="translate(168 38)">
            <rect width="108" height="98" rx="18" fill="#FFFFFF" fillOpacity="0.14" stroke="#FFFFFF" strokeOpacity="0.52" strokeWidth="1.8" />
            <path d="M40 66V30l38-7v36" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="32" cy="68" r="8" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="70" cy="61" r="8" fill="#FFFFFF" fillOpacity="0.9" />
          </g>
          <path d="M138 38l3.5 8.5 8.5 3.5-8.5 3.5-3.5 8.5-3.5-8.5-8.5-3.5 8.5-3.5 3.5-8.5Z" fill="#FFFFFF" fillOpacity="0.65" />
        </svg>
      );

    case "volunteer":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          <g stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.4">
            <circle cx="218" cy="90" r="46" />
            <circle cx="218" cy="90" r="72" />
            <circle cx="218" cy="90" r="98" strokeDasharray="4 6" />
          </g>
          <g transform="translate(170 42)">
            <path d="M84 44c6.6-6.5 13-14.2 13-24.3A24.3 24.3 0 0 0 72.7 0c-7.8 0-13.2 2.2-19.9 8.8-6.6-6.6-12-8.8-19.8-8.8A24.3 24.3 0 0 0 8.7 19.7c0 10.1 6.4 17.8 13 24.3l31.1 31.1L84 44Z" transform="translate(-4 8)" fill="#FFFFFF" fillOpacity="0.18" stroke="#FFFFFF" strokeWidth="2.4" strokeLinejoin="round" />
          </g>
        </svg>
      );

    case "sports":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          {/* Court geometry */}
          <g stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1.6">
            <rect x="24" y="24" width="272" height="132" rx="12" />
            <line x1="160" y1="24" x2="160" y2="156" />
            <circle cx="160" cy="90" r="34" />
          </g>
          <g transform="translate(182 40)">
            <circle cx="48" cy="48" r="40" fill="#FFFFFF" fillOpacity="0.14" stroke="#FFFFFF" strokeWidth="2.4" />
            <path d="M18 22a40 40 0 0 1 0 52M78 22a40 40 0 0 0 0 52" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.8" />
            <line x1="8" y1="48" x2="88" y2="48" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.6" />
          </g>
        </svg>
      );

    case "trophy":
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          <g stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.4">
            <circle cx="220" cy="90" r="48" />
            <circle cx="220" cy="90" r="76" strokeDasharray="3 6" />
          </g>
          <g transform="translate(172 34)">
            <path d="M22 26H12a10 10 0 0 1 0-20h10" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M74 26h10a10 10 0 0 0 0-20H74" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M22 4h52v34a26 26 0 0 1-52 0V4Z" fill="#FFFFFF" fillOpacity="0.18" stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
            <line x1="48" y1="64" x2="48" y2="90" stroke="#FFFFFF" strokeWidth="2.8" />
            <rect x="24" y="90" width="48" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.88" />
          </g>
          <path d="M72 60l3.5 9 9 3.5-9 3.5-3.5 9-3.5-9-9-3.5 9-3.5 3.5-9Z" fill="#FFFFFF" fillOpacity="0.5" />
        </svg>
      );

    case "workshop":
    default:
      return (
        <svg viewBox="0 0 320 180" fill="none" className="event-art-svg" aria-hidden="true">
          <g stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1">
            <path d="M24 36h272M24 72h272M24 108h272M24 144h272" />
            <path d="M64 16v148M128 16v148M192 16v148M256 16v148" />
          </g>
          {/* Isometric stacked layers */}
          <g transform="translate(158 34)">
            <polygon points="62,6 116,32 62,58 8,32" fill="#FFFFFF" fillOpacity="0.22" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
            <path d="M8 58l54 26 54-26" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M8 84l54 26 54-26" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      );
  }
}

export function EventCoverArt({
  tone = 0,
  category = "Hội thảo",
  eventCode = "",
  title = "",
  size = "md",
}: {
  tone?: number;
  category?: string;
  eventCode?: string;
  title?: string;
  size?: "sm" | "md" | "lg";
}) {
  const safeTone = Math.abs(tone) % EVENT_COVER_PALETTES.length;
  const motif = resolveEventMotif(category, eventCode, title);

  if (size === "sm") {
    return (
      <div
        className={`poster-cover poster-cover-sm tone-${safeTone}`}
        style={{ background: EVENT_COVER_PALETTES[safeTone] }}
        aria-hidden="true"
      >
        <span className="poster-cover-sm-icon">
          <EventCategoryIcon motif={motif} size={22} strokeWidth={1.9} />
        </span>
      </div>
    );
  }

  return (
    <div
      className={`poster-cover poster-cover-${size} tone-${safeTone}`}
      style={{ background: EVENT_COVER_PALETTES[safeTone] }}
      aria-hidden="true"
    >
      <span className="event-art-glow" />
      <MotifIllustration motif={motif} />
    </div>
  );
}
