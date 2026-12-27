import { HttpError, handlePost, transcribe } from './_lib/ai.js'

export const config = { maxDuration: 30 }

// A minute of speech is well under this.
const MOST = 3_000_000

export function readAudio({ audio, type }) {
  if (typeof audio !== 'string' || !/^audio\/[\w.+-]+/.test(type ?? '')) throw new HttpError(400, 'There was no recording to read.')
  if (audio.length > MOST * 1.34) throw new HttpError(413, 'That recording is too long. Please keep it under a minute.')
  const bytes = Buffer.from(audio, 'base64')
  if (bytes.length < 200) throw new HttpError(400, 'We didn’t hear anything. Please try again.')
  return bytes
}

// The recording is turned into text and not kept.
export default handlePost(async (body) => {
  const text = await transcribe(readAudio(body), body.type.split(';')[0])
  if (!text) throw new HttpError(422, 'We didn’t hear anything. Please try again.')
  return { text: text.slice(0, 500) }
})
