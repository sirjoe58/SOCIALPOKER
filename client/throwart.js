/* Sprite SVG cartoon dei lanciabili (v1.24): contorno scuro spesso, colori pieni con sfumatura, riflessi bianchi.
   Ogni voce e' un SVG 64x64 pronto da inserire. Le parti animate usano classi .ta-* definite in style.css. */
(function () {
  'use strict';
  const K = '#2a1a12';                                              // colore del contorno
  const O = `stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const T = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;   // contorno fine
  const lg = (id, a, b, h) => `<linearGradient id="${id}" x1="0" y1="0" x2="${h ? 1 : 0}" y2="${h ? 0 : 1}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const rg = (id, a, b, cx = .35, cy = .3) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".85"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
  const sh = (x, y, rx, ry, rot = 0, o = .6) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}" transform="rotate(${rot} ${x} ${y})"/>`;
  const sv = (body, defs) => `<svg viewBox="0 0 64 64">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
  const eyes = (x1, x2, y, r = 3) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="#fff" ${T}/><circle cx="${x2}" cy="${y}" r="${r}" fill="#fff" ${T}/><circle cx="${x1 + .6}" cy="${y + .6}" r="${r * .45}" fill="${K}"/><circle cx="${x2 + .6}" cy="${y + .6}" r="${r * .45}" fill="${K}"/>`;

  const A = {};

  A.bomba = sv(`<path d="M34 12 C38 4 46 6 48 2" fill="none" stroke="#8a6a3a" stroke-width="3.4" stroke-linecap="round"/><path d="M46 1 l2 -3 l1 3 l3 0 l-2 2 l1 3 l-3 -1 l-3 2 l1 -3z" fill="#ffd54a" ${T}/>
    <circle cx="30" cy="38" r="22" fill="url(#bb1)" ${O}/><rect x="22" y="12" width="16" height="9" rx="3" fill="#59616d" ${O}/>${sh(21, 30, 5, 8, 30, .5)}<circle cx="39" cy="46" r="3" fill="#fff" opacity=".18"/>`,
    rg('bb1', '#6b7380', '#15171c'));

  A.mitra = sv(`<path d="M6 26 H40 V34 H6Z" fill="#5a6270" ${O}/><path d="M38 22 H60 V36 H38Z" fill="url(#mt1)" ${O}/><path d="M44 36 L42 54 H52 L54 36Z" fill="#3a2f28" ${O}/><path d="M28 34 L26 52 H36 L36 34Z" fill="#46505e" ${O}/><circle cx="22" cy="44" r="9" fill="#46505e" ${O}/><circle cx="22" cy="44" r="3.5" fill="#ffd54a" ${T}/><path d="M2 28 H8 V32 H2Z" fill="#ffb300" ${T}/><path d="M42 26 H58" stroke="#fff" stroke-width="2" opacity=".35"/>`,
    lg('mt1', '#8b94a3', '#434b58'));

  A.dinamite = sv(`<path d="M32 12 C34 6 40 8 40 2" fill="none" stroke="#8a6a3a" stroke-width="3" stroke-linecap="round"/><path d="M40 -1 l2 3 l3 -2 l-1 4 l3 1 l-4 1 l0 3 l-3 -3 l-3 2z" fill="#ffd54a" ${T} transform="translate(0 3)"/>
    <rect x="9" y="14" width="14" height="42" rx="5" fill="url(#dn1)" ${O}/><rect x="25" y="12" width="14" height="44" rx="5" fill="url(#dn1)" ${O}/><rect x="41" y="14" width="14" height="42" rx="5" fill="url(#dn1)" ${O}/>
    <rect x="5" y="28" width="54" height="11" rx="3" fill="#f6efd8" ${O}/><path d="M12 31 h6 M12 36 h10 M30 31 h8 M44 33 h8" stroke="#8a7a50" stroke-width="2" stroke-linecap="round"/>${sh(15, 22, 2, 4, 0, .5)}${sh(31, 20, 2, 4, 0, .5)}`,
    lg('dn1', '#ff6a55', '#b3180c', true));

  A.pomodoro = sv(`<ellipse cx="32" cy="35" rx="26" ry="23" fill="url(#po1)" ${O}/><path d="M32 17l-5 6-9-2 6 7-4 7 8-3 4 6 4-6 8 3-4-7 6-7-9 2z" fill="#4fb23a" ${O} transform="translate(0 -3) scale(1)"/><path d="M31 8c0 3 0 6 1 9" stroke="#2b6a1c" stroke-width="4" fill="none" stroke-linecap="round"/>${sh(16, 34, 4.5, 8, 22, .6)}`,
    rg('po1', '#ff7a6b', '#b01a0c'));

  A.uovo = sv(`<path d="M32 4 C48 4 56 28 56 40 C56 54 46 61 32 61 C18 61 8 54 8 40 C8 28 16 4 32 4Z" fill="url(#uo1)" ${O}/><path d="M24 30 l5 6 l-4 5 l6 6" fill="none" stroke="#a37a3c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${sh(20, 26, 4, 9, 20, .65)}<circle cx="44" cy="48" r="2.5" fill="#c9a060" opacity=".6"/>`,
    rg('uo1', '#fff7e3', '#e0c089'));

  A.torta = sv(`<path d="M6 40 H58 V54 C58 58 6 58 6 54Z" fill="#c97a4a" ${O}/><path d="M8 28 H56 V42 H8Z" fill="#ffe3ef" ${O}/><path d="M8 28 C8 20 56 20 56 28 C56 36 50 36 48 31 C46 38 40 38 38 31 C36 38 30 38 28 31 C26 37 20 37 18 31 C16 36 10 36 8 28Z" fill="#fff" ${O}/><rect x="16" y="12" width="6" height="12" rx="2" fill="#4cc9f0" ${T}/><rect x="29" y="10" width="6" height="14" rx="2" fill="#ff6fa5" ${T}/><rect x="42" y="12" width="6" height="12" rx="2" fill="#ffd54a" ${T}/><path d="M19 11 q-3-6 0-8 q3 3 0 8z M32 9 q-3-6 0-8 q3 3 0 8z M45 11 q-3-6 0-8 q3 3 0 8z" fill="#ff8a1f" ${T}/><circle cx="14" cy="47" r="2.5" fill="#d11f3b" ${T}/><circle cx="32" cy="48" r="2.5" fill="#d11f3b" ${T}/><circle cx="50" cy="47" r="2.5" fill="#d11f3b" ${T}/>`);

  A.banana = sv(`<path d="M8 20 C10 46 30 60 56 46 C58 43 56 40 52 42 C32 50 20 38 18 14 C16 8 8 10 8 20Z" fill="url(#ba1)" ${O}/><path d="M10 14 C10 10 16 8 18 14 L15 17Z" fill="#7a5a2a" ${T}/><path d="M54 43 L60 40 L58 48 L52 49Z" fill="#6b4a22" ${T}/><path d="M16 22 C20 38 30 46 46 45" fill="none" stroke="#fff6a8" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>`,
    lg('ba1', '#ffe85a', '#e7ab1c', true));

  A.cacca = sv(`<path d="M12 54 C2 54 2 40 14 38 C10 28 20 22 28 24 C26 14 36 6 42 12 C46 8 52 14 48 22 C58 22 60 36 52 40 C62 44 58 56 48 56Z" fill="url(#ca1)" ${O}/><path d="M16 44 C26 50 40 50 50 44" fill="none" stroke="#3b2210" stroke-width="2" opacity=".45" stroke-linecap="round"/>${eyes(26, 40, 38, 4)}<path d="M28 47 q5 4 10 0" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>${sh(18, 32, 3, 5, 30, .45)}`,
    lg('ca1', '#a86a3a', '#5e3414', true));

  A.scarpa = sv(`<path d="M4 38 C4 28 12 18 20 18 L28 24 C34 24 40 28 44 32 L54 34 C60 36 62 42 60 48 C60 52 56 54 52 54 H8 C4 54 4 46 4 38Z" fill="url(#sc1)" ${O}/><path d="M4 48 H62 V54 C62 57 4 57 4 54Z" fill="#fff" ${O}/><path d="M20 18 L28 24" stroke="${K}" stroke-width="3"/><path d="M26 28 l5 4 M31 25 l5 4 M36 28 l4 3" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M8 40 C16 44 28 44 40 38" fill="none" stroke="#fff" stroke-width="3" opacity=".7" stroke-linecap="round"/>${sh(14, 28, 3, 6, 40, .5)}`,
    lg('sc1', '#ff7a6b', '#c9301f', true));

  A.pugno = sv(`<path d="M16 22 C16 10 30 4 42 8 C54 12 58 26 54 38 C52 46 46 50 40 50 V58 H18 V46 C10 42 10 30 16 22Z" fill="url(#pu1)" ${O}/><rect x="16" y="46" width="26" height="14" rx="3" fill="#f2f2f2" ${O}/><path d="M16 53 H42" stroke="#c9c9c9" stroke-width="2"/><path d="M14 30 C22 34 24 38 22 46" fill="none" stroke="#7a0f12" stroke-width="2.6" stroke-linecap="round"/><path d="M20 20 C20 14 28 10 36 12" fill="none" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/><path d="M46 30 C50 28 52 24 50 20" fill="none" stroke="#7a0f12" stroke-width="2.4" stroke-linecap="round"/>`,
    rg('pu1', '#ff6a6a', '#b0141c'));

  A.pizza = sv(`<path d="M32 60 L6 14 C20 4 44 4 58 14Z" fill="#ffc94d" ${O}/><path d="M6 14 C20 4 44 4 58 14 C58 20 54 20 52 18 C40 12 24 12 12 18 C10 20 6 20 6 14Z" fill="#e0953a" ${O}/><circle cx="24" cy="24" r="5.2" fill="#d6322a" ${T}/><circle cx="40" cy="26" r="5.2" fill="#d6322a" ${T}/><circle cx="32" cy="40" r="5" fill="#d6322a" ${T}/><path d="M18 30 q2 2 4 0 M36 18 q2 2 4 0 M30 28 q2 2 4 0" fill="none" stroke="#fff6c2" stroke-width="2.4" stroke-linecap="round"/><circle cx="23" cy="23" r="1.4" fill="#fff" opacity=".6"/>`);

  A.birra = sv(`<path d="M10 22 H44 V54 C44 58 40 60 36 60 H18 C14 60 10 58 10 54Z" fill="url(#bi1)" ${O}/><path d="M44 28 H52 C58 28 58 48 50 48 H44" fill="none" ${O}/><path d="M8 24 C4 12 16 6 22 12 C24 4 36 4 38 12 C46 8 52 18 46 24Z" fill="#fff" ${O}/><path d="M17 30 V52 M26 30 V52 M35 30 V52" stroke="#fff" stroke-width="2.6" opacity=".45" stroke-linecap="round"/><circle cx="20" cy="40" r="1.6" fill="#fff" opacity=".7"/><circle cx="30" cy="46" r="1.6" fill="#fff" opacity=".7"/>`,
    lg('bi1', '#ffcd45', '#d68a12', true));

  A.rosa = sv(`<path d="M32 36 C30 46 36 54 31 62" fill="none" stroke="#2a7a2e" stroke-width="5" stroke-linecap="round"/><path d="M33 50 C24 46 18 50 16 55 C26 58 31 56 33 50Z" fill="#43b34d" ${T}/><path d="M32 46 C40 42 46 46 48 51 C38 54 33 52 32 46Z" fill="#43b34d" ${T}/>
    <circle cx="32" cy="22" r="18" fill="url(#ro1)" ${O}/><path d="M32 22 m-8 0 a8 8 0 1 1 8 8 M32 22 m-3 0 a3 3 0 1 1 3 3 M20 14 C26 8 38 8 44 14" fill="none" stroke="#7a0818" stroke-width="2.4" stroke-linecap="round"/>${sh(24, 12, 4, 2.4, -20, .5)}`,
    rg('ro1', '#ff7a8a', '#c01030'));

  A.bacio = sv(`<path d="M3 32 C12 14 24 18 32 22 C40 18 52 14 61 32 C52 52 40 52 32 54 C24 52 12 52 3 32Z" fill="url(#ba2)" ${O}/><path d="M6 33 C20 28 44 28 58 33" fill="none" stroke="#7a0f26" stroke-width="3" stroke-linecap="round"/>${sh(20, 25, 7, 2.4, -10, .6)}${sh(44, 25, 6, 2.2, 10, .5)}<path d="M52 8 l2 5 l5 1 l-4 3 l1 5 l-4 -3 l-4 3 l1 -5 l-4 -3 l5 -1z" fill="#ffb3cf" ${T} transform="translate(-6 -2) scale(.8)"/>`,
    lg('ba2', '#ff5a86', '#c9154a', true));

  A.spaghetti = sv(`<ellipse cx="32" cy="46" rx="29" ry="12" fill="#f4f7fb" ${O}/><ellipse cx="32" cy="44" rx="21" ry="7.5" fill="#e6ebf2" ${T}/><path d="M12 40 C14 14 30 8 32 26 C36 8 52 14 52 38 C46 46 18 46 12 40Z" fill="url(#sp1)" ${O}/><path d="M18 36 C20 22 28 20 30 34 M34 34 C36 20 44 22 46 34" fill="none" stroke="#fff0b3" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><circle cx="26" cy="24" r="5" fill="#d6322a" ${T}/><circle cx="40" cy="28" r="4.2" fill="#d6322a" ${T}/><path d="M32 18 q4 -6 8 -2 q-3 5 -8 2z" fill="#3fa94a" ${T}/>`,
    lg('sp1', '#ffd86a', '#e29a2a', true));

  A.gelato = sv(`<path d="M20 34 L32 62 L44 34Z" fill="url(#ge1)" ${O}/><path d="M24 40 L40 44 M27 48 L38 52 M23 36 L36 40" stroke="#a8691f" stroke-width="2" opacity=".7" stroke-linecap="round"/><circle cx="22" cy="30" r="14" fill="url(#ge2)" ${O}/><circle cx="43" cy="30" r="13" fill="#ffe0a3" ${O}/><circle cx="32" cy="16" r="14" fill="url(#ge3)" ${O}/>${sh(27, 10, 4, 6, 30, .6)}<path d="M33 3 c0 -4 4 -6 6 -3 c-2 1 -3 3 -3 5z" fill="#d11f3b" ${T}/><circle cx="32" cy="4" r="4.4" fill="#d11f3b" ${T}/><rect x="20" y="30" width="2" height="5" rx="1" fill="#6b3a14"/><rect x="46" y="30" width="2" height="5" rx="1" fill="#6b3a14"/>`,
    lg('ge1', '#f4c26a', '#c98a2b', true) + rg('ge2', '#ffc6dc', '#ff8ab4') + rg('ge3', '#ffe9f1', '#ffb0cf'));

  A.anguria = sv(`<path d="M3 28 C6 52 58 52 61 28Z" fill="#2fa04a" ${O}/><path d="M5 28 C8 46 56 46 59 28Z" fill="#c8f0a0" ${T}/><path d="M7 28 C10 42 54 42 57 28Z" fill="url(#an1)"/><path d="M3 28 H61" stroke="${K}" stroke-width="3" stroke-linecap="round"/><g fill="${K}"><ellipse cx="22" cy="34" rx="1.8" ry="3" transform="rotate(-15 22 34)"/><ellipse cx="32" cy="38" rx="1.8" ry="3"/><ellipse cx="42" cy="34" rx="1.8" ry="3" transform="rotate(15 42 34)"/><ellipse cx="27" cy="31" rx="1.6" ry="2.6"/><ellipse cx="38" cy="31" rx="1.6" ry="2.6"/></g>${sh(16, 33, 5, 2, -20, .5)}`,
    lg('an1', '#ff6a78', '#e0263c', true));

  A.martello = sv(`<rect x="26" y="20" width="9" height="42" rx="3.5" transform="rotate(14 30 40)" fill="url(#ma1)" ${O}/><path d="M6 12 H46 C50 12 50 28 46 28 H6 C2 28 2 12 6 12Z" transform="rotate(14 26 20)" fill="url(#ma2)" ${O}/><path d="M12 17 H40" transform="rotate(14 26 20)" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>`,
    lg('ma1', '#d9984e', '#8a5420', false) + lg('ma2', '#b8c0cc', '#586270', true));

  A.padella = sv(`<ellipse cx="26" cy="32" rx="22" ry="20" fill="url(#pa1)" ${O}/><ellipse cx="26" cy="31" rx="16" ry="14" fill="#3c4048" ${T}/><path d="M46 28 L62 22 V30 L46 36Z" fill="#8a5a2e" ${O}/><circle cx="25" cy="31" r="9" fill="#fff" ${T}/><circle cx="25" cy="31" r="5" fill="#ffc72c" ${T}/>${sh(23, 29, 1.6, 2.4, 20, .8)}${sh(12, 22, 4, 2, -30, .35)}`,
    rg('pa1', '#8a919c', '#3a3f48'));

  A.ciabatta = sv(`<path d="M18 60 C6 56 6 28 16 12 C22 2 40 2 46 12 C54 26 50 54 40 60 C34 63 24 63 18 60Z" fill="url(#ci1)" ${O}/><path d="M17 56 C24 60 38 60 44 54" fill="none" stroke="#b8761a" stroke-width="2.4" opacity=".6" stroke-linecap="round"/><path d="M22 26 L31 42 L40 26" fill="none" stroke="#2a82c4" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 26 L31 42 L40 26" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/><circle cx="31" cy="43" r="3.4" fill="#fff" ${T}/>${sh(14, 24, 3, 8, 10, .5)}`,
    lg('ci1', '#ffe08a', '#e0a526', true));

  A.neve = sv(`<circle cx="32" cy="34" r="25" fill="url(#ne1)" ${O}/><path d="M12 40 C16 52 32 58 46 52" fill="none" stroke="#9cc8e8" stroke-width="3" opacity=".6" stroke-linecap="round"/>${sh(22, 24, 6, 9, 30, .85)}<g fill="#fff" ${T}><path d="M54 8 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2z" transform="translate(-4 0) scale(.9)"/></g><g stroke="#7fb8e6" stroke-width="2.4" stroke-linecap="round"><path d="M10 10 v6 M7 13 h6"/><path d="M56 50 v6 M53 53 h6"/></g>`,
    rg('ne1', '#ffffff', '#b9d8f2'));

  A.cuore = sv(`<path d="M32 58 C8 40 4 28 4 20 C4 8 22 4 32 18 C42 4 60 8 60 20 C60 28 56 40 32 58Z" fill="url(#cu1)" ${O}/>${sh(17, 18, 5, 9, 30, .65)}<path d="M8 6 l3 -4 M4 12 l-4 -2 M56 6 l-3 -4 M60 12 l4 -2" stroke="#ff9db8" stroke-width="3" stroke-linecap="round"/>`,
    rg('cu1', '#ff8aa8', '#d4113e'));

  A.caffe = sv(`<path d="M20 20 c-4 -4 4 -6 0 -10 M30 20 c-4 -4 4 -6 0 -12 M40 20 c-4 -4 4 -6 0 -10" fill="none" stroke="#c9d4e4" stroke-width="3" stroke-linecap="round"/><path d="M8 26 H46 V40 C46 52 38 58 27 58 C16 58 8 52 8 40Z" fill="url(#cf1)" ${O}/><path d="M46 30 H52 C60 30 60 46 50 46 H45" fill="none" ${O}/><ellipse cx="27" cy="27" rx="19" ry="4.6" fill="#6b3a1c" ${T}/><path d="M16 27 q5 -2 8 0 q4 2 8 0" fill="none" stroke="#e9c79a" stroke-width="2" opacity=".8" stroke-linecap="round"/><ellipse cx="5" cy="60" rx="0" ry="0"/>${sh(16, 44, 2.6, 7, 10, .5)}<ellipse cx="27" cy="61" rx="22" ry="2.4" fill="#fff" ${T} opacity=".9"/>`,
    lg('cf1', '#ffffff', '#c9d4e4', false));

  A.razzo = sv(`<path d="M32 2 C46 12 48 34 44 48 H20 C16 34 18 12 32 2Z" fill="url(#rz1)" ${O}/><circle cx="32" cy="26" r="7" fill="#7fd6ff" ${O}/>${sh(30, 24, 2, 3, 20, .8)}<path d="M20 36 L8 52 L8 38 C8 34 16 28 20 28Z" fill="#e0261b" ${O}/><path d="M44 36 L56 52 L56 38 C56 34 48 28 44 28Z" fill="#e0261b" ${O}/><rect x="22" y="46" width="20" height="6" rx="2" fill="#59616d" ${O}/><path d="M24 54 C26 60 30 62 32 64 C34 62 38 60 40 54Z" fill="#ffb300" ${T}/><path d="M28 54 C29 58 31 60 32 61 C33 60 35 58 36 54Z" fill="#fff3b0"/>`,
    lg('rz1', '#ffffff', '#c3cbd8', true));

  A.ragno = sv(`<g fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M22 30 L6 18 L2 28 M22 36 L4 38 L2 50 M24 42 L10 56 L12 62 M26 46 L22 62"/><path d="M42 30 L58 18 L62 28 M42 36 L60 38 L62 50 M40 42 L54 56 L52 62 M38 46 L42 62"/></g><ellipse cx="32" cy="44" rx="13" ry="14" fill="url(#rg1)" ${O}/><circle cx="32" cy="26" r="10" fill="#2f3138" ${O}/><circle cx="27" cy="24" r="4" fill="#fff" ${T}/><circle cx="37" cy="24" r="4" fill="#fff" ${T}/><circle cx="28" cy="25" r="1.8" fill="${K}"/><circle cx="36" cy="25" r="1.8" fill="${K}"/><path d="M28 31 q4 3 8 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M32 33 L26 44 L32 52 L38 44Z" fill="#d6322a" opacity=".85"/>`,
    rg('rg1', '#555a66', '#1a1c22'));

  A.sveglia = sv(`<path d="M10 16 C14 4 26 4 28 12Z M54 16 C50 4 38 4 36 12Z" fill="#ffd54a" ${O}/><path d="M14 54 L8 62 M50 54 L56 62" stroke="${K}" stroke-width="4.4" stroke-linecap="round"/><circle cx="32" cy="34" r="26" fill="url(#sv1)" ${O}/><circle cx="32" cy="34" r="19" fill="#fffbe9" ${O}/><path d="M32 22 V34 L42 40" fill="none" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/><circle cx="32" cy="34" r="2.6" fill="${K}"/><g stroke="${K}" stroke-width="2.4" stroke-linecap="round"><path d="M32 17 v3 M32 48 v3 M15 34 h3 M46 34 h3"/></g>${sh(16, 20, 3, 6, 40, .5)}`,
    rg('sv1', '#ff7a6a', '#b3150c'));

  A.fazzoletti = sv(`<path d="M20 28 C16 10 26 4 30 16 C32 4 44 4 44 28Z" fill="#fff" ${O}/><path d="M26 24 C27 14 30 12 31 18" fill="none" stroke="#c9d8e6" stroke-width="2" stroke-linecap="round"/><path d="M6 28 H58 L54 60 H10Z" fill="url(#fz1)" ${O}/><ellipse cx="32" cy="29" rx="14" ry="3.2" fill="#14507f" opacity=".7"/><path d="M14 36 C24 40 42 40 50 36" fill="none" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/><circle cx="32" cy="48" r="5" fill="#fff" opacity=".75"/>`,
    lg('fz1', '#7fd0ff', '#2a82c4', true));

  A.ferro = sv(`<path d="M8 34 C8 6 56 6 56 34 V52 H42 V34 C42 22 22 22 22 34 V52 H8Z" fill="url(#fe1)" ${O}/><rect x="8" y="42" width="14" height="10" fill="#e8ecf2" ${O}/><rect x="42" y="42" width="14" height="10" fill="#e8ecf2" ${O}/><path d="M14 30 C14 16 30 14 38 16" fill="none" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/><path d="M28 4 l-3 -4 M34 3 l0 -5 M40 4 l3 -4" stroke="#6cd0ff" stroke-width="2.6" stroke-linecap="round"/>`,
    lg('fe1', '#ff6a6a', '#b0141c', false));

  A.ghiaccio = sv(`<path d="M8 22 L20 8 H58 L46 22Z" fill="#f4fdff" ${O}/><path d="M58 8 V42 L46 56 V22Z" fill="#59b4e8" ${O}/><rect x="8" y="22" width="38" height="34" rx="3" fill="url(#gh1)" ${O}/>${sh(18, 32, 3, 9, 15, .75)}<path d="M14 48 L26 38" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/><g stroke="#aee8ff" stroke-width="2.4" stroke-linecap="round"><path d="M56 56 v6 M53 59 h6"/><path d="M4 8 v5 M1.5 10.5 h5"/></g>`,
    lg('gh1', '#e4f8ff', '#7ccbf5', true));

  A.fuochi = sv(`<path d="M32 38 V62" stroke="#8a5a2e" stroke-width="5" stroke-linecap="round"/><g stroke-linecap="round" stroke-width="3.6"><path d="M32 30 V6" stroke="#ff4fd8"/><path d="M32 30 L12 14" stroke="#ffd54a"/><path d="M32 30 L52 14" stroke="#4dd2ff"/><path d="M32 30 L6 30" stroke="#7dff6b"/><path d="M32 30 L58 30" stroke="#ff9f1c"/><path d="M32 30 L14 46" stroke="#c77dff"/><path d="M32 30 L50 46" stroke="#ff4d6d"/></g><circle cx="32" cy="30" r="6" fill="#fff" ${T}/><g fill="#fff" ${T}><circle cx="32" cy="5" r="2.6"/><circle cx="11" cy="13" r="2.6"/><circle cx="53" cy="13" r="2.6"/></g>`);

  A.secchio = sv(`<path d="M12 22 C12 2 52 2 52 22" fill="none" stroke="#3a4654" stroke-width="3.4" stroke-linecap="round"/><path d="M8 20 H56 L50 58 C50 61 14 61 14 58Z" fill="url(#sk1)" ${O}/><ellipse cx="32" cy="20" rx="24" ry="5" fill="#9fd8f5" ${O}/><path d="M16 30 L20 54 M32 28 V56 M48 30 L44 54" stroke="#fff" stroke-width="2.6" opacity=".4" stroke-linecap="round"/>${sh(16, 36, 2.6, 8, 8, .5)}`,
    lg('sk1', '#8fa4b8', '#6b7d8f', true).replace('<stop offset="0" stop-color="#8fa4b8"/>', '<stop offset="0" stop-color="#e3edf6"/>'));

  A.mattone = sv(`<path d="M4 24 L14 12 H62 L52 24Z" fill="#f09a74" ${O}/><path d="M62 12 V40 L52 52 V24Z" fill="#8a2f14" ${O}/><rect x="4" y="24" width="48" height="28" rx="2" fill="url(#mo1)" ${O}/><path d="M12 33 h8 M28 33 h12 M20 42 h12 M38 42 h8" stroke="#7a2410" stroke-width="2.4" stroke-linecap="round" opacity=".6"/><path d="M8 28 H48" stroke="#fff" stroke-width="2.4" opacity=".35" stroke-linecap="round"/>`,
    lg('mo1', '#e8744a', '#a73a1c', true));

  A.bastone = sv(`<clipPath id="bs0"><path d="M22 62 V24 C22 10 30 6 38 6 C48 6 52 14 50 22 L42 22 C43 17 41 14 38 14 C34 14 31 17 31 24 V62Z"/></clipPath><g clip-path="url(#bs0)"><rect width="64" height="64" fill="#fff"/><g stroke="#e0262b" stroke-width="7.5"><path d="M10 66 L60 38 M10 56 L60 28 M10 46 L60 18 M10 36 L60 8 M10 26 L60 -2 M10 76 L60 48 M10 16 L60 -12"/></g></g><path d="M22 62 V24 C22 10 30 6 38 6 C48 6 52 14 50 22 L42 22 C43 17 41 14 38 14 C34 14 31 17 31 24 V62Z" fill="none" ${O}/><path d="M25 26 V50" stroke="#fff" stroke-width="2.4" opacity=".6" stroke-linecap="round"/>`);

  A.ferrocavallo = sv(`<path d="M8 6 V34 C8 62 56 62 56 34 V6 H42 V34 C42 46 22 46 22 34 V6Z" fill="url(#fc1)" ${O}/><g fill="${K}"><circle cx="15" cy="15" r="2.6"/><circle cx="15" cy="27" r="2.6"/><circle cx="49" cy="15" r="2.6"/><circle cx="49" cy="27" r="2.6"/><circle cx="20" cy="46" r="2.6"/><circle cx="44" cy="46" r="2.6"/></g><path d="M12 36 C14 52 30 56 40 54" fill="none" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>`,
    lg('fc1', '#e8ecf2', '#8a919c', true));

  A.crostata = sv(`<path d="M6 38 H58 L52 56 C51 60 13 60 12 56Z" fill="url(#cr1)" ${O}/><path d="M8 40 C4 28 12 20 18 24 C20 14 32 12 36 20 C44 14 56 20 54 30 C60 32 58 40 56 40Z" fill="#f2c274" ${O}/><path d="M12 28 L52 28 M16 34 L48 34 M24 20 L24 38 M34 18 L34 38 M44 20 L44 38" stroke="#b5762a" stroke-width="2.2" opacity=".8" stroke-linecap="round"/><circle cx="22" cy="31" r="3.2" fill="#d11f3b" ${T}/><circle cx="40" cy="31" r="3.2" fill="#d11f3b" ${T}/>`,
    lg('cr1', '#d8dde4', '#8a929c', true));

  /* ---- i quattro nuovi ---- */
  A.spazzatura = sv(`<g class="ta-lid"><path d="M12 14 H52 L50 20 H14Z" fill="url(#sz2)" ${O}/><path d="M26 14 C26 8 38 8 38 14" fill="none" ${O}/></g><path d="M14 20 H50 L46 58 C46 61 18 61 18 58Z" fill="url(#sz1)" ${O}/><path d="M23 26 L25 54 M32 26 V54 M41 26 L39 54" stroke="#2f6b3a" stroke-width="2.6" stroke-linecap="round" opacity=".55"/><path d="M22 20 C20 12 28 10 28 16 C32 10 42 12 38 20Z" fill="#ffe14d" ${T}/><path d="M40 20 l8 -9 l3 3 l-4 7z" fill="#e8dcc4" ${T}/><path d="M16 22 H48" stroke="#fff" stroke-width="2" opacity=".4"/>`,
    lg('sz1', '#5fc27a', '#2c7a44', true) + lg('sz2', '#7ad68f', '#34864c', true));

  A.pesce = sv(`<g class="ta-tail"><path d="M48 32 L62 18 C64 26 64 38 62 46Z" fill="#ff9a3c" ${O}/></g><path d="M20 10 L28 2 L38 10Z" fill="#ff9a3c" ${O}/><path d="M24 54 L32 62 L40 54Z" fill="#ff9a3c" ${O}/><path d="M2 32 C10 12 36 8 50 32 C36 56 10 52 2 32Z" fill="url(#pe1)" ${O}/><path d="M28 14 C34 26 34 38 28 50" fill="none" stroke="#e0701a" stroke-width="2.6" stroke-linecap="round" opacity=".7"/><path d="M36 18 C40 28 40 36 36 46" fill="none" stroke="#e0701a" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>${eyes(14, 14, 28, 0.1).slice(0, 0)}<circle cx="14" cy="28" r="5" fill="#fff" ${T}/><circle cx="15.2" cy="29" r="2.4" fill="${K}"/><path d="M5 38 q6 5 12 0" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/><path d="M42 40 C46 44 50 44 54 42" fill="none" stroke="#fff" stroke-width="2.4" opacity=".5" stroke-linecap="round"/>${sh(22, 20, 6, 2.4, -10, .6)}<path d="M12 56 q-2 4 0 6 q2 -2 0 -6z M52 54 q-2 4 0 6 q2 -2 0 -6z" fill="#7fd6ff" ${T}/>`,
    lg('pe1', '#ffb85c', '#f26a1c', true));

  A.maialino = sv(`<path d="M14 8 C6 6 4 18 12 24 C14 18 14 12 14 8Z" class="ta-ear l" fill="#ff9fb7" ${O}/><path d="M50 8 C58 6 60 18 52 24 C50 18 50 12 50 8Z" class="ta-ear r" fill="#ff9fb7" ${O}/><path d="M56 44 C62 40 60 32 55 36" class="ta-curl" fill="none" ${O}/><ellipse cx="32" cy="36" rx="25" ry="23" fill="url(#mi1)" ${O}/><ellipse cx="32" cy="43" rx="12" ry="9" fill="#ffb3c6" ${O}/><ellipse cx="27.5" cy="43" rx="2.4" ry="3.4" fill="#b83a64"/><ellipse cx="36.5" cy="43" rx="2.4" ry="3.4" fill="#b83a64"/>${eyes(21, 43, 29, 4.4)}<path d="M18 22 l6 2 M46 22 l-6 2" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/><circle cx="14" cy="38" r="3.4" fill="#ff7a9c" opacity=".55"/><circle cx="50" cy="38" r="3.4" fill="#ff7a9c" opacity=".55"/>${sh(20, 20, 5, 2.4, -20, .5)}<path d="M10 58 q4 -4 8 0 M46 58 q4 -4 8 0" fill="#ffb3c6" ${T}/>`,
    rg('mi1', '#ffd0dc', '#ff94b0'));

  A.gallina = sv(`<path d="M10 40 C2 36 4 24 10 26 C8 20 16 18 20 24 C26 16 42 18 46 28 C50 22 60 26 56 36 C56 52 44 60 32 60 C20 60 10 52 10 40Z" fill="url(#ga1)" ${O}/><g class="ta-wing"><path d="M20 38 C10 38 6 50 14 54 C24 56 32 50 30 42Z" fill="#f4f4ee" ${O}/><path d="M14 46 q6 2 10 -2" fill="none" stroke="#d6d6c8" stroke-width="2.2" stroke-linecap="round"/></g><path d="M40 8 C40 2 46 2 46 6 C48 2 54 4 52 10 C56 8 58 14 52 16 H42Z" fill="#e0261b" ${O}/><path d="M38 22 C34 14 40 10 46 12 C54 14 56 24 50 28 C44 30 40 28 38 22Z" fill="#fff" ${O}/><path d="M56 18 L64 22 L56 26Z" fill="#ffb300" ${O}/><path d="M50 28 C52 34 48 36 46 32Z" fill="#e0261b" ${T}/><circle cx="46" cy="19" r="3.4" fill="#fff" ${T}/><circle cx="46.8" cy="19.4" r="1.6" fill="${K}"/><path d="M26 60 v4 M36 60 v4" stroke="#ffb300" stroke-width="3" stroke-linecap="round"/>${sh(28, 30, 5, 2.4, -15, .5)}<path d="M8 30 C2 28 0 36 6 38" fill="#f4f4ee" ${T}/>`,
    lg('ga1', '#ffffff', '#dcdccf', true));

  window.THROWART = A;
})();
