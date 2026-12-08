'use client';
import { useEffect, useRef, useState } from 'react';

// Animirani logo se pusti jednom i zaustavi na kadru gde je ceo logo vidljiv
// (poslednje sekunde snimka su zatamnjenje, pa ih ne puštamo).
// WEBM sa providnom pozadinom; Safari ne podrzava providni VP9, pa dobija MP4 sa "screen" mesanjem.
const HOLD_AT = 7;

// ink: tamna slova za belu pozadinu (belo "OULEVARD" postaje tamno, crveno ostaje crveno)
export default function LogoIntro({ ink = false }: { ink?: boolean }) {
  const [webm, setWebm] = useState(true);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = document.createElement('video');
    const ua = navigator.userAgent;
    const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua);
    if (isSafari || !v.canPlayType('video/webm; codecs="vp9"')) setWebm(false);
  }, []);
  const hold = () => {
    const v = ref.current;
    if (!v) return;
    if (v.currentTime >= HOLD_AT) {
      v.pause();
      v.currentTime = HOLD_AT;
    }
  };
  if (ink && !webm) {
    // Safari: MP4 ima crnu pozadinu, pa na beloj stranici ide staticni logo
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="logo-intro" src="/logo-dark.png" alt="" aria-hidden="true" />;
  }
  return (
    <>
    {ink ? (
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="boc-ink" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="1 -0.92 0 0 0  0.118 -0.038 0 0 0  0.1525 0 -0.0325 0 0  0 0 0 1 0" />
        </filter>
      </svg>
    ) : null}
    <video
      ref={ref}
      key={webm ? 'webm' : 'mp4'}
      className="logo-intro"
      src={webm ? '/logo-intro.webm' : '/logo-intro.mp4'}
      autoPlay
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      onTimeUpdate={hold}
      onEnded={() => {
        if (ref.current) ref.current.currentTime = HOLD_AT;
      }}
      style={ink ? { filter: 'url(#boc-ink)' } : webm ? undefined : { mixBlendMode: 'screen' }}
    />
    </>
  );
}
