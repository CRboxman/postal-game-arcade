"use strict";

importScripts("maps.js", "physics.js");

self.onmessage = ({ data: { options, part, samples } }) => {
  self.postMessage(ParcelPhysics.samplePlacement(options, part, samples));
};
