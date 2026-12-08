export async function decodeAudio(arrayBuffer: ArrayBuffer) {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return { buffer: null, duration: 0 };

  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    return { buffer: decoded, duration: decoded.duration };
  } catch {
    return { buffer: null, duration: 0 };
  } finally {
    void ctx.close();
  }
}
