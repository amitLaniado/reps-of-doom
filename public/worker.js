import { render, toWav } from "./synth.js";

self.onmessage = ({ data: { id, song } }) => {
  try {
    const wav = toWav(render(song));
    self.postMessage({ id, wav }, [wav]);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
