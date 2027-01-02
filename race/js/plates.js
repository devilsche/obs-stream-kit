/* Race – Licht zu den Rundumbildern der Strecken (plate.js); geschrieben von scripts/build_race_clips.mjs --plates. Helligkeit im Bild = Licht / PLATE_GAIN, aufgenommen PLATE_EYE Meter über der Fahrbahn */
export const PLATE_GAIN = 2.5, PLATE_EYE = 1.5;
export const PLATES = {
  'forest': {"sun":[0.553,0.743,0.377],"light":[1,0.855,0.6724],"power":4.5},
  'coast': {"sun":[0.8829,0.225,0.4122],"light":[1,0.5149,0.2159],"power":6.8},
  'dustline': {"sun":[-0.6229,0.5878,-0.5161],"light":[1,0.7913,0.552],"power":5.6},
  'ridge': {"sun":[0.7213,0.4848,0.4946],"light":[1,0.7682,0.4793],"power":5.6},
  'forest-rain': {"sun":[0.553,0.743,0.377],"light":[0.7379,0.807,0.8879],"power":0.85},
  'coast-rain': {"sun":[0.8829,0.225,0.4122],"light":[0.7379,0.807,0.8879],"power":0.85},
  'dustline-rain': {"sun":[-0.6229,0.5878,-0.5161],"light":[0.7379,0.807,0.8879],"power":0.85},
  'ridge-rain': {"sun":[0.7213,0.4848,0.4946],"light":[0.7379,0.807,0.8879],"power":0.85},
  'forest-fog': {"sun":[0.553,0.743,0.377],"light":[0.855,0.8879,0.9131],"power":0.7},
  'coast-fog': {"sun":[0.8829,0.225,0.4122],"light":[0.855,0.8879,0.9131],"power":0.7},
  'dustline-fog': {"sun":[-0.6229,0.5878,-0.5161],"light":[0.855,0.8879,0.9131],"power":0.7},
  'ridge-fog': {"sun":[0.7213,0.4848,0.4946],"light":[0.855,0.8879,0.9131],"power":0.7}
};
