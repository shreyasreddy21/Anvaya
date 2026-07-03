import { useEffect } from 'react';
import { useBuddy } from './BuddyContext';
import SoundService from '../services/SoundService';

/**
 * FeedbackGif — feedback *controller* (renders nothing visible).
 *
 * Kept as a drop-in with the same API the games already use:
 *
 *   <FeedbackGif result={isCorrect ? 'correct' : answered ? 'wrong' : null} />
 *
 * Instead of drawing its own GIF, it forwards the result to the single buddy
 * that GameShell renders (GameBuddy), so the companion is consistent across
 * every game and there is never a duplicate floating GIF. Anything that isn't an
 * explicit answer state clears the result, returning the buddy to its calm
 * "working" companion. Outside a GameShell it is a harmless no-op.
 *
 * Audio: on each fresh 'correct'/'wrong' result it also plays the matching
 * SoundService cue, so every game that renders <FeedbackGif> gets audio
 * feedback for free — complementing the visual buddy with sound. Pass
 * `sound={false}` to suppress the cue for a game that handles its own audio.
 */
export default function FeedbackGif({ result, sound = true }) {
  const { setResult } = useBuddy();
  const norm = result === 'correct' || result === 'wrong' ? result : null;

  useEffect(() => {
    setResult(norm);
    if (sound && norm === 'correct') SoundService.playCorrect();
    else if (sound && norm === 'wrong') SoundService.playWrong();
  }, [norm, sound, setResult]);

  // Clear the result when the game (or this feedback view) unmounts, so the
  // buddy falls back to "working" rather than getting stuck on correct/wrong.
  useEffect(() => () => setResult(null), [setResult]);

  return null;
}
