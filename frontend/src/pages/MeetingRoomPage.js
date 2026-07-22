import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Cookies from "js-cookie";
import { motion } from "framer-motion";
import { Send, MessageSquare, X } from "lucide-react";
import CoachAvatar from "../components/meeting/CoachAvatar";
import UserAvatar from "../components/meeting/UserAvatar";
import MeetingControls from "../components/meeting/MeetingControls";
import ChatTranscript from "../components/meeting/ChatTranscript";
import MutedIndicator from "../components/meeting/MutedIndicator";
import useSpeech from "../hooks/useSpeech";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const TURN = {
  IDLE:           "idle",
  COACH_SPEAKING: "coach",
  USER_LISTENING: "user",
  USER_SPEAKING:  "speaking",
  PROCESSING:     "processing",
};

const MeetingRoomPage = ({ mail }) => {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { meetingId, coachName } = location.state || {};

  const [conversation,   setConversation]   = useState([]);
  const [isMuted,        setIsMuted]        = useState(true);
  const [isCameraOn,     setIsCameraOn]     = useState(false);
  const [textInput,      setTextInput]      = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  const [userName,       setUserName]       = useState("");
  const [turn,           setTurn]           = useState(TURN.IDLE);
  const [liveCaption,    setLiveCaption]    = useState("");

  const hasGreetedRef = useRef(false);
  const turnRef       = useRef(TURN.IDLE);

  useEffect(() => { turnRef.current = turn; }, [turn]);

  const {
    transcript, finalTranscript, isListening, isSpeaking, isSupported,
    userFinishedSpeaking, micError, clearMicError,
    startListening, stopListening, speak, stopSpeaking, clearFinished,
  } = useSpeech();

  // If mic fails mid-session, reset turn so UI doesn't stay stuck on "Listening…"
  useEffect(() => {
    if (micError && (turnRef.current === TURN.USER_LISTENING || turnRef.current === TURN.USER_SPEAKING)) {
      setTurn(TURN.IDLE);
      setIsMuted(true);
      setLiveCaption("");
    }
  }, [micError]);

  // Fetch user name from /api/auth/me
  useEffect(() => {
    const fetchName = async () => {
      try {
        const token = Cookies.get("sessionToken");
        const resp  = await fetch(`${API}auth/me`, {
          headers: { "Authorization": `Bearer ${token}` },
        });
        if (resp.ok) {
          const data = await resp.json();
          setUserName(data.name || mail || "");
        }
      } catch (_) {}
    };
    if (mail) fetchName();
  }, [mail]);

  const sendToCoach = useCallback(async (message, isHidden) => {
    setTurn(TURN.PROCESSING);
    if (!isHidden) setConversation(prev => [...prev, { role: "user", content: message }]);

    try {
      const token = Cookies.get("sessionToken");
      const resp  = await fetch(`${API}meeting/${meetingId}/chat`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body:    JSON.stringify({ message }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const aiResponse = data.response;

      setConversation(prev => [...prev, { role: "assistant", content: aiResponse }]);
      setTurn(TURN.COACH_SPEAKING);
      if (isSupported) speak(aiResponse);
    } catch (_) {
      setConversation(prev => [...prev, { role: "assistant", content: "Sorry, I had a connection issue. Could you say that again?" }]);
      setTurn(TURN.IDLE);
    }
  }, [meetingId, isSupported, speak]);

  // Initial greeting
  useEffect(() => {
    if (meetingId && !hasGreetedRef.current) {
      hasGreetedRef.current = true;
      sendToCoach("Hi, I just joined the meeting. Please introduce yourself briefly and ask what I'd like to discuss today.", true);
    }
  }, [meetingId, sendToCoach]);

  // Auto-listen after coach finishes speaking
  useEffect(() => {
    if (!isSpeaking && turnRef.current === TURN.COACH_SPEAKING) {
      if (!isMuted) {
        const t = setTimeout(() => { setTurn(TURN.USER_LISTENING); startListening(); }, 1500);
        return () => clearTimeout(t);
      } else {
        setTurn(TURN.IDLE);
      }
    }
  }, [isSpeaking, isMuted, startListening]);

  // Live caption — update as user speaks
  useEffect(() => {
    if (transcript) {
      setLiveCaption(transcript);
      if (turnRef.current === TURN.USER_LISTENING) setTurn(TURN.USER_SPEAKING);
    }
  }, [transcript]);

  // Manual send — user clicks the Send button after speaking
  const handleSendVoice = () => {
    const msg = liveCaption.trim();
    if (!msg || turn === TURN.PROCESSING) return;
    stopListening(); clearFinished(); setLiveCaption("");
    sendToCoach(msg, false);
  };

  const handleToggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      if (turnRef.current === TURN.IDLE) { stopSpeaking(); setTurn(TURN.USER_LISTENING); startListening(); }
    } else {
      setIsMuted(true);
      stopListening(); clearFinished(); setLiveCaption("");
      if (turnRef.current === TURN.USER_LISTENING || turnRef.current === TURN.USER_SPEAKING)
        setTurn(TURN.IDLE);
    }
  };

  const handleEndCall = async () => {
    stopListening(); stopSpeaking();
    try {
      const token = Cookies.get("sessionToken");
      await fetch(`${API}meeting/${meetingId}/end`, {
        method:  "PUT",
        headers: { "Authorization": `Bearer ${token}` },
      });
    } catch (_) {}
    navigate("/home");
  };

  const handleTextSubmit = e => {
    e.preventDefault();
    if (!textInput.trim() || turn === TURN.PROCESSING) return;
    stopListening(); clearFinished(); setLiveCaption("");
    const msg = textInput.trim();
    setTextInput("");
    sendToCoach(msg, false);
  };

  if (!meetingId) return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="text-white text-center">
        <p className="text-xl mb-4">No active meeting.</p>
        <button onClick={() => navigate("/meeting-setup")}
          className="bg-purple-600 hover:bg-purple-700 px-6 py-2 rounded-xl transition-colors">
          Create a Meeting
        </button>
      </div>
    </div>
  );

  const getStatus = () => {
    switch (turn) {
      case TURN.COACH_SPEAKING: return { text: `${coachName} is speaking...`, color: "text-purple-400" };
      case TURN.USER_LISTENING: return { text: "Listening… speak now",         color: "text-green-400"  };
      case TURN.USER_SPEAKING:  return { text: "Hearing you…",                 color: "text-green-400"  };
      case TURN.PROCESSING:     return { text: "Thinking…",                    color: "text-yellow-400" };
      default: return isMuted
        ? { text: "You are muted. Unmute to speak.", color: "text-gray-500" }
        : { text: "Ready",                           color: "text-gray-400" };
    }
  };
  const status = getStatus();

  return (
    <div className="h-screen bg-gray-900 flex flex-col overflow-hidden">
      {/* Mic error banner */}
      {micError && (
        <div className="flex items-start gap-3 px-5 py-3 bg-red-900/80 border-b border-red-700/60 text-red-200 text-sm">
          <span className="mt-0.5 text-red-400 shrink-0">⚠️</span>
          <span className="flex-1">{micError}</span>
          <button onClick={clearMicError} className="text-red-400 hover:text-red-200 transition-colors shrink-0 ml-2">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-3 bg-gray-800/80">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-white font-medium text-sm">{coachName}</span>
          <span className="text-gray-400 text-xs">| Meeting in progress</span>
        </div>
        <button onClick={() => setShowTranscript(v => !v)} className="text-gray-400 hover:text-white transition-colors" title="Toggle transcript">
          {showTranscript ? <X size={20} /> : <MessageSquare size={20} />}
        </button>
      </div>

      {/* Main */}
      <div className="flex-1 flex overflow-hidden">
        {/* Video area */}
        <div className="flex-1 flex flex-col items-center justify-center relative">
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}
            className="flex flex-col items-center">
            <CoachAvatar isSpeaking={isSpeaking} size="large" />
            <div className="mt-4 flex items-center gap-2">
              <span className="text-white font-medium">{coachName}</span>
              {isSpeaking && (
                <div className="flex gap-1">
                  {[0, 0.15, 0.3].map((d, i) => (
                    <span key={i} className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" style={{ animationDelay: `${d}s` }} />
                  ))}
                </div>
              )}
            </div>
            <div className={`mt-4 text-sm flex items-center gap-2 ${status.color}`}>
              {turn === TURN.PROCESSING && (
                <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
              )}
              {(turn === TURN.USER_LISTENING || turn === TURN.USER_SPEAKING) && (
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              )}
              {status.text}
            </div>
            {(turn === TURN.USER_SPEAKING || turn === TURN.USER_LISTENING) && (
              <div className="mt-4 flex flex-col items-center gap-3 max-w-md w-full">
                {/* Live caption */}
                {liveCaption && (
                  <div className="w-full px-4 py-2 bg-white/10 backdrop-blur rounded-xl">
                    <p className="text-gray-300 text-sm italic">"{liveCaption}"</p>
                  </div>
                )}
                {/* Manual send — appears as soon as any speech is captured */}
                {liveCaption && (
                  <button
                    onClick={handleSendVoice}
                    className="flex items-center gap-2 bg-green-600 hover:bg-green-500 active:scale-95 text-white font-semibold px-6 py-2.5 rounded-full shadow-lg shadow-green-600/30 transition-all text-sm">
                    <Send size={16} /> Send
                  </button>
                )}
              </div>
            )}
          </motion.div>

          {/* User tile */}
          <div className="absolute bottom-24 right-6 flex flex-col items-center">
            <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
              <UserAvatar name={userName || mail} />
              <p className="text-gray-400 text-xs mt-1 text-center">You</p>
            </div>
          </div>

          {/* Muted indicator */}
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2">
            <MutedIndicator isMuted={isMuted && turn !== TURN.COACH_SPEAKING && turn !== TURN.PROCESSING} />
          </div>
        </div>

        {/* Transcript sidebar */}
        {showTranscript && (
          <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: 350, opacity: 1 }}
            className="bg-gray-800/90 border-l border-gray-700 flex flex-col">
            <div className="p-3 border-b border-gray-700">
              <h3 className="text-white text-sm font-medium">Transcript</h3>
            </div>
            <div className="flex-1 overflow-hidden">
              <ChatTranscript conversation={conversation} coachName={coachName} />
            </div>
          </motion.div>
        )}
      </div>

      {/* Text input */}
      <div className="px-6 pb-2">
        <form onSubmit={handleTextSubmit} className="flex gap-2 max-w-xl mx-auto">
          <input
            type="text" value={textInput} onChange={e => setTextInput(e.target.value)}
            placeholder={isSupported ? "Type a message or unmute to speak…" : "Type your message…"}
            disabled={turn === TURN.PROCESSING}
            className="flex-1 bg-gray-800 border border-gray-700 rounded-full px-4 py-2 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-purple-500 disabled:opacity-50"
          />
          <button type="submit" disabled={turn === TURN.PROCESSING || !textInput.trim()}
            className="bg-purple-600 hover:bg-purple-700 text-white p-2 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            <Send size={18} />
          </button>
        </form>
      </div>

      {/* Controls */}
      <div className="bg-gray-800/90 border-t border-gray-700">
        <MeetingControls
          isMuted={isMuted} isCameraOn={isCameraOn}
          onToggleMute={handleToggleMute}
          onToggleCamera={() => setIsCameraOn(v => !v)}
          onEndCall={handleEndCall}
        />
      </div>
    </div>
  );
};

export default MeetingRoomPage;
