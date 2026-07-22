import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MicOff } from "lucide-react";

const MutedIndicator = ({ isMuted }) => {
  return (
    <AnimatePresence>
      {isMuted && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="flex items-center gap-2 bg-red-500/90 text-white px-4 py-2 rounded-full text-sm font-medium"
        >
          <MicOff size={14} />
          <span>You are muted</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MutedIndicator;
