import React, { useEffect, useRef } from "react";

const ChatTranscript = ({ conversation = [], coachName }) => {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation]);

  // Filter out system messages
  const visibleMessages = conversation.filter((msg) => msg.role !== "system");

  if (visibleMessages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        Conversation will appear here...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 overflow-y-auto h-full p-3 scrollbar-thin">
      {visibleMessages.map((msg, index) => (
        <div
          key={index}
          className={`flex ${
            msg.role === "user" ? "justify-end" : "justify-start"
          }`}
        >
          <div
            className={`max-w-[85%] rounded-xl px-4 py-2 text-sm ${
              msg.role === "user"
                ? "bg-blue-600 text-white"
                : "bg-purple-900/60 text-gray-200"
            }`}
          >
            <div className="text-xs text-gray-300 mb-1 font-medium">
              {msg.role === "user" ? "You" : coachName}
            </div>
            <div>{msg.content}</div>
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};

export default ChatTranscript;
