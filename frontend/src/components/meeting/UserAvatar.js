import React from "react";

const UserAvatar = ({ name = "" }) => {
  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="w-16 h-16 rounded-full bg-blue-600 flex items-center justify-center text-white text-xl font-bold border-2 border-white/30">
      {initials || "U"}
    </div>
  );
};

export default UserAvatar;
