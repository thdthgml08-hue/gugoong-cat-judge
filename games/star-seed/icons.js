// 그림 버튼에 쓰는 그림들 (전부 직접 그린 SVG)
const ICON = (() => {
  const s = b => `<svg viewBox="0 0 64 64" aria-hidden="true">${b}</svg>`;
  const tree = c => s(`<path d="M29 38h6l2 18H27z" fill="#a97458"/><circle cx="22" cy="32" r="13" fill="${c}"/><circle cx="42" cy="32" r="13" fill="${c}"/><circle cx="32" cy="21" r="15" fill="${c}"/><path d="M22 17a13 13 0 0 1 12-7" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".6"/><path d="M12 40a13 13 0 0 0 20 3 13 13 0 0 0 20-3 13 13 0 0 1-20-4 13 13 0 0 1-20 4z" fill="#2a2a60" opacity=".16"/>`);
  return {
    tree,
    warm: s('<g stroke="#ffc06a" stroke-width="5" stroke-linecap="round"><path d="M32 5v6M32 53v6M5 32h6M53 32h6M13 13l4 4M47 47l4 4M51 13l-4 4M17 47l-4 4"/></g><circle cx="32" cy="32" r="16" fill="#ff9d6c"/><path d="M22 29a11 11 0 0 1 9-8" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".7"/>'),
    sea: s('<path d="M32 5c9 12 19 20 19 33a19 19 0 0 1-38 0C13 25 23 17 32 5z" fill="#8fdcf2"/><path d="M13 38c5-5 9-5 13 0s8 5 12 0 9-4 13 0a19 19 0 0 1-38 0z" fill="#3f9fd6"/><path d="M22 30c1-4 3-7 6-11" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".8"/>'),
    air: s('<path d="M18 40a10 10 0 0 1 0-20 14 14 0 0 1 27-2 11 11 0 0 1 2 22z" fill="#fff"/><path d="M8 32a10 10 0 0 0 10 8h29a11 11 0 0 0 11-10 15 15 0 0 1-14 4 18 18 0 0 1-22 1 14 14 0 0 1-14-3z" fill="#c4d6f5"/><g stroke="#a7d5ff" stroke-width="4" stroke-linecap="round" fill="none"><path d="M12 48h26a5 5 0 1 1-4 8M46 48h7"/></g>'),
    wood: tree('#86d8b0'),
    life: s('<g fill="#ffb3a7"><ellipse cx="14" cy="28" rx="6" ry="8"/><ellipse cx="26" cy="17" rx="6.500" ry="9"/><ellipse cx="40" cy="17" rx="6.500" ry="9"/><ellipse cx="51" cy="28" rx="6" ry="8"/><path d="M32 30c9 0 16 10 16 17s-7 9-16 6c-9 3-16 1-16-6s7-17 16-17z"/></g>'),
    song: s('<path d="M24 14l28-6v8l-28 6z" fill="#ffd36e"/><path d="M26 16v32M50 11v31" stroke="#ffd36e" stroke-width="4.500"/><ellipse cx="19.500" cy="48" rx="9" ry="7" fill="#ffd36e"/><ellipse cx="43.500" cy="42" rx="9" ry="7" fill="#ffd36e"/><path d="M8 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ff9fc0"/>'),
    pick: s('<circle cx="32" cy="32" r="27" fill="#ffd9a8" opacity=".3"/><circle cx="32" cy="32" r="19" fill="#fff4dc"/><circle cx="25" cy="31" r="2.800" fill="#4a2c33"/><circle cx="39" cy="31" r="2.800" fill="#4a2c33"/><path d="M28 37q4 4 8 0" stroke="#4a2c33" stroke-width="2.500" stroke-linecap="round" fill="none"/><circle cx="20.500" cy="36" r="3" fill="#ffab9f"/><circle cx="43.500" cy="36" r="3" fill="#ffab9f"/>'),
    nova: s('<path d="M32 3l6 18 18-8-9 17 14 7-17 5 5 17-14-11-9 13-2-17-20 4 13-14L4 25l18-3z" fill="#ff9d6c"/><circle cx="32" cy="33" r="11" fill="#fff0c4"/>'),
    lite: s('<path d="M32 4l7 21 21 7-21 7-7 21-7-21-21-7 21-7z" fill="#ffe29a"/>'),
    land: s('<path d="M4 50c12-14 20-14 29-5 8-8 17-8 27 5v8H4z" fill="#86d8b0"/><path d="M32 6v24M22 21l10 11 10-11" stroke="#ffd9a8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'),
    cell: s('<circle cx="32" cy="32" r="25" fill="#ffc2d2" opacity=".55"/><circle cx="35" cy="34" r="9" fill="#f08fab"/><ellipse cx="22" cy="20" rx="6" ry="4" fill="#fff"/>'),
    green: s('<circle cx="28" cy="36" r="21" fill="#8fe0a8" opacity=".65"/><circle cx="30" cy="38" r="8" fill="#4fb878"/><circle cx="50" cy="16" r="7" fill="none" stroke="#bfe8ff" stroke-width="3.500"/><circle cx="57" cy="33" r="4" fill="#bfe8ff"/>'),
    time: s('<circle cx="32" cy="32" r="24" fill="#fff4dc"/><path d="M32 17v16l11 7" stroke="#5a4a78" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M50 47a24 24 0 0 1-36 0" stroke="#ffb08a" stroke-width="5" stroke-linecap="round" fill="none"/>'),
    soup: s('<path d="M6 30h52c0 16-11 26-26 26S6 46 6 30z" fill="#6fb8e8"/><ellipse cx="32" cy="30" rx="26" ry="8" fill="#a8e0f5"/><circle cx="22" cy="29" r="5" fill="#737a94"/><circle cx="32" cy="31" r="5" fill="#ff8078"/><circle cx="42" cy="28" r="4" fill="#fff"/><path d="M22 16c-3-4 3-6 0-10M34 17c-3-4 3-6 0-10M45 16c-3-4 3-6 0-10" stroke="#ffd9a8" stroke-width="3.500" stroke-linecap="round" fill="none"/>'),
    plan: s('<ellipse cx="32" cy="34" rx="27" ry="14" fill="none" stroke="#a7d5ff" stroke-width="4"/><circle cx="30" cy="32" r="10" fill="#ffd873"/><circle cx="53" cy="26" r="7" fill="#86d8b0"/>'),
    fly: s('<circle cx="42" cy="21" r="17" fill="#ffd9a8" opacity=".35"/><circle cx="42" cy="21" r="10" fill="#fff4dc"/><path d="M33 31C24 38 26 46 16 50 12 52 8 53 5 58" stroke="#ffc3a3" stroke-width="5.500" stroke-linecap="round" fill="none"/>'),
  };
})();
