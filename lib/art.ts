// Crteži u prskanoj boji sa strane liste kartica u prodavnici, po sportu.
// Svaki crtež ima dva fajla: /vizuali/art/<ime>.webp (boja) i /vizuali/art/<ime>-s.webp (skica olovkom).
// Crteži stoje ravnomerno po visini liste: sa 3 crteža na početku, trećini i dve trećine,
// sa 4 na početku, četvrtini, polovini i tri četvrtine, koliko god kartica bilo.
// Strane se smenjuju: desno, levo, desno...
// flip: okreni sliku u ogledalu, da sportista gleda ka karticama.
export type ArtScene = { at: number; img: string; side: 'L' | 'R'; flip: boolean };

// Za svaki sport: ime slike i na koju stranu sportista gleda na originalnoj slici.
type Pick = { img: string; faces: 'L' | 'R' };

const PICKS: Record<string, Pick[]> = {
  f1: [
    { img: 'f1-1', faces: 'L' }, // vozač sa podignutom pesnicom
    { img: 'f1-2', faces: 'R' }, // vozač u tirkiznom maše publici, kaciga pod rukom
    { img: 'f1-3', faces: 'L' }, // vozač prska šampanjac
    { img: 'f1-4', faces: 'L' }, // vozač u crno-zlatnom steže kaišić kacige
  ],
  football: [
    { img: 'football-1', faces: 'L' }, // slavlje na kolenima
    { img: 'football-2', faces: 'L' }, // napadač u crvenom vodi loptu
    { img: 'football-3', faces: 'L' }, // vezni u plavom šutira
    { img: 'football-4', faces: 'L' }, // kapiten u prugama slavi
  ],
  nba: [
    { img: 'nba-1', faces: 'L' }, // zakucavanje (Higgsfield)
    { img: 'nba-2', faces: 'L' }, // šut iz otklona
    { img: 'nba-3', faces: 'L' }, // dribling
    { img: 'nba-4', faces: 'L' }, // polaganje, narandžasto
  ],
  nfl: [
    { img: 'nfl-1', faces: 'L' }, // hvatanje jednom rukom
    { img: 'nfl-2', faces: 'L' }, // kvoterbek baca
    { img: 'nfl-3', faces: 'L' }, // linebacker kroz blato
    { img: 'nfl-4', faces: 'L' }, // trkač sa loptom pod rukom
  ],
  // samo za „Sve” u prodavnici i na aukcijama (crteži stižu posle)
  all: [],
  other: [
    { img: 'other-1', faces: 'L' }, // bejzbol, udarac lopte
    { img: 'other-2', faces: 'L' }, // tenis, forhend
    { img: 'other-3', faces: 'L' }, // MMA, borbeni stav
    { img: 'other-4', faces: 'L' }, // bejzbol, zamah
  ],
};

export const ART: Record<string, ArtScene[]> = Object.fromEntries(
  Object.entries(PICKS).map(([sport, picks]) => [
    sport,
    picks.map((p, i) => {
      const side: 'L' | 'R' = i % 2 === 0 ? 'R' : 'L';
      // na desnoj strani sportista treba da gleda levo (ka karticama), na levoj desno
      const flip = side === 'R' ? p.faces === 'R' : p.faces === 'L';
      return { at: i / picks.length, img: p.img, side, flip };
    }),
  ])
);

export const hasArt = (sport: string | undefined) => !!sport && sport in ART && ART[sport].length > 0;
