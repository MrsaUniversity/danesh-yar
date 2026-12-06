"use client";

import { useCallback, useEffect, useState } from "react";

export function useSpeechTts() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>("");
  const [rate, setRate] = useState<number>(0.95);
  const [speaking, setSpeaking] = useState(false);

  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (!selectedVoiceURI && list.length > 0) {
        const en = list.find((v) => v.lang.startsWith("en"));
        setSelectedVoiceURI(en?.voiceURI || list[0]!.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [supported, selectedVoiceURI]);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string, lang: "en-US" | "fa-IR" = "en-US") => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = rate;
      if (lang.startsWith("en") && selectedVoiceURI) {
        const v = voices.find((x) => x.voiceURI === selectedVoiceURI);
        if (v) utter.voice = v;
      }
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    },
    [supported, rate, selectedVoiceURI, voices]
  );

  return {
    supported,
    voices: voices.filter((v) => v.lang.startsWith("en")),
    selectedVoiceURI,
    setSelectedVoiceURI,
    rate,
    setRate,
    speaking,
    speak,
    stop,
  };
}
