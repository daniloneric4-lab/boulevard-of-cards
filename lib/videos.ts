// Videi po kategoriji. Pri svakom otvaranju strane bira se nasumičan video iz liste.
// pos = koji deo kadra se vidi kad se video seče (CSS object-position)
export const CATEGORY_VIDEOS: Record<string, { src: string; poster: string; pos?: string }[]> = {
  football: [
    { src: '/kat-fudbal-1.mp4', poster: '/kat-fudbal-1.jpg' }, // stadion u boji
    { src: '/kat-fudbal-2.mp4', poster: '/kat-fudbal-2.jpg' }, // dron
  ],
  f1: [
    { src: '/kat-f1-1.mp4', poster: '/kat-f1-1.jpg' }, // generisan: svetla na startu
    { src: '/kat-f1-2.mp4', poster: '/kat-f1-2.jpg' }, // krivina na stazi
  ],
  nba: [
    { src: '/kat-nba-1.mp4', poster: '/kat-nba-1.jpg' },
    { src: '/kat-nba-2.mp4', poster: '/kat-nba-2.jpg' }, // šut za tri, dvorana
  ],
  nfl: [
    { src: '/kat-nfl-1.mp4', poster: '/kat-nfl-1.jpg' }, // generisan
    { src: '/kat-nfl-2.mp4', poster: '/kat-nfl-2.jpg', pos: 'center 80%' }, // utakmica: vidi se donji deo kadra (teren i igraci)
  ],
  other: [{ src: '/kat-ostalo-1.mp4', poster: '/kat-ostalo-1.jpg' }], // bejzbol, tenis servis, MMA
};

// svi sportski videi zajedno (npr. vrh strane Aukcije kad nije izabran sport)
CATEGORY_VIDEOS.mix = [...CATEGORY_VIDEOS.football, ...CATEGORY_VIDEOS.f1, ...CATEGORY_VIDEOS.nba, ...CATEGORY_VIDEOS.nfl, ...CATEGORY_VIDEOS.other];

// "Sve" (prodavnica bez izabranog sporta, oprema, aukcije): nasumičan pravi sportski snimak umesto padajućih kartica
CATEGORY_VIDEOS.all = CATEGORY_VIDEOS.mix;

// prodavnica "Sve" i "Oprema": padaju naše prave kartice (fudbal i NBA), loop
CATEGORY_VIDEOS.kartice = [{ src: '/padaju-kartice.mp4', poster: '/padaju-kartice.jpg' }];
