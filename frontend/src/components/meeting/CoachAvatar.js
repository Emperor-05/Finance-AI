import React from "react";
import { motion } from "framer-motion";

const CoachAvatar = ({ isSpeaking = false, size = "large" }) => {
  const sizeClasses = size === "large" ? "w-48 h-48" : "w-24 h-24";

  return (
    <motion.div
      className={`${sizeClasses} relative flex items-center justify-center`}
      animate={
        isSpeaking
          ? {
              scale: [1, 1.05, 1],
              filter: [
                "drop-shadow(0 0 10px rgba(147, 51, 234, 0.5))",
                "drop-shadow(0 0 25px rgba(147, 51, 234, 0.8))",
                "drop-shadow(0 0 10px rgba(147, 51, 234, 0.5))",
              ],
            }
          : { scale: 1, filter: "drop-shadow(0 0 10px rgba(147, 51, 234, 0.3))" }
      }
      transition={
        isSpeaking
          ? { duration: 0.8, repeat: Infinity, ease: "easeInOut" }
          : { duration: 0.3 }
      }
    >
      <svg viewBox="0 0 200 200" className="w-full h-full">
        {/* Body */}
        <ellipse cx="100" cy="120" rx="70" ry="65" fill="#7C3AED" />
        {/* Head bump */}
        <circle cx="100" cy="60" r="50" fill="#7C3AED" />
        {/* Left horn */}
        <polygon points="65,30 55,5 75,25" fill="#6D28D9" />
        {/* Right horn */}
        <polygon points="135,30 145,5 125,25" fill="#6D28D9" />
        {/* Left eye white */}
        <ellipse cx="80" cy="60" rx="18" ry="20" fill="white" />
        {/* Right eye white */}
        <ellipse cx="120" cy="60" rx="18" ry="20" fill="white" />
        {/* Left pupil */}
        <motion.circle
          cx="82"
          cy="62"
          r="8"
          fill="#1E1B4B"
          animate={isSpeaking ? { cy: [62, 58, 62] } : {}}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
        {/* Right pupil */}
        <motion.circle
          cx="122"
          cy="62"
          r="8"
          fill="#1E1B4B"
          animate={isSpeaking ? { cy: [62, 58, 62] } : {}}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
        {/* Mouth */}
        <motion.path
          d={isSpeaking ? "M 75 100 Q 100 130 125 100" : "M 80 95 Q 100 115 120 95"}
          fill="#4C1D95"
          animate={
            isSpeaking
              ? {
                  d: [
                    "M 75 100 Q 100 130 125 100",
                    "M 80 100 Q 100 115 120 100",
                    "M 75 100 Q 100 130 125 100",
                  ],
                }
              : {}
          }
          transition={{ duration: 0.4, repeat: Infinity }}
        />
        {/* Teeth */}
        <rect x="90" y="95" width="8" height="8" rx="1" fill="white" />
        <rect x="102" y="95" width="8" height="8" rx="1" fill="white" />
        {/* Left arm */}
        <ellipse cx="35" cy="130" rx="15" ry="25" fill="#6D28D9" />
        {/* Right arm */}
        <ellipse cx="165" cy="130" rx="15" ry="25" fill="#6D28D9" />
        {/* Belly spot */}
        <ellipse cx="100" cy="130" rx="30" ry="25" fill="#8B5CF6" opacity="0.5" />
      </svg>
    </motion.div>
  );
};

export default CoachAvatar;
