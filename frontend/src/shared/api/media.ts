export function isLocalTrack(url: string) {
  return /^\/seed-media\/toeic-upgrade\/track-[0-9]{3}\.mp3$/.test(url);
}

export function isUploadedAudio(url: string) {
  return /^\/api\/v1\/media\/audio\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(url);
}

export function isPlayableAudio(url: string) {
  return /^https:\/\//i.test(url) || isLocalTrack(url) || isUploadedAudio(url);
}
