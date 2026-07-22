import { useState, useRef, useCallback, useEffect } from "react";

const useSpeech = () => {
  const [transcript, setTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [userFinishedSpeaking, setUserFinishedSpeaking] = useState(false);
  const [micError, setMicError] = useState("");

  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);
  const silenceTimerRef = useRef(null);
  const accumulatedRef = useRef("");
  const isListeningRef = useRef(false);

  // No auto-send on silence — user manually clicks Send after speaking.

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      // Clear any existing silence timer -- user is still talking
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }

      let currentFinal = "";
      let currentInterim = "";

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          currentFinal += result[0].transcript;
        } else {
          currentInterim += result[0].transcript;
        }
      }

      // Accumulate confirmed (final) speech
      if (currentFinal) {
        accumulatedRef.current = currentFinal.trim();
      }

      // Show live transcript (final + interim) so user sees what's being heard
      const liveText = (currentFinal + " " + currentInterim).trim();
      setTranscript(liveText);
    };

    recognition.onend = () => {
      // If we're supposed to still be listening (continuous got interrupted),
      // restart automatically
      if (isListeningRef.current) {
        try {
          recognition.start();
        } catch (err) {
          // Already started or other error
          isListeningRef.current = false;
          setIsListening(false);
        }
        return;
      }
      setIsListening(false);
    };

    recognition.onerror = (event) => {
      // Transient / non-fatal errors — just let onend restart recognition
      if (event.error === "no-speech" || event.error === "aborted" || event.error === "network") {
        return;
      }
      if (event.error === "not-allowed" || event.error === "permission-denied") {
        setMicError("Microphone access was denied. Please click the 🔒 icon in your browser's address bar and allow microphone access, then refresh.");
      } else if (event.error === "audio-capture") {
        setMicError("No microphone found. Please connect a microphone and try again.");
      } else {
        setMicError(`Microphone error: ${event.error}. Please refresh and try again.`);
      }
      isListeningRef.current = false;
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      recognition.abort();
      synthRef.current.cancel();
    };
  }, []);

  const clearMicError = useCallback(() => setMicError(""), []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current || isListeningRef.current) return;
    // Reset state for a new listening session
    setMicError("");
    accumulatedRef.current = "";
    setTranscript("");
    setFinalTranscript("");
    setUserFinishedSpeaking(false);
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    try {
      recognitionRef.current.start();
      isListeningRef.current = true;
      setIsListening(true);
    } catch (err) {
      console.error("Failed to start listening:", err);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    isListeningRef.current = false;
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    try {
      recognitionRef.current.stop();
    } catch (err) {
      // ignore
    }
    setIsListening(false);
  }, []);

  const speak = useCallback((text) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.lang = "en-IN";

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    synthRef.current.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsSpeaking(false);
    }
  }, []);

  // Reset the "user finished" flag so the parent can consume it once
  const clearFinished = useCallback(() => {
    setUserFinishedSpeaking(false);
    setFinalTranscript("");
    accumulatedRef.current = "";
    setTranscript("");
  }, []);

  return {
    transcript,
    finalTranscript,
    isListening,
    isSpeaking,
    isSupported,
    userFinishedSpeaking,
    micError,
    clearMicError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    clearFinished,
  };
};

export default useSpeech;
