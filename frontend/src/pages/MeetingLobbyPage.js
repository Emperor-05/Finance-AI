import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import CoachAvatar from "../components/meeting/CoachAvatar";
import { motion } from "framer-motion";

const MeetingLobbyPage = ({ mail }) => {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { meetingId, coachName, instructions } = location.state || {};

  if (!meetingId) return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 flex items-center justify-center">
      <div className="text-white text-center">
        <p className="text-xl mb-4">No meeting found.</p>
        <button onClick={() => navigate("/meeting-setup")}
          className="bg-purple-600 hover:bg-purple-700 px-6 py-2 rounded-xl transition-colors">
          Create a Meeting
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900">
      <Navbar mail={mail} />
      <div className="flex items-center justify-center px-4 pt-24 pb-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}
          className="w-full max-w-md text-center"
        >
          <div className="flex justify-center mb-6">
            <CoachAvatar isSpeaking={false} size="large" />
          </div>

          <h1 className="text-3xl font-bold text-white mb-2">{coachName}</h1>
          <p className="text-gray-400 text-sm mb-6">Ready to join</p>

          <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 mb-8 border border-white/20 text-left">
            <p className="text-gray-400 text-xs font-medium mb-1 uppercase tracking-wide">Meeting Instructions</p>
            <p className="text-gray-200 text-sm">{instructions}</p>
          </div>

          <button
            onClick={() => navigate("/meeting-room", { state: { meetingId, coachName, instructions } })}
            className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold px-10 py-3 rounded-full text-lg transition-all duration-300 shadow-lg shadow-green-500/30"
          >
            Start Meeting
          </button>
        </motion.div>
      </div>
    </div>
  );
};

export default MeetingLobbyPage;
