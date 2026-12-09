(function () {
  "use strict";

  const GZ = (window.GameZone = window.GameZone || {});

  const AVATARS = [
    {
      id: "cyber",
      label: "Cyber Visor",
      svg: `<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="12" fill="#0F172A"/><circle cx="20" cy="18" r="10" fill="#1E293B" stroke="#38BDF8" stroke-width="2"/><rect x="12" y="15" width="16" height="5" rx="2.5" fill="#38BDF8"/><path d="M10 34c1.8-5.2 5.6-7.5 10-7.5s8.2 2.3 10 7.5" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round"/></svg>`
    },
    {
      id: "emerald",
      label: "Viper Pulse",
      svg: `<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="12" fill="#071915"/><polygon points="20,7 31,14 31,26 20,33 9,26 9,14" fill="#0F2D25" stroke="#10B981" stroke-width="2"/><circle cx="16.5" cy="18.5" r="2" fill="#34D399"/><circle cx="23.5" cy="18.5" r="2" fill="#34D399"/><path d="M15.5 24.5h9" stroke="#34D399" stroke-width="2" stroke-linecap="round"/></svg>`
    },
    {
      id: "amber",
      label: "Solar Crown",
      svg: `<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="12" fill="#1C1407"/><path d="m10 27 2-12 8 5 8-5 2 12H10Z" fill="#452707" stroke="#F59E0B" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="12" r="2.2" fill="#FBBF24"/><circle cx="11" cy="13" r="1.8" fill="#FBBF24"/><circle cx="29" cy="13" r="1.8" fill="#FBBF24"/></svg>`
    },
    {
      id: "rose",
      label: "Arcade Ace",
      svg: `<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="12" fill="#1F0B14"/><circle cx="20" cy="20" r="11" fill="#3B1023" stroke="#F43F5E" stroke-width="2"/><path d="m20 12 2.4 5 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8L20 12Z" fill="#FB7185"/></svg>`
    },
    {
      id: "violet",
      label: "Nebula Bot",
      svg: `<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="12" fill="#160F29"/><rect x="10" y="12" width="20" height="17" rx="5" fill="#2A1D4D" stroke="#8B5CF6" stroke-width="2"/><path d="M20 7v5" stroke="#A78BFA" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="20" r="2" fill="#C4B5FD"/><circle cx="24" cy="20" r="2" fill="#C4B5FD"/><path d="M16 25h8" stroke="#A78BFA" stroke-width="2" stroke-linecap="round"/></svg>`
    },
    {
      id: "indigo",
      label: "Prism Knight",
      svg: `<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="12" fill="#0E1428"/><path d="M20 7 32 14v9c0 6.5-5.2 10.6-12 12-6.8-1.4-12-5.5-12-12v-9L20 7Z" fill="#1B254B" stroke="#6366F1" stroke-width="2"/><path d="M20 13v14M14 20h12" stroke="#818CF8" stroke-width="2.2" stroke-linecap="round"/></svg>`
    }
  ];

  const GAME_THUMBNAILS = {
    snake: `
      <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="thumb-svg">
        <rect width="320" height="160" fill="#091318"/>
        <g opacity="0.18" stroke="#10B981" stroke-width="1">
          <path d="M40 0v160M80 0v160M120 0v160M160 0v160M200 0v160M240 0v160M280 0v160"/>
          <path d="M0 32h320M0 64h320M0 96h320M0 128h320"/>
        </g>
        <path d="M60 112h64v-32h64V48h44" stroke="#10B981" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" opacity="0.25"/>
        <path d="M60 112h64v-32h64V48h44" stroke="#34D399" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="224" y="39" width="18" height="18" rx="6" fill="#6EE7B7"/>
        <circle cx="236" cy="45" r="2.2" fill="#064E3B"/>
        <circle cx="236" cy="51" r="2.2" fill="#064E3B"/>
        <circle cx="268" cy="108" r="13" fill="#F43F5E" opacity="0.24"/>
        <circle cx="268" cy="108" r="7" fill="#FB7185"/>
        <circle cx="102" cy="48" r="9" fill="#FBBF24" opacity="0.26"/>
        <circle cx="102" cy="48" r="4.5" fill="#FCD34D"/>
      </svg>`,
    brickbreaker: `
      <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="thumb-svg">
        <rect width="320" height="160" fill="#130D21"/>
        <rect x="28" y="24" width="58" height="16" rx="4" fill="#F43F5E"/>
        <rect x="94" y="24" width="58" height="16" rx="4" fill="#FB923C"/>
        <rect x="160" y="24" width="58" height="16" rx="4" fill="#FBBF24"/>
        <rect x="226" y="24" width="58" height="16" rx="4" fill="#34D399"/>
        <rect x="28" y="46" width="58" height="16" rx="4" fill="#38BDF8"/>
        <rect x="94" y="46" width="58" height="16" rx="4" fill="#8B5CF6"/>
        <rect x="226" y="46" width="58" height="16" rx="4" fill="#F472B6"/>
        <rect x="94" y="68" width="58" height="16" rx="4" fill="#38BDF8" opacity="0.7"/>
        <rect x="160" y="68" width="58" height="16" rx="4" fill="#A78BFA" opacity="0.7"/>
        <path d="M168 126 196 86l-10-14" stroke="#38BDF8" stroke-width="2" stroke-dasharray="4 4" opacity="0.6"/>
        <circle cx="196" cy="86" r="10" fill="#38BDF8" opacity="0.25"/>
        <circle cx="196" cy="86" r="5.5" fill="#E0F2FE"/>
        <rect x="114" y="132" width="92" height="12" rx="6" fill="url(#bb-pad)"/>
        <defs>
          <linearGradient id="bb-pad" x1="114" y1="132" x2="206" y2="132" gradientUnits="userSpaceOnUse">
            <stop stop-color="#38BDF8"/><stop offset="1" stop-color="#8B5CF6"/>
          </linearGradient>
        </defs>
      </svg>`,
    game2048: `
      <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="thumb-svg">
        <rect width="320" height="160" fill="#171310"/>
        <rect x="86" y="16" width="148" height="128" rx="14" fill="#231D18" stroke="#44382E" stroke-width="2"/>
        <rect x="96" y="26" width="38" height="32" rx="6" fill="#3B3129"/>
        <text x="115" y="47" text-anchor="middle" fill="#D6C7B8" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="14">4</text>
        <rect x="141" y="26" width="38" height="32" rx="6" fill="#F59E0B"/>
        <text x="160" y="47" text-anchor="middle" fill="#0B0F19" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="14">64</text>
        <rect x="186" y="26" width="38" height="32" rx="6" fill="#FB923C"/>
        <text x="205" y="47" text-anchor="middle" fill="#0B0F19" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="13">16</text>
        <rect x="96" y="64" width="38" height="32" rx="6" fill="#EF4444"/>
        <text x="115" y="85" text-anchor="middle" fill="#FFFFFF" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="13">128</text>
        <rect x="141" y="64" width="83" height="70" rx="8" fill="#FBBF24"/>
        <text x="182.5" y="106" text-anchor="middle" fill="#0B0F19" font-family="Space Grotesk,sans-serif" font-weight="800" font-size="22">2048</text>
        <rect x="96" y="102" width="38" height="32" rx="6" fill="#524438"/>
        <text x="115" y="123" text-anchor="middle" fill="#E7D8C9" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="14">8</text>
      </svg>`,
    memory: `
      <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="thumb-svg">
        <rect width="320" height="160" fill="#101223"/>
        <rect x="64" y="24" width="54" height="50" rx="8" fill="#1E2547" stroke="#6366F1" stroke-width="2"/>
        <path d="M91 39v20M81 49h20" stroke="#818CF8" stroke-width="3" stroke-linecap="round" opacity="0.45"/>
        <rect x="133" y="24" width="54" height="50" rx="8" fill="#1E1B4B" stroke="#38BDF8" stroke-width="2"/>
        <path d="m160 36 3.5 7.5 8 1.2-5.8 5.6 1.4 8-7.1-3.8-7.1 3.8 1.4-8-5.8-5.6 8-1.2L160 36Z" fill="#38BDF8"/>
        <rect x="202" y="24" width="54" height="50" rx="8" fill="#1E2547" stroke="#6366F1" stroke-width="2"/>
        <circle cx="229" cy="49" r="9" stroke="#818CF8" stroke-width="2.5" opacity="0.45"/>
        <rect x="64" y="86" width="54" height="50" rx="8" fill="#1E1B4B" stroke="#38BDF8" stroke-width="2"/>
        <path d="m91 98 3.5 7.5 8 1.2-5.8 5.6 1.4 8-7.1-3.8-7.1 3.8 1.4-8-5.8-5.6 8-1.2L91 98Z" fill="#38BDF8"/>
        <rect x="133" y="86" width="54" height="50" rx="8" fill="#1E2547" stroke="#6366F1" stroke-width="2"/>
        <rect x="202" y="86" width="54" height="50" rx="8" fill="#182C2E" stroke="#10B981" stroke-width="2"/>
        <path d="m222 111 5 5 10-11" stroke="#34D399" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
    tictactoe: `
      <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="thumb-svg">
        <rect width="320" height="160" fill="#0B1322"/>
        <path d="M138 24v112M182 24v112M96 60h128M96 100h128" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
        <path d="m108 32 18 18m0-18-18 18" stroke="#38BDF8" stroke-width="4.5" stroke-linecap="round"/>
        <path d="m151 71 18 18m0-18-18 18" stroke="#38BDF8" stroke-width="4.5" stroke-linecap="round"/>
        <path d="m194 110 18 18m0-18-18 18" stroke="#38BDF8" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="203" cy="41" r="10" stroke="#F43F5E" stroke-width="4.5"/>
        <circle cx="117" cy="119" r="10" stroke="#F43F5E" stroke-width="4.5"/>
        <path d="m104 28 112 104" stroke="#38BDF8" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
      </svg>`,
    rps: `
      <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="thumb-svg">
        <rect width="320" height="160" fill="#17101C"/>
        <circle cx="84" cy="80" r="34" fill="#2A1B36" stroke="#F59E0B" stroke-width="2.5"/>
        <rect x="69" y="67" width="30" height="26" rx="10" fill="#FBBF24"/>
        <text x="160" y="88" text-anchor="middle" fill="#94A3B8" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="18">VS</text>
        <circle cx="236" cy="80" r="34" fill="#1C273D" stroke="#38BDF8" stroke-width="2.5"/>
        <path d="m226 67 20 26m0-26-20 26" stroke="#38BDF8" stroke-width="5" stroke-linecap="round"/>
        <circle cx="225" cy="92" r="5" stroke="#38BDF8" stroke-width="3"/>
        <circle cx="247" cy="92" r="5" stroke="#38BDF8" stroke-width="3"/>
      </svg>`,
    quiz: `
      <svg viewBox="0 0 320 160" fill="none" xmlns="http://www.w3.org/2000/svg" class="thumb-svg">
        <rect width="320" height="160" fill="#0F172A"/>
        <rect x="52" y="24" width="216" height="44" rx="10" fill="#1E293B" stroke="#8B5CF6" stroke-width="2"/>
        <text x="160" y="52" text-anchor="middle" fill="#E2E8F0" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="18">? TRIVIA BLITZ</text>
        <rect x="52" y="80" width="102" height="24" rx="6" fill="#1E293B" stroke="#334155"/>
        <rect x="166" y="80" width="102" height="24" rx="6" fill="#064E3B" stroke="#10B981" stroke-width="2"/>
        <rect x="52" y="112" width="102" height="24" rx="6" fill="#1E293B" stroke="#334155"/>
        <rect x="166" y="112" width="102" height="24" rx="6" fill="#1E293B" stroke="#334155"/>
      </svg>`
  };

  GZ.artwork = {
    AVATARS,
    getAvatarSvg(id) {
      return (AVATARS.find((a) => a.id === id) || AVATARS[0]).svg;
    },
    getGameThumbnail(id) {
      return GAME_THUMBNAILS[id] || "";
    }
  };
})();
