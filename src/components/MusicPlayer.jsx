import React, { useEffect, useRef, useState } from "react";

// Calm background music: the house track, then the CC BY track, looping.
// Browsers block autoplay, so it starts on the first tap and the choice is
// remembered for the next visit.
const TRACKS = ["./music/la-vie-elegante.mp3", "./music/duet-musette.mp3"];
const KEY = "latino-music-v1";
const VOL = 0.3;

const saved = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const save = (v) => {
  try {
    localStorage.setItem(KEY, v);
  } catch {}
};

export function MusicPlayer({ t }) {
  const el = useRef(null);
  const fade = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [track, setTrack] = useState(0);

  const ramp = (to) => {
    const a = el.current;
    if (!a) return;
    clearInterval(fade.current);
    fade.current = setInterval(() => {
      const step = to > a.volume ? 0.04 : -0.08;
      const next = a.volume + step;
      if ((step > 0 && next >= to) || (step < 0 && next <= to)) {
        a.volume = to;
        clearInterval(fade.current);
      } else a.volume = Math.min(Math.max(next, 0), 1);
    }, 50);
  };

  const play = () => {
    const a = el.current;
    if (!a) return;
    a.volume = 0;
    const p = a.play();
    if (p && p.catch) p.catch(() => setPlaying(false));
    save("on");
  };

  const pause = () => {
    const a = el.current;
    if (!a) return;
    clearInterval(fade.current);
    a.pause();
    save("off");
  };

  const toggle = () => {
    const a = el.current;
    if (!a) return;
    if (a.paused) play();
    else pause();
  };

  // Coming back with music on: resume on the first tap anywhere (the browser
  // needs that gesture), unless the tap is on the disc itself.
  useEffect(() => {
    if (saved() !== "on") return;
    const events = ["pointerdown", "keydown", "touchstart"];
    const kick = (e) => {
      if (e.target && e.target.closest && e.target.closest(".music-player")) return;
      play();
      off();
    };
    const off = () => events.forEach((x) => window.removeEventListener(x, kick, true));
    events.forEach((x) => window.addEventListener(x, kick, true));
    return off;
  }, []);

  useEffect(() => {
    const a = el.current;
    if (!a) return;
    if (playing) {
      a.volume = 0;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
      ramp(VOL);
    } else clearInterval(fade.current);
  }, [playing, track]);

  useEffect(
    () => () => {
      clearInterval(fade.current);
      const a = el.current;
      if (a) a.pause();
    },
    [],
  );

  return (
    <>
      <audio
        ref={el}
        src={TRACKS[track]}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setTrack((i) => (i + 1) % TRACKS.length)}
      />
      <button
        type="button"
        className={"music-player" + (playing ? " is-playing" : "")}
        onClick={toggle}
        aria-pressed={playing}
        aria-label={playing ? t("musicPause") : t("musicPlay")}
        title={playing ? t("musicPause") : t("musicPlay")}
      >
        <span className="music-disc" aria-hidden="true" />
        <span className="music-center" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor">
            {playing ? (
              <>
                <rect x="6" y="5" width="4" height="14" rx="1.2" />
                <rect x="14" y="5" width="4" height="14" rx="1.2" />
              </>
            ) : (
              <path d="M8 5.2v13.6L19 12z" />
            )}
          </svg>
        </span>
      </button>
    </>
  );
}
