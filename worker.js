// Static asset worker for GLOBAL C2 // BIO-THREAT SIMULATOR.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
