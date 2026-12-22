export function isLocalTrack(url: string) {
  return /^\/seed-media\/toeic-upgrade\/track-[0-9]{3}\.mp3$/.test(url);
}
