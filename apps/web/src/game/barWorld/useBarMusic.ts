import { useCallback, useEffect, useRef } from 'react';

const BAR_MUSIC_SRC = '/audio/bar-theme.mp3';
const MIN_VOLUME = 0.04;
const MAX_VOLUME = 0.24;
const FULL_VOLUME_DISTANCE = 2.2;
const QUIET_DISTANCE = 15;
const VOLUME_SMOOTHING = 0.12;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function volumeForDistance(distance: number): number {
  if (distance <= FULL_VOLUME_DISTANCE) {
    return MAX_VOLUME;
  }
  if (distance >= QUIET_DISTANCE) {
    return MIN_VOLUME;
  }

  const normalized = (distance - FULL_VOLUME_DISTANCE) / (QUIET_DISTANCE - FULL_VOLUME_DISTANCE);
  return MAX_VOLUME + (MIN_VOLUME - MAX_VOLUME) * normalized;
}

export function useBarMusic(): (distanceToBartender: number) => void {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentVolumeRef = useRef(MIN_VOLUME);
  const playbackUnlockedRef = useRef(false);

  useEffect(() => {
    const audio = new Audio(BAR_MUSIC_SRC);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = MIN_VOLUME;
    audioRef.current = audio;
    currentVolumeRef.current = MIN_VOLUME;

    const tryPlay = () => {
      const current = audioRef.current;
      if (current === null) {
        return;
      }

      void current.play().then(() => {
        playbackUnlockedRef.current = true;
      });
    };

    tryPlay();

    const unlockPlayback = () => {
      if (playbackUnlockedRef.current) {
        return;
      }
      tryPlay();
    };

    window.addEventListener('pointerdown', unlockPlayback, { passive: true });
    window.addEventListener('touchstart', unlockPlayback, { passive: true });
    window.addEventListener('keydown', unlockPlayback);

    return () => {
      window.removeEventListener('pointerdown', unlockPlayback);
      window.removeEventListener('touchstart', unlockPlayback);
      window.removeEventListener('keydown', unlockPlayback);

      const current = audioRef.current;
      if (current !== null) {
        current.pause();
        current.src = '';
      }
      audioRef.current = null;
    };
  }, []);

  return useCallback((distanceToBartender: number) => {
    const audio = audioRef.current;
    if (audio === null) {
      return;
    }

    const targetVolume = volumeForDistance(distanceToBartender);
    const nextVolume =
      currentVolumeRef.current + (targetVolume - currentVolumeRef.current) * VOLUME_SMOOTHING;
    currentVolumeRef.current = clamp(nextVolume, 0, 1);
    audio.volume = currentVolumeRef.current;
  }, []);
}
