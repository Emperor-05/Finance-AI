import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import Navbar from "../components/Navbar";
import CoachAvatar from "../components/meeting/CoachAvatar";
import { motion } from "framer-motion";
import { Upload, X, FileText } from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000/api/";

const MeetingSetupPage = ({ mail }) => {
  const [coachName,       setCoachName]       = useState("");
  const [instructions,    setInstructions]    = useState("");
  const [isCreating,      setIsCreating]      = useState(false);
  const [error,           setError]           = useState("");
  const [docFile,         setDocFile]         = useState(null);   // {name, content}
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.name.endsWith(".txt")) {
      setError("Please upload a .txt file downloaded from the AI Stock Analyst.");
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      setDocFile({ name: file.name, content: ev.target.result });
    };
    reader.readAsText(file);
  };

  const handleCreate = async () => {
    if (!coachName.trim() || !instructions.trim()) {
      setError("Please enter both a coach name and personality description.");
      return;
    }
    setIsCreating(true);
    setError("");
    try {
      const token = Cookies.get("sessionToken");
      const resp = await fetch(`${API}meeting/create`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body:    JSON.stringify({
          coachName:       coachName.trim(),
          instructions:    instructions.trim(),
          documentContext: docFile?.content || null,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      navigate("/meeting-lobby", {
        state: { meetingId: data.meetingId, coachName: data.coachName, instructions: data.instructions },
      });
    } catch (err) {
      setError("Failed to create meeting. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900">
      <Navbar mail={mail} />
      <div className="flex items-center justify-center px-4 pt-24 pb-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="w-full max-w-lg bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20"
        >
          <h1 className="text-2xl font-bold text-white text-center mb-6">Create Your AI Coach</h1>

          <div className="flex justify-center mb-6">
            <CoachAvatar isSpeaking={false} size="small" />
          </div>

          {/* Coach Name */}
          <div className="mb-4">
            <label className="block text-gray-300 text-sm font-medium mb-2">Coach Name</label>
            <input
              type="text"
              value={coachName}
              onChange={e => setCoachName(e.target.value)}
              placeholder='e.g., "Hustle Coach", "Money Mentor", "Finance Guru"'
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-purple-500 transition-colors"
            />
          </div>

          {/* Personality */}
          <div className="mb-5">
            <label className="block text-gray-300 text-sm font-medium mb-2">Coach Personality & Instructions</label>
            <textarea
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              placeholder={'e.g., "Act confident, high-energy, speak to someone who doesn\'t know basics of finance. Use humor and keep it child-friendly."'}
              rows={3}
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-purple-500 transition-colors resize-none"
            />
          </div>

          {/* Stock Analysis Upload */}
          <div className="mb-6">
            <label className="block text-gray-300 text-sm font-medium mb-2">
              Upload Stock Analysis{" "}
              <span className="text-gray-500 font-normal">(optional — from AI Stock Analyst)</span>
            </label>

            {docFile ? (
              <div className="flex items-center gap-3 bg-purple-500/15 border border-purple-500/30 rounded-xl px-4 py-3">
                <FileText className="w-5 h-5 text-purple-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-medium truncate">{docFile.name}</p>
                  <p className="text-gray-400 text-xs mt-0.5">
                    {(docFile.content.length / 1024).toFixed(1)} KB · Coach will reference this analysis
                  </p>
                </div>
                <button onClick={() => { setDocFile(null); fileInputRef.current.value = ""; }}
                  className="text-gray-400 hover:text-white transition-colors flex-shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 border border-dashed border-white/25 hover:border-purple-500/50 hover:bg-purple-500/5 rounded-xl px-4 py-4 text-gray-400 hover:text-purple-300 transition-all text-sm">
                <Upload className="w-4 h-4" />
                Click to upload stock analysis (.txt)
              </button>
            )}

            <input
              ref={fileInputRef} type="file" accept=".txt"
              onChange={handleFileUpload} className="hidden"
            />

            {!docFile && (
              <p className="text-gray-600 text-xs mt-2 text-center">
                Download from AI Stock Analyst → "Download for Coach" button
              </p>
            )}
          </div>

          {error && <p className="text-red-400 text-sm text-center mb-4">{error}</p>}

          <button
            onClick={handleCreate}
            disabled={isCreating}
            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 rounded-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isCreating ? "Creating Meeting..." : "Create Meeting"}
          </button>
        </motion.div>
      </div>
    </div>
  );
};

export default MeetingSetupPage;
