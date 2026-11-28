// Appearance data and subjects (English version of the Sepolia site).
// ST = status key -> [label, CSS color variable]
export const ST = {
  v: ["True", "--v"],
  f: ["False", "--f"],
  c: ["Under challenge", "--c"],
  s: ["No consensus", "--s"],
  x: ["Superseded", "--x"],
  w: ["Under review", "--w"],
  i: ["Provisional (AI)", "--i"],
  r: ["Awaiting AI", "--r"],
  p: ["Partially kept", "--p"],
};

export const SUB = {
  Education: ["Enrollment", "Daycare", "School meals", "Dropout"],
  Economy: ["Markets", "Jobs", "Tariffs", "Prices"],
  Sanitation: ["Sewage", "Clean water", "Waste collection", "Water tanks"],
  Health: ["Vaccines", "24h clinics", "Waiting lists", "Appointments"],
  Security: ["Street lighting", "Incidents", "Patrols", "Cameras"],
  Environment: ["Trees", "Rivers", "Wildfires", "Recycling"],
  Other: ["General"],
};

// k = one-line description of each subject (shown in the subject room)
export const T = {
  Education: { k: "Schools, enrollment and learning" },
  Economy: { k: "Money, prices, jobs and tariffs" },
  Sanitation: { k: "Water, sewage and waste collection" },
  Health: { k: "Vaccines, clinics and care" },
  Security: { k: "Incidents, street lighting and policing" },
  Environment: { k: "Trees, rivers, wildfires and recycling" },
  Other: { k: "Records without a defined subject" },
};

export const ASSUNTOS = Object.keys(T).filter((k) => k !== "Other");
