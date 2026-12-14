"use client";

import { useState, type InputHTMLAttributes } from "react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

export default function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <span style={{ position: "relative", display: "block", width: "100%" }}>
      <input
        {...props}
        type={visible ? "text" : "password"}
        style={{ ...props.style, paddingRight: "76px" }}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        style={{
          position: "absolute",
          top: "50%",
          right: "8px",
          transform: "translateY(-50%)",
          minWidth: "60px",
          minHeight: "36px",
          padding: "6px 8px",
          border: 0,
          borderRadius: "6px",
          background: "transparent",
          color: "#176b57",
          fontSize: "13px",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </span>
  );
}
