/* =========================================================
   somewhere between memories and letting go — digital diary
   Pure HTML + CSS + JavaScript. No framework, no paid API.

   Bagian 1 : utilitas, 6 palette cuaca, langit & kanvas
   Bagian 2 : dunia pixel statis + objek animasi
   Bagian 3 : render 6 cuaca, crossfade 2 detik, loop 60 detik
   Bagian 4 : antarmuka, musik, fullscreen & inisialisasi
   ========================================================= */

(() => {
  'use strict';

  /* =======================================================
     BAGIAN 1 — UTILITAS, CUACA & PALETTE
     ======================================================= */

  const ART_W = 270;
  const ART_H = 480;
  const HORIZON = 304;
  const TAU = Math.PI * 2;
  const FRAME_MS = 1000 / 30;

  // 6 cuaca × 10 detik; 2 detik pertama tiap cuaca adalah crossfade masuk.
  const SCENE_MS = 10000;
  const FADE_MS = 2000;
  const CYCLE_MS = SCENE_MS * 6;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const fract = (v) => v - Math.floor(v);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7 + 17.3) * 43758.5453123;
    return n - Math.floor(n);
  }

  const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  };

  const mixRgb = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];

  const css = (c, a = 1) => {
    const r = Math.round(clamp(c[0], 0, 255));
    const g = Math.round(clamp(c[1], 0, 255));
    const b = Math.round(clamp(c[2], 0, 255));
    return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
  };

  // ----- warna dasar (dipakai sebagai default seluruh cuaca) --------------

  const BASE_PALETTE = {
    cloudHi: '#fffbf2', cloudBody: '#eaf2f8', cloudShadow: '#b3c9e2', cloudWarm: '#ffe8c2',
    sunCore: '#fffbe6', sunMid: '#fff2bf', sunEdge: '#ffdd94', sunHalo: '#ffe9b0',
    star: '#fffbe8', bird: '#48618a',
    moon: '#f8f1dc', moonShade: '#d7d4ce', moonCrater: '#bdbfcf', moonHalo: '#bfd0ff',
    mountainFar: '#8ba9cb', mountainFarShade: '#7392b8', mountainRim: '#f3e8c6',
    snowCap: '#f8fbff', snowCapShade: '#bdd3e8',
    cityBody: '#7f9bbd', cityEdge: '#a8c0d9', windowLit: '#fff0b8', cityHaze: '#e3ecd8',
    hillMid: '#6f9a8d', hillTree: '#477a6b',
    meadowFar: '#a9c57f', meadow2: '#93b86f', meadow3: '#7aa663', meadow4: '#639257', meadow5: '#4d7d4e',
    meadowRim: '#f7e6a9', fieldLine: '#d4d58e', cropA: '#c7cf7d', cropB: '#aabd70',
    path: '#b99a78', pathLight: '#dec19b', pathShade: '#8d7662',
    hay: '#c6a25f', hayLight: '#efcd88', hayDark: '#8b6c4a', fence: '#6a4b3f', fenceLight: '#e6b98a',
    barkMid: '#7a5a49', barkBase: '#5c423a', barkDark: '#3b2b31', barkRim: '#f0c185',
    rope: '#8d7150', ropeShade: '#55433c', seatWood: '#b07b4d', seatLight: '#f0bc7e',
    leafDeep: '#1c3a3a', leafBase: '#285249', leafMid: '#3a6a54', leafLight: '#5b8f66',
    leafRim: '#b9d284', leafGlint: '#f8eaa4',
    flowerPink: '#ffc2cc', flowerCream: '#fff1cf', flowerLilac: '#d5c4ff', flowerYellow: '#ffe27a',
    flowerCoral: '#ffad9f', flowerCenter: '#ffe58f', stem: '#4d8055',
    firefly: '#fff1a8', fireflyWarm: '#ffd08a', shadow: '#1c2e3e',
    grassWarmLight: '#f0e3a0', grassDeep: '#2a5348',
    rainCol: '#d8e8ff', rainColFar: '#9fb6d6',
    puddle: '#a9c9e6', puddleHi: '#e2f2ff', puddleDeep: '#6f98bd',
    snowCol: '#ffffff', snowShade: '#d3e3f3', snowDeep: '#9db9d6', mist: '#e9f1df',
  };

  const WEATHER_DEFS = [
    {
      id: 'sunny',
      label: 'cerah',
      wind: 0.72,
      cloudSpeed: 1.0,
      leafCount: 9,
      sky: [
        [0.0, '#3d73b4'], [0.16, '#4f87c6'], [0.32, '#6ba3da'], [0.48, '#8fc0e8'],
        [0.60, '#b6d9ef'], [0.68, '#d7e8e9'], [0.76, '#e9eed7'], [1.0, '#f2edd5'],
      ],
      palette: {},
      clouds: [
        { sprite: 0, x: 8, y: 52, speed: 1.25, warm: 0.25, alpha: 0.94 },
        { sprite: 3, x: 158, y: 26, speed: 1.8, warm: 0.2, alpha: 0.9 },
        { sprite: 1, x: 88, y: 104, speed: 1.0, warm: 0.38, alpha: 0.88 },
        { sprite: 2, x: -10, y: 196, speed: 0.82, warm: 0.72, alpha: 0.78 },
        { sprite: 4, x: 36, y: 148, speed: 2.0, warm: 0.5, alpha: 0.82 },
        { sprite: 1, x: 208, y: 10, speed: 1.95, warm: 0.18, alpha: 0.86 },
        { sprite: 4, x: 118, y: 78, speed: 1.4, warm: 0.34, alpha: 0.76 },
      ],
    },
    {
      id: 'rainy',
      label: 'hujan',
      wind: 1.05,
      cloudSpeed: 1.0,
      leafCount: 7,
      sky: [
        [0.0, '#35445c'], [0.15, '#405169'], [0.30, '#4e617b'], [0.45, '#60738d'],
        [0.57, '#74869e'], [0.64, '#8898ac'], [0.72, '#9eacb9'], [1.0, '#a9b5be'],
      ],
      palette: {
        cloudHi: '#a9b8c9', cloudBody: '#7689a1', cloudShadow: '#4a5c77', cloudWarm: '#c3ccd6',
        sunCore: '#dfe7ee', sunMid: '#c6d2de', sunEdge: '#a7b7c8', sunHalo: '#c9d6e2',
        star: '#e8eef6', bird: '#202b3e',
        mountainFar: '#6d819a', mountainFarShade: '#586d88', mountainRim: '#b9c7d3',
        cityBody: '#3f4f69', cityEdge: '#62748d', windowLit: '#ffd486', cityHaze: '#8a9bae',
        hillMid: '#3f5a63', hillTree: '#2a434d',
        meadowFar: '#5d7d71', meadow2: '#4f7065', meadow3: '#436259', meadow4: '#36524e', meadow5: '#2b423f',
        meadowRim: '#9ab0ad', fieldLine: '#7d968f', cropA: '#728b77', cropB: '#617b6f',
        path: '#6f7777', pathLight: '#98a4a4', pathShade: '#4a545a',
        hay: '#8e7d5d', hayLight: '#c2b089', hayDark: '#635342',
        fence: '#3c3038', fenceLight: '#9b8c7c',
        barkMid: '#443c44', barkBase: '#322c36', barkDark: '#211f2b', barkRim: '#9aa6b3',
        rope: '#736a63', ropeShade: '#423c40', seatWood: '#7d6250', seatLight: '#c2a17d',
        leafDeep: '#10262f', leafBase: '#18363e', leafMid: '#234a4c', leafLight: '#3a665c',
        leafRim: '#89a6a0', leafGlint: '#d7e6e1',
        flowerPink: '#e6a3b4', flowerCream: '#efe2cf', flowerLilac: '#b7a8d9', flowerYellow: '#e8cb7f',
        flowerCoral: '#e3948e', flowerCenter: '#f2d58e', stem: '#3d5d55',
        firefly: '#fff0a8', fireflyWarm: '#ffd08a', shadow: '#101a26',
        grassWarmLight: '#b5c6c0', grassDeep: '#1a3138',
        rainCol: '#d9e8fa', rainColFar: '#9eb4cd',
        puddle: '#8faac6', puddleHi: '#dcebf9', puddleDeep: '#567596', mist: '#a8b8c6',
      },
      clouds: [
        { sprite: 0, x: 6, y: 18, speed: 1.15, warm: 0.1, alpha: 0.96 },
        { sprite: 0, x: 148, y: 46, speed: 0.95, warm: 0.06, alpha: 0.94 },
        { sprite: 2, x: -14, y: 104, speed: 1.3, warm: 0.14, alpha: 0.9 },
        { sprite: 3, x: 78, y: 86, speed: 0.9, warm: 0.1, alpha: 0.93 },
        { sprite: 3, x: 190, y: 8, speed: 1.25, warm: 0.05, alpha: 0.9 },
        { sprite: 2, x: 100, y: 164, speed: 1.05, warm: 0.2, alpha: 0.82 },
        { sprite: 1, x: 24, y: 136, speed: 1.5, warm: 0.16, alpha: 0.84 },
        { sprite: 4, x: 152, y: 140, speed: 1.7, warm: 0.14, alpha: 0.82 },
        { sprite: 2, x: 172, y: 204, speed: 0.9, warm: 0.28, alpha: 0.72 },
      ],
    },
    {
      id: 'snowy',
      label: 'bersalju',
      wind: 0.5,
      cloudSpeed: 0.72,
      leafCount: 0,
      sky: [
        [0.0, '#6388b9'], [0.18, '#7699c6'], [0.34, '#8eb0d5'], [0.50, '#a9c4e0'],
        [0.60, '#c2d7ea'], [0.68, '#d9e5f1'], [0.76, '#e7eef5'], [1.0, '#eef3f6'],
      ],
      palette: {
        cloudHi: '#ffffff', cloudBody: '#e3ecf5', cloudShadow: '#b5c9df', cloudWarm: '#f2f6fa',
        sunCore: '#fffdf3', sunMid: '#f5f7f5', sunEdge: '#d9e7f2', sunHalo: '#eaf3fc',
        star: '#f4f9ff', bird: '#516987',
        mountainFar: '#8ea8c9', mountainFarShade: '#7692b8', mountainRim: '#eef5fb',
        snowCap: '#ffffff', snowCapShade: '#bcd2e8',
        cityBody: '#8098b8', cityEdge: '#a8bbd3', windowLit: '#ffe2a6', cityHaze: '#dfe9f2',
        hillMid: '#8aa3bd', hillTree: '#647f9c',
        meadowFar: '#dbe6f0', meadow2: '#d2e0ec', meadow3: '#c7d8e7', meadow4: '#bbcee1', meadow5: '#aec3d9',
        meadowRim: '#ffffff', fieldLine: '#b0c6dc', cropA: '#c5d8e8', cropB: '#b6cce0',
        path: '#bcc9d8', pathLight: '#eef4fa', pathShade: '#93a6bc',
        hay: '#b9c0c4', hayLight: '#f6f9fb', hayDark: '#8b99a8',
        fence: '#5a5866', fenceLight: '#e9eff5',
        barkMid: '#6c6472', barkBase: '#4e4a5a', barkDark: '#333242', barkRim: '#f3f7fb',
        rope: '#7c746f', ropeShade: '#4e4a52', seatWood: '#9a877e', seatLight: '#efe6dc',
        leafDeep: '#1c3544', leafBase: '#294854', leafMid: '#3b5f67', leafLight: '#5f857f',
        leafRim: '#e6f0f2', leafGlint: '#ffffff',
        flowerPink: '#f4c7d6', flowerCream: '#fff5e6', flowerLilac: '#d7ccf2', flowerYellow: '#f5e3a6',
        flowerCoral: '#f3bcb3', flowerCenter: '#ffe7a8', stem: '#58737a',
        firefly: '#fff3b0', fireflyWarm: '#ffd9a0', shadow: '#283850',
        grassWarmLight: '#f8fbfe', grassDeep: '#627c92',
        puddle: '#b7cee5', puddleHi: '#f0f7fd', puddleDeep: '#8aa6c3',
        snowCol: '#ffffff', snowShade: '#d5e4f3', snowDeep: '#a5bfda', mist: '#e9f1f8',
      },
      clouds: [
        { sprite: 3, x: 12, y: 42, speed: 0.95, warm: 0.2, alpha: 0.86 },
        { sprite: 2, x: -16, y: 112, speed: 0.8, warm: 0.46, alpha: 0.74 },
        { sprite: 1, x: 176, y: 22, speed: 1.05, warm: 0.16, alpha: 0.82 },
        { sprite: 0, x: 132, y: 78, speed: 0.65, warm: 0.12, alpha: 0.76 },
        { sprite: 4, x: 52, y: 152, speed: 1.15, warm: 0.38, alpha: 0.7 },
        { sprite: 2, x: 150, y: 186, speed: 0.62, warm: 0.58, alpha: 0.64 },
      ],
    },
    {
      id: 'sunset',
      label: 'senja',
      wind: 0.68,
      cloudSpeed: 0.95,
      leafCount: 10,
      sky: [
        [0.0, '#33376d'], [0.12, '#544b85'], [0.24, '#835b92'], [0.36, '#b26e96'],
        [0.48, '#dc8794'], [0.58, '#f09f90'], [0.66, '#f9b58d'], [0.74, '#fdcb98'],
        [0.82, '#ffd8a2'], [1.0, '#ffd3a0'],
      ],
      palette: {
        cloudHi: '#ffe4c8', cloudBody: '#e2a2b3', cloudShadow: '#8b75a9', cloudWarm: '#ffc58f',
        sunCore: '#fff6cc', sunMid: '#ffd690', sunEdge: '#ffb073', sunHalo: '#ffae7e',
        star: '#fff1d4', bird: '#2a2547',
        mountainFar: '#806d9f', mountainFarShade: '#675687', mountainRim: '#ffc09a',
        cityBody: '#4a4474', cityEdge: '#7e6b99', windowLit: '#ffd486', cityHaze: '#e39aa1',
        hillMid: '#544873', hillTree: '#3c3760',
        meadowFar: '#b9a56f', meadow2: '#9d9563', meadow3: '#81855c', meadow4: '#667455', meadow5: '#4d614f',
        meadowRim: '#ffd390', fieldLine: '#e2bf7e', cropA: '#d9bd6e', cropB: '#bda263',
        path: '#b3866c', pathLight: '#e3b08a', pathShade: '#7a5a5c',
        hay: '#c09458', hayLight: '#f4c67f', hayDark: '#815f48',
        fence: '#4d3243', fenceLight: '#e8a27c',
        barkMid: '#74484c', barkBase: '#55363e', barkDark: '#33233a', barkRim: '#ffb074',
        rope: '#866145', ropeShade: '#4b333c', seatWood: '#aa6f49', seatLight: '#f5b377',
        leafDeep: '#1e2c3d', leafBase: '#2b3f48', leafMid: '#3d5650', leafLight: '#5e7859',
        leafRim: '#f0a56c', leafGlint: '#ffe0a0',
        flowerPink: '#ffb6ba', flowerCream: '#ffe8c8', flowerLilac: '#c9a8ef', flowerYellow: '#ffdd85',
        flowerCoral: '#ffa58e', flowerCenter: '#ffe596', stem: '#5d7657',
        firefly: '#ffe58f', fireflyWarm: '#ffc58d', shadow: '#1d1530',
        grassWarmLight: '#e9c281', grassDeep: '#2b3547',
        puddle: '#d19e9f', puddleHi: '#ffe0d0', puddleDeep: '#9a6f8e', mist: '#f2b7a0',
      },
      clouds: [
        { sprite: 0, x: 10, y: 54, speed: 1.25, warm: 0.34, alpha: 0.93 },
        { sprite: 3, x: 162, y: 32, speed: 1.8, warm: 0.24, alpha: 0.9 },
        { sprite: 1, x: 92, y: 102, speed: 1.05, warm: 0.55, alpha: 0.86 },
        { sprite: 2, x: -8, y: 192, speed: 0.86, warm: 0.96, alpha: 0.82 },
        { sprite: 4, x: 44, y: 146, speed: 2.1, warm: 0.64, alpha: 0.84 },
        { sprite: 1, x: 212, y: 12, speed: 2.0, warm: 0.2, alpha: 0.86 },
        { sprite: 4, x: 120, y: 78, speed: 1.5, warm: 0.44, alpha: 0.78 },
      ],
    },
    {
      id: 'night',
      label: 'malam',
      wind: 0.55,
      cloudSpeed: 0.75,
      leafCount: 5,
      sky: [
        [0.0, '#040818'], [0.16, '#081028'], [0.30, '#0e1a3b'], [0.44, '#16264e'],
        [0.56, '#223361'], [0.64, '#314174'], [0.72, '#4a5087'], [0.82, '#716594'], [1.0, '#927c9c'],
      ],
      palette: {
        cloudHi: '#7d86b5', cloudBody: '#4a5384', cloudShadow: '#222b56', cloudWarm: '#b48ca8',
        star: '#fff3d6', bird: '#060a1c',
        moon: '#f8f1dc', moonShade: '#d7d4ce', moonCrater: '#bdbfcf', moonHalo: '#b9c8ff',
        mountainFar: '#2c3765', mountainFarShade: '#1e2853', mountainRim: '#7c7fae',
        cityBody: '#0e1631', cityEdge: '#1d2a50', windowLit: '#ffd88f', cityHaze: '#3c4073',
        hillMid: '#1b2748', hillTree: '#101a36',
        meadowFar: '#2f4a5b', meadow2: '#294355', meadow3: '#233b4e', meadow4: '#1c3246', meadow5: '#162a3e',
        meadowRim: '#7c89b3', fieldLine: '#3c536b', cropA: '#33485f', cropB: '#2b4157',
        path: '#4a4663', pathLight: '#716b8d', pathShade: '#2c2c49',
        hay: '#3a405e', hayLight: '#666c94', hayDark: '#252b49',
        fence: '#141a33', fenceLight: '#676a98',
        barkMid: '#282b49', barkBase: '#1b1e38', barkDark: '#0d1125', barkRim: '#8892c2',
        rope: '#5f6286', ropeShade: '#33365a', seatWood: '#5c577a', seatLight: '#9c9cc6',
        leafDeep: '#07131f', leafBase: '#0c1f2f', leafMid: '#122e3a', leafLight: '#1d414f',
        leafRim: '#6c7da6', leafGlint: '#b9c4e6',
        flowerPink: '#e3a6c4', flowerCream: '#ead7cf', flowerLilac: '#a99bdb', flowerYellow: '#ecd08e',
        flowerCoral: '#dc97a5', flowerCenter: '#f5d38d', stem: '#1c3d4b',
        firefly: '#ffe98f', fireflyWarm: '#ffcb8f', shadow: '#050914',
        grassWarmLight: '#7182ac', grassDeep: '#071321',
        puddle: '#3f4c78', puddleHi: '#8d9bd0', puddleDeep: '#1d2748', mist: '#6470a0',
      },
      clouds: [
        { sprite: 2, x: 20, y: 112, speed: 0.9, warm: 0.36, alpha: 0.52 },
        { sprite: 3, x: 176, y: 22, speed: 0.7, warm: 0.24, alpha: 0.44 },
        { sprite: 1, x: 58, y: 168, speed: 1.05, warm: 0.7, alpha: 0.42 },
        { sprite: 0, x: 132, y: 92, speed: 0.55, warm: 0.2, alpha: 0.4 },
        { sprite: 2, x: -40, y: 196, speed: 0.8, warm: 0.82, alpha: 0.4 },
      ],
    },
    {
      id: 'cloudy',
      label: 'mendung',
      wind: 2.05,
      cloudSpeed: 1.5,
      leafCount: 26,
      sky: [
        [0.0, '#454f68'], [0.16, '#525c75'], [0.32, '#646e86'], [0.47, '#768096'],
        [0.58, '#8992a4'], [0.64, '#9ba2b1'], [0.72, '#b1b4bd'], [0.82, '#c3c0c3'], [1.0, '#c9c4c3'],
      ],
      palette: {
        cloudHi: '#c4c8d2', cloudBody: '#939bae', cloudShadow: '#5f6981', cloudWarm: '#d9d2d5',
        sunCore: '#f4efe2', sunMid: '#ddd8d2', sunEdge: '#bdbcc4', sunHalo: '#d6d4da',
        star: '#f5f2e8', bird: '#222b40',
        mountainFar: '#6a7690', mountainFarShade: '#55617c', mountainRim: '#c0c4ce',
        cityBody: '#464f68', cityEdge: '#68738a', windowLit: '#ffd486', cityHaze: '#9ea5b2',
        hillMid: '#465866', hillTree: '#31434f',
        meadowFar: '#718a75', meadow2: '#618064', meadow3: '#53725a', meadow4: '#456253', meadow5: '#374f4a',
        meadowRim: '#b8c1bd', fieldLine: '#93a693', cropA: '#8a9b7b', cropB: '#778b71',
        path: '#88837c', pathLight: '#b4afa4', pathShade: '#5e5c5d',
        hay: '#a39268', hayLight: '#d6c493', hayDark: '#75664e',
        fence: '#40363e', fenceLight: '#b8a895',
        barkMid: '#56484c', barkBase: '#3e343b', barkDark: '#28242f', barkRim: '#b8babf',
        rope: '#756b63', ropeShade: '#453f44', seatWood: '#8a705a', seatLight: '#cdb08d',
        leafDeep: '#162a35', leafBase: '#1f3a40', leafMid: '#2c4d4c', leafLight: '#456b5b',
        leafRim: '#9fb1a6', leafGlint: '#e7e9d9',
        flowerPink: '#e9b1ba', flowerCream: '#f3e4ce', flowerLilac: '#c4b6df', flowerYellow: '#efd48d',
        flowerCoral: '#e9a59d', flowerCenter: '#f6da95', stem: '#47635a',
        firefly: '#fff0a8', fireflyWarm: '#ffd08a', shadow: '#121622',
        grassWarmLight: '#cfd3c5', grassDeep: '#1c3438',
        puddle: '#a7b1bf', puddleHi: '#e4e9ee', puddleDeep: '#737f92', mist: '#c2c5cb',
      },
      clouds: [
        { sprite: 0, x: 12, y: 34, speed: 2.1, warm: 0.12, alpha: 0.95 },
        { sprite: 0, x: 152, y: 62, speed: 1.8, warm: 0.1, alpha: 0.93 },
        { sprite: 3, x: 86, y: 14, speed: 2.3, warm: 0.08, alpha: 0.92 },
        { sprite: 2, x: -20, y: 124, speed: 2.35, warm: 0.22, alpha: 0.88 },
        { sprite: 1, x: 46, y: 106, speed: 2.2, warm: 0.2, alpha: 0.86 },
        { sprite: 3, x: 196, y: 132, speed: 1.9, warm: 0.2, alpha: 0.86 },
        { sprite: 2, x: 112, y: 176, speed: 1.7, warm: 0.34, alpha: 0.8 },
        { sprite: 4, x: 22, y: 186, speed: 2.6, warm: 0.36, alpha: 0.76 },
        { sprite: 4, x: 176, y: 202, speed: 2.4, warm: 0.42, alpha: 0.72 },
        { sprite: 1, x: 86, y: 216, speed: 2.0, warm: 0.5, alpha: 0.68 },
      ],
    },
  ];

  function buildRuntimePalette(raw) {
    const p = {};
    for (const key in raw) p[key] = hexToRgb(raw[key]);
    p.bladeLight = [
      mixRgb(p.meadowFar, p.grassWarmLight, 0.56),
      mixRgb(p.meadow2, p.grassWarmLight, 0.52),
      mixRgb(p.meadow3, p.grassWarmLight, 0.48),
      mixRgb(p.meadow4, p.grassWarmLight, 0.45),
      mixRgb(p.meadow5, p.grassWarmLight, 0.42),
    ];
    p.bladeDark = [
      mixRgb(p.meadowFar, p.grassDeep, 0.5),
      mixRgb(p.meadow2, p.grassDeep, 0.44),
      mixRgb(p.meadow3, p.grassDeep, 0.4),
      mixRgb(p.meadow4, p.grassDeep, 0.36),
      mixRgb(p.meadow5, p.grassDeep, 0.34),
    ];
    p.flowers = [p.flowerPink, p.flowerCream, p.flowerLilac, p.flowerYellow, p.flowerCoral];
    p.flowerHi = p.flowers.map((c) => mixRgb(c, [255, 251, 244], 0.42));
    p.meadowBands = [p.meadowFar, p.meadow2, p.meadow3, p.meadow4, p.meadow5];
    p.leaves = [p.leafDeep, p.leafBase, p.leafMid, p.leafLight, p.leafRim, p.leafGlint];

    // Palet daun per musim: 0 semi (berbunga), 1 panas (daun asli), 2 gugur
    // (kuning-oranye), 3 dingin (remang kebiruan). Warnanya selalu diselaraskan
    // dengan cahaya cuaca supaya malam tetap gelap dan senja tetap hangat.
    const amb = mixRgb([255, 250, 240], p.cloudHi, 0.65);
    const ak = [amb[0] / 255, amb[1] / 255, amb[2] / 255];
    const seasonTint = (targets, amt) =>
      targets.map((hex, i) => {
        const t = hexToRgb(hex);
        return mixRgb(p.leaves[i], [t[0] * ak[0], t[1] * ak[1], t[2] * ak[2]], amt);
      });
    const spring = seasonTint(['#4f2d4c', '#7c4160', '#c06a8a', '#e897b0', '#ffc7d8', '#fff2f5'], 0.82);
    const autumn = seasonTint(['#3c2426', '#66381f', '#9f5826', '#cf7f31', '#f2ac4c', '#ffe08c'], 0.84);
    const winter = seasonTint(['#1d2c3c', '#2c4150', '#48626b', '#6f8a8c', '#c7d8de', '#f1f7fb'], 0.62);
    p.seasonLeaves = [spring, p.leaves.slice(), autumn, winter];
    p.seasonLeafCss = p.seasonLeaves.map((set) => set.map((c) => css(c)));
    return p;
  }

  const WEATHER = WEATHER_DEFS.map((def) => {
    const raw = { ...BASE_PALETTE, ...def.palette };
    return {
      ...def,
      raw,
      P: buildRuntimePalette(raw),
      skyRgb: def.sky.map(([pos, hex]) => [pos, hexToRgb(hex)]),
      snow: def.id === 'snowy',
      rain: def.id === 'rainy',
      sunset: def.id === 'sunset',
      night: def.id === 'night',
      cloudy: def.id === 'cloudy',
      sunny: def.id === 'sunny',
      // salju musim dingin yang tidak bergantung pada cuaca (dipakai saat musim
      // dingin di luar cuaca bersalju): tetap mengikuti terang/cahaya cuaca.
      winterSnowCss: {
        lit: css(mixRgb([232, 239, 248], hexToRgb(raw.cloudHi), 0.5)),
        shade: css(mixRgb([188, 201, 220], hexToRgb(raw.cloudShadow), 0.45)),
      },
    };
  });

  // ----- state kanvas & viewport -------------------------------------------

  const story = document.getElementById('story');
  const viewportEl = document.getElementById('viewport');
  const canvas = document.getElementById('scene');
  const mainCtx = canvas.getContext('2d', { alpha: false });

  const view = { w: ART_W, h: ART_H, offY: 0, bottom: ART_H, top: 0 };

  // G adalah konteks gambar aktif (backdrop, buffer cuaca, atau kanvas utama).
  let G = mainCtx;
  let viewReady = false;

  let bufA = null;
  let bufB = null;
  let backdrops = [];

  function makeSurface(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return { canvas: c, ctx: c.getContext('2d', { alpha: false }) };
  }

  // ----- langit bergradasi + dither Bayer 4×4 ------------------------------

  const BAYER4 = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
  ];
  const DITHER_STEP = 8;

  function skyColorAt(stops, y) {
    let i = 0;
    while (i < stops.length - 2 && y > stops[i + 1][0]) i++;
    const a = stops[i];
    const b = stops[i + 1];
    const t = clamp((y - a[0]) / (b[0] - a[0] || 1), 0, 1);
    return [
      a[1][0] + (b[1][0] - a[1][0]) * t,
      a[1][1] + (b[1][1] - a[1][1]) * t,
      a[1][2] + (b[1][2] - a[1][2]) * t,
    ];
  }

  function paintSkyDither(stops, h, offY) {
    const img = G.createImageData(ART_W, h);
    const data = img.data;
    const rowColors = new Float32Array(h * 3);
    for (let y = 0; y < h; y++) {
      const yn = clamp((y - offY) / ART_H, 0, 1);
      const c = skyColorAt(stops, yn);
      rowColors[y * 3] = c[0];
      rowColors[y * 3 + 1] = c[1];
      rowColors[y * 3 + 2] = c[2];
    }
    let p = 0;
    for (let y = 0; y < h; y++) {
      const r = rowColors[y * 3];
      const g = rowColors[y * 3 + 1];
      const b = rowColors[y * 3 + 2];
      const brow = (y & 3) * 4;
      for (let x = 0; x < ART_W; x++) {
        const d = ((BAYER4[brow + (x & 3)] + 0.5) / 16 - 0.5) * DITHER_STEP;
        data[p++] = clamp(Math.round((r + d) / DITHER_STEP) * DITHER_STEP, 0, 255);
        data[p++] = clamp(Math.round((g + d) / DITHER_STEP) * DITHER_STEP, 0, 255);
        data[p++] = clamp(Math.round((b + d) / DITHER_STEP) * DITHER_STEP, 0, 255);
        data[p++] = 255;
      }
    }
    G.putImageData(img, 0, 0);
  }

  // ----- primitif piksel kecil ---------------------------------------------

  function fill(x, y, w, h, color, alpha = 1) {
    const prev = G.globalAlpha;
    if (alpha !== 1) G.globalAlpha = prev * alpha;
    G.fillStyle = color;
    G.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    if (alpha !== 1) G.globalAlpha = prev;
  }

  function pixelCircle(cx, cy, r, color, alpha = 1) {
    const prev = G.globalAlpha;
    if (alpha !== 1) G.globalAlpha = prev * alpha;
    G.fillStyle = color;
    const r2 = r * r;
    for (let dy = -Math.floor(r); dy <= Math.floor(r); dy++) {
      const half = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
      G.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
    }
    G.globalAlpha = prev;
  }

  function pixelEllipse(cx, cy, rx, ry, color, alpha = 1) {
    const prev = G.globalAlpha;
    if (alpha !== 1) G.globalAlpha = prev * alpha;
    G.fillStyle = color;
    for (let dy = -Math.floor(ry); dy <= Math.floor(ry); dy++) {
      const t = dy / ry;
      const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - t * t)));
      if (half > 0) G.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1);
    }
    G.globalAlpha = prev;
  }

  function pixelLine(x0, y0, x1, y1, size, color, alpha = 1) {
    const prev = G.globalAlpha;
    if (alpha !== 1) G.globalAlpha = prev * alpha;
    G.fillStyle = color;
    let ax = Math.round(x0);
    let ay = Math.round(y0);
    const bx = Math.round(x1);
    const by = Math.round(y1);
    const dx = Math.abs(bx - ax);
    const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    const half = Math.floor(size / 2);
    for (let guard = 0; guard < 900; guard++) {
      G.fillRect(ax - half, ay - half, size, size);
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ax += sx;
      }
      if (e2 <= dx) {
        err += dx;
        ay += sy;
      }
    }
    G.globalAlpha = prev;
  }

  function pixelDiamond(x, y, r, color, alpha = 1) {
    const prev = G.globalAlpha;
    if (alpha !== 1) G.globalAlpha = prev * alpha;
    G.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
      const half = r - Math.abs(dy);
      G.fillRect(Math.round(x - half), Math.round(y + dy), half * 2 + 1, 1);
    }
    G.globalAlpha = prev;
  }

  /* =======================================================
     BAGIAN 2 — DUNIA PIXEL: LANGIT, LEMBAH, KOTA & OBJEK
     ======================================================= */

  const rng = mulberry32(20261231);

  // ----- bintang, pita galaksi & bintang jatuh ------------------------------

  const STARS = [];
  for (let i = 0; i < 150; i++) {
    const big = i < 12;
    STARS.push({
      x: Math.floor(rng() * ART_W),
      y: Math.floor(-150 + rng() * 442),
      big,
      speed: 0.5 + rng() * 1.8,
      phase: rng() * TAU,
      tint: rng() < 0.28 ? 1 : 0,
      base: 0.55 + rng() * 0.45,
    });
  }

  const MILKY = [];
  for (let i = 0; i < 190; i++) {
    const u = rng();
    const spread = (rng() + rng() + rng() - 1.5) * 26;
    MILKY.push({
      x: Math.round(lerp(252, 18, u) + spread * 0.75 + (u - 0.5) * 10),
      y: Math.round(lerp(-150, 286, u) + spread * 0.42),
      a: 0.1 + rng() * 0.26,
      phase: rng() * TAU,
      speed: 0.3 + rng() * 0.7,
    });
  }

  function drawStars(t, P) {
    const warm = css(P.star);
    const cool = css(mixRgb(P.star, [172, 194, 255], 0.38));
    const prev = G.globalAlpha;
    G.globalCompositeOperation = 'lighter';

    for (const m of MILKY) {
      const a = m.a * (0.62 + 0.38 * Math.sin(t * m.speed + m.phase));
      G.globalAlpha = a;
      G.fillStyle = cool;
      G.fillRect(m.x, m.y, 1, 1);
    }

    for (const s of STARS) {
      const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      const a = clamp(s.base * (0.35 + 0.65 * tw), 0, 1);
      const col = s.tint ? cool : warm;
      G.fillStyle = col;
      G.globalAlpha = a;
      G.fillRect(s.x, s.y, 1, 1);
      if (s.big) {
        const k = 0.4 + 0.6 * Math.max(0, Math.sin(t * s.speed * 0.8 + s.phase * 1.7));
        G.globalAlpha = a * 0.62 * k;
        G.fillRect(s.x - 2, s.y, 1, 1);
        G.fillRect(s.x + 2, s.y, 1, 1);
        G.fillRect(s.x, s.y - 2, 1, 1);
        G.fillRect(s.x, s.y + 2, 1, 1);
        G.globalAlpha = a * 0.3 * k;
        G.fillRect(s.x - 3, s.y, 1, 1);
        G.fillRect(s.x + 3, s.y, 1, 1);
        G.fillRect(s.x, s.y - 3, 1, 1);
        G.fillRect(s.x, s.y + 3, 1, 1);
        G.fillRect(s.x - 1, s.y - 1, 3, 3);
      }
    }

    G.globalAlpha = prev;
    G.globalCompositeOperation = 'source-over';
  }

  const MOON = { x: 204, y: 72, r: 12 };

  function drawMoon(t, P) {
    const { x: mx, y: my, r } = MOON;
    const halo = css(P.moonHalo);
    const pulse = 0.94 + 0.06 * Math.sin(t * 0.62);

    G.save();
    G.globalCompositeOperation = 'lighter';
    pixelCircle(mx, my, 34, halo, 0.04 * pulse);
    pixelCircle(mx, my, 26, halo, 0.055 * pulse);
    pixelCircle(mx, my, 19, halo, 0.075 * pulse);
    pixelCircle(mx, my, 15, halo, 0.07 * pulse);
    G.restore();

    const base = css(P.moon);
    const shade = css(P.moonShade);
    const crater = css(P.moonCrater);
    const prev = G.globalAlpha;

    // piringan bulan dengan sisi kanan-bawah sedikit teduh
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > r * r) continue;
        const shifted = (dx - 2.4) * (dx - 2.4) + (dy - 2.2) * (dy - 2.2);
        G.fillStyle = shifted <= r * r ? base : shade;
        G.globalAlpha = prev * (shifted <= r * r ? 1 : 0.92);
        G.fillRect(mx + dx, my + dy, 1, 1);
      }
    }
    G.globalAlpha = prev;
    // kawah-kawah halus
    fill(mx - 5, my - 4, 3, 2, crater, 0.55);
    fill(mx - 4, my - 3, 1, 1, crater, 0.5);
    fill(mx + 1, my - 6, 2, 2, crater, 0.42);
    fill(mx - 2, my + 2, 2, 2, crater, 0.42);
    fill(mx + 4, my + 1, 2, 2, crater, 0.38);
    fill(mx - 6, my + 1, 1, 1, crater, 0.42);
    fill(mx + 2, my + 5, 2, 1, crater, 0.36);
    // kilau tepi kiri-atas
    for (let k = 0; k < 7; k++) {
      const ang = -2.5 + k * 0.17;
      fill(mx + Math.cos(ang) * (r - 1), my + Math.sin(ang) * (r - 1), 1, 1, '#fffdf4', 0.8);
    }
  }

  const SHOOTING = [
    { start: 2.9, dur: 0.72, x: 58, y: 42, vx: 82, vy: 33 },
    { start: 7.5, dur: 0.58, x: 128, y: 20, vx: 66, vy: 29 },
  ];

  function drawShootingStars(localT, P) {
    const headCol = '#fff8e6';
    const tailCol = css(mixRgb(P.star, [170, 198, 255], 0.45));
    const prev = G.globalAlpha;
    G.globalCompositeOperation = 'lighter';
    for (const s of SHOOTING) {
      const age = localT - s.start;
      if (age < 0 || age > s.dur) continue;
      const k = age / s.dur;
      const fade = Math.sin(k * Math.PI);
      const hx = s.x + s.vx * age;
      const hy = s.y + s.vy * age;
      for (let i = 0; i < 16; i++) {
        const back = i * 1.25;
        const tx = hx - (s.vx / Math.hypot(s.vx, s.vy)) * back;
        const ty = hy - (s.vy / Math.hypot(s.vx, s.vy)) * back;
        const a = fade * (1 - i / 16);
        if (a <= 0.02) continue;
        G.globalAlpha = a * 0.85;
        G.fillStyle = i < 3 ? headCol : tailCol;
        G.fillRect(Math.round(tx), Math.round(ty), i < 2 ? 2 : 1, 1);
      }
      G.globalAlpha = fade;
      G.fillStyle = headCol;
      G.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
      G.fillRect(Math.round(hx) - 3, Math.round(hy) - 1, 1, 2);
      G.fillRect(Math.round(hx) + 2, Math.round(hy) - 1, 1, 2);
      G.fillRect(Math.round(hx) - 1, Math.round(hy) - 3, 2, 1);
      G.fillRect(Math.round(hx) - 1, Math.round(hy) + 2, 2, 1);
    }
    G.globalAlpha = prev;
    G.globalCompositeOperation = 'source-over';
  }

  // ----- awan (sprite ASCII → run-length) -----------------------------------

  const CLOUD_SPRITES = [
    // 0 — cumulus besar
    [
      '..................lllll.......................',
      '...............lllmmmmmlll.......llll.........',
      '............lllmmmmmmmmmmllll..llmmmlll.......',
      '.........lllmmmmmmmmmmmmmmmmmlllmmmmmmlll.....',
      '.....llllmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmll...',
      '...llmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmll.',
      '..lmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmml',
      '.mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm',
      '.ssssssssssssssssssssssssssssssssssssssssssss.',
      '..ssssssssssssssssssssssssssssssssssssssssssss',
      '....sssssssssssssssssssssssssssssssssssssss...',
    ],
    // 1 — awan kecil
    [
      '.........llll...........',
      '......lllmmmmll...lll...',
      '...lllmmmmmmmmmlllmmml..',
      '.llmmmmmmmmmmmmmmmmmmmml',
      'mmmmmmmmmmmmmmmmmmmmmmmm',
      '.ssssssssssssssssssssss.',
    ],
    // 2 — awan tipis panjang dekat horizon
    [
      '..............llllllll..................................',
      '........llllllmmmmmmmmlllllllll.....lllllllllll.........',
      '..lllllmmmmmmmmmmmmmmmmmmmmmmmmlllllmmmmmmmmmmllllll....',
      'llmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm',
      '..sssssssssssssssssssssssssssssssssssssssssssssssssssss.',
    ],
    // 3 — awan sedang
    [
      '..............lllll...............',
      '...........lllmmmmmlll...lll......',
      '........lllmmmmmmmmmmmlllmmml.....',
      '.....lllmmmmmmmmmmmmmmmmmmmmmll...',
      '...llmmmmmmmmmmmmmmmmmmmmmmmmmmll.',
      '..lmmmmmmmmmmmmmmmmmmmmmmmmmmmmmml',
      '.mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm',
      '..sssssssssssssssssssssssssssssss.',
    ],
    // 4 — awan mungil
    [
      '.....lll.......',
      '...llmmmll.....',
      '.lmmmmmmmmll...',
      'ssssssssssssss.',
    ],
  ];

  const CLOUD_DATA = CLOUD_SPRITES.map((rows) => {
    const runs = [];
    let width = 0;
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      width = Math.max(width, row.length);
      let start = 0;
      let key = '';
      for (let rx = 0; rx <= row.length; rx++) {
        const ch = rx < row.length ? row[rx] : '.';
        const isPixel = ch === 'l' || ch === 'm' || ch === 's';
        if (isPixel) {
          if (!key) {
            start = rx;
            key = ch;
          } else if (ch !== key) {
            runs.push({ ry, x: start, len: rx - start, ch: key });
            start = rx;
            key = ch;
          }
        } else if (key) {
          runs.push({ ry, x: start, len: rx - start, ch: key });
          key = '';
        }
      }
    }
    return { rows, runs, width, height: rows.length };
  });

  function drawCloudSprite(data, x, y, colorMap, alpha) {
    const prev = G.globalAlpha;
    G.globalAlpha = prev * alpha;
    let lastCh = '';
    for (const run of data.runs) {
      if (run.ch !== lastCh) {
        G.fillStyle = colorMap[run.ch];
        lastCh = run.ch;
      }
      G.fillRect(x + run.x, y + run.ry, run.len, 1);
    }
    G.globalAlpha = prev;
  }

  function drawClouds(t, w) {
    const P = w.P;
    for (const c of w.clouds) {
      const data = CLOUD_DATA[c.sprite];
      const wrapW = ART_W + data.width + 44;
      let x = c.x + t * c.speed * w.cloudSpeed;
      x = (((x + data.width + 22) % wrapW) + wrapW) % wrapW - data.width - 22;
      const hi = mixRgb(P.cloudHi, P.cloudWarm, c.warm);
      const body = mixRgb(P.cloudBody, P.cloudHi, c.warm * 0.4);
      const shadow = mixRgb(P.cloudShadow, P.cloudBody, c.warm * 0.22);
      const bob = Math.sin(t * 0.22 + c.speed * 2.1) * 1.3;
      drawCloudSprite(
        data,
        Math.round(x),
        Math.round(c.y + bob),
        { l: css(hi), m: css(body), s: css(shadow) },
        c.alpha
      );
    }
  }

  // ----- burung ---------------------------------------------------------------

  const BIRD_FRAMES = {
    1: {
      up: [[-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1]],
      mid: [[-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0]],
      down: [[-2, 1], [-1, 1], [0, 0], [1, 1], [2, 1]],
    },
    2: {
      up: [[-4, -2], [-3, -2], [-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1], [3, -2], [4, -2]],
      mid: [[-4, 0], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
      down: [[-4, 2], [-3, 2], [-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1], [3, 2], [4, 2]],
    },
  };

  const SUNSET_BIRDS = [
    { x: 8, y: 112, speed: 23, size: 2, flap: 4.3, phase: 0.2 },
    { x: 18, y: 103, speed: 23, size: 1, flap: 5.1, phase: 1.1 },
    { x: 29, y: 119, speed: 23, size: 1, flap: 5.5, phase: 2.2 },
    { x: -4, y: 97, speed: 23, size: 1, flap: 5.8, phase: 3.3 },
    { x: 42, y: 108, speed: 23, size: 1, flap: 5.2, phase: 4.0 },
    { x: 32, y: 90, speed: 23, size: 1, flap: 5.9, phase: 0.7 },
    { x: 62, y: 124, speed: 21, size: 2, flap: 4.1, phase: 1.7 },
    { x: 73, y: 115, speed: 21, size: 1, flap: 5.0, phase: 2.8 },
    { x: 82, y: 131, speed: 21, size: 1, flap: 5.6, phase: 4.6 },
  ];

  const SUNNY_BIRDS = [
    { x: 16, y: 78, speed: 8.6, size: 1, flap: 5.2, phase: 0.4 },
    { x: 27, y: 70, speed: 8.6, size: 1, flap: 5.8, phase: 1.7 },
    { x: 39, y: 84, speed: 8.6, size: 2, flap: 4.8, phase: 3.0 },
    { x: 112, y: 48, speed: 6.2, size: 1, flap: 5.5, phase: 2.2 },
  ];

  function drawBirds(t, list, P) {
    const col = css(P.bird);
    const prev = G.globalAlpha;
    G.fillStyle = col;
    const span = ART_W + 48;
    for (const b of list) {
      let x = b.x + t * b.speed;
      x = (((x + 24) % span) + span) % span - 24;
      const y = b.y + Math.sin(t * 0.55 + b.phase) * 2.4;
      const s = Math.sin(t * b.flap + b.phase);
      const frame = s > 0.3 ? 'up' : s < -0.3 ? 'down' : 'mid';
      const px = Math.round(x);
      const py = Math.round(y);
      G.globalAlpha = prev * 0.86;
      for (const [ox, oy] of BIRD_FRAMES[b.size][frame]) {
        G.fillRect(px + ox, py + oy, 1, 1);
      }
    }
    G.globalAlpha = prev;
  }

  // ----- gunung, bukit & kota di kejauhan ------------------------------------

  function makeRidge(peaks, baseY, power, quant, noiseAmp, seed) {
    const arr = new Int16Array(ART_W);
    for (let x = 0; x < ART_W; x++) {
      let best = 0;
      for (const [c, w, h] of peaks) {
        const d = Math.abs(x - c);
        if (d < w) {
          const v = h * Math.pow(1 - d / w, power);
          if (v > best) best = v;
        }
      }
      const bump = noiseAmp ? (hash(x * 0.37 + seed, seed) - 0.5) * noiseAmp : 0;
      arr[x] = Math.min(baseY + 5, baseY - Math.round((best + bump) / quant) * quant);
    }
    return arr;
  }

  const FAR_RIDGE = makeRidge(
    [[14, 68, 66], [58, 30, 34], [94, 48, 48], [152, 42, 28], [238, 92, 76]],
    HORIZON, 1.16, 2, 2.2, 3
  );

  const MID_RIDGE = makeRidge(
    [[-4, 74, 9], [62, 46, 6], [128, 44, 4], [168, 32, 3], [214, 64, 13], [274, 56, 11]],
    HORIZON - 1, 1.15, 1, 0.8, 9
  );

  function drawFarMountains(w) {
    const P = w.P;
    const body = css(P.mountainFar);
    const shade = css(P.mountainFarShade);
    const rim = css(P.mountainRim);
    const snowCol = css(P.snowCap);
    const snowShade = css(P.snowCapShade);

    for (let x = 0; x < ART_W; x++) {
      const top = FAR_RIDGE[x];
      fill(x, top, 1, HORIZON + 5 - top, body);
      const lowerFrom = Math.max(top + 12, HORIZON - 16);
      if (lowerFrom < HORIZON + 4) fill(x, lowerFrom, 1, HORIZON + 5 - lowerFrom, shade, 0.5);
      if (x > 0) {
        const facing = x < 62 ? FAR_RIDGE[x] > FAR_RIDGE[x - 1] : FAR_RIDGE[x] < FAR_RIDGE[x - 1];
        if (facing) {
          fill(x, top, 1, 1, rim, w.snow ? 0.95 : 0.82);
          if (x % 2 === 0) fill(x, top + 2, 1, 1, rim, 0.34);
        }
      }
    }

    // tutup salju di puncak gunung
    if (w.snow) {
      for (let x = 0; x < ART_W; x++) {
        const top = FAR_RIDGE[x];
        const elev = HORIZON - top;
        if (elev < 14) continue;
        const wave = Math.sin(x * 0.23) * 2.2 + Math.sin(x * 0.61 + 1.3) * 1.4;
        const capDepth = Math.round(Math.min(18, 2 + elev * 0.2 + wave + (hash(x, 71) - 0.5) * 2));
        for (let k = 0; k < capDepth; k++) {
          const edge = k > capDepth - 2;
          const col = k < capDepth * 0.52 ? snowCol : snowShade;
          fill(x, top + k, 1, 1, col, edge ? 0.7 : 0.96);
        }
        // kilau tipis di punggung salju
        if ((x + Math.floor(hash(x, 5) * 3)) % 5 === 0) fill(x, top, 1, 1, '#ffffff', 0.95);
      }
    }

    const g = G.createLinearGradient(0, HORIZON - 28, 0, HORIZON + 8);
    g.addColorStop(0, css(P.cityHaze, 0));
    g.addColorStop(1, css(P.cityHaze, w.snow ? 0.42 : 0.3));
    G.fillStyle = g;
    G.fillRect(0, HORIZON - 28, ART_W, 36);
  }

  const CITY_BASE = HORIZON - 2;
  const CITY = [
    { x: 100, w: 3, h: 6, roof: 0 }, { x: 104, w: 4, h: 10, roof: 1 },
    { x: 109, w: 3, h: 7, roof: 0 }, { x: 113, w: 2, h: 13, roof: 2 },
    { x: 116, w: 4, h: 9, roof: 0 }, { x: 121, w: 3, h: 15, roof: 1 },
    { x: 125, w: 4, h: 8, roof: 0 }, { x: 130, w: 3, h: 11, roof: 0 },
    { x: 134, w: 5, h: 7, roof: 1 }, { x: 140, w: 3, h: 14, roof: 2 },
    { x: 144, w: 4, h: 10, roof: 0 }, { x: 149, w: 2, h: 17, roof: 2 },
    { x: 152, w: 5, h: 8, roof: 0 }, { x: 158, w: 3, h: 12, roof: 1 },
    { x: 162, w: 4, h: 9, roof: 0 }, { x: 167, w: 2, h: 6, roof: 0 },
    { x: 170, w: 3, h: 11, roof: 1 }, { x: 174, w: 4, h: 7, roof: 0 },
  ];

  for (const b of CITY) {
    b.windows = [];
    for (let wy = CITY_BASE - b.h + 3; wy < CITY_BASE - 2; wy += 3) {
      for (let wx = b.x + 1; wx < b.x + b.w - 1; wx += 2) {
        b.windows.push({ x: wx, y: wy, seed: rng(), flick: rng() * TAU });
      }
    }
  }

  function drawCityBase(w) {
    const P = w.P;
    const body = css(P.cityBody);
    const edge = css(P.cityEdge);
    const snowCol = css(P.snowCap);
    for (const b of CITY) {
      const top = CITY_BASE - b.h;
      fill(b.x, top, b.w, b.h, body);
      fill(b.x, top, 1, b.h, edge, 0.45);
      if (b.roof === 1) {
        fill(b.x + 1, top - 1, b.w - 2, 1, body);
        if (w.snow) fill(b.x + 1, top - 2, Math.max(1, b.w - 2), 1, snowCol, 0.88);
      }
      if (b.roof === 2) {
        fill(b.x + 1, top - 2, Math.max(1, b.w - 2), 2, body);
        const ax = b.x + Math.floor(b.w / 2);
        const antiH = b.h > 14 ? 4 : 3;
        fill(ax, top - 2 - antiH, 1, antiH, body);
        if (w.snow) fill(ax, top - 3 - antiH, 1, 1, snowCol, 0.9);
      }
      if (w.snow) {
        // atap datar tertutup salju
        if (b.roof === 0) fill(b.x, top - 1, b.w, 1, snowCol, 0.88);
        else fill(b.x, top, Math.max(1, b.w - 2), 1, snowCol, 0.55);
      }
    }
  }

  function drawCityLights(t, w) {
    const P = w.P;
    const win = css(P.windowLit);
    const prev = G.globalAlpha;
    let ratio = 0.55;
    if (w.night) ratio = 0.8;
    else if (w.rain) ratio = 0.68;
    else if (w.sunset) ratio = 0.56;
    else if (w.cloudy) ratio = 0.44;
    else if (w.snowy) ratio = 0.4;
    else ratio = 0.14;

    for (const b of CITY) {
      const top = CITY_BASE - b.h;
      if (b.roof === 2) {
        const ax = b.x + Math.floor(b.w / 2);
        const antiH = b.h > 14 ? 4 : 3;
        const ay = top - 3 - antiH;
        if (ay < MID_RIDGE[ax] - 2 && Math.sin(t * 2.1 + b.x * 0.7) > -0.25) {
          fill(ax, ay, 1, 1, '#ff9d8a', 0.55 + 0.35 * (w.night ? 1 : 0.6));
        }
      }
      for (const wdw of b.windows) {
        if (wdw.y >= MID_RIDGE[wdw.x] - 1) continue;
        if (wdw.seed > ratio) continue;
        const flicker = 0.8 + 0.2 * Math.sin(t * 0.9 + wdw.flick);
        G.globalAlpha = prev * flicker * (w.night ? 0.95 : 0.78);
        G.fillStyle = win;
        G.fillRect(wdw.x, wdw.y, 1, 1);
      }
    }
    G.globalAlpha = prev;
  }

  const HILL_TREES = [
    [6, 3], [13, 4], [24, 3], [38, 4], [47, 3], [74, 3], [88, 3], [116, 3], [190, 4],
    [199, 3], [228, 4], [236, 5], [245, 4], [256, 5], [262, 4],
  ];

  function drawMidHills(w) {
    const P = w.P;
    const body = css(P.hillMid);
    const rim = css(P.meadowRim);
    const dark = css(P.cityBody);
    for (let x = 0; x < ART_W; x++) {
      const top = MID_RIDGE[x];
      fill(x, top, 1, 326 - top, body);
      if (x > 0 && MID_RIDGE[x] < MID_RIDGE[x - 1]) fill(x, top, 1, 1, rim, 0.36);
      else if (x > 0 && MID_RIDGE[x] > MID_RIDGE[x - 1]) fill(x, top, 1, 2, dark, 0.4);
    }
    const treeCol = css(P.hillTree);
    const snowCol = css(P.snowCol);
    for (const [tx, th] of HILL_TREES) {
      const base = MID_RIDGE[tx] + 1;
      fill(tx, base - th, 1, th, treeCol);
      for (let i = 1; i < th; i++) {
        const half = i < th - 1 ? 1 : 2;
        fill(tx - half, base - i - 1, half * 2 + 1, 1, treeCol);
      }
      if (w.snow) {
        fill(tx, base - th - 1, 1, 1, snowCol, 0.92);
        fill(tx - 1, base - th, 2, 1, snowCol, 0.78);
        if (th > 3) fill(tx + 1, base - th + 2, 1, 1, snowCol, 0.7);
      }
    }
  }

  // ----- padang rumput berlapis ----------------------------------------------

  const BAND_BASE = [306, 316, 335, 369, 419];
  const BAND_AMP = [1.6, 2.4, 3.2, 4.2, 5.2];
  const BAND_PHASE = [0.5, 1.8, 3.2, 4.4, 5.7];
  const BAND_FREQ = [0.041, 0.036, 0.031, 0.027, 0.023];

  const BAND_TOPS = BAND_BASE.map((base, b) => {
    const arr = new Int16Array(ART_W + 1);
    for (let x = 0; x <= ART_W; x++) {
      const a = BAND_AMP[b];
      const p = BAND_PHASE[b];
      const v =
        Math.sin(x * BAND_FREQ[b] + p) * a +
        Math.sin(x * BAND_FREQ[b] * 2.13 + p * 1.7) * a * 0.45;
      arr[x] = Math.round(base + v);
    }
    return arr;
  });

  const WORLD_BOTTOM = 640;

  function drawMeadowBands(w) {
    const P = w.P;
    for (let b = 0; b < 5; b++) {
      const tops = BAND_TOPS[b];
      const color = css(P.meadowBands[b]);
      for (let x = 0; x < ART_W; x++) {
        fill(x, tops[x], 1, WORLD_BOTTOM - tops[x], color);
      }

      if (b < 3) {
        const lineCol = css(P.fieldLine);
        for (let k = 0; k < 2; k++) {
          const off = 4 + k * 5 + b;
          for (let x = 2; x < ART_W - 2; x += 2) {
            if (((x >> 1) + k + b) % 3 === 0) {
              fill(x, tops[x] + off, 1, 1, lineCol, 0.22 - k * 0.05);
            }
          }
        }
      }

      if (b === 1) {
        const cA = css(P.cropA);
        const cB = css(P.cropB);
        const limit = BAND_TOPS[2];
        for (let k = 0; k < 7; k++) {
          const x0 = 14 + k;
          const x1 = 94 - k * 2;
          for (let x = x0; x < x1; x++) {
            const yy = tops[x] + 5 + k * 3 + Math.round(Math.sin(x * 0.06 + k) * 1.1);
            if (yy + 1 < limit[x] - 1) {
              fill(x, yy, 1, 2, k % 2 === 0 ? cA : cB, 0.82);
              if (k % 2 === 0 && x % 5 === 0) fill(x, yy, 1, 1, css(P.hayLight), 0.35);
            }
          }
        }
        for (let x = 15; x < 94; x += 2) {
          fill(x, limit[x] - 1, 1, 1, css(P.meadowBands[1]), 0.55);
        }
      }
    }

    const rim = css(P.meadowRim);
    const farTops = BAND_TOPS[0];
    for (let x = 0; x < ART_W; x += 2) {
      if (hash(x, 7) > 0.35) fill(x, farTops[x], 1, 1, rim, w.snow ? 0.55 : 0.32);
    }

    // kilau salju & garis salju yang tertiup angin
    if (w.snow) {
      const snowCol = css(P.snowCol);
      const shade = css(P.snowDeep);
      for (let i = 0; i < 34; i++) {
        const x = Math.floor(hash(i, 3) * (ART_W - 20));
        const y = Math.floor(318 + hash(i, 9) * 250);
        const len = 5 + Math.floor(hash(i, 17) * 18);
        fill(x, y, len, 1, snowCol, 0.2 + hash(i, 23) * 0.22);
        if (i % 3 === 0) fill(x + 2, y + 1, Math.max(2, len - 5), 1, shade, 0.25);
      }
    }
  }

  // ----- jalan setapak --------------------------------------------------------

  function pathAt(y) {
    const s = y - 337;
    if (s < 0) return null;
    const t = s / 143;
    const cx = 140 - s * 0.36 + Math.sin(s * 0.045 + 0.5) * 9 * Math.min(1.15, t);
    const hw = 1.2 + s * 0.11 + Math.max(0, s - 143) * 0.04;
    return { cx, hw };
  }

  const PEBBLES = [];
  for (let i = 0; i < 70; i++) {
    PEBBLES.push({
      y: Math.floor(344 + rng() * 260),
      off: rng() * 2 - 1,
      w: rng() < 0.3 ? 2 : 1,
      light: rng() < 0.55,
    });
  }

  function drawPath(w) {
    const P = w.P;
    const col = css(P.path);
    const light = css(P.pathLight);
    const shadeCol = css(P.pathShade);
    const endY = Math.min(WORLD_BOTTOM - 2, view.bottom + 4);
    for (let y = 337; y <= endY; y++) {
      const p = pathAt(y);
      const l = Math.round(p.cx - p.hw);
      const r = Math.round(p.cx + p.hw);
      const wd = Math.max(2, r - l);
      fill(l, y, wd, 1, col);
      fill(l, y, 1, 1, light, 0.7);
      if (wd > 6) fill(l + 1, y, 1, 1, light, 0.28);
      fill(l + wd - 1, y, 1, 1, shadeCol, 0.78);
      if (wd > 8) fill(l + wd - 2, y, 1, 1, shadeCol, 0.28);
      if ((y * 7) % 11 < 3) {
        const tx = l + 2 + Math.floor(hash(y, 5) * Math.max(1, wd - 4));
        fill(tx, y, 1, 1, (y & 2) === 0 ? light : shadeCol, 0.36);
      }
    }
    for (const pb of PEBBLES) {
      if (pb.y < 340 || pb.y > endY) continue;
      const p = pathAt(pb.y);
      const x = Math.round(p.cx + pb.off * Math.max(0, p.hw - 2.5));
      fill(x, pb.y, pb.w, 1, pb.light ? light : shadeCol, 0.55);
    }
    // salju menutupi sebagian jalan
    if (w.snow) {
      const snowCol = css(P.snowCol);
      const shade = css(P.snowDeep);
      for (let y = 341; y <= endY; y++) {
        const p = pathAt(y);
        const edge = Math.round((hash(y, 31) - 0.42) * p.hw * 0.8);
        if (edge > 0) fill(Math.round(p.cx + p.hw) - edge, y, edge, 1, snowCol, 0.62);
        if (hash(y, 43) > 0.8) {
          const sw = 1 + Math.floor(hash(y, 47) * Math.max(1, p.hw * 0.6));
          const sx = Math.round(p.cx + (hash(y, 53) - 0.5) * p.hw);
          fill(sx, y, sw, 1, snowCol, 0.6);
          if (sw > 2) fill(sx, y + 1, 1, 1, shade, 0.4);
        }
      }
    }
  }

  // ----- genangan air (hanya saat hujan) --------------------------------------

  const PUDDLES = [
    { x: 190, y: 338, rx: 14, ry: 2.4, seed: 0.12 },
    { x: 96, y: 388, rx: 15, ry: 3.4, seed: 0.34 },
    { x: 52, y: 402, rx: 21, ry: 4.6, seed: 0.57 },
    { x: 221, y: 428, rx: 14, ry: 3.2, seed: 0.23 },
    { x: 42, y: 438, rx: 16, ry: 3.8, seed: 0.79 },
    { x: 160, y: 452, rx: 13, ry: 3.2, seed: 0.46 },
    { x: 212, y: 466, rx: 14, ry: 3.6, seed: 0.66 },
    { x: 38, y: 478, rx: 18, ry: 4.2, seed: 0.05 },
    { x: 140, y: 504, rx: 20, ry: 4.4, seed: 0.88 },
    { x: 230, y: 528, rx: 18, ry: 4.2, seed: 0.29 },
    { x: 42, y: 552, rx: 17, ry: 3.8, seed: 0.61 },
    { x: 160, y: 578, rx: 22, ry: 4.8, seed: 0.42 },
  ];

  function drawPuddleBases(w) {
    if (!w.rain) return;
    const P = w.P;
    const base = css(P.puddle);
    const hi = css(P.puddleHi);
    const deep = css(P.puddleDeep);
    for (const p of PUDDLES) {
      pixelEllipse(p.x, p.y, p.rx, p.ry, deep, 0.55);
      pixelEllipse(p.x, p.y - 1, p.rx - 1, p.ry - 0.6, base, 0.9);
      pixelEllipse(p.x - p.rx * 0.12, p.y - 1.5, p.rx * 0.66, Math.max(1, p.ry - 1.8), hi, 0.32);
      // pantulan langit
      fill(p.x - Math.round(p.rx * 0.52), p.y - Math.ceil(p.ry), Math.round(p.rx * 0.5), 1, hi, 0.7);
      fill(p.x + Math.round(p.rx * 0.2), p.y - 1, Math.round(p.rx * 0.34), 1, hi, 0.45);
      // tanah basah di tepi
      fill(p.x - p.rx + 2, p.y + Math.ceil(p.ry), Math.max(2, p.rx * 2 - 4), 1, deep, 0.35);
    }
  }

  // ----- jerami & pagar kayu --------------------------------------------------

  function drawHaystack(x, baseY, s, w) {
    const P = w.P;
    const body = css(P.hay);
    const hi = css(P.hayLight);
    const dark = css(P.hayDark);
    const rows = [
      [0, 2],
      [-1, 4],
      [-1, 6],
      [-2, 8],
      [-2, 10],
    ];
    for (let i = 0; i < rows.length; i++) {
      const [ox, w0] = rows[i];
      const wd = Math.max(1, Math.round(w0 * s));
      const sx = x + Math.round(ox * s);
      const yy = baseY - (rows.length - 1 - i);
      fill(sx - Math.floor(wd / 2), yy, wd, 1, body);
      fill(sx - Math.floor(wd / 2), yy, Math.max(1, Math.round(wd * 0.32)), 1, hi, 0.75);
      fill(sx + Math.floor(wd / 2) - Math.max(1, Math.round(wd * 0.25)), yy, Math.max(1, Math.round(wd * 0.25)), 1, dark, 0.75);
    }
    fill(x - Math.round(5 * s), baseY + 1, Math.round(10 * s), 1, css(P.shadow), 0.3);
    fill(x, baseY - rows.length, 1, 1, hi, 0.8);

    if (w.snow) {
      const snowCol = css(P.snowCol);
      const snowShade = css(P.snowShade);
      // tumpukan salju di punggung jerami
      fill(x - Math.round(1.1 * s), baseY - rows.length, Math.round(2.2 * s), 1, snowCol, 0.95);
      fill(x - Math.round(1.8 * s), baseY - rows.length + 1, Math.round(3.6 * s), 1, snowCol, 0.92);
      fill(x - Math.round(2.6 * s), baseY - rows.length + 2, Math.round(4.4 * s), 1, snowCol, 0.78);
      fill(x - Math.round(2.6 * s), baseY - rows.length + 3, Math.round(2.2 * s), 1, snowShade, 0.56);
      fill(x + Math.round(1.1 * s), baseY - rows.length + 2, Math.round(1.5 * s), 1, snowShade, 0.5);
      fill(x - Math.round(0.5 * s), baseY - rows.length - 1, Math.round(1.4 * s), 1, snowCol, 0.9);
    }
  }

  function drawHaystacks(w) {
    drawHaystack(38, 354, 1.0, w);
    drawHaystack(55, 361, 1.35, w);
    drawHaystack(73, 350, 0.85, w);
    drawHaystack(92, 357, 0.7, w);
  }

  const FENCE_POSTS = [
    { x: 14, top: 341 },
    { x: 31, top: 344 },
    { x: 48, top: 347 },
    { x: 65, top: 345 },
    { x: 82, top: 341 },
    { x: 97, top: 338 },
  ];

  function drawFence(w) {
    const P = w.P;
    const wood = css(P.fence);
    const light = css(P.fenceLight);
    const snowCol = css(P.snowCol);

    for (let i = 0; i < FENCE_POSTS.length - 1; i++) {
      const a = FENCE_POSTS[i];
      const b = FENCE_POSTS[i + 1];
      for (const off of [6, 11]) {
        pixelLine(a.x + 1, a.top + off, b.x + 1, b.top + off, 1, wood);
        if (w.snow) pixelLine(a.x + 1, a.top + off - 1, b.x + 1, b.top + off - 1, 1, snowCol, 0.9);
        else pixelLine(a.x + 1, a.top + off - 1, b.x + 1, b.top + off - 1, 1, light, 0.55);
      }
    }
    for (const post of FENCE_POSTS) {
      const h = 17;
      fill(post.x, post.top, 3, h, wood);
      fill(post.x, post.top, 1, h, w.snow ? snowCol : light, w.snow ? 0.78 : 0.65);
      fill(post.x + 2, post.top + 1, 1, h - 1, css(P.shadow), 0.35);
      fill(post.x, post.top - 1, 3, 1, wood);
      fill(post.x - 2, post.top + h, 7, 1, css(P.shadow), 0.25);
      if (w.snow) {
        fill(post.x - 1, post.top - 2, 5, 1, snowCol, 0.95);
        fill(post.x, post.top - 3, 3, 1, snowCol, 0.9);
        fill(post.x + 1, post.top - 4, 1, 1, snowCol, 0.85);
        fill(post.x - 3, post.top + h - 1, 4, 2, snowCol, 0.7);
        fill(post.x + 1, post.top + h, 5, 1, snowCol, 0.6);
      }
    }
  }

  // ----- pohon, cabang, ayunan, dedaunan -------------------------------------

  function windAt(t) {
    const a = Math.sin(t * 0.33) * 0.42;
    const b = Math.sin(t * 0.17 + 1.4) * 0.32;
    const gust = Math.pow(Math.max(0, Math.sin(t * 0.21 + 0.6)), 6) * 1.15;
    return a + b + gust;
  }

  // Pohon besar: satu batang utama yang menopang dahan-dahan bercabang, dan
  // setiap gumpalan daun menempel pada ujung dahan. Semua koordinat dunia agar
  // strukturnya konsisten di semua cuaca dan musim.

  const TREE_TOP = 231;

  function trunkCenter(y) {
    // pangkal di x≈247, melengkung halus ke kiri saat naik menuju percabangan
    const k = clamp((404 - y) / 171, 0, 1);
    return 247.5 - k * 6.2 + Math.sin(k * Math.PI) * 1.8;
  }

  function trunkHalf(y) {
    let hw = 7.4;
    hw += smooth(378, 407, y) * 15.2;        // akar melebar di pangkal
    hw += (1 - smooth(238, 300, y)) * 2.8;   // melebar lagi saat menuju cabang
    hw += smooth(300, 380, y) * 1.4;
    return hw;
  }

  function swingAngle(t, wind) {
    return 0.195 * Math.sin(t * 1.04) + 0.035 * Math.sin(t * 0.47 + 1.2) + wind * 0.032;
  }

  function drawTreeShadow(w) {
    const shadow = css(w.P.shadow);
    const a = w.snow ? 0.2 : 0.32;
    pixelEllipse(246, 407, 39, 6.8, shadow, a);
    pixelEllipse(232, 410, 29, 4.8, shadow, a * 0.62);
    pixelEllipse(178, 402, 13, 3.2, shadow, a * 0.5);
  }

  // Rangka pohon: tiap dahan adalah rangkaian [x, y, lebar] dari pangkal ke ujung.
  // Indeks 0, 2, 4, 9 adalah dahan utama; sisanya cabang samping.
  const TREE_BOUGHS = [
    // 0 — dahan kiri panjang, tempat ayunan bergantung
    [[241, 246, 9], [228, 238, 8], [214, 230, 7], [200, 224, 6], [186, 217, 6], [172, 210, 5], [161, 202, 4], [154, 192, 3], [155, 180, 2]],
    // 1 — cabang naik dari dahan kiri
    [[200, 223, 4], [197, 212, 4], [191, 198, 3], [186, 184, 3], [182, 170, 2]],
    // 2 — dahan kiri atas
    [[240, 236, 8], [233, 223, 7], [224, 209, 6], [214, 195, 5], [205, 181, 4], [198, 167, 3], [194, 156, 2]],
    // 3 — cabang samping dahan kiri atas
    [[214, 195, 4], [202, 191, 3], [190, 186, 2]],
    // 4 — dahan tengah, menjulang paling tinggi
    [[243, 237, 9], [243, 222, 7], [241, 205, 6], [238, 187, 5], [234, 169, 5], [231, 151, 4], [230, 133, 3], [233, 116, 3], [238, 101, 2], [242, 88, 1]],
    [[238, 187, 4], [248, 174, 3], [256, 161, 2]],
    [[234, 167, 4], [222, 155, 3], [212, 143, 2]],
    [[231, 149, 3], [244, 137, 2], [254, 125, 2]],
    [[233, 128, 3], [226, 116, 2], [219, 106, 2]],
    // 5 — dahan kanan
    [[246, 242, 9], [256, 232, 8], [266, 223, 7], [275, 212, 6], [282, 199, 5], [286, 185, 4], [288, 171, 3]],
    [[266, 223, 5], [278, 216, 4], [286, 206, 2]],
    [[282, 199, 4], [274, 189, 3], [268, 177, 2]],
    [[286, 185, 3], [284, 170, 2], [281, 156, 2], [277, 144, 2]],
    [[276, 211, 4], [285, 200, 3], [289, 188, 2]],
  ];
  const TREE_MAIN_LIMBS = [0, 2, 4, 9];

  function strokeBough(pts, cols) {
    // siluet gelap sedikit ke bawah-kanan
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      pixelLine(a[0] + 1, a[1] + 2, b[0] + 1, b[1] + 2, Math.max(2, Math.round((a[2] + b[2]) * 0.5)), cols.dark, 0.82);
    }
    // badan dahan
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      pixelLine(a[0], a[1], b[0], b[1], Math.max(2, Math.round((a[2] + b[2]) * 0.5)), cols.base);
    }
    // sisi terang (atas-kiri)
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const w = Math.max(2, Math.round((a[2] + b[2]) * 0.5));
      pixelLine(a[0] - 1, a[1] - 1, b[0] - 1, b[1] - 1, Math.max(1, Math.round(w * 0.42)), cols.mid, 0.95);
    }
    // kilau tipis di punggung dahan
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      pixelLine(a[0] - 1, a[1] - 2, b[0] - 1, b[1] - 2, 1, cols.rim, 0.5);
    }
  }

  function drawBranches(w, season) {
    const P = w.P;
    const cols = { base: css(P.barkBase), dark: css(P.barkDark), mid: css(P.barkMid), rim: css(P.barkRim) };
    for (const b of TREE_BOUGHS) strokeBough(b, cols);

    // tekstur kulit kayu: goresan pendek di sepanjang dahan yang tebal
    for (let bi = 0; bi < TREE_BOUGHS.length; bi++) {
      const b = TREE_BOUGHS[bi];
      if (b[0][2] < 6) continue;
      for (let i = 0; i < b.length - 1; i++) {
        const a = b[i], c = b[i + 1];
        for (let k = 0.2; k < 0.95; k += 0.3) {
          const t = k + hash(bi * 7 + i, 3) * 0.12;
          const x = Math.round(a[0] + (c[0] - a[0]) * t);
          const y = Math.round(a[1] + (c[1] - a[1]) * t);
          if (hash(bi + i, Math.round(t * 100)) > 0.42) fill(x - 1, y, 2, 1, cols.dark, 0.55);
        }
      }
    }

    if (w.snow || season === 3) {
      const snowCol = w.snow ? css(P.snowCol) : (P.winterSnowCss ? P.winterSnowCss.lit : '#eef3fa');
      const snowShade = w.snow ? css(P.snowShade) : (P.winterSnowCss ? P.winterSnowCss.shade : '#c2cfdf');
      snowOnBranches(w, snowCol, snowShade, true);
    }
  }

  // Salju di punggung dahan. Dipakai saat cuaca bersalju (di-cache di backdrop)
  // dan sebagai lapisan musim dingin yang digambar langsung di atas backdrop.
  function snowOnBranches(w, snowCol, snowShade, heavy) {
    const col = snowCol || css(w.P.snowCol);
    const shade = snowShade || css(w.P.snowShade);
    for (let bi = 0; bi < TREE_BOUGHS.length; bi++) {
      const main = TREE_MAIN_LIMBS.indexOf(bi) >= 0;
      if (!heavy && !main) continue;
      const b = TREE_BOUGHS[bi];
      for (let i = 0; i < b.length - 1; i++) {
        const a = b[i], c = b[i + 1];
        const bw = (a[2] + c[2]) * 0.5;
        const lift = Math.ceil(bw * 0.45);
        const sw = Math.max(2, Math.round(bw * (heavy ? 0.62 : 0.52)));
        pixelLine(a[0], a[1] - lift, c[0], c[1] - lift, sw, col, heavy ? 0.92 : 0.88);
        pixelLine(a[0], a[1] - lift + sw, c[0], c[1] - lift + sw, 1, shade, heavy ? 0.68 : 0.55);
      }
    }
  }

  function drawTrunk(w, season) {
    const P = w.P;
    const mid = css(P.barkMid);
    const base = css(P.barkBase);
    const dark = css(P.barkDark);
    const rim = css(P.barkRim);

    // akar yang melebar di pangkal (kiri sedikit lebih terang, kanan lebih gelap)
    fill(222, 400, 20, 5, base);
    fill(213, 404, 20, 4, base);
    fill(208, 407, 18, 2, dark, 0.95);
    fill(228, 400, 12, 1, mid, 0.85);
    fill(216, 404, 10, 1, mid, 0.6);
    fill(254, 400, 20, 5, dark);
    fill(264, 404, 18, 4, dark);
    fill(272, 407, 12, 3, dark);
    fill(266, 404, 10, 1, base, 0.85);
    fill(256, 400, 8, 1, base, 0.7);
    fill(209, 408, 6, 1, rim, 0.35);
    fill(271, 408, 6, 1, '#000000', 0.2);

    for (let y = TREE_TOP; y <= 408; y++) {
      const cx = trunkCenter(y);
      const hw = trunkHalf(y);
      const l = Math.round(cx - hw);
      const r = Math.round(cx + hw);
      const wd = Math.max(4, r - l);
      fill(l, y, wd, 1, base);
      const leftW = Math.max(2, Math.round(wd * 0.34));
      const rightW = Math.max(2, Math.round(wd * 0.3));
      fill(l, y, leftW, 1, mid);
      fill(r - rightW, y, rightW, 1, dark);
      // cahaya tepi kiri, terputus halus mengikuti tekstur
      if (y < 402) {
        const glint = hash(y, 3) > 0.3 ? 0.85 : 0.48;
        fill(l, y, 1, 1, rim, glint);
        if (wd > 15 && hash(y, 7) > 0.6) fill(l + 1, y, 1, 1, rim, 0.28);
      }
      // alur kulit kayu vertikal
      const grooves = [-0.46, 0.05, 0.44];
      for (let g = 0; g < 3; g++) {
        if (hash(y, 90 + g) > 0.2) {
          const gx = Math.round(cx + grooves[g] * hw);
          fill(gx, y, 1, 1 + (hash(y, 77 + g) > 0.72 ? 1 : 0), dark, g === 1 ? 0.42 : 0.34);
          if (g === 0 && hash(y, 53) > 0.55) fill(gx + 1, y, 1, 1, mid, 0.5);
        }
      }
      // celah kulit kayu mendatar
      if (y > 250 && y < 398 && hash(y, 13) > 0.74) {
        const tx = l + 3 + Math.floor(hash(y, 29) * Math.max(1, wd - 9));
        fill(tx, y, 2 + (y % 3 === 0 ? 1 : 0), 1, dark, 0.56);
        fill(tx, y + 1, 1, 1, rim, 0.24);
      }
    }

    // mata kayu (knot) di tengah batang
    pixelCircle(242, 318, 3, dark, 0.72);
    pixelCircle(242, 318, 2, base, 0.95);
    fill(241, 317, 1, 1, rim, 0.55);
    fill(243, 320, 2, 1, dark, 0.6);
    fill(239, 314, 6, 1, mid, 0.5);

    // lumut di sisi kiri bawah
    const moss = css(P.leafMid);
    for (let i = 0; i < 10; i++) {
      const y = 356 + Math.floor(hash(i, 61) * 40);
      const l = Math.round(trunkCenter(y) - trunkHalf(y));
      fill(l, y, 2 + (i % 2), 1, moss, 0.45);
    }

    if (w.snow || season === 3) {
      const snowCol = w.snow ? css(P.snowCol) : (P.winterSnowCss ? P.winterSnowCss.lit : '#eef3fa');
      const snowShade = w.snow ? css(P.snowShade) : (P.winterSnowCss ? P.winterSnowCss.shade : '#c2cfdf');
      // salju menumpuk di sisi kiri-atas batang
      for (let y = TREE_TOP; y < 306; y++) {
        const cx = trunkCenter(y);
        const hw = trunkHalf(y);
        const l = Math.round(cx - hw);
        const drift = Math.sin(y * 0.11) * 1.4 + hash(y, 73) * 1.6;
        const sw = Math.max(1, Math.round(1.2 + drift));
        if (hash(y, 79) > 0.25) fill(l, y, Math.min(4, sw), 1, snowCol, 0.9);
        if (sw > 2) fill(l + 2, y, 1, 1, snowShade, 0.6);
      }
      // tumpukan salju di pangkal pohon
      pixelEllipse(238, 402, 24, 3.6, snowCol, 0.86);
      pixelEllipse(236, 403, 18, 2.2, snowShade, 0.5);
      fill(216, 402, 22, 1, snowCol, 0.92);
      fill(246, 402, 26, 1, snowCol, 0.8);
      fill(224, 405, 34, 1, snowShade, 0.6);
    }
  }

  function drawSwing(t, w, snow) {
    const P = w.P;
    const wind = windAt(t) * w.wind;
    const theta = swingAngle(t, wind);
    const px = 184;
    const py = 216;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const L = 104;
    const rot = (lx, ly) => [px + lx * cos - ly * sin, py + lx * sin + ly * cos];

    const aTop = rot(-8, -3);
    const bTop = rot(8, 3);
    const aBot = rot(-8, L);
    const bBot = rot(8, L);

    const rope = css(P.rope);
    const ropeShade = css(P.ropeShade);
    const seatWood = css(P.seatWood);
    const seatLight = css(P.seatLight);
    const dark = css(P.barkDark);

    pixelLine(bTop[0], bTop[1], bBot[0], bBot[1], 1, ropeShade);
    pixelLine(aTop[0], aTop[1], aBot[0], aBot[1], 1, rope);
    for (let k = 0.12; k < 0.94; k += 0.1) {
      if (Math.sin(k * 20 + theta * 3) > 0.1) {
        const q = rot(-8, lerp(-3, L, k));
        fill(Math.round(q[0]), Math.round(q[1]), 1, 1, seatLight, 0.42);
      }
    }

    fill(Math.round(aTop[0]) - 1, Math.round(aTop[1]) - 1, 2, 2, dark);
    fill(Math.round(bTop[0]) - 1, Math.round(bTop[1]) - 1, 2, 2, dark);

    pixelLine(aBot[0], aBot[1], bBot[0], bBot[1], 4, seatWood);
    const hA = rot(-8, L - 2);
    const hB = rot(8, L - 2);
    pixelLine(hA[0], hA[1], hB[0], hB[1], 1, seatLight, 0.9);
    const sA = rot(-7, L + 3);
    const sB = rot(7, L + 3);
    pixelLine(sA[0], sA[1], sB[0], sB[1], 1, dark, 0.7);
    fill(Math.round(aBot[0]) - 1, Math.round(aBot[1]) - 1, 2, 2, rope);
    fill(Math.round(bBot[0]) - 1, Math.round(bBot[1]) - 1, 2, 2, ropeShade);
    const grain = rot(-2, L);
    fill(Math.round(grain[0]), Math.round(grain[1]), 2, 1, dark, 0.4);

    if (snow) {
      const snowCol = css(P.snowCol);
      const snowShade = css(P.snowShade);
      const cA = rot(-8, L - 4);
      const cB = rot(8, L - 4);
      pixelLine(cA[0], cA[1], cB[0], cB[1], 2, snowCol, 0.94);
      const dA = rot(-7, L - 2);
      const dB = rot(7, L - 2);
      pixelLine(dA[0], dA[1], dB[0], dB[1], 1, snowShade, 0.72);
    }
  }

  // ----- dedaunan: run-length precomputed + tutup salju ----------------------
  // Setiap gumpalan daun duduk di ujung dahan dan saling menindih sehingga
  // tajuk terbaca sebagai satu kanopi organik yang utuh.

  const CLUSTER_DEFS = [
    // baris belakang / puncak (lebih gelap agar terasa dalam)
    { x: 238, y: 94, rx: 31, ry: 26, seed: 11, phase: 0.2, sway: 1.1, bias: 0.2, blobs: [[-12, 5, 19], [3, -6, 22], [16, 5, 18]] },
    { x: 204, y: 114, rx: 27, ry: 23, seed: 23, phase: 1.4, sway: 1.4, bias: 0.16, blobs: [[-9, 3, 17], [5, -4, 18], [12, 6, 14]] },
    { x: 270, y: 122, rx: 26, ry: 23, seed: 31, phase: 2.1, sway: 1.3, bias: 0.18, blobs: [[-8, 3, 17], [5, -4, 18], [6, 7, 15]] },
    // baris tengah
    { x: 242, y: 142, rx: 29, ry: 25, seed: 53, phase: 2.6, sway: 1.25, bias: 0.08, blobs: [[-13, 4, 18], [2, -5, 21], [14, 5, 17]] },
    { x: 212, y: 150, rx: 26, ry: 23, seed: 47, phase: 0.8, sway: 1.55, bias: 0.06, blobs: [[-9, 3, 17], [5, -4, 18], [8, 7, 15]] },
    { x: 182, y: 151, rx: 23, ry: 21, seed: 83, phase: 0.9, sway: 1.7, bias: 0.08, blobs: [[-7, 3, 15], [5, -3, 16], [4, 7, 13]] },
    { x: 278, y: 158, rx: 23, ry: 21, seed: 59, phase: 3.1, sway: 1.5, bias: 0.1, blobs: [[-7, 2, 15], [5, -3, 16], [3, 7, 13]] },
    // baris depan / bawah (lebih terang, menindih baris tengah)
    { x: 233, y: 179, rx: 25, ry: 20, seed: 77, phase: 2.3, sway: 1.6, bias: -0.06, blobs: [[-11, 2, 15], [3, -4, 17], [11, 4, 14]] },
    { x: 265, y: 183, rx: 23, ry: 20, seed: 89, phase: 1.1, sway: 1.45, bias: -0.02, blobs: [[-8, 2, 15], [5, -3, 16], [7, 6, 13]] },
    { x: 200, y: 180, rx: 23, ry: 19, seed: 67, phase: 1.9, sway: 1.85, bias: -0.05, blobs: [[-9, 2, 14], [4, -4, 16], [9, 5, 12]] },
    { x: 168, y: 178, rx: 17, ry: 15, seed: 71, phase: 3.0, sway: 2.15, bias: -0.04, blobs: [[-4, 2, 11], [5, -2, 12], [2, 5, 10]] },
  ];

  function buildCluster(def) {
    const runs = [];
    const minLy = -Math.ceil(def.ry * 1.3);
    const maxLy = Math.ceil(def.ry * 1.3);
    for (let ly = minLy; ly <= maxLy; ly++) {
      let l = Infinity;
      let r = -Infinity;
      for (const [ox, oy, br] of def.blobs) {
        const dy = ly - oy;
        if (Math.abs(dy) > br) continue;
        const half = Math.sqrt(Math.max(0, br * br - dy * dy));
        const jagL = Math.floor(hash(def.seed * 1.31 + ly, br) * 2.2);
        const jagR = Math.floor(hash(def.seed * 2.17 + ly, br + 9) * 2.2);
        l = Math.min(l, ox - half * 1.06 - jagL);
        r = Math.max(r, ox + half * 1.06 + jagR);
      }
      if (!isFinite(l)) continue;
      l = Math.round(l);
      r = Math.round(r);
      let curIdx = -1;
      let runStart = l;
      for (let lx = l; lx <= r + 1; lx++) {
        let idx = -1;
        if (lx <= r) {
          const u = lx / def.rx;
          const v = ly / def.ry;
          const n = (hash(lx * 4.17 + def.seed * 7.3, ly * 3.71 + def.seed * 1.9) - 0.5) * 0.72;
          const q = -u * 0.92 - v * 0.64 + n + (def.bias || 0);
          if (q < -0.5) idx = 0;
          else if (q < -0.04) idx = 1;
          else if (q < 0.4) idx = 2;
          else if (q < 0.78) idx = 3;
          else if (q < 1.06) idx = 4;
          else idx = 5;
          if (lx === l && ly < def.ry * 0.4 && q > 0.02) idx = Math.max(idx, 4);
        }
        if (idx !== curIdx) {
          if (curIdx >= 0) runs.push({ ly, lx: runStart, len: lx - runStart, idx: curIdx });
          curIdx = idx;
          runStart = lx;
        }
      }
    }

    // kolom salju: tebal tipis mengikuti punggung gumpalan daun
    const topAt = new Map();
    for (const run of runs) {
      if (run.idx < 0) continue;
      for (let x = run.lx; x < run.lx + run.len; x++) {
        const prev = topAt.get(x);
        if (prev === undefined || run.ly < prev) topAt.set(x, run.ly);
      }
    }
    const snowCols = [];
    for (const [x, top] of topAt) {
      const n = hash(x * 1.61 + def.seed, 17.3);
      const wave = Math.sin(x * 0.38 + def.seed) * 0.9;
      const depth = Math.max(1, Math.round(1.8 + n * 2.6 + wave));
      snowCols.push({ x, y: top - 1, depth });
    }
    return { ...def, runs, snowCols };
  }

  const CLUSTERS = CLUSTER_DEFS.map((def) => buildCluster(def));

  function drawCanopy(t, w, wind, season) {
    const P = w.P;
    const leafCss = (P.seasonLeafCss && P.seasonLeafCss[season]) || P.seasonLeafCss[1] || [];
    const snowing = !!w.snow || season === 3;
    const snowCol = w.snow ? css(P.snowCol) : (P.winterSnowCss ? P.winterSnowCss.lit : '#eef3fa');
    const snowShade = w.snow ? css(P.snowShade) : (P.winterSnowCss ? P.winterSnowCss.shade : '#c2cfdf');
    for (const c of CLUSTERS) {
      const sway =
        Math.sin(t * 1.02 + c.phase) * 1.15 +
        Math.sin(t * 0.47 + c.phase * 1.9) * 0.85 +
        wind * 0.95;
      const dx = Math.round(sway * c.sway);
      const dy = Math.round(Math.sin(t * 0.76 + c.phase * 0.7) * 0.55);
      const ox = c.x + dx;
      const oy = c.y + dy;
      let lastIdx = -1;
      for (const run of c.runs) {
        if (run.idx !== lastIdx) {
          G.fillStyle = leafCss[run.idx];
          lastIdx = run.idx;
        }
        G.fillRect(ox + run.lx, oy + run.ly, run.len, 1);
      }
      if (snowing) {
        const snowy = !!w.snow;
        for (const sc of c.snowCols) {
          if (!snowy && hash(sc.x, c.seed + 11) < 0.22) continue;
          const d = snowy ? sc.depth : Math.max(1, sc.depth - 1);
          if (d > 1) fill(ox + sc.x, oy + sc.y, 1, d - 1, snowCol, 0.94);
          fill(ox + sc.x, oy + sc.y + d - 1, 1, 1, snowShade, 0.85);
        }
        // kilau salju yang berkedip tipis
        for (const sc of c.snowCols) {
          if (hash(sc.x, c.seed + 5) > 0.82) {
            const gl = 0.35 + 0.35 * Math.sin(t * 1.6 + sc.x * 0.7 + c.phase);
            if (gl > 0.2) fill(ox + sc.x, oy + sc.y, 1, 1, '#ffffff', gl * (w.snow ? 1 : 0.7));
          }
        }
      }
    }
  }

  // ----- daun yang berguguran ------------------------------------------------

  const FALLING_LEAVES = [];
  for (let i = 0; i < 32; i++) {
    FALLING_LEAVES.push({
      x: 150 + rng() * 118,
      y: 82 + rng() * 84,
      speed: 0.044 + rng() * 0.036,
      phase: rng() * TAU,
      drift: 14 + rng() * 30,
      sway: 4 + rng() * 6,
      drop: 240 + rng() * 150,
      color: Math.floor(rng() * 3),
    });
  }

  function drawFallingLeaves(t, w) {
    const count = w.leafCount;
    if (count <= 0) return;
    const P = w.P;
    const cols = [css(P.leafLight), css(P.leafRim), css(P.leafGlint)];
    const prev = G.globalAlpha;
    const boost = w.cloudy ? 1.0 : 0;
    for (let i = 0; i < count; i++) {
      const f = FALLING_LEAVES[i];
      const life = fract(t * f.speed * (w.cloudy ? 1.25 : 1) + f.phase);
      let a = 0.92;
      if (life < 0.08) a *= life / 0.08;
      else if (life > 0.84) a *= (1 - life) / 0.16;
      const gustX = boost ? -life * (34 + f.drift * 1.5) : -f.drift * life;
      const x = Math.round(
        f.x + gustX + Math.sin(life * TAU * 1.7 + f.phase) * f.sway * (w.cloudy ? 1.35 : 1)
      );
      const y = Math.round(f.y + f.drop * life + Math.sin(t * 1.8 + f.phase) * 2);
      if (x < -6 || x > ART_W + 6 || y > WORLD_BOTTOM) continue;
      G.globalAlpha = prev * a;
      G.fillStyle = cols[f.color];
      if (Math.sin(life * TAU * 2.2 + f.phase) > 0) {
        G.fillRect(x, y, 2, 1);
      } else {
        G.fillRect(x, y, 1, 1);
        G.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    G.globalAlpha = prev;
  }

  // ----- rumput & bunga ------------------------------------------------------

  const TUFTS = [];
  const TUFT_COUNTS = [40, 48, 62, 58, 86];
  const TUFT_H = [[1, 2], [2, 3], [2, 4], [3, 6], [4, 9]];

  for (let b = 0; b < 5; b++) {
    let made = 0;
    let guard = 0;
    while (made < TUFT_COUNTS[b] && guard < TUFT_COUNTS[b] * 8) {
      guard++;
      const x = Math.floor(rng() * ART_W);
      const top = BAND_TOPS[b][Math.min(ART_W - 1, x)] + 2;
      const bottom = b < 4 ? BAND_TOPS[b + 1][Math.min(ART_W - 1, x)] - 1 : 566;
      if (bottom <= top + 1) continue;
      const y = Math.floor(top + rng() * (bottom - top));
      TUFTS.push({
        x, y, band: b, phase: rng() * TAU,
        height: lerp(TUFT_H[b][0], TUFT_H[b][1], rng()), seed: rng(),
      });
      made++;
    }
  }
  for (let i = 0; i < 64; i++) {
    TUFTS.push({
      x: Math.floor(rng() * ART_W),
      y: Math.floor(482 + rng() * 132),
      band: 4,
      phase: rng() * TAU,
      height: lerp(6, 12, rng()),
      seed: rng(),
    });
  }
  TUFTS.sort((a, b) => a.y - b.y);

  const BLADES = [];
  for (const tf of TUFTS) {
    const n = 2 + (tf.seed < 0.38 ? 1 : 0);
    const spread = Math.max(1, Math.round(tf.height * 0.35));
    for (let j = 0; j < n; j++) {
      const seed = (tf.seed + j * 0.371) % 1;
      BLADES.push({
        x: tf.x + Math.round((seed * 2 - 1) * spread),
        y: tf.y,
        h: Math.max(1, Math.round(tf.height * (0.62 + 0.38 * seed))),
        phase: tf.phase + j * 0.85,
        band: tf.band,
        light: seed > (tf.band === 0 ? 0.42 : 0.36),
      });
    }
  }

  function drawGrass(t, w, wind) {
    const P = w.P;
    const light = P.bladeLight.map((c) => css(c));
    const dark = P.bladeDark.map((c) => css(c));
    const snowCol = w.snow ? css(P.snowCol) : '';
    const prev = G.globalAlpha;
    G.globalAlpha = prev * 0.95;
    for (const bl of BLADES) {
      const sway = Math.round(
        Math.sin(t * 1.35 + bl.phase + bl.x * 0.045) * (0.45 + bl.h * 0.12) +
          wind * (0.3 + bl.h * 0.18)
      );
      const hLower = Math.ceil(bl.h * 0.52);
      G.fillStyle = bl.light ? light[bl.band] : dark[bl.band];
      G.fillRect(bl.x, bl.y - hLower, 1, hLower);
      G.fillRect(bl.x + sway, bl.y - bl.h, 1, bl.h - hLower + 1);
      if (snowCol && bl.light) {
        G.fillStyle = snowCol;
        G.fillRect(bl.x + sway, bl.y - bl.h, 1, 1);
      }
    }
    G.globalAlpha = prev;
  }

  function insidePath(x, y, margin = 2) {
    const p = pathAt(y);
    return !!p && Math.abs(x - p.cx) < p.hw + margin;
  }

  const FLOWER_SEEDS = [
    [24, 470, 12, 0, 2], [36, 459, 9, 1, 1], [48, 474, 13, 2, 2], [16, 452, 8, 3, 1],
    [58, 463, 10, 0, 1], [69, 451, 8, 1, 1], [31, 443, 7, 4, 1],
    [214, 416, 9, 0, 1], [225, 407, 7, 1, 1], [254, 416, 8, 2, 1], [263, 407, 9, 0, 1],
    [205, 428, 11, 2, 2], [245, 436, 10, 3, 2], [233, 421, 6, 1, 1], [220, 444, 9, 4, 1],
    [120, 452, 11, 0, 2], [134, 431, 8, 1, 1], [148, 446, 11, 0, 1], [163, 459, 9, 1, 1],
    [178, 441, 8, 2, 1], [112, 402, 6, 1, 1], [152, 397, 5, 2, 1], [136, 414, 7, 4, 1],
    [22, 374, 5, 0, 1], [60, 386, 6, 1, 1], [76, 370, 5, 2, 1], [160, 383, 5, 2, 1],
    [203, 373, 5, 0, 1], [246, 379, 5, 1, 1], [94, 366, 4, 3, 1],
    [18, 532, 12, 2, 2], [58, 542, 11, 1, 2], [104, 560, 12, 1, 2], [146, 527, 10, 0, 2],
    [170, 552, 13, 2, 2], [205, 536, 11, 1, 2], [236, 553, 12, 0, 2], [260, 523, 10, 2, 2],
    [128, 586, 11, 0, 1], [90, 592, 11, 1, 1], [182, 588, 12, 3, 2], [240, 598, 13, 2, 2],
  ];

  const FLOWERS = FLOWER_SEEDS.filter(([x, y]) => !insidePath(x, y, 3)).map(([x, y, h, color, size], i) => ({
    x, y, h, color, size, phase: i * 1.37 + 0.4, leafSide: i % 2 === 0 ? 1 : -1,
  }));
  FLOWERS.sort((a, b) => a.y - b.y);

  function drawFlowers(t, w, wind) {
    const P = w.P;
    const petal = P.flowers.map((c) => css(c));
    const hi = P.flowerHi.map((c) => css(c));
    const center = css(P.flowerCenter);
    const stem = css(P.stem);
    const snowCol = w.snow ? css(P.snowCol) : '';
    for (const f of FLOWERS) {
      const topSway =
        Math.sin(t * 1.45 + f.phase) * (0.55 + f.h * 0.06) +
        wind * (0.5 + f.h * 0.065);
      for (let k = 0; k <= f.h; k++) {
        const frac = k / f.h;
        const sx = f.x + Math.round(topSway * Math.pow(frac, 1.45));
        fill(sx, f.y - k, 1, 1, stem, 0.95);
      }
      const kLeaf = Math.floor(f.h * 0.34);
      const lx = f.x + Math.round(topSway * Math.pow(kLeaf / f.h, 1.45));
      fill(lx + f.leafSide, f.y - kLeaf, 2, 1, stem, 0.9);
      fill(lx + f.leafSide + (f.leafSide > 0 ? 1 : 0), f.y - kLeaf - 1, 1, 1, stem, 0.85);

      const tx = f.x + Math.round(topSway);
      const ty = f.y - f.h;
      const col = petal[f.color];
      if (f.size === 2) {
        pixelDiamond(tx, ty, 2, col, 0.98);
        fill(tx - 1, ty - 1, 1, 1, hi[f.color], 0.9);
        fill(tx - 1, ty, 1, 1, center, 0.95);
        fill(tx, ty, 1, 1, center, 0.95);
        fill(tx + 1, ty, 1, 1, col, 0.98);
        if (snowCol) {
          fill(tx - 1, ty - 2, 3, 1, snowCol, 0.9);
          fill(tx, ty - 3, 1, 1, snowCol, 0.82);
        }
      } else {
        pixelDiamond(tx, ty, 1, col, 0.96);
        fill(tx, ty, 1, 1, center, 0.95);
        fill(tx - 1, ty - 1, 1, 1, hi[f.color], 0.65);
        if (snowCol) fill(tx, ty - 2, 1, 1, snowCol, 0.9);
      }
    }
  }

  // ----- rerumputan tinggi di sudut depan -------------------------------------

  const TALL_BLADES = [];
  const tallRand = mulberry32(77123);
  const tallClusters = [
    { cx: 18, spread: 22, count: 11, hMin: 15, hMax: 34 },
    { cx: 252, spread: 20, count: 10, hMin: 16, hMax: 36 },
  ];
  for (const cl of tallClusters) {
    for (let i = 0; i < cl.count; i++) {
      const seed = tallRand();
      TALL_BLADES.push({
        x: Math.round(cl.cx + (tallRand() * 2 - 1) * cl.spread),
        h: Math.round(lerp(cl.hMin, cl.hMax, seed)),
        phase: tallRand() * TAU,
        curve: tallRand() * 2 - 1,
        gold: tallRand() < 0.3,
        seed,
      });
    }
  }
  TALL_BLADES.sort((a, b) => a.h - b.h);

  function drawForegroundGrass(t, w, wind) {
    const P = w.P;
    const baseY = view.bottom + 4;
    const dark = css(P.bladeDark[4]);
    const mid = css(P.leafMid);
    const gold = css(P.grassWarmLight);
    const deep = css(P.leafDeep);
    const baseLeaf = css(P.leafBase);
    const snowCol = w.snow ? css(P.snowCol) : '';
    const snowShade = w.snow ? css(P.snowShade) : '';
    for (const b of TALL_BLADES) {
      const sway =
        Math.sin(t * 1.22 + b.phase + b.x * 0.03) * (0.9 + b.h * 0.055) +
        wind * (0.8 + b.h * 0.07);
      const col = b.seed < 0.45 ? deep : dark;
      const segs = clamp(Math.round(b.h / 6) + 2, 4, 7);
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const bx = b.x + Math.round(b.curve * 3 * t1 * t1);
        const off = Math.round(sway * Math.pow(t1, 1.55) + b.curve * 2.2 * t1);
        const yTop = Math.round(baseY - b.h * t1);
        const yBot = Math.round(baseY - b.h * t0);
        let c = s === segs - 1 ? (b.gold ? gold : mid) : col;
        let alpha = s === segs - 1 && b.gold ? 0.75 : 1;
        if (snowCol && s >= segs - 2) {
          c = s === segs - 1 ? snowCol : snowShade;
          alpha = s === segs - 1 ? 0.96 : 0.82;
        }
        fill(bx + off, yTop, 1, Math.max(1, yBot - yTop + 1), c, alpha);
      }
      if (b.seed > 0.62) {
        const off = Math.round(sway * 0.55);
        const yy = Math.round(baseY - b.h * 0.72);
        fill(b.x + off + 1, yy, 3, 1, snowCol && b.seed > 0.8 ? snowCol : col, 0.95);
        fill(b.x + off + 3, yy - 1, 1, 1, b.gold ? gold : dark, 0.9);
      }
    }
    for (let i = 0; i < 18; i++) {
      const x = Math.round((i / 17) * ART_W + Math.sin(i * 2.3) * 4);
      const h = 5 + ((i * 7) % 6);
      fill(x, baseY - h, 1, h, dark, 0.9);
      fill(x + 1, baseY - h + 2, 1, h - 2, snowCol && i % 3 === 0 ? snowCol : baseLeaf, 0.85);
    }
  }

  // ----- bangku, payung & dua karakter ----------------------------------------

  const SEAT_Y = 420;
  const GROUND_Y = 438;
  const MALE_X = 158;
  const FEMALE_X = 186;

  const CHAR_BASE = {
    skinM: '#ecb993', skinMShade: '#cc9270', skinMLight: '#f9d7b7',
    hairM: '#2f2a33', hairMHi: '#4d4458', hairMDark: '#1d1a25',
    shirt: '#6d8fb3', shirtDark: '#4c6c94', shirtLight: '#9bb8d4', shirtDeep: '#3a5679',
    tee: '#f4ead9', teeShade: '#d6c9b3',
    trouser: '#3d4254', trouserDark: '#2a2e3e', trouserLight: '#5a6179',
    shoe: '#6b4736', shoeDark: '#402a25', shoeLight: '#9a6c53',
    skinF: '#f4c6a2', skinFShade: '#d59b7b', skinFLight: '#fde1c7',
    hairF: '#5a3b3a', hairFHi: '#7f5448', hairFDark: '#392528',
    dress: '#7fa38a', dressDark: '#5d8470', dressLight: '#a8c9ae', dressDeep: '#496e5d',
    cream: '#f3e2cc', creamShade: '#d5c0a6', ribbon: '#f2a98f', ribbonDark: '#cc7c6b',
    shoeF: '#8a5a44', shoeFDark: '#5c3a33',
    umbrellaA: '#e8896f', umbrellaADark: '#c96f5e', umbrellaALight: '#ffb99c',
    umbrellaB: '#ffc4a6', umbrellaBDark: '#f0a184',
    umbrellaRib: '#8a4d4b', pole: '#6b4a3a', poleLight: '#a67a5c', poleDark: '#46302b',
    tip: '#ffe0b0',
    eye: '#2b2430', eyeMid: '#5d4650', eyeHi: '#fff6ea',
    mouth: '#7c3f45', mouthHi: '#a65a55', tongue: '#e08a86',
    blush: '#f09a8a', earring: '#fff3d9', gold: '#ffd98a',
  };

  const CHAR_AMBIENT = {
    sunny: { mul: 1.0, tint: [255, 246, 222], amt: 0.03 },
    rainy: { mul: 0.84, tint: [152, 170, 194], amt: 0.14 },
    snowy: { mul: 0.93, tint: [224, 236, 248], amt: 0.1 },
    sunset: { mul: 0.95, tint: [255, 176, 128], amt: 0.18 },
    night: { mul: 0.8, tint: [100, 112, 174], amt: 0.2 },
    cloudy: { mul: 0.88, tint: [152, 162, 176], amt: 0.1 },
  };

  function getCharPalette(w) {
    if (w.chars) return w.chars;
    const am = CHAR_AMBIENT[w.id] || CHAR_AMBIENT.sunny;
    const P = {};
    for (const key in CHAR_BASE) {
      const base = hexToRgb(CHAR_BASE[key]).map((v) => v * am.mul);
      P[key] = css(mixRgb(base, am.tint, am.amt));
    }
    const raw = hexToRgb;
    const dark = w.P.barkDark;
    const seat = w.P.seatWood;
    P.benchWood = css(seat);
    P.benchLight = css(w.P.seatLight);
    P.benchDark = css(dark);
    P.benchDeep = css(mixRgb(dark, [0, 0, 0], 0.35));
    P.benchShadow = css(w.P.shadow);
    P.snow = css(w.P.snowCol);
    P.snowShade = css(w.P.snowShade);
    P.rim = css(mixRgb(w.P.sunEdge || w.P.moon || [255, 200, 150], [255, 240, 220], 0.25));
    P.rimCool = css(mixRgb(w.P.moonHalo || [190, 205, 255], [255, 255, 255], 0.2));
    void raw;
    w.chars = P;
    return P;
  }

  function drawBench(t, w, C, snow) {
    const wood = C.benchWood, light = C.benchLight, dark = C.benchDark, deep = C.benchDeep;
    // bayangan di rumput
    pixelEllipse(170, 439, 47, 4.2, C.benchShadow, (w.snow || snow) ? 0.22 : 0.36);

    // tiang sandaran
    fill(136, 397, 6, 24, dark);
    fill(136, 397, 2, 24, wood);
    fill(136, 397, 1, 24, light, 0.5);
    fill(199, 397, 6, 24, dark);
    fill(199, 397, 2, 24, wood);
    fill(199, 397, 1, 24, light, 0.35);

    // papan sandaran (tiga bilah)
    for (const sy of [402, 408, 414]) {
      fill(140, sy, 60, 3, wood);
      fill(140, sy, 60, 1, light, 0.82);
      fill(140, sy + 2, 60, 1, dark, 0.85);
      for (let i = 0; i < 4; i++) {
        const gx = 143 + Math.floor(hash(sy, i * 3.1) * 52);
        fill(gx, sy + 1, 2 + (i % 2) * 2, 1, dark, 0.32);
      }
    }

    // papan dudukan
    fill(130, 419, 80, 3, wood);
    fill(130, 419, 80, 1, light, 0.9);
    fill(130, 421, 80, 1, dark, 0.85);
    fill(134, 422, 72, 2, dark, 0.96);
    fill(134, 422, 10, 2, deep, 0.6);
    fill(196, 422, 10, 2, deep, 0.75);

    // kaki depan
    fill(134, 423, 6, 14, dark);
    fill(134, 423, 2, 14, wood);
    fill(134, 423, 1, 14, light, 0.45);
    fill(200, 423, 6, 14, dark);
    fill(200, 423, 2, 14, wood);
    fill(204, 423, 2, 14, deep, 0.7);

    // sandaran tangan
    for (const ax of [126, 204]) {
      fill(ax, 408, 13, 2, wood);
      fill(ax, 408, 13, 1, light, 0.78);
      fill(ax, 410, 13, 1, dark, 0.82);
    }
    fill(128, 411, 4, 26, dark);
    fill(128, 411, 2, 26, wood);
    fill(128, 411, 1, 26, light, 0.4);
    fill(208, 411, 4, 26, dark);
    fill(208, 411, 2, 26, wood);
    fill(210, 411, 2, 26, deep, 0.55);

    if (snow) {
      // salju di sandaran & sandaran tangan
      fill(138, 400, 60, 2, C.snow, 0.92);
      fill(142, 399, 22, 1, C.snow, 0.86);
      fill(176, 399, 14, 1, C.snow, 0.8);
      fill(131, 401, 58, 1, C.snowShade, 0.65);
      fill(127, 406, 11, 2, C.snow, 0.94);
      fill(205, 406, 11, 2, C.snow, 0.94);
      fill(133, 407, 6, 1, C.snowShade, 0.7);
      fill(207, 407, 7, 1, C.snowShade, 0.7);
      fill(128, 418, 6, 2, C.snow, 0.9);
      fill(207, 418, 5, 2, C.snow, 0.9);
      fill(144, 419, 14, 1, C.snow, 0.52);
    } else if (w.rain) {
      // kilau basah di papan
      fill(140, 402, 12, 1, '#ffffff', 0.22);
      fill(174, 408, 9, 1, '#ffffff', 0.16);
      fill(146, 419, 16, 1, '#ffffff', 0.22);
    }
  }

  function drawHand(X, Y, lx, ty, color, shade, light, wide = 3, tall = 3, alpha = 1) {
    const x = Math.round(X + lx - Math.floor(wide / 2));
    const y = Math.round(Y - ty - Math.floor(tall / 2));
    fill(x, y, wide, tall, color, alpha);
    fill(x, y + tall - 1, wide, 1, shade, 0.9 * alpha);
    fill(x + wide - 1, y, 1, tall, shade, 0.6 * alpha);
    fill(x, y, 1, 1, light, 0.75 * alpha);
  }

  function drawMale(cx, s, C) {
    const gy = GROUND_Y;
    const b = s.bob || 0;
    const r = (lx, ty, w, h, c, a = 1) => fill(cx + lx, gy - ty, w, h, c, a);
    const u = (lx, ty, w, h, c, a = 1) => fill(cx + lx, gy - ty - b, w, h, c, a);
    const pu = (x0, ty0, x1, ty1, size, c, a = 1) =>
      pixelLine(cx + x0, gy - ty0 - b, cx + x1, gy - ty1 - b, size, c, a);

    // --- sepatu ---
    r(-9, 4, 7, 4, C.shoe);
    r(-10, 3, 2, 2, C.shoe);
    r(-9, 4, 5, 1, C.shoeLight, 0.9);
    r(-10, 1, 8, 1, C.shoeDark, 0.95);
    r(2, 4, 7, 4, C.shoe);
    r(9, 3, 2, 2, C.shoeDark, 0.9);
    r(2, 4, 5, 1, C.shoeLight, 0.75);
    r(2, 1, 8, 1, C.shoeDark, 0.95);

    // --- tulang kering ---
    r(-8, 15, 6, 11, C.trouser);
    r(-8, 15, 1, 10, C.trouserLight, 0.5);
    r(-4, 15, 1, 11, C.trouserDark, 0.8);
    r(2, 15, 6, 11, C.trouser);
    r(2, 15, 1, 10, C.trouserLight, 0.35);
    r(6, 15, 2, 11, C.trouserDark, 0.9);

    // --- pangkuan ---
    r(-10, 20, 21, 8, C.trouser);
    r(-9, 20, 18, 1, C.trouserLight, 0.5);
    r(8, 20, 2, 8, C.trouserDark, 0.65);
    r(-1, 20, 1, 3, C.trouserDark, 0.55);
    r(-9, 17, 5, 1, C.trouserLight, 0.28);
    r(2, 17, 6, 1, C.trouserLight, 0.28);

    // --- leher ---
    u(-2, 49, 5, 5, C.skinMShade);

    // --- torso: kemeja overshirt biru berdebu di atas kaos putih hangat ---
    u(-9, 44, 19, 22, C.shirt);
    u(-9, 44, 2, 20, C.shirtLight, 0.65);
    u(7, 44, 2, 21, C.shirtDark, 0.92);
    u(-8, 44, 15, 1, C.shirtLight, 0.7);
    u(-9, 22, 19, 2, C.shirtDeep, 0.9);
    u(-7, 34, 1, 7, C.shirtDark, 0.55);
    u(6, 34, 1, 7, C.shirtDark, 0.5);
    // kaos dalam
    u(-3, 43, 7, 19, C.tee);
    u(3, 43, 1, 19, C.teeShade, 0.9);
    u(-2, 43, 1, 19, C.teeShade, 0.4);
    u(-4, 43, 1, 19, C.shirtDeep, 0.95);
    u(4, 43, 1, 19, C.shirtDeep, 0.85);
    // bukaan kerah
    u(-2, 44, 5, 1, C.skinMShade);
    u(-5, 44, 3, 1, C.shirtLight, 0.9);
    u(3, 44, 3, 1, C.shirtLight, 0.8);
    // saku dada
    u(5, 36, 3, 1, C.shirtDeep, 0.6);

    // --- lengan kiri (layar kiri) ---
    {
      const e = s.elbowL || [-12, 29];
      const h = s.handL || [-5, 23];
      pu(-8, 40, e[0], e[1], 4, C.shirt);
      pu(-9, 41, e[0] - 1, e[1] + 1, 1, C.shirtLight, 0.55);
      pu(e[0], e[1], h[0], h[1], 3, C.shirt);
      pu(e[0] - 1, e[1], h[0] - 1, h[1], 1, C.shirtLight, 0.35);
      drawHand(cx, gy - b, h[0], h[1], C.skinM, C.skinMShade, C.skinMLight);
    }
    // --- lengan kanan (layar kanan) ---
    if (!s.skipR) {
      const e = s.elbowR || [12, 29];
      const h = s.handR || [5, 23];
      pu(8, 40, e[0], e[1], 4, C.shirt);
      pu(9, 41, e[0] + 1, e[1] + 1, 1, C.shirtDark, 0.55);
      pu(e[0], e[1], h[0], h[1], 3, C.shirt);
      pu(e[0] + 1, e[1], h[0] + 1, h[1], 1, C.shirtDark, 0.4);
      drawHand(cx, gy - b, h[0], h[1], C.skinM, C.skinMShade, C.skinMLight);
    }

    // --- kepala ---
    drawMaleHead(cx, s, C);
  }

  function drawMaleHead(cx, s, C) {
    const X = cx + (s.hx || 0);
    const Y = GROUND_Y + 2 - (s.bob || 0) - (s.hy || 0);
    const r = (lx, ty, w, h, c, a = 1) => fill(X + lx, Y - ty, w, h, c, a);

    // rambut belakang / sisi
    r(-8, 60, 2, 6, C.hairMDark);
    r(7, 60, 2, 6, C.hairMDark);

    // wajah
    r(-6, 60, 13, 11, C.skinM);
    r(-5, 50, 11, 1, C.skinMShade, 0.55);
    r(5, 58, 1, 7, C.skinMShade, 0.42);
    r(-6, 58, 1, 5, C.skinMLight, 0.5);
    // telinga
    r(-7, 56, 1, 2, C.skinMShade, 0.9);

    // rambut atas
    r(-5, 63, 11, 1, C.hairM);
    r(-6, 62, 13, 1, C.hairM);
    r(-7, 61, 15, 2, C.hairM);
    // poni & cambang
    r(-7, 59, 3, 1, C.hairM);
    r(-2, 59, 4, 1, C.hairM);
    r(3, 59, 4, 1, C.hairM);
    r(-7, 59, 1, 3, C.hairM);
    r(6, 59, 1, 3, C.hairM);
    // kilau rambut
    r(-4, 62, 4, 1, C.hairMHi, 0.85);
    r(-5, 61, 2, 1, C.hairMHi, 0.6);
    r(1, 61, 3, 1, C.hairMHi, 0.3);

    const lk = clamp(s.look || 0, -1, 1);
    const ex = Math.round(lk);
    const mx = Math.round(lk * 0.5);

    // alis
    r(-4 + ex, 58, 2, 1, C.hairMDark, 0.8);
    r(2 + ex, 58, 2, 1, C.hairMDark, 0.8);

    // mata
    if (s.blink || s.eyeStyle === 'closed') {
      r(-5 + ex, 56, 3, 1, C.eye, 0.92);
      r(2 + ex, 56, 3, 1, C.eye, 0.92);
    } else if (s.eyeStyle === 'laugh') {
      r(-4 + ex, 55, 1, 1, C.eye);
      r(-3 + ex, 56, 2, 1, C.eye);
      r(-1 + ex, 55, 1, 1, C.eye);
      r(2 + ex, 55, 1, 1, C.eye);
      r(3 + ex, 56, 2, 1, C.eye);
      r(5 + ex, 55, 1, 1, C.eye);
    } else {
      r(-4 + ex, 55, 2, 2, C.eye);
      r(2 + ex, 55, 2, 2, C.eye);
      r(-4 + ex, 56, 1, 1, C.eyeHi, 0.92);
      r(2 + ex, 56, 1, 1, C.eyeHi, 0.92);
      r(-3 + ex, 55, 1, 1, C.eyeMid, 0.85);
      r(3 + ex, 55, 1, 1, C.eyeMid, 0.85);
    }

    // hidung & pipi
    r(0 + mx, 53, 1, 2, C.skinMShade, 0.8);
    r(-6, 54, 1, 1, C.blush, 0.3);
    r(5, 54, 1, 1, C.blush, 0.3);

    // mulut
    const mo = s.mouth || 'closed';
    if (mo === 'laugh') {
      r(-2 + mx, 52, 5, 2, C.mouth);
      r(-3 + mx, 53, 1, 1, C.mouth);
      r(2 + mx, 53, 1, 1, C.mouth);
      r(-1 + mx, 51, 3, 1, C.mouthHi, 0.75);
    } else if (mo === 'talk') {
      r(-1 + mx, 52, 3, 2, C.mouth);
      r(-1 + mx, 53, 2, 1, C.mouthHi, 0.6);
    } else if (mo === 'smile') {
      r(-2 + mx, 52, 4, 1, C.mouth);
      r(-3 + mx, 53, 1, 1, C.mouth, 0.85);
      r(2 + mx, 53, 1, 1, C.mouth, 0.85);
    } else {
      r(-1 + mx, 52, 2, 1, C.mouth);
    }

    // rim light cuaca (sisi kiri)
    if (s.rimL) {
      r(-6, 62, 1, 1, s.rimL, 0.7);
      r(-8, 60, 1, 2, s.rimL, 0.55);
      r(-10, 40, 1, 4, s.rimL, 0.5);
      r(-9, 41, 1, 2, s.rimL, 0.55);
    }
  }

  function drawFemale(cx, s, C) {
    const gy = GROUND_Y;
    const b = s.bob || 0;
    const leanK = s.leanK || 0;
    const r = (lx, ty, w, h, c, a = 1) => fill(cx + lx, gy - ty, w, h, c, a);
    // tubuh atas ikut miring ke kiri saat bersandar (per baris)
    const u = (lx, ty, w, h, c, a = 1) => {
      for (let j = 0; j < h; j++) {
        const rt = ty - j;
        const dx = -Math.round(leanK * clamp((rt - 24) / 15, 0, 1));
        fill(cx + lx + dx, gy - rt - b, w, 1, c, a);
      }
    };

    // --- sepatu ---
    r(-7, 4, 6, 4, C.shoeF);
    r(-8, 3, 1, 2, C.shoeF);
    r(-7, 4, 4, 1, C.cream, 0.55);
    r(-8, 1, 7, 1, C.shoeFDark, 0.95);
    r(2, 4, 6, 4, C.shoeF);
    r(8, 3, 1, 2, C.shoeFDark, 0.9);
    r(2, 4, 4, 1, C.cream, 0.42);
    r(2, 1, 7, 1, C.shoeFDark, 0.95);

    // --- kaki & kaus kaki ---
    r(-6, 16, 5, 9, C.skinF);
    r(-6, 16, 1, 8, C.skinFLight, 0.55);
    r(-2, 16, 1, 9, C.skinFShade, 0.7);
    r(-6, 7, 5, 3, C.cream);
    r(-2, 7, 1, 3, C.creamShade, 0.85);
    r(2, 16, 5, 9, C.skinF);
    r(2, 16, 1, 8, C.skinFLight, 0.4);
    r(6, 16, 1, 9, C.skinFShade, 0.75);
    r(2, 7, 5, 3, C.cream);
    r(2, 7, 4, 1, C.creamShade, 0.45);
    r(6, 7, 1, 3, C.creamShade, 0.85);

    // --- rok di pangkuan ---
    r(-9, 21, 19, 7, C.dress);
    r(-9, 21, 2, 6, C.dressLight, 0.6);
    r(7, 21, 2, 7, C.dressDark, 0.9);
    r(-9, 21, 19, 1, C.dressLight, 0.35);
    r(-4, 20, 1, 5, C.dressDark, 0.7);
    r(0, 20, 1, 5, C.dressDark, 0.6);
    r(4, 20, 1, 5, C.dressDark, 0.75);
    r(-9, 15, 19, 1, C.cream, 0.9);
    r(-8, 14, 1, 1, C.cream, 0.8);
    r(-4, 14, 1, 1, C.cream, 0.8);
    r(0, 14, 1, 1, C.cream, 0.8);
    r(4, 14, 1, 1, C.cream, 0.8);
    r(8, 14, 1, 1, C.creamShade, 0.8);

    // --- leher ---
    u(-1, 45, 3, 6, C.skinF);
    u(1, 45, 1, 6, C.skinFShade, 0.6);

    // --- torso: gaun sage dengan kerah krem & pita persik ---
    u(-7, 39, 15, 17, C.dress);
    u(-7, 39, 1, 15, C.dressLight, 0.65);
    u(6, 39, 2, 16, C.dressDark, 0.9);
    u(-6, 39, 12, 1, C.dressLight, 0.55);
    u(-7, 22, 15, 2, C.dressDeep, 0.75);
    u(-1, 32, 1, 9, C.dressDeep, 0.45);
    // panel krem di dada
    u(-2, 37, 5, 6, C.cream);
    u(2, 37, 1, 6, C.creamShade, 0.9);
    u(-2, 37, 1, 6, '#ffffff', 0.18);
    // kerah
    u(-5, 37, 3, 2, C.cream);
    u(3, 37, 3, 2, C.cream);
    u(-5, 35, 3, 1, C.creamShade, 0.8);
    u(3, 35, 3, 1, C.creamShade, 0.8);
    // pita persik
    u(-4, 36, 3, 2, C.ribbon);
    u(2, 36, 3, 2, C.ribbon);
    u(-1, 36, 3, 2, C.ribbonDark);
    u(-4, 36, 1, 1, '#ffffff', 0.22);
    u(2, 36, 1, 1, '#ffffff', 0.18);
    u(-3, 34, 1, 2, C.ribbon, 0.95);
    u(3, 34, 1, 2, C.ribbon, 0.95);

    // --- lengan (lengan pendek gelembung krem + lengan kulit) ---
    const topShift = -Math.round(leanK * clamp((36 - 24) / 15, 0, 1));
    const sleeve = (sx) => {
      u(sx - 2, 38, 5, 6, C.cream);
      u(sx - 2, 38, 1, 6, '#ffffff', 0.22);
      u(sx + 2, 38, 1, 6, C.creamShade, 0.9);
      u(sx - 2, 33, 5, 1, C.creamShade, 0.85);
    };
    const arm = (sx, e, h) => {
      const x0 = sx + topShift;
      pixelLine(cx + x0, gy - 36 - b, cx + e[0], gy - e[1] - b, 3, C.skinF);
      pixelLine(cx + x0, gy - 35 - b, cx + e[0], gy - e[1] - 1 - b, 1, C.skinFLight, 0.4);
      pixelLine(cx + e[0], gy - e[1] - b, cx + h[0], gy - h[1] - b, 3, C.skinF);
      drawHand(cx, gy - b, h[0], h[1], C.skinF, C.skinFShade, C.skinFLight);
    };

    const eL = s.elbowL || [-10, 28];
    const hL = s.handL || [-4, 23];
    const eR = s.elbowR || [10, 28];
    const hR = s.handR || [3, 23];
    arm(-8, eL, hL);
    arm(8, eR, hR);
    sleeve(-8);
    sleeve(8);

    // --- kepala ---
    drawFemaleHead(cx, s, C);
  }

  function drawFemaleHead(cx, s, C) {
    const X = cx + (s.hx || 0);
    const Y = GROUND_Y + 2 - (s.bob || 0) - (s.hy || 0);
    const sk = s.headSkew || 0;
    const lockDx = s.lockDx || 0;
    const r = (lx, ty, w, h, c, a = 1) => {
      for (let j = 0; j < h; j++) {
        const rt = ty - j;
        const dx = Math.round(
          sk * Math.max(0, rt - 45) + (rt < 45 ? lockDx * Math.min(1, (45 - rt) / 8) : 0)
        );
        fill(X + lx + dx, Y - rt, w, 1, c, a);
      }
    };

    // rambut panjang (sisi kiri & kanan)
    r(-9, 53, 3, 18, C.hairF);
    r(-7, 53, 1, 17, C.hairFDark, 0.55);
    r(-9, 52, 1, 13, C.hairFHi, 0.6);
    r(-9, 37, 3, 2, C.hairFDark, 0.85);
    r(6, 53, 3, 18, C.hairF);
    r(8, 53, 1, 17, C.hairFDark, 0.7);
    r(6, 52, 1, 10, C.hairFHi, 0.3);
    r(6, 37, 3, 2, C.hairFDark, 0.85);
    // rambut belakang
    r(-7, 53, 15, 8, C.hairFDark);

    // wajah
    r(-5, 54, 11, 10, C.skinF);
    r(4, 52, 2, 7, C.skinFShade, 0.42);
    r(-5, 51, 1, 6, C.skinFLight, 0.5);
    r(-4, 45, 9, 1, C.skinFShade, 0.5);

    // rambut atas & poni
    r(-4, 56, 9, 1, C.hairF);
    r(-6, 55, 13, 1, C.hairF);
    r(-7, 54, 15, 1, C.hairF);
    r(-7, 53, 15, 1, C.hairF);
    r(-7, 52, 7, 1, C.hairF);
    r(2, 52, 6, 1, C.hairF);
    r(-8, 52, 2, 5, C.hairF);
    r(7, 52, 2, 5, C.hairF);
    // kilau rambut
    r(-3, 55, 4, 1, C.hairFHi, 0.85);
    r(-5, 54, 2, 1, C.hairFHi, 0.55);
    r(2, 54, 3, 1, C.hairFHi, 0.35);
    r(-8, 50, 1, 5, C.hairFHi, 0.5);
    r(8, 50, 1, 4, C.hairFDark, 0.6);

    const lk = clamp(s.look || 0, -1, 1);
    const ex = Math.round(lk);
    const mx = Math.round(lk * 0.5);

    // alis
    r(-4 + ex, 51, 2, 1, C.hairFDark, 0.85);
    r(2 + ex, 51, 2, 1, C.hairFDark, 0.85);

    // mata
    if (s.eyeStyle === 'asleep') {
      r(-4 + ex, 49, 1, 1, C.eye, 0.95);
      r(-3 + ex, 48, 2, 1, C.eye, 0.95);
      r(-1 + ex, 49, 1, 1, C.eye, 0.95);
      r(2 + ex, 49, 1, 1, C.eye, 0.95);
      r(3 + ex, 48, 2, 1, C.eye, 0.95);
      r(5 + ex, 49, 1, 1, C.eye, 0.95);
    } else if (s.blink) {
      r(-5 + ex, 48, 3, 1, C.eye, 0.92);
      r(2 + ex, 48, 3, 1, C.eye, 0.92);
    } else if (s.eyeStyle === 'laugh') {
      r(-4 + ex, 48, 1, 1, C.eye);
      r(-3 + ex, 49, 2, 1, C.eye);
      r(-1 + ex, 48, 1, 1, C.eye);
      r(2 + ex, 48, 1, 1, C.eye);
      r(3 + ex, 49, 2, 1, C.eye);
      r(5 + ex, 48, 1, 1, C.eye);
    } else {
      r(-4 + ex, 48, 2, 2, C.eye);
      r(2 + ex, 48, 2, 2, C.eye);
      r(-4 + ex, 49, 1, 1, C.eyeHi, 0.95);
      r(2 + ex, 49, 1, 1, C.eyeHi, 0.95);
      r(-3 + ex, 48, 1, 1, C.eyeMid, 0.9);
      r(3 + ex, 48, 1, 1, C.eyeMid, 0.9);
    }

    // hidung, pipi, anting
    r(mx, 47, 1, 1, C.skinFShade, 0.85);
    r(-5, 47, 1, 1, C.blush, 0.42);
    r(4, 47, 1, 1, C.blush, 0.42);
    r(-6, 46, 1, 1, C.earring, 0.92);
    r(6, 46, 1, 1, C.earring, 0.82);

    // mulut
    const mo = s.mouth || 'closed';
    if (mo === 'laugh') {
      r(-2 + mx, 46, 5, 2, C.mouth);
      r(-3 + mx, 47, 1, 1, C.mouth);
      r(2 + mx, 47, 1, 1, C.mouth);
      r(-1 + mx, 45, 3, 1, C.mouthHi, 0.7);
    } else if (mo === 'talk') {
      r(-1 + mx, 46, 3, 2, C.mouth);
      r(-1 + mx, 47, 2, 1, C.mouthHi, 0.6);
    } else if (mo === 'smile' || mo === 'tiny') {
      r(-1 + mx, 46, 3, 1, C.mouth);
      r(-2 + mx, 47, 1, 1, C.mouth, 0.8);
      r(2 + mx, 47, 1, 1, C.mouth, 0.8);
    } else {
      r(-1 + mx, 46, 2, 1, C.mouth);
    }

    // rim light cuaca di sisi kiri
    if (s.rimL) {
      r(-9, 50, 1, 9, s.rimL, 0.42);
      r(-6, 55, 1, 1, s.rimL, 0.55);
      r(-8, 53, 1, 1, s.rimL, 0.5);
      r(-10, 33, 1, 4, s.rimL, 0.5);
    }
  }

  function drawUmbrella(t, w, wind, C, opt) {
    const handX = MALE_X + opt.lx;
    const handY = GROUND_Y - opt.ty - (opt.bob || 0);
    const sway = Math.sin(t * 1.12) * 1.5 + Math.sin(t * 0.5 + 0.8) * 0.6 + wind * 0.5;
    const apexY = 351 - (opt.bob || 0);
    const half = 33;
    const umX = 172;
    const topShift = Math.round(sway * ((handY - apexY) / 52));
    const cxU = umX + topShift;

    // gagang payung dari tangan ke kanopi
    pixelLine(handX + 1, handY + 2, umX, apexY + 15, 2, C.pole);
    pixelLine(handX + 1, handY + 2, umX, apexY + 15, 1, C.poleLight, 0.45);
    // pegangan melengkung di bawah tangan
    fill(handX, handY + 3, 4, 2, C.poleDark);
    fill(handX + 3, handY + 1, 1, 4, C.poleDark);
    fill(handX - 1, handY + 5, 4, 1, C.pole);

    // kanopi (tiga panel dengan ujung bergelombang)
    for (let dx = -half; dx <= half; dx++) {
      const k = Math.abs(dx) / half;
      const topY = apexY + Math.round(15 * (1 - Math.sqrt(Math.max(0, 1 - k * k))));
      const pos = ((dx + half) / (2 * half)) * 3;
      const panel = Math.min(2, Math.floor(pos));
      const local = pos - panel;
      const botY = apexY + 17 + Math.round(2.1 * Math.sin(local * Math.PI));
      const isRib = dx === -half || dx === -11 || dx === 11 || dx === half;
      for (let y = topY; y <= botY; y++) {
        const row = y - apexY;
        let c;
        if (isRib) {
          c = C.umbrellaRib;
        } else if (panel === 1) {
          c = row <= 2 ? C.umbrellaB : row >= 15 || dx > 12 ? C.umbrellaBDark : C.umbrellaB;
        } else {
          c = row <= 2 ? C.umbrellaALight : (dx < -half * 0.5 && row > 9) || (dx > half * 0.4 && row > 9) ? C.umbrellaADark : C.umbrellaA;
        }
        fill(cxU + dx, y, 1, 1, c, 1);
      }
      // tepi bawah sedikit lebih gelap
      if (!isRib) fill(cxU + dx, botY, 1, 1, C.umbrellaRib, 0.28);
    }
    // puncak payung
    fill(cxU - 2, apexY - 1, 5, 2, C.umbrellaRib);
    fill(cxU - 1, apexY - 2, 3, 1, C.umbrellaA);
    fill(cxU, apexY - 5, 1, 3, C.tip);

    // cipratan hujan kecil di atas kanopi
    for (let i = 0; i < 4; i++) {
      const ph = fract(t * 2.1 + i * 0.31);
      if (ph > 0.65) continue;
      const k2 = ph / 0.65;
      const sx = cxU - 24 + i * 15 + Math.round(Math.sin(t * 4 + i * 2) * 2);
      const localK = clamp(Math.abs(sx - cxU) / half, 0, 1);
      const sy = apexY + Math.round(15 * (1 - Math.sqrt(1 - localK * localK))) - 1 - Math.round(Math.sin(k2 * Math.PI) * 2.4);
      fill(sx, sy, 1, 1, C.umbrellaALight, 0.85 * (1 - k2));
      if (k2 < 0.5) fill(sx + 1, sy + 1, 1, 1, C.umbrellaALight, 0.5);
    }
  }

  function drawBreath(x0, y0, t, phase, wind, C) {
    const p = fract(t / 2.8 + phase);
    if (p > 0.52) return;
    const k = p / 0.52;
    const x = Math.round(x0 + 2 + k * (5 + Math.max(0, wind) * 2.4));
    const y = Math.round(y0 - 1 - k * 8);
    const a = (1 - k) * 0.55;
    fill(x, y, 1, 1, C.snow, a);
    if (k > 0.2) fill(x + 1, y - 1, 1, 1, C.snow, a * 0.8);
    if (k > 0.45) fill(x + 2, y - 2, 1, 1, C.snow, a * 0.6);
  }

  function win(u, a, b, r = 0.18) {
    return smooth(a - r, a, u) * (1 - smooth(b, b + r, u));
  }

  function blinkAt(t, phase, period = 3.4) {
    const k = (((t / period + phase) % 1) + 1) % 1;
    return k > 0.95;
  }

  function laughState(u, c, dur = 1.05) {
    const d = u - c;
    if (d < 0 || d > dur) return { amt: 0, bob: 0 };
    const k = d / dur;
    const amt = Math.sin(k * Math.PI);
    return { amt, bob: Math.round(Math.abs(Math.sin(k * Math.PI * 2.5)) * amt * 1.7) };
  }

  function drawBenchScene(t, w, wind, ev, season) {
    const C = getCharPalette(w);
    const u = ((t % 10) + 10) % 10;
    const breathM = Math.sin(t * 1.7) > 0.3 ? 1 : 0;
    const breathF = Math.sin(t * 1.7 + 1.1) > 0.3 ? 1 : 0;

    const ms = {
      bob: breathM, look: 0, blink: blinkAt(t, 0.1), eyeStyle: 'open', mouth: 'closed',
      hy: 0, hx: 0, elbowL: [-12, 29], handL: [-5, 23], elbowR: [12, 29], handR: [5, 23],
      skipR: false, rimL: null,
    };
    const fs = {
      bob: breathF, look: 0, blink: blinkAt(t, 0.63), eyeStyle: 'open', mouth: 'closed',
      hy: 0, hx: 0, leanK: 0, headSkew: 0, lockDx: Math.sin(t * 1.5) * 0.7,
      elbowL: [-9, 28], handL: [-3, 23], elbowR: [9, 28], handR: [2, 23], rimL: null,
    };
    let wrap = false;
    let umbrella = null;

    if (w.sunny) {
      const talkM = Math.max(win(u, 0.9, 3.75), win(u, 6.05, 8.3));
      const talkF = Math.max(win(u, 4.95, 5.85), win(u, 7.0, 7.45));
      const l1 = laughState(u, 3.95, 1.0);
      const l2 = laughState(u, 8.45, 1.0);
      const la = l1.amt >= l2.amt ? l1 : l2;
      const laughing = la.amt > 0.2;
      ms.look = Math.max(win(u, 2.2, 3.9), win(u, 4.25, 6.0, 0.12), win(u, 6.8, 9.85), laughing ? 1 : 0);
      fs.look = Math.max(win(u, 1.4, 9.85), laughing ? 1 : 0);
      ms.bob = breathM + (laughing ? la.bob : 0);
      fs.bob = breathF + (laughing ? Math.round(la.bob * 0.85) : 0);
      if (laughing) {
        ms.eyeStyle = 'laugh'; ms.mouth = 'laugh';
        fs.eyeStyle = 'laugh'; fs.mouth = 'laugh';
      } else {
        const gm = talkM > 0.45;
        const gf = talkF > 0.45;
        ms.mouth = gm && Math.sin(t * 15.5) > -0.25 ? 'talk' : 'smile';
        fs.mouth = gf && Math.sin(t * 15.5 + 1) > -0.2 ? 'talk' : 'smile';
        if (gm) {
          ms.elbowR = [12 + Math.round(Math.sin(t * 1.9) * 0.6), 29];
          ms.handR = [11 + Math.round(Math.sin(t * 3.2) * 1.3), 33 + Math.round(Math.sin(t * 2.4) * 1.6)];
        }
        if (gf) {
          fs.elbowL = [-11, 29];
          fs.handL = [-8 + Math.round(Math.sin(t * 3.4) * 1.4), 31 + Math.round(Math.sin(t * 2.7) * 1.6)];
        }
      }
      fs.lockDx = Math.sin(t * 1.7 + 0.6) * 1.0;
    } else if (w.rain) {
      fs.leanK = 1; fs.hx = -2; fs.headSkew = -0.05;
      fs.look = -0.4; fs.mouth = 'smile';
      ms.look = 0.2; ms.mouth = 'smile';
      ms.elbowL = [-11, 29]; ms.handL = [-4, 23];
      ms.elbowR = [13, 29]; ms.handR = [12, 35];
      fs.elbowL = [-9, 28]; fs.handL = [-5, 26];
      fs.elbowR = [9, 28]; fs.handR = [2, 23];
      umbrella = { lx: 12, ty: 35, bob: ms.bob };
      ms.blink = blinkAt(t, 0.2, 3.8);
      fs.blink = blinkAt(t, 0.7, 3.8);
    } else if (w.snow) {
      fs.leanK = 1; fs.hx = -1; fs.headSkew = -0.05;
      fs.look = -0.2; fs.mouth = 'smile';
      ms.look = 0.2;
      ms.hy = 1; fs.hy = 1;
      const rub = Math.max(win(u, 1.8, 3.7), win(u, 6.6, 8.5));
      if (rub > 0.45) {
        const off = Math.round(Math.sin(t * 24) * 1.5);
        ms.elbowL = [-10, 28]; ms.handL = [-2 + off, 30];
        ms.elbowR = [10, 28]; ms.handR = [1 + off, 30];
        fs.elbowL = [-9, 28]; fs.handL = [-2 + off, 29];
        fs.elbowR = [9, 28]; fs.handR = [1 + off, 29];
      } else {
        ms.elbowL = [-12, 29]; ms.handL = [-5, 23];
        ms.elbowR = [12, 29]; ms.handR = [5, 23];
        fs.elbowL = [-9, 28]; fs.handL = [-3, 23];
        fs.elbowR = [9, 28]; fs.handR = [2, 23];
      }
      ms.blink = blinkAt(t, 0.25, 4.2);
      fs.blink = blinkAt(t, 0.75, 4.2);
    } else if (w.night) {
      fs.leanK = 7; fs.hx = -9; fs.hy = 2; fs.headSkew = -0.28;
      fs.eyeStyle = 'asleep'; fs.mouth = 'closed'; fs.look = 0;
      fs.elbowL = [-12, 29]; fs.handL = [-7, 23];
      fs.elbowR = [5, 29]; fs.handR = [0, 23];
      fs.bob = Math.sin(t * 1.25) > 0.2 ? 1 : 0;
      ms.look = win(u, 2.6, 4.0, 0.4) * 0.6;
      ms.mouth = 'smile';
      ms.blink = blinkAt(t, 0.3, 4.6);
      ms.skipR = true;
      wrap = true;
      ms.rimL = C.rimCool;
      fs.rimL = C.rimCool;
      fs.lockDx = 0;
    } else if (w.sunset) {
      const glanceF = win(u, 6.4, 7.6, 0.45);
      const glanceM = win(u, 7.9, 8.9, 0.45);
      ms.look = -0.8 + glanceM * 1.8;
      fs.look = -0.8 + glanceF * 1.8;
      ms.mouth = glanceM > 0.5 ? 'smile' : 'closed';
      fs.mouth = glanceF > 0.5 ? 'smile' : 'closed';
      fs.leanK = 1; fs.hx = -1; fs.headSkew = -0.04;
      ms.rimL = C.rim; fs.rimL = C.rim;
      ms.blink = blinkAt(t, 0.15, 4.0);
      fs.blink = blinkAt(t, 0.65, 4.0);
    } else {
      // cloudy — duduk tenang, rambut tertiup angin
      fs.lockDx = clamp(Math.sin(t * 2.6) * 1.3 + wind * 0.9, -3, 3);
      fs.leanK = 1; fs.hx = -1; fs.headSkew = -0.05;
      fs.mouth = win(u, 4.0, 5.2, 0.4) > 0.5 ? 'smile' : 'closed';
      ms.blink = blinkAt(t, 0.35, 3.9);
      fs.blink = blinkAt(t, 0.8, 3.9);
    }

    // Event pose blending (jeda envelope di dalam event)
    applyEventPose(ev, ms, fs);

    // --- gambar ---
    drawBench(t, w, C, w.snow || (season === 3 && !w.snow));
    if (umbrella) drawUmbrella(t, w, wind, C, umbrella);
    drawMale(MALE_X, ms, C);
    drawFemale(FEMALE_X, fs, C);

    if (wrap) {
      const gy = GROUND_Y;
      const b = ms.bob || 0;
      const pu = (x0, ty0, x1, ty1, size, c, a = 1) =>
        pixelLine(MALE_X + x0, gy - ty0 - b, MALE_X + x1, gy - ty1 - b, size, c, a);
      pu(8, 42, 12, 30, 4, C.shirt);
      pu(9, 43, 13, 31, 1, C.shirtLight, 0.45);
      pu(12, 30, 31, 28, 3, C.shirt);
      pu(12, 31, 31, 29, 1, C.shirtLight, 0.35);
      drawHand(MALE_X, gy - b, 32, 28, C.skinM, C.skinMShade, C.skinMLight);
      // kilau bulan di lengan
      fill(MALE_X + 13, gy - 30 - b, 1, 1, C.rimCool, 0.55);
    }

    if (w.snow) {
      const gy = GROUND_Y;
      const mb = ms.bob || 0;
      const fb = fs.bob || 0;
      // salju di rambut & bahu
      fill(MALE_X - 4, gy - 63 - mb - 1, 8, 1, C.snow, 0.95);
      fill(MALE_X - 1, gy - 64 - mb - 1, 4, 1, C.snow, 0.9);
      fill(MALE_X - 5, gy - 62 - mb, 11, 1, C.snowShade, 0.35);
      fill(FEMALE_X + fs.hx - 3, gy - 56 - fb - 1, 7, 1, C.snow, 0.95);
      fill(FEMALE_X + fs.hx, gy - 57 - fb - 1, 3, 1, C.snow, 0.9);
      fill(MALE_X - 7, gy - 42 - mb, 4, 1, C.snow, 0.9);
      fill(MALE_X + 2, gy - 42 - mb, 5, 1, C.snow, 0.85);
      fill(FEMALE_X + fs.hx - 6, gy - 37 - fb, 4, 1, C.snow, 0.9);
      fill(FEMALE_X + fs.hx + 2, gy - 37 - fb, 4, 1, C.snow, 0.85);
      // embusan napas hangat
      drawBreath(MALE_X + 1, gy - 50 - mb - ms.hy, t, 0.0, 0, C);
      drawBreath(FEMALE_X + 1 + fs.hx, gy - 44 - fb - fs.hy, t, 0.5, 0, C);
    }
  }

  // ----- kunang-kunang, debu cahaya & kupu-kupu -------------------------------

  const FIREFLIES = [];
  for (let i = 0; i < 27; i++) {
    const inCanopy = i < 6;
    FIREFLIES.push({
      x: 10 + rng() * 250,
      y: inCanopy ? 128 + rng() * 112 : 296 + rng() * 270,
      ax: 7 + rng() * (inCanopy ? 15 : 24),
      ay: 5 + rng() * (inCanopy ? 10 : 14),
      sx: 0.18 + rng() * 0.34,
      sy: 0.25 + rng() * 0.42,
      phase: rng() * TAU,
      tw: 0.6 + rng() * 1.3,
      radius: i % 5 === 0 ? 4 : 3,
      warm: rng() < 0.42,
      small: i > 19,
    });
  }

  function drawFireflies(t, w) {
    const P = w.P;
    const cool = css(P.firefly);
    const warmC = css(P.fireflyWarm);
    const prev = G.globalAlpha;
    const prevOp = G.globalCompositeOperation;
    G.globalCompositeOperation = 'lighter';
    for (const f of FIREFLIES) {
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * f.tw + f.phase * 2.1), 1.5);
      const a = 0.16 + 0.84 * pulse;
      if (a < 0.03) continue;
      const x = f.x + Math.sin(t * f.sx + f.phase) * f.ax + Math.sin(t * f.sx * 0.43 + f.phase * 2) * f.ax * 0.35;
      const y = f.y + Math.sin(t * f.sy + f.phase * 1.3) * f.ay + Math.cos(t * f.sy * 0.6 + f.phase) * f.ay * 0.4;
      const px = Math.round(x);
      const py = Math.round(y);
      const col = f.warm ? warmC : cool;
      const r = f.small ? f.radius - 1 : f.radius;
      pixelDiamond(px, py, r + 3, col, 0.04 * a);
      pixelDiamond(px, py, r + 1, col, 0.09 * a);
      pixelDiamond(px, py, Math.max(1, r - 1), col, 0.2 * a);
      G.globalAlpha = prev * Math.min(1, a * 1.18);
      G.fillStyle = '#fff9dc';
      G.fillRect(px - (r >= 4 ? 1 : 0), py - (r >= 4 ? 1 : 0), r >= 4 ? 2 : 1, r >= 4 ? 2 : 1);
    }
    G.globalAlpha = prev;
    G.globalCompositeOperation = prevOp;
  }

  const MOTES = [];
  for (let i = 0; i < 30; i++) {
    MOTES.push({
      x: 12 + rng() * 246,
      y: 60 + rng() * 500,
      ax: 5 + rng() * 14,
      ay: 4 + rng() * 12,
      sx: 0.22 + rng() * 0.35,
      sy: 0.2 + rng() * 0.3,
      phase: rng() * TAU,
      tw: 0.5 + rng() * 1.2,
      big: i % 6 === 0,
    });
  }

  function drawMotes(t, w) {
    const count = w.sunny ? 24 : w.sunset ? 20 : 0;
    if (!count) return;
    const P = w.P;
    const col = css(mixRgb(P.sunCore, [255, 226, 170], 0.5));
    const prev = G.globalAlpha;
    G.globalCompositeOperation = 'lighter';
    G.fillStyle = col;
    for (let i = 0; i < count; i++) {
      const m = MOTES[i];
      const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * m.tw + m.phase), 2);
      const x = Math.round(m.x + Math.sin(t * m.sx + m.phase) * m.ax);
      const y = Math.round(m.y + Math.sin(t * m.sy + m.phase * 1.4) * m.ay - ((t * 1.2 + i * 7) % 14));
      G.globalAlpha = prev * (0.16 + 0.34 * pulse);
      G.fillRect(x, y, 1, 1);
      if (m.big) {
        G.globalAlpha = prev * (0.07 + 0.18 * pulse);
        G.fillRect(x - 2, y, 1, 1);
        G.fillRect(x + 2, y, 1, 1);
        G.fillRect(x, y - 2, 1, 1);
        G.fillRect(x, y + 2, 1, 1);
      }
    }
    G.globalAlpha = prev;
    G.globalCompositeOperation = 'source-over';
  }

  const BUTTERFLIES = [
    { cx: 84, cy: 426, ax: 26, ay: 16, sx: 0.43, sy: 0.61, phase: 0.3 },
    { cx: 166, cy: 452, ax: 22, ay: 15, sx: 0.37, sy: 0.55, phase: 2.1 },
    { cx: 48, cy: 470, ax: 18, ay: 13, sx: 0.5, sy: 0.7, phase: 4.0 },
  ];

  function drawButterflies(t, w) {
    if (!w.sunny) return;
    const P = w.P;
    const cols = [P.flowerCream, P.flowerYellow, P.flowerCoral].map((c) => css(c));
    const lights = cols.map((_, i) => css(mixRgb([P.flowerCream, P.flowerYellow, P.flowerCoral][i], [255, 255, 255], 0.5)));
    const body = css(P.barkDark);
    for (let i = 0; i < BUTTERFLIES.length; i++) {
      const b = BUTTERFLIES[i];
      const x = b.cx + Math.sin(t * b.sx + b.phase) * b.ax + Math.sin(t * b.sx * 0.53 + b.phase * 1.6) * b.ax * 0.42;
      const y = b.cy + Math.sin(t * b.sy + b.phase * 1.4) * b.ay + Math.sin(t * 0.9 + b.phase) * 4;
      const px = Math.round(x);
      const py = Math.round(y);
      const open = Math.sin(t * 13 + b.phase * 2) > -0.1;
      fill(px, py - 1, 1, 3, body, 0.82);
      if (open) {
        fill(px - 2, py - 1, 2, 1, cols[i], 0.95);
        fill(px - 2, py, 2, 1, lights[i], 0.9);
        fill(px + 1, py - 1, 2, 1, cols[i], 0.95);
        fill(px + 1, py, 2, 1, lights[i], 0.9);
        fill(px - 1, py - 2, 1, 1, lights[i], 0.8);
        fill(px + 1, py - 2, 1, 1, lights[i], 0.8);
      } else {
        fill(px - 1, py - 1, 1, 2, cols[i], 0.9);
        fill(px + 1, py - 1, 1, 2, cols[i], 0.9);
      }
    }
  }

  // ----- hujan, genangan, salju, kilat & kabut --------------------------------

  const mod = (v, m) => ((v % m) + m) % m;

  const RAIN_DROPS = [];
  for (let i = 0; i < 148; i++) {
    const far = i < 92;
    RAIN_DROPS.push({
      x: rng(),
      y: rng(),
      far,
      speed: far ? 150 + rng() * 70 : 220 + rng() * 95,
      len: far ? 2 + Math.floor(rng() * 2) : 4 + Math.floor(rng() * 4) + (i % 11 === 0 ? 2 : 0),
      alpha: far ? 0.26 + rng() * 0.26 : 0.42 + rng() * 0.36,
    });
  }

  function drawRain(t, w) {
    const P = w.P;
    const top = view.top - 18;
    const span = view.bottom - view.top + 36;
    const wd = ART_W + 36;
    const farCol = css(P.rainColFar);
    const nearCol = css(P.rainCol);
    const prev = G.globalAlpha;
    G.fillStyle = nearCol;
    for (const d of RAIN_DROPS) {
      const y = top + mod(d.y * span + t * d.speed, span);
      const x = mod(d.x * wd + y * 0.22 - t * 9, wd) - 18;
      const px = Math.round(x);
      const py = Math.round(y);
      if (px < -3 || px > ART_W + 3) continue;
      G.globalAlpha = prev * d.alpha;
      G.fillStyle = d.far ? farCol : nearCol;
      if (d.len <= 2) {
        G.fillRect(px, py, 1, d.len);
      } else {
        const lower = Math.max(1, Math.round(d.len * 0.34));
        G.fillRect(px, py, 1, d.len - lower);
        G.fillRect(px + 1, py + d.len - lower, 1, lower);
      }
    }
    G.globalAlpha = prev;
    G.fillStyle = nearCol;
  }

  const SPLASHES = [];
  for (let i = 0; i < 34; i++) {
    const y = Math.round(316 + hash(i, 3) * 290);
    SPLASHES.push({ x: Math.round(8 + hash(i, 11) * (ART_W - 16)), y, seed: hash(i, 23) });
  }

  function drawRainSplashes(t, w) {
    const P = w.P;
    const col = css(P.rainCol);
    const prev = G.globalAlpha;
    G.fillStyle = col;
    for (const s of SPLASHES) {
      const life = fract(t * 1.45 + s.seed);
      if (life > 0.2) continue;
      const k = life / 0.2;
      G.globalAlpha = prev * (1 - k) * 0.55;
      if (k < 0.5) {
        G.fillRect(s.x, s.y, 1, 1);
        G.fillRect(s.x - 1, s.y, 1, 1);
      } else {
        G.fillRect(s.x, s.y, 1, 1);
        G.fillRect(s.x - 2, s.y - 1, 1, 1);
        G.fillRect(s.x + 2, s.y - 1, 1, 1);
        G.fillRect(s.x - 1, s.y - 2, 1, 1);
        G.fillRect(s.x + 1, s.y - 2, 1, 1);
      }
    }
    G.globalAlpha = prev;
  }

  function drawPuddleRipples(t, w) {
    if (!w.rain) return;
    const P = w.P;
    const hi = css(P.puddleHi);
    const deep = css(P.puddleDeep);
    const prev = G.globalAlpha;
    for (const p of PUDDLES) {
      // dua riak bertahap per genangan
      for (let r = 0; r < 2; r++) {
        const life = fract(t * 0.58 + p.seed + r * 0.5);
        if (life > 0.92) continue;
        const grow = 1 - Math.pow(1 - life, 2);
        const rx = p.rx * (0.14 + 0.6 * grow);
        const ry = Math.max(0.6, p.ry * (0.18 + 0.64 * grow));
        const a = (1 - life) * (r === 0 ? 0.66 : 0.46);
        const cx = p.x;
        const cy = p.y - 1;
        // busur atas (terang) dan bawah (gelap)
        fill(cx - rx * 0.62, cy - ry, rx * 1.24, 1, hi, a);
        fill(cx - rx * 0.32, cy - ry - 1, rx * 0.64, 1, hi, a * 0.45);
        fill(cx - rx * 0.5, cy + ry, rx, 1, deep, a * 0.5);
        if (r === 0 && life < 0.22) {
          const k = 1 - life / 0.22;
          fill(cx, cy - 1, 1, 1, '#ffffff', 0.75 * k);
          fill(cx - 1, cy - 2, 1, 1, hi, 0.7 * k);
          fill(cx + 1, cy - 2, 1, 1, hi, 0.7 * k);
        }
      }
      // kilau kecil yang bergoyang
      const gl = 0.25 + 0.25 * Math.sin(t * 1.8 + p.seed * 20);
      if (gl > 0.2) fill(p.x + Math.round(Math.sin(t * 0.9 + p.seed * 12) * p.rx * 0.4), p.y - 1, 2, 1, hi, gl);
    }
    G.globalAlpha = prev;
  }

  const SNOW_FLAKES = [];
  for (let i = 0; i < 165; i++) {
    const big = i < 28;
    SNOW_FLAKES.push({
      x: rng(),
      y: rng(),
      big,
      speed: big ? 30 + rng() * 22 : 12 + rng() * 19,
      amp: 4 + rng() * (big ? 13 : 8),
      sway: 0.55 + rng() * 1.05,
      phase: rng() * TAU,
      drift: -5 + rng() * 9,
      alpha: big ? 0.78 + rng() * 0.22 : 0.5 + rng() * 0.42,
      glint: rng() < 0.22,
    });
  }

  function drawSnow(t, w) {
    const P = w.P;
    const white = css(P.snowCol);
    const soft = css(mixRgb(P.snowCol, P.snowShade, 0.5));
    const top = view.top - 12;
    const span = view.bottom - view.top + 24;
    const wd = ART_W + 16;
    const prev = G.globalAlpha;
    for (let i = 0; i < SNOW_FLAKES.length; i++) {
      const f = SNOW_FLAKES[i];
      const y = top + mod(f.y * span + t * f.speed, span);
      const x = mod(f.x * ART_W + Math.sin(t * f.sway + f.phase) * f.amp + t * f.drift, wd) - 8;
      const twinkle = f.glint ? 0.72 + 0.28 * Math.sin(t * 2.4 + f.phase) : 1;
      const px = Math.round(x);
      const py = Math.round(y);
      G.globalAlpha = prev * f.alpha * twinkle;
      G.fillStyle = f.big ? white : soft;
      if (f.big) {
        G.fillRect(px, py, 2, 2);
        G.globalAlpha = prev * f.alpha * twinkle * 0.45;
        G.fillRect(px + 1, py + 2, 1, 1);
        if (f.glint) {
          G.globalAlpha = prev * f.alpha * twinkle * 0.55;
          G.fillRect(px - 1, py, 1, 2);
          G.fillRect(px + 2, py, 1, 2);
        }
      } else {
        G.fillRect(px, py, 1, 1);
        if (f.glint && twinkle > 0.9) {
          G.globalAlpha = prev * 0.28 * twinkle;
          G.fillRect(px - 1, py, 1, 1);
          G.fillRect(px + 1, py, 1, 1);
          G.fillRect(px, py - 1, 1, 1);
          G.fillRect(px, py + 1, 1, 1);
        }
      }
    }
    G.globalAlpha = prev;
    // lapisan kabut salju tipis di dekat tanah
    pixelEllipse(90, 344, 95, 4, soft, 0.1);
    pixelEllipse(190, 372, 88, 4, soft, 0.08);
  }

  // kilat hujan yang lembut: satu kejadian per kemunculan cuaca
  function lightningState(localT) {
    const m = mod(localT - 3.9, 9.2);
    if (m > 0.86) return { flash: 0, bolt: 0 };
    const p1 = Math.exp(-Math.pow((m - 0.055) / 0.034, 2));
    const p2 = 0.62 * Math.exp(-Math.pow((m - 0.265) / 0.052, 2));
    const tail = 0.3 * Math.max(0, 1 - m / 0.86);
    return {
      flash: Math.min(1, p1 + p2 + tail * 0.35),
      bolt: Math.min(1, p1 * 1.1 + p2 * 0.8 + (m > 0.035 && m < 0.44 ? 0.3 : 0)),
    };
  }

  function drawLightningBolt(localT, w) {
    const st = lightningState(localT);
    if (st.bolt < 0.02) return;
    const boltCol = '#f1f6ff';
    const prevA = G.globalAlpha;
    G.save();
    G.globalCompositeOperation = 'lighter';
    pixelEllipse(79, 122, 30, 42, '#a9c6ff', 0.075 * st.bolt);
    pixelCircle(79, 136, 20, '#c4d8ff', 0.06 * st.bolt);
    G.restore();
    G.globalAlpha = prevA * st.bolt * 0.42;
    G.strokeStyle = boltCol;
    G.lineWidth = 3;
    G.beginPath();
    G.moveTo(86, 92);
    G.lineTo(78, 110);
    G.lineTo(86, 122);
    G.lineTo(74, 143);
    G.lineTo(81, 151);
    G.lineTo(68, 172);
    G.stroke();
    G.globalAlpha = prevA * st.bolt * 0.95;
    G.lineWidth = 1;
    G.beginPath();
    G.moveTo(86.5, 92);
    G.lineTo(78.5, 110);
    G.lineTo(86.5, 122);
    G.lineTo(74.5, 143);
    G.lineTo(81.5, 151);
    G.lineTo(68.5, 172);
    G.stroke();
    G.globalAlpha = prevA * st.bolt * 0.7;
    G.beginPath();
    G.moveTo(78.5, 110);
    G.lineTo(69.5, 118);
    G.lineTo(66.5, 126);
    G.moveTo(74.5, 143);
    G.lineTo(86.5, 148);
    G.lineTo(90.5, 156);
    G.stroke();
    G.globalAlpha = prevA;
  }

  function drawLightningFlash(localT, w) {
    const st = lightningState(localT);
    if (st.flash < 0.012) return;
    G.save();
    G.globalCompositeOperation = 'lighter';
    G.fillStyle = `rgba(150, 182, 232, ${(0.15 * st.flash).toFixed(4)})`;
    G.fillRect(0, 0, ART_W, view.h);
    G.restore();
  }

  const MIST_BANDS = [];
  for (let i = 0; i < 9; i++) {
    MIST_BANDS.push({
      y: 298 + i * 9 + Math.round(hash(i, 3) * 5),
      rx: 62 + hash(i, 7) * 56,
      ry: 2.2 + hash(i, 11) * 2.6,
      speed: (i % 2 === 0 ? 1 : -1) * (4 + hash(i, 13) * 6),
      off: hash(i, 17) * 400,
      alpha: 0.035 + hash(i, 19) * 0.04,
      phase: hash(i, 23) * TAU,
    });
  }

  function drawMist(t, w) {
    let strength = 0.3;
    if (w.rain) strength = 0.95;
    else if (w.snow) strength = 0.85;
    else if (w.cloudy) strength = 0.6;
    else if (w.night) strength = 0.34;
    else if (w.sunset) strength = 0.3;
    const col = css(w.P.mist);
    const span = ART_W + 300;
    for (const m of MIST_BANDS) {
      const cx = mod(m.off + t * m.speed, span) - 150;
      const a = m.alpha * strength * (0.8 + 0.2 * Math.sin(t * 0.5 + m.phase));
      pixelEllipse(cx, m.y, m.rx, m.ry, col, a);
      pixelEllipse(cx + m.rx * 0.45, m.y - 2, m.rx * 0.5, Math.max(1, m.ry * 0.6), col, a * 0.7);
    }
  }

  // ----- matahari untuk tiap cuaca --------------------------------------------

  function drawSunnySun(t, P) {
    const sx = 58;
    const sy = 124;
    const halo = css(P.sunHalo);
    G.save();
    G.globalCompositeOperation = 'lighter';
    // Lapisan halo bertingkat rapat agar cahaya terasa lembut, bukan cincin tebal.
    for (let i = 0; i < 8; i++) {
      const k = i / 7;
      pixelEllipse(sx, sy, Math.round(82 - k * 58), Math.round(54 - k * 34), halo, 0.02 + k * 0.022);
    }
    G.restore();

    pixelCircle(sx, sy, 15, css(P.sunEdge), 0.98);
    pixelCircle(sx, sy, 13, css(P.sunMid), 0.98);
    pixelCircle(sx, sy, 10, css(P.sunCore), 0.98);
    pixelCircle(sx - 4, sy - 4, 4, '#fffef4', 0.66);

    // kilau sinar pendek yang bernapas
    G.save();
    G.globalCompositeOperation = 'lighter';
    G.fillStyle = halo;
    for (let k = 0; k < 8; k++) {
      const ang = k * (Math.PI / 4) + 0.2;
      const pulse = 0.55 + 0.45 * Math.sin(t * 1.1 + k * 1.7);
      if (pulse < 0.22) continue;
      const r1 = 22;
      const r2 = 22 + 4.5 * pulse;
      const x0 = Math.round(sx + Math.cos(ang) * r1);
      const y0 = Math.round(sy + Math.sin(ang) * r1 * 0.84);
      const x1 = Math.round(sx + Math.cos(ang) * r2);
      const y1 = Math.round(sy + Math.sin(ang) * r2 * 0.84);
      G.globalAlpha = 0.4 * pulse;
      G.fillRect(x0, y0, 1, 1);
      G.fillRect(x1, y1, 1, 1);
      G.fillRect(Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2), 1, 1);
    }
    G.restore();
  }

  function drawWinterSun(t, P) {
    const sx = 56;
    const sy = 130;
    const halo = css(P.sunHalo);
    G.save();
    G.globalCompositeOperation = 'lighter';
    pixelEllipse(sx, sy, 86, 56, halo, 0.075 + 0.01 * Math.sin(t * 0.4));
    pixelEllipse(sx, sy, 52, 38, halo, 0.08);
    pixelCircle(sx, sy, 27, halo, 0.08);
    G.restore();
    pixelCircle(sx, sy, 13, css(P.sunEdge), 0.82);
    pixelCircle(sx, sy, 11, css(P.sunMid), 0.9);
    pixelCircle(sx, sy, 8, css(P.sunCore), 0.96);
    fill(sx - 24, sy + 3, 48, 1, halo, 0.25);
    fill(sx - 18, sy - 2, 36, 1, halo, 0.18);
  }

  function drawSunsetSun(localT, P) {
    const sx = 62;
    const sy = Math.round(236 + clamp(localT, 0, 12.5) * 3.05);
    const halo = css(P.sunHalo);
    G.save();
    G.globalCompositeOperation = 'lighter';
    pixelEllipse(sx, sy, 74, 46, halo, 0.06);
    pixelEllipse(sx, sy, 52, 35, halo, 0.09);
    pixelEllipse(sx, sy, 34, 25, halo, 0.12);
    G.restore();

    pixelCircle(sx, sy, 20, css(P.sunEdge), 0.98);
    pixelCircle(sx, sy, 17, css(P.sunMid), 0.98);
    pixelCircle(sx, sy, 13, css(P.sunCore), 0.98);
    pixelCircle(sx - 5, sy - 6, 5, '#fff9e0', 0.58);
    fill(sx - 27, sy + 6, 54, 1, css(P.sunMid), 0.5);
    fill(sx - 22, sy + 11, 44, 1, css(P.sunEdge), 0.42);
    fill(sx - 17, sy + 15, 34, 1, css(P.sunHalo), 0.38);
    fill(sx - 20, sy - 9, 40, 1, css(P.sunMid), 0.28);
  }

  function drawCloudyGlow(t, P) {
    const sx = 88;
    const sy = 126;
    const halo = css(P.sunHalo);
    G.save();
    G.globalCompositeOperation = 'lighter';
    pixelEllipse(sx, sy, 76, 42, halo, 0.055 + 0.012 * Math.sin(t * 0.45));
    pixelEllipse(sx, sy, 48, 28, halo, 0.055);
    pixelCircle(sx, sy, 26, halo, 0.045);
    G.restore();
  }

  /* =======================================================
     BAGIAN 3 — PERAKITAN CUACA, BACKDROP & CROSSFADE
     ======================================================= */

  function useSurface(surface) {
    G = surface.ctx;
    G.setTransform(1, 0, 0, 1, 0, 0);
    G.globalAlpha = 1;
    G.globalCompositeOperation = 'source-over';
    G.imageSmoothingEnabled = false;
    return G;
  }

  // Lapisan dunia yang tidak bergerak di-cache per cuaca: langit berbintik,
  // gunung, kota, bukit, padang rumput, jalan, genangan, pagar, jerami, pohon.
  function getBackdrop(index, season) {
    // Cache per cuaca dan musim: dedaunan (pohon) bervariasi per musim.
    const key = index + ':' + season;
    if (backdrops[key]) return backdrops[key];
    const w = WEATHER[index];
    const surface = makeSurface(ART_W, view.h);
    useSurface(surface);

    paintSkyDither(w.skyRgb, view.h, view.offY);

    G.translate(0, view.offY);
    drawFarMountains(w);
    drawCityBase(w);
    drawMidHills(w);
    drawMeadowBands(w);
    drawPath(w);
    drawPuddleBases(w);
    drawTreeShadow(w);
    drawHaystacks(w);
    drawFence(w);
    drawBranches(w, season);
    drawTrunk(w, season);
    G.setTransform(1, 0, 0, 1, 0, 0);

    // Pojok kanvas bawah di luar dunia ikut diisi warna rumput tergelap.
    if (view.bottom < view.h) {
      G.fillStyle = css(w.P.meadowBands[4]);
      G.fillRect(0, view.offY + WORLD_BOTTOM - 2, ART_W, view.h);
    }

    backdrops[key] = surface.canvas;
    return surface.canvas;
  }

  function renderWeather(index, t, surface, season, evHere) {
    const w = WEATHER[index];
    const backdrop = getBackdrop(index, season);

    useSurface(surface);
    G.drawImage(backdrop, 0, 0);
    G.translate(0, view.offY);

    // Event angin lembut memperkuat getaran angin (dahan, dedaunan, dll).
    const evWind = evHere && (evHere.id === 'gentle_breeze' || evHere.id === 'windy_moment');
    const wind = windAt(t) * w.wind * (evWind ? 1.6 : 1);

    // --- langit bergerak ---
    if (w.night) {
      drawStars(t, w.P);
      drawShootingStars(t, w.P);
      drawMoon(t, w.P);
    } else if (w.sunny) {
      drawSunnySun(t, w.P);
    } else if (w.snow) {
      drawWinterSun(t, w.P);
    } else if (w.sunset) {
      drawSunsetSun(t, w.P);
    } else {
      drawCloudyGlow(t, w.P);
    }

    drawClouds(t, w);

    if (w.sunset) drawBirds(t, SUNSET_BIRDS, w.P);
    else if (w.sunny) drawBirds(t, SUNNY_BIRDS, w.P);

    // --- dunia yang bernapas ---
    drawCityLights(t, w);
    drawCanopy(t, w, wind, season);
    drawSwing(t, w, season === 3 && !w.snow);
    drawMist(t, w);
    drawGrass(t, w, wind);
    drawFlowers(t, w, wind);
    drawForegroundGrass(t, w, wind);
    drawFallingLeaves(t, w);
    drawBenchScene(t, w, wind, evHere, season);
    if (evHere) drawEventFx(evHere, t, w);
    drawSeasonFx(t, w, season);

    if (w.night) drawFireflies(t, w);
    drawMotes(t, w);
    drawButterflies(t, w);

    // --- cuaca di depan semua objek ---
    if (w.rain) {
      drawPuddleRipples(t, w);
      drawRain(t, w);
      drawRainSplashes(t, w);
      drawLightningBolt(t, w);
      drawLightningFlash(t, w);
    }
    if (w.snow) drawSnow(t, w);

    G.setTransform(1, 0, 0, 1, 0, 0);
    G.globalAlpha = 1;
  }

  let rafId = 0;
  const state = {
    cycleMs: 0,
    lastFrame: 0,
    lastRender: 0,
    dirty: true,
    sceneIndex: -1,
  };

  function renderAt(cycleMs) {
    if (!viewReady) return;
    // Waktu absolut: musim dan event dibaca dari sisa jam dunia, bukan dari
    // sisa siklus cuaca, sehingga scene sebelumnya (crossfade) dapat
    // diprediksi dengan waktu sendiri.
    const ctxInfo = sceneContext(cycleMs);
    const total = ctxInfo.total;
    const sceneIndex = ctxInfo.sceneIndex;
    const localMs = ctxInfo.localMs;
    const localSec = localMs / 1000;
    const season = ctxInfo.season;

    // Event yang sedang berjalan di scene ini (jika ada).
    const evCur = eventAtScene(sceneIndex, localMs);
    const evHere = evCur
      ? { id: evCur.id, t: clamp((localMs - evCur.localStart) / 1000, 0, (evCur.localEnd - evCur.localStart) / 1000) }
      : null;

    // Cuaca yang sedang masuk digambar ke bufA; saat crossfade, cuaca
    // sebelumnya tetap dianimasikan di bufB memakai waktunya sendiri (10–12 dtk).
    renderWeather(sceneIndex, localSec, bufA, season, evHere);

    let fade = 1;
    if (localMs < FADE_MS) {
      const prevCtx = sceneContext(cycleMs - SCENE_MS);
      const evPrev = eventAtScene(prevCtx.sceneIndex, prevCtx.localMs);
      const evPrevHere = evPrev
        ? { id: evPrev.id, t: clamp((prevCtx.localMs - evPrev.localStart) / 1000, 0, (evPrev.localEnd - evPrev.localStart) / 1000) }
        : null;
      renderWeather(prevCtx.sceneIndex, prevCtx.localMs / 1000, bufB, prevCtx.season, evPrevHere);
      const k = clamp(localMs / FADE_MS, 0, 1);
      fade = k * k * (3 - 2 * k);
    }

    const ctx = mainCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;

    if (fade < 1) {
      ctx.globalAlpha = 1;
      ctx.drawImage(bufB.canvas, 0, 0);
      if (fade > 0.001) {
        ctx.globalAlpha = fade;
        ctx.drawImage(bufA.canvas, 0, 0);
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = 1;
      ctx.drawImage(bufA.canvas, 0, 0);
    }

    if (state.sceneIndex !== sceneIndex) {
      state.sceneIndex = sceneIndex;
      story.dataset.weather = WEATHER[sceneIndex].id;
      story.dataset.weatherLabel = WEATHER[sceneIndex].label;
      story.dataset.scene = String(sceneIndex + 1);
    }
    if (story.dataset.season !== SEASON_ORDER[season]) {
      story.dataset.season = SEASON_ORDER[season];
      story.dataset.seasonLabel = SEASON_LABELS[season];
    }
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    if (!viewReady) return;

    if (!state.lastFrame) {
      state.lastFrame = now;
      state.lastRender = now - FRAME_MS;
    }
    let dt = now - state.lastFrame;
    state.lastFrame = now;
    if (dt < 0) dt = 0;
    if (dt > 120) dt = 120;

    // Jam dunia berjalan terus (tanpa modulo): musim dibaca dari waktu
    // absolut sehingga musim terkait dengan scene sebelumnya bisa diprediksi.
    state.cycleMs += dt;

    if (now - state.lastRender >= FRAME_MS - 1) {
      state.lastRender = now;
      state.dirty = false;
      renderAt(state.cycleMs);
    }
  }

  /* =======================================================
     BAGIAN 3.5 — MUSIM & EVENT
     ======================================================= */

  // --- konstanta musim ---
  // 4 musim berurutan; tiap musim = satu siklus cuaca penuh (60 dtk),
  // sehingga tahun = 4 × 60 dtk = 4 menit.
  const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
  const SEASON_LABELS = {
    spring: 'Musim Semi',
    summer: 'Musim Panas',
    autumn: 'Musim Gugur',
    winter: 'Musim Dingin',
  };
  const SEASON_COUNT = SEASON_ORDER.length;
  const SEASON_MS = SCENE_MS * WEATHER.length;

  const ALL_SCENES = WEATHER.map((w) => w.id);

  // Pilihan event per musim. Musim dingin punya 4 pilihan, dipilih 3.
  const SEASON_POOLS = {
    spring: ['blossom_breeze', 'butterfly_visit', 'flower_picking'],
    summer: ['firefly_afternoon', 'sharing_drink', 'gentle_breeze'],
    autumn: ['falling_leaves', 'leaf_on_head', 'windy_moment'],
    winter: ['snowball_play', 'warm_hands', 'snowman_build', 'heavy_snowfall'],
  };

  // Event yang tidak boleh beriring dengan cuaca hujan atau malam.
  const NO_WEATHER_SCENES = ['rainy', 'night'];
  const EVENT_DEFS = {
    blossom_breeze: { id: 'blossom_breeze', name: 'Angin Cembut Blossoms', season: 'spring', scenes: ALL_SCENES.slice(), props: ['petals'] },
    butterfly_visit: { id: 'butterfly_visit', name: 'Kupu-kupu Kecil', season: 'spring', scenes: ALL_SCENES.slice(), props: ['butterflies'] },
    flower_picking: { id: 'flower_picking', name: 'Pilih Bunga', season: 'spring', scenes: ALL_SCENES.filter((s) => NO_WEATHER_SCENES.indexOf(s) < 0), props: ['flowers'] },
    firefly_afternoon: { id: 'firefly_afternoon', name: 'Sorengsi Firefly', season: 'summer', scenes: ALL_SCENES.slice(), props: ['fireflies'] },
    sharing_drink: { id: 'sharing_drink', name: 'Bagi Minuman', season: 'summer', scenes: ALL_SCENES.filter((s) => NO_WEATHER_SCENES.indexOf(s) < 0), props: ['cup'] },
    gentle_breeze: { id: 'gentle_breeze', name: 'Angin Lembut', season: 'summer', scenes: ALL_SCENES.slice(), props: [] },
    falling_leaves: { id: 'falling_leaves', name: 'Daun Berjatuh', season: 'autumn', scenes: ALL_SCENES.slice(), props: ['leaves'] },
    leaf_on_head: { id: 'leaf_on_head', name: 'Daun di Kepala', season: 'autumn', scenes: ALL_SCENES.slice(), props: ['leafHead'] },
    windy_moment: { id: 'windy_moment', name: 'Momen BerAngin', season: 'autumn', scenes: ALL_SCENES.slice(), props: [] },
    snowball_play: { id: 'snowball_play', name: 'Main Bola Salju', season: 'winter', scenes: ALL_SCENES.filter((s) => NO_WEATHER_SCENES.indexOf(s) < 0), props: ['snowball'] },
    warm_hands: { id: 'warm_hands', name: 'Tangan Hangat', season: 'winter', scenes: ALL_SCENES.filter((s) => NO_WEATHER_SCENES.indexOf(s) < 0), props: ['mitten'] },
    snowman_build: { id: 'snowman_build', name: 'Membangun Snowman', season: 'winter', scenes: ALL_SCENES.filter((s) => NO_WEATHER_SCENES.indexOf(s) < 0), props: ['snowman'] },
    heavy_snowfall: { id: 'heavy_snowfall', name: 'Salji Berat', season: 'winter', scenes: ALL_SCENES.filter((s) => NO_WEATHER_SCENES.indexOf(s) < 0), props: ['heavySnow'] },
  };

  // Bobot acak untuk pemilihan event (tanpa pengulangan).
  const EVENT_WEIGHTS = {
    blossom_breeze: 1,
    butterfly_visit: 1.2,
    flower_picking: 0.9,
    firefly_afternoon: 1,
    sharing_drink: 0.9,
    gentle_breeze: 0.9,
    falling_leaves: 1.1,
    leaf_on_head: 0.9,
    windy_moment: 0.9,
    snowball_play: 0.9,
    warm_hands: 0.9,
    snowman_build: 0.8,
    heavy_snowfall: 0.7,
  };

  // Aksi pose per event: { from, to } jendela waktu (detik) di dalam event,
  // dan apply(ms, fs) yang mengubah pose dasar.
  const EVENT_POSES = {
    blossom_breeze: [
      { from: 0, to: 1.2, apply: (ms, fs) => { ms.look = Math.max(ms.look || 0, 0.55); fs.look = Math.max(fs.look || 0, 0.55); } },
    ],
    butterfly_visit: [
      { from: 0, to: 1.2, apply: (ms, fs) => { ms.look = Math.max(ms.look || 0, 0.5); fs.look = Math.max(fs.look || 0, 0.5); } },
    ],
    flower_picking: [
      { from: 0, to: 1.2, apply: (ms, fs) => { fs.look = Math.max(fs.look || 0, 0.5); } },
      { from: 0.2, to: 1.0, apply: (ms, fs) => { fs.mouth = 'smile'; } },
    ],
    firefly_afternoon: [
      { from: 0, to: 1.2, apply: (ms, fs) => { ms.bob = (ms.bob || 0) + 1; } },
    ],
    sharing_drink: [
      { from: 0.2, to: 1.0, apply: (ms, fs) => { ms.mouth = 'talk'; fs.mouth = 'talk'; } },
    ],
    gentle_breeze: [
      { from: 0, to: 999, apply: (ms, fs) => { if (fs) fs.leanK = 1; } },
    ],
    falling_leaves: [
      { from: 0, to: 1.2, apply: (ms, fs) => { ms.look = Math.max(ms.look || 0, 0.55); fs.look = Math.max(fs.look || 0, 0.55); } },
    ],
    leaf_on_head: [
      { from: 0, to: 1.2, apply: (ms, fs) => { fs.look = Math.max(fs.look || 0, 0.5); } },
    ],
    windy_moment: [
      { from: 0, to: 999, apply: (ms, fs) => { if (fs) fs.leanK = 1; } },
    ],
    snowball_play: [
      { from: 0, to: 999, apply: (ms, fs) => { ms.mouth = 'laugh'; } },
      { from: 0, to: 999, apply: (ms, fs) => { fs.mouth = 'smile'; } },
    ],
    warm_hands: [
      { from: 0, to: 1.2, apply: (ms, fs) => { ms.look = Math.max(ms.look || 0, 0.3); fs.look = Math.max(fs.look || 0, 0.3); } },
    ],
    snowman_build: [
      { from: 0, to: 999, apply: (ms, fs) => { ms.mouth = 'smile'; fs.mouth = 'smile'; } },
    ],
    heavy_snowfall: [
      { from: 0, to: 1.2, apply: (ms, fs) => { ms.look = Math.max(ms.look || 0, 0.55); fs.look = Math.max(fs.look || 0, 0.55); } },
    ],
  };

  function applyEventPose(ev, ms, fs) {
    if (!ev) return;
    const acts = EVENT_POSES[ev.id] || [];
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      const tt = ev.t || 0;
      if (tt >= a.from && tt <= a.to) a.apply(ms, fs);
    }
  }

  // --- pemilihan event (3 per musim, random) ---
  function sampleDistinct(list, count, rng) {
    const pool = list.slice();
    const out = [];
    while (out.length < count && pool.length) {
      let total = 0;
      const weights = [];
      for (let i = 0; i < pool.length; i++) {
        const id = pool[i];
        const wt = EVENT_WEIGHTS[id] || 1;
        total += wt;
        weights.push([id, wt]);
      }
      let r = rng() * total;
      let pick = pool[pool.length - 1];
      for (let i = 0; i < weights.length; i++) {
        if (r <= weights[i][1]) { pick = weights[i][0]; break; }
        r -= weights[i][1];
      }
      out.push(pick);
      pool.splice(pool.indexOf(pick), 1);
    }
    return out;
  }

  function buildSeasonPlan() {
    const rng = mulberry32(Math.floor(Math.random() * 0x7fffffff));
    const events = [];
    for (let s = 0; s < SEASON_COUNT; s++) {
      const season = SEASON_ORDER[s];
      const pool = SEASON_POOLS[season];
      const count = season === 'winter' ? 3 : pool.length;
      const chosen = sampleDistinct(pool, count, rng);
      // Arah scene (shuffle) lalu tiap event mendapat scene unik yang kompatibel.
      const sceneIds = ALL_SCENES.slice();
      for (let i = sceneIds.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = sceneIds[i];
        sceneIds[i] = sceneIds[j];
        sceneIds[j] = tmp;
      }
      const assign = new Map();
      for (let i = 0; i < sceneIds.length; i++) {
        const sid = sceneIds[i];
        for (let j = 0; j < chosen.length; j++) {
          const id = chosen[j];
          if (!assign.has(id) && EVENT_DEFS[id].scenes.indexOf(sid) >= 0) {
            assign.set(id, sid);
            break;
          }
        }
      }
      for (let j = 0; j < chosen.length; j++) {
        const id = chosen[j];
        if (!assign.has(id)) assign.set(id, EVENT_DEFS[id].scenes[0]);
      }
      for (let j = 0; j < chosen.length; j++) {
        const id = chosen[j];
        const def = EVENT_DEFS[id];
        const sid = assign.get(id);
        const sceneIndex = ALL_SCENES.indexOf(sid);
        // Durasi acak 4.4–7.5 dtk; mulai minimal ~2.2 dtk ke dalam scene
        // dan tidak boleh lewat akhir scene (10 dtk).
        const dur = 4400 + rng() * 3100;
        const latestStart = Math.min(9600, SCENE_MS - dur);
        const start = 2200 + rng() * Math.max(1, latestStart - 2200);
        const seasonStart = s * SEASON_MS;
        events.push({
          id: id,
          name: def.name,
          season: season,
          sceneIndex: sceneIndex,
          sceneId: sid,
          start: seasonStart + sceneIndex * SCENE_MS + start,
          end: seasonStart + sceneIndex * SCENE_MS + start + dur,
          localStart: start,
          localEnd: start + dur,
        });
      }
    }
    events.sort((a, b) => a.start - b.start);
    // Tidak boleh ada event yang sama berturut-turut.
    for (let i = 1; i < events.length; i++) {
      if (events[i].id === events[i - 1].id) events[i].start += 1;
    }
    return events;
  }

  const seasonPlan = buildSeasonPlan();

  function eventAtScene(sceneIndex, localMs) {
    for (let i = 0; i < seasonPlan.length; i++) {
      const e = seasonPlan[i];
      if (e.sceneIndex === sceneIndex && e.localStart <= localMs && localMs < e.localEnd) return e;
    }
    return null;
  }

  function eventAtAbs(absMs) {
    for (let i = 0; i < seasonPlan.length; i++) {
      const e = seasonPlan[i];
      if (absMs >= e.start && absMs < e.end) return e;
    }
    return null;
  }

  // Konteks waktu untuk satu abs waktu: scene aktif + musim aktif.
  function sceneContext(absMs) {
    const total = ((absMs % CYCLE_MS) + CYCLE_MS) % CYCLE_MS;
    const sceneIndex = Math.floor(total / SCENE_MS);
    const localMs = total - sceneIndex * SCENE_MS;
    const season = Math.floor(absMs / SEASON_MS) % SEASON_COUNT;
    return { absMs: absMs, total: total, sceneIndex: sceneIndex, localMs: localMs, season: season };
  }

  // ----- efek event (overlay di atas seluruh dunia) -----

  function drawLeafFxAt(x, y, w) {
    const c1 = css(w.P.leafLight);
    const c2 = css(w.P.leafRim);
    fill(Math.round(x), Math.round(y), 2, 1, c1);
    fill(Math.round(x) + 1, Math.round(y) + 1, 1, 1, c2);
  }

  function drawFlowerFx(x, y, w) {
    fill(Math.round(x), Math.round(y), 3, 1, css(w.P.flowerPink));
    fill(Math.round(x) + 1, Math.round(y) - 1, 1, 1, css(w.P.flowerCenter));
  }

  function drawCupFx(x, y, w) {
    fill(Math.round(x), Math.round(y), 4, 1, css(w.P.trouserDark || '#3d4254'));
    fill(Math.round(x) + 1, Math.round(y) - 1, 2, 1, css(w.P.trouserLight || '#5a6179'));
  }

  function drawSnowballFx(x, y, w) {
    pixelCircle(Math.round(x), Math.round(y), 3, css(w.P.snowCol || '#eef3fa'), 0.95);
  }

  function drawSnowmanFx(x, y, w) {
    pixelCircle(Math.round(x), Math.round(y), 3, css(w.P.snowCol || '#eef3fa'));
    pixelCircle(Math.round(x), Math.round(y) - 3, 2, css(w.P.snowShade || '#c2cfdf'));
    pixelCircle(Math.round(x) - 3, Math.round(y) - 3, 2, css(w.P.snowShade || '#c2cfdf'));
    pixelLine(Math.round(x) - 3, Math.round(y), Math.round(x), Math.round(y) - 2, 1, css(w.P.trouserDark || '#3d4254'));
  }

  function drawMittenFx(x1, y1, x2, y2, w) {
    fill(Math.round(x1), Math.round(y1), 2, 2, css(w.P.dressDark || '#5d8470'));
    fill(Math.round(x2), Math.round(y2), 2, 2, css(w.P.dressDark || '#5d8470'));
  }

  function drawEventFx(ev, t, w) {
    if (!ev) return;
    switch (ev.id) {
      case 'blossom_breeze':
        for (let i = 0; i < 6; i++) {
          const ph = fract(t * 0.4 + i * 1.7);
          const x = Math.round(150 + fract(t * 0.25 + i * 0.9) * 70);
          const y = Math.round(60 + ph * 170);
          const c = i % 2 ? '#f2a9c4' : '#f7c8dc';
          fill(x, y, 2, 1, c);
          fill(x + 1, y + 1, 1, 1, c);
        }
        break;
      case 'butterfly_visit':
        for (let i = 0; i < 2; i++) {
          const ph = fract(t * 0.6 + i * 2.1);
          const x = Math.round(120 + ph * 100);
          const y = Math.round(80 + ph * 70);
          fill(x, y, 1, 1, '#8a6d9d');
          fill(x - 1, y - 1, 1, 1, '#f2a9c4');
          fill(x + 1, y - 1, 1, 1, '#f2a9c4');
          fill(x - 1, y, 1, 1, '#f2a9c4');
          fill(x + 1, y, 1, 1, '#f2a9c4');
        }
        break;
      case 'flower_picking':
        drawFlowerFx(FEMALE_X - 4, GROUND_Y - 58, w);
        break;
      case 'firefly_afternoon':
        for (let i = 0; i < 4; i++) {
          const ph = fract(t * 0.8 + i * 1.3);
          const x = Math.round(30 + ph * 220);
          const y = Math.round(100 + ph * 260);
          fill(x, y, 1, 1, css(w.P.firefly || '#fff0a8'));
        }
        break;
      case 'sharing_drink':
        drawCupFx(FEMALE_X - 8, GROUND_Y - 34, w);
        break;
      case 'falling_leaves':
        for (let i = 0; i < 3; i++) {
          const ph = fract(t * 0.5 + i * 1.9);
          const x = Math.round(120 + ph * 130);
          const y = Math.round(80 + ph * 300);
          fill(x, y, 1, 1, css(w.P.leafLight));
          fill(x, y + 1, 1, 1, css(w.P.leafRim));
        }
        break;
      case 'leaf_on_head':
        drawLeafFxAt(FEMALE_X - 7, GROUND_Y - 52, w);
        break;
      case 'snowball_play':
        drawSnowballFx(FEMALE_X + 14, GROUND_Y - 4, w);
        break;
      case 'warm_hands':
        drawMittenFx(FEMALE_X - 5, GROUND_Y - 24, MALE_X + 4, GROUND_Y - 24, w);
        break;
      case 'snowman_build':
        drawSnowmanFx(MALE_X + 16, GROUND_Y - 18, w);
        break;
      case 'heavy_snowfall':
        for (let i = 0; i < 10; i++) {
          const ph = fract(t * 1.3 + i * 0.7);
          const x = Math.round(fract(ph * 97 + i * 13) * ART_W);
          const y = Math.round(ph * ART_H);
          fill(x, y, 1, 1, '#ffffff');
        }
        break;
    }
  }

  // ----- lapisan musim (dedaunan) -----

  function drawSeasonFx(t, w, season) {
    if (season === 0) {
      // angin bemblossom: sedikit bunga cemas melayang
      for (let i = 0; i < 5; i++) {
        const ph = fract(t * 0.35 + i * 1.9);
        const x = Math.round(140 + fract(t * 0.2 + i * 0.7) * 90);
        const y = Math.round(70 + ph * 160);
        const c = i % 2 ? '#f2a9c4' : '#f7c8dc';
        fill(x, y, 2, 1, c);
      }
    } else if (season === 2) {
      // daun berjatuh di luar pohon
      for (let i = 0; i < 5; i++) {
        const x = Math.round(fract(t * 0.15 + i * 2.7) * ART_W);
        const y = Math.round(470 + fract(t * 0.1 + i) * 40);
        fill(x, y, 1, 1, css(w.P.leafLight));
      }
    } else if (season === 3 && !w.snow) {
      // salju ringan di tanah
      for (let i = 0; i < 6; i++) {
        const x = Math.round(30 + i * 42);
        const y = Math.round(428 + fract(t * 0.12 + i * 1.3) * 8);
        fill(x, y, 2, 1, css(w.P.snowCol || '#eef3fa'));
        fill(x + 1, y, 1, 1, css(w.P.snowShade || '#c2cfdf'));
      }
    }
  }


  const musicBtn = document.getElementById('musicBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const statusEl = document.getElementById('status');
  const bookPages = document.getElementById('bookPages');
  const pageScroll = document.getElementById('pageScroll');
  const openNoteBtn = document.getElementById('openNoteBtn');
  const closeNoteBtn = document.getElementById('closeNoteBtn');
  const quoteZone = document.getElementById('quoteZone');
  const quoteText = document.getElementById('quoteText');
  const soundPromptBtn = document.getElementById('soundPromptBtn');
  const bgMusic = document.getElementById('bgMusic');

  let announceTimer = 0;
  function announce(message) {
    if (!statusEl) return;
    clearTimeout(announceTimer);
    statusEl.textContent = '';
    announceTimer = setTimeout(() => {
      statusEl.textContent = message;
    }, 40);
  }

  // ----- ukuran kanvas mengikuti rasio layar (9:16 = 270×480) ----------------

  function updateView() {
    const rect = story.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    const aspect = cssW / cssH;
    const h = clamp(Math.round(ART_W / aspect), 480, 760);

    view.w = ART_W;
    view.h = h;
    view.offY = Math.round((h - ART_H) / 2);
    view.top = -view.offY;
    view.bottom = h - view.offY;

    if (canvas.width !== ART_W || canvas.height !== h) {
      canvas.width = ART_W;
      canvas.height = h;
    }

    backdrops = [];
    bufA = makeSurface(ART_W, h);
    bufB = makeSurface(ART_W, h);
    viewReady = true;

    // Gambar ulang segera agar tidak ada bingkai kosong saat resize.
    state.lastFrame = 0;
    state.lastRender = 0;
    state.sceneIndex = -1;
    renderAt(state.cycleMs);
  }

  let resizeQueued = false;
  function handleResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      updateView();
      updateScrollCue();
    });
  }

  // ----- kutipan bergilir: 7 detik, tidak pernah menyentuh jam cuaca ---------

  const QUOTES = [
    "I once planned a future with you, never knowing we wouldn't make it there.",
    'We returned to the same place, but somehow, not with the same feelings.',
    'Funny how we were once so close, and now even your news feels so far away.',
    'I wanted to be part of your days, not just someone who used to be there.',
    'I thought a second chance would bring everything back, but it only gave us new memories.',
    'Not everything that returns is meant to stay.',
    'I still wanted to stay, but I was slowly learning when to leave.',
    'Thank you for being a beautiful part of a story that never found its ending.',
    "I hope we find happiness, even if it's no longer in the same place.",
  ];
  const QUOTE_MS = 7000;
  const QUOTE_FADE_MS = 500;

  let quoteIndex = 0;
  let quoteTimer = 0;
  let quoteSwapTimer = 0;
  let noteOpen = false;

  function applyQuote(i) {
    quoteIndex = ((i % QUOTES.length) + QUOTES.length) % QUOTES.length;
    quoteText.textContent = QUOTES[quoteIndex];
  }

  function advanceQuote() {
    quoteZone.classList.add('is-out');
    clearTimeout(quoteSwapTimer);
    quoteSwapTimer = setTimeout(() => {
      applyQuote(quoteIndex + 1);
      if (!noteOpen) quoteZone.classList.remove('is-out');
    }, QUOTE_FADE_MS);
  }

  // Kutipan punya jamnya sendiri (7 dtk). Saat catatan terbuka atau tab
  // tersembunyi jam ini berhenti; setelah catatan ditutup ia mulai lagi
  // dengan 7 dtk penuh. Jam cuaca sama sekali tidak tersentuh.
  function scheduleQuote(delay) {
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(() => {
      if (noteOpen || document.hidden) {
        scheduleQuote(400);
        return;
      }
      advanceQuote();
      scheduleQuote(QUOTE_MS);
    }, delay);
  }

  // ----- buku catatan: buka / tutup ------------------------------------------

  let focusTimer = 0;

  function updateScrollCue() {
    if (!pageScroll || !bookPages) return;
    const max = pageScroll.scrollHeight - pageScroll.clientHeight;
    bookPages.classList.toggle('no-overflow', max <= 6);
    bookPages.classList.toggle('at-end', pageScroll.scrollTop >= max - 8);
  }

  function setNoteOpen(next) {
    if (noteOpen === next) return;
    noteOpen = next;
    story.classList.toggle('note-open', noteOpen);
    clearTimeout(focusTimer);

    if (noteOpen) {
      clearTimeout(quoteTimer);
      clearTimeout(quoteSwapTimer);
      quoteZone.classList.remove('is-out');
      pageScroll.scrollTop = 0;
      bookPages.classList.remove('has-scrolled', 'at-end');
      updateScrollCue();
      bookPages.setAttribute('aria-hidden', 'false');
      pageScroll.tabIndex = 0;
      focusTimer = setTimeout(() => {
        if (noteOpen) closeNoteBtn.focus({ preventScroll: true });
      }, 1000);
      announce('Note opened. Scroll inside the letter to read it all.');
    } else {
      if (bookPages.contains(document.activeElement)) {
        closeNoteBtn.focus({ preventScroll: true });
      }
      bookPages.setAttribute('aria-hidden', 'true');
      bookPages.classList.remove('has-scrolled');
      pageScroll.tabIndex = -1;
      quoteZone.classList.remove('is-out');
      scheduleQuote(QUOTE_MS);
      focusTimer = setTimeout(() => {
        if (!noteOpen) openNoteBtn.focus({ preventScroll: true });
      }, 1060);
      announce('Note closed.');
    }
  }

  if (pageScroll) {
    pageScroll.addEventListener(
      'scroll',
      () => {
        if (pageScroll.scrollTop > 8) bookPages.classList.add('has-scrolled');
        updateScrollCue();
      },
      { passive: true }
    );
  }

  if (openNoteBtn) openNoteBtn.addEventListener('click', () => setNoteOpen(true));
  if (closeNoteBtn) closeNoteBtn.addEventListener('click', () => setNoteOpen(false));

  // ----- musik latar: satu berkas lokal, volume 30%, tidak ikut jam cuaca ----

  const MUSIC_VOLUME = 0.3;
  let musicWanted = true;
  let musicStarted = false;
  let musicError = false;

  bgMusic.volume = MUSIC_VOLUME;
  bgMusic.loop = true;

  function isMusicPlaying() {
    return !bgMusic.paused && !bgMusic.muted;
  }

  function updateMusicUI() {
    const playing = isMusicPlaying();
    if (playing) musicStarted = true;
    musicBtn.dataset.state = playing ? 'playing' : 'muted';
    musicBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    const label = playing ? 'Mute music' : musicStarted ? 'Unmute music' : 'Play music';
    musicBtn.setAttribute('aria-label', label);
    musicBtn.title = label + ' (M)';
    soundPromptBtn.hidden = !(musicWanted && !playing && !musicError);
  }

  async function tryPlayMusic(fromUser) {
    if (!musicWanted || musicError) return false;
    try {
      bgMusic.muted = false;
      bgMusic.volume = MUSIC_VOLUME;
      const p = bgMusic.play();
      if (p && typeof p.then === 'function') await p;
    } catch (err) {
      updateMusicUI();
      return false;
    }
    const ok = !bgMusic.paused;
    if (ok) musicStarted = true;
    updateMusicUI();
    if (ok && fromUser) announce('Music on.');
    return ok;
  }

  function toggleMusic() {
    if (isMusicPlaying()) {
      musicWanted = false;
      bgMusic.pause();
      updateMusicUI();
      announce('Music muted.');
      return;
    }
    musicWanted = true;
    if (musicError) {
      updateMusicUI();
      announce('Background music could not be loaded.');
      return;
    }
    tryPlayMusic(true).then((ok) => {
      if (!ok) {
        updateMusicUI();
        announce('Music is blocked here. Tap Enable sound to start it.');
      }
    });
  }

  // Autoplay dicoba mandiri; bila ditolak, tombol "Enable sound" muncul dan
  // gestur pertama pengguna akan menyalakan musik otomatis.
  const GESTURES = ['pointerdown', 'touchstart', 'keydown', 'click'];

  function removeGestureHooks() {
    for (const ev of GESTURES) window.removeEventListener(ev, onFirstGesture, true);
  }

  function onFirstGesture(e) {
    if (!musicWanted || musicError) return;
    if (isMusicPlaying()) {
      removeGestureHooks();
      return;
    }
    const tgt = e.target;
    if (tgt && tgt.closest && tgt.closest('#musicBtn, #soundPromptBtn')) return;
    if (e.type === 'keydown') {
      const k = (e.key || '').toLowerCase();
      if (k === 'm' || k === 'f') return; // ditangani tombol pintasan masing-masing
      if (k === 'escape' && noteOpen) return;
    }
    tryPlayMusic(true).then((ok) => {
      if (ok) removeGestureHooks();
    });
  }

  for (const ev of GESTURES) {
    window.addEventListener(ev, onFirstGesture, { capture: true, passive: true });
  }

  bgMusic.addEventListener('play', updateMusicUI);
  bgMusic.addEventListener('playing', updateMusicUI);
  bgMusic.addEventListener('pause', updateMusicUI);
  bgMusic.addEventListener('error', () => {
    musicError = true;
    updateMusicUI();
    announce('Background music could not be loaded.');
  });

  musicBtn.addEventListener('click', toggleMusic);
  soundPromptBtn.addEventListener('click', () => {
    musicWanted = true;
    tryPlayMusic(true).then((ok) => {
      if (ok) removeGestureHooks();
      else updateMusicUI();
    });
  });

  // ----- layar penuh ----------------------------------------------------------

  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function syncFullscreenUI() {
    const active = !!fullscreenElement();
    document.body.classList.toggle('is-fullscreen', active);
    const label = active ? 'Exit fullscreen' : 'Enter fullscreen';
    fullscreenBtn.setAttribute('aria-label', label);
    fullscreenBtn.title = label + ' (F)';
  }

  async function toggleFullscreen() {
    if (musicWanted && !musicError && !isMusicPlaying()) tryPlayMusic(true);
    try {
      if (fullscreenElement()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else if (viewportEl.requestFullscreen) {
        await viewportEl.requestFullscreen({ navigationUI: 'hide' });
      } else if (viewportEl.webkitRequestFullscreen) {
        viewportEl.webkitRequestFullscreen();
      }
    } catch (err) {
      announce('Fullscreen is not available right now.');
    }
  }

  fullscreenBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenUI);
  document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

  const canFullscreen = !!(viewportEl.requestFullscreen || viewportEl.webkitRequestFullscreen);
  if (!canFullscreen) {
    document.body.classList.add('no-fullscreen');
    fullscreenBtn.setAttribute('aria-hidden', 'true');
    fullscreenBtn.tabIndex = -1;
  }

  // ----- papan ketik: Escape menutup catatan, M musik, F layar penuh ---------

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const key = (e.key || '').toLowerCase();
    if (key === 'escape') {
      if (noteOpen) {
        e.preventDefault();
        setNoteOpen(false);
      }
    } else if (key === 'm') {
      toggleMusic();
    } else if (key === 'f' && canFullscreen) {
      toggleFullscreen();
    }
  });

  // ----- inisialisasi & daur ulang -------------------------------------------

  document.addEventListener('visibilitychange', () => {
    // Saat tab kembali terlihat, jangan melompati waktu; lanjut dari posisi semula.
    state.lastFrame = 0;
    state.lastRender = 0;
  });

  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('orientationchange', handleResize, { passive: true });

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(handleResize);
    ro.observe(story);
  }

  applyQuote(0);
  scheduleQuote(QUOTE_MS);
  updateMusicUI();
  syncFullscreenUI();
  updateView();
  updateScrollCue();

  // Coba autoplay musik tanpa menunggu interaksi (kebijakan peramban bisa menolak).
  tryPlayMusic(false);
  setTimeout(() => {
    if (!isMusicPlaying()) updateMusicUI();
    updateScrollCue();
  }, 700);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => updateScrollCue()).catch(() => {});
  }

  rafId = requestAnimationFrame(tick);
  void rafId;
})();
