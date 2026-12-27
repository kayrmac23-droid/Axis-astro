// lib/sky-wheel/stars.ts
// The sky behind the wheel: real stars at their catalogued J2000 positions and
// the figure lines that join them. Decorative context, but not decoration: the
// stars are what the Sidereal zodiac is measured from, so they sit where they
// are. geometry.ts carries them to the chart's own date.

/** [RA hours, RA minutes, Dec degrees, Dec arcminutes, magnitude]. -0 is a
 *  southern star less than a degree from the equator. */
export type StarRecord = readonly [number, number, number, number, number]

export const STAR_CATALOGUE: Record<string, StarRecord> = {
  Hamal: [2, 7.2, 23, 27.8, 2], Sheratan: [1, 54.6, 20, 48.5, 2.6], Mesarthim: [1, 53.5, 19, 17.6, 3.9], Ari41: [2, 50, 27, 15.6, 3.6],
  Aldebaran: [4, 35.9, 16, 30.5, .9], Elnath: [5, 26.3, 28, 36.5, 1.7], zTau: [5, 37.6, 21, 8.6, 3], Alcyone: [3, 47.5, 24, 6.3, 2.9], eTau: [4, 28.6, 19, 10.8, 3.5], gTau: [4, 19.8, 15, 37.7, 3.7], dTau: [4, 22.9, 17, 32.6, 3.8], lTau: [4, .7, 12, 29.4, 3.5],
  Castor: [7, 34.6, 31, 53.3, 1.6], Pollux: [7, 45.3, 28, 1.6, 1.1], Alhena: [6, 37.7, 16, 24, 1.9], Tejat: [6, 23, 22, 30.8, 2.9], Propus: [6, 14.9, 22, 30.4, 3.3], Mebsuta: [6, 43.9, 25, 7.9, 3], Wasat: [7, 20.1, 21, 58.9, 3.5], Mekbuda: [7, 4.1, 20, 34.2, 4], xGem: [6, 45.3, 12, 53.7, 3.4],
  Acubens: [8, 58.5, 11, 51.5, 4.3], Altarf: [8, 16.5, 9, 11.1, 3.5], dCnc: [8, 44.7, 18, 9.3, 3.9], gCnc: [8, 43.3, 21, 28.1, 4.7], iCnc: [8, 46.7, 28, 45.6, 4],
  Regulus: [10, 8.4, 11, 58, 1.4], Denebola: [11, 49.1, 14, 34.3, 2.1], Algieba: [10, 20, 19, 50.5, 2], Zosma: [11, 14.1, 20, 31.4, 2.6], eLeo: [9, 45.9, 23, 46.5, 3], Adhafera: [10, 16.7, 23, 25, 3.4], hLeo: [10, 7.3, 16, 45.8, 3.5], Chertan: [11, 14.2, 15, 25.8, 3.3], mLeo: [9, 52.8, 26, .4, 3.9],
  Spica: [13, 25.2, -11, 9.7, 1], Porrima: [12, 41.7, -1, 27, 2.7], Vindemiatrix: [13, 2.2, 10, 57.5, 2.8], Zavijava: [11, 50.7, 1, 45.9, 3.6], dVir: [12, 55.6, 3, 23.8, 3.4], Heze: [13, 34.7, -0, 35.8, 3.4], Zaniah: [12, 19.9, -0, 40, 3.9], tVir: [14, 1.6, 1, 32.7, 4.3], Syrma: [14, 16, -6, 0, 4.1], Vir109: [14, 46.2, 1, 53.6, 3.7],
  Zubenelgenubi: [14, 50.9, -16, 2.5, 2.8], Zubeneschamali: [15, 17, -9, 23, 2.6], gLib: [15, 35.5, -14, 47.4, 3.9], sLib: [15, 4.1, -25, 16.9, 3.3],
  Antares: [16, 29.4, -26, 25.9, 1], Dschubba: [16, .3, -22, 37.3, 2.3], Acrab: [16, 5.4, -19, 48.3, 2.6], pSco: [15, 58.9, -26, 6.9, 2.9], sSco: [16, 21.2, -25, 35.6, 2.9], tSco: [16, 35.9, -28, 13, 2.8], eSco: [16, 50.2, -34, 17.6, 2.3], mSco: [16, 51.9, -38, 2.9, 3], zSco: [16, 54.6, -42, 21.7, 3.6], hSco: [17, 12.2, -43, 14.4, 3.3], Sargas: [17, 37.3, -43, 0, 1.9], kSco: [17, 42.5, -39, 1.8, 2.4], Shaula: [17, 33.6, -37, 6.2, 1.6],
  KausAustralis: [18, 24.2, -34, 23.1, 1.8], Nunki: [18, 55.3, -26, 17.8, 2.1], Ascella: [19, 2.6, -29, 52.8, 2.6], KausMedia: [18, 21, -29, 49.7, 2.7], KausBorealis: [18, 28, -25, 25.3, 2.8], Alnasl: [18, 5.8, -30, 25.5, 3], pSgr: [18, 45.7, -26, 59.5, 3.2], tSgr: [19, 6.9, -27, 40.2, 3.3],
  Algedi: [20, 18.1, -12, 32.7, 3.6], Dabih: [20, 21, -14, 46.9, 3.1], DenebAlgedi: [21, 47, -16, 7.6, 2.9], Nashira: [21, 40.1, -16, 39.7, 3.7], zCap: [21, 26.7, -22, 24.7, 3.7], tCap: [21, 6, -17, 14, 4.1], wCap: [20, 51.8, -26, 55.2, 4.1], pCap: [20, 46.1, -25, 16.3, 4.1],
  Sadalmelik: [22, 5.8, -0, 19.2, 3], Sadalsuud: [21, 31.6, -5, 34.3, 2.9], Skat: [22, 54.7, -15, 49.3, 3.3], Sadachbia: [22, 21.7, -1, 23.2, 3.8], zAqr: [22, 28.8, -0, 1.2, 3.7], hAqr: [22, 35.4, -0, 7, 4], lAqr: [22, 52.6, -7, 34.8, 3.7], Albali: [20, 47.7, -9, 29.8, 3.8],
  Alrescha: [2, 2, 2, 45.8, 3.8], gPsc: [23, 17.2, 3, 16.9, 3.7], hPsc: [1, 31.5, 15, 20.8, 3.6], wPsc: [23, 59.3, 6, 51.8, 4], iPsc: [23, 40, 5, 37.6, 4.1], thPsc: [23, 28, 6, 22.7, 4.3], lPsc: [23, 42, 1, 46.8, 4.5], kPsc: [23, 27, 1, 15.3, 4.9], dPsc: [0, 48.7, 7, 35.1, 4.4], ePsc: [1, 3, 7, 53.4, 4.3], nPsc: [1, 41.4, 5, 29.3, 4.4], oPsc: [1, 45.4, 9, 9.5, 4.3], tPsc: [1, 11.7, 30, 5.4, 4.5], uPsc: [1, 19.5, 27, 15.9, 4.8],
  Arcturus: [14, 15.7, 19, 11, 0], Vega: [18, 36.9, 38, 47, 0], Capella: [5, 16.7, 45, 59.9, .1], Deneb: [20, 41.4, 45, 16.8, 1.3], Altair: [19, 50.8, 8, 52.1, .8], Polaris: [2, 31.8, 89, 15.9, 2],
  Dubhe: [11, 3.7, 61, 45, 1.8], Merak: [11, 1.8, 56, 22.9, 2.4], Phecda: [11, 53.8, 53, 41.7, 2.4], Megrez: [12, 15.4, 57, 2, 3.3], Alioth: [12, 54, 55, 57.6, 1.8], Mizar: [13, 23.9, 54, 55.5, 2.2], Alkaid: [13, 47.5, 49, 18.8, 1.9],
  Schedar: [0, 40.5, 56, 32.2, 2.2], Caph: [0, 9.2, 59, 9, 2.3], gCas: [0, 56.7, 60, 43, 2.5], Ruchbah: [1, 25.8, 60, 14.1, 2.7], Segin: [1, 54.4, 63, 40.2, 3.4],
  Mirfak: [3, 24.3, 49, 51.7, 1.8], Algol: [3, 8.2, 40, 57.3, 2.1], Alpheratz: [0, 8.4, 29, 5.4, 2.1], Mirach: [1, 9.7, 35, 37.2, 2.1], Almach: [2, 3.9, 42, 19.8, 2.1],
  Procyon: [7, 39.3, 5, 13.5, .4], Betelgeuse: [5, 55.2, 7, 24.4, .5], Bellatrix: [5, 25.1, 6, 21, 1.6], Kochab: [14, 50.7, 74, 9.3, 2.1], Alphecca: [15, 34.7, 26, 42.9, 2.2], Rasalhague: [17, 34.9, 12, 33.6, 2.1], Markab: [23, 4.8, 15, 12.3, 2.5], Scheat: [23, 3.8, 28, 5, 2.4], Algenib: [0, 13.2, 15, 11, 2.8], Enif: [21, 44.2, 9, 52.5, 2.4], Albireo: [19, 30.7, 27, 57.6, 3.1], Sadr: [20, 22.2, 40, 15.4, 2.2], Eltanin: [17, 56.6, 51, 29.3, 2.2], Alphard: [9, 27.6, -8, 39.5, 2], Fomalhaut: [22, 57.7, -29, 37.3, 1.2],
}

export const FIGURES: readonly string[][] = [
  'Ari41 Hamal Sheratan Mesarthim', 'zTau Aldebaran gTau dTau eTau Elnath', 'gTau lTau',
  'Castor Mebsuta Tejat Propus', 'Pollux Wasat Mekbuda Alhena', 'Castor Pollux', 'Wasat xGem',
  'iCnc gCnc dCnc Acubens', 'dCnc Altarf',
  'Regulus hLeo Algieba Adhafera mLeo eLeo', 'Algieba Zosma Denebola Chertan Zosma', 'Chertan Regulus',
  'Zavijava Zaniah Porrima Spica', 'Porrima dVir Vindemiatrix', 'dVir Heze Spica', 'Heze tVir Vir109', 'Spica Syrma',
  'sLib Zubenelgenubi Zubeneschamali gLib', 'Zubenelgenubi gLib',
  'Acrab Dschubba pSco', 'Dschubba sSco Antares tSco eSco mSco zSco hSco Sargas kSco Shaula',
  'Alnasl KausMedia KausAustralis Ascella tSgr Nunki pSgr KausBorealis KausMedia', 'pSgr Ascella',
  'Algedi Dabih pCap wCap zCap DenebAlgedi Nashira tCap Dabih',
  'Albali Sadalsuud Sadalmelik Sadachbia zAqr hAqr lAqr Skat',
  'gPsc thPsc iPsc wPsc dPsc ePsc nPsc Alrescha oPsc hPsc uPsc tPsc', 'gPsc kPsc lPsc iPsc',
  'Dubhe Merak Phecda Megrez Dubhe', 'Megrez Alioth Mizar Alkaid', 'Caph Schedar gCas Ruchbah Segin',
  'Deneb Sadr Albireo', 'Alpheratz Mirach Almach', 'Alpheratz Scheat Markab Algenib Alpheratz',
].map(s => s.split(' '))
