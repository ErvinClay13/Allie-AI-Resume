import React from "react";
import { useNavigate } from "react-router-dom";
import "./SplashScreen.css";
import AllieImg from "../assets/Allie_Hello.png";

const SplashScreen = () => {
  const navigate = useNavigate();

  return (
    <div className="splash-container">
      <img className="splashImg" src={AllieImg} alt="Allie Img" />
      <h1>Welcome to Allie-AI Resume Builder</h1>
      <p className="splash-sub">
        Hi, I'm Allie. Give me your rough notes and I'll turn them into a resume that's ready to send.
      </p>
      <button onClick={() => navigate("/form")} className="start-button">
        Start Building
      </button>
    </div>
  );
};

export default SplashScreen;