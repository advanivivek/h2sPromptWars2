export type StudentProfile = {
  name: string;
  exam: string;
  wakePhrase: string;
};

const PROFILE_KEY = "ori:student-profile";
const ONBOARDED_KEY = "ori:onboarded";

export const defaultProfile: StudentProfile = {
  name: "",
  exam: "Boards / JEE / NEET",
  wakePhrase: "hey ori"
};

export function loadProfile(): StudentProfile {
  try {
    const stored = localStorage.getItem(PROFILE_KEY);
    return stored ? { ...defaultProfile, ...JSON.parse(stored) } : defaultProfile;
  } catch {
    return defaultProfile;
  }
}

export function saveProfile(profile: StudentProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  localStorage.setItem(ONBOARDED_KEY, "true");
}

export function hasOnboarded() {
  return localStorage.getItem(ONBOARDED_KEY) === "true";
}

export function clearProfile() {
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(ONBOARDED_KEY);
  localStorage.removeItem("aura:student-profile");
  localStorage.removeItem("aura:onboarded");
}
