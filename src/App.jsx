import { useState, useRef, useEffect, useCallback } from "react";

const GOOGLE_SHEET_URL = "https://script.google.com/macros/s/AKfycbwU8iLGN2sa-ZGpCjcql3xdFZISOZvKKh84MLSkyme3vWASQ6uxLB--4BooNvqs1oTy/exec";

const INSTRUMENTS = ["clarinet", "violin", "trombone"];
const REGISTERS = ["low", "mid", "high"];

const AUDIO_FILES = {
  clarinet_low:  "/color-sound-experiment/audio/clarinet_low.wav",
  clarinet_mid:  "/color-sound-experiment/audio/clarinet_mid.wav",
  clarinet_high: "/color-sound-experiment/audio/clarinet_high.wav",
  violin_low:    "/color-sound-experiment/audio/violin_low.wav",
  violin_mid:    "/color-sound-experiment/audio/violin_mid.wav",
  violin_high:   "/color-sound-experiment/audio/violin_high.wav",
  trombone_low:  "/color-sound-experiment/audio/trombone_low.wav",
  trombone_mid:  "/color-sound-experiment/audio/trombone_mid.wav",
  trombone_high: "/color-sound-experiment/audio/trombone_high.wav",
};

function generateTrials() {
  const trials = [];
  for (const instrument of INSTRUMENTS) {
    for (const register of REGISTERS) {
      trials.push({ instrument, register, key: `${instrument}_${register}` });
    }
  }
  for (let i = trials.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [trials[i], trials[j]] = [trials[j], trials[i]];
  }
  return trials;
}

function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function hexToHsl(hex) {
  let r = parseInt(hex.slice(1, 3), 16) / 255;
  let g = parseInt(hex.slice(3, 5), 16) / 255;
  let b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;
  if (max === min) { h = s = 0; }
  else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function ColorWheel({ value, onChange, size = 260 }) {
  const canvasRef = useRef(null);
  const lightnessRef = useRef(null);
  const isDraggingWheel = useRef(false);
  const [lightness, setLightness] = useState(50);
  const [selectedPos, setSelectedPos] = useState(null);
  const currentHsl = useRef({ h: 0, s: 100, l: 50 });

  // Reset internal state when value is cleared (new trial)
  useEffect(() => {
    if (value === null) {
      setLightness(50);
      setSelectedPos(null);
      currentHsl.current = { h: 0, s: 100, l: 50 };
    }
  }, [value]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cx = size / 2, cy = size / 2, r = size / 2 - 4;
    ctx.clearRect(0, 0, size, size);
    for (let angle = 0; angle < 360; angle += 1) {
      const startAngle = ((angle - 1) * Math.PI) / 180;
      const endAngle = ((angle + 1) * Math.PI) / 180;
      for (let dist = 0; dist <= r; dist += 1) {
        const sat = (dist / r) * 100;
        ctx.beginPath();
        ctx.arc(cx, cy, dist, startAngle, endAngle);
        ctx.strokeStyle = `hsl(${angle}, ${sat}%, ${lightness}%)`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    const grad2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad2.addColorStop(0, `hsla(0, 0%, ${lightness}%, 1)`);
    grad2.addColorStop(1, "hsla(0, 0%, 0%, 0)");
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.fillStyle = grad2;
    ctx.fill();
  }, [size, lightness]);

  const pickFromWheel = useCallback((e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
    const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;
    const cx = size / 2, cy = size / 2, r = size / 2 - 4;
    const dx = x - cx, dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > r) return;
    const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    const sat = Math.round((dist / r) * 100);
    currentHsl.current = { h: Math.round(angle), s: sat, l: lightness };
    setSelectedPos({ x, y });
    onChange(hslToHex(Math.round(angle), sat, lightness));
  }, [size, lightness, onChange]);

  const handleLightnessChange = (e) => {
    const l = Number(e.target.value);
    setLightness(l);
    const { h, s } = currentHsl.current;
    currentHsl.current = { h, s, l };
    if (selectedPos) onChange(hslToHex(h, s, l));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
      <div style={{ position: "relative", cursor: "crosshair" }}>
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          style={{ borderRadius: "50%", display: "block" }}
          onMouseDown={(e) => { isDraggingWheel.current = true; pickFromWheel(e, canvasRef.current); }}
          onMouseMove={(e) => { if (isDraggingWheel.current) pickFromWheel(e, canvasRef.current); }}
          onMouseUp={() => { isDraggingWheel.current = false; }}
          onMouseLeave={() => { isDraggingWheel.current = false; }}
        />
        {selectedPos && (
          <div style={{
            position: "absolute",
            left: selectedPos.x - 8,
            top: selectedPos.y - 8,
            width: 16, height: 16,
            borderRadius: "50%",
            border: "2px solid white",
            boxShadow: "0 0 0 1.5px rgba(0,0,0,0.4)",
            pointerEvents: "none",
            background: value || "transparent",
          }} />
        )}
      </div>
      <div style={{ width: size, display: "flex", flexDirection: "column", gap: 6 }}>
        <label style={{ fontSize: 12, color: "#888", letterSpacing: "0.06em", textTransform: "uppercase" }}>
          Brightness
        </label>
        <div style={{
          position: "relative", height: 14, borderRadius: 7,
          background: `linear-gradient(to right, #000, hsl(${currentHsl.current.h}, ${currentHsl.current.s}%, 50%), #fff)`,
        }}>
          <input
            ref={lightnessRef}
            type="range" min={5} max={95} value={lightness} step={1}
            onChange={handleLightnessChange}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", margin: 0 }}
          />
          <div style={{
            position: "absolute",
            left: `calc(${((lightness - 5) / 90) * 100}% - 8px)`,
            top: "50%", transform: "translateY(-50%)",
            width: 18, height: 18, borderRadius: "50%",
            background: `hsl(${currentHsl.current.h}, ${currentHsl.current.s}%, ${lightness}%)`,
            border: "2.5px solid white",
            boxShadow: "0 1px 4px rgba(0,0,0,0.25)",
            pointerEvents: "none",
          }} />
        </div>
      </div>
    </div>
  );
}

function SurveyScreen({ onComplete }) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [instrument, setInstrument] = useState("");
  const [years, setYears] = useState("");
  const [synaesthesia, setSynaesthesia] = useState("");
  const [training, setTraining] = useState("");
  const [error, setError] = useState("");

  const inputStyle = {
    width: "100%", padding: "10px 12px", fontSize: 15,
    border: "1px solid #ddd", borderRadius: 8, outline: "none",
    fontFamily: "inherit", background: "white", color: "#1a1a1a",
    boxSizing: "border-box",
  };
  const labelStyle = { fontSize: 13, color: "#555", marginBottom: 6, display: "block", fontWeight: 500 };

  const handleSubmit = () => {
    if (!name || !age || !training || !synaesthesia) {
      setError("Please fill in all required fields.");
      return;
    }
    onComplete({ name, age, instrument, years, training, synaesthesia });
  };

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "48px 24px" }}>
      <p style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", color: "#aaa", marginBottom: 8 }}>
        Pre-experiment survey
      </p>
      <h1 style={{ fontSize: 28, fontWeight: 600, color: "#1a1a1a", marginBottom: 8, lineHeight: 1.2 }}>
        Before we begin
      </h1>
      <p style={{ fontSize: 15, color: "#666", marginBottom: 36, lineHeight: 1.6 }}>
        Your responses help us understand background factors that may influence color-sound associations.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div>
          <label style={labelStyle}>Name or Nickname *</label>
          <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. P01" />
        </div>
        <div>
          <label style={labelStyle}>Age *</label>
          <input style={inputStyle} type="number" value={age} onChange={e => setAge(e.target.value)} placeholder="e.g. 22" />
        </div>
        <div>
          <label style={labelStyle}>Do you play an instrument? If yes, which one?</label>
          <input style={inputStyle} value={instrument} onChange={e => setInstrument(e.target.value)} placeholder="e.g. clarinet, violin, none" />
        </div>
        {instrument && instrument.toLowerCase() !== "none" && (
          <div>
            <label style={labelStyle}>Years of experience</label>
            <input style={inputStyle} type="number" value={years} onChange={e => setYears(e.target.value)} placeholder="e.g. 5" />
          </div>
        )}
        <div>
          <label style={labelStyle}>Musical training level *</label>
          <select style={inputStyle} value={training} onChange={e => setTraining(e.target.value)}>
            <option value="">Select one</option>
            <option value="none">No formal training</option>
            <option value="beginner">Beginner (1–3 years)</option>
            <option value="intermediate">Intermediate (4–8 years)</option>
            <option value="advanced">Advanced (8+ years)</option>
          </select>
        </div>
        <div>
          <label style={labelStyle}>Have you ever experienced colors when hearing sounds? *</label>
          <select style={inputStyle} value={synaesthesia} onChange={e => setSynaesthesia(e.target.value)}>
            <option value="">Select one</option>
            <option value="yes">Yes, regularly</option>
            <option value="sometimes">Occasionally</option>
            <option value="no">No</option>
          </select>
        </div>
        {error && <p style={{ color: "#c0392b", fontSize: 13 }}>{error}</p>}
        <button
          onClick={handleSubmit}
          style={{
            marginTop: 8, padding: "13px 0", background: "#1a1a1a", color: "white",
            border: "none", borderRadius: 8, fontSize: 15, fontWeight: 500,
            cursor: "pointer", letterSpacing: "0.02em",
          }}>
          Start experiment
        </button>
      </div>
    </div>
  );
}

function TrialScreen({ trial, trialIndex, totalTrials, participant, answers, onComplete, onBack }) {
  // Initialize with existing answer if going back to a trial
  const existing = answers[trialIndex];
  const [selectedColor, setSelectedColor] = useState(existing?.selected_hex || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(!!existing);
  const [submitting, setSubmitting] = useState(false);
  const audioRef = useRef(null);

  // Stop audio and fully reset state when trial changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    const ex = answers[trialIndex];
    setSelectedColor(ex?.selected_hex || null);
    setHasPlayed(!!ex);
    setIsPlaying(false);
  }, [trialIndex]);

  const playAudio = () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(console.error);
    setIsPlaying(true);
  };

  const handleSubmit = async () => {
    if (!selectedColor || !hasPlayed) return;
    setSubmitting(true);
    const { h, s, l } = hexToHsl(selectedColor);
    const row = {
      participant_id: participant.name,
      age: participant.age,
      instrument_played: participant.instrument || "none",
      years_experience: participant.years || "0",
      training_level: participant.training,
      synaesthesia: participant.synaesthesia,
      trial_number: trialIndex + 1,
      audio_key: trial.key,
      instrument: trial.instrument,
      register: trial.register,
      selected_hex: selectedColor,
      hue: h, saturation: s, lightness: l,
      timestamp: new Date().toISOString(),
    };
    try {
      await fetch(GOOGLE_SHEET_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row),
      });
    } catch (e) {
      console.warn("Sheet submission failed:", e);
    }
    setSubmitting(false);
    onComplete(row, trialIndex);
  };

  const progress = (trialIndex / totalTrials) * 100;
  const isLastTrial = trialIndex === totalTrials - 1;

  return (
    <div style={{ maxWidth: 540, margin: "0 auto", padding: "40px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <p style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", color: "#aaa", margin: 0 }}>
          Trial {trialIndex + 1} of {totalTrials}
        </p>
        <div style={{ width: 140, height: 3, background: "#eee", borderRadius: 2 }}>
          <div style={{ width: `${progress}%`, height: "100%", background: "#1a1a1a", borderRadius: 2, transition: "width 0.4s ease" }} />
        </div>
      </div>

      <h2 style={{ fontSize: 22, fontWeight: 600, color: "#1a1a1a", marginBottom: 6 }}>
        Listen to the sound
      </h2>
      <p style={{ fontSize: 15, color: "#777", marginBottom: 28, lineHeight: 1.6 }}>
        Play the clip, then pick the color it makes you think of. Go with your first instinct.
      </p>

      <audio
        ref={audioRef}
        src={AUDIO_FILES[trial.key]}
        onEnded={() => { setIsPlaying(false); setHasPlayed(true); }}
      />

      <div style={{ display: "flex", justifyContent: "center", marginBottom: 36 }}>
        <button
          onClick={playAudio}
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "14px 28px",
            background: isPlaying ? "#f5f5f5" : "#1a1a1a",
            color: isPlaying ? "#1a1a1a" : "white",
            border: isPlaying ? "1.5px solid #ddd" : "none",
            borderRadius: 40, fontSize: 15, fontWeight: 500,
            cursor: "pointer", transition: "all 0.2s ease",
            letterSpacing: "0.02em",
          }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            {isPlaying
              ? <><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></>
              : <path d="M8 5v14l11-7z"/>}
          </svg>
          {isPlaying ? "Playing…" : hasPlayed ? "Play again" : "Play sound"}
        </button>
      </div>

      <div style={{
        background: "#fafafa", border: "1px solid #eee", borderRadius: 16,
        padding: "28px 24px", marginBottom: 28,
        opacity: hasPlayed ? 1 : 0.4,
        transition: "opacity 0.4s ease",
        pointerEvents: hasPlayed ? "auto" : "none",
      }}>
        <p style={{ fontSize: 13, color: "#888", marginBottom: 20, textAlign: "center", letterSpacing: "0.04em" }}>
          {hasPlayed ? "Click the wheel to pick a color" : "Play the sound first"}
        </p>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <ColorWheel key={trialIndex} value={selectedColor} onChange={setSelectedColor} size={260} />
        </div>
        {selectedColor && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 20, justifyContent: "center" }}>
            <div style={{ width: 28, height: 28, borderRadius: 6, background: selectedColor, border: "1px solid rgba(0,0,0,0.1)" }} />
            <span style={{ fontSize: 13, color: "#888", fontFamily: "monospace" }}>{selectedColor.toUpperCase()}</span>
            <span style={{ fontSize: 12, color: "#aaa" }}>
              {(() => { const {h,s,l} = hexToHsl(selectedColor); return `H:${h}° S:${s}% L:${l}%`; })()}
            </span>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        {trialIndex > 0 && (
          <button
            onClick={onBack}
            style={{
              flex: "0 0 auto", padding: "13px 20px",
              background: "white", color: "#1a1a1a",
              border: "1.5px solid #ddd", borderRadius: 8,
              fontSize: 15, fontWeight: 500, cursor: "pointer",
              letterSpacing: "0.02em",
            }}>
            ← Back
          </button>
        )}
        <button
          onClick={handleSubmit}
          disabled={!selectedColor || !hasPlayed || submitting}
          style={{
            flex: 1, padding: "13px 0",
            background: selectedColor && hasPlayed ? "#1a1a1a" : "#e0e0e0",
            color: selectedColor && hasPlayed ? "white" : "#aaa",
            border: "none", borderRadius: 8, fontSize: 15, fontWeight: 500,
            cursor: selectedColor && hasPlayed ? "pointer" : "not-allowed",
            transition: "all 0.2s ease", letterSpacing: "0.02em",
          }}>
          {submitting ? "Saving…" : isLastTrial ? "Submit all →" : "Confirm and continue →"}
        </button>
      </div>
    </div>
  );
}

function ThankYouScreen() {
  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "80px 24px", textAlign: "center" }}>
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" style={{ margin: "0 auto 24px", display: "block" }}>
        <circle cx="28" cy="28" r="27" stroke="#1a1a1a" strokeWidth="1.5"/>
        <path d="M17 28l8 8 14-16" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <h1 style={{ fontSize: 28, fontWeight: 600, color: "#1a1a1a", marginBottom: 12 }}>All done</h1>
      <p style={{ fontSize: 16, color: "#666", lineHeight: 1.7 }}>
        Thank you for participating. Your responses have been recorded. You can close this window.
      </p>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState("welcome");
  const [participant, setParticipant] = useState(null);
  const [trials, setTrials] = useState([]);
  const [currentTrial, setCurrentTrial] = useState(0);
  const [answers, setAnswers] = useState({});

  const handleSurveyComplete = (data) => {
    setParticipant(data);
    setTrials(generateTrials());
    setAnswers({});
    setCurrentTrial(0);
    setScreen("trial");
  };

  const handleTrialComplete = (row, index) => {
    const newAnswers = { ...answers, [index]: row };
    setAnswers(newAnswers);
    if (index + 1 >= trials.length) {
      setScreen("done");
    } else {
      setCurrentTrial(index + 1);
    }
  };

  const handleBack = () => {
    setCurrentTrial(t => t - 1);
  };

  if (screen === "welcome") {
    return (
      <div style={{ minHeight: "100vh", background: "white", fontFamily: "'Georgia', serif" }}>
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "80px 24px", textAlign: "center" }}>
          <p style={{ fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", color: "#bbb", marginBottom: 16 }}>
            Crossmodal perception study
          </p>
          <h1 style={{ fontSize: 36, fontWeight: 400, color: "#1a1a1a", marginBottom: 16, lineHeight: 1.15, fontFamily: "'Georgia', serif" }}>
            Sound & Color
          </h1>
          <div style={{ width: 32, height: 1, background: "#ddd", margin: "0 auto 24px" }} />
          <p style={{ fontSize: 16, color: "#666", lineHeight: 1.75, marginBottom: 40 }}>
            You will hear 9 short musical sounds. For each one, pick the color that best matches how it feels to you. There are no right or wrong answers — go with your gut.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 44 }}>
            {[
              { label: "9 trials", sub: "randomized order" },
              { label: "~5 min", sub: "estimated time" },
              { label: "headphones", sub: "recommended" },
            ].map(({ label, sub }) => (
              <div key={label} style={{ background: "#fafafa", border: "1px solid #eee", borderRadius: 10, padding: "16px 12px" }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "#1a1a1a" }}>{label}</p>
                <p style={{ margin: "4px 0 0", fontSize: 12, color: "#aaa" }}>{sub}</p>
              </div>
            ))}
          </div>
          <button
            onClick={() => setScreen("survey")}
            style={{
              padding: "14px 48px", background: "#1a1a1a", color: "white",
              border: "none", borderRadius: 8, fontSize: 15, fontWeight: 500,
              cursor: "pointer", letterSpacing: "0.03em",
            }}>
            Begin →
          </button>
        </div>
      </div>
    );
  }

  if (screen === "survey") {
    return (
      <div style={{ minHeight: "100vh", background: "white", fontFamily: "'Georgia', serif" }}>
        <SurveyScreen onComplete={handleSurveyComplete} />
      </div>
    );
  }

  if (screen === "trial" && trials.length > 0) {
    return (
      <div style={{ minHeight: "100vh", background: "white", fontFamily: "'Georgia', serif" }}>
        <TrialScreen
          key={currentTrial}
          trial={trials[currentTrial]}
          trialIndex={currentTrial}
          totalTrials={trials.length}
          participant={participant}
          answers={answers}
          onComplete={handleTrialComplete}
          onBack={handleBack}
        />
      </div>
    );
  }

  if (screen === "done") {
    return (
      <div style={{ minHeight: "100vh", background: "white", fontFamily: "'Georgia', serif" }}>
        <ThankYouScreen />
      </div>
    );
  }

  return null;
}