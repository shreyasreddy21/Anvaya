import { useEffect, useRef, useCallback } from "react";
import axios from "axios";
import { API_BASE } from "../config/api";

/**
 * useGameSessionLogger
 *
 * Accumulates emotion expressions during a game session and POSTs the full
 * session record to the backend when endSession() is called.
 *
 * endSession is stable (never changes between renders) so it is safe to put
 * in useEffect dependency arrays without causing infinite loops or repeated
 * API calls. All live values (score, username, difficulty, phonicsLevel) are
 * tracked in refs so the latest value is always used regardless of when
 * endSession is called.
 */
const useGameSessionLogger = ({ username, difficulty, expression, score, phonicsLevel = null }) => {
  const startTimeRef   = useRef(new Date());
  const expressionsRef = useRef([]);

  // Refs keep the latest prop values accessible inside the stable callback
  // without requiring it to be re-created on every render.
  const scoreRef      = useRef(score);
  const usernameRef   = useRef(username);
  const difficultyRef = useRef(difficulty);
  const phonicsRef    = useRef(phonicsLevel);

  useEffect(() => { scoreRef.current      = score;       }, [score]);
  useEffect(() => { usernameRef.current   = username;    }, [username]);
  useEffect(() => { difficultyRef.current = difficulty;  }, [difficulty]);
  useEffect(() => { phonicsRef.current    = phonicsLevel;}, [phonicsLevel]);

  useEffect(() => {
    if (expression) {
      expressionsRef.current.push({
        expression,
        timestamp: new Date().toISOString(),
      });
    }
  }, [expression]);

  // Stable callback — deps array is empty because all values come from refs.
  // This means placing endSession in a useEffect dependency array is safe and
  // will NOT cause the effect to re-fire on every render (fixing the Quiz
  // double-post bug and any game that calls endSession from a stale closure).
  const endSession = useCallback(async (finalScore) => {
    const endTime = new Date();
    const gameName =
      window.location.pathname.replace("/", "").trim() || "unknown";

    const moodAtStart =
      localStorage.getItem("selectedEmotion") || "neutral";

    // Prefer the explicitly-passed finalScore; fall back to the ref value so
    // that games calling endSession() without an argument still get the correct
    // score even when the React state hasn't flushed yet.
    const resolvedScore = Number(finalScore ?? scoreRef.current) || 0;

    const sessionData = {
      username:     usernameRef.current,
      difficulty:   difficultyRef.current
                      ? difficultyRef.current.toLowerCase()
                      : "easy",
      startTime:    startTimeRef.current.toISOString(),
      endTime:      endTime.toISOString(),
      expressions:  expressionsRef.current,
      gameName,
      score:        resolvedScore,
      moodAtStart,
      phonicsLevel: phonicsRef.current || null,
    };

    try {
      await axios.post(`${API_BASE}/api/sessions`, sessionData);
      console.log("Game session saved!");
    } catch (err) {
      console.error("Failed to save session:", err);
    }
  }, []); // stable — intentionally empty; all state accessed via refs above

  return { endSession };
};

export default useGameSessionLogger;
