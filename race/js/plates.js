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
  'ridge-fog': {"sun":[0.7213,0.4848,0.4946],"light":[0.855,0.8879,0.9131],"power":0.7},
  'forest-dusk': {"sun":[0.8217,0.105,0.5602],"light":[1,0.2789,0.0802],"power":4.4},
  'coast-dusk': {"sun":[0.9011,0.105,0.4207],"light":[1,0.2789,0.0802],"power":4.4},
  'dustline-dusk': {"sun":[-0.7658,0.105,-0.6345],"light":[1,0.2789,0.0802],"power":4.4},
  'ridge-dusk': {"sun":[0.8202,0.105,0.5624],"light":[1,0.2789,0.0802],"power":4.4},
  'forest-night': {"sun":[0.6483,0.62,0.442],"light":[0.3372,0.4793,0.8388],"power":1},
  'coast-night': {"sun":[0.7109,0.62,0.3319],"light":[0.3372,0.4793,0.8388],"power":1},
  'dustline-night': {"sun":[-0.6042,0.62,-0.5006],"light":[0.3372,0.4793,0.8388],"power":1},
  'ridge-night': {"sun":[0.6471,0.62,0.4437],"light":[0.3372,0.4793,0.8388],"power":1},
  'forest-snow': {"sun":[0.553,0.743,0.377],"light":[0.807,0.8714,0.956],"power":1.5},
  'ridge-snow': {"sun":[0.7213,0.4848,0.4946],"light":[0.807,0.8714,0.956],"power":1.5}
};
