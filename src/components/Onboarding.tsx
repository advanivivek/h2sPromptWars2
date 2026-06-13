import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { StudentProfile } from "../lib/preferences";

type OnboardingProps = {
  initialProfile: StudentProfile;
  onComplete: (profile: StudentProfile) => void;
};

const slides = [
  {
    title: "A softer study space.",
    body: "For the night before boards, the long JEE stretch, the NEET revision loop, and the small pauses in between."
  },
  {
    title: "Short. Kind. Present.",
    body: "Ori answers when you speak, keeps notes locally, and lets silence stay peaceful."
  }
];

export function Onboarding({ initialProfile, onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<StudentProfile>(initialProfile);

  useEffect(() => {
    if (step >= slides.length) return;
    const timer = window.setTimeout(() => setStep((current) => current + 1), 2600);
    return () => window.clearTimeout(timer);
  }, [step]);

  const isForm = step >= slides.length;

  return (
    <div className="onboardingOverlay">
      <div className="onboardingPanel">
        <div className="onboardingMark">
          <Sparkles size={20} />
        </div>

        {!isForm ? (
          <>
            <p className="eyebrowText">Ori Study Voice</p>
            <h1>{slides[step].title}</h1>
            <p>{slides[step].body}</p>
            <div className="progressDots">
              {[0, 1, 2].map((dot) => (
                <span key={dot} className={dot <= step ? "isActive" : ""} />
              ))}
            </div>
          </>
        ) : (
          <form
            className="profileForm"
            onSubmit={(event) => {
              event.preventDefault();
              onComplete({
                name: profile.name.trim(),
                exam: profile.exam.trim() || "Boards / JEE / NEET",
                wakePhrase: "hey ori"
              });
            }}
          >
            <p className="eyebrowText">Make it yours</p>
            <h1>Ready when you are.</h1>
            <label>
              <span>Name</span>
              <input
                value={profile.name}
                onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                placeholder="Aarav"
                autoFocus
              />
            </label>
            <label>
              <span>Exam</span>
              <input
                value={profile.exam}
                onChange={(event) => setProfile({ ...profile, exam: event.target.value })}
                placeholder="JEE Main, NEET, Class 12 boards"
              />
            </label>
            <p className="wakeHint">After this, Ori stays in gentle wake mode. Say “Hi Ori” or “Hey Ori” whenever you want to talk.</p>
            <button className="primaryButton" type="submit">
              Begin <ArrowRight size={18} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
