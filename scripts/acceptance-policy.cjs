'use strict';

// Keep the runner's decisions independent of the application, camera and browser.
function auditProblems(stage, issues) {
  return issues.map(issue => stage + ' ' + issue.id + ' (' + issue.nodes.length + ')');
}

// Playwright serializes this function into the page. Only read public video APIs.
function playbackSample(video) {
  const quality = video.getVideoPlaybackQuality();
  return {
    width: video.videoWidth, height: video.videoHeight, t: video.currentTime, sampledAt: performance.now(),
    frames: quality.totalVideoFrames - quality.droppedVideoFrames,
    dropped: quality.droppedVideoFrames,
    playing: !video.paused && Boolean(video.srcObject?.getVideoTracks().some(t => t.readyState === 'live'))
  };
}

function reviewRuns(runs, goal, attempts) {
  if (!Number.isInteger(goal) || !Number.isInteger(attempts) ||
      goal < 1 || attempts < goal || attempts > 20) {
    throw new RangeError('Require 1 <= VLM_CHECK_ROUNDS <= VLM_CHECK_ATTEMPTS <= 20');
  }
  let streak = 0;
  let previousFailure;
  for (const run of runs) {
    if (run.ok) {
      previousFailure = undefined;
      if (++streak >= goal) return {streak, outcome:'passed'};
    } else {
      streak = 0;
      // Timing and frame counts may change even when the same check fails.
      const reason = run.problems?.length
        ? JSON.stringify([...run.problems].sort())
        : run.failure?.replace(/\{.*\}$/,'').replace(/\b\d+\s*ms\b/g,'<duration>');
      if (reason && reason === previousFailure) return {streak, outcome:'repeated-failure'};
      previousFailure = reason;
    }
  }
  return {streak, outcome:runs.length >= attempts ? 'exhausted' : 'running'};
}

module.exports = {auditProblems, playbackSample, reviewRuns};
