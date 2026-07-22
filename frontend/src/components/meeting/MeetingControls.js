import React from "react";
import { Mic, MicOff, Video, VideoOff, PhoneOff } from "lucide-react";

const MeetingControls = ({
  isMuted,
  isCameraOn,
  onToggleMute,
  onToggleCamera,
  onEndCall,
}) => {
  return (
    <div className="flex items-center justify-center gap-4 p-4">
      <button
        onClick={onToggleMute}
        className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
          isMuted
            ? "bg-red-500 hover:bg-red-600 text-white"
            : "bg-gray-600 hover:bg-gray-500 text-white"
        }`}
        title={isMuted ? "Unmute" : "Mute"}
      >
        {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
      </button>

      <button
        onClick={onToggleCamera}
        className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
          !isCameraOn
            ? "bg-red-500 hover:bg-red-600 text-white"
            : "bg-gray-600 hover:bg-gray-500 text-white"
        }`}
        title={isCameraOn ? "Turn off camera" : "Turn on camera"}
      >
        {isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
      </button>

      <button
        onClick={onEndCall}
        className="w-14 h-12 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors"
        title="End call"
      >
        <PhoneOff size={20} />
      </button>
    </div>
  );
};

export default MeetingControls;
