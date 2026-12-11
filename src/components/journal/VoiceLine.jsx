import React, { useEffect, useId, useRef, useState } from "react";
import { Pause, Volume2 } from "lucide-react";
import { VOICE_LINES } from "@/lib/voiceLines";

let activeAudio = null;

export default function VoiceLine({ line, label = "Listen", className = "" }) {
  const voice = VOICE_LINES[line];
  const audioRef = useRef(null);
  const transcriptId = useId();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        if (activeAudio === audioRef.current) activeAudio = null;
      }
    };
  }, []);

  if (!voice) return null;

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      return;
    }
    if (activeAudio && activeAudio !== audio) activeAudio.pause();
    activeAudio = audio;
    audio.currentTime = 0;
    const attempt = audio.play();
    if (attempt?.catch) {
      attempt.catch(() => {
        setPlaying(false);
        if (activeAudio === audio) activeAudio = null;
      });
    }
  };

  return (
    <span className={`inline-flex items-center ${className}`}>
      <audio
        ref={audioRef}
        src={voice.src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          if (activeAudio === audioRef.current) activeAudio = null;
        }}
        onEnded={() => {
          setPlaying(false);
          if (activeAudio === audioRef.current) activeAudio = null;
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-pressed={playing}
        aria-label={`${playing ? "Stop" : "Play"} spoken note: ${voice.title}`}
        aria-describedby={transcriptId}
        className={`inline-flex min-h-[36px] items-center gap-1.5 border px-2 py-1 font-plexmono text-[9px] uppercase tracking-[0.12em] transition-colors no-tap focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
          playing
            ? "border-journal-stamp bg-journal-stamp/10 text-journal-stamp"
            : "border-journal-rule bg-journal-paper text-journal-ink-soft hover:border-journal-stamp/60 hover:text-journal-ink"
        }`}
      >
        {playing ? <Pause size={11} aria-hidden="true" /> : <Volume2 size={11} aria-hidden="true" />}
        <span>{playing ? "Playing" : label}</span>
        {playing && (
          <span className="flex items-end gap-px" aria-hidden="true">
            <span className="h-1.5 w-px animate-pulse bg-journal-stamp" />
            <span className="h-2.5 w-px animate-pulse bg-journal-stamp [animation-delay:120ms]" />
            <span className="h-1 w-px animate-pulse bg-journal-stamp [animation-delay:240ms]" />
          </span>
        )}
      </button>
      <span id={transcriptId} className="sr-only">Spoken transcript: {voice.transcript}</span>
    </span>
  );
}
